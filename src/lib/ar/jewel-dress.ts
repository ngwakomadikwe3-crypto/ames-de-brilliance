import { Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, Quaternion, Vector3, type Material, type MeshStandardMaterial, type Object3D } from 'three';
import { brilliantGeometry } from './brilliant';
// Jewellery materials for live views: stones refract with fire, polished metal, see-through watch glass, and the
// pavé the models store as a layout set as instanced stones.
/** The house metals as worn (colour, and the least roughness the finish keeps). */
const METALS: Record<string, { color: string; rough: number }> = {
  gold: { color: '#efc57e', rough: 0.06 }, 'rose-gold': { color: '#eab29c', rough: 0.06 }, 'white-gold': { color: '#ebe8e1', rough: 0.06 },
  platinum: { color: '#e6e6e4', rough: 0.06 }, palladium: { color: '#dddcd8', rough: 0.07 }, 'black-zirconium': { color: '#3c3d41', rough: 0.2 },
};
/** The house stones as worn and on the silk ('None' = as designed). */
export const STONE_COLOURS: Record<string, string | null> = { None: null, Sapphire: '#2a52d8', Ruby: '#c8143c', Emerald: '#0f9d5f',
  Amethyst: '#8b4fd0', Aquamarine: '#72c6e0', Morganite: '#f2a7b4' };
/** A set's metal names (custom designs) as the metals pieces are worn in. */
const SET_METAL: [RegExp, string][] = [[/rose gold/i, 'rose-gold'], [/yellow gold/i, 'gold'], [/white gold/i, 'white-gold'], [/platinum/i, 'platinum'],
  [/palladium/i, 'palladium'], [/zirconium/i, 'black-zirconium'], [/silver/i, 'platinum']];
/** A piece's model URL carrying what the customer chose, so a try-on wears it: ?metal=gold&stone=Sapphire&stones=all
 *  (all: every stone, as a Boutique piece in a creation; else only the accents, as the made-to-order designs). */
export function wornUrl(glb: string, chosen: { metal?: string; stone?: string; all?: boolean }) {
  if (glb.startsWith('blob:')) return glb;
  const u = new URL(glb, 'https://x.invalid'), metal = chosen.metal ? SET_METAL.find(([r]) => r.test(chosen.metal!))?.[1] ?? chosen.metal : '';
  if (metal && !u.searchParams.has('metal')) u.searchParams.set('metal', metal);
  if (chosen.stone && STONE_COLOURS[chosen.stone]) { u.searchParams.set('stone', chosen.stone); if (chosen.all) u.searchParams.set('stones', 'all'); }
  return /^https?:/i.test(glb) ? u.href : u.pathname + u.search;
}
/** What a try-on should wear, read back from the model URL (metal undefined = the model's own colour). */
export function wornFrom(url: string): { metal?: string; stone?: { colour: string; all: boolean } } {
  const q = new URL(url, 'https://x.invalid').searchParams, colour = STONE_COLOURS[q.get('stone') ?? ''];
  return { metal: q.get('metal') ?? undefined, stone: colour ? { colour, all: q.get('stones') === 'all' } : undefined };
}
/** Which metal a material is, from the chosen one or its name (a styled piece bakes the metal into the name). */
function metalOf(chosen: string, name: string) {
  if (chosen && METALS[chosen]) return chosen;
  const n = name.toLowerCase();
  return /zirconium/.test(n) ? 'black-zirconium' : /palladium/.test(n) ? 'palladium' : /rose gold/.test(n) ? 'rose-gold'
    : /yellow gold|\bgold\b/.test(n) && !/white gold/.test(n) ? 'gold' : '';
}
/** metalEnv: an environment for polished metal only (e.g. the softbox studio); stones keep the scene's.
 *  metal: wear the chosen house metal ('' = as named in the model); leave it undefined to keep the model's own colour. */
