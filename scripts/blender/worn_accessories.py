"""The accessories photographed as they are worn (the owner, 24 Dec 2026: "audit accessories like a social media marketing
manager to get people to want buy"): a brooch on a lapel, a tie bar on a tie, cufflinks through a French cuff, a charm on
a bag, a hair pin in a headwrap. Every piece keeps its true size against the cloth, so a shopper sees how big it is.
Metals, stones and lights are the Boutique's own (photo_tiles.py).

  python3 scripts/blender/worn_accessories.py OUT_DIR CODE:metal ... [--res 900] [--spp 160]
"""
import math, os, subprocess, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); sys.path.insert(0, HERE)
args = sys.argv[1:]
def opt(name, default):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return type(default)(v)
    return default
RES, SPP = opt('--res', 900), opt('--spp', 160); OUT, ITEMS = args[0], args[1:]
sys.argv = ['photo_tiles.py', OUT]
import photo_tiles as studio
import bpy
from mathutils import Vector, Matrix, Euler
rng = np.random.default_rng(7)

def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def waves(X, Z, n, lo, hi, seed, tilt=None):
    """Slow, uneven swells: how cloth lies when nobody has ironed it flat."""
    r = np.random.default_rng(seed); h = np.zeros_like(X)
    for _ in range(n):
        a = r.uniform(0, math.pi) if tilt is None else tilt + r.normal(0, .22); w = r.uniform(lo, hi); h += np.sin((X * math.cos(a) + Z * math.sin(a)) * 2 * math.pi / w + r.uniform(0, 6.28)) * w / hi
    return h / n

def sheet(name, X, Z, H, mat, keep=None):
    """A cloth surface facing the camera (which looks along +y): x across, z up, H toward the camera, in millimetres.
    keep: how far inside the cloth's own edge each point is (mm); the last row of threads is drawn onto that edge, so it is a clean line."""
    r, c = X.shape
    if keep is not None:
        D = np.asarray(keep, float); st = max(abs(X[0, 1] - X[0, 0]), 1e-6); gz, gx = np.gradient(D, st); g = np.maximum(np.hypot(gx, gz), 1e-3); D = D / g; out = (D < 0) & (D > -1.6 * st)
        X = X - np.where(out, D * gx / g, 0); Z = Z - np.where(out, D * gz / g, 0); keep = D > -1.45 * st
    v = np.stack([X, -H, Z], -1).reshape(-1, 3); i = np.arange(r * c).reshape(r, c)
    f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    if keep is not None: k = keep.reshape(-1); f = f[k[f].all(1)]
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f.tolist()); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update()
    uv = me.uv_layers.new(name='mm'); li = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', li); uv.data.foreach_set('uv', np.stack([X.reshape(-1)[li], Z.reshape(-1)[li]], -1).astype('f4').ravel())
    o = bpy.data.objects.new(name, me); o.data.materials.append(mat); bpy.context.scene.collection.objects.link(o); return o
def grid(w, h, step, cx=0, cz=0): return np.meshgrid(np.arange(-w / 2, w / 2 + step, step) + cx, np.arange(-h / 2, h / 2 + step, step) + cz)

