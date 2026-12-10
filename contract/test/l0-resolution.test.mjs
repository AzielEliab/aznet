import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { canonicalBytes, resolveL0, sha256Hex } from "../lib/spine.mjs";

const source = readFileSync(new URL("../lib/spine.mjs", import.meta.url), "utf8");

test("the resolver source does not open a network", () => {
  assert.equal(source.includes("fetch("), false);
  assert.equal(source.includes("http.request"), false);
  assert.equal(source.includes("net.connect"), false);
  assert.equal(source.includes("node:net"), false);
});

test("sidenet up uses the sidenet and does not fall back", () => {
  const up = resolveL0({ sidenetAvailable: true, query: "garden.aziel" });
  assert.equal(up.path, "aznet-sidenet");
  assert.equal(up.order, 1);
  assert.equal(up.used_fallback, false);
  assert.equal(up.answer_scope, "aznet-sidenet");
  assert.equal(Object.hasOwn(up, "resolves_to_hub"), false);
  assert.equal(up.decryption_complete, false);
  assert.equal(up.receipt, undefined);
});

test("sidenet down falls back to hub sites and carries a receipt", () => {
  const down = resolveL0({ sidenetAvailable: false, query: "garden.aziel" });
  assert.equal(down.path, "hub-sites-fraggate");
  assert.equal(down.order, 2);
  assert.equal(down.used_fallback, true);
  assert.equal(down.answer_scope, "hub-sites-fraggate");
  assert.equal(Object.hasOwn(down, "resolves_to_hub"), false);
  assert.equal(down.reason, "sidenet down or not up yet");
  assert.equal(down.receipt.kind, "l0-fallback");
  assert.equal(sha256Hex(canonicalBytes(down.receipt.four_field)), down.receipt.receipt_hash);
  assert.notEqual(down.receipt.prev_hash, down.receipt.receipt_hash);
});

test("cap-7 does not fall back, decoys are marked, and pairing is a gate", () => {
  for (const query of ["azgrid", "azgrid.az", "azbooth.aziel"]) {
    const up = resolveL0({ sidenetAvailable: true, query });
    const down = resolveL0({ sidenetAvailable: false, query });
    assert.equal(up.path, "cap7");
    assert.equal(down.path, "cap7");
    assert.equal(up.cap7_resolves_to_hub, false);
    assert.equal(down.cap7_resolves_to_hub, false);
    assert.equal(down.used_fallback, false);
    assert.equal(up.ok, true);
  }
  assert.equal(resolveL0({ sidenetAvailable: true, query: "azbooth" }).decoy, true);
  assert.equal(resolveL0({ sidenetAvailable: true, query: "azbooth" }).pairing_required, false);
  assert.equal(resolveL0({ sidenetAvailable: true, query: "azgrid" }).decoy, false);
  const closed = resolveL0({ sidenetAvailable: false, query: "azflag.aziel" });
  assert.equal(closed.ok, false);
  assert.equal(closed.decoy, true);
  assert.equal(closed.pairing_required, true);
  assert.equal(closed.reason, "pairing and azbrowser flag required");
  const open = resolveL0({ sidenetAvailable: false, query: "azflag", paired: true });
  assert.equal(open.ok, true);
  assert.equal(open.decoy, true);
  const cloak = resolveL0({ sidenetAvailable: true, query: "azcloak" });
  assert.equal(cloak.ok, false);
  assert.equal(cloak.decoy, false);
  assert.equal(cloak.pairing_required, true);
});

test("azgrid.az.aziel is refused", () => {
  const answer = resolveL0({ sidenetAvailable: true, query: "azgrid.az.aziel" });
  assert.equal(answer.ok, false);
  assert.equal(answer.reason, "name refused");
  assert.equal(answer.path, undefined);
});

test("the same inputs always return the same path", () => {
  const first = resolveL0({ sidenetAvailable: false, query: "notes.aziel" });
  const second = resolveL0({ sidenetAvailable: false, query: "notes.aziel" });
  assert.deepEqual(first, second);
});
