// Auto-update for the v47-PLUS Mac bot.
//
//   node update.mjs              check GitHub and install newer code if there is any
//   node update.mjs --check      only report (no files written)
//
// Pulls the public GitHub branch (tarball, no git and no token). Replaces only code
// files. NEVER touches config.json, kalshi-key.pem, notify.txt, or the data/ folder,
// so it cannot flip paper mode to real or overwrite keys. If the new code fails
// `node --check`, the previous files are kept (or restored). Offline / 404: prints
// a short message and exits 0 so the bot still starts.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { pipeline } from "node:stream/promises";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (k) => args.includes("--" + k);
const argv = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };

const OWNER = argv("owner", "lando4356");
const REPO = argv("repo", "btc");
const BRANCH = argv("branch", "v47-plus");
const API = argv("api", "https://api.github.com");
const CODELOAD = argv("codeload", "https://codeload.github.com");
const UA = "kalshi-bot-v47-plus-updater";
const DENY_NAMES = new Set([
  "config.json", "kalshi-key.pem", "notify.txt", "bot-state.json", "trades.log", "STOP",
  ".restart-after-update",
]);

export function installDir(dir) { return path.resolve(dir || argv("dir", HERE)); }

function isDenied(rel) {
  const norm = rel.replace(/\\/g, "/").replace(/^\/+/, "");
  const base = path.posix.basename(norm);
  if (DENY_NAMES.has(base)) return true;
  if (norm === "data" || norm.startsWith("data/")) return true;
  if (norm.startsWith("code-backup-")) return true;
  if (/\.(pem|key)$/i.test(base)) return true;
  if (norm.split("/").includes("..") || path.isAbsolute(rel)) return true;
  return false;
}
function isAllowed(rel) {
  const norm = rel.replace(/\\/g, "/").replace(/^\/+/, "");
  if (isDenied(norm)) return false;
  if (norm.startsWith("tools/") && !norm.slice(6).includes("/")) return /\.(mjs|js|md|json|txt)$/.test(norm);
  if (norm.includes("/")) return false;
  return /\.(mjs|js|html|command|md|txt|json)$/.test(norm);
}

export function readVersion(dir = HERE) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(dir, "version.json"), "utf8"));
    if (j && (j.commit || j.short)) return { commit: j.commit || null, short: j.short || (j.commit || "").slice(0, 7), branch: j.branch || BRANCH, updatedAt: j.updatedAt || null };
  } catch {}
  return { commit: null, short: "local", branch: BRANCH, updatedAt: null };
}

function writeVersion(dir, v) {
  fs.writeFileSync(path.join(dir, "version.json"), JSON.stringify({ commit: v.commit, short: v.short, branch: v.branch || BRANCH, updatedAt: v.updatedAt || new Date().toISOString() }, null, 2) + "\n");
}

async function ghJson(url) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(15000) });
  return { status: r.status, ok: r.ok, json: r.ok ? await r.json() : null, text: r.ok ? null : await r.text().catch(() => "") };
}

export async function remoteHead() {
  const url = `${API}/repos/${OWNER}/${REPO}/commits/${encodeURIComponent(BRANCH)}`;
  try {
    const { status, ok, json } = await ghJson(url);
    if (status === 404 || status === 403) {
      return { ok: false, privateOrMissing: status === 404 || status === 403, status, message: "The GitHub repo looks private or missing, so auto-update is off. You can still run this copy. If you need a new zip later, ask for one." };
    }
    if (!ok || !json?.sha) return { ok: false, status, message: "Couldn't read the latest version from GitHub. Starting with the current code." };
    return { ok: true, commit: json.sha, short: json.sha.slice(0, 7), message: json.commit?.message?.split("\n")[0] || "" };
  } catch (e) {
    return { ok: false, offline: true, message: "Couldn't reach GitHub (" + (e.cause?.code || e.code || e.message) + "). Starting with the current code." };
  }
}