def cloth(name, colour, weave, rough=.85, sheen=.5, sheen_tint=(1, 1, 1), depth=.10, slub=.35, satin=0.0, turn=0.0):
    """weave: threads as (kind, pitch in mm). Real threads: two sets of rounded yarns passing over and under each other."""
    m, nt, b = studio.material(name); N = nt.nodes.new; L = nt.links.new
    b.inputs['Roughness'].default_value = rough; b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .35; b.inputs['Sheen Tint'].default_value = (*sheen_tint, 1); b.inputs['Specular IOR Level'].default_value = .25 + satin * .5
    uv = N('ShaderNodeUVMap'); uv.uv_map = 'mm'; mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, turn); L(uv.outputs[0], mp.inputs['Vector'])
    sx = N('ShaderNodeSeparateXYZ'); L(mp.outputs[0], sx.inputs[0]); kind, pitch = weave
    def M(op, a, c=0.0, d=0.0):
        n = N('ShaderNodeMath'); n.operation = op
        for i, x in enumerate((a, c, d)): (L(x, n.inputs[i]) if hasattr(x, 'node') else setattr(n.inputs[i], 'default_value', x))
        return n.outputs[0]
    # threads are never quite even: they wander
    wob = N('ShaderNodeTexNoise'); wob.inputs['Scale'].default_value = .35 / pitch; wob.inputs['Detail'].default_value = 3; L(mp.outputs[0], wob.inputs['Vector']); drift = M('MULTIPLY', M('SUBTRACT', wob.outputs['Fac'], .5), slub * pitch * 2)
    u, v = M('DIVIDE', M('ADD', sx.outputs[0], drift), pitch), M('DIVIDE', M('ADD', sx.outputs[1], drift), pitch)
    if kind == 'twill':                                            # the diagonal of a suiting: each weft floats over two, stepping one across
        d = M('FRACT', M('DIVIDE', M('ADD', u, v), 3)); ridge = M('SINE', M('MULTIPLY', d, math.pi)); yarn = M('ABSOLUTE', M('SINE', M('MULTIPLY', u, math.pi))); high = M('ADD', M('MULTIPLY', ridge, .75), M('MULTIPLY', yarn, .25))
    elif kind == 'plain':
        a = M('ABSOLUTE', M('SINE', M('MULTIPLY', u, math.pi))); c = M('ABSOLUTE', M('SINE', M('MULTIPLY', v, math.pi))); chk = M('MODULO', M('ADD', M('FLOOR', u), M('FLOOR', v)), 2); chk = M('ABSOLUTE', chk)
        high = M('ADD', M('MULTIPLY', a, chk), M('MULTIPLY', c, M('SUBTRACT', 1, chk)))
    elif kind == 'grenadine':                                      # a silk tie's open, dimpled weave
        a = M('SINE', M('MULTIPLY', M('ADD', u, v), math.pi)); c = M('SINE', M('MULTIPLY', M('SUBTRACT', u, v), math.pi)); high = M('POWER', M('ABSOLUTE', M('MULTIPLY', a, c)), .5)
    else: high = M('ABSOLUTE', M('SINE', M('MULTIPLY', v, math.pi)))   # satin: only the long floats show
    fuzz = N('ShaderNodeTexNoise'); fuzz.inputs['Scale'].default_value = 2.2 / pitch; fuzz.inputs['Detail'].default_value = 5; fuzz.inputs['Roughness'].default_value = .7; L(mp.outputs[0], fuzz.inputs['Vector'])
    total = M('ADD', high, M('MULTIPLY', fuzz.outputs['Fac'], .55 if not satin else .15))
    bump = N('ShaderNodeBump'); bump.inputs['Strength'].default_value = 1; bump.inputs['Distance'].default_value = depth; L(total, bump.inputs['Height']); L(bump.outputs[0], b.inputs['Normal'])
    # deep between the threads it is darker, and a mixed yarn is never one flat colour
    tone = N('ShaderNodeMix'); tone.data_type = 'RGBA'; L(M('ADD', M('MULTIPLY', high, .55), M('MULTIPLY', fuzz.outputs['Fac'], .55)), tone.inputs[0]); dark = .82 if satin else .42
    tone.inputs[6].default_value = (*[c * dark for c in colour], 1); tone.inputs[7].default_value = (*[min(1, c * 1.22) for c in colour], 1); L(tone.outputs[2], b.inputs['Base Color'])
    if satin: b.inputs['Anisotropic'].default_value = .65; b.inputs['Coat Weight'].default_value = 0
    return m

