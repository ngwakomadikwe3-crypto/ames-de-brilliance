// The house watches' dials carry no stones (owner, 22 Dec 2026: "why are diamonds on the face watch dial?"): the numerals
// are read against clean lacquer. These models are built afresh on every deploy (scripts/build-diamond-designs.py), so
// the stones are lifted here, as the last step of prebuild and predev. An earlier one-off edit of the built files
// (set-dial-stones.mjs) never reached the live site. Re-running changes nothing.
//   node scripts/iced-watch/clear-dial.mjs
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
const walk = d => readdirSync(d).flatMap(f => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? walk(p) : /watch.*\.glb$/.test(p) ? [p] : []; });
for (const file of walk('public/ames-engine')) {
  const b = readFileSync(file), size = b.readUInt32LE(12), doc = JSON.parse(b.subarray(20, 20 + size).toString());
  const stones = new Set((doc.nodes ?? []).flatMap((n, i) => /^Dial diamond \d+$/.test(n.name ?? '') ? [i] : []));
  if (!stones.size || ![...stones].some(i => doc.nodes[i].mesh !== undefined)) continue;
  for (const n of doc.nodes) if (n.children) { n.children = n.children.filter(c => !stones.has(c)); if (!n.children.length) delete n.children; }
  for (const s of doc.scenes ?? []) s.nodes = s.nodes.filter(c => !stones.has(c));
  for (const i of stones) doc.nodes[i] = { name: 'Cleared' };   // the numbers of the other nodes stay as they were
  const json = Buffer.from(JSON.stringify(doc)), padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 32); json.copy(padded);
  const head = Buffer.from(b.subarray(0, 20)), tail = b.subarray(20 + size);
  head.writeUInt32LE(20 + padded.length + tail.length, 8); head.writeUInt32LE(padded.length, 12);
  writeFileSync(file, Buffer.concat([head, padded, tail])); console.log('dial cleared:', file, stones.size);
}
