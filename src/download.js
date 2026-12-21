"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const os = require("os");
const https = require("https");
const http = require("http");
const { spawn } = require("child_process");

const FFMPEG_PATH = process.env.FFMPEG_PATH || "ffmpeg";
const FFPROBE_PATH = process.env.FFPROBE_PATH || "ffprobe";
const DOWNLOAD_DIR = process.env.DOWNLOAD_DIR || os.tmpdir();
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const jobs = new Map();
const MAX_JOBS = 100;
const MAX_FILE_AGE_MS = 60 * 60 * 1000;
const MAX_REDIRECTS = 5;

function safeName(value) {
  return path.basename(String(value || "rayko-video.mp4"))
    .replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "rayko-video.mp4";
}
function isHLS(url) { return /\.m3u8(?:$|[?#])/i.test(url); }
function isMP4(url) { return /\.(?:mp4|m4v|mov)(?:$|[?#])/i.test(url); }

function requestToFile(url, filePath, job, redirects = 0) {
  return new Promise((resolve, reject) => {
    let parsed;
    try { parsed = new URL(url); } catch { reject(new Error("URL de téléchargement invalide.")); return; }
    if (!["https:", "http:"].includes(parsed.protocol)) { reject(new Error("Protocole de téléchargement refusé.")); return; }
    const lib = parsed.protocol === "https:" ? https : http;
    const req = lib.get(parsed, { headers: { "User-Agent": USER_AGENT } }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
        const location = res.headers.location;
        res.resume();
        if (!location || redirects >= MAX_REDIRECTS) return reject(new Error("Trop de redirections du serveur vidéo."));
        const next = new URL(location, parsed).href;
        return requestToFile(next, filePath, job, redirects + 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`Serveur vidéo : HTTP ${res.statusCode}.`)); }
      const total = Number(res.headers["content-length"]) || 0;
      let received = 0;
      const stream = fs.createWriteStream(filePath);
      res.on("data", chunk => {
        received += chunk.length;
        if (total > 0) job.percent = Math.min(99, received / total * 100);
      });
      res.pipe(stream);
      stream.on("finish", () => {
        stream.close(() => {
          if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) return reject(new Error("Le serveur a renvoyé un fichier vide."));
          job.percent = 100;
          resolve();
        });
      });
      stream.on("error", err => { res.destroy(); reject(err); });
      res.on("error", reject);
      job.abort = () => { req.destroy(); res.destroy(); stream.destroy(); };
    });
    req.on("error", reject);
    req.setTimeout(300000, () => req.destroy(new Error("Délai dépassé pendant le téléchargement.")));
    job.abort = () => req.destroy();
  });
}

function startJob(url, filename) {
  const id = crypto.randomUUID();
  const ext = path.extname(filename) || ".mp4";
  const file = path.join(DOWNLOAD_DIR, `rayko-${id}${ext}`);
  const job = {
    id, file, filename: safeName(filename), state: "working", percent: 0,
    message: "Connexion à la source vidéo…", error: null, process: null,
    abort: null, duration: 0, startTime: Date.now(), hls: isHLS(url), direct: isMP4(url)
  };
  jobs.set(id, job);
  pruneJobs();

  if (job.direct) {
    requestToFile(url, file, job).then(() => {
      if (job.state === "cancelled") return;
      job.state = "done";
      job.message = "Téléchargement terminé.";
    }).catch(err => failJob(job, err));
  } else {
    probeAndRun(job, url);
  }
  return job;
}

function failJob(job, error) {
  if (job.state === "cancelled") return;
  job.state = "error";
  job.error = error?.message || "Échec du téléchargement.";
  job.message = "Le téléchargement a échoué.";
  try { fs.rmSync(job.file, { force: true }); } catch (_) {}
}

function probeAndRun(job, url) {
  job.message = "Analyse du flux vidéo…";
  const probe = spawn(FFPROBE_PATH, [
    "-v", "error", "-user_agent", USER_AGENT,
    "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", url
  ], { stdio: ["ignore", "pipe", "ignore"] });
  let output = "";
  let settled = false;
  probe.stdout.on("data", chunk => { output += chunk.toString(); });
  probe.on("error", err => { if (!settled) { settled = true; runFFmpeg(job, url); } });
  probe.on("close", () => {
    if (settled || job.state === "cancelled") return;
    settled = true;
    const duration = Number.parseFloat(output.trim());
    if (Number.isFinite(duration) && duration > 0) job.duration = duration;
    runFFmpeg(job, url);
  });
  job.abort = () => { if (!probe.killed) probe.kill("SIGTERM"); };
}

function runFFmpeg(job, url) {
  if (job.state === "cancelled") return;
  job.message = "Téléchargement et conversion…";
  const videoArgs = job.hls
    ? ["-c:v", "copy"]
    : ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23"];
  const args = [
    "-y", "-hide_banner", "-loglevel", "error", "-user_agent", USER_AGENT,
    "-i", url, "-map", "0:v:0?", "-map", "0:a:0?",
    ...videoArgs, "-c:a", "aac", "-b:a", "160k",
    "-movflags", "+faststart", "-progress", "pipe:1", "-nostats", job.file
  ];
  const child = spawn(FFMPEG_PATH, args, { stdio: ["ignore", "pipe", "pipe"] });
  job.process = child;
  let stderr = "";
  let buffer = "";
  child.stdout.on("data", chunk => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) {
      const match = line.match(/^out_time_ms=(\d+)/);
      if (match && job.duration > 0) {
        const seconds = Number(match[1]) / 1000000;
        job.percent = Math.min(99, Math.max(0, seconds / job.duration * 100));
      }
      const time = line.match(/^out_time=(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
      if (time && job.duration > 0 && !match) {
        const seconds = Number(time[1]) * 3600 + Number(time[2]) * 60 + Number(time[3]);
        job.percent = Math.min(99, Math.max(0, seconds / job.duration * 100));
      }
    }
  });
  child.stderr.on("data", chunk => { stderr = (stderr + chunk.toString()).slice(-4000); });
  child.on("error", err => failJob(job, err.message.includes("ENOENT")
    ? new Error("FFmpeg est introuvable sur le serveur. Vérifie son installation.")
    : err));
  child.on("close", code => {
    job.process = null;
    if (job.state === "cancelled" || job.state === "error") return;
    if (code === 0 && fs.existsSync(job.file) && fs.statSync(job.file).size > 0) {
      job.state = "done"; job.percent = 100; job.message = "Téléchargement terminé.";
    } else {
      failJob(job, new Error(stderr.trim() || `FFmpeg a échoué (code ${code}).`));
    }
  });
  job.abort = () => { if (!child.killed) child.kill("SIGTERM"); };
}

function pruneJobs() {
  while (jobs.size > MAX_JOBS) {
    const [id, job] = jobs.entries().next().value;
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
  job.state = "cancelled";
  try { job.abort?.(); } catch (_) {}
  try { if (job.process && !job.process.killed) job.process.kill("SIGTERM"); } catch (_) {}
  try { fs.rmSync(job.file, { force: true }); } catch (_) {}
  jobs.delete(id);
  return true;
}
setInterval(cleanOldFiles, 10 * 60 * 1000).unref?.();

module.exports = { startJob, getJob, cancelJob, safeName, isHLS, isMP4 };
