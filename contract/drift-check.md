# AZN-LOCKSTEP-MIRROR-1.0

**Author:** Aziel Eliab
**License:** Apache-2.0

`AZ-LOCKSTEP-1.0` exists. It is `AzielEliab/aziel-runtime` `docs/LOCKSTEP.md` at `2f916f747bcf273b84ae63cf449e6db530c449f6`. That checker keeps runtime, AZInterface, and AZ-OS on one contract by hashing canonical JSON. `src/lockstep/consumer.js` is that trio's file. This script does not import it. The four repos pinned here are not those three legs.

`node contract/drift-check.mjs` reads [pins.json](pins.json). `files` holds SHA-256 of every contract file except `pins.json` and the test directory. JSON is hashed as canonical bytes (sorted keys, comma and colon separators). Other files are hashed as raw UTF-8. The script recomputes each digest and fails closed when one differs, when a pin is missing, or when a pin is all zeros. A feature is `required` or `gap`. A `required` marker that is absent is missing wiring. A `gap` is reported and is not deleted. The script does not rewrite a pin and it does not open a socket.

Pinned commits, read on 2026-12-10:

| Repo | SHA |
| --- | --- |
| qnm-node | `73c442fec0b106008f905777e62b9d7c8df6ec6a` |
| miragegrid | `ee6a2b790ef6734cedaacf06538839f2c7bbedfa` |
| azbrowser | `da254b7425872d9e7d585fd34d352a474b44fc5d` |
| azieltether | `69cada3f614801ae317ef930c30d52d0e38c6e8f` |

Gaps at those commits: qnm-node does not send `AZN-SPINE-FRAME-1.0`; azbrowser and azieltether have no spine frame; `docs/CAP7-SHUFFLE-1.0.md` still stamps `resolves_to_hub` true for the real four.