/** stone: the set's stone, on every stone (all) or only on the accents (a mesh or material named accent). */
export function dress(piece: Object3D, metalEnv?: import('three').Texture, metal?: string, worn?: { colour: string; all: boolean }) {
  const gems: MeshPhysicalMaterial[] = [];
  const stone = (from: Material | Material[]) => {
    const src = (Array.isArray(from) ? from[0] : from) as MeshPhysicalMaterial;
    const m = src instanceof MeshPhysicalMaterial ? src.clone() : new MeshPhysicalMaterial({ color: (src as MeshStandardMaterial).color ?? new Color('#fff') });
    m.metalness = 0; m.roughness = 0; m.transmission = 1; m.ior = m.ior > 1.6 ? m.ior : 2.417;
    m.dispersion = 0.6; m.specularIntensity = 1; m.envMapIntensity = 1.8; m.side = DoubleSide;
    // Thin-walled refraction: tint coloured stones through their base colour, never by absorption depth (which
    // depends on scale and turns small stones black).
    if (m.attenuationColor && m.attenuationColor.getHex() !== 0xffffff) m.color.copy(m.attenuationColor).lerp(new Color('#ffffff'), 0.25);
    m.attenuationDistance = Infinity; m.thickness = 0;
    gems.push(m); return m;
  };
  const brilliant = brilliantGeometry();
  const pave: Mesh[] = [];
  piece.traverse(o => {
    const mesh = o as Mesh; if (!mesh.isMesh) return;
    const data = mesh.userData ?? {};
    const accent = /accent/i.test(mesh.name) || /accent/i.test(String((mesh.material as Material).name));
    if (data.ames_gemstone_id || /diamond|sapphire|gem/i.test(String((mesh.material as Material).name)) || (worn && accent)) {
      const m = stone(mesh.material);
      if (worn && (worn.all || accent)) m.color.set(worn.colour);
      mesh.material = m;
    }
    else if (data.ames_glass) { const g = (mesh.material as MeshStandardMaterial).clone(); g.transparent = true; g.opacity = 0.12; g.depthWrite = false; mesh.material = g; }
    else {
      const m = (mesh.material as MeshStandardMaterial).clone();
      // Split by finish: polished 0.06-0.15, brushed/satin 0.3-0.45, all fully metallic.
      if (m.metalness > 0.5) {
        m.metalness = 1; m.envMapIntensity = 1.25;
        m.roughness = /brushed|satin|matte/i.test(m.name) ? Math.min(0.45, Math.max(0.3, m.roughness)) : Math.min(0.15, Math.max(0.06, m.roughness));
        if (metalEnv) m.envMap = metalEnv;
        const worn = metal === undefined ? '' : metalOf(metal, m.name);
        if (worn) { m.color.set(METALS[worn].color); m.roughness = Math.max(m.roughness, METALS[worn].rough); }
        else if (metal !== undefined && m.color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.5) m.color.set(METALS.platinum.color);   // a dark-authored white metal
      }
      mesh.material = m;
    }
    if (typeof data.ames_pave_layout === 'string') pave.push(mesh);
  });
  // Pavé is stored as a layout (position, rotation, size per stone); set each stone as an instance.
  for (const mesh of pave) {
    const bytes = Uint8Array.from(atob(mesh.userData.ames_pave_layout), c => c.charCodeAt(0));
    const rec = new Float32Array(bytes.buffer, 0, Math.floor(bytes.length / 4));
    const count = Math.floor(rec.length / 8);
    const inst = new InstancedMesh(brilliant, mesh.material as Material, count);
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3();
    for (let i = 0; i < count; i++) {
      const r = i * 8;
      p.set(rec[r], rec[r + 1], rec[r + 2]); q.set(rec[r + 3], rec[r + 4], rec[r + 5], rec[r + 6]); s.setScalar(rec[r + 7] / 2);
      inst.setMatrixAt(i, m.compose(p, q, s));
    }
    inst.instanceMatrix.needsUpdate = true;
    mesh.parent?.add(inst); mesh.visible = false;
  }
  // a watch reads the time and today's date wherever it is worn (the studio keeps them ticking; here they are set
  // as the piece is put on): hands turned on their dial-centre pivots, only today's number left on the date wheel
  const now = new Date(), minutes = now.getMinutes() + now.getSeconds() / 60, hours = (now.getHours() % 12) + minutes / 60;
  piece.traverse(o => {
    const hand = o.userData.ames_watch_hand, day = o.userData.ames_date_digit;
    if (hand === 'hour' || hand === 'minute' || hand === 'second')
      o.rotation.set(0, 0, -Math.PI * 2 * (hand === 'hour' ? hours / 12 : hand === 'minute' ? minutes / 60 : now.getSeconds() / 60));
    if (typeof day === 'number') o.visible = day === now.getDate();
  });
  return gems;
}

