"""Every piece in the Boutique photographed with something worn (the owner, 24 Dec 2026: "i like this photo thing you did on
accessories kindly do the same for all jewellry under boutique and gemstones"): rings on a gloved finger or a scarf drawn
through them, bracelets and watches over a sleeve, necklaces on a roll-neck, earrings on silk, and each gemstone in the
tweezers. Same studio, light and true sizes as worn_accessories.py, whose cloths and leathers these are.

  python3 scripts/blender/worn_jewellery.py OUT_DIR CODE ... [--res 800] [--spp 72] [--metals gold,rose-gold,white-gold]
"""
import json, math, os, struct, subprocess, sys, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); sys.path.insert(0, HERE)
args = sys.argv[1:]
def opt(name, default):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return type(default)(v)
    return default
RES, SPP, ONLY = opt('--res', 800), opt('--spp', 72), opt('--metals', 'gold,rose-gold,white-gold').split(','); OUT, ITEMS = args[0], args[1:]
sys.argv = ['worn_accessories.py', OUT, '--res', str(RES), '--spp', str(SPP)]
import worn_accessories as wa
from worn_accessories import grid, sheet, smooth, stitches, studio, thread, waves
import bpy
from mathutils import Euler, Matrix, Vector
IVORY, BLACK, GREEN, WINE, NAVY, TAN, GREY = (.74, .70, .62), (.012, .012, .014), (.008, .060, .040), (.105, .006, .018), (.012, .020, .050), (.27, .125, .055), (.10, .105, .115)
rad = math.radians

# ---- cloths of their own ------------------------------------------------------------------------------------------------
# The weaves and grain of worn_accessories.py, worked out once into fine repeating textures: worked out again at every ray
# they took most of each picture's time.
TILE, PX = 48.0, 2048
def cloudy(scale, detail, rough, seed):
    """Repeating fractal noise like Blender's: mean .5, the first swell 1/scale mm across."""
    r = np.random.default_rng(seed); fq = np.fft.fftfreq(PX, TILE / PX); fx, fy = np.meshgrid(fq, fq); q = np.hypot(fx, fy); q[0, 0] = 1; f0 = scale * .7; A = np.where((q > f0 * .6) & (q < f0 * 2 ** (detail + .5)), (q / f0) ** (math.log2(max(rough, .05))) / q, 0)
    n = np.fft.ifft2(np.fft.fft2(r.normal(size=(PX, PX))) * A).real; return .5 + .125 * n / n.std()
def at_tile(pitch, by=1): return TILE / (max(1, round(TILE / pitch / by)) * by)
BAKED = {}
def baked(key, make):
    if key not in BAKED: BAKED[key] = [x.astype('f4') for x in make()]
    out = []
    for nm, arr in zip(('height', 'tone'), BAKED[key]): im = bpy.data.images.new(nm, PX, PX, float_buffer=True, is_data=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.repeat(arr[..., None], 4, -1).ravel()); im.update(); out.append(im)
    return out
