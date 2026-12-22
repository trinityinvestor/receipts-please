# Deploy receipt on Manifest Network: measured figures, 2026-12-22

The central result: every single-byte change was caught. 22,270 changed inputs across ten real request lines, their manifests and their receipts, and 14 bare-tag swaps: none answered pass. A first run found a gap (a changed image name on a raw line still passed, 1,778 cases); the model was fixed to compare the name itself, a theorem was added, and the re-run found none. In every tamper figure the lease half of the line was synthetic.

On Manifest's mainnet, 481 of 2,369 leases never ran, counted from public chain reads at height 10,065,978 on 22 December 2026. The arithmetic on those counts is checked by Lean's kernel; the counts themselves are measurements, not proofs. The verdict rules of the receipt are proved: 16 theorems, checked here by prism-code 0.11.15 on one computer.

Machine: AMD Ryzen AI Max 390, 24 threads, 28 GB, Windows 11, Node 22.21.0. All reads were public, without key or account, one request a second. Every response is stored in `bench/data/` under the BLAKE3 of its bytes, with URL, status and time in `bench/data/sources.json`. Scripts: `bench/read.mjs`, `bench/line.mjs`, `bench/time.mjs`.

## What Manifest's own chain shows (measured)

Source: `manifest-ledger-mainnet`, height 10,065,978, block time 13:34:28 UTC; all 2,369 leases, read in 24 pages from `nodes.manifest.network/manifest/api`. Result file: `bench/results/chain.json`.

| Fact | Count | Share |
|---|---|---|
| Leases, 28 May to 22 Dec 2026 | 2,369 | |
| Tenants / providers | 11 / 3 | |
| Leases from the largest tenant | 2,334 | 98.5% |
| Closed after running | 1,476 | 62.3% |
| Active now | 412 | 17.4% |
| Expired without ever starting | 272 | 11.5% |
| Rejected by the provider | 209 | 8.8% |
| **Never ran (expired + rejected)** | **481** | **20.3%** |
| Carry a 32-byte hash | 2,366 | 99.9% |
| Distinct hashes | 2,318 | |
| Leases sharing a hash with another | 60, in 12 groups (largest 20) | 2.5% |

Why the provider rejected, and how long the tenant waited to learn it:

| Reason given on chain | Leases | Median wait | 95th percentile |
|---|---|---|---|
| image pull failed | 115 | 16.4 s | 317 s |
| container exited during startup | 55 | 37.3 s | 270 s |
| invalid manifest | 20 | 5.4 s | 21.7 s |
| callback timeout | 13 | 650 s | 673 s |
| rollback failed / provisioning failed / image not allowed | 4 / 1 / 1 | | |
| Expired (no reason recorded) | 272 | 1,803 s | |

A lease that did start was acknowledged in a median 38.5 s (95th percentile 297 s; 1,888 leases).

By month, rejections fell: 141 of 604 leases in June, 2 of 40 in December.

What this does and does not show:
- The hash is nearly always present, so the chain already commits to something. What it commits to cannot be read from outside: the manifest is off-chain.
- Exact repeats are rare (2.5%). A lookup by hash that skips repeated work would save little here as leases are written today. Whether the same software is deployed again under different text cannot be measured from outside.
- 136 leases (115 pull failures, 20 invalid manifests, 1 image not allowed) failed for a reason that is in principle knowable before the lease exists. How many of the 115 a digest check would have caught is **not known**: a pull can also fail for a private image or a provider's network.
- One tenant wrote 98.5% of leases. These are that tenant's failure rates more than the network's.

## What the check costs (measured)

Source: 8 public images, 40 registry requests, none refused. Result files: `bench/results/registry.json`, `bench/results/hash.json`.

| Step | Figure | Sample |
|---|---|---|
| Turn a tag into a digest, first time (token + HEAD) | median 388 ms, range 356 to 806 ms | 8 images |
| Same, token already held | median 402 ms per HEAD (Docker Hub), 236 ms (GitHub registry) | 2 per image |
| Fetch the image manifest by digest | median 410 ms, 647 to 10,373 bytes | 8 images |
| SHA-256 of a 10 KB image manifest | 5 microseconds | median of 2,001 runs |
| BLAKE3 of the same | 22 microseconds | median of 2,001 runs |
| Both hashes of a deployment manifest (107 to 493 bytes) | under 3 microseconds together | 10 manifests |

Baseline: Manifest's present flow does none of this before the lease, so its cost is zero and it learns of a bad image a median 16 s later, after the lease is written.

