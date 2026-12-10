# AZN-L0-ORDER-1.0

**Author:** Aziel Eliab
**License:** Apache-2.0

L0 is both the AZnet sidenet and the hub sites / FragGate path. Resolution tries the sidenet first. When the sidenet is down or not up yet, it uses the hub sites / FragGate path. The check is a pure function. It does not open a socket.

Cap-7 names do not use that fallback. On a Cap-7 answer the field is `cap7_resolves_to_hub`, and it stays false. The hub fallback does not use that field. Its `answer_scope` is `hub-sites-fraggate`, and the answer carries a receipt whose `receipt_hash` is the four-field hash of the fallback.

A Cap-7 decoy (`azbooth`, `azflag`, `azstandby`) is marked `decoy: true`. `azflag`, `azstandby`, `azcloak`, `azvault`, and `azshift` also set `pairing_required` and refuse until `paired` is true. `azgrid.az.aziel` is refused. A name is one label, `label.az`, or `label.aziel`. Each label is only `a-z`, `0-9`, and hyphen, in DNS label shape. NUL, zero-width characters, and fullwidth letters are refused. They do not fall back to the hub and they do not get a receipt.

The fallback receipt is a hash of that decision. It has no Ed25519 signature. `prev_hash` on it is the caller-supplied `prevHash` when that value is 64 lowercase hex, otherwise 64 zero hex. `receipt_hash` is a separate four-field hash.

| Order | Path | When |
| --- | --- | --- |
| 1 | `aznet-sidenet` | The sidenet is up. |
| 2 | `hub-sites-fraggate` | The sidenet is down or not up yet. |
| none | `cap7` | A Cap-7 label. No hub fallback. |

## What the code does today

This order is not implemented in this repo. `docs/AZN-SIDENET-1.0.md` still says L0 is the public FragGate path, and the mesh layer sits beside it. `AzielEliab/aziel-runtime` `docs/designs/ORIGIN-CUTOVER-1.0.md` at `2f916f747bcf273b84ae63cf449e6db530c449f6` calls L0 the existing AZNet side-net. `docs/designs/FED-MESH-1.0.md` calls L0 the public path. This file records the 2026-12-10 order. It does not change `aznet/sidenet.py`.
