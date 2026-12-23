// The numerals on any house watch: numbers, Roman numerals or a digital face (owner, 23 Dec 2026: "make it possible for
// the numbers on all the watches to change to roman numerals also and also digital"). Every watch model carries the same
// parts in millimetres inside its "Watch head": a Dial facing +Z with twelve o'clock at +Y, its print or batons, and the
// hands. The numerals are real raised shapes, not a picture, so they stay sharp however close one looks. Safe to run
// again on the same watch: what it added is taken away and what it hid comes back first.
import { BufferGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Path, Shape, Vector2, Vector3, type Material, type Object3D } from 'three';
import type { DialFace } from './dial-faces';
import GLYPHS from './dial-glyphs.json' with { type: 'json' };

export { dialFaceOf, isDialFace, DIAL_FACES, type DialFace } from './dial-faces';
export const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];   // four as IIII, as watchmakers write it
const NUMBERS = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];

const glyphs = GLYPHS as unknown as Record<string, [number, number[][]]>;
const area = (p: Vector2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0) / 2;
const inside = (q: Vector2, p: Vector2[]) => p.reduce((yes, a, i) => { const b = p[(i + 1) % p.length]; return (a.y > q.y) !== (b.y > q.y) && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x ? !yes : yes; }, false);
/** Words as flat shapes, the capitals `height` tall, centred on 0,0. */
export function wordShapes(text: string, height: number, spacing = 0): Shape[] {
  const track = spacing * height; let x = 0; const loops: Vector2[][][] = [];
  for (const ch of text) {
    if (ch === ' ') { x += height * 0.34; continue; }
    const g = glyphs[ch]; if (!g) continue;
    loops.push(g[1].map(c => Array.from({ length: c.length / 2 }, (_, i) => new Vector2(x + c[2 * i] * height, (c[2 * i + 1] - 0.5) * height))));
    x += g[0] * height + track;
  }
  let lo = Infinity, hi = -Infinity; for (const l of loops) for (const c of l) for (const p of c) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); }
  const mid = (lo + hi) / 2, out: Shape[] = [];
  for (const l of loops) {
    for (const c of l) for (const p of c) p.x -= mid;
    const big = [...l].sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))), solids: { p: Vector2[]; s: Shape }[] = [];
    for (const c of big) {   // a loop inside another is its counter (the hole of a 6), unless that hole holds it
      const home = solids.find(o => inside(c[0], o.p)); if (home) home.s.holes.push(new Path(c)); else solids.push({ p: c, s: new Shape(c) });
    }
    out.push(...solids.map(o => o.s));
  }
  return out;
}
export function wordWidth(text: string, height: number, spacing = 0): number {
  let lo = Infinity, hi = -Infinity; for (const s of wordShapes(text, height, spacing)) for (const p of s.getPoints()) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); }
  return hi > lo ? hi - lo : 0;
}

type Dial = { mesh: Mesh; head: Object3D; z: number; w: number; h: number; reach: (angle: number) => number };
function findDial(root: Object3D): Dial | null {
  let mesh: Mesh | null = null;
  root.traverse(o => { if (!mesh && o.name === 'Dial' && (o as Mesh).isMesh) mesh = o as Mesh; });
  if (!mesh || !(mesh as Mesh).parent) return null;
  const m = mesh as Mesh, p = m.geometry.getAttribute('position'), v = new Vector3(), pts: Vector2[] = []; m.updateMatrix(); let z = -Infinity;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); pts.push(new Vector2(v.x, v.y)); z = Math.max(z, v.z); }
  let w = 0, h = 0; for (const q of pts) { w = Math.max(w, Math.abs(q.x)); h = Math.max(h, Math.abs(q.y)); }
  const rim = pts.filter(q => q.length() > Math.min(w, h) * 0.8).sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
  // how far the dial goes in a direction, from its own outline (round, oval, cushion, rectangle)
  const reach = (angle: number) => {
    const dx = Math.sin(angle), dy = Math.cos(angle); let far = 0;
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i], b = rim[(i + 1) % rim.length], ex = b.x - a.x, ey = b.y - a.y, det = dy * ex - dx * ey; if (Math.abs(det) < 1e-12) continue;
      const t = (a.y * ex - a.x * ey) / det, u = (dx * a.y - dy * a.x) / det; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) far = Math.max(far, t);
    }
    return far || Math.min(w, h);
  };
  return { mesh: m, head: m.parent!, z, w, h, reach };
}

