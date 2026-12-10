import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { canonical, canonicalBytes, emptyChain, sha256Hex, verifyFrame, acceptFrame } from "../lib/spine.mjs";
import { pair } from "./helpers.mjs";

const vector = JSON.parse(readFileSync(new URL("../plane-p-frame.vector.json", import.meta.url), "utf8"));

test("receipt bytes match the pinned vector and the four-field hash", () => {
  const four = canonicalBytes(vector.receipt_four_field);
  assert.equal(sha256Hex(four), vector.receipt_hash);
  assert.equal(canonical(vector.receipt).includes('"sig"'), true);
  const unsigned = { ...vector.receipt };
  delete unsigned.sig;
  assert.equal(canonical(unsigned), vector.receipt_canonical_utf8);
  const checked = verifyFrame(vector.receipt, { payload: Buffer.from(vector.payload_utf8, "utf8") });
  assert.equal(checked.ok, true, checked.reason);
  assert.equal(checked.decryption_complete, false);
});

test("receipt identity fields are the anchor plus payload_hash", () => {
  const receipt = vector.receipt;
  assert.equal(receipt.handle, "#CPV0CWYPXP4");
  assert.equal(receipt.seq, 1);
  assert.equal(receipt.prev_hash, "0".repeat(64));
  assert.notEqual(receipt.payload_hash, receipt.receipt_hash);
  const { a } = pair();
  assert.equal(receipt.public_key, a.publicKey);
  assert.equal(receipt.handle, a.handle);
});

test("a tampered receipt hash is refused and a second seq stores only with confirm", () => {
  const broken = { ...vector.receipt, receipt_hash: "ab".repeat(32) };
  assert.equal(verifyFrame(broken).reason, "signature does not verify");
  const chain = emptyChain();
  const stored = acceptFrame(chain, vector.receipt, {
    scope: "low_risk_write",
    confirm: true,
    payload: Buffer.from(vector.payload_utf8, "utf8"),
  });
  assert.equal(stored.ok, true, stored.reason);
  const again = acceptFrame(chain, vector.receipt, { scope: "low_risk_write", confirm: true });
  assert.equal(again.reason, "sequence replay");
});
