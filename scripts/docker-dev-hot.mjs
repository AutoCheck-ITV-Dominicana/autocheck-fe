import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const HOST_ROOT = "/host-app";
const APP_ROOT = "/app";
const SYNC_DIRS = ["src", "public"];

const known = new Map();

function collectFiles(rootDir, baseRel = "") {
  const out = new Map();
  if (!existsSync(rootDir)) return out;
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    const rel = baseRel ? `${baseRel}/${entry.name}` : entry.name;
    const full = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      for (const [k, v] of collectFiles(full, rel)) out.set(k, v);
    } else if (entry.isFile()) {
      const st = statSync(full);
      out.set(rel, { mtimeMs: st.mtimeMs, size: st.size, full });
    }
  }
  return out;
}

function writeAtomic(srcFull, destFull) {
  mkdirSync(path.dirname(destFull), { recursive: true });
  const tmpFull = `${destFull}.tmp-${process.pid}`;
  writeFileSync(tmpFull, readFileSync(srcFull));
  renameSync(tmpFull, destFull);
}

function syncOnce(initial = false) {
  const seen = new Map();
  for (const dir of SYNC_DIRS) {
    const hostDir = path.join(HOST_ROOT, dir);
    for (const [rel, meta] of collectFiles(hostDir, dir)) {
      seen.set(rel, meta);
      const prev = known.get(rel);
      if (initial) {
        const dest = path.join(APP_ROOT, rel);
        let unchanged = false;
        if (existsSync(dest)) {
          const dstSt = statSync(dest);
          unchanged = dstSt.size === meta.size && Math.floor(dstSt.mtimeMs) >= Math.floor(meta.mtimeMs);
        }
        if (!unchanged) {
          mkdirSync(path.dirname(dest), { recursive: true });
          cpSync(meta.full, dest);
        }
        known.set(rel, { mtimeMs: meta.mtimeMs, size: meta.size });
      } else if (!prev || prev.mtimeMs !== meta.mtimeMs || prev.size !== meta.size) {
        const dest = path.join(APP_ROOT, rel);
        writeAtomic(meta.full, dest);
        known.set(rel, { mtimeMs: meta.mtimeMs, size: meta.size });
        console.log(`[hot-sync] updated ${rel}`);
      }
    }
  }

  for (const rel of [...known.keys()]) {
    if (!seen.has(rel)) {
      const dest = path.join(APP_ROOT, rel);
      rmSync(dest, { force: true });
      known.delete(rel);
      if (!initial) {
        console.log(`[hot-sync] removed ${rel}`);
      }
    }
  }
}

if (existsSync(HOST_ROOT)) {
  syncOnce(true);
}

const child = spawn("npx", ["next", "dev", "--hostname", "0.0.0.0", "--port", "3400"], {
  cwd: APP_ROOT,
  stdio: "inherit",
  env: process.env,
});

const timer = existsSync(HOST_ROOT) ? setInterval(() => {
  try {
    syncOnce(false);
  } catch (err) {
    console.error("[hot-sync] error:", err instanceof Error ? err.message : err);
  }
}, 400) : null;

const shutdown = (signal) => {
  if (timer) clearInterval(timer);
  child.kill(signal);
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
child.on("exit", (code) => {
  if (timer) clearInterval(timer);
  process.exit(code ?? 0);
});