const ADDED = 'AMES dial face';
type Hidden = { hid?: Object3D[]; dates?: Object3D[]; plain?: Material | Material[] };
/** Put a face on the watch in this scene (null: as designed). Returns true when the scene changed. */
export function dressDial(root: Object3D, face: DialFace | null): boolean {
  const dial = findDial(root); if (!dial) return false;
  const { mesh, head, z, w, h, reach } = dial, old = head.getObjectByName(ADDED), was = (mesh.userData.amesDial ??= {}) as Hidden;
  if (!face && !old) return false;
  if (old) { head.remove(old); old.traverse(o => { (o as Mesh).geometry?.dispose(); const m = (o as Mesh).material as Material | undefined; m?.dispose?.(); }); }
  for (const o of was.hid ?? []) o.visible = true; was.hid = [];
  for (const o of was.dates ?? []) o.layers.enable(0); was.dates = [];
  if (was.plain) { mesh.material = was.plain; was.plain = undefined; }
  if (!face) return true;

  const hide = (test: RegExp) => { for (const o of head.children) if (test.test(o.name.replace(/_/g, ' ')) && o.visible) { o.visible = false; was.hid!.push(o); } };
  const group = new Group(); group.name = ADDED; group.renderOrder = 1; head.add(group);
  const small = Math.min(w, h), printed = !!((Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as MeshPhysicalMaterial).map;
  const put = (shapes: Shape[], x: number, y: number, up: number, depth: number, material: Material, turn = 0) => {
    const g: BufferGeometry = new ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 4 }), o = new Mesh(g, material);
    o.position.set(x, y, z + up); o.rotation.z = turn; group.add(o); return o;
  };

  if (face === 'digital') {
    hide(/^Dial (numerals|baton|boss|mark|name|print)|^(Hour|Minute|Second) |^Hand cap|^Second|^Date (disc|window|wheel)|^Pavé · dial|^Watch glass/i);   // the black glass is its own crystal
    // the viewer's clock switches today's date on by itself, so the date figures leave the picture another way
    for (const c of head.children) if (/^Date[ _]\d/.test(c.name)) c.traverse(o => { o.layers.disable(0); was.dates!.push(o); });
    was.plain = mesh.material;
    mesh.material = new MeshPhysicalMaterial({ name: 'Black glass dial', color: 0x050707, metalness: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.12 });
    digital(group, w, h, put);
    return true;
  }
  hide(/^Dial (numerals|baton)/i);
  const ink = new MeshPhysicalMaterial({ name: 'Black lacquer | dial print', color: 0x0b0b0c, metalness: 0, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  if (printed) {   // the older dials carry their numerals in a picture: a clean lacquer dial, and the name set again
    was.plain = mesh.material; mesh.material = new MeshBasicMaterial({ name: 'White lacquer dial', color: 0xf1efe9, toneMapped: false });
    put(wordShapes('AMES', small * 0.085, 0.22), 0, h * 0.4, 0.02, 0.05, ink);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, r = reach(a) * 0.95, long = i % 5 ? 0.022 : 0.05, s = small * long, t = small * (i % 5 ? 0.0045 : 0.009);
      put([new Shape([new Vector2(-t, -s), new Vector2(t, -s), new Vector2(t, 0), new Vector2(-t, 0)])], Math.sin(a) * r, Math.cos(a) * r, 0.02, 0.04, ink, -a);
    }
  }
  const date = head.children.some(o => /^Date[ _]window/.test(o.name)), wordsAtTop = small * 0.62;
  // markers are cut from the watch's own polished metal
  const boss = head.children.find(o => /^Dial[ _]boss/.test(o.name)) as Mesh | undefined, metal = face === 'markers' && boss?.material ? (boss.material as Material).clone() : ink;
  for (let i = 0; i < 12; i++) {
    if (i === 3 && date) continue;   // the date window sits at three
    if (face === 'markers') {
      const a = (i / 12) * Math.PI * 2, long = small * (i % 3 ? 0.15 : 0.23), wide = small * (i % 3 ? 0.032 : 0.042), at = reach(a) * (printed ? 0.88 : 0.91) - long / 2;
      for (const side of i ? [0] : [-1, 1]) {   // a pair at twelve
        const bar = [[-wide / 2, -long / 2], [wide / 2, -long / 2], [wide / 2, long / 2], [-wide / 2, long / 2]].map(([p, q]) => new Vector2(p + side * wide * 0.85, q));
        put([new Shape(bar)], Math.sin(a) * at, Math.cos(a) * at, 0.02, 0.32, metal, -a);
      }
      continue;
    }
    const a = (i / 12) * Math.PI * 2, text = face === 'roman' ? ROMAN[i] : NUMBERS[i], size = small * (face === 'roman' ? 0.155 : 0.2);
    // along the same line from the centre, held in from the edge by the numeral's own half height
    const r = Math.max(wordsAtTop, reach(a) * (printed ? 0.88 : 0.93) - size * (face === 'roman' ? 0.62 : 0.78)), x = Math.sin(a) * r, y = Math.cos(a) * r;
    put(wordShapes(text, size, face === 'roman' ? 0.06 : 0.02), x, y, 0.03, 0.1, ink, face === 'roman' ? -a : 0);   // Romans stand toward the centre; numbers stay upright
  }
  return true;
}