def leather(name, colour, grain=1.5, rough=.42):
    m, nt, b = studio.material(name); N = nt.nodes.new; L = nt.links.new; uv = N('ShaderNodeUVMap'); uv.uv_map = 'mm'
    warp = N('ShaderNodeTexNoise'); warp.inputs['Scale'].default_value = .5 / grain; warp.inputs['Detail'].default_value = 3; L(uv.outputs[0], warp.inputs['Vector']); mix = N('ShaderNodeVectorMath'); mix.operation = 'MULTIPLY_ADD'
    L(warp.outputs['Color'], mix.inputs[0]); mix.inputs[1].default_value = (grain * 1.2,) * 3; L(uv.outputs[0], mix.inputs[2])
    v = N('ShaderNodeTexVoronoi'); v.feature = 'SMOOTH_F1'; v.inputs['Smoothness'].default_value = .35; v.inputs['Scale'].default_value = 1 / grain; L(mix.outputs[0], v.inputs['Vector'])
    fine = N('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 5 / grain; fine.inputs['Detail'].default_value = 6; L(uv.outputs[0], fine.inputs['Vector'])
    h = N('ShaderNodeMath'); h.operation = 'MULTIPLY_ADD'; L(v.outputs['Distance'], h.inputs[0]); h.inputs[1].default_value = -1.0; f = N('ShaderNodeMath'); f.operation = 'MULTIPLY'; L(fine.outputs['Fac'], f.inputs[0]); f.inputs[1].default_value = .18; L(f.outputs[0], h.inputs[2])
    bump = N('ShaderNodeBump'); bump.inputs['Distance'].default_value = grain * .16; bump.inputs['Strength'].default_value = .9; L(h.outputs[0], bump.inputs['Height']); L(bump.outputs[0], b.inputs['Normal'])
    tone = N('ShaderNodeMix'); tone.data_type = 'RGBA'; L(v.outputs['Distance'], tone.inputs[0]); tone.inputs[6].default_value = (*[c * 1.15 for c in colour], 1); tone.inputs[7].default_value = (*[c * .45 for c in colour], 1); L(tone.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = .18; b.inputs['Coat Roughness'].default_value = .3; return m

def stitches(points, mat, length=2.6, gap=1.1, r=.26, sink=.10):
    """Hand stitching along a line of (x, height, z): each stitch a short thread that dips in at both ends."""
    P = np.array(points); seg = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)]); at = lambda d: np.array([np.interp(d, s, P[:, k]) for k in range(3)])
    cu = bpy.data.curves.new('stitches', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.use_fill_caps = True; d = gap
    while d + length < s[-1]:
        sp = cu.splines.new('POLY'); n = 7; sp.points.add(n - 1)
        for k in range(n): t = k / (n - 1); x, h, z = at(d + t * length); sp.points[k].co = (x, -(h - sink * 3.2 * (2 * t - 1) ** 4 + r * .5), z, 1)
        d += length + gap
    o = bpy.data.objects.new('stitches', cu); o.data.materials.append(mat); bpy.context.scene.collection.objects.link(o); return o
def thread(colour): m, nt, b = studio.material('thread'); b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Roughness'].default_value = .6; b.inputs['Sheen Weight'].default_value = .4; return m

def grained(m, name):
    """Full-grain leather on the roll: the pebble and pores the live model carries in its picture, cut into the surface here."""
    if not m or 'leather' not in name or m.get('grained'): return
    m['grained'] = 1; nt = m.node_tree; b = nt.nodes.get('Principled BSDF'); N = nt.nodes.new; L = nt.links.new; tc = N('ShaderNodeTexCoord'); warp = N('ShaderNodeTexNoise'); warp.inputs['Scale'].default_value = 420; L(tc.outputs['Object'], warp.inputs['Vector'])
    mv = N('ShaderNodeVectorMath'); mv.operation = 'MULTIPLY_ADD'; L(warp.outputs['Color'], mv.inputs[0]); mv.inputs[1].default_value = (.0016,) * 3; L(tc.outputs['Object'], mv.inputs[2]); v = N('ShaderNodeTexVoronoi'); v.feature = 'SMOOTH_F1'; v.inputs['Scale'].default_value = 640; v.inputs['Smoothness'].default_value = .4; L(mv.outputs[0], v.inputs['Vector'])
    fine = N('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 2600; fine.inputs['Detail'].default_value = 5; L(tc.outputs['Object'], fine.inputs['Vector']); h = N('ShaderNodeMath'); h.operation = 'MULTIPLY_ADD'; L(fine.outputs['Fac'], h.inputs[0]); h.inputs[1].default_value = .35; neg = N('ShaderNodeMath'); neg.operation = 'MULTIPLY'; L(v.outputs['Distance'], neg.inputs[0]); neg.inputs[1].default_value = -1; L(neg.outputs[0], h.inputs[2])
    bump = N('ShaderNodeBump'); bump.inputs['Distance'].default_value = .16; bump.inputs['Strength'].default_value = .75; L(h.outputs[0], bump.inputs['Height']); L(bump.outputs[0], b.inputs['Normal'])
    patina = N('ShaderNodeTexNoise'); patina.inputs['Scale'].default_value = 26; patina.inputs['Detail'].default_value = 4; L(tc.outputs['Object'], patina.inputs['Vector']); rr = N('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = .30; rr.inputs['To Max'].default_value = .52; L(patina.outputs['Fac'], rr.inputs['Value'])
    for l in list(b.inputs['Roughness'].links): nt.links.remove(l)
    L(rr.outputs[0], b.inputs['Roughness']); b.inputs['Coat Weight'].default_value = .12; b.inputs['Coat Roughness'].default_value = .35

def piece(code, metal, gem, at, tilt=(0, 0, 0), side=None):
    """The design's own model, in millimetres, dressed in the studio's metal and stones, its middle at the given place."""
    folder = os.path.join(ROOT, 'public/atelier/designs', code); src = os.path.join(folder, next(f for f in sorted(os.listdir(folder)) if f.endswith('.glb') and (code != 'A1' or 'cognac-1' in f))); flat = f'/tmp/cy/{code}.glb'; os.makedirs('/tmp/cy', exist_ok=True)
    subprocess.run(['node', os.path.join(ROOT, 'scripts/unpack-glb.mjs'), src, flat], check=True, capture_output=True, cwd=ROOT); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=flat)
    new = [o for o in bpy.data.objects if o not in before]; tops = [o for o in new if o.parent not in new]
    holder = bpy.data.objects.new('worn ' + code, None); bpy.context.scene.collection.objects.link(holder)
    for o in tops: o.parent = holder
    holder.scale = (1000,) * 3; holder.rotation_euler = Euler([math.radians(a) for a in tilt]); holder.location = at; bpy.context.view_layer.update()
    ms = [o for o in new if o.type == 'MESH']; made = None
    for o in ms:
        for s in o.material_slots:
            m0 = s.material; s.link = 'OBJECT'; n = (m0.name if m0 else '').lower(); centre = 'accent' in o.name.lower(); wide = min(o.dimensions)
            if code == 'A1' and not any(w in n for w in ('gold', 'metal', 'steel', 'silver', 'platinum')): s.material = m0; grained(m0, n); continue      # its own leather and suede
            if 'diamond' in n or centre or 'stone' in o.name.lower() or o.name.startswith('Star'): s.material = studio.stone(gem if centre else side or 'stone-diamond', wide); s.material.node_tree.nodes['Principled BSDF'].inputs['Transmission Dispersion Scale'].default_value = .16
            else: made = made or studio.metal(studio.METALS[metal], .085, 40 / max(o.matrix_world.to_scale())); s.material = made
    return holder, ms

# ---- the sets -------------------------------------------------------------------------------------------------------------
def lapel(code, metal, gem, wool, w, notch=True, tilt=(0, 0, 0), up=0):
    """A tailored lapel lying over the chest of a jacket, its edge hand-stitched; the brooch pinned where a buttonhole is."""
    X, Z = grid(230, 260, .42); edge = lambda z: 34 - .30 * z - .0009 * z * z               # the lapel's outer edge runs down and in to the button
    roll = waves(X, Z, 7, 60, 150, 3) * 1.5; chest = sheet('chest', X, Z, roll - 1.2 * smooth(0, 10, edge(Z) - X) , wool)
    d = edge(Z) - X; cut = 58 + .42 * X; into = np.maximum(0, 1 - np.abs(Z - cut) / np.maximum(.9, 7 - .0 * X)) * smooth(-16, -4, X - (edge(cut) - 26)) if notch else 0 * X
    turn = np.clip(d / 1.5, 0, 1); body = 2.6 * np.sqrt(np.clip(1 - (1 - turn) ** 2, 0, 1)); swell = 1.9 * smooth(0, 60, d) + waves(X, Z, 6, 55, 130, 9) * 1.1; H = roll + body + swell * turn
    nd = np.abs(Z - cut); mouth = X > edge(cut) - 21; gap = np.where(mouth, 2.2 + .16 * np.maximum(0, X - (edge(cut) - 21)), 0); open_ = mouth & (nd < gap) if notch else np.zeros_like(mouth)
    near = np.where(mouth, np.clip((nd - gap) / 1.4, 0, 1), 1) if notch else 1; H = roll + (H - roll) * np.sqrt(np.clip(1 - (1 - near) ** 2, 0, 1))
    over = sheet('lapel', X, Z, H, wool, keep=np.minimum(d, np.where(mouth, nd - gap, 99)) if notch else d); f = lambda x, z: float(H[np.abs(Z[:, 0] - z).argmin(), np.abs(X[0] - x).argmin()])
    seam = [(edge(z) - 3.0, f(edge(z) - 3.0, z), z) for z in np.arange(-125, 125, 1.0) if not notch or abs(z - (58 + .42 * (edge(z) - 3))) > 6]
    stitches(seam, STITCH, 1.5, 3.2, .16)
    return piece(code, metal, gem, (0, -(f(0, up) + SEAT[code]), up), tilt)

def tie(code, metal, gem):
    X, Z = grid(230, 250, .42); shirt = cloth('poplin', (.78, .80, .83), ('plain', .34), .8, .15, depth=.035, slub=.2); silk = cloth('grenadine', (.006, .040, .030), ('grenadine', 1.05), .42, .25, (.5, 1, .8), .16, .12, satin=.5)
    base = waves(X, Z, 6, 70, 160, 5) * 1.2; sheet('shirt', X, Z, base, shirt)
    half = 32 - .045 * (-Z + 40); d = half - np.abs(X); t = np.clip(d / 2.6, 0, 1); pinch = 1.5 * np.exp(-(Z / 9) ** 2)
    H = base * .3 + 3.4 + 3.6 * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) + 2.4 * np.cos(np.clip(X / 34, -1, 1) * math.pi / 2) - pinch + waves(X, Z, 5, 45, 120, 12, math.pi * .02) * 1.0 * (1 - np.exp(-(Z / 16) ** 2))
    sheet('tie', X, Z, H, silk, keep=d)
    wool = cloth('suiting', (.022, .026, .036), ('twill', .42), .9, .45, depth=.09)
    for s in (-1, 1):                                                                       # the jacket, open either side
        e = 58 + .20 * Z; dd = s * X - e; tt = np.clip(dd / 2, 0, 1); h = 6 + 4 * np.sqrt(np.clip(1 - (1 - tt) ** 2, 0, 1)) + 5 * smooth(0, 40, dd) + waves(X, Z, 5, 60, 140, 20 + s) * 1.2; sheet('jacket', X, Z, h, wool, keep=dd)
    top = float(H[np.abs(Z[:, 0]).argmin(), np.abs(X[0]).argmin()]); return piece(code, metal, gem, (0, -(top + SEAT[code]), 0), (0, 3, 0))

def cuff(code, metal, gem, colour):
    X, Z = grid(130, 130, .25); shirt = cloth('twill shirting', colour, ('twill', .22), .75, .2, depth=.03, slub=.15); R = 38
    bend = lambda x: np.sqrt(np.maximum(0, R * R - np.clip(x + 6, -R, R) ** 2)) - R          # round the wrist
    base = bend(X) + waves(X, Z, 5, 40, 90, 4) * .5; low, high = -25, 60
    t = np.clip((Z - low) / 1.6, 0, 1); body = 1.7 * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)); lap = 21; tx = np.clip((lap - X) / 1.6, 0, 1); body = body * np.sqrt(np.clip(1 - (1 - tx) ** 2, 0, 1))
    H = base + body; sheet('cuff under', X, Z, base - 1.0, shirt, keep=np.minimum(Z - low - .8, 31 - X)); sheet('cuff', X, Z, H, shirt, keep=np.minimum(Z - low, lap - X)); f = lambda x, z: float(H[np.abs(Z[:, 0] - z).argmin(), np.abs(X[0] - x).argmin()])
    fine = thread([min(1, c * 1.05) for c in colour]); stitches([(x, f(x, low + 5.5), low + 5.5) for x in np.arange(-44, lap - 5, .5)], fine, 1.7, .5, .11, .05); stitches([(lap - 5.5, f(lap - 5.5, z), z) for z in np.arange(low + 5.5, 60, .5)], fine, 1.7, .5, .11, .05)
    wool = cloth('sleeve', (.020, .025, .036), ('twill', .42), .9, .45, depth=.09); e = 21 + .05 * X; dd = Z - e; tt = np.clip(dd / 2.2, 0, 1)
    sheet('sleeve', X, Z, np.sqrt(np.maximum(0, 46 ** 2 - np.clip(X + 4, -46, 46) ** 2)) - 40 + 2.6 * np.sqrt(np.clip(1 - (1 - tt) ** 2, 0, 1)) + waves(X, Z, 5, 30, 80, 8) * .7, wool, keep=dd)
    dark = studio.material('room')[0]; dark.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.006, .016, .013, 1); dark.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; bx, bz = grid(600, 600, 20); sheet('room', bx, bz, bx * 0 - 120, dark)
    a = math.degrees(math.asin(6 / R)); return piece(code, metal, gem, (0, -(f(0, 0) + SEAT[code]), 0), (0, 0, a * .9))

