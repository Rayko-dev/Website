"use strict";

const crypto = require("crypto");
const path = require("path");
const https = require("https");
const http = require("http");
const { spawn } = require("child_process");

const FFMPEG_PATH = process.env.FFMPEG_PATH || "ffmpeg";
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const jobs = new Map();
const MAX_JOBS = 100;
const MAX_FILE_AGE_MS = 60 * 60 * 1000;
const MAX_REDIRECTS = 5;
const START_TIMEOUT_MS = 120000;

function safeName(value) {
  return path.basename(String(value || "rayko-video.mp4"))
    .replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "rayko-video.mp4";
}
function isHLS(url) { return /\.m3u8(?:$|[?#])/i.test(url); }
function isMP4(url) { return /\.(?:mp4|m4v|mov)(?:$|[?#])/i.test(url); }

function startJob(url, filename, validateUrl) {
  const id = crypto.randomUUID();
  const job = {
    id, url, filename: safeName(filename), state: "working", percent: null,
    message: "En attente du navigateur…", error: null, process: null,
    abort: null, duration: 0, bytes: 0, startTime: Date.now(),
    hls: isHLS(url), direct: isMP4(url), started: false,
    validateUrl
  };
  job.startTimer = setTimeout(() => {
    if (!job.started && job.state === "working") failJob(job, "Le navigateur n’a pas démarré le téléchargement.");
  }, START_TIMEOUT_MS);
  job.startTimer.unref?.();
  jobs.set(id, job);
  pruneJobs();
  return job;
}

function failJob(job, message, res) {
  if (job.state !== "working") return;
  job.state = "error";
  job.error = message;
  job.message = "Le téléchargement a échoué.";
  clearTimeout(job.startTimer);
  try { job.abort?.(false); } catch (_) {}
  if (!res || res.destroyed) return;
  if (res.headersSent) {
    // Une réponse interrompue ne doit pas être présentée comme un MP4 complet.
    res.destroy();
  } else {
    res.writeHead(502, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ error: message }));
  }
}

function cancelActiveJob(job) {
  if (job.state !== "working") return;
  job.state = "cancelled";
  job.message = "Téléchargement annulé.";
  clearTimeout(job.startTimer);
  try { job.abort?.(); } catch (_) {}
}

function writeDownloadHeaders(job, res, length) {
  if (res.headersSent || res.destroyed) return;
  const headers = {
    "Content-Type": "video/mp4",
    "Content-Disposition": `attachment; filename="${job.filename}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Accel-Buffering": "no"
  };
  if (Number.isSafeInteger(length) && length > 0) headers["Content-Length"] = length;
  res.writeHead(200, headers);
  res.flushHeaders();
}

function updateTransferMessage(job, seconds) {
  const mb = (job.bytes / (1024 * 1024)).toFixed(1);
  const position = Number.isFinite(seconds) ? ` · ${Math.floor(seconds / 60)} min ${Math.floor(seconds % 60)} s converties` : "";
  job.message = `${job.direct ? "Téléchargement" : "Conversion et téléchargement"} · ${mb} Mo envoyés${position}`;
}

function complete(job, res) {
  if (job.state !== "working" || res.destroyed) return;
  res.once("finish", () => {
    if (job.state !== "working") return;
    job.state = "done";
    job.percent = 100;
    job.message = "Téléchargement terminé.";
    job.abort = null;
  });
  res.end();
}

// Les MP4 déjà disponibles sont transmis directement, sans fichier temporaire.
function streamDirect(job, res, url, redirects = 0) {
  if (job.state !== "working") return;
  let parsed;
  try {
    parsed = new URL(job.validateUrl(url));
    if (!["https:", "http:"].includes(parsed.protocol)) throw new Error();
  } catch {
    failJob(job, "Adresse de téléchargement refusée.", res);
    return;
  }
  const lib = parsed.protocol === "https:" ? https : http;
  const req = lib.get(parsed, { headers: { "User-Agent": USER_AGENT } }, upstream => {
    if (job.state !== "working") { upstream.destroy(); return; }
    if ([301, 302, 303, 307, 308].includes(upstream.statusCode)) {
      const location = upstream.headers.location;
      upstream.resume();
      if (!location || redirects >= MAX_REDIRECTS) {
        failJob(job, "Trop de redirections du serveur vidéo.", res);
        return;
      }
      let next;
      try { next = new URL(location, parsed).href; }
      catch { failJob(job, "Redirection vidéo invalide.", res); return; }
      streamDirect(job, res, next, redirects + 1);
      return;
    }
    if (upstream.statusCode !== 200) {
      upstream.resume();
      failJob(job, `Serveur vidéo : HTTP ${upstream.statusCode}.`, res);
      return;
    }
    const length = Number(upstream.headers["content-length"]) || 0;
    writeDownloadHeaders(job, res, length);
    upstream.on("data", chunk => {
      job.bytes += chunk.length;
      if (length > 0) job.percent = Math.min(99, job.bytes / length * 100);
      updateTransferMessage(job);
    });
    upstream.once("aborted", () => failJob(job, "Connexion vidéo interrompue.", res));
    upstream.once("error", () => failJob(job, "Connexion vidéo interrompue.", res));
    upstream.once("end", () => {
      if (!job.bytes || (length > 0 && job.bytes !== length)) {
        failJob(job, "Le serveur vidéo a renvoyé un fichier incomplet.", res);
        return;
      }
      complete(job, res);
    });
    upstream.pipe(res, { end: false });
    job.abort = (destroyResponse = true) => { req.destroy(); upstream.destroy(); if (destroyResponse && !res.destroyed) res.destroy(); };
  });
  req.once("error", () => failJob(job, "Impossible de joindre le serveur vidéo.", res));
  req.setTimeout(30000, () => req.destroy(new Error("Délai dépassé.")));
  job.abort = (destroyResponse = true) => { req.destroy(); if (destroyResponse && !res.destroyed) res.destroy(); };
}

// Le MP4 fragmenté permet d'écrire vers stdout sans attendre la fin de la conversion.
function streamConversion(job, res) {
  job.message = "Connexion et démarrage de FFmpeg…";
  const videoArgs = job.hls
    ? ["-c:v", "copy"]
    : ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23"];
  const args = [
    "-hide_banner", "-loglevel", "info", "-nostdin", "-user_agent", USER_AGENT,
    "-rw_timeout", "30000000", "-i", job.url,
    "-map", "0:v:0?", "-map", "0:a:0?", ...videoArgs, "-c:a", "aac", "-b:a", "160k",
    "-movflags", "+frag_keyframe+empty_moov+default_base_moof",
    "-frag_duration", "1000000", "-f", "mp4", "-progress", "pipe:3", "-nostats", "pipe:1"
  ];
  const child = spawn(FFMPEG_PATH, args, { stdio: ["ignore", "pipe", "pipe", "pipe"] });
  job.process = child;
  let progressBuffer = "";
  let stderrTail = "";
  let seconds = 0;

  child.stderr.on("data", chunk => {
    stderrTail = (stderrTail + chunk.toString()).slice(-8000);
    if (!job.duration) {
      const duration = stderrTail.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
      if (duration) job.duration = Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]);
    }
  });
  child.stdio[3].on("data", chunk => {
    progressBuffer += chunk.toString();
    const lines = progressBuffer.split(/\r?\n/);
    progressBuffer = lines.pop() || "";
    for (const line of lines) {
      const match = line.match(/^out_time_(?:us|ms)=(\d+)$/);
      if (match) seconds = Math.max(seconds, Number(match[1]) / 1000000);
    }
    if (job.duration > 0) job.percent = Math.min(99, seconds / job.duration * 100);
    updateTransferMessage(job, seconds);
  });
  child.stdout.on("data", chunk => {
    writeDownloadHeaders(job, res);
    job.bytes += chunk.length;
    updateTransferMessage(job, seconds);
  });
  child.stdout.pipe(res, { end: false });
  child.once("error", () => failJob(job, "Impossible de démarrer FFmpeg sur le serveur.", res));
  child.once("close", code => {
    job.process = null;
    if (job.state !== "working") return;
    if (code === 0 && job.bytes > 0) complete(job, res);
    else failJob(job, `La conversion vidéo a échoué (code ${code ?? "inconnu"}).`, res);
  });
  job.abort = (destroyResponse = true) => { if (!child.killed) child.kill("SIGKILL"); if (destroyResponse && !res.destroyed) res.destroy(); };
}

function streamJob(job, res) {
  if (job.state !== "working" || job.started) return false;
  job.started = true;
  clearTimeout(job.startTimer);
  res.once("close", () => {
    if (!res.writableFinished) cancelActiveJob(job);
  });
  res.once("error", () => cancelActiveJob(job));
  if (job.direct) {
    job.message = "Connexion au serveur vidéo…";
    streamDirect(job, res, job.url);
  } else {
    streamConversion(job, res);
  }
  return true;
}

function pruneJobs() {
  while (jobs.size > MAX_JOBS) {
    const [id] = jobs.keys();
    cancelJob(id);
  }
}
function cleanOldFiles() {
  const cutoff = Date.now() - MAX_FILE_AGE_MS;
  for (const [id, job] of jobs) {
    if (job.startTime < cutoff && job.state !== "working") cancelJob(id);
  }
}
function getJob(id) { return jobs.get(id); }
function cancelJob(id) {
  const job = jobs.get(id);
  if (!job) return false;
  cancelActiveJob(job);
  clearTimeout(job.startTimer);
  jobs.delete(id);
  return true;
}
setInterval(cleanOldFiles, 10 * 60 * 1000).unref?.();

module.exports = { startJob, streamJob, getJob, cancelJob, safeName, isHLS, isMP4 };
