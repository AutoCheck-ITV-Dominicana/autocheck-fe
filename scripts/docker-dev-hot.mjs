import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const HOST_ROOT = "/host-app";
const APP_ROOT = "/app";
const SYNC_DIRS = ["src", "public"];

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

export function syncFiles(hostRoot, appRoot, known, initial = false) {
  for (const dir of SYNC_DIRS) {
    const hostDir = path.join(hostRoot, dir);
    if (!existsSync(hostDir)) continue;
    const previous = initial ? collectFiles(path.join(appRoot, dir), dir) : known;
    const seen = new Set();
    for (const [rel, meta] of collectFiles(hostDir, dir)) {
      seen.add(rel);
      const prev = known.get(rel);
      const dest = path.join(appRoot, rel);
      if (initial || !prev || prev.mtimeMs !== meta.mtimeMs || prev.size !== meta.size) {
        if (!initial || !existsSync(dest) || !readFileSync(meta.full).equals(readFileSync(dest))) {
          writeAtomic(meta.full, dest);
          if (!initial) console.log(`[hot-sync] updated ${rel}`);
        }
        known.set(rel, { mtimeMs: meta.mtimeMs, size: meta.size });
      }
    }
    for (const rel of previous.keys()) {
      if (!rel.startsWith(`${dir}/`) || seen.has(rel)) continue;
      rmSync(path.join(appRoot, rel), { force: true });
      known.delete(rel);
      if (!initial) console.log(`[hot-sync] removed ${rel}`);
    }
  }
}

if (import.meta.main) {
  const known = new Map();
  const mounted = existsSync(HOST_ROOT);
  if (mounted) syncFiles(HOST_ROOT, APP_ROOT, known, true);

  const child = spawn("npx", ["next", "dev", "--hostname", "0.0.0.0", "--port", "3400"], {
    cwd: APP_ROOT,
    stdio: "inherit",
    env: process.env,
  });

  const timer = mounted ? setInterval(() => {
    try {
      syncFiles(HOST_ROOT, APP_ROOT, known);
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
}