def bag(code, metal, gem, colour):
    """A stitched leather loop at the front of a handbag; the charm's own ring hangs in it."""
    X, Z = grid(190, 220, .4, 0, -10); skin = leather('calf', colour, 1.15); fold = 38 + 1.5 * np.sin(X / 60); base = waves(X, Z, 5, 90, 200, 6) * 1.4 + 3 * smooth(-90, 60, Z)
    sheet('bag', X, Z, base - 8, skin); d = Z - (-46 + .0032 * (X - 22) ** 2); tt = np.clip(d / 2, 0, 1); F = base - 8 + 2.6 * np.sqrt(np.clip(1 - (1 - tt) ** 2, 0, 1)) + 1.2 * smooth(0, 9, d) - .5 * np.exp(-((d - 5) / 1.1) ** 2); sheet('flap', X, Z, F, skin, keep=d)
    stitches([(x, float(F[np.abs(Z[:, 0] - z).argmin(), np.abs(X[0] - x).argmin()]), z) for x in np.arange(-90, 90, .5) for z in [-46 + .0032 * (x - 22) ** 2 + 5]], STITCH, 2.8, 1.1, .26)
    W = 5.6; n = 90; path = []                                                                # the loop: down in front, round under the ring's top, up behind
    ringz = RING_TOP; r = 2.7
    for k in range(n): 
        t = k / (n - 1)
        if t < .42: path.append((ringz + 95 * (1 - t / .42), 1.0 * r))
        elif t < .58: a = (t - .42) / .16 * math.pi; path.append((ringz - r * math.sin(a), r * math.cos(a)))
        else: path.append((ringz + 95 * (t - .58) / .42, -r))
    path = np.array(path); xs = np.linspace(-1, 1, 25); wid = W + 0 * path[:, :1]; Xs = xs[None] * wid; Zs = np.repeat(path[:, :1], 25, 1); crown = .55 * np.sqrt(np.clip(1 - xs ** 6, 0, 1))[None]
    out = np.stack([np.zeros(n), np.gradient(path[:, 1])], -1); nz, nh = np.gradient(path[:, 0]), np.gradient(path[:, 1]); q = np.hypot(nz, nh); on = np.stack([nh / q, -nz / q], -1)
    Zs = Zs + on[:, :1] * crown * 1.4; Hs = np.repeat(path[:, 1:], 25, 1) + on[:, 1:] * crown * 1.4
    strap = sheet('loop', Xs, Zs, Hs + 12, leather('loop calf', colour, 1.0)); s = strap.modifiers.new('thick', 'SOLIDIFY'); s.thickness = 1.5; s.offset = -1
    for x in (-W + 1.2, W - 1.2): stitches([(x, 12 + r + .95, z) for z in np.arange(ringz + 5, ringz + 90, .5)], STITCH, 2.2, .9, .2)
    stud = bpy.data.meshes.new('stud'); import bmesh; bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=2.6); bm.to_mesh(stud); bm.free(); o = bpy.data.objects.new('stud', stud); o.scale = (1, .45, 1); o.location = (0, -(12 + r + .9), ringz + 9); stud.polygons.foreach_set('use_smooth', [True] * len(stud.polygons)); bpy.context.scene.collection.objects.link(o)
    stud.materials.append(studio.metal(studio.METALS[metal], .1, 5))
    return piece(code, metal, gem, (0, -12, 0), (0, 4, 0))

