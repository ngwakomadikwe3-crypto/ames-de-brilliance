// The Watch Roll arrives with its lid open, and the studio frames a piece by its closed size. A roll for one or two
// watches is narrow, so its open lid stood above the picture (one watch on every screen, two on a wide one), and the
// camera cannot step back past its limit. Each of those rolls carries an empty with ames_focus (scripts/
// prepare-frame-focus.mjs), the box the roll fills open and closed together. Only the marker is added: geometry,
// leather, watches and binary data are byte for byte as approved. Safe to re-run.   node scripts/frame-open-roll.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const dir = 'public/atelier/designs/A1/', NAME = 'Framing (open roll)';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of readdirSync(dir).filter(n => /-[12]\.glb$/.test(n)).sort()) {
  const doc = await io.read(dir + f), scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  const root = scene.listChildren().find(n => n.getName().startsWith('AMES piece')), lid = doc.getRoot().listNodes().find(n => n.getExtras().ames_open);
  if (!root || !lid) throw Error(f + ': no roll or lid');
  const shut = getBounds(scene), { axis, angle } = lid.getExtras().ames_open, h = angle * Math.PI / 360, s = Math.sin(h), q = lid.getRotation();
  const [ax, ay, az, aw, bx, by, bz, bw] = [...q, axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(h)];
  lid.setRotation([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]);
  const open = getBounds(scene), min = shut.min.map((v, i) => Math.min(v, open.min[i])), max = shut.max.map((v, i) => Math.max(v, open.max[i]));
  const scale = root.getWorldScale()[0], at = root.getWorldTranslation(), r = root.getRotation();
  if (Math.abs(r[3]) < 0.9999) throw Error(f + ': the root is turned');
  // across and up only: the lid's reach backwards is not seen from the front
  const size = Math.max(max[0] - min[0], max[1] - min[1]) / scale, centre = min.map((v, i) => ((v + max[i]) / 2 - at[i]) / scale);
  centre[2] = ((shut.min[2] + shut.max[2]) / 2 - at[2]) / scale;
  const b = readFileSync(dir + f), n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(20 + n);
  let node = json.nodes.findIndex(x => x.name === NAME);
  if (node < 0) { node = json.nodes.push({ name: NAME }) - 1; json.nodes.find(x => x.name === root.getName()).children.push(node); }
  json.nodes[node] = { name: NAME, translation: centre.map(v => Math.round(v * 100) / 100), extras: { ames_focus: Math.round(size * 10) / 10 } };
  const text = Buffer.from(JSON.stringify(json)), pad = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 0x20)]), head = Buffer.from(b.subarray(0, 20));
  head.writeUInt32LE(20 + pad.length + bin.length, 8); head.writeUInt32LE(pad.length, 12);
  writeFileSync(dir + f, Buffer.concat([head, pad, bin]));
  console.log(f, 'closed', shut.max.map((v, i) => Math.round((v - shut.min[i]) / scale)), 'frame', json.nodes[node].extras.ames_focus, json.nodes[node].translation);
}
