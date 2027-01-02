"use strict";

const fs = require("node:fs");
const path = require("node:path");

class StorageError extends Error {
  constructor(cause) {
    super("Enregistrement indisponible. Réessaie dans un instant.", { cause });
  }
}

function readJSON(filename, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filename, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw new Error("Lecture impossible : " + path.basename(filename), { cause: error });
  }
}

// Keep the previous file intact until the complete replacement is on disk.
function replaceFile(filename, json) {
  const temp = filename + "." + process.pid + ".tmp";
  try {
    const fd = fs.openSync(temp, "w", 0o600);
    try {
      fs.writeFileSync(fd, json, "utf8");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(temp, filename);
  } catch (error) {
    try { fs.unlinkSync(temp); } catch { /* No temporary file to remove. */ }
    throw new StorageError(error);
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function openStore(directory) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const filename = path.join(directory, "store.json");
  const usersFile = path.join(directory, "users.json");
  const saved = readJSON(filename, undefined);
  const data = saved === undefined ? {
    users: readJSON(usersFile, []),
    sessions: readJSON(path.join(directory, "sessions.json"), {}),
    bannedIPs: readJSON(path.join(directory, "banned.json"), []),
    resume: readJSON(path.join(directory, "resume.json"), {})
  } : saved;

  if (!isRecord(data) || !Array.isArray(data.users) || !isRecord(data.sessions)) {
    throw new Error("Format du fichier de comptes invalide.");
  }
  if (data.bannedIPs === undefined) data.bannedIPs = [];
  if (data.resume === undefined) data.resume = {};
  if (!Array.isArray(data.bannedIPs) || !isRecord(data.resume)) {
    throw new Error("Format des données de lecture ou des bannissements invalide.");
  }
  let hasPlaintext = false;
  for (const user of data.users) {
    if (!user?.username || !user.salt || !user.hash) throw new Error("Compte incomplet.");
    if (Object.hasOwn(user, "password")) {
      delete user.password;
      hasPlaintext = true;
    }
  }

  // Account creation and its session are committed in the same synchronous write.
  let committed = JSON.stringify(data);
  if (saved === undefined && hasPlaintext) replaceFile(usersFile, JSON.stringify(data.users));
  if (saved === undefined || hasPlaintext) replaceFile(filename, committed);
  function save() {
    try {
      const next = JSON.stringify(data);
      replaceFile(filename, next);
      committed = next;
    } catch (error) {
      Object.assign(data, JSON.parse(committed));
      console.error("Échec du stockage persistant", error.cause?.code || error.name);
      throw error;
    }
  }
  return { data, save };
}

module.exports = { openStore, StorageError };