/* The digital face: seven-segment figures lit on black glass, showing the time where the customer is. */
const ON = 0xffffff, LIT: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function segments(height: number): Record<string, Shape> {
  const W = height * 0.52, t = height * 0.115, g = height * 0.014, H = height / 2, bar = (len: number) => [[-len / 2, 0], [-len / 2 + t / 2, t / 2], [len / 2 - t / 2, t / 2], [len / 2, 0], [len / 2 - t / 2, -t / 2], [-len / 2 + t / 2, -t / 2]];
  const flat = (y: number) => new Shape(bar(W - t - 2 * g).map(([a, b]) => new Vector2(a, b + y))), tall = (x: number, y: number) => new Shape(bar(H - t / 2 - 2 * g).map(([a, b]) => new Vector2(b + x, -a + y)));
  const x = (W - t) / 2, y = (H - t / 2) / 2;
  return { a: flat(H - t / 2), g: flat(0), d: flat(-H + t / 2), f: tall(-x, y), b: tall(x, y), e: tall(-x, -y), c: tall(x, -y) };
}
function digital(group: Group, w: number, h: number, put: (s: Shape[], x: number, y: number, up: number, depth: number, m: Material, turn?: number) => Mesh) {
  const lit = new MeshBasicMaterial({ name: 'Lit figures', color: ON, toneMapped: false });
  const small = Math.min(w, h), big = Math.min(small * 0.56, w * 0.6), step = big * 0.66, digits: { segs: Record<string, Mesh>; shown: string }[] = [];
  const digit = (x: number, y: number, size: number) => { const s = segments(size), segs = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, put([v], x, y, 0.03, 0.03, lit)])); digits.push({ segs, shown: '' }); };
  for (const x of [-1.72, -0.72, 0.72, 1.72]) digit(x * step, 0, big);
  const dot = (y: number) => { const r = big * 0.055; return put([new Shape(Array.from({ length: 24 }, (_, i) => new Vector2(Math.cos((i / 12) * Math.PI) * r, Math.sin((i / 12) * Math.PI) * r)))], 0, y, 0.03, 0.03, lit); };
  const colon = [dot(big * 0.17), dot(-big * 0.17)];
  const secs = small * 0.17; digit(-secs * 0.36, -small * 0.6, secs); digit(secs * 0.36, -small * 0.6, secs);
  put(wordShapes('AMES', small * 0.1, 0.24), 0, small * 0.66, 0.03, 0.03, lit);
  let words: Mesh | null = null, day = '';
  const show = (i: number, ch: string) => { const d = digits[i]; if (d.shown === ch) return; d.shown = ch; for (const k of Object.keys(d.segs)) d.segs[k].visible = !!LIT[ch]?.includes(k); };
  const tick = () => {
    const now = new Date(), two = (n: number) => String(n).padStart(2, '0'), text = two(now.getHours()) + two(now.getMinutes()) + two(now.getSeconds());
    [...text].forEach((ch, i) => show(i, ch));
    const beat = now.getMilliseconds() < 500; for (const c of colon) c.visible = beat;
    const today = `${['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][now.getDay()]} ${now.getDate()}`;
    if (today !== day) { day = today; if (words) { group.remove(words); words.geometry.dispose(); } words = put(wordShapes(today, small * 0.1, 0.12), 0, small * 0.44, 0.03, 0.03, lit); }
  };
  tick(); group.userData.amesTick = tick;   // called by the viewer's own clock, which redraws a watch eight times a second
}
/** Move a digital face on to the present moment. */
export function tickDial(root: Object3D) { (root.getObjectByName(ADDED)?.userData.amesTick as (() => void) | undefined)?.(); }
