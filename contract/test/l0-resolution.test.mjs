import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { resolveL0 } from "../lib/spine.mjs";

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
  assert.equal(up.decryption_complete, false);
});

test("sidenet down falls back to hub sites and FragGate", () => {
  const down = resolveL0({ sidenetAvailable: false, query: "garden.aziel" });
  assert.equal(down.path, "hub-sites-fraggate");
  assert.equal(down.order, 2);
  assert.equal(down.used_fallback, true);
  assert.equal(down.reason, "sidenet down or not up yet");
});

test("cap-7 does not fall back when the sidenet is down", () => {
  for (const query of ["azgrid", "azgrid.az", "azbooth.aziel", "azcloak"]) {
    const up = resolveL0({ sidenetAvailable: true, query });
    const down = resolveL0({ sidenetAvailable: false, query });
    assert.equal(up.path, "cap7");
    assert.equal(down.path, "cap7");
    assert.equal(up.resolves_to_hub, false);
    assert.equal(down.resolves_to_hub, false);
    assert.equal(down.used_fallback, false);
  }
});

test("the same inputs always return the same path", () => {
  const first = resolveL0({ sidenetAvailable: false, query: "notes.aziel" });
  const second = resolveL0({ sidenetAvailable: false, query: "notes.aziel" });
  assert.deepEqual(first, second);
});
