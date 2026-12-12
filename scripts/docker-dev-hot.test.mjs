import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { syncFiles } from "./docker-dev-hot.mjs";

test("sincroniza el contenido actual y elimina archivos obsoletos al iniciar", () => {
  const temp = mkdtempSync(path.join(tmpdir(), "autocheck-hot-sync-"));
  const host = path.join(temp, "host");
  const app = path.join(temp, "app");
  const source = path.join(host, "src", "page.tsx");
  const target = path.join(app, "src", "page.tsx");
  const stale = path.join(app, "src", "deleted.tsx");
  try {
    mkdirSync(path.dirname(source), { recursive: true });
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(source, "nuevo");
    writeFileSync(target, "viejo");
    writeFileSync(stale, "borrado");
    utimesSync(source, new Date(0), new Date(0));

    syncFiles(host, app, new Map(), true);
    assert.equal(readFileSync(target, "utf8"), "nuevo");
    assert.equal(existsSync(stale), false);
  } finally {
    for (const file of [source, target, stale]) rmSync(file, { force: true });
    for (const dir of [path.dirname(source), path.dirname(target), host, app, temp]) {
      if (existsSync(dir)) rmdirSync(dir);
    }
  }
});
