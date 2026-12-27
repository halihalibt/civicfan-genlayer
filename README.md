# CivicFan

[Open CivicFan](https://halihalibt.github.io/civicfan-genlayer/) · [Studionet contract](https://explorer-studio.genlayer.com/address/0x09aFe284674CffD7905453b8DE0564Fa34B18E0f) · [Source](contract.py) · [Receipts](evidence.json)

When a working group nominates two people from the same bloc, a substantial minority can lose every seat. CivicFan lets a clerk file public letters and a proposed committee. A reviewer can trace a representation failure back to the actual letters and countersign a specific repair.

![Assembly review](preview.png)

## Review a decision

1. Open [Harbor Assembly](https://halihalibt.github.io/civicfan-genlayer/?id=1). Read L03 through L05. They all endorse Cy, yet Ada and Bo would leave all three letters unrepresented.
2. Switch from Proposed to Resolution. The repair keeps Ada and adds Cy. Coverage moves from three to six letters. The colored sectors identify nominees. The dots are decorative, and the fraction below counts represented letters.
3. Compare [a qualifying proposal](https://halihalibt.github.io/civicfan-genlayer/?id=2) and [a conditional nomination](https://halihalibt.github.io/civicfan-genlayer/?id=3). Uncertain entries stop publication.
4. Connect a wallet and choose **New assembly**. Submit five distinct names, two or three proposed seats and four to nine letters. Have a second wallet inspect the result and sign the exact recommended slate.

## What validators settle

A clerk could selectively interpret a conditional statement as unconditional support. The contract gives each validator the same original letters and ordered nominees. They independently reconstruct the full matrix of affirmative, absent or opposed, and uncertain positions. The proposed slate is excluded from the prompt. A disagreeing cell invalidates the comparison even if the same committee would win.

For each level ℓ from committee size k down to 1, take voters with fewer than ℓ approved seats. For every set of ℓ nominees, find all such voters approving the set. A group of size g violates extended justified representation when g × k ≥ ℓ × number of letters. The stored witness includes group members, common names and level.

All ten committees of the required size are checked. Valid committees earn 0, 6, 9 or 11 sixths for zero through three approvals on each letter. This is proportional approval voting with integer scores. Ties retain more proposed seats, then favor lower candidate indices. A compliant proposal stays unchanged. The `best` field records the highest-scoring compliant alternative.

## Contract interface

- `file(title, nominees, letters, slate)` appends a case. Name limits are 70 characters for the assembly and 40 for each nominee. Letters have a 220-character limit. Seats are sorted unique zero-based indices.
- `countersign(number, expected)` permits any address other than the filer to publish the exact recommended indices once. READY and REPAIR can advance to PUBLISHED. CLARIFY requires a new filing.
- The offline suite independently enumerates every voter coalition for 1,000 committee checks.

This is an advisory audit. A second address proves a different signer, without authenticating an appointed reviewer. The clerk controls the submitted corpus. Missing letters, identity, duplicates and representativeness require separate oversight. Never upload private correspondence.

## Reproduce and verify

Stable Studionet, chain 61999, `https://studio.genlayer.com/api`. The constructor takes no arguments. Call `size()` for the latest sequential number. Read `inspect(number)` for JSON or an empty string. Use one-based record numbers and `latest-final` reads.

Use Node 24 and Python 3.12. Run the following from the repository root.

```sh
npm ci
python -m unittest -v
npm run verify
npm run build
npm run dev
```

The offline tests replay fixed observations through a host double and exercise disagreement. The read-only verifier checks deployed source bytes, final execution, validator votes and current state against [the recorded run](evidence.json). A network outage can interrupt verification.

The browser uses an injected wallet on chain 61999 or a temporary test session funded by the Studio faucet. It remembers a pending transaction ID across refreshes and checks execution after finality. Refreshing loses the test key. Use a persistent wallet if you need the same identity later. A saved snapshot is labeled when live reads are unavailable. The last receipt below came from a browser session refreshed during the acceptance window.

For a separate deployment, `npm run exercise` uses ephemeral test accounts, the Studio faucet and [example calls](examples.json). Each tuple contains a wallet index, method and arguments. This command makes real test-network writes and saves an ignored `run.json`. Use a clean directory. Keep the process running since private keys are memory-only. Model outputs may vary or fail to agree. Independent checks cannot rule out correlated interpretation errors or prompt injection.

[1 · deploy](https://explorer-studio.genlayer.com/transactions/0xce45c3fe68f8009c58304457f4d73fec950e9dfe6d820c04e9515a7c95b0793f) · [2 · file](https://explorer-studio.genlayer.com/transactions/0x44b86cdece2a656b9b2c988c0441a0dd022181f22d1766035ac17291667bf4df) · [3 · countersign](https://explorer-studio.genlayer.com/transactions/0x570de4de75f7525191d21f5b477fb0f06630ec9eb1f4628ba51236bcc78e7ec6) · [4 · file](https://explorer-studio.genlayer.com/transactions/0xa6624287480188844f93ceede8859a9663548eec2130baa13e2a8e8cf24d5342) · [5 · file](https://explorer-studio.genlayer.com/transactions/0x7ad1c60607c54913156ba223a4b3c46dc915cfc8a90cfc4a08b97c97e75fec4e) · [6 · file in browser](https://explorer-studio.genlayer.com/transactions/0x06a20b68a9e30f96cbbffddbfaa51bba77a4ec32a3fdd2561ce2b7d4c1ac0bc0)
