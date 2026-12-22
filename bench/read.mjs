// Reads public data and stores each response under the BLAKE3 of its bytes.
// It decides nothing: no comparison, no verdict. Reads only: no key, no account,
// nothing sent to a chain. One request a second; stops at the first 429.
//
//   node bench/read.mjs chain            leases from Manifest's public address
//   node bench/read.mjs registry first   token, 3 HEADs and 1 GET for each image
//   node bench/read.mjs registry again   1 HEAD for each image (tag movement)
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { blake3Hex } from 'prism-code';

const here = new URL('.', import.meta.url);
const dataDir = new URL('data/', here);
const sourcesFile = new URL('data/sources.json', here);
mkdirSync(dataDir, { recursive: true });

const CHAIN = 'https://nodes.manifest.network/manifest/api';
const CHAIN_PAGES_MOST = 50;
const REGISTRY_REQUESTS_MOST = 60;
const WARM_HEADS = 2;

// The first three are the tags Manifest's own docs use; the rest are common public images.
export const IMAGES = [
  { host: 'registry-1.docker.io', auth: 'https://auth.docker.io/token?service=registry.docker.io', repo: 'library/nginx', tag: '1.25', written: 'docker.io/library/nginx', from: 'manifest docs' },
  { host: 'registry-1.docker.io', auth: 'https://auth.docker.io/token?service=registry.docker.io', repo: 'library/redis', tag: '8.4', written: 'docker.io/library/redis', from: 'manifest docs' },
  { host: 'registry-1.docker.io', auth: 'https://auth.docker.io/token?service=registry.docker.io', repo: 'library/nginx', tag: 'latest', written: 'docker.io/library/nginx', from: 'common' },
  { host: 'registry-1.docker.io', auth: 'https://auth.docker.io/token?service=registry.docker.io', repo: 'library/postgres', tag: '16', written: 'docker.io/library/postgres', from: 'common' },
  { host: 'registry-1.docker.io', auth: 'https://auth.docker.io/token?service=registry.docker.io', repo: 'library/node', tag: '22-alpine', written: 'docker.io/library/node', from: 'common' },
  { host: 'registry-1.docker.io', auth: 'https://auth.docker.io/token?service=registry.docker.io', repo: 'library/python', tag: '3.12-slim', written: 'docker.io/library/python', from: 'common' },
  { host: 'registry-1.docker.io', auth: 'https://auth.docker.io/token?service=registry.docker.io', repo: 'ollama/ollama', tag: 'latest', written: 'docker.io/ollama/ollama', from: 'common' },
  { host: 'ghcr.io', auth: 'https://ghcr.io/token?service=ghcr.io', repo: 'open-webui/open-webui', tag: 'main', written: 'ghcr.io/open-webui/open-webui', from: 'common' },
];

const ACCEPT = [
  'application/vnd.oci.image.index.v1+json',
  'application/vnd.docker.distribution.manifest.list.v2+json',
  'application/vnd.oci.image.manifest.v1+json',
  'application/vnd.docker.distribution.manifest.v2+json',
].join(', ');

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const sources = existsSync(sourcesFile) ? JSON.parse(readFileSync(sourcesFile, 'utf8')) : [];
const saveSources = () => writeFileSync(sourcesFile, JSON.stringify(sources, null, 1));

let registryRequests = sources.filter((s) => s.kind !== 'chain').length;

async function request(kind, note, url, options = {}) {
  const started = performance.now();
  const answer = await fetch(url, options);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  const ms = Math.round((performance.now() - started) * 10) / 10;
  const entry = { kind, note, url, method: options.method ?? 'GET', status: answer.status, ms, at: new Date().toISOString(), bytes: bytes.length };
  const digest = answer.headers.get('docker-content-digest');
  if (digest) entry.digestHeader = digest;
  if (bytes.length > 0 && answer.status === 200 && kind !== 'token') {
    entry.blake3 = blake3Hex(bytes);
    writeFileSync(new URL(`data/${entry.blake3}`, here), bytes);
  }
  sources.push(entry);
  saveSources();
  if (answer.status === 429) {
    console.log(`429 from ${url}: stopping, as the budget requires`);
    process.exit(3);
  }
  await sleep(1000);
  return { answer, bytes, entry };
}

async function chain() {
  await request('chain', 'latest block', `${CHAIN}/cosmos/base/tendermint/v1beta1/blocks/latest`);
  let key = null;
  for (let page = 0; page < CHAIN_PAGES_MOST; page += 1) {
    const query = key ? `pagination.limit=100&pagination.key=${encodeURIComponent(key)}` : 'pagination.limit=100&pagination.count_total=true';
    const { answer, bytes } = await request('chain', `leases page ${page}`, `${CHAIN}/liftedinit/billing/v1/leases?${query}`);
    if (answer.status !== 200) break;
    key = JSON.parse(new TextDecoder().decode(bytes)).pagination?.next_key ?? null;
    if (!key) break;
  }
  console.log(`chain: ${sources.filter((s) => s.kind === 'chain').length} requests stored`);
}

async function registryRequest(kind, note, url, options) {
  if (registryRequests >= REGISTRY_REQUESTS_MOST) {
    console.log(`registry budget of ${REGISTRY_REQUESTS_MOST} requests reached: stopping`);
    process.exit(4);
  }
  registryRequests += 1;
  return request(kind, note, url, options);
}

async function tokenFor(image) {
  const { bytes } = await registryRequest('token', `${image.repo}:${image.tag}`, `${image.auth}&scope=repository:${image.repo}:pull`);
  return JSON.parse(new TextDecoder().decode(bytes)).token;
}

async function registry(pass) {
  for (const image of IMAGES) {
    const name = `${image.repo}:${image.tag}`;
    const token = await tokenFor(image);
    const headers = { Authorization: `Bearer ${token}`, Accept: ACCEPT };
    const base = `https://${image.host}/v2/${image.repo}/manifests`;
    if (pass === 'again') {
      await registryRequest('head-again', name, `${base}/${image.tag}`, { method: 'HEAD', headers });
      continue;
    }
    const first = await registryRequest('head-cold', name, `${base}/${image.tag}`, { method: 'HEAD', headers });
    for (let run = 0; run < WARM_HEADS; run += 1) await registryRequest('head-warm', name, `${base}/${image.tag}`, { method: 'HEAD', headers });
    const digest = first.entry.digestHeader;
    if (digest) await registryRequest('get-by-digest', `${name} ${digest}`, `${base}/${digest}`, { headers });
  }
  console.log(`registry ${pass}: ${registryRequests} registry requests so far in this data folder`);
}

const [mode, pass] = process.argv.slice(2);
if (mode === 'chain') await chain();
else if (mode === 'registry' && (pass === 'first' || pass === 'again')) await registry(pass);
else {
  console.log('usage: node bench/read.mjs chain | registry first | registry again');
  process.exit(64);
}
