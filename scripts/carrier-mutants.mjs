/**
 * Reproducible mutants for the carrier checks.
 * Runs contract/test/carriers.test.mjs only.
 * The pin test in contract/test/drift-check.test.mjs is excluded:
 * every edit of contract/lib/spine.mjs fails that test, so counting it
 * marks un-pinned spine edits as caught.
 * A test failure is KILLED. A process crash is CRASHED, not KILLED.
 *
 * Author: Aziel Eliab
 * License: Apache-2.0
 */

import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(root, "contract", "lib", "spine.mjs");
const original = readFileSync(target, "utf8");

const mutants = [
  {
    id: "M18",
    name: "per-frame hash",
    from: '    if (!digest.equals(hash)) return { ...refused("file drop hash refused", "FILE-DROP-HASH"), decryption_complete: false };\n',
    to: "",
  },
  {
    id: "M19",
    name: "file_hash",
    from: '  if (fileHash !== header.file_hash) return { ...refused("file drop hash refused", "FILE-DROP-HASH"), decryption_complete: false };\n',
    to: "",
  },
  {
    id: "M20",
    name: "count cap",
    from: "header.count > 64",
    to: "header.count > 1000000",
  },
  {
    id: "M21",
    name: "size cap",
    from: "size > 65536",
    to: "size > 10000000",
  },
  {
    id: "M22",
    name: "canonical header",
    from: "headerLine !== canonical(header)",
    to: "false",
  },
  {
    id: "M29",
    name: "ack frame_hash binding",
    from: "!packet || packet.frame_hash !== frame.packet_id",
    to: "!packet",
  },
];

const results = [];
try {
  for (const mutant of mutants) {
    const hits = original.split(mutant.from).length - 1;
    if (hits !== 1) {
      results.push({ id: mutant.id, name: mutant.name, status: "PATCH-MISS", hits });
      continue;
    }
    writeFileSync(target, original.replace(mutant.from, mutant.to));
    const run = spawnSync(
      process.execPath,
      ["--test", "contract/test/carriers.test.mjs"],
      { cwd: root, encoding: "utf8" },
    );
    const output = `${run.stdout || ""}\n${run.stderr || ""}`;
    let status = "CRASHED";
    if (run.status === 0) status = "SURVIVED";
    else if (!run.signal && /(^|\n)not ok /.test(output)) status = "KILLED";
    results.push({ id: mutant.id, name: mutant.name, status });
  }
} finally {
  writeFileSync(target, original);
}

const killed = results.filter((row) => row.status === "KILLED").length;
const crashed = results.filter((row) => row.status === "CRASHED").length;
const survived = results.filter((row) => row.status === "SURVIVED" || row.status === "PATCH-MISS");
for (const row of results) {
  process.stdout.write(`${row.id}\t${row.status}\t${row.name}\n`);
}
process.stdout.write(
  `runs contract/test/carriers.test.mjs only\n` +
    `pin test excluded: contract/test/drift-check.test.mjs\n` +
    `a process crash is CRASHED, not KILLED\n` +
    `killed ${killed} of ${results.length}\n` +
    `crashed ${crashed}\n` +
    `survived ${survived.length}\n`,
);
process.exit(survived.length === 0 && crashed === 0 ? 0 : 1);
