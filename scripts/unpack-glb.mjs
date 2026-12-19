// A piece as the viewer builds it, written out plainly for the path-traced photographs (scripts/blender/photo_tiles.py):
// meshopt unpacked, the pavé set from its layout, the house's cuts in place of their stand-ins, a watch at ten past ten.
//   node scripts/unpack-glb.mjs in.glb out.glb [cut for a loose stone]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Matrix4 } from 'three';
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
// Node won't run TypeScript from node_modules, so the engine's own stone builders are copied beside it first.
const engine = resolve(dirname(createRequire(import.meta.url).resolve('ames-engine')), '../jewelry'), copy = resolve('node_modules/.cache/ames-cuts');
const { transpileModule, ModuleKind, ScriptTarget } = (await import('typescript')).default;
mkdirSync(copy, { recursive: true });
for (const f of readdirSync(engine)) if (/^create(PaveFromLayout|.*Geometry)\.ts$/.test(f)) writeFileSync(resolve(copy, f.replace('.ts', '.mjs')),
  transpileModule(readFileSync(resolve(engine, f), 'utf8'), { compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 } }).outputText.replace(/from '(\.\/[^']+)'/g, "from '$1.mjs'"));
const { createPaveFromLayout } = await import(resolve(copy, 'createPaveFromLayout.mjs')), { createStudioBrilliantGeometry } = await import(resolve(copy, 'createStudioBrilliantGeometry.mjs'));
const CUTS = new Set((/STUDIO_CUTS *=? *new Set(?:<[^>]*>)?\(\[([^\]]*)\]/.exec(readFileSync(resolve(engine, 'PhysicalStudioModel.tsx'), 'utf8'))?.[1] ?? "'round'").split(',').map(s => s.trim().replace(/'/g, '')));
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]), root = doc.getRoot(), buffer = root.listBuffers()[0]; await doc.transform(dequantize());
for (const e of root.listExtensionsUsed()) if (/meshopt|quantization/.test(e.extensionName)) e.dispose();
const write = (node, g, material) => {
  g = g.index ? g.toNonIndexed() : g; const acc = k => doc.createAccessor().setType('VEC3').setArray(new Float32Array(g.getAttribute(k).array)).setBuffer(buffer);
  node.setMesh(doc.createMesh(node.getName()).addPrimitive(doc.createPrimitive().setAttribute('POSITION', acc('position')).setAttribute('NORMAL', acc('normal')).setMaterial(material)));
};
const diamond = doc.createMaterial('Pavé diamond'), loose = process.argv[4];
for (const node of root.listNodes()) {
  const x = { ...node.getExtras(), ...(loose && node.getMesh() ? { ames_cut: loose } : {}) }, prim = node.getMesh()?.listPrimitives()[0];
  if (typeof x.ames_pave_layout === 'string') write(node, createPaveFromLayout(x.ames_pave_layout, new Matrix4().fromArray(node.getMatrix()).invert()), diamond);
  else if (prim && CUTS.has(x.ames_cut)) {
    const p = prim.getAttribute('POSITION'), lo = p.getMinNormalized([]), hi = p.getMaxNormalized([]), g = createStudioBrilliantGeometry(x.ames_cut).clone(); g.computeBoundingBox();
    const b = g.boundingBox, s = [0, 1, 2].map(i => (hi[i] - lo[i]) / (b.max.getComponent(i) - b.min.getComponent(i))), c = [0, 1, 2].map(i => (b.max.getComponent(i) + b.min.getComponent(i)) / 2);
    g.translate(-c[0], -c[1], -c[2]); g.scale(...s); g.translate((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2); write(node, g, prim.getMaterial());
  }
  const turns = { hour: (10 + 9 / 60) / 12, minute: 9 / 60, second: 35 / 60 }[x.ames_watch_hand];      // how every watch is photographed
  if (turns !== undefined) node.setRotation([0, 0, Math.sin(-turns * Math.PI), Math.cos(-turns * Math.PI)]);
  if (x.ames_date_digit && x.ames_date_digit !== 22) node.setMesh(null);
}
await io.write(process.argv[3], doc);
