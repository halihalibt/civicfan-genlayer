# CivicFan

A committee can leave a cohesive minority without a seat. CivicFan examines the signed letters behind a proposal and shows exactly which group is left out. No clerk supplies an approval table.

![Assembly review](preview.png)

## Review Harbor Assembly

Open [case 1](https://halihalibt.github.io/civicfan-genlayer/?id=1). Expand the signature trail. Member L04 originally supported Cy **only if** the hours changed. The first assessment recorded an unresolved endorsement and blocked publication. Only that wallet could replace its letter. The superseded text and interpretation remain in history.

The second assessment finds L03 and L04 jointly approving Cy. Neither has a nominee on the proposed committee. With two seats and four letters, the two members meet one quota. Switch to **Resolution** to see Ada and Cy cover all four letters. Each fan sector denotes a nominee. Its dots are decorative.

## Authority and transitions

1. A clerk calls `convene(title, nominees, slate, members, reviewer)` with five distinct names, two or three sorted nominee indices, four to nine wallet addresses and an independent reviewer. The three roles must be disjoint. Names are limited to 40 characters and titles to 70.
2. Share the numbered URL. Each roster member signs one public letter of up to 220 characters with `endorse(number, letter)`. The last signature advances COLLECTING to SUBMITTED. A clerk cannot enter, drop or overwrite another person's letter.
3. Anyone can call `assess(number, revision)`. Each validator independently interprets the same signed corpus without seeing the proposed seats. The application never accepts a matrix as input.
4. CLARIFY blocks publication. Only an author with an unresolved cell can call `clarify(number, revision, replacement)`. The prior interpretation and text are preserved. Each correction requires another full audit. At most nine corrections are allowed.
5. The preassigned reviewer calls `countersign(number, revision, expected)` for a READY or REPAIR recommendation. Both the revision and exact seat indices must match. PUBLISHED is terminal.

## Trust and equivalence

Interpreting reversals, conditional statements and quoted opinions is the trust boundary. Without validator review, a clerk or off-chain interpreter would decide how each signed letter counted. Asking for checkboxes would eliminate the audit of the actual correspondence.

Nomination and endorsement are equivalent firm support. Explicit opposition and silence both yield zero under this approval rule. Conditional and unresolved statements both stop publication. Validators compare the complete normalized matrix. Even a single material change fails comparison. Tests cover both equivalent descriptions and a conditional statement incorrectly upgraded to firm support.

For a committee of size k, inspect each level ℓ from k down to 1. Find voters with fewer than ℓ approved seats who share ℓ approved nominees. A group of size g witnesses a breach of extended justified representation when g × k ≥ ℓ × number of letters. The audit checks all ten alternatives. Eligible committees score 0, 6, 9 or 11 sixths per member with zero through three seated approvals. Ties retain more proposed seats, then favor lower indices. A qualifying proposal remains unchanged. Tests compare the algorithm against explicit coalition enumeration.

The clerk still selects the roster and candidates. Wallet separation cannot prove human independence or protect against collusion. A missing member can prevent completion. Text is public. Independent models may share a misinterpretation. Use this for advisory review only.

## Version boundary

This deployment replaces [the original clerk-filed design](https://github.com/halihalibt/civicfan-genlayer/tree/23f8d08666bdef0421a93c2dcd5912e9955fafd8). It uses fresh storage. Old case numbers belong to the prior address.

## Reproduce and verify

[Stable Studionet deployment](https://explorer-studio.genlayer.com/address/0xEaC5F5a50468f485D288f814f64604F0072927d0) on chain 61999 · `0xEaC5F5a50468f485D288f814f64604F0072927d0`.

Use Python 3.12 and Node 24. From the repository root run

```sh
npm ci --ignore-scripts
npm test
npm run verify
npm run build
npm run preview
```

The Python tests simulate the host offline. The read-only verifier needs Studionet access. It compares deployed source bytes, decodes each call and checks senders, execution success, at least three agreeing votes and the latest finalized state of each recorded example against [evidence.json](evidence.json). There are 17 verified transactions including deployment and 7 browser calls in the supplemental `browser` section. Intermediate snapshots record observations during execution. Use `inspect(number)` to read current state as a JSON string.

`npm run exercise` creates a **new test deployment** using temporary accounts and the test faucet. Each [example](examples.json) lists the actor index, method, arguments and record number. References such as `@1` expand to that account’s address. The runner writes a separate `session.json` and refuses to overwrite it. It never stores signing keys. A new run depends on network availability and validator agreement. The separate browser exercise is not replayed by this command.

For new records, connect a funded Studionet wallet or choose a temporary test session. Use distinct browser profiles for different signers. Refreshing loses the temporary signing key. Pending hashes persist locally so you can resume tracking without sending again. Wait for final execution success. A saved snapshot is labeled when live reads fail.