def woven(name, images, distance, dark, light, rough, sheen, tint, turn=0.0, spec=None, satiny=0.0, coat=None):
    m, nt, b = studio.material(name); N = nt.nodes.new; L = nt.links.new; uv = N('ShaderNodeUVMap'); uv.uv_map = 'mm'; mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / TILE,) * 3; mp.inputs['Rotation'].default_value = (0, 0, turn); L(uv.outputs[0], mp.inputs['Vector']); t = []
    for im in images: e = N('ShaderNodeTexImage'); e.image = im; e.interpolation = 'Cubic'; L(mp.outputs[0], e.inputs['Vector']); t.append(e)
    bump = N('ShaderNodeBump'); bump.inputs['Strength'].default_value = 1; bump.inputs['Distance'].default_value = distance; L(t[0].outputs[0], bump.inputs['Height']); L(bump.outputs[0], b.inputs['Normal']); tone = N('ShaderNodeMix'); tone.data_type = 'RGBA'; L(t[1].outputs[0], tone.inputs[0]); tone.inputs[6].default_value = (*dark, 1); tone.inputs[7].default_value = (*light, 1); L(tone.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .35; b.inputs['Sheen Tint'].default_value = (*tint, 1)
    if spec is not None: b.inputs['Specular IOR Level'].default_value = spec
    if satiny: b.inputs['Anisotropic'].default_value = .65
    if coat: b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = coat
    return m
def mm(): g = (np.arange(PX) + .5) / PX * TILE; return np.meshgrid(g, g)
def cloth(name, colour, weave, rough=.85, sheen=.5, sheen_tint=(1, 1, 1), depth=.10, slub=.35, satin=0.0, turn=0.0):
    kind, pitch = weave
    def make():
        X, Z = mm(); p = at_tile(pitch, 3 if kind == 'twill' else 2); drift = (cloudy(.35 / pitch, 3, .5, 1) - .5) * slub * p * .8; u, v = (X + drift) / p, (Z + drift) / p
        if kind == 'twill': high = np.sin((((u + v) / 3) % 1) * math.pi) * .75 + np.abs(np.sin(u * math.pi)) * .25
        else: k = (np.floor(u) + np.floor(v)) % 2; high = np.abs(np.sin(u * math.pi)) * k + np.abs(np.sin(v * math.pi)) * (1 - k)
        fuzz = cloudy(2.2 / pitch, 5, .7, 2); return high + fuzz * (.15 if satin else .55), np.clip(high * .55 + fuzz * .55, 0, 1)
    dark = .82 if satin else .42; return woven(name, baked((kind, pitch, slub, bool(satin)), make), depth, [c * dark for c in colour], [min(1, c * 1.22) for c in colour], rough, sheen, sheen_tint, turn, .3, satin)
def leather(name, colour, grain=1.5, rough=.42):
    """Kid and calf: rounded pebbles, each its own size, with pores between."""
    def make():
        from mathutils.kdtree import KDTree; r = np.random.default_rng(6); n = int((TILE / grain) ** 2 * 1.05); q = (np.stack(np.meshgrid(np.arange(math.ceil(n ** .5)), np.arange(math.ceil(n ** .5))), -1).reshape(-1, 2) + r.uniform(.05, .95, (math.ceil(n ** .5) ** 2, 2))) / math.ceil(n ** .5) * TILE
        k = PX // 2; X, Z = np.meshgrid((np.arange(k) + .5) / k * TILE, (np.arange(k) + .5) / k * TILE); w1, w2 = (cloudy(.5 / grain, 3, .5, 3)[::2, ::2] - .5) * grain * 1.2, (cloudy(.5 / grain, 3, .5, 4)[::2, ::2] - .5) * grain * 1.2; X, Z = X + w1, Z + w2; acc = np.zeros_like(X); s2 = (grain * .16) ** 1
        P = np.concatenate([q + (dx, dz) for dx in (-TILE, 0, TILE) for dz in (-TILE, 0, TILE)]); P = P[(P > -3 * grain).all(1) & (P < TILE + 3 * grain).all(1)]; cell = TILE / k; R = int(1.9 * grain / cell)
        for px, pz in P:
            i, j = int(px / cell), int(pz / cell); a0, a1, b0, b1 = max(0, j - R), min(k, j + R), max(0, i - R), min(k, i + R)
            if a0 < a1 and b0 < b1: acc[a0:a1, b0:b1] += np.exp(-np.hypot(X[a0:a1, b0:b1] - px, Z[a0:a1, b0:b1] - pz) / s2)
        d = -s2 * np.log(np.maximum(acc, 1e-9)) / grain; d = np.clip(d, 0, .9); d = np.fft.irfft2(pad(np.fft.rfft2(d)), s=(PX, PX)) * 4; return -d + cloudy(5 / grain, 6, .5, 5) * .35, np.clip(d, 0, 1)
    pale = max(colour) > .4; return woven(name, baked(('leather', grain), make), grain * .15, [c * 1.12 for c in colour], [c * (.74 if pale else .45) for c in colour], rough, 0, (1, 1, 1), coat=(.18, .3))
def pad(S):
    k = PX // 2; out = np.zeros((PX, PX // 2 + 1), complex); out[:k // 2, :k // 2 + 1] = S[:k // 2]; out[-k // 2:, :k // 2 + 1] = S[-k // 2:]; return out
def knit(name, colour, pitch=1.5, sheen=.8, tint=(1, 1, 1)):
    """Stocking stitch: columns of little V's, each leg a round, slightly hairy yarn."""
    def make():
        X, Z = mm(); p = at_tile(pitch); ph = at_tile(pitch * .78); drift = (cloudy(.4 / pitch, 2, .5, 7) - .5) * pitch * .5; u, v = (X + drift) / p, (Z + drift) / ph; side = np.abs(u % 1 - .5); slant = (v - side * 1.7) % 1
        yarn = np.sin(slant * math.pi) ** .6 * np.maximum(np.sin(side * 2 * math.pi), 0) ** .5; fuzz = cloudy(5 / pitch, 6, .75, 8); return yarn + fuzz * .35, np.clip(yarn * .7 + fuzz * .4, 0, 1)
    return woven(name, baked(('knit', pitch), make), pitch * .30, [c * .30 for c in colour], [min(1, c * 1.2) for c in colour], .95, sheen, tint, spec=.2)
def satin(name, colour): return cloth(name, colour, ('plain', .26), .40, .5, tuple(min(1, c * 2 + .3) for c in colour), .022, .4, satin=.8, turn=.4)
def denim(name):                                                # indigo over white: the white yarn shows between the slants
    m = cloth(name, (.040, .070, .150), ('twill', .60), .92, .35, (.8, .9, 1), .15, .6); mix = next(n for n in m.node_tree.nodes if n.type == 'MIX'); mix.inputs[6].default_value = (.26, .30, .37, 1); mix.inputs[7].default_value = (.022, .042, .105, 1); return m
def linen(name, colour): return cloth(name, colour, ('plain', .60), .9, .3, (1, 1, 1), .12, .7)

def tube(name, mat, z, radius, centre=lambda z: (0, 0), n=240):
    """A limb of cloth or leather standing along z. radius(angle, z) in mm, the angle measured from the camera's side."""
    a = np.linspace(-math.pi, math.pi, n + 1); A, Z = np.meshgrid(a, z); R = radius(A, Z); c = np.array([centre(k) for k in z]); X = R * np.sin(A) + c[:, :1]; Y = -R * np.cos(A) + c[:, 1:]
    v = np.stack([X, Y, Z], -1).reshape(-1, 3); r, w = X.shape; i = np.arange(r * w).reshape(r, w); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f.tolist()); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update()
    arc = np.concatenate([np.zeros((r, 1)), np.cumsum(np.hypot(np.diff(X, axis=1), np.diff(Y, axis=1)), 1)], 1); arc -= arc[:, w // 2][:, None]
    uv = me.uv_layers.new(name='mm'); li = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', li); uv.data.foreach_set('uv', np.stack([arc.reshape(-1)[li], Z.reshape(-1)[li]], -1).astype('f4').ravel())
    o = bpy.data.objects.new(name, me); o.data.materials.append(mat); bpy.context.scene.collection.objects.link(o); return o
def ellipse(a, b, n=2.0): return lambda A: 1 / (np.abs(np.sin(A) / a) ** n + np.abs(np.cos(A) / b) ** n) ** (1 / n)

# ---- the piece ----------------------------------------------------------------------------------------------------------
MADE = {}
def dress(o, gem, side):
    """The studio's metals and stones on one part. A watch keeps its own dial, print and hands."""
    n0 = o.name.lower(); pts = world(o); narrow = float(np.sort(np.ptp(pts, 0))[0]) if len(pts) else 1
    for s in o.material_slots:
        m0 = s.material; s.link = 'OBJECT'; n = (m0.name if m0 else '').lower()
        if 'glass' in n:
            m, nt, b = studio.material('crystal'); N = nt.nodes.new; gl = N('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .02; tr = N('ShaderNodeBsdfTransparent'); fr = N('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.25; mx = N('ShaderNodeMixShader')
            nt.links.new(fr.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs['Surface']); s.material = m
        elif any(w in n for w in ('lacquer', 'engraving', 'leather', 'dial')):
            s.material = m0; b = m0.node_tree.nodes.get('Principled BSDF')
            if b and 'dial' in n and 'print' not in n or b and 'date disc' in n:          # a white card held to the dial, as every watch is shot
                c = b.inputs['Base Color']; b.inputs['Emission Strength'].default_value = .34
                if c.links: nt = m0.node_tree; nt.links.new(c.links[0].from_socket, b.inputs['Emission Color'])
                else: b.inputs['Emission Color'].default_value = c.default_value
        elif 'diamond' in n or not any(w in n for w in ('gold', 'metal', 'platinum', 'silver')) and ('accent' in n or 'accent' in n0 or 'stone' in n0 or n0.startswith('star')):
            mine = 'accent' in n0 or o.get('ames_band_gem'); e = narrow
            if gem == 'own': gem_, side_ = (o.get('ames_gemstone_id') if o.get('ames_gemstone_id') in studio.STONES else 'stone-diamond',) * 2
            else: gem_, side_ = gem, side
            if o.get('ames_pave_layout'): import base64; e = struct.unpack('<8f', base64.b64decode(o['ames_pave_layout'])[:32])[7] * max(o.matrix_world.to_scale()) * 1.1
            pick = gem_ if mine and not o.get('ames_pave') else side_; s.material = MADE.get((pick, round(e, 1))) or stone(pick, round(e, 1))
        else:
            satiny = 'satin' in n or 'brushed' in n; k = ('metal', satiny, round(max(o.matrix_world.to_scale()), 5))
            if k not in MADE: MADE[k] = studio.metal(studio.METALS['gold'], .24 if satiny else .085, 40 / k[2], satiny)
            s.material = MADE[k]
def stone(gem, e):
    m = studio.stone(gem, max(e, .8)); m.node_tree.nodes['Principled BSDF'].inputs['Transmission Dispersion Scale'].default_value = .22; MADE[(gem, e)] = m; return m
def world(o): a = np.empty(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', a); M = np.array(o.matrix_world); return a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]

LEATHER = {}
def model(code, turn=None, gem='stone-diamond', side='stone-diamond', src=None):
    """The design's own model in millimetres, turned (a 3x3 or 4x4 matrix) and baked, so every vertex is where it is seen."""
    folder = os.path.join(ROOT, 'public/atelier/designs', code); src = src or (os.path.join(ROOT, 'public/ames-engine', code, 'web', HOUSE[code] + '.glb') if code in HOUSE else None) or os.path.join(folder, code + '-' + PICK[code] + '.glb' if code in PICK else next(f for f in sorted(os.listdir(folder)) if f.endswith('.glb'))); flat = f'/tmp/cy/{code}.glb'; os.makedirs('/tmp/cy', exist_ok=True)
    subprocess.run(['node', os.path.join(ROOT, 'scripts/unpack-glb.mjs'), src, flat], check=True, capture_output=True, cwd=ROOT); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=flat); bpy.context.view_layer.update()
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH' and len(o.data.vertices)]; T = Matrix.Scale(1 if max(np.ptp(cloud(ms), 0)) > 2 else 1000, 4); T = (turn.to_4x4() if turn else Matrix.Identity(4)) @ T
    for o in ms: o.data = o.data.copy() if o.data.users > 1 else o.data; mw = T @ o.matrix_world; o['s'] = max(mw.to_scale()); o.parent = None; o.data.transform(mw); o.matrix_world = Matrix.Identity(4); o.data.update()
    if any(o.name.startswith('Dial diamond') for o in ms):
        for o in ms: o.visible_transmission = o.name != 'Dial'; o.hide_render = bool(o.get('ames_glass'))
    bpy.context.view_layer.update()
    for o in ms: dress(o, gem, side)
    return ms
# the ready-made house pieces: each keeps the stones it was built with
HOUSE = {'demo-pave-solitaire': 'solitaire-all-blue-v2', 'ames-iced-watch': 'watch-iced-v3', 'ames-pear-drop-earrings': 'earrings-v5', 'ames-pear-fringe-necklace': 'pear-fringe-necklace-v3', 'ames-tennis-bracelet': 'tennis-bracelet-v5'}
# the version each ring opens with in the shop
PICK = dict(R1='solitaire-ring-emerald-four-onestone', R2='halo-ring', R3='pave-band-43-allthewayround-4mm', R4='wedding-band-6mm-none', R5='signet-ring-cushion-centrestoneonly', R6='bezel-ring', R7='trilogy-ring-oval-threestones', R8='toi-et-moi-ring-roundandoval-twostones', R9='hidden-halo-ring', R10='split-band-ring-cushion')
def cloud(ms): return np.concatenate([world(o) for o in ms])
def shift(ms, v):
    for o in ms: o.data.transform(Matrix.Translation(v)); o.data.update()
def pose(degrees, about=(0, 0, 0)):
    """Everything built so far leans over together, as a hand is never held square to the camera."""
    R = Matrix.Translation(about) @ Matrix.Rotation(rad(degrees), 4, 'Y') @ Matrix.Translation(-Vector(about))
    for o in list(bpy.context.scene.objects):
        if o.type in ('MESH', 'CURVE') and o.parent is None: o.matrix_world = R @ o.matrix_world
    bpy.context.view_layer.update()
def behind(mat, depth, size=260, seed=3, folds=5.0):
    X, Z = grid(size, size, .8); a = np.radians(34); U = X * math.cos(a) + Z * math.sin(a); H = waves(X, Z, 6, 45, 120, seed) * folds + folds * .8 * np.sin(U / 17 + 1.3 * np.sin(Z / 41)) ** 3; return sheet('behind', X, Z, H - depth, mat)

UP = Matrix.Rotation(rad(90), 3, 'X')                         # a loop drawn round y with its top at +z: its top to the camera, a finger or wrist along z
FACING = {'ring': Matrix.Identity(3), 'bangle': Euler((0, 0, rad(90))).to_matrix().inverted(), 'front': Euler((rad(62), 0, rad(24))).to_matrix().inverted()}

# ---- the sets -----------------------------------------------------------------------------------------------------------
def finger(code, g, s, glove, coat, lean=14, w=50, soft=False):
    """A ring worn over a glove: three fingers of kid leather (or satin), creased at the knuckle, seamed down the sides."""
    ms = model(code, UP @ FACING['ring'], g, s); P = cloud(ms); r = float(np.hypot(P[:, 0], P[:, 1]).min()); half = float(np.abs(P[np.hypot(P[:, 0], P[:, 1]) < r + .5][:, 2]).max())
    skin = satin('glove', glove) if soft else leather('glove', glove, .62, .40); z = np.arange(-60, 52, .22); rng = np.random.default_rng(len(code) * 7 + ord(code[-1]))
    def one(x, y, k, tip, seed, ring):
        wr = np.random.default_rng(seed); marks = [(-25 + q + wr.normal(0, .3), wr.uniform(.25, .5), wr.uniform(.35, .8)) for q in (-3.4, -1.5, .4, 2.2, 4.3)] + [(wr.uniform(8, 46), wr.uniform(.12, .28), wr.uniform(.6, 1.4)) for _ in range(5)] + [(wr.uniform(-20, -6), wr.uniform(.08, .2), wr.uniform(.6, 1.2)) for _ in range(3)]
        def radius(A, Z):
            R = np.full_like(Z, r * k - .12); R = R + (.42 * smooth(half * .7, half + 5, np.abs(Z)) if ring else .2) + .55 * np.exp(-((Z + 25) / 8) ** 2) - .022 * np.maximum(0, -Z) + .016 * np.maximum(0, Z)
            R = R * np.sqrt(np.clip((Z - tip) / 9, 0, 1) * (2 - np.clip((Z - tip) / 9, 0, 1)))                                  # the fingertip
            for zc, d, wd in marks: bow = zc + 1.3 * np.cos(A * 1.5 + seed) * .8; R = R - d * np.exp(-((Z - bow) / wd) ** 2) * np.clip(np.cos(A * .5), 0, 1) * (smooth(half + .6, half + 2.6, np.abs(Z)) if ring else 1) + d * .5 * np.exp(-((Z - bow - wd * 2) / (wd * 1.3)) ** 2) * (smooth(half + .6, half + 2.6, np.abs(Z)) if ring else 1)
            seam = np.exp(-((np.abs(A) - rad(74)) * r / .42) ** 2) * .34; return R + seam * (0 if ring is None else 1) * (smooth(half + .3, half + 1.6, np.abs(Z)) if ring else 1) * (0 if soft else 1)
        centre = lambda q: (x + (.012 * q * (1 if x > 0 else -1) if x else 0), y); tube('finger', skin, z, radius, centre)
    one(0, 0, 1, -58, 3, True); gap = 2 * r + .5
    one(gap, 1.6, .97, -66, 5, False); one(-gap, 2.2, .93, -40, 9, False); one(gap * 1.98, 5, .84, -44, 11, False)
    behind(coat, r + 16); pose(lean); return ms

def scarf(code, g, s, silk, lean=62, w=36):
    """A silk scarf drawn through the ring: it gathers to nothing inside the band and opens out on either side."""
    ms = model(code, UP @ FACING['ring'], g, s); P = cloud(ms); d = np.hypot(P[:, 0], P[:, 1]); r = float(d.min()); half = float(np.abs(P[d < r + .5][:, 2]).max()); rng = np.random.default_rng(ord(code[-1]) * 3 + len(code)); z = np.arange(-70, 70, .25); n = 720
    count = 26; edge = np.sort(rng.uniform(-math.pi, math.pi, count)); amp = rng.uniform(.5, 1.2, count); ph = rng.uniform(0, 6.28, 6)
    def radius(A, Z):
        q = np.maximum(0, np.abs(Z) - half - .3); a = r - .1 + 1.05 * q ** .93 + .25 * smooth(0, 3, q); b = r - .1 + 1.9 * smooth(0, 7, q) - .012 * q * 4; R = 1 / np.sqrt((np.sin(A) / a) ** 2 + (np.cos(A) / np.maximum(4, b)) ** 2)
        k = np.clip(np.searchsorted(edge, A) - 1, -1, count - 1); lo = edge[k]; hi = edge[(k + 1) % count]; t = ((A - lo) % math.tau) / ((hi - lo) % math.tau); fold = np.sin(np.clip(t, 0, 1) * math.pi) ** .7 * amp[k]
        return R + fold * (.10 + 3.0 * smooth(0, 16, q)) * smooth(0, 1.6, q + .4) - 1.4 * smooth(0, 16, q) + .5 * np.sin(A * 3 + Z / 9 + ph[0]) * smooth(2, 20, q)
    tube('scarf', silk, z, radius, n=n); behind(silk if code[0] == 'S' else linen('table', (.60, .55, .48)), r + 9, seed=8, folds=2.2); pose(lean); return ms

def sleeve(code, facing, g, s, mat, lean=16, w=78, folds=1.0, back=None, rib=0.0, src=None, strap=None, spin=0):
    """A bracelet or watch closed over a sleeve; the cloth is drawn in a little under it and gathers beside it."""
    watch = facing == 'watch'; T = Matrix.Rotation(rad(90), 3, 'Y') if watch else Matrix.Identity(3) if facing == 'flat' else UP @ FACING[facing]
    if spin: T = Matrix.Rotation(rad(spin), 3, 'Z') @ T       # its stones brought round to the camera
    ms = model(code, T, g, s, src); P = cloud(ms); cy = 0.0
    if watch or facing == 'flat':
        near = P[np.abs(P[:, 0]) < 7]; mid = float((P[:, 1].min() + P[:, 1].max()) / 2); cy = float((near[near[:, 1] < mid][:, 1].max() + near[near[:, 1] > mid][:, 1].min()) / 2)
    Q = P - (0, cy, 0); front = Q[(np.abs(Q[:, 0]) < 7) & (Q[:, 1] < 0)]; b = float(np.abs(front[:, 1]).min()); ring = Q[np.abs(Q[:, 1]) < 5]; a = float(np.abs(ring[:, 0]).min()); n = 2.25 if watch else 2.0
    f = float(((np.abs(Q[:, 0]) / a) ** n + (np.abs(Q[:, 1]) / b) ** n).min() ** (1 / n)); a, b = a * min(1, f) - .25, b * min(1, f) - .15; hold = np.abs(Q[((np.abs(Q[:, 0]) / a) ** n + (np.abs(Q[:, 1]) / b) ** n) ** (1 / n) < 1.12][:, 2]).max(); print(code, f'wrist {2 * a:.1f} x {2 * b:.1f} mm, held {hold:.1f}', flush=True)
    shift(ms, (0, -cy, 0)); shape = ellipse(a, b, n)
    if spin:                                                    # an oval seen askew: the arm follows the inside of the band all the way round
        ang, dist = np.arctan2(Q[:, 0], -Q[:, 1]), np.hypot(Q[:, 0], Q[:, 1]); at_ = np.linspace(-math.pi, math.pi, 73); low = np.array([dist[np.abs((ang - q + math.pi) % math.tau - math.pi) < .09].min() for q in at_]); low[-1] = low[0] = min(low[0], low[-1])
        low = np.minimum(low, np.minimum(np.roll(low, 1), np.roll(low, -1))); low = np.convolve(np.concatenate([low[-4:-1], low, low[1:4]]), np.ones(7) / 7, 'valid') - .4; shape = lambda A: np.interp(A, at_, low)
    z = np.arange(-95, 95, .35); rng = np.random.default_rng(ord(code[-1]) + 5 * len(code)); runs = [(rng.uniform(-92, 92), rng.uniform(.5, 1.5) * (1 if k < 20 else .35), rng.uniform(1.8, 4.6) if k < 20 else rng.uniform(.7, 1.3), rng.normal(0, .17), rng.uniform(0, 6)) for k in range(30)]
    def radius(A, Z):
        away = smooth(hold - .5, hold + 9, np.abs(Z)); R = shape(A) + 1.2 * smooth(hold - .5, hold + 5, np.abs(Z)) + 1.5 * smooth(10, 80, np.abs(Z)); h = 0 * Z
        for zc, d, wd, tilt, p in runs: e = Z - zc - tilt * A * 22 - 1.6 * np.sin(A * 2 + p); h = h + d * np.where(e > 0, np.exp(-(e / (wd * 1.5)) ** 2), np.exp(-(e / (wd * .55)) ** 2)) * np.sin(A * .9 + p) ** 2
        R = R + folds * h * away
        if rib: R = R + rib * np.abs(np.sin(A * round(math.pi * (a + b) / 2 / 3.4) )) ** .6 * (.35 + .65 * away)
        return R
    if strap:                                                   # opened on leather in the shop, so shown on leather
        for o in [o for o in ms if any(k in o.name.lower() for k in ('bracelet', 'clasp', 'end link')) or 'accent' in o.name.lower() and abs(world(o)[:, 0].mean()) > 21]: ms.remove(o); bpy.data.objects.remove(o)
        u, v = np.linspace(-1, 1, 61), np.linspace(rad(38), math.tau - rad(38), 700); V, U = np.meshgrid(v, u, indexing='ij'); far = 1 - np.abs(V - math.pi) / (math.pi - rad(38)); wide = 9.6 - 2.0 * smooth(0, .8, far); th = 3.0 - 1.1 * smooth(0, .5, far)
        rr = shape(V) + .35 + th * np.clip(1 - np.abs(U) ** 9, 0, 1) ** .5 * (1 - .20 * np.abs(U) ** 3) + .18 * waves(V * 25, U * 9, 5, 6, 16, 3); me = bpy.data.meshes.new('strap'); i = np.arange(U.size).reshape(U.shape)
        me.from_pydata(np.stack([rr * np.sin(V), -rr * np.cos(V), U * wide], -1).reshape(-1, 3).tolist(), [], np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4).tolist()); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.update()
        uv = me.uv_layers.new(name='mm'); li = np.empty(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', li); uv.data.foreach_set('uv', np.stack([(V * 27).reshape(-1)[li], (U * wide).reshape(-1)[li]], -1).astype('f4').ravel()); o = bpy.data.objects.new('strap', me); me.materials.append(leather('strap', strap, .8, .45)); bpy.context.scene.collection.objects.link(o)
        for e in (-.80, .80):
            for a0, a1 in ((rad(38), rad(170)), (rad(190), math.tau - rad(38))):
                k = np.linspace(a0, a1, 400); w_ = 9.6 - 2.0 * smooth(0, .8, 1 - np.abs(k - math.pi) / (math.pi - rad(38))); q = shape(k) + .35 + (3.0 - 1.1 * smooth(0, .5, 1 - np.abs(k - math.pi) / (math.pi - rad(38)))) * .90 + .1; stitches(list(zip(q * np.sin(k), q * np.cos(k), e * w_)), thread(tuple(min(1, c * 2.2 + .05) for c in strap)), 2.2, .9, .17)
    tube('sleeve', mat, z, radius, n=900 if rib else 420); behind(back or cloth('coat', BLACK, ('twill', .5), .92, .5, depth=.1), b + 30, folds=6); pose(lean); return ms

def bust(P, code, mat, rib, seed, depth=0.0):
    """The front of a fine roll-neck, shaped to the necklace that lies on it."""
    return None

def necklace(code, g, s, mat, rib=.5, w=88, drop=.13):
    """A necklace resting on a fine knit, the cloth rounded as the neck and chest are."""
    ms = model(code, None, g, s); P = cloud(ms); a, b = float(np.abs(P[:, 0]).max()) + 6, float(-P[:, 1].min()) + 2
    X, Z = grid(150, 210, .3, 0, float(P[:, 2].min()) + 60); low = float(P[:, 2].min()); body = b * np.sqrt(np.clip(1 - (X / (a * 1.18)) ** 2, .02, 1)) + 5 * smooth(low + 45, low - 45, -(-Z)) * 0 + waves(X, Z, 5, 50, 120, 4) * .9
    H = body + (rib * np.abs(np.sin(X * math.pi / 3.3)) ** .6 if rib else 0)
    # lay it on the cloth: each part comes to rest where its back meets the knit
    F = P[(P[:, 1] < 6)]; cell = 5.0; ix = np.round(F[:, 0] / cell).astype(int); iz = np.round(F[:, 2] / cell).astype(int); back = {}
    for x, z_, y in zip(ix, iz, F[:, 1]): back[(x, z_)] = max(back.get((x, z_), -1e9), y)
    K = np.array([(k[0] * cell, k[1] * cell, v) for k, v in back.items()]); h = lambda x, z_: H[np.clip(np.round((z_ - Z[0, 0]) / .3).astype(int), 0, H.shape[0] - 1), np.clip(np.round((x - X[0, 0]) / .3).astype(int), 0, H.shape[1] - 1)]
    need = -h(K[:, 0], K[:, 1]) - K[:, 2] - .15
    for o in ms:
        v = world(o); d2 = (v[:, None, 0] - K[None, :, 0]) ** 2 + (v[:, None, 1 + 1] - K[None, :, 1]) ** 2 if len(v) < 4000 else None
        if d2 is None: c = v.mean(0); wt = np.exp(-((c[0] - K[:, 0]) ** 2 + (c[2] - K[:, 1]) ** 2) / (2 * 6 ** 2)); mv = np.full(len(v), (wt * need).sum() / max(wt.sum(), 1e-9))
        else: wt = np.exp(-d2 / (2 * 6 ** 2)) + 1e-12; mv = (wt * need).sum(1) / wt.sum(1)
        v[:, 1] += mv; o.data.vertices.foreach_set('co', v.astype('f4').ravel()); o.data.update()
    # nothing sinks into the knit: a deep stone, and all that hangs with it, comes forward by as much as it would have sunk
    at_, sunk = [], []
    for o in ms: v = world(o); v = v[v[:, 1] < 12]; at_.append(world(o).mean(0)[[0, 2]]); sunk.append(max(0.0, float((v[:, 1] + h(v[:, 0], v[:, 2])).max()) + .12) if len(v) else 0.0)
    at_, sunk = np.array(at_), np.array(sunk)
    for o, p in zip(ms, at_):
        d = np.hypot(*(at_ - p).T); m = float((sunk * np.clip(1.6 - d / 9, 0, 1)).max())
        if m > 0 and world(o)[:, 1].mean() < 12: o.data.transform(Matrix.Translation((0, -m, 0))); o.data.update()
    sheet('knit', X, Z, H, mat); FRAME['low'] = low; return ms

def chain(path, link=2.5, wire=.42):
    """A cable chain along a line of points: every second link stands on its edge."""
    P = np.array(path); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); at = lambda d: Vector([float(np.interp(d, L, P[:, k])) for k in range(3)]); step = link - 2 * wire * 1.08; out = []; t = np.linspace(0, math.tau, 25)[:-1]; u = np.linspace(0, math.tau, 11)[:-1]
    ring = np.stack([np.cos(t) * (link / 2 - wire / 2), np.sin(t) * (link * .36 - wire / 2)], -1); tan = np.stack([-np.sin(t) * (link * .36), np.cos(t) * (link / 2)], -1); tan = tan / np.linalg.norm(tan, axis=1)[:, None]
    V = np.array([[(c[0] + math.cos(k) * n[0] * wire / 2, c[1] + math.cos(k) * n[1] * wire / 2, math.sin(k) * wire / 2) for k in u] for c, n in zip(ring, np.stack([tan[:, 1], -tan[:, 0]], -1))]); r, q = V.shape[:2]; i = np.arange(r * q).reshape(r, q)
    F = np.stack([i, np.roll(i, -1, 1), np.roll(np.roll(i, -1, 1), -1, 0), np.roll(i, -1, 0)], -1).reshape(-1, 4); me = bpy.data.meshes.new('link'); me.from_pydata(V.reshape(-1, 3).tolist(), [], F.tolist()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); k = ('metal', False, 1.0)
    if k not in MADE: MADE[k] = studio.metal(studio.METALS['gold'], .085, 40)
    me.materials.append(MADE[k]); d, j = step / 2, 0
    while d < L[-1]:
        x = (at(min(d + .6, L[-1])) - at(max(d - .6, 0))).normalized(); y = Vector((0, -1, 0)); y = (y - x * y.dot(x)).normalized(); zz = x.cross(y); M = Matrix((x, zz, y)).transposed().to_4x4()
        o = bpy.data.objects.new('link', me); o.matrix_world = Matrix.Translation(at(d)) @ M @ Matrix.Rotation(rad(12 if j % 2 else 78), 4, 'X'); bpy.context.scene.collection.objects.link(o); d += step; j += 1

def pendant(code, g, s, mat, rib=.45, link=2.5, spread=.42, place=None):
    """A pendant on its chain against a shirt or knit."""
    ms = model(code, None, g, s); P = cloud(ms); X, Z = grid(150, 170, .3, 0, 15); H = 62 * (np.sqrt(np.clip(1 - (X / 120) ** 2, 0, 1)) - 1) + waves(X, Z, 5, 45, 110, 5 + ord(code[-1])) * 1.3 + (rib * np.abs(np.sin(X * math.pi / 3.3)) ** .6 if rib else 0)
    if place == 'placket':                                      # a shirt front: the button band, its stitching, a button
        d = 15 - np.abs(X); t = np.clip(d / 1.2, 0, 1); H = H + 1.3 * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)); f = lambda x, z_: float(H[np.abs(Z[:, 0] - z_).argmin(), np.abs(X[0] - x).argmin()])
        for x in (-12.5, 12.5): stitches([(x, f(x, z_), z_) for z_ in np.arange(-68, 98, .5)], thread((.75, .74, .70)), 1.8, .6, .12, .05)
    f = lambda x, z_: float(H[np.abs(Z[:, 0] - z_).argmin(), np.abs(X[0] - x).argmin()])
    shift(ms, (0, -max(f(0, 0), f(0, float(P[:, 2].min()))) - float(P[:, 1].max()) - .1, 0)); sheet('front', X, Z, H, mat)
    if code != 'K3':
        FRAME['whole'] = True                                    # the chain runs out of the piece's own box: every metal is taken whole
        P = cloud(ms); top = float(P[:, 2].max()) - link * .55; y = float(P[P[:, 2] > top - 1][:, 1].mean())
        for sd in (-1, 1): chain([(sd * (.25 + spread * k + .0022 * k * k), min(y + .02 * k, -f(sd * spread * k, top + k) - .75) if k > 4 else y - (y + f(0, top) + .75) * k / 4 * 0, top + k) for k in np.arange(0, 88, 1.0)], link, link * .17)
    return ms

