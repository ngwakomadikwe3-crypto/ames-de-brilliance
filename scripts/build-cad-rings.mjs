// Dress the AMES CAD ring library (scripts/cad3, committed GLBs in public/ames-engine/ames-cad-rings) in every
// house gemstone, the way build-jewellery-samples.mjs dresses the pavé solitaire:
//   jewellery-samples/<stone>-ring-<setting>.gltf              round centre (the "Original" cut choice)
//   jewellery-samples/<Cut>/<stone>-ring-<setting>.gltf        every centre cut
//   ...-mixed-ring-<setting>.gltf                              coloured centre, diamond halo and pavé
// One geometry payload per setting and cut is shared by all stones.
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { NodeIO, Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder,
});
const base = 'public/ames-engine';
const library = base + '/ames-cad-rings/web';
const output = base + '/jewellery-samples';
if (!existsSync(library)) { console.log('No CAD ring library; skipping.'); process.exit(0); }
await mkdir(output, { recursive: true });
const registry = JSON.parse(await readFile('src/lib/house-gemstones.json', 'utf8'));
const CUT_FOLDER = { round: 'Round', princess: 'Princess', emerald: 'Emerald', asscher: 'Asscher', cushion: 'Cushion',
  marquise: 'Marquise', radiant: 'Radiant', oval: 'Oval', pear: 'Pear', heart: 'Heart' };
function unpack(bytes) {
  const size = bytes.readUInt32LE(12);
  return { doc: JSON.parse(bytes.subarray(20, 20 + size)), binary: bytes.subarray(28 + size) };
}
// Each stone's own material (and textures) from its gallery model.
const stoneMaterial = new Map();
async function materialOf(stone) {
  if (!stoneMaterial.has(stone.id)) {
    const source = unpack(await readFile(base + '/' + stone.id + '/web/jewelry.glb')).doc;
    const original = source.nodes.find(n => n.extras?.ames_gemstone_id);
    stoneMaterial.set(stone.id, { source, mode: original.extras.ames_optical_mode,
      material: source.materials[source.meshes[original.mesh].primitives[0].material] });
  }
  return stoneMaterial.get(stone.id);
}
function addMaterial(doc, stone, { source, material }, prefix) {
  material = structuredClone(material);
  const imageOffset = (doc.images ??= []).length, samplerOffset = (doc.samplers ??= []).length, textureOffset = (doc.textures ??= []).length;
  for (const [i, image] of (source.images || []).entries()) {
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[image.mimeType];
    doc.images.push({ uri: prefix + '../gallery-cuts/textures/' + stone.id + '-' + i + '.' + ext });
  }
  doc.samplers.push(...source.samplers || []);
  for (const texture of source.textures || []) doc.textures.push({ ...texture, source: texture.source + imageOffset, ...(texture.sampler !== undefined ? { sampler: texture.sampler + samplerOffset } : {}) });
  (function offset(obj) {
    for (const [key, value] of Object.entries(obj)) if (value && typeof value === 'object') {
      if (key.endsWith('Texture')) value.index += textureOffset; else offset(value);
    }
  })(material);
  doc.extensionsUsed = [...new Set([...doc.extensionsUsed || [], ...Object.keys(material.extensions || {})])];
  for (const key of ['images', 'textures', 'samplers']) if (!doc[key].length) delete doc[key];
  return doc.materials.push(material) - 1;
}

let written = 0;
for (const file of (await readdir(library)).filter(f => f.endsWith('.glb')).sort()) {
  const [setting, cut] = file.replace('.glb', '').split('-');
  const model = await io.read(library + '/' + file);
  const root = model.getRoot();
  const gems = root.listNodes().filter(n => n.getExtras().ames_gemstone_id);
  if (!gems.some(n => n.getName() === 'Centre stone')) throw Error('No centre stone in ' + file);
  // Gem materials map their texture by a top-down projection (as the other samples do).
  for (const mesh of new Set(gems.map(n => n.getMesh()))) for (const primitive of mesh.listPrimitives()) {
    if (primitive.getAttribute('TEXCOORD_0')) continue;
    const position = primitive.getAttribute('POSITION');
    const min = position.getMin([]), max = position.getMax([]);
    const uv = new Float32Array(position.getCount() * 2);
    for (let i = 0; i < position.getCount(); i++) {
      const p = position.getElement(i, []);
      uv.set([0, 2].map(axis => (p[axis] - min[axis]) / (max[axis] - min[axis] || 1)), i * 2);
    }
    primitive.setAttribute('TEXCOORD_0', model.createAccessor().setType(Accessor.Type.VEC2).setArray(uv).setBuffer(position.getBuffer()));
  }
  const name = 'cad-' + setting + '-' + cut;
  const { doc: template, binary } = unpack(Buffer.from(await io.writeBinary(model)));
  await writeFile(output + '/' + name + '.bin', binary);
  const places = cut === 'round' ? ['', CUT_FOLDER[cut] + '/'] : [CUT_FOLDER[cut] + '/'];
  for (const place of places) {
    if (place) await mkdir(output + '/' + place, { recursive: true });
    const prefix = place ? '../' : '';
    for (const stone of registry) {
      const source = await materialOf(stone);
      for (const mixed of stone.id === 'stone-diamond' ? [false] : [true, false]) {
        const doc = structuredClone(template);
        doc.buffers[0].uri = prefix + name + '.bin';
        const index = addMaterial(doc, stone, source, prefix);
        for (const node of doc.nodes.filter(n => n.extras?.ames_gemstone_id)) {
          if (mixed && node.name !== 'Centre stone') continue;
          Object.assign(node.extras, { ames_gemstone_id: stone.id, ames_optical_mode: source.mode });
          // the centre has its own mesh; a shared halo/pavé mesh changes once for all its stones
          for (const primitive of doc.meshes[node.mesh].primitives) primitive.material = index;
        }
        await writeFile(output + '/' + place + stone.id + (mixed ? '-mixed' : '') + '-ring-' + setting + '.gltf', JSON.stringify(doc));
        written++;
      }
    }
  }
}
console.log('CAD rings dressed:', written, 'files');
