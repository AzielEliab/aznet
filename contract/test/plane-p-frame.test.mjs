import assert from "node:assert/strict";
import { createHash, generateKeyPairSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  acceptFrame,
  b64urlEncode,
  canonical,
  canonicalBytes,
  emptyChain,
  GENESIS,
  handleFromPublicKey,
  sha256Hex,
  signBytes,
  verifyFrame,
  WIRE,
} from "../lib/spine.mjs";
import { pair, signed } from "./helpers.mjs";

const vector = JSON.parse(readFileSync(new URL("../plane-p-frame.vector.json", import.meta.url), "utf8"));
const ALLOW = { scope: "low_risk_write", confirm: true };

function generated() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const raw = Buffer.from(publicKey.export({ format: "der", type: "spki" })).subarray(12);
  const derived = handleFromPublicKey(raw);
  assert.equal(derived.ok, true);
  return { privateKey, publicKey: b64urlEncode(raw), handle: derived.handle };
}

function packet(src, dst, seq, prev, payload) {
  return signed(src.privateKey, {
    v: WIRE,
    kind: "packet",
    src_handle: src.handle,
    dst_handle: dst.handle,
    seq,
    prev_hash: prev,
    payload_hash: createHash("sha256").update(payload).digest("hex"),
    public_key: src.publicKey,
  });
}

test("pinned field order and bytes match a signature from the test seed", () => {
  const { a, b } = pair();
  assert.equal(a.handle, vector.handle_a);
  assert.equal(b.handle, vector.handle_b);
  const body = { ...vector.frame };
  delete body.sig;
  assert.deepEqual(Object.keys(body).sort(), vector.field_order);
  assert.equal(canonical(body), vector.canonical_utf8);
  assert.equal(sha256Hex(canonicalBytes(body)), vector.canonical_sha256);
  assert.equal(signBytes(a.privateKey, canonicalBytes(body)), vector.sig);
  const checked = verifyFrame(vector.frame, { payload: Buffer.from(vector.payload_utf8, "utf8") });
  assert.equal(checked.ok, true, checked.reason);
  assert.equal(checked.decryption_complete, false);
});

test("a generated key accepts one frame and refuses the five bad cases", () => {
  const src = generated();
  const dst = generated();
  const payload = Buffer.from("generated-packet", "utf8");
  const frame = packet(src, dst, 1, GENESIS, payload);
  const chain = emptyChain();
  const ok = acceptFrame(chain, frame, { ...ALLOW, payload });
  assert.equal(ok.ok, true, ok.reason);
  assert.equal(ok.decryption_complete, false);

  const tampered = verifyFrame(frame, { payload: Buffer.from("other-bytes", "utf8") });
  assert.equal(tampered.reason, "payload does not match payload_hash");

  const badSig = { ...frame, sig: `${frame.sig.slice(0, -1)}${frame.sig.endsWith("A") ? "B" : "A"}` };
  assert.equal(verifyFrame(badSig, { payload }).reason, "signature does not verify");

  const mismatch = { ...frame, public_key: dst.publicKey };
  assert.equal(verifyFrame(mismatch, { payload }).reason, "handle does not match the public key");

  const replay = acceptFrame(chain, frame, { ...ALLOW, payload });
  assert.equal(replay.reason, "sequence replay");

  const broken = packet(src, dst, 2, "11".repeat(32), payload);
  assert.equal(acceptFrame(chain, broken, { ...ALLOW, payload }).reason, "prev_hash does not match the previous frame");
});

test("ack levels arrive received, then verified, then stored", () => {
  const src = generated();
  const dst = generated();
  const payload = Buffer.from("ack-packet", "utf8");
  const payloadHash = createHash("sha256").update(payload).digest("hex");
  const packetId = payloadHash;
  const chain = emptyChain();
  const early = signed(dst.privateKey, {
    v: WIRE,
    kind: "ack",
    src_handle: dst.handle,
    dst_handle: src.handle,
    seq: 1,
    prev_hash: GENESIS,
    payload_hash: payloadHash,
    packet_id: packetId,
    ack_level: "stored",
    public_key: dst.publicKey,
  });
  assert.equal(acceptFrame(chain, early, { ...ALLOW, payload }).reason, "ack level out of order");

  let prev = GENESIS;
  for (const [index, ackLevel] of ["received", "verified", "stored"].entries()) {
    const frame = signed(dst.privateKey, {
      v: WIRE,
      kind: "ack",
      src_handle: dst.handle,
      dst_handle: src.handle,
      seq: index + 1,
      prev_hash: prev,
      payload_hash: payloadHash,
      packet_id: packetId,
      ack_level: ackLevel,
      public_key: dst.publicKey,
    });
    const result = acceptFrame(chain, frame, { ...ALLOW, payload });
    assert.equal(result.ok, true, result.reason);
    prev = result.frame_hash;
  }
  assert.deepEqual(chain.acks[packetId].levels, ["received", "verified", "stored"]);
});