def headwrap(code, metal, gem, colour):
    """A satin headwrap, folded and turned; the pin's tines run under one fold and its crest rides on the edge."""
    X, Z = grid(200, 200, .4); silk = cloth('satin', colour, ('plain', .30), .46, .55, tuple(min(1, c * 2 + .3) for c in colour), .030, .45, satin=.8, turn=.5)
    def folds(seed, cx, cz, n, tall):
        """Folds gathered to a point off the picture, each its own width: soft on top, pinched where the next begins."""
        r = np.random.default_rng(seed); a = np.degrees(np.arctan2(Z - cz, X - cx)) + 2.2 * np.sin(np.hypot(X - cx, Z - cz) / 31 + seed) + 1.2 * np.sin(np.hypot(X - cx, Z - cz) / 13 + a0(seed)); lo, hi = a.min() - 1, a.max() + 1
        w = r.uniform(.45, 1.9, n); cuts = lo + np.concatenate([[0], np.cumsum(w)]) / w.sum() * (hi - lo); k = np.clip(np.searchsorted(cuts, a) - 1, 0, n - 1); t = (a - cuts[k]) / (cuts[k + 1] - cuts[k]); lean = r.uniform(.34, .62, n)[k]
        t = np.where(t < lean, t / lean * .5, .5 + (t - lean) / (1 - lean) * .5); amp = (r.uniform(.6, 1.25, n) * np.sqrt(w))[k]; return tall * amp * np.sin(np.clip(t, 0, 1) * math.pi) ** .62
    def a0(q): return q * 1.7
    def soften(h, k):                                                              # silk has a thickness: no crease is a knife's
        for _ in range(k): h = (h + np.roll(h, 1, 0) + np.roll(h, -1, 0) + np.roll(h, 1, 1) + np.roll(h, -1, 1)) / 5
        return h
    fine = soften(folds(23, -230, 30, 46, 1.5) + folds(31, 210, -90, 40, 1.2), 2)
    under = soften(folds(11, 170, -60, 15, 7), 3) + fine + waves(X, Z, 5, 50, 120, 2) * 3; sheet('wrap under', X, Z, under, silk)
    e = -4 + .10 * X + 2.2 * np.sin(X / 31 + .6); d = e - Z; t = np.clip(d / 6, 0, 1)
    H = 13 + 6 * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) + (soften(folds(5, -190, 60, 17, 6.5), 3) + fine) * smooth(1, 24, d) + waves(X, Z, 4, 60, 120, 5) * 2 + 3 * smooth(0, 70, d)
    sheet('wrap over', X, Z, H, silk, keep=d); return piece(code, metal, gem, (0, -13.2, -1), (3, 5.5, 0))

