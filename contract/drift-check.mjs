/**
 * Union-only drift check. Reports missing wiring. Deletes nothing.
 *
 * Author: Aziel Eliab
 * License: Apache-2.0
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { canonical, sha256Hex } from "./lib/spine.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));

export function corpusText(root = ROOT) {
  const parts = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      if (name === "test" || name === "pins.json" || name === "drift-check.mjs") continue;
      const path = join(dir, name);
      const info = statSync(path);
      if (info.isDirectory()) {
        walk(path);
        continue;
      }
      if (name.endsWith(".md") || name.endsWith(".json")) {
        parts.push(readFileSync(path, "utf8"));
      }
    }
  };
  walk(root);
  return parts.join("\n");
}

export function checkDrift(pins, text) {
  const before = canonical(pins);
  const missing = [];
  const gaps = [];
  const present = [];
  for (const feature of pins.features || []) {
    if (feature.status === "gap") {
      gaps.push({ id: feature.id, repo: feature.repo, note: feature.note || "" });
      continue;
    }
    if (feature.status !== "native") {
      missing.push({ id: feature.id, reason: "unknown feature status" });
      continue;
    }
    if (!feature.marker || !text.includes(feature.marker)) {
      missing.push({ id: feature.id, marker: feature.marker || "", reason: "missing wiring" });
      continue;
    }
    present.push(feature.id);
  }
  const shaOk = (pins.repos || []).every((row) => /^[0-9a-f]{40}$/.test(row.sha || ""));
  if (!shaOk) missing.push({ id: "repo-sha", reason: "pin sha is not 40 hex" });
  return {
    ok: missing.length === 0,
    missing,
    gaps,
    present,
    removals: [],
    removes_features: false,
    network: false,
    pins_sha256: sha256Hex(Buffer.from(before, "utf8")),
    pins_unchanged: canonical(pins) === before,
  };
}

function main() {
  const pins = JSON.parse(readFileSync(join(ROOT, "pins.json"), "utf8"));
  const report = checkDrift(pins, corpusText(ROOT));
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exit(report.ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
