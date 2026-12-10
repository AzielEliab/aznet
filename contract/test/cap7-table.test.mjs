import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkCap7 } from "../lib/spine.mjs";

const table = JSON.parse(readFileSync(new URL("../cap7-table.json", import.meta.url), "utf8"));

test("cap7 table pins seven names, two gateways, and resolves_to_hub false", () => {
  const result = checkCap7(table);
  assert.equal(result.ok, true, result.reason);
  assert.equal(table.cap7_is_icann, false);
  assert.equal(table.public_icann, false);
  assert.equal(table.public_egress, false);
  assert.equal(table.entries.length, 7);
  const real = table.entries.filter((row) => row.kind === "real").map((row) => row.label);
  const decoy = table.entries.filter((row) => row.kind === "decoy").map((row) => row.label);
  assert.deepEqual(real, ["azgrid", "azcloak", "azvault", "azshift"]);
  assert.deepEqual(decoy, ["azbooth", "azflag", "azstandby"]);
  const gateways = table.entries.filter((row) => row.access === "public_gateway").map((row) => row.label);
  assert.deepEqual(gateways, ["azgrid", "azbooth"]);
  for (const row of table.entries) {
    assert.equal(row.resolves_to_hub, false);
    assert.equal(row.public_icann, false);
    assert.equal(row.public_egress, false);
  }
  const paired = table.entries.filter((row) => row.access === "pairing_and_azbrowser_flag");
  assert.equal(paired.length, 5);
});

test("per-node slots do not replace the decoys", () => {
  assert.deepEqual(table.per_node_aziel_slots.reserved, ["ae", "corpus", "godlock", "hdj"]);
  assert.equal(table.per_node_aziel_slots.user_claimable, 3);
  assert.equal(table.per_node_aziel_slots.replaces_decoys, false);
});

test("a true resolves_to_hub is refused", () => {
  const broken = structuredClone(table);
  broken.entries[0].resolves_to_hub = true;
  assert.equal(checkCap7(broken).reason, "resolves_to_hub must be false");
});