export async function checkForUpdate(dir = HERE) {
  const local = readVersion(dir);
  const remote = await remoteHead();
  if (!remote.ok) return { ...remote, local, updateAvailable: false };
  const updateAvailable = !local.commit || local.commit !== remote.commit;
  return { ok: true, local, remote, updateAvailable, message: updateAvailable ? `Update available: ${local.short} → ${remote.short}` : `Already up to date (${local.short || remote.short}).` };
}

function nodeCheck(file) {
  const r = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  return { ok: r.status === 0, out: (r.stdout || "") + (r.stderr || "") };
}

function findSourceRoot(extractRoot) {
  // GitHub tarball unpacks to btc-<branch>/v47-plus/...
  const walk = (d, depth) => {
    if (depth > 4) return null;
    const names = fs.readdirSync(d);
    if (names.includes("kalshi-bot.mjs") && names.includes("index.html")) return d;
    const sub = names.find((n) => n === "v47-plus" && fs.statSync(path.join(d, n)).isDirectory());
    if (sub) {
      const p = path.join(d, sub);
      if (fs.existsSync(path.join(p, "kalshi-bot.mjs"))) return p;
    }
    for (const n of names) {
      const p = path.join(d, n);
      try { if (fs.statSync(p).isDirectory()) { const hit = walk(p, depth + 1); if (hit) return hit; } } catch {}
    }
    return null;
  };
  return walk(extractRoot, 0);
}

function listAllowed(srcRoot) {
  const out = [];
  const walk = (rel) => {
    const abs = path.join(srcRoot, rel);
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      if (isDenied(rel || ".")) return;
      for (const n of fs.readdirSync(abs)) walk(rel ? rel + "/" + n : n);
      return;
    }
    if (isAllowed(rel)) out.push(rel);
  };
  walk("");
  return out;
}

async function downloadTarball(destFile, sha) {
  // Prefer the exact commit tarball when we have a sha (immutable). Branch tarball as fallback.
  const urls = sha
    ? [`${CODELOAD}/${OWNER}/${REPO}/tar.gz/${sha}`, `${CODELOAD}/${OWNER}/${REPO}/tar.gz/refs/heads/${BRANCH}`]
    : [`${CODELOAD}/${OWNER}/${REPO}/tar.gz/refs/heads/${BRANCH}`];
  let last = null;
  for (const url of urls) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) });
      last = r.status;
      if (r.status === 404 || r.status === 403) continue;
      if (!r.ok) continue;
      await pipeline(Readable.fromWeb(r.body), createWriteStream(destFile));
      return { ok: true };
    } catch (e) {
      last = e;
    }
  }
  if (last === 404 || last === 403) return { ok: false, privateOrMissing: true, message: "The GitHub repo looks private or missing, so auto-update is off. You can still run this copy." };
  return { ok: false, message: "Couldn't download the update. Starting with the current code." };
}