def desk(code, metal, gem):
    """The watch roll on a walnut dresser at the end of the day."""
    holder, ms = piece(code, metal, gem, (0, 0, 0), (0, 0, 42)); bpy.context.view_layer.update(); foot = min((o.matrix_world @ Vector(c)).z for o in ms for c in o.bound_box)
    m, nt, b = studio.material('walnut'); N = nt.nodes.new; L = nt.links.new; uv = N('ShaderNodeUVMap'); uv.uv_map = 'mm'
    def noise(scale, detail, sx, sy): mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (sx, sy, 1); L(uv.outputs[0], mp.inputs['Vector']); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Distortion'].default_value = .6; L(mp.outputs[0], n.inputs['Vector']); return n.outputs['Fac']
    broad, pores = noise(.09, 7, .10, 1.0), noise(.9, 7, .04, 2.4); mixv = N('ShaderNodeMath'); mixv.operation = 'MULTIPLY_ADD'; L(broad, mixv.inputs[0]); mixv.inputs[1].default_value = .75; half = N('ShaderNodeMath'); half.operation = 'MULTIPLY'; L(pores, half.inputs[0]); half.inputs[1].default_value = .25; L(half.outputs[0], mixv.inputs[2])
    ramp = N('ShaderNodeValToRGB'); e = ramp.color_ramp.elements; e[0].position, e[1].position = .36, .66; e[0].color = (.014, .006, .003, 1); e[1].color = (.072, .033, .015, 1); L(mixv.outputs[0], ramp.inputs[0]); L(ramp.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .34; b.inputs['Coat Weight'].default_value = .25; b.inputs['Coat Roughness'].default_value = .16; bump = N('ShaderNodeBump'); bump.inputs['Distance'].default_value = .05; L(pores, bump.inputs['Height']); L(bump.outputs[0], b.inputs['Normal'])
    X, Z = grid(1600, 1600, 40); t = sheet('dresser', X, Z, X * 0, m); t.rotation_euler = (-math.pi / 2, 0, 0); t.location = (0, 0, foot)
    dark = studio.material('room')[0]; dark.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.010, .034, .026, 1); bx, bz = grid(3000, 1600, 60); w = sheet('wall', bx, bz, bx * 0, dark); w.location = (0, 620, foot)
    return holder, ms