def pinned(code, g, s, silk, sink, folds=5.0, w=40, seed=5, spread=None):
    """A pair of earrings through soft silk: their posts go into the cloth as they would through an ear."""
    ms = model(code, None, g, s)
    for o in ms: o.hide_render = any(k in o.name.lower() for k in ('back', 'butterfly', 'scroll', 'disc ')) and 'accent' not in o.name.lower()
    X, Z = grid(130, 150, .3); a = np.radians(28); U = X * math.cos(a) + Z * math.sin(a); r = np.random.default_rng(seed); H = 0 * X
    for k in range(16): c, wd, d = r.uniform(-75, 75), r.uniform(2.5, 9) * w / 42, r.uniform(.4, 1.1) * w / 42; e = U - c - 5 * np.sin(Z / 33 + c) - r.normal(0, .12) * Z; H = H + d * folds * np.where(e > 0, np.exp(-(e / (wd * 1.6)) ** 2), np.exp(-(e / (wd * .6)) ** 2)) * (.35 + .65 * np.sin(Z / 40 + c) ** 2)
    P = cloud([o for o in ms if not o.hide_render]); H = H + waves(X, Z, 5, 40, 90, seed) * 1.5; f = lambda x, z_: float(H[np.abs(Z[:, 0] - z_).argmin(), np.abs(X[0] - x).argmin()])
    for sd in (-1, 1):                                          # each lies on the cloth under it
        mine = [o for o in ms if world(o)[:, 0].mean() * sd > 0]; Q = cloud([o for o in mine if not o.hide_render]); post = Q[Q[:, 1] > Q[:, 1].max() - 3][:, [0, 2]].mean(0)
        body = Q[np.hypot(Q[:, 0] - post[0], Q[:, 2] - post[1]) > 1.3]; sink = float(np.percentile(body[:, 1], 99.7)); print(code, 'back of the setting', round(sink, 2), flush=True); c = Q[Q[:, 1] < sink]; under = max(f(x, z_) for x, z_ in zip(c[::37, 0], c[::37, 2])); shift(mine, (0, -under - sink, 0))
    sheet('silk', X, Z, H, silk); return ms

