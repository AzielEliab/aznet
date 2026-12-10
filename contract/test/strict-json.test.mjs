import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import {
  canonical,
  canonicalBytes,
  emptyChain,
  parseStrictJson,
  signBytes,
  verifyBytes,
  verifyFrame,
  acceptFrame,
  GENESIS,
  WIRE,
} from "../lib/spine.mjs";
import { pair, withSig } from "./helpers.mjs";

function pythonAgrees(body, publicKey, sig) {
  const run = spawnSync(
    "python3",
    [
      "-c",
      [
        "import json, sys",
        "sys.path.insert(0, '.')",
        "from aznet.names.codec import canonicalize, b64url_decode",
        "from aznet.names.ed25519 import verify",
        "msg = json.loads(sys.stdin.read())",
        "canon = canonicalize(msg['body'])",
        "ok = verify(b64url_decode(msg['public_key']), canon.encode(), b64url_decode(msg['sig']))",
        "print(canon)",
        "print('true' if ok else 'false')",
      ].join("\n"),
    ],
    {
      input: JSON.stringify({ body, public_key: publicKey, sig }),
      encoding: "utf8",
    },
  );
  assert.equal(run.status, 0, run.stderr);
  const [bytes, verdict] = run.stdout.trim().split("\n");
  return { bytes, ok: verdict === "true" };
}

test("duplicate json keys are rejected for a frame and for a pin file", () => {
  assert.throws(
    () => parseStrictJson('{"v":"AZN-SPINE-FRAME-1.0","v":"OTHER"}'),
    (err) => err.code === "DUPLICATE_JSON_KEY",
  );
});

test("an own __proto__ key is covered or rejected, and Python agrees", () => {
  const { a, b } = pair();
  const payload = Buffer.from("proto-packet", "utf8");
  const plain = withSig(a.privateKey, {
    v: WIRE,
    kind: "packet",
    src_handle: a.handle,
    dst_handle: b.handle,
    seq: 1,
    prev_hash: GENESIS,
    payload_hash: "ab".repeat(32),
    public_key: a.publicKey,
  });
  const stripped = { ...plain };
  delete stripped.sig;
  const withProto = parseStrictJson(`{"__proto__":{"x":1},${canonical(stripped).slice(1)}`);
  assert.equal(Object.keys(withProto).includes("__proto__"), true);
  const covered = canonical(withProto);
  const nodeBytes = canonicalBytes(withProto).toString("utf8");
  assert.equal(nodeBytes, covered);
  const coveredSig = signBytes(a.privateKey, Buffer.from(covered, "utf8"));
  assert.equal(verifyBytes(a.raw, Buffer.from(covered, "utf8"), coveredSig), true);
  const pyCovered = pythonAgrees(withProto, a.publicKey, coveredSig);
  assert.equal(pyCovered.bytes, covered);
  assert.equal(pyCovered.ok, true);

  const omitted = pythonAgrees(withProto, a.publicKey, plain.sig);
  assert.equal(omitted.ok, false);
  assert.equal(verifyBytes(a.raw, Buffer.from(covered, "utf8"), plain.sig), false);

  const smuggled = parseStrictJson(canonical(withProto));
  smuggled.sig = plain.sig;
  const refused = verifyFrame(smuggled, { payload });
  assert.equal(refused.ok, false);
  const chain = emptyChain();
  const stored = acceptFrame(chain, smuggled, {
    scope: "low_risk_write",
    confirm: true,
    payload,
    expected_tip: GENESIS,
  });
  assert.equal(stored.ok, false);
  assert.equal(Object.keys(chain.records.packets).length, 0);
});
