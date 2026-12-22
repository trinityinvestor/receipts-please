# receipts-please

A deploy receipt you can check yourself. Verification, not trust.

An independent proposal to Manifest Network, by Ilya. Not affiliated with or endorsed by Manifest Network. The page's colours follow their public site so it reads familiarly; no logo, image or text of theirs is used.

Everything is a self-verifying object, addressed by its hash. A Manifest lease already carries the hash of its manifest. The manifest is off-chain, it names images by tag, and an update breaks the match. The receipt closes all three: one small record that ties the manifest, the lease and each image digest together, with rules anyone can re-check.

## Open it

https://uor.foundation/prism/holospace/space.html#app=blake3:54d2f38be9e787742d6493e78db3e67458be0d4409cbd1106d397452d1d0ce3e&from=https%3A%2F%2Fraw.githubusercontent.com%2Ftrinityinvestor%2Freceipts-please%2Fmain%2F

Your browser takes the bytes only if they hash to the label in the link. Then try to fool it.

## What Manifest gains

A tenant who can check needs no promise. One record, five checks, no change to the chain.

| | Today | With a receipt | Basis |
|---|---|---|---|
| Who can check a deployment | The tenant trusts the provider | Anyone holding the receipt, without trusting the sender | Rules proved by Lean's kernel |
| Manifest hash on the lease | On 2,366 of 2,369 leases; compared by no one outside | Compared on every check | Counted on mainnet |
| Image identity | A tag, which can move | A digest; a tag never passes | Proved; 14 swaps tried, none passed |
| A bad image is known | About 16 s after the lease is made | About 0.4 s before it | Measured: 115 rejected leases; 8 public images, one computer |
| Leases that never ran | 481 of 2,369 | Up to 136 of them knowable beforehand | Counted; an upper bound, not yet shown |
| After an update | The hash on the lease no longer matches | Each receipt names the one before it | In the record; not on chain |
| Cost of a verdict | No check exists | About 80 microseconds; all 2,366 leases in 188 ms | Measured, one thread |
| That the provider ran these bytes | Not shown | Not shown; needs one field from the provider | Open |

## Fits what you run

Nothing replaced. The receipt sits beside the lease and speaks the formats Manifest already uses.

| | What it takes | Basis |
|---|---|---|
| The chain | No change. The receipt reads the manifest hash the lease already carries | Read from the public mainnet endpoint: 2,369 leases, 25 requests |
| Manifests | No change. The same bytes, hashed with SHA-256 as today | Checked: our hash is the form the lease field holds |
| Images | Standard OCI digests from the registries you already pull from | Read from Docker Hub and ghcr: 8 images, 56 requests, none refused |
| Tenants | One extra record beside the manifest; images pinned by digest | Shown on this page |
| Providers | One field to add: the digest actually pulled | Not built; not run inside provider software |
| Checking | Any browser or Node.js 22; no account, no token, no server | This page; one command in the repository |

## Check it yourself

Node.js 22 or later, nothing else. Run the published app:

    npx prism-code@0.11.15 run "holo://blake3:54d2f38be9e787742d6493e78db3e67458be0d4409cbd1106d397452d1d0ce3e?from=github:trinityinvestor/receipts-please"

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
| `54d2f38b…` | The current build of the app, a file named by its BLAKE3 hash. Four earlier builds sit beside it under their own hashes. |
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

## The container image

For a deploy on the Manifest Network there is a container image, built by `.github/workflows/image.yml` on each push to `main` that changes it, and published at `ghcr.io/trinityinvestor/receipts-please`. Refer to it by digest, never by tag: a tag that moves is the gap the receipt exists to close. The digest of each build is in that build's summary.

The image decides nothing. It serves the app file named by its BLAKE3 hash, and the browser takes the bytes only if they match.

What is inside it, each part under its own licence:

| Part | From | Licence |
|---|---|---|
| nginx, unprivileged | `nginxinc/nginx-unprivileged:1.27-alpine`, pinned by digest in `Dockerfile` | BSD-2-Clause (nginx); the Alpine base carries its packages' own licences |
| The viewer | [Hologram-Technologies/holospace-shell](https://github.com/Hologram-Technologies/holospace-shell) at the commit prism-code pins; every file checked against its BLAKE3 pin | Apache-2.0; its bundled parts (xterm.js, the xterm fit add-on, prism-code, v86) keep their MIT and BSD licence files, which are in the image |
| The app | This repository | Apache-2.0 |

## Licence

Apache-2.0. See `LICENSE`. Files that came with the template keep their own notices.