# how far each piece stands off the cloth (its own back, in mm) so that it touches and does not sink
SEAT = dict(A2=1.6, S15=1.4, S12=1.6, A3=.9, S8=-.4, S17=-.2, A6=-.2); RING_TOP = 0.0
BONE = (.62, .60, .55)
SETS = {
    'A2': dict(gem='stone-diamond', w=72, make=lambda c, m, g: lapel(c, m, g, cloth('navy flannel', (.016, .024, .050), ('twill', .50), .92, .55, (.7, .8, 1), .11), 92)),
    'S15': dict(gem='stone-ruby', w=50, make=lambda c, m, g: lapel(c, m, g, cloth('charcoal', (.030, .031, .034), ('twill', .46), .92, .5, depth=.10), 74, up=0)),
    'S12': dict(gem='stone-diamond', w=70, make=lambda c, m, g: lapel(c, m, g, cloth('camel coat', (.42, .265, .145), ('twill', .42), .95, .9, (1, .9, .75), .10, .9), 92)),
    'A3': dict(gem='stone-sapphire', w=80, make=tie), 'S17': dict(gem='stone-sapphire', w=46, make=lambda c, m, g: cuff(c, m, g, (.80, .82, .85))), 'S8': dict(gem='stone-diamond', w=46, make=lambda c, m, g: cuff(c, m, g, (.44, .58, .78))),
    'A6': dict(gem='stone-emerald', w=46, make=lambda c, m, g: cuff(c, m, g, (.80, .72, .60))),
    'A1': dict(gem='stone-diamond', w=190, high=26, make=desk, key=2.7), 'A5': dict(gem='stone-sapphire', w=80, make=lambda c, m, g: bag(c, m, g, (.235, .075, .026))), 'A4': dict(gem='stone-diamond', lift=27, w=62, make=lambda c, m, g: headwrap(c, m, g, (.20, .006, .028))),
}