def cord(code, g, s, silk, line, w=46, turn=0.0, hang=0.0):
    """Hoops and lever-backs hung on a silk cord, as they hang from an ear, with silk out of focus behind them."""
    ms = model(code, None, g, s)
    if turn:
        for sd in (-1, 1):
            mine = [o for o in ms if world(o)[:, 0].mean() * sd > 0]; Q = cloud(mine); c = Vector(((Q.min(0) + Q.max(0)) / 2).tolist())
            for o in mine: o.data.transform(Matrix.Translation(c) @ Matrix.Rotation(rad(turn), 4, 'Z') @ Matrix.Translation(-c)); o.data.update()
    P = cloud(ms); y, z0, r = line; t = np.linspace(-70, 70, 900); m, nt, b = studio.material('cord'); b.inputs['Base Color'].default_value = (*silk[1], 1); b.inputs['Roughness'].default_value = .5; b.inputs['Sheen Weight'].default_value = .6
    for k in range(3):
        cu = bpy.data.curves.new('strand', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * .56; cu.bevel_resolution = 5; sp = cu.splines.new('POLY'); sp.points.add(len(t) - 1); q = t * 2 * math.pi / (r * 7) + k * math.tau / 3
        sp.points.foreach_set('co', np.stack([t, y + r * .52 * np.cos(q), z0 + r * .52 * np.sin(q) + .0009 * t * t, np.ones_like(t)], -1).astype('f4').ravel()); o = bpy.data.objects.new('strand', cu); cu.materials.append(m); bpy.context.scene.collection.objects.link(o)
    behind(silk[0], float(P[:, 1].max()) + 16, seed=6, folds=6); return ms

# ---- loose stones -------------------------------------------------------------------------------------------------------
DIAMONDS = ('diamond',)
def tweezers(code):
    """One loose stone in a gem dealer's tweezers, over dark cloth, its table to the camera."""
    src = os.path.join(ROOT, 'public/ames-engine', code, 'web/jewelry.glb'); raw = open(src, 'rb').read(); doc = json.loads(raw[20:20 + struct.unpack('<I', raw[12:16])[0]]); mat = doc['materials'][0]; flat = f'/tmp/cy/{code}.glb'
    subprocess.run(['node', os.path.join(ROOT, 'scripts/unpack-glb.mjs'), src, flat], check=True, capture_output=True, cwd=ROOT); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=flat); bpy.context.view_layer.update()
    ms = [o for o in bpy.data.objects if o not in before and o.type == 'MESH' and len(o.data.vertices)]; P = cloud(ms); c = (P.min(0) + P.max(0)) / 2; size = np.ptp(P, 0); T = Matrix.Scale(min(9.0 / float(np.sort(size)[1]), 12.2 / float(size.max())), 4) @ Matrix.Translation(-Vector(c.tolist()))
    T = Matrix.Rotation(rad(90), 4, 'X') @ T                   # table (up in the model) to the camera
    for o in ms: o.data = o.data.copy(); o.data.transform(T @ o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4); o.data.update()
    P = cloud(ms); e = float(np.sort(np.ptp(P, 0))[0]); pbr = mat.get('pbrMetallicRoughness', {}); col = pbr.get('baseColorFactor', [1, 1, 1, 1])[:3]; ext = mat.get('extensions', {}); own = {'stone-amber': ([.80, .20, .008], 1.54), 'stone-padparadscha-sapphire': ([.96, .40, .27], 1.765), 'stone-rubellite-tourmaline': ([.74, .035, .19], 1.63)}.get(code); ior = own[1] if own else ext.get('KHR_materials_ior', {}).get('ior', 1.6); col = own[0] if own else col; clear = ext.get('KHR_materials_transmission', {}).get('transmissionFactor', 0) > .5 or code in ('stone-padparadscha-sapphire', 'stone-rubellite-tourmaline', 'stone-amber')
    if code in studio.MINERALS: m = studio.mineral(code)
    elif code == 'stone-black-diamond': m, nt, b = studio.material('black diamond'); b.inputs['Base Color'].default_value = (.004, .004, .005, 1); b.inputs['Roughness'].default_value = .015; b.inputs['IOR'].default_value = 2.417
    elif code in studio.STONES: m = studio.stone(code, e)
    elif code == 'stone-ametrine':
        m = studio.stone(None, e, (ior, .013, [.28, .10, .62])); nt = m.node_tree; v = next(x for x in nt.nodes if x.type == 'VOLUME_ABSORPTION'); k0, k = [-math.log(q) for q in (.28, .10, .62)], [-math.log(q) for q in (.97, .70, .16)]; top = max(k0 + k); v.inputs['Density'].default_value = top / (e * 1.9)
        tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); rp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[int(np.argmax(np.ptp(P, 0)))], rp.inputs[0])
        rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = .42, .58; rp.color_ramp.elements[0].color = (*[1 - q / top for q in k0], 1); rp.color_ramp.elements[1].color = (*[1 - q / top for q in k], 1); nt.links.new(rp.outputs[0], v.inputs['Color'])
    elif clear: m = studio.stone(None, e, (ior, .044 if 'diamond' in code else .057 if 'demantoid' in code else .028 if 'garnet' in code else .015, None if min(col) > .85 else [min(.97, max(.012, q ** .8)) for q in col]))
    else: m = None
    if code == 'stone-amber': next(x for x in m.node_tree.nodes if x.type == 'VOLUME_ABSORPTION').inputs['Density'].default_value *= 2.6      # a smooth pebble passes the light straight through: its honey needs a deeper body than a cut stone
    for o in ms:
        for sl in o.material_slots:
            m0 = sl.material; sl.link = 'OBJECT'; sl.material = m or m0; b = m0.node_tree.nodes.get('Principled BSDF') if not m and m0 and m0.node_tree else None
            if b: b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .03
        if not m: pass
    # the tweezers: two sprung blades of satin steel, rounded at every edge, closing on the girdle from the left and right
    steel = studio.metal((.50, .51, .52), .20, 30); half = float(np.ptp(P[:, 0]) / 2); belt = P[np.abs(P[:, 0]) > half - .25]; y = float(belt[:, 1].mean()); z0 = float(belt[:, 2].mean())
    for sd in (-1, 1):
        n, k = 240, 40; t = np.linspace(0, 1, n); a = np.linspace(0, math.tau, k, endpoint=False); ca, sa = np.cos(a), np.sin(a); sq = lambda v: np.sign(v) * np.abs(v) ** .45      # a flat blade with soft edges
        reach = 90 * t; bow = half + 15 * t ** 1.25; wide = .55 + 3.0 * smooth(0, .5, t); thick = .34 + 1.0 * smooth(0, .22, t); end = np.sqrt(np.clip(reach / .6, 0.02, 1)); V = []
        for i in range(n): V += np.stack([sd * (bow[i] + thick[i] * (1 + sq(ca) * end[i])), y + wide[i] * sq(sa) * end[i], np.full(k, z0 - .9 + reach[i])], -1).tolist()
        ix = np.arange(n * k).reshape(n, k); F4 = np.stack([ix[:-1], np.roll(ix, -1, 1)[:-1], np.roll(ix, -1, 1)[1:], ix[1:]], -1).reshape(-1, 4).tolist() + [ix[0].tolist()]
        me = bpy.data.meshes.new('blade'); me.from_pydata(V, [], F4); me.polygons.foreach_set('use_smooth', np.ones(len(F4), bool)); me.update(); o = bpy.data.objects.new('blade', me); me.materials.append(steel); bpy.context.scene.collection.objects.link(o)
    dark = code in ('stone-onyx', 'stone-black-diamond', 'stone-black-opal') or (col[1] > max(col[0], col[2]) and max(col) < .5); behind(satin('silk', (.60, .54, .47) if dark else GREEN), 19, seed=4, folds=5); pose(-24); return ms

