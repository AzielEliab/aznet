// AUD-057: Worker pair tokens come from a CSPRNG; presented pair_token is verified on unlock/stamp.
import assert from "node:assert/strict";
import { handleRuntimeApi } from "../workers/download-tracker/src/runtime.js";

async function post(path, body) {
  const req = new Request("https://aznet.example" + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const res = await handleRuntimeApi(req, new URL(req.url), {});
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const ts = "2026-09-06T12:00:00Z";
const p1 = await post("/v1/pair_status", { timestamp: ts });
const p2 = await post("/v1/pair_status", { timestamp: ts });
assert.equal(p1.status, 200, JSON.stringify(p1.data));
const t1 = p1.data.receipt.pair_token;
const t2 = p2.data.receipt.pair_token;
assert.match(t1, /^[0-9a-f]{64}$/);
assert.match(t2, /^[0-9a-f]{64}$/);
assert.notEqual(t1, t2, "same inputs must not yield the same token");

const ledger = p1.data.ledger;
const bad = await post("/v1/unlock", { ledger, pair_token: "0".repeat(64) });
assert.ok(bad.status >= 400 || bad.data.ok === false, "wrong presented token must be refused: " + JSON.stringify(bad.data));
const good = await post("/v1/unlock", { ledger, pair_token: t1 });
assert.equal(good.status, 200, JSON.stringify(good.data));
assert.equal(good.data.receipt.pair_token, t1);
const compat = await post("/v1/unlock", { ledger });
assert.equal(compat.status, 200, "unlock without presented token stays backward compatible");
const badStamp = await post("/v1/stamp", { ledger: good.data.ledger, hash_hex: "a".repeat(64), pair_token: "f".repeat(64) });
assert.ok(badStamp.status >= 400 || badStamp.data.ok === false, "wrong presented token on stamp must be refused");
const goodStamp = await post("/v1/stamp", { ledger: good.data.ledger, hash_hex: "a".repeat(64), pair_token: t1 });
assert.equal(goodStamp.status, 200, JSON.stringify(goodStamp.data));
console.log("AUD-057 worker pair token checks passed");
