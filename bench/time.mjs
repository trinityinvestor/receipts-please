// Counts and times. It decides no verdict: every answer it tallies is the built app's.
//
//   node bench/time.mjs stats            counts from the stored chain and registry reads
//   node bench/time.mjs hash             SHA-256 and BLAKE3 over the stored bytes
//   node bench/time.mjs tamper <holo>    every changed line through the built app
//   node bench/time.mjs once <holo>      every real lease, judged with and without a lookup by hash
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import { blake3Hex, load } from 'prism-code';
import { buildLine, partsFor } from './line.mjs';

const here = new URL('.', import.meta.url);
mkdirSync(new URL('results/', here), { recursive: true });
const read = (name) => readFileSync(new URL(`data/${name}`, here));
const sources = () => JSON.parse(read('sources.json').toString('utf8'));
const machine = { cpu: os.cpus()[0].model, cores: os.cpus().length, memoryMB: Math.round(os.totalmem() / 1048576), os: `${os.type()} ${os.release()}`, node: process.version };
const write = (name, value) => writeFileSync(new URL(`results/${name}`, here), JSON.stringify({ at: new Date().toISOString(), machine, ...value }, null, 1));
const tally = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
const sorted = (map) => Object.fromEntries([...map].sort((a, b) => b[1] - a[1]));
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

function stats() {
  const all = sources();
  const block = JSON.parse(read(all.find((s) => s.note === 'latest block').blake3)).block.header;
  const leases = all.filter((s) => s.kind === 'chain' && s.note.startsWith('leases page') && s.status === 200).flatMap((s) => JSON.parse(read(s.blake3)).leases);
  const states = new Map(), hashes = new Map(), reasons = new Map(), tenants = new Set(), providers = new Set();
  for (const lease of leases) {
    tally(states, lease.state);
    if (lease.meta_hash) tally(hashes, lease.meta_hash);
    if (lease.rejection_reason) tally(reasons, lease.rejection_reason);
    tenants.add(lease.tenant); providers.add(lease.provider_uuid);
  }
  const withHash = [...hashes.values()].reduce((a, b) => a + b, 0);
  const repeating = [...hashes.values()].filter((n) => n > 1).reduce((a, b) => a + b, 0);
  write('chain.json', {
    chain: block.chain_id, height: block.height, blockTime: block.time, pagesRead: all.filter((s) => s.note.startsWith('leases page')).length,
    leases: leases.length, tenants: tenants.size, providers: providers.size, firstCreated: leases.map((l) => l.created_at).sort()[0], lastCreated: leases.map((l) => l.created_at).sort().at(-1),
    byState: sorted(states), withHash, withoutHash: leases.length - withHash, distinctHashes: hashes.size,
    leasesWhoseHashRepeats: repeating, largestRepeat: Math.max(0, ...hashes.values()), rejectionReasons: sorted(reasons),
  });
  const images = new Map();
  for (const s of all.filter((x) => x.kind !== 'chain')) {
    const name = s.note.split(' ')[0];
    const row = images.get(name) ?? { name, tokenMs: [], warmMs: [] };
    if (s.kind === 'token') row.tokenMs.push(s.ms);
    if (s.kind === 'head-cold') { row.coldHeadMs = s.ms; row.firstDigest = s.digestHeader; row.firstAt = s.at; row.status = s.status; }
    if (s.kind === 'head-warm') row.warmMs.push(s.ms);
    if (s.kind === 'head-again') { row.againDigest = s.digestHeader; row.againAt = s.at; }
    if (s.kind === 'get-by-digest') { row.getMs = s.ms; row.bytes = s.bytes; row.storedAs = s.blake3; }
    images.set(name, row);
  }
  const rows = [...images.values()].map((r) => ({
    ...r, coldPinMs: r.tokenMs[0] + r.coldHeadMs, warmPinMedianMs: median(r.warmMs),
    moved: r.againDigest ? r.againDigest !== r.firstDigest : null, intervalMin: r.againAt ? Math.round((new Date(r.againAt) - new Date(r.firstAt)) / 6000) / 10 : null,
  }));
  write('registry.json', { requests: all.filter((s) => s.kind !== 'chain').length, images: rows });
  console.log(`stats: ${leases.length} leases, ${withHash} with a hash, ${hashes.size} distinct; ${rows.length} images`);
}