FRAME = {}
LIFT = .26            # light in the dark corners of the stones' own room: an oval or a pear sends the eye there, and read as smoky
# ---- what each is photographed with -------------------------------------------------------------------------------------
D, SA, EM, RU, PS, AQ, TZ, MO = ('stone-' + x for x in ('diamond', 'sapphire', 'emerald', 'ruby', 'pink-sapphire', 'aquamarine', 'tanzanite', 'morganite'))
wool = lambda c=BLACK: cloth('coat', c, ('twill', .5), .92, .5, depth=.1)
F = lambda glove, coat=BLACK, g=D, s=D, w=42, **k: dict(w=w, make=lambda c: finger(c, g, s, glove, wool(coat), **k))
SC = lambda silk, g=D, s=D, w=36, **k: dict(w=w, make=lambda c: scarf(c, g, s, silk(), **k))
SL = lambda facing, mat, g=D, s=D, w=74, back=BLACK, **k: dict(w=w, make=lambda c: sleeve(c, facing, g, s, mat(), back=wool(back), **k))
NK = lambda mat, g=D, s=D, w=90, **k: dict(w=w, foot=.15, make=lambda c: necklace(c, g, s, mat(), **k))
PD = lambda mat, g=D, s=D, w=52, **k: dict(w=w, foot=.24, make=lambda c: pendant(c, g, s, mat(), **k))
PN = lambda silk, sink, g=D, s=D, w=42, **k: dict(w=w, make=lambda c: pinned(c, g, s, silk(), sink, w=w, **k))
CO = lambda silk, tone, line, g=D, s=D, w=46, **k: dict(w=w, make=lambda c: cord(c, g, s, (silk(), tone), line, **k))
SETS = {}

