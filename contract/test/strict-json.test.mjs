import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import {
  canonical,
  canonicalBytes,
  emptyChain,
  parseStrictJson,
  sha256Hex,
  signBytes,
  verifyBytes,
  verifyFrameBytes,
  acceptFrame,
  GENESIS,
  WIRE,
  StrictJsonError,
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
  const payloadHash = sha256Hex(payload);
  const plain = withSig(a.privateKey, {
    v: WIRE,
    kind: "packet",
    src_handle: a.handle,
    dst_handle: b.handle,
    seq: 1,
    prev_hash: GENESIS,
    payload_hash: payloadHash,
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

  const smuggled = `{"__proto__":{"x":1},${canonical(stripped).slice(1, -1)},"sig":${JSON.stringify(plain.sig)}}`;
  const clean = verifyFrameBytes(canonical(plain), { payload });
  assert.equal(clean.ok, true, clean.reason);
  const refused = verifyFrameBytes(smuggled, { payload });
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, "frame fields refused");
  const chain = emptyChain();
  const stored = acceptFrame(chain, parseStrictJson(smuggled), {
    scope: "low_risk_write",
    confirm: true,
    payload,
    expected_tip: GENESIS,
  });
  assert.equal(stored.ok, false);
  assert.equal(stored.reason, "frame fields refused");
  assert.equal(Object.keys(chain.records.packets).length, 0);
});

test("unsafe integers and deep nesting throw StrictJsonError", () => {
  assert.throws(
    () => parseStrictJson('{"seq":9007199254740993}'),
    (err) => err instanceof StrictJsonError && err.code === "UNSAFE_INTEGER",
  );
  let deep = "0";
  for (let i = 0; i < 40; i += 1) deep = `{"n":${deep}}`;
  assert.throws(
    () => parseStrictJson(deep),
    (err) => err instanceof StrictJsonError && err.code === "JSON_DEPTH" && !(err instanceof RangeError),
  );
});

test("accessors, symbols, and non-enumerable keys are refused, and a proxy is snapshotted", () => {
  const { a, b } = pair();
  const payload = Buffer.from("snap-packet", "utf8");
  const payloadHash = sha256Hex(payload);
  const base = {
    v: WIRE,
    kind: "packet",
    src_handle: a.handle,
    dst_handle: b.handle,
    seq: 1,
    prev_hash: GENESIS,
    payload_hash: payloadHash,
    public_key: a.publicKey,
  };
  const body = withSig(a.privateKey, base);
  const accessor = Object.defineProperty({ ...body }, "dst_handle", {
    enumerable: true,
    configurable: true,
    get() {
      return "#NOTADESTINATION";
    },
  });
  assert.equal(acceptFrame(emptyChain(), accessor, {
    scope: "low_risk_write",
    confirm: true,
    payload,
    expected_tip: GENESIS,
  }).reason, "accessor refused");
  const hidden = { ...body };
  Object.defineProperty(hidden, "extra", { enumerable: false, value: 1 });
  assert.equal(verifyFrameBytes(JSON.stringify(body), { payload }).ok, true);
  assert.equal(acceptFrame(emptyChain(), hidden, {
    scope: "low_risk_write",
    confirm: true,
    payload,
    expected_tip: GENESIS,
  }).reason, "non-enumerable key refused");
  const marked = { ...body };
  marked[Symbol.for("extra")] = 1;
  assert.equal(acceptFrame(emptyChain(), marked, {
    scope: "low_risk_write",
    confirm: true,
    payload,
    expected_tip: GENESIS,
  }).reason, "symbol key refused");
  const target = { ...body };
  const proxy = new Proxy(target, { get: (obj, key, recv) => Reflect.get(obj, key, recv) });
  const chain = emptyChain();
  const stored = acceptFrame(chain, proxy, {
    scope: "low_risk_write",
    confirm: true,
    payload,
    expected_tip: GENESIS,
  });
  assert.equal(stored.ok, true, stored.reason);
  target.dst_handle = "#ZZZZZZZZZZZ";
  assert.equal(chain.records.packets[stored.frame_hash].dst_handle, b.handle);
});