def shoot(code, metal):
    global STITCH, RING_TOP
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; s = SETS[code]; STITCH = thread(BONE if code == 'A5' else (.05, .055, .07) if code != 'S12' else (.30, .17, .08))
    if code == 'A5': RING_TOP = 33.0
    holder, ms = s['make'](code, metal, s['gem']); bpy.context.view_layer.update()
    lo = np.min([np.min([o.matrix_world @ Vector(c) for c in o.bound_box], 0) for o in ms], 0); hi = np.max([np.max([o.matrix_world @ Vector(c) for c in o.bound_box], 0) for o in ms], 0); print(code, 'piece', lo.round(1), hi.round(1), flush=True)
    w = bpy.data.worlds.new('set'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes.new; L = nt.links.new; tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2); L(tc.outputs['Generated'], mp.inputs['Vector']); path = N('ShaderNodeLightPath'); bg = []
    pale = metal == 'white-gold'; tent = studio.studio_light(); tent = np.where(tent < 1, tent ** (2.6 if pale else 1.9), tent); tent = np.repeat(tent.mean(-1, keepdims=True), 3, -1) if pale else tent   # white metal needs more dark in its room
    for nm, arr, k in (('metal', tent, 1.0), ('stone', studio.stone_light(), 1.7)):
        e = N('ShaderNodeTexEnvironment'); e.image = studio.image(nm, arr); L(mp.outputs['Vector'], e.inputs['Vector']); b = N('ShaderNodeBackground'); b.inputs['Strength'].default_value = k; L(e.outputs['Color'], b.inputs['Color']); bg.append(b)
    a = N('ShaderNodeMixShader'); L(path.outputs['Is Transmission Ray'], a.inputs[0]); L(bg[0].outputs[0], a.inputs[1]); L(bg[1].outputs[0], a.inputs[2]); soft = N('ShaderNodeBackground'); soft.inputs['Strength'].default_value = .16; soft.inputs['Color'].default_value = (.9, .95, 1, 1)
    last = N('ShaderNodeMixShader'); L(path.outputs['Is Diffuse Ray'], last.inputs[0]); L(a.outputs[0], last.inputs[1]); L(soft.outputs[0], last.inputs[2]); L(last.outputs[0], nt.nodes['World Output'].inputs['Surface']); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 1024
    # a window high on the left: raking light is what shows a weave, and what throws the piece's shadow on the cloth
    if code == 'A1': REPORT = holder
    ld = bpy.data.lights.new('window', 'AREA'); ld.shape = 'RECTANGLE'; ld.size = 170; ld.size_y = 230; ld.energy = 2.3e6 * s.get('key', 1); ld.color = (1, .965, .92); lamp = bpy.data.objects.new('window', ld); sc.collection.objects.link(lamp); lamp.location = (-330, -235, 330); lamp.rotation_euler = (Vector((0, 0, 0)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    cd = bpy.data.cameras.new('macro'); cam = bpy.data.objects.new('macro', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.lens = 100; cd.sensor_width = 36; mid = Vector(((lo + hi) / 2).tolist()); mid.z += s.get('lift', 0)
    wide = s['w']; dist = wide * 100 / 36 * (1 if RES else 1); view = Vector((math.sin(math.radians(9)), -1, math.tan(math.radians(s.get('high', 7))))).normalized(); cam.location = mid + view * dist; cam.rotation_euler = (-view).to_track_quat('-Z', 'Y').to_euler(); cd.clip_start = 10; cd.clip_end = 5000
    cd.dof.use_dof = True; cd.dof.focus_distance = dist - float(mid.y - lo[1]) * .8; cd.dof.aperture_fstop = 5.6 * .1; cd.sensor_fit = 'HORIZONTAL'
    # (Blender's lens is in mm but the scene's unit is a metre: at a thousandth of the scale the aperture is scaled with it)
    cd.dof.aperture_fstop = s.get('f', .034)
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .025; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 20; cy.transmission_bounces = 16; cy.glossy_bounces = 6; cy.diffuse_bounces = 3; cy.transparent_max_bounces = 10; cy.blur_glossy = .5; cy.sample_clamp_indirect = 12
    r = sc.render; r.resolution_x = RES; r.resolution_y = RES * 5 // 4; r.use_persistent_data = False; r.image_settings.file_format = 'PNG'; r.filepath = os.path.abspath(f'{OUT}/{code}-{metal}.png'); sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = s.get('ev', 0)
    if code == 'A1':   # where the end of the roll is in the picture, and how lettering lies on it
        from bpy_extras.object_utils import world_to_camera_view as see
        bpy.context.view_layer.update(); th = math.radians(42); ends = [Vector((k * 61.8 * math.cos(th), k * 61.8 * math.sin(th), 0)) for k in (-1, 1)]; c = min(ends, key=lambda p: p.y); n = c.normalized(); right = Vector((0, 0, 1)).cross(n); P = lambda q: np.array(see(sc, cam, q)[:2]) * (1, 1.25)
        o, u, v = P(c), P(c + right * 10) - P(c), P(c + Vector((0, 0, 10))) - P(c); print('END centre', round(float(o[0]), 4), round(1 - float(o[1]) / 1.25, 4), 'per 10 mm right', u.round(4), 'up', v.round(4), flush=True)
    bpy.ops.render.render(write_still=True); print(code, metal, f'{time.time() - t0:.0f}s', flush=True)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for it in ITEMS: shoot(*it.split(':'))
