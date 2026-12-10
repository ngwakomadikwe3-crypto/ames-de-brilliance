// White gold and platinum in the photographic finish: a darker tent and narrower cards around the horizon, with wider
// black gaps between them. The pale tent (0.42) and near-continuous bright cards made white metal reflect white almost
// everywhere, so a band read as glossy white plastic with blown highlights. Real polished white gold, as jewellery
// photographers (and Rohrbach's renders) show it, runs from bright strips to deep greys and near-black lines.
// Yellow and rose gold keep their dark room exactly as before. Runs on every install (predev/prebuild).
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const file=resolve(dirname(require.resolve('ames-engine')),'../renderer/createStripStudioEnvironment.ts');
let s=await readFile(file,'utf8');
if(s.includes('amesWhiteDepth'))console.log('white metal depth: already in');
else{
  const swaps=[
    ["add(new SphereGeometry(20, 32, 16), 0xffffff, white ? .42 : .045,","add(new SphereGeometry(20, 32, 16), 0xffffff, white ? .22 /* amesWhiteDepth */ : .045,"],
    ["add(new PlaneGeometry(30, 30), 0xffffff, white ? .2 : .02,","add(new PlaneGeometry(30, 30), 0xffffff, white ? .08 : .02,"],
    ["add(new PlaneGeometry(4.2, 6), 0xffffff, 3.6, m => m.position.set(Math.cos(a) * 9.5, .2, Math.sin(a) * 9.5))",
     "add(new PlaneGeometry(white ? 3.2 : 4.2, 6), 0xffffff, white ? 3.3 : 3.6, m => m.position.set(Math.cos(a) * 9.5, .2, Math.sin(a) * 9.5))"],
  ];
  for(const [a,b] of swaps){if(!s.includes(a))throw Error('The photo studio has changed: '+a.slice(0,50));s=s.replace(a,b)}
  await writeFile(file,s);console.log('white metal depth: patched');
}

// Soft cards: every light card in the photographic studio becomes a diffused light (a scrim), bright at its centre and
// falling off to its edges, as jewellery photographers light metal (Wenbo Zhao's light-through-diffusion; the watch
// lighting dome), instead of a flat, evenly white plate. Flat plates are what make polished metal read as glossy white
// plastic: every reflection of one is the same white with a hard edge.
{
  let s2=await readFile(file,'utf8');
  if(s2.includes('amesSoftCards'))console.log('soft cards: already in');
  else{
    const start=s2.indexOf('function photoStudio(');
    if(start<0)throw Error('The photo studio has changed.');
    let head=s2.slice(0,start),body=s2.slice(start);
    const from="const material = new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(intensity), side, toneMapped: false })";
    if(!body.includes(from))throw Error('The photo studio card has changed.');
    body=body.replace("const scene = new Scene(), disposables: { dispose: () => void }[] = []",
      "const scene = new Scene(), disposables: { dispose: () => void }[] = []\n  const soft = softCard(); disposables.push(soft) /* amesSoftCards */");
    body=body.replace(from,"const material = new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(intensity * (intensity > 1.5 ? 1.35 : 1)), side, toneMapped: false, map: intensity > 1.5 ? soft : null })");
    head=head.replace("import { BackSide, Color, Mesh,","import { DataTexture, RGBAFormat, LinearFilter, BackSide, Color, Mesh,");
    const fn=`
/** A diffused light's face: bright at the centre, falling off smoothly to a dim edge (not a flat white plate). */
function softCard(): DataTexture {
  const n = 64, data = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (x + .5) / n * 2 - 1, dy = (y + .5) / n * 2 - 1, r = Math.min(1, Math.hypot(dx * .9, dy * .75))
    const edge = Math.min(1, Math.max(0, (1 - r) / .14)), v = Math.round(255 * (.04 + .96 * edge * edge * (3 - 2 * edge) * (.72 + .28 * (1 - r * r))))   // a softbox: an even face, a crisp feathered edge
    const i = (y * n + x) * 4; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255
  }
  const t = new DataTexture(data, n, n, RGBAFormat); t.magFilter = LinearFilter; t.minFilter = LinearFilter; t.needsUpdate = true
  return t
}
`;
    await writeFile(file,head+body+fn);console.log('soft cards: patched');
  }
}