def aim(sc, s, lo, hi):
    cd = bpy.data.cameras.new('macro'); cam = bpy.data.objects.new('macro', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.lens = 100; cd.sensor_width = 36; mid = Vector(((lo + hi) / 2).tolist()); wide = s['w']
    if 'foot' in s: mid.z = float(lo[2]) + wide * 1.25 * (.5 - s['foot'])
    mid.z += s.get('lift', 0); mid.x = s.get('x', mid.x); dist = wide * 100 / 36; view = Vector((math.sin(rad(s.get('turn', 9))), -1, math.tan(rad(s.get('high', 7))))).normalized(); front = float(lo[1]); mid.y = front + min(6, (hi[1] - lo[1]) * .3)
    cam.location = mid + view * dist; cam.rotation_euler = (-view).to_track_quat('-Z', 'Y').to_euler(); cd.clip_start = 10; cd.clip_end = 5000; cd.dof.use_dof = True; cd.dof.focus_distance = dist - (mid.y - front) * .75; cd.dof.aperture_fstop = s.get('f', .034); cd.sensor_fit = 'HORIZONTAL'; return cam

def tent_for(pale): t = studio.studio_light(); t = np.where(t < 1, t ** (2.6 if pale else 1.9), t); return np.repeat(t.mean(-1, keepdims=True), 3, -1) if pale else t

def shoot(code):
    gemstone = code.startswith('stone-'); metals = ['-'] if gemstone else ONLY; name = lambda m: os.path.abspath(f'{OUT}/{code}{"" if gemstone else "-" + m}.png')
    if all(os.path.exists(name(m)) for m in metals): return
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); MADE.clear(); FRAME.clear(); sc = bpy.context.scene; wa.STITCH = thread((.05, .055, .07)); s = dict(w=21, foot=.34, make=tweezers) if gemstone else SETS[code]
    ms = s['make'](code); bpy.context.view_layer.update()
    for o in sc.objects:                                        # a card behind the stones: light that goes through a stone finds the studio, not dark cloth
        if o.type == 'MESH' and o not in ms and o.name.split('.')[0] in ('sleeve', 'finger', 'scarf', 'knit', 'front', 'silk', 'behind', 'strap'): o.visible_transmission = False
    P = cloud([o for o in ms if not o.hide_render]); lo, hi = P.min(0), P.max(0)
    w = bpy.data.worlds.new('set'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes.new; L = nt.links.new; tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2); L(tc.outputs['Generated'], mp.inputs['Vector']); path = N('ShaderNodeLightPath'); env = []
    rooms = {p: studio.image('room pale' if p else 'room warm', tent_for(p)) for p in (False, True)}
    for im, k in ((rooms[gemstone], 1.0), (studio.image('stone', np.maximum(studio.stone_light(), 0) + LIFT * np.exp(-studio.stone_light() / .5)), 1.7)):
        e = N('ShaderNodeTexEnvironment'); e.image = im; L(mp.outputs['Vector'], e.inputs['Vector']); b = N('ShaderNodeBackground'); b.inputs['Strength'].default_value = k; L(e.outputs['Color'], b.inputs['Color']); env.append((e, b))
    a = N('ShaderNodeMixShader'); L(path.outputs['Is Transmission Ray'], a.inputs[0]); L(env[0][1].outputs[0], a.inputs[1]); L(env[1][1].outputs[0], a.inputs[2]); soft = N('ShaderNodeBackground'); soft.inputs['Strength'].default_value = .16; soft.inputs['Color'].default_value = (.9, .95, 1, 1)
    last = N('ShaderNodeMixShader'); L(path.outputs['Is Diffuse Ray'], last.inputs[0]); L(a.outputs[0], last.inputs[1]); L(soft.outputs[0], last.inputs[2]); L(last.outputs[0], nt.nodes['World Output'].inputs['Surface']); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 1024
    mid = Vector(((lo + hi) / 2).tolist()); ld = bpy.data.lights.new('window', 'AREA'); ld.shape = 'RECTANGLE'; ld.size = 170; ld.size_y = 230; ld.energy = 2.3e6 * s.get('key', 1); ld.color = (1, .965, .92); lamp = bpy.data.objects.new('window', ld); sc.collection.objects.link(lamp); lamp.location = mid + Vector((-330, -235, 330)); lamp.rotation_euler = (mid - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    cam = aim(sc, s, lo, hi); sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .025; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 20; cy.transmission_bounces = 16; cy.glossy_bounces = 6; cy.diffuse_bounces = 3; cy.transparent_max_bounces = 10; cy.blur_glossy = .5; cy.sample_clamp_indirect = 12
    r = sc.render; r.resolution_x = RES; r.resolution_y = RES * 5 // 4; r.use_persistent_data = True; r.image_settings.file_format = 'PNG'; sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = s.get('ev', 0)
    # the piece's place in the picture: in the second and third metal only that part is taken again, and laid into the first
    from bpy_extras.object_utils import world_to_camera_view as see
    bpy.context.view_layer.update(); q = np.array([see(sc, cam, Vector(p.tolist()))[:2] for p in P[::max(1, len(P) // 6000)]]); m = .05; box = [float(v) for v in (max(0, q[:, 0].min() - m), min(1, q[:, 0].max() + m), max(0, q[:, 1].min() - m), min(1, q[:, 1].max() + m))]; first = None; setup = time.time() - t0
    for metal in metals:
        if os.path.exists(name(metal)): first = first or name(metal); continue
        t1 = time.time()
        if not gemstone:
            for k, mt in MADE.items():
                if k[0] == 'metal': mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*studio.METALS[metal], 1)
            env[0][0].image = rooms[metal == 'white-gold']
        part = bool(first is not None and not FRAME.get('whole') and (box[1] - box[0]) * (box[3] - box[2]) < .8); r.use_border = part; r.use_crop_to_border = False
        if part: r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = box
        r.filepath = name(metal); bpy.ops.render.render(write_still=True)
        if part: lay(first, name(metal), box)
        else: first = first or name(metal)
        print(code, metal, f'{time.time() - t1:.0f}s', f'(set {setup:.0f}s)', flush=True)

LAY = """import sys
from PIL import Image, ImageDraw, ImageFilter
base, top = sys.argv[1:3]; x = [float(v) for v in sys.argv[3:]]; A, B = Image.open(base).convert('RGB'), Image.open(top).convert('RGB'); W, H = A.size; m = Image.new('L', A.size, 0); e = 10; x0, x1, y0, y1 = x[0] * W, x[1] * W, (1 - x[3]) * H, (1 - x[2]) * H
ImageDraw.Draw(m).rectangle([x0 + e if x0 > 1 else -9, y0 + e if y0 > 1 else -9, x1 - e if x1 < W - 1 else W + 9, y1 - e if y1 < H - 1 else H + 9], fill=255); A.paste(B, (0, 0), m.filter(ImageFilter.GaussianBlur(4))); A.save(top)"""
def lay(base, top, box): subprocess.run(['python3', '-c', LAY, base, top, *map(str, box)], check=True, env={k: v for k, v in os.environ.items() if not k.startswith('PYTHON')})

from worn_sets import build
build(SETS, globals())
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for it in ITEMS:
        try: shoot(it)
        except Exception: import traceback; traceback.print_exc(); print('FAILED', it, flush=True)
