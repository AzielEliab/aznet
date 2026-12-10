# AZNet

**Silent verification SIDE-NET — hash continuity without hosting**

Aziel Eliab
September 2026
License: Apache-2.0
Spec: AZN-WP-0.1

> Truth Is No Defense — .AZNet — AZ.

## Abstract

AZNet is an open-source silent verification side-net. It is not an
alternate internet. It does not host payloads. It does not store keys
or user content. It mirrors cryptographic hashes so a device-local
silent node can verify continuity without granting anyone authority
over the node.

The Worker homepage is a control-plane / demo garden. Honest scope:
the hosted surface demonstrates the garden, the Memorial, stamps, and
receipts. The real posture is device-local.

AZnet + AZ Browser are both required to run. AZ Browser views the
side-net. FragGate unlocks access. StaticClock stamps time.

This document is the specification implemented by the `aznet`
Python package (v0.1.0). Forks are welcome and always allowed.

---

## 1. Purpose

Networks that host become networks that rule. AZNet refuses that
trade. Verification is enough. Presence does not become authority.
When integrity fails, the node withdraws. Silence is the security
model, not persuasion.

Whitepaper themes:

- **Node sovereignty** — the device-local silent node is first.
- **Hash continuity** — SHA-256 lattice receipts; genesis and tip.
- **Integrity refusal / isolation** — refuse leakage; isolate rather than coerce.
- **Memorial ledger** — terminal compromise is recorded, not exploited.
- **Cold storage** — hashes survive without payloads.
- **No persuasion / engagement optimization** — no favorites, ranks, or analytics.

---

## 2. Invariants

| Id | Rule |
|----|------|
| I1 | Hashes only. `payload`, `keys`, `user_content` are always `ABSENT`. |
| I2 | Presence without authority. Garden is non-ranked. No favorites. |
| I3 | Withdrawal over coercion. A node may leave. Nothing forces stay. |
| I4 | Silence as security. No analytics, personalization, or engagement. |
| I5 | Hash continuity. Append-only SHA-256 lattice. |
| I6 | UI is a mandatory witness. Altered UI terminates and writes a Memorial. |
| I7 | Pairing required. AZnet + AZ Browser both required to run. |
| I8 | Memorial is non-actionable. Genesis / final hash, timestamps, closed-set summary. No exploit details. |
| I9 | Worker is a demo garden. Device-local silent node is the real posture. |
| I10 | No persuasion / engagement optimization. |

---

## 3. Custodian Garden / Gold Pages

A shifting, non-ranked directory of hashes. Cards rotate by
StaticClock stamp. Hover reveal. Click is manual intent. There is no
favorite list, no personalization, and no analytics.

Demo cards on the Worker are public labels hashed in-process. They
are not user content and not payloads.

---

## 4. Stamping ledger

A TemporalLock-style stamp binds a hash to a StaticClock advisory
stamp. The stamp is a receipt. It is not a scheduler and not a host.

---

## 5. Memorial ledger

Terminal compromise writes:

- `genesis_hash`
- `final_hash`
- `timestamp` / `date_stamp`
- `reason` / `summary` from a closed set: `ui_altered`,
  `integrity_refuse`, `node_withdraw`, `pair_broken`, `witness_fail`,
  `isolation`

No exploit details. No payloads. No keys.

---

## 6. Pairing

AZnet, AZ Browser, and FragGate are separate software with separate Worker
UIs. Do not embed AZnet chrome inside AZ Browser or FragGate. ONE FragGate
door. Agents call `slug=aznet` only through FragGate.

Functional order only: issue a `pair_token`, then set FragGate
`pair_flag`, then garden / stamp / memorial writes. Health, skill,
pair_status, and time remain available so an operator can complete the pair.
AZ Browser may view side-net status from its own UI by calling this
runtime.

AZ Browser: https://github.com/AzielEliab/azbrowser

Do not wire Lumen, AZInterface, AZ-OS Hub, or Interface products.

The Worker homepage shows a suite Live Nodes strip. `/v1/fraggate/*`,
`/v1/runtime/*`, and `/v1/mesh/*` PROXY to aziel-runtime. Suite mesh
default OFF. QNM rollup is live|locked|isolated counts only. No Node
Gate. No auto-heal. Not an anonymity network. Anon-broadcast is not a
publish path. AZNet remains a silent verification side-net; the Worker
is still a control-plane / demo garden.

---

## 7. UI witness

The local AZnet page is served by `aznet ui` from `aznet.ui`. A witness
measures two byte strings on that launch path: the UI template loaded
in this process (`PAGE`, before per-request substitutions) and the
`aznet/ui.py` file itself. Each measurement is compared with the digest
pinned in `aznet.witness`. The recorded `witness_hash` is the template
digest. A SHA-256 of the marker, the section ids, and the spec does not
attest the loaded UI. If either measurement differs, or the presented
digest is not the template measurement, AZnet writes a Memorial
(`ui_altered`).

This attests those two byte strings on this process. It does not attest
the document a browser has executed, a Worker deployment, or a
signature. No signature is checked.

The Worker route `POST /v1/witness` still compares the section-list
digest. That comparison does not measure the homepage bytes.

Required section ids in the template: garden, memorial, stamps,
receipts, pair, unlock, staticclock.

Marker: `Truth Is No Defense — .AZNet — AZ.`

---

## 8. Mesh names (AZN-NAME-1.0)

The naming library resolves `.aziel` names and the Cap-7 `.az` aliases
from a local signed ledger. Handles and name statements follow
FED-MESH-1.0. A friendly name is served only after an 8-bit proof-of-work,
72 hours on this ledger, and 2 witness handles. Four hub-mirror names are
reserved and three slots are user claims. A label blocklist refuses names
at claim time. A self-signed isolation record, evidence hash only, stops
that handle's names from being served. An appeal does not lift isolation.
It is a parallel
namespace for callers of the resolver. Regular browsers do not see
`.aziel`. Nothing in this software registers a TLD with ICANN.

`.az` remains Azerbaijan's ccTLD. Names outside the Cap-7 allowlist fall
through to normal DNS. Cap-7 is the mesh duplication layer: standard
internet does not reach it, and those mesh names do not resolve to the
hubs. The internet reaches `AZ.AzielEliab.AZ`, `AZ.AzielCorpusLibrary.AZ`,
`AZ.Godlock.AZ`, and `AZ.HeDidntJump.AZ` through the hub HTTPS sites.
AZNet still does not host payloads. Private keys stay on the node.

See [AZN-NAME-1.0.md](AZN-NAME-1.0.md).

## 9. Sidenet (AZN-SIDENET-1.0)

AZnet is the sidenet. The mesh layer is additive. The public FragGate
path stays L0 and is not a second door. Softwares stays frozen.

Cap-7 mesh DNS pairing is the local seven-label map. Public DNS for
those names is SLOT. The qnm peer bearer is SLOT because this process
does not open it. Survival is an inventory: LIVE only where this code
runs, SLOT where a copy is not here, and public ICANN is refused.
`independent_live_shelves` is 0.

AZ Browser reads that map. Pairing stays order and token. The products
stay separate. The map does not add fields to an AZN-WP-0.1 receipt.

See [AZN-SIDENET-1.0.md](AZN-SIDENET-1.0.md).

## 10. Honest banner

THIS IS: a silent verification SIDE-NET.
THIS IS NOT: an alt internet, a host, a payload store, a VPN, or a key store.

Author: Aziel Eliab only.
License: Apache-2.0.
Forks are welcome and always allowed.