function extractTarGz(tgz, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const r = spawnSync("tar", ["-xzf", tgz, "-C", dest], { encoding: "utf8" });
  if (r.status !== 0) return { ok: false, message: "Couldn't unpack the update: " + ((r.stderr || r.stdout || "").trim() || "tar failed") };
  return { ok: true };
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  // America/Chicago-facing local box clock
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function copyFile(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

export async function applyUpdate(dir = HERE, opts = {}) {
  const root = installDir(dir);
  const fromDir = opts.fromDir || argv("from-dir", null);
  let sha = opts.commit || null;
  let short = opts.short || (sha ? sha.slice(0, 7) : null);

  let srcRoot, tmp;
  tmp = fs.mkdtempSync(path.join(tmpdir(), "v47-upd-"));
  try {
    if (fromDir) {
      srcRoot = path.resolve(fromDir);
      if (!fs.existsSync(path.join(srcRoot, "kalshi-bot.mjs"))) return { ok: false, message: "Local update folder is missing kalshi-bot.mjs." };
      sha = sha || "local";
      short = short || "local";
    } else {
      const tgz = path.join(tmp, "src.tar.gz");
      const dl = await downloadTarball(tgz, sha);
      if (!dl.ok) return dl;
      const unpack = path.join(tmp, "unpack");
      const ex = extractTarGz(tgz, unpack);
      if (!ex.ok) return ex;
      srcRoot = findSourceRoot(unpack);
      if (!srcRoot) return { ok: false, message: "The download didn't contain the v47-plus bot folder. No files were changed." };
    }

    const files = listAllowed(srcRoot);
    if (!files.includes("kalshi-bot.mjs") || !files.includes("index.html")) {
      return { ok: false, message: "The download was missing required bot files. No files were changed." };
    }

    // Syntax-check new JS in place (the extracted copy), never the live files first.
    const jsFiles = files.filter((f) => f.endsWith(".mjs") || f.endsWith(".js"));
    for (const f of jsFiles) {
      const c = nodeCheck(path.join(srcRoot, f));
      if (!c.ok) return { ok: false, rolledBack: false, message: `New code failed a syntax check (${f}). Your current bot was left as-is.\n${(c.out || "").trim().slice(0, 400)}` };
    }

    const backup = path.join(root, "code-backup-" + stamp());
    const replaced = [];
    for (const f of files) {
      const dest = path.join(root, f);
      const src = path.join(srcRoot, f);
      if (isDenied(f)) continue; // belt and suspenders
      if (fs.existsSync(dest)) {
        copyFile(dest, path.join(backup, f));
      }
      copyFile(src, dest);
      replaced.push(f);
    }

    // Re-check the live copies; restore backup if anything is wrong.
    for (const f of jsFiles) {
      const live = path.join(root, f);
      if (!fs.existsSync(live)) continue;
      const c = nodeCheck(live);
      if (!c.ok) {
        for (const g of replaced) {
          const bak = path.join(backup, g);
          if (fs.existsSync(bak)) copyFile(bak, path.join(root, g));
        }
        return { ok: false, rolledBack: true, backup, message: `New code failed a syntax check after install (${f}). Restored the previous files.\n${(c.out || "").trim().slice(0, 400)}` };
      }
    }

    writeVersion(root, { commit: sha, short, branch: BRANCH, updatedAt: new Date().toISOString() });
    // Safety: never rewrite config.json (already skipped). Verify it still exists if it did.
    return { ok: true, updated: true, commit: sha, short, backup, replaced, message: `Updated to ${short}. Your keys, notify topic, config, and data folder were left untouched.` };
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  }
}

export async function updateIfNeeded(dir = HERE, opts = {}) {
  const root = installDir(dir);
  if (opts.fromDir || argv("from-dir")) {
    return applyUpdate(root, opts);
  }
  const chk = await checkForUpdate(root);
  if (!chk.ok) return chk;
  if (!chk.updateAvailable) return { ok: true, updated: false, ...chk, message: chk.message };
  const applied = await applyUpdate(root, { commit: chk.remote.commit, short: chk.remote.short });
  if (!applied.ok) return applied;
  return { ...applied, local: chk.local, remote: chk.remote };
}

function print(msg) { console.log(msg); }

// CLI
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const dir = installDir();
  const checkOnly = flag("check");
  try {
    if (checkOnly && !argv("from-dir")) {
      const r = await checkForUpdate(dir);
      print(r.message || (r.ok ? "OK" : "Couldn't check for updates."));
      process.exit(0);
    }
    const r = await updateIfNeeded(dir);
    print(r.message || (r.ok ? (r.updated ? "Updated." : "Already up to date.") : "Update skipped."));
    process.exit(0); // always 0 so START.command still launches the bot
  } catch (e) {
    print("Update skipped: " + (e.message || e) + ". Starting with the current code.");
    process.exit(0);
  }
}
