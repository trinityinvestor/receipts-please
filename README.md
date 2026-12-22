# receipts-please

A deploy receipt you can check yourself. Verification, not trust.

Everything is a self-verifying object, addressed by its hash. A Manifest lease already carries the hash of its manifest. The manifest is off-chain, it names images by tag, and an update breaks the match. The receipt closes all three: one small record that ties the manifest, the lease and each image digest together, with rules anyone can re-check.

## Open it

https://uor.foundation/prism/holospace/space.html#app=blake3:581b22f6c6a3cdd22ed05352678abf9361aca28fc8a620451af1663a4c36bee8&from=https%3A%2F%2Fraw.githubusercontent.com%2Ftrinityinvestor%2Freceipts-please%2Fmain%2F

Your browser takes the bytes only if they hash to the label in the link. Then try to fool it.

## Check it yourself

Node.js 22 or later, nothing else. Run the published app:

    npx prism-code@0.11.15 run "holo://blake3:581b22f6c6a3cdd22ed05352678abf9361aca28fc8a620451af1663a4c36bee8?from=github:trinityinvestor/receipts-please"

Or re-prove it from this source. Lean's kernel checks every theorem on your machine and every example is replayed:

    git clone https://github.com/trinityinvestor/receipts-please
    cd receipts-please
    npx prism-code@0.11.15 build
    npx prism-code@0.11.15 verify

## What is in here

| Path | What it is |
|---|---|
| `app/src/App.lex.tex` | The rules: five checks, three answers (pass, fail, cannot check). 14 theorems, 23 examples. |
| `app/src/Proposal.lex.tex` | The proposal's own arithmetic and two rules, as 7 theorems. |
| `app/view/` | The page. It shows and asks; it decides nothing. |
| `bench/` | Scripts that read public endpoints and time things, the raw reads, and the results. |
| `BENCHMARKS.md` | Every figure, with hardware, workload, sample and what is absent. |
| `model/`, `features/` | The register of each guarantee, its theorem and its scenario. |
| `581b22f6…`, `1ca123dd…` | Two builds of the app, each a file named by its BLAKE3 hash. The first is current. |
| `b6e1b47b…`, `derived/` | The proof bundle and the pointer from the model to it. |

Every decision is in the two LexLean files. The page and the scripts are thin shells: they draw, fetch and count. LexLean has no prose form, so this README and the page text are written by hand.

## What is shown, and what is not

Shown: the rules are proved by Lean's kernel, checked by prism-code 0.11.15 on one computer. 22,270 changed inputs and 14 tag-for-digest swaps were run through the built app; none passed. In that test the lease half was synthetic.

Counted, not proved: the mainnet figures are public chain reads at block 10,065,978 on 22 December 2026. One tenant wrote 98.5% of the leases. The kernel checked the arithmetic on those counts, not the chain.

Not shown: that a provider ran these bytes. That needs one field from the provider. Nothing here has been deployed on the Manifest Network, and nothing was sent to its chain.

## Built on the UOR Foundation's open work

- [UOR Foundation](https://uor.foundation) and its [GitHub organisation](https://github.com/UOR-Foundation)
- [lexlean](https://github.com/UOR-Foundation/lexlean): the language the rules are written in, checked by Lean's kernel
- [prismpm](https://github.com/UOR-Foundation/prismpm): builds, runs and verifies the app; `prism-code` on npm is its command line
- [template](https://github.com/UOR-Foundation/template): the project layout this repository starts from
- [prism-registry](https://github.com/UOR-Foundation/prism-registry): the registry of Prism apps
- [prism](https://github.com/UOR-Foundation/prism) and [uor-framework](https://github.com/UOR-Foundation/uor-framework): content addressing, formalised
- [mcp](https://github.com/UOR-Foundation/mcp): the entry point for building Prism apps with an agent

Related research: [Same Data, Different Bytes](https://arxiv.org/abs/2610.24916), accepted at the NANDA Workshop.

## Licence

Apache-2.0. See `LICENSE`. Files that came with the template keep their own notices.