function timeIt(run, rounds) {
  const samples = [];
  for (let r = 0; r < rounds; r += 1) { const t = process.hrtime.bigint(); run(); samples.push(Number(process.hrtime.bigint() - t)); }
  return median(samples);
}

function hash() {
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  const real = sources().filter((s) => s.kind === 'get-by-digest' && s.status === 200).map((s) => ({ what: s.note.split(' ')[0], bytes: read(s.blake3) }));
  const lines = JSON.parse(read('lines.json').toString('utf8')).map((l) => ({ what: `composed manifest: ${l.name}`, bytes: Buffer.from(l.manifest) }));
  const rows = [...real, ...lines].map(({ what, bytes }) => ({ what, bytes: bytes.length, sha256Ns: timeIt(() => sha(bytes), 2001), blake3Ns: timeIt(() => blake3Hex(bytes), 2001) }));
  const synthetic = [1, 16, 64].map((mib) => {
    const bytes = Buffer.alloc(mib * 1048576, 0x5a);
    const s = timeIt(() => sha(bytes), 3), b = timeIt(() => blake3Hex(bytes), 3);
    return { what: `synthetic buffer, ${mib} MiB`, sha256MiBps: Math.round(mib / (s / 1e9)), blake3MiBps: Math.round(mib / (b / 1e9)) };
  });
  write('hash.json', { note: 'SHA-256 is node:crypto (native). BLAKE3 is the JavaScript implementation in the installed prism-code. The figures compare these two implementations, not the two functions.', rounds: 2001, real: rows, synthetic });
  console.log(`hash: ${rows.length} real inputs, 3 synthetic`);
}

async function tamper(holoPath) {
  const app = await load(holoPath);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const ask = async (line) => dec.decode(await app.dispatch(typeof line === 'string' ? enc.encode(line) : line));
  const lines = JSON.parse(read('lines.json').toString('utf8'));
  const report = { holo: holoPath, holoBlake3: blake3Hex(readFileSync(holoPath)), cases: [] };
  let dispatched = 0; const started = performance.now();
  for (const entry of lines) {
    const untouched = await ask(entry.line); dispatched += 1;
    const row = { name: entry.name, lineBytes: entry.line.length, untouched, lineFlips: { tried: 0, answers: {}, stillPass: [] }, manifestFlips: { tried: 0, answers: {} }, receiptFlips: { tried: 0, answers: {} }, bareTag: { tried: 0, answers: {} } };
    const count = (bucket, answer) => { bucket.tried += 1; bucket.answers[answer] = (bucket.answers[answer] ?? 0) + 1; };
    // 1. The line itself, one byte changed at every position (lowest bit flipped), nothing re-hashed.
    const base = enc.encode(entry.line);
    for (let at = 0; at < base.length; at += 1) {
      const changed = base.slice(); changed[at] ^= 1;
      const answer = await ask(changed); dispatched += 1; count(row.lineFlips, answer);
      if (answer === 'pass') row.lineFlips.stillPass.push(at);
    }
    // 2. The manifest's bytes, one byte changed at every position, then hashed again by the shell.
    const manifest = enc.encode(entry.manifest);
    const inputs = { manifest, images: entry.images, tenant: entry.tenant, provider: entry.provider };
    for (let at = 0; at < manifest.length; at += 1) {
      const changed = manifest.slice(); changed[at] ^= 1;
      const answer = await ask(buildLine(partsFor({ ...inputs, observedManifest: changed }))); dispatched += 1; count(row.manifestFlips, answer);
    }
    // 3. The receipt's bytes, the same way.
    const receipt = enc.encode(entry.receipt);
    for (let at = 0; at < receipt.length; at += 1) {
      const changed = receipt.slice(); changed[at] ^= 1;
      const answer = await ask(buildLine(partsFor({ ...inputs, observedReceipt: changed }))); dispatched += 1; count(row.receiptFlips, answer);
    }
    // 4. Each image written as a bare tag, everything else as stated.
    for (let n = 0; n < entry.images.length; n += 1) {
      const images = entry.images.map((image, i) => (i === n ? { ...image, reference: image.reference.split('@')[0] + ':' + image.name.split(':').at(-1), fetched: image.reference } : image));
      const answer = await ask(buildLine({ ...partsFor(inputs), images })); dispatched += 1; count(row.bareTag, answer);
    }
    report.cases.push(row);
  }
  const seconds = (performance.now() - started) / 1000;
  write('tamper.json', { ...report, dispatched, seconds: Math.round(seconds * 10) / 10, perSecond: Math.round(dispatched / seconds) });
  console.log(`tamper: ${dispatched} lines judged in ${seconds.toFixed(1)} s`);
}

