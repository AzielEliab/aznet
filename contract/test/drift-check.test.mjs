import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkDrift, corpusText } from "../drift-check.mjs";

const pins = JSON.parse(readFileSync(new URL("../pins.json", import.meta.url), "utf8"));

test("the pin reports gaps and does not remove features", () => {
  const frozen = JSON.stringify(pins);
  const report = checkDrift(pins, corpusText());
  assert.equal(report.ok, true, JSON.stringify(report.missing));
  assert.equal(report.removals.length, 0);
  assert.equal(report.removes_features, false);
  assert.equal(report.network, false);
  assert.equal(report.pins_unchanged, true);
  assert.equal(JSON.stringify(pins), frozen);
  const gapIds = report.gaps.map((row) => row.id).sort();
  assert.deepEqual(gapIds, [
    "azbrowser-spine-frame",
    "azieltether-spine-frame",
    "cap7-shuffle-resolves-to-hub",
    "qnm-spine-send",
  ]);
  assert.equal(pins.repos.length, 4);
  for (const row of pins.repos) assert.match(row.sha, /^[0-9a-f]{40}$/);
});

test("a missing native marker is reported and the pin is left in place", () => {
  const frozen = JSON.stringify(pins);
  const text = corpusText().replaceAll("AZN-SPINE-FRAME-1.0", "REMOVED-WIRE");
  const report = checkDrift(pins, text);
  assert.equal(report.ok, false);
  assert.equal(report.missing.some((row) => row.id === "spine-wire" && row.reason === "missing wiring"), true);
  assert.equal(report.removals.length, 0);
  assert.equal(JSON.stringify(pins), frozen);
  assert.equal(report.gaps.length, 4);
});