Hash throughput on a synthetic buffer of 1 to 64 MiB: SHA-256 about 2,200 MiB/s, BLAKE3 about 500 MiB/s. This compares two implementations (Node's native SHA-256 against the JavaScript BLAKE3 inside prism-code 0.11.14), not the two functions. On this machine, with these implementations, BLAKE3 is the slower by about four times. Neither matters beside 400 ms of network.

Tag movement: none of the 8 tags moved between two readings 17.5 to 18 minutes apart. That interval is far too short to show a tag is stable; it shows only that the reading repeats.

## What the model proves (proved)

Checked here by prism-code 0.11.15 on one computer, 22 December 2026, 14:01 to 14:02 UTC, from a clean build folder: `build` and `verify` each exit 0. Lean's kernel accepted 21 of 21 theorems (16 rules, 5 arithmetic checks on typed-in counts); all 23 acceptance vectors replayed. Built app: `app/.prism/build/manifest-receipt.holo`. Assurance level reported by verify: P0 (nothing signed).

| Theorem (module `App`) | Says, for every input |
|---|---|
| pass_needs_every_check, every_pass_passes | The verdict is pass exactly when all five checks pass |
| verdict_is_one_of_three | The verdict is always pass, cannot check or fail |
| verdict_ignores_order | The order of the checks does not change the verdict |
| any_fail_fails | One failing check makes the verdict fail |
| bare_class_fails_check_four | A reference that is not pinned by digest fails |
| combine_passes_only_both | Two outcomes combine to pass only when both pass |
| update_never_passes_lease_hash | A receipt naming a previous one never passes the lease check |
| lease_check_follows_the_chain | Absent lease fails; unanswered query never passes; full match passes |
| image_checks_follow_the_registry | Unreturned image is cannot check; matching bytes pass |
| named_check_is_one_to_five, named_check_carries_the_verdict | The answer names a real check, and that check decided |
| changed_name_never_passes | An image whose name differs from the one stated never passes |
| refuses_other_lengths | A line of any other length is refused |

Module `Proposal` adds seven. Two are rules, true for every input (a bare tag never passes; an absent lease never passes). Five are about numbers typed into the model from the chain reads: Lean's kernel checked the arithmetic on them, not the chain. They do not prove anything about Manifest's network.

One theorem did not prove on the first run (`refuses_other_lengths`: "no proof found"). The statement was true but the search could not see through a rule that answered true or false directly. The rule was restated through a number, with the same behaviour, and then proved. No theorem was weakened or dropped.

What the proofs do not cover: the hashes themselves are computed by the script and reported to the model. The model proves the verdict is right given what it was told.

## Tamper test (measured)

Workload: 10 real request lines built from the 8 images' real digests (8 with one image, one with two, one with four). 22,294 inputs, each judged by the built app on a fresh instance, in 4.5 s (about 4,900 a second, one thread). Every position was changed, not a sample: the lowest bit of each byte was flipped, one byte at a time. All 10 untouched lines answered pass.

| What was changed | Tried | Answered pass |
|---|---|---|
| One byte of the request line itself, nothing hashed again | 15,494 | 0 |
| One byte of the deployment manifest, then hashed again | 1,610 | 0 (all "fail 2") |
| One byte of the receipt, then hashed again | 5,166 | 0 (all "fail 1") |
| One image written as a bare tag | 14 | 0 (all "fail 4") |

The first run, before the fix, on the older line layout: 12,694 line changes, 1,778 still passed, all in the image's name (23 bytes per image) or the padding after it (104 per image). The model then compared the digest but not the name. The line now carries the name the receipt states beside the name the registry was asked for, the model compares all 200 bytes, and `changed_name_never_passes` is proved. Re-run: 0 of 15,494.

What this does not show: both names, like every hash, are reported to the model by the script. The model proves the verdict is right given what it was told. The lease half of each line is synthetic: the tenant and provider are a real lease's, but no real lease commits to these manifests.


## Compute once, by hash (measured: no gain on today's leases)

The idea: the same request line always gets the same answer, so keep each answer under the hash of its line and look it up. Workload: every mainnet lease with a hash, 2,366 lines of 1,337 bytes, in chain order, with each lease's real hash, tenant and provider; the image half is one synthetic nginx record. Single thread, median of 5 rounds, through the built app. Result file: `bench/results/once.json`.

| | Time for all 2,366 | Per second |
|---|---|---|
| Judge every line | 188 ms | about 12,600 |
| Look up by hash first, judge only new lines | 204 ms | about 11,600 |

The lookup made it slower. Only 48 of 2,366 lines repeat an earlier one (2%), and hashing every line costs more than those 48 skipped judgements save. The answers were identical in both runs (0 differed).

Unit costs: one judgement about 80 microseconds; one lookup of a line already kept about 4.3 microseconds (hash plus map read, with the JavaScript BLAKE3). So a hit is about 18 times cheaper than a judgement, and the lookup starts to pay once more than about 1 line in 18 repeats. Today's leases are far below that.

What this means: the whole of Manifest's mainnet history is judged in under a fifth of a second on one thread. The verdict is not where time goes. The 0.4 s registry read per image is, and that is where compute-once could pay: the bytes at a digest never change, so an image checked once need not be fetched again. How often images repeat across leases cannot be seen from outside (2,334 of 2,369 leases share one service name, which suggests often, but a name is not a digest), so that gain is an aim, not a measurement.

Not done: the verdict as a 243-row lookup table. The verdict is already five comparisons, so a table would save nothing measurable, and the prover here cannot see through a table held as bytes.

## Absent

- Seconds added to a real deploy, and any figure from a real lease: needs a testnet key, which needs the owner's yes.
- A second person's verdict on a second machine.
- Anything about what a provider actually ran. A hash check verifies bytes, not that work was done.
- The record of each check in the hub's Key and Claim form: the public encoder is found, not yet imported.