// Compute once: the same request line always gets the same answer, so an answer can be kept under the
// BLAKE3 of the line and looked up. This replays every real mainnet lease in chain order (its real hash,
// tenant and provider; the image half is one synthetic nginx record) with and without that lookup.
// The lookup decides nothing: it returns only what the built app answered for identical bytes.
async function once(holoPath) {
  const app = await load(holoPath);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const all = sources();
  const leases = all.filter((s) => s.kind === 'chain' && s.note.startsWith('leases page') && s.status === 200).flatMap((s) => JSON.parse(read(s.blake3)).leases).filter((l) => l.meta_hash);
  const base = JSON.parse(read('lines.json').toString('utf8'))[0];
  const parts = partsFor({ manifest: enc.encode(base.manifest), images: base.images, tenant: base.tenant, provider: base.provider });
  const lines = leases.map((l) => {
    const hash = Buffer.from(l.meta_hash, 'base64').toString('hex');
    return enc.encode(buildLine({ ...parts, manifestShaStated: hash, manifestShaObserved: hash, leaseHash: hash, tenantStated: l.tenant, tenantChain: l.tenant, providerStated: l.provider_uuid, providerChain: l.provider_uuid }));
  });
  const runs = { direct: [], lookup: [] };
  let hits = 0, answersDiffer = 0, passes = 0;
  for (let round = 0; round < 5; round += 1) {
    let t = performance.now();
    const direct = [];
    for (const line of lines) direct.push(dec.decode(await app.dispatch(line)));
    runs.direct.push(performance.now() - t);
    const kept = new Map(); hits = 0;
    t = performance.now();
    const looked = [];
    for (const line of lines) {
      const key = blake3Hex(line);
      let answer = kept.get(key);
      if (answer === undefined) { answer = dec.decode(await app.dispatch(line)); kept.set(key, answer); } else hits += 1;
      looked.push(answer);
    }
    runs.lookup.push(performance.now() - t);
    answersDiffer = direct.filter((a, i) => a !== looked[i]).length;
    passes = direct.filter((a) => a === 'pass').length;
  }
  // The two unit costs, apart: one lookup of a line already kept, and one judgement.
  const one = lines[0]; const keptOne = new Map([[blake3Hex(one), 'pass']]);
  const lookupNs = timeIt(() => keptOne.get(blake3Hex(one)), 20001);
  const directMs = median(runs.direct), lookupMs = median(runs.lookup);
  write('once.json', {
    holo: holoPath, workload: 'every mainnet lease with a hash, in chain order; real hash, tenant and provider; image half synthetic (one nginx record)',
    lines: lines.length, lineBytes: lines[0].length, rounds: 5, passes, repeatedLines: hits, answersDiffer,
    directMs: Math.round(directMs), directPerSecond: Math.round(lines.length / (directMs / 1000)),
    lookupMs: Math.round(lookupMs), lookupPerSecond: Math.round(lines.length / (lookupMs / 1000)),
    oneLookupOfAKeptLineNs: lookupNs, oneJudgementNs: Math.round((directMs / lines.length) * 1e6),
    note: 'BLAKE3 here is the JavaScript one in the installed prism-code. Single thread. The lookup helps only where identical lines repeat.',
  });
  console.log(`once: ${lines.length} lines, ${hits} repeats, direct ${Math.round(directMs)} ms, with lookup ${Math.round(lookupMs)} ms, one kept lookup ${lookupNs} ns`);
}

const [mode, argument] = process.argv.slice(2);
if (mode === 'stats') stats();
else if (mode === 'hash') hash();
else if (mode === 'tamper' && argument) await tamper(argument);
else if (mode === 'once' && argument) await once(argument);
else { console.log('usage: node bench/time.mjs stats | hash | tamper <holo> | once <holo>'); process.exit(64); }
