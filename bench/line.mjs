// Hashes what read.mjs stored and writes request lines for the model.
// It compares nothing and decides nothing: every comparison is the model's.
//
//   node bench/line.mjs        writes bench/data/lines.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { blake3Hex } from 'prism-code';

const here = new URL('.', import.meta.url);
const text = (s) => new TextEncoder().encode(s);
export const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');
const ZEROS = '0'.repeat(64);

// One image record of a line: the reference the receipt states, the reference the registry
// was asked for, the digest the receipt states,
// the registry's HTTP status, and the SHA-256 of the bytes the registry returned.
export function imageRecord(image) {
  return image.reference.padEnd(200, ' ') + (image.fetched ?? image.reference).padEnd(200, ' ') + image.statedDigest + String(image.status).padStart(3, '0') + image.observedDigest;
}

// The receipt: the stated half, as bytes. Its BLAKE3 is the name handed out.
export function receiptBytes(r) {
  return text(['receipt/1', r.manifestSha, r.manifestBlake3, r.tenant, r.provider, r.previous, ...r.images.map((i) => `${i.reference} ${i.statedDigest}`)].join('\n') + '\n');
}

// A whole request line from what was stated and what was observed.
export function buildLine(p) {
  return 'r1' + p.receiptGiven + p.receiptObserved + p.manifestShaStated + p.manifestShaObserved + p.manifestBlake3Stated + p.manifestBlake3Observed
    + String(p.leaseStatus).padStart(3, '0') + p.leaseHash + p.tenantStated.padEnd(80, '.') + p.tenantChain.padEnd(80, '.')
    + p.providerStated.padEnd(64, '.') + p.providerChain.padEnd(64, '.') + p.previous + String(p.images.length) + p.images.map(imageRecord).join('');
}

// From a manifest's bytes and its images, everything a line needs. `observed` lets a caller
// hash different bytes than the receipt states (the tamper test); by default they are the same.
export function partsFor({ manifest, images, tenant, provider, observedManifest = manifest, observedReceipt = null }) {
  const stated = { manifestSha: sha256Hex(manifest), manifestBlake3: blake3Hex(manifest), tenant, provider, previous: ZEROS, images };
  const receipt = receiptBytes(stated);
  return {
    receiptGiven: blake3Hex(receipt), receiptObserved: blake3Hex(observedReceipt ?? receipt),
    manifestShaStated: stated.manifestSha, manifestShaObserved: sha256Hex(observedManifest),
    manifestBlake3Stated: stated.manifestBlake3, manifestBlake3Observed: blake3Hex(observedManifest),
    leaseStatus: 200, leaseHash: stated.manifestSha, tenantStated: tenant, tenantChain: tenant,
    providerStated: provider, providerChain: provider, previous: ZEROS, images, receipt,
  };
}

function main() {
  const sources = JSON.parse(readFileSync(new URL('data/sources.json', here), 'utf8'));
  const firstPage = sources.find((s) => s.note === 'leases page 0');
  const lease = JSON.parse(readFileSync(new URL(`data/${firstPage.blake3}`, here), 'utf8')).leases[0];
  const images = sources.filter((s) => s.kind === 'get-by-digest' && s.status === 200).map((s) => {
    const [name, digest] = s.note.split(' ');
    const repo = name.slice(0, name.lastIndexOf(':'));
    const host = new URL(s.url).host === 'ghcr.io' ? 'ghcr.io' : 'docker.io';
    const stored = readFileSync(new URL(`data/${s.blake3}`, here));
    return { name, reference: `${host}/${repo}@${digest}`, statedDigest: digest.replace('sha256:', ''), status: s.status, observedDigest: sha256Hex(stored), storedAs: s.blake3 };
  });
  const groups = [...images.map((i) => [i]), images.slice(0, 2), images.slice(0, 4)].filter((g) => g.length > 0);
  const lines = groups.map((group) => {
    const services = Object.fromEntries(group.map((i, n) => [`service${n + 1}`, { image: i.reference }]));
    const manifest = text(JSON.stringify(group.length === 1 ? { image: group[0].reference } : { services }));
    const parts = partsFor({ manifest, images: group, tenant: lease.tenant, provider: lease.provider_uuid });
    return {
      name: group.map((i) => i.name).join(' + '),
      leaseHalf: 'synthetic: tenant and provider are a real lease\'s, but no real lease commits to this manifest',
      images: group, tenant: lease.tenant, provider: lease.provider_uuid,
      manifest: new TextDecoder().decode(manifest), receipt: new TextDecoder().decode(parts.receipt), line: buildLine(parts),
    };
  });
  writeFileSync(new URL('data/lines.json', here), JSON.stringify(lines, null, 1));
  console.log(`lines: ${lines.length}, lengths ${lines.map((l) => l.line.length).join(',')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
