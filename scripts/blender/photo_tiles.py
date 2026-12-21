"""The Boutique's photographs, path traced (the owner, 19 Dec 2026: "make everything inside hyper realistic so when seen by
human eye it looks like something that can be bought from a store").

Each piece is lit as a jewellery photographer lights it: a pale table, a large softbox over it, a tall strip at each side,
and narrow dark gaps between them for the line that makes metal read as polished. Light is traced through every stone at
its own index and dispersion, and between metal and stone, which a live web view cannot do. Transparent background.

  python3 scripts/blender/photo_tiles.py OUT_DIR CODE=/atelier/designs/...glb?metal=..&gem=..@front ...
      [--res 900] [--spp 160]          (meshopt models are unpacked with scripts/unpack-glb.mjs first)
"""
import base64, math, os, struct, subprocess, sys, time
from urllib.parse import urlsplit, parse_qs
import numpy as np
import bpy
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
args = sys.argv[1:]
def opt(name, default):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return type(default)(v)
    return default
RES, SPP = opt('--res', 900), opt('--spp', 160)
OUT, ITEMS = args[0], args[1:]
os.makedirs(OUT, exist_ok=True)

# Reflectance of the polished alloys (linear). White gold is sold rhodium plated: a bright, clean white, not grey steel or cream.
METALS = {'gold': (1.0, .70, .30), 'yellow-gold': (1.0, .70, .30), 'rose-gold': (.965, .66, .52), 'white-gold': (.895, .90, .905),
          'platinum': (.80, .795, .785), 'palladium': (.78, .775, .77), 'silver': (.93, .915, .885)}
# index, dispersion (B-G), body colour (linear, after one stone-width of travel)
STONES = {'stone-diamond': (2.417, .044, None), 'stone-emerald': (1.577, .014, (.012, .30, .105)), 'stone-sapphire': (1.765, .018, (.030, .075, .62)),
          'stone-ruby': (1.765, .018, (.66, .012, .045)), 'stone-pink-sapphire': (1.765, .018, (.90, .20, .44)), 'stone-aquamarine': (1.577, .014, (.48, .81, .97)),
          'stone-ice-blue-diamond': (2.417, .044, (.60, .80, .97)), 'house-pink-sapphire': (1.765, .018, (.90, .20, .44)), 'house-yellow-sapphire': (1.765, .018, (.93, .62, .07)),
          'stone-morganite': (1.585, .014, (.97, .78, .72)), 'stone-tanzanite': (1.695, .021, (.27, .19, .78))}

def studio_light(w=1024, h=512, white=False):
    """The photographer's set as a light map. Column = angle round the piece (the middle is behind the camera), row = height."""
    az = (np.arange(w) + .5) / w * 360 - 180; el = 90 - (np.arange(h) + .5) / h * 180; A, E = np.meshgrid(az, el)
    def box(a0, e0, wa, we, soft):
        d = np.maximum(np.abs((A - a0 + 180) % 360 - 180) / wa, np.abs(E - e0) / we); return np.clip((1 - d) / soft, 0, 1) ** 1.5
    s = lambda lo, hi, x: np.clip((x - lo) / (hi - lo), 0, 1) ** 2 * (3 - 2 * np.clip((x - lo) / (hi - lo), 0, 1))
    wall = .20 + .34 * s(-5, 70, E)                                             # a pale room, lighter overhead
    table = .13 + .70 * s(-62, -6, E) * (.62 + .38 * np.cos(np.radians(A + 35)))   # ivory table: bright near the piece's horizon, falling to shade under it
    L = np.where(E < 0, table, wall)
    L = L * (1 - .80 * box(-28, 12, 9, 34, .5)) * (1 - .82 * box(74, 8, 10, 40, .5)) * (1 - .8 * box(-112, 8, 13, 38, .5)) * (1 - .75 * box(160, 12, 16, 34, .5))   # the gaps between the lights
    L += 4.6 * box(-62, 34, 21, 30, .55) + 2.6 * box(40, 30, 16, 34, .7) + 1.7 * box(112, 24, 15, 32, .6) + 2.0 * box(-158, 34, 20, 24, .6)
    L += 5.0 * s(56, 80, E) * (.75 + .25 * np.cos(np.radians(A + 60)))            # the big overhead softbox
    if white: L = np.where(E < 0, L * 1.22 + .05, L * 1.12); return np.repeat(L[..., None], 3, -1).astype('f4')       # a white table
    tint = np.stack([np.where(E < 0, 1.03, 1.0), np.ones_like(A), np.where(E < 0, .95, 1.0)], -1)
    return (L[..., None] * tint).astype('f4')

def stone_light(w=1024, h=512):
    """What the stones gather: the same set with small hard lamps and black between, so facets go bright or dark (that is sparkle)."""
    L = studio_light(w, h); az = (np.arange(w) + .5) / w * 360 - 180; el = 90 - (np.arange(h) + .5) / h * 180; A, E = np.meshgrid(az, el)
    L = np.where(L < 1.0, L * .62, L * 1.0); rng = np.random.default_rng(22)
    for _ in range(26):
        a0, e0, r = rng.uniform(-180, 180), math.degrees(math.asin(rng.uniform(-.1, .98))), rng.uniform(2.0, 3.6)
        d = np.hypot(((A - a0 + 180) % 360 - 180) * np.cos(np.radians(E)), E - e0); L[d < r] = 34
    head = np.hypot(((A + 180) % 360 - 180), E - 18); L[head < 13] = .03                                # the camera itself
    return np.repeat(L.mean(-1, keepdims=True), 3, -1).astype('f4')              # daylight white: a warm table would yellow a diamond

def image(name, rgb):
    h, w, _ = rgb.shape; im = bpy.data.images.new(name, w, h, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'
    px = np.ones((h, w, 4), 'f4'); px[..., :3] = rgb[::-1]; im.pixels.foreach_set(px.ravel()); im.update(); return im

def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; return m, m.node_tree, m.node_tree.nodes['Principled BSDF']

def metal(colour, rough, size, brushed=False):
    m, nt, b = material('photo metal'); b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Metallic'].default_value = 1
    N = nt.nodes.new; co = N('ShaderNodeTexCoord')
    n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 14 / size; n.inputs['Detail'].default_value = 4; nt.links.new(co.outputs['Object'], n.inputs['Vector'])
    r = N('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7; r.inputs['To Min'].default_value = rough * .7; r.inputs['To Max'].default_value = rough * 1.45
    nt.links.new(n.outputs['Fac'], r.inputs['Value']); nt.links.new(r.outputs['Result'], b.inputs['Roughness'])
    # the hand of the polisher: a surface that is very slightly uneven, so a reflection's edge is never ruler-straight
    u = N('ShaderNodeTexNoise'); u.inputs['Scale'].default_value = 7 / size; u.inputs['Detail'].default_value = 1; nt.links.new(co.outputs['Object'], u.inputs['Vector'])
    bump = N('ShaderNodeBump'); bump.inputs['Strength'].default_value = .05; bump.inputs['Distance'].default_value = size * .00005
    nt.links.new(u.outputs['Fac'], bump.inputs['Height']); last = bump
    if brushed:
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (420 / size, 9 / size, 420 / size); g = N('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 1
        nt.links.new(co.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], g.inputs['Vector'])
        b2 = N('ShaderNodeBump'); b2.inputs['Strength'].default_value = .12; b2.inputs['Distance'].default_value = size * .0006
        nt.links.new(g.outputs['Fac'], b2.inputs['Height']); nt.links.new(bump.outputs['Normal'], b2.inputs['Normal']); last = b2
    nt.links.new(last.outputs['Normal'], b.inputs['Normal'])
    # a seat cut into metal overlaps its stone in the model: light already inside a stone passes that sliver, as in a true seat
    lp = N('ShaderNodeLightPath'); odd = N('ShaderNodeMath'); odd.operation = 'MODULO'; odd.inputs[1].default_value = 2; nt.links.new(lp.outputs['Transmission Depth'], odd.inputs[0])
    mix = N('ShaderNodeMixShader'); clear = N('ShaderNodeBsdfTransparent'); nt.links.new(odd.outputs[0], mix.inputs[0]); nt.links.new(b.outputs[0], mix.inputs[1]); nt.links.new(clear.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface']); return m

def stone(gem, width, own=None):
    ior, disp, body = own or STONES[gem]; m, nt, b = material('photo ' + str(gem))
    b.inputs['Roughness'].default_value = 0; b.inputs['IOR'].default_value = ior; b.inputs['Transmission Weight'].default_value = 1
    b.inputs['Transmission Dispersion Scale'].default_value = .38; b.inputs['Transmission Dispersion Abbe Number'].default_value = (ior - 1) / (disp / 1.6)
    if body:
        v = nt.nodes.new('ShaderNodeVolumeAbsorption'); k = [-math.log(c) for c in body]; top = max(k)
        v.inputs['Color'].default_value = (*[1 - c / top for c in k], 1); v.inputs['Density'].default_value = top / (width * 1.9)
        nt.links.new(v.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    return m

def mineral(code):
    """The patterned and translucent stones, with the structure each really has: malachite's grown bands, tiger's eye's silk,
    labradorite's and opal's flashes, larimar's white web."""
    m, nt, b = material('mineral ' + code); N = nt.nodes.new; L = nt.links.new; tc = N('ShaderNodeTexCoord')
    def mapped(scale, turn=(0, 0, 0)):
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; mp.inputs['Rotation'].default_value = turn; L(tc.outputs['Generated'], mp.inputs['Vector']); return mp.outputs[0]
    def noise(v, scale, detail=6, distort=0.0, rough=.55):
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Distortion'].default_value = distort; n.inputs['Roughness'].default_value = rough; L(v, n.inputs['Vector']); return n
    def ramp(fac, stops):
        r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for el, (pos, c) in zip(e, stops): el.position = pos; el.color = (*c, 1)
        L(fac, r.inputs[0]); return r.outputs[0]
    def math_(op, a, c):
        n = N('ShaderNodeMath'); n.operation = op
        for i, x in enumerate((a, c)): (L(x, n.inputs[i]) if hasattr(x, 'node') else setattr(n.inputs[i], 'default_value', x))
        return n.outputs[0]
    b.inputs['Roughness'].default_value = .22; b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .025; b.inputs['Coat IOR'].default_value = 1.6
    name = code[6:]; colour = None
    if name in ('malachite', 'rhodochrosite'):                       # bands grown round centres
        warp = noise(mapped((1, 1, 1)), 2.1, 3); v = N('ShaderNodeTexVoronoi'); v.feature = 'SMOOTH_F1'; v.inputs['Scale'].default_value = 2.1; v.inputs['Smoothness'].default_value = .6
        mix = N('ShaderNodeVectorMath'); mix.operation = 'MULTIPLY_ADD'; L(warp.outputs['Color'], mix.inputs[0]); mix.inputs[1].default_value = (.35, .35, .35); L(tc.outputs['Generated'], mix.inputs[2]); L(mix.outputs[0], v.inputs['Vector'])
        band = noise(mapped((1, 1, 1)), 30, 4); w = math_('ADD', math_('MULTIPLY', v.outputs['Distance'], 17), math_('MULTIPLY', band.outputs['Fac'], .55)); f = math_('FRACT', w, 0)
        colour = ramp(f, [(0, (.004, .075, .035)), (.22, (.01, .19, .085)), (.5, (.045, .40, .19)), (.64, (.012, .15, .07)), (.8, (.03, .31, .145)), (1, (.004, .075, .035))] if name == 'malachite'
                      else [(0, (.62, .12, .14)), (.3, (.78, .24, .25)), (.48, (.93, .72, .68)), (.6, (.74, .20, .21)), (1, (.62, .12, .14))])
    elif name == 'tigers-eye':
        n = noise(mapped((1.2, 30, 1), (.2, 0, .35)), 2.4, 9, .4); broad = noise(mapped((1, 3.2, 1), (.2, 0, .35)), 1.9, 2, .5)
        f = math_('ADD', math_('MULTIPLY', n.outputs['Fac'], .55), math_('MULTIPLY', broad.outputs['Fac'], .5)); colour = ramp(f, [(.36, (.035, .010, .002)), (.46, (.20, .07, .010)), (.55, (.58, .27, .045)), (.66, (.88, .55, .14))])
        b.inputs['Anisotropic'].default_value = .8; b.inputs['Metallic'].default_value = .35; b.inputs['Roughness'].default_value = .32
    elif name == 'larimar':
        v = N('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = 4.2; warp = noise(mapped((1, 1, 1)), 3, 4); mix = N('ShaderNodeVectorMath'); mix.operation = 'MULTIPLY_ADD'
        L(warp.outputs['Color'], mix.inputs[0]); mix.inputs[1].default_value = (.4, .4, .4); L(tc.outputs['Generated'], mix.inputs[2]); L(mix.outputs[0], v.inputs['Vector']); cloud = noise(mapped((1, 1, 1)), 5, 8)
        colour = ramp(math_('ADD', v.outputs['Distance'], math_('MULTIPLY', cloud.outputs['Fac'], .22)), [(.08, (.86, .94, .95)), (.17, (.50, .80, .86)), (.3, (.17, .56, .69)), (.5, (.07, .40, .56))])
    elif name in ('labradorite', 'black-opal', 'opal'):               # flashes that live under the surface
        body = {'labradorite': (.035, .045, .05), 'black-opal': (.008, .010, .022), 'opal': (.40, .46, .50)}[name]
        if name == 'labradorite':
            n = noise(mapped((1, 1, 2.2), (0, .5, .3)), 1.7, 5, 1.2); fire = ramp(n.outputs['Fac'], [(.40, body), (.47, (.02, .16, .34)), (.54, (.03, .36, .72)), (.60, (.10, .52, .42)), (.66, (.60, .46, .08)), (.74, body)])
        else:
            v = N('ShaderNodeTexVoronoi'); v.feature = 'SMOOTH_F1'; v.inputs['Scale'].default_value = 7.5; v.inputs['Smoothness'].default_value = .22; warp = noise(mapped((1, 1, 1)), 4, 3); mix = N('ShaderNodeVectorMath'); mix.operation = 'MULTIPLY_ADD'
            L(warp.outputs['Color'], mix.inputs[0]); mix.inputs[1].default_value = (.25, .25, .25); L(tc.outputs['Generated'], mix.inputs[2]); L(mix.outputs[0], v.inputs['Vector'])
            sep = N('ShaderNodeSeparateColor'); L(v.outputs['Color'], sep.inputs[0]); hue = N('ShaderNodeCombineColor'); hue.mode = 'HSV'; L(math_('MULTIPLY', sep.outputs[0], .82), hue.inputs[0]); hue.inputs[1].default_value = .86 if name == 'black-opal' else .7; hue.inputs[2].default_value = .85
            shine = noise(mapped((1, 1, 1)), 2.6, 4); amt = ramp(shine.outputs['Fac'], [(.42, (0, 0, 0)), (.60, (1, 1, 1))]); mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; k = math_('MULTIPLY', amt, .95 if name == 'black-opal' else .8)
            L(k, mx.inputs[0]); mx.inputs[6].default_value = (*body, 1); L(hue.outputs[0], mx.inputs[7]); fire = mx.outputs[2]
        colour = fire; L(fire, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .06 if name == 'opal' else .3
    elif name in ('carnelian', 'chrysoprase', 'onyx', 'pearl'):
        n = noise(mapped((1, 1, 1.6)), 2.2, 5); tones = {'carnelian': ((.50, .055, .012), (.80, .17, .035)), 'chrysoprase': ((.10, .44, .20), (.26, .66, .36)), 'onyx': ((.004, .004, .005), (.008, .008, .010)), 'pearl': ((.82, .74, .67), (.90, .84, .80))}[name]
        colour = ramp(n.outputs['Fac'], [(.35, tones[0]), (.65, tones[1])])
        if name in ('carnelian', 'chrysoprase'): b.inputs['Transmission Weight'].default_value = .35; b.inputs['IOR'].default_value = 1.54; b.inputs['Roughness'].default_value = .4
        if name == 'pearl':
            b.inputs['Coat Roughness'].default_value = .12; b.inputs['Coat Weight'].default_value = .7; b.inputs['Roughness'].default_value = .3; b.inputs['Thin Film Thickness'].default_value = 420; b.inputs['Thin Film IOR'].default_value = 1.6; b.inputs['Metallic'].default_value = .25
    L(colour, b.inputs['Base Color']); return m

MINERALS = {'stone-' + x for x in ('malachite', 'rhodochrosite', 'tigers-eye', 'larimar', 'labradorite', 'black-opal', 'opal', 'carnelian', 'chrysoprase', 'onyx', 'pearl')}

def shoot(code, url, preset):
    t0 = time.time(); u = urlsplit(url); q = {k: v[0] for k, v in parse_qs(u.query).items()}
    src = os.path.join(ROOT, 'public', u.path.lstrip('/')); flat = f'/tmp/cy/{code}.glb'
    subprocess.run(['node', os.path.join(ROOT, 'scripts/unpack-glb.mjs'), src, flat, *([q['cut']] if 'cut' in q else [])], check=True, capture_output=True, cwd=ROOT)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=flat)
    sc = bpy.context.scene; ms = [o for o in sc.objects if o.type == 'MESH']; bpy.context.view_layer.update()
    P = []
    for o in ms:
        n = len(o.data.vertices); a = np.empty(n * 3, 'f4'); o.data.vertices.foreach_get('co', a); M = np.array(o.matrix_world); P.append(a.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
    allp = np.concatenate(P); lo, hi = allp.min(0), allp.max(0); centre = Vector(((lo + hi) / 2).tolist()); size = float(np.linalg.norm(hi - lo))
    colour = METALS[q.get('metal', 'white-gold')]; gem = q.get('gem', 'stone-diamond'); watch = code[0] == 'W'
    made = {}
    for o, pts in zip(ms, P):
        for s in o.material_slots:
            m0 = s.material; s.link = 'OBJECT'; s.material = m0                # stones share one mesh: each keeps its own colour
            n = (m0.name if m0 else '').lower(); sc_ = max(o.matrix_world.to_scale()); loc = size / sc_
            if 'body' in q:                                                                # a loose stone in its own colour
                e = float(np.sort(pts.max(0) - pts.min(0))[0]); optics = (float(q['ior']), float(q['disp']))
                if code in MINERALS: s.material = mineral(code)
                elif code == 'stone-black-diamond':
                    m, nt, b = material('black diamond'); b.inputs['Base Color'].default_value = (.004, .004, .005, 1); b.inputs['Roughness'].default_value = .015; b.inputs['IOR'].default_value = 2.417; s.material = m
                elif code == 'stone-ametrine':                                              # violet into gold across the stone
                    s.material = stone(None, e, (*optics, [.28, .10, .62])); nt = s.material.node_tree; v = next(x for x in nt.nodes if x.type == 'VOLUME_ABSORPTION'); gold = [.97, .70, .16]
                    k = [-math.log(c) for c in gold]; k0 = [-math.log(c) for c in [.28, .10, .62]]; top = max(k0 + k); v.inputs['Density'].default_value = top / (e * 1.9)
                    tcn = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); rp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tcn.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[int(np.argmax(np.ptp(pts, 0)))], rp.inputs[0])
                    rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = .42, .58; rp.color_ramp.elements[0].color = (*[1 - c / top for c in k0], 1); rp.color_ramp.elements[1].color = (*[1 - c / top for c in k], 1); nt.links.new(rp.outputs[0], v.inputs['Color'])
                elif q.get('own') == '1' and m0 and m0.node_tree:                           # a cabochon or pearl: its own body under a real polish
                    b = m0.node_tree.nodes.get('Principled BSDF')
                    if b: b.inputs['Coat Weight'].default_value = .45 if 'pearl' in code else 1; b.inputs['Coat Roughness'].default_value = .16 if 'pearl' in code else .03; b.inputs['Coat IOR'].default_value = 1.55
                    if b and code == 'stone-moonstone': b.inputs['Base Color'].default_value = (.62, .74, .93, 1); b.inputs['Transmission Weight'].default_value = .55; b.inputs['Roughness'].default_value = .3
                elif q.get('own') != '1' and q.get('clear') == '1':
                    lin = [((int(q['body'][i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)]
                    s.material = stone(None, e, (*optics, None if min(lin) > .85 else [min(.97, max(.012, c ** .8)) for c in lin]))
            elif 'diamond' in n or 'accent' in n:
                # the viewer's own rule (scripts/prepare-gem-accent.mjs, prepare-gem-side.mjs): ?gem= the accent stones, ?side= the rest
                mine = 'gem' in q and (q.get('gems') != 'accent' or o.get('ames_band_gem') or 'accent' in o.name.lower())
                built = o.get('ames_gemstone_id') if o.get('ames_gemstone_id') in STONES else 'stone-diamond'          # the stone it was built with
                chosen = gem if mine and not (o.get('ames_pave') and q.get('gems') == 'accent') else built if o.get('ames_pave') else q.get('side', built)
                e = float(np.sort(pts.max(0) - pts.min(0))[0])
                if o.get('ames_pave_layout'): e = struct.unpack('<8f', base64.b64decode(o['ames_pave_layout'])[:32])[7] * max(o.matrix_world.to_scale()) * 1.1   # one small stone of the many
                s.material = stone(chosen, e)
            elif 'satin' in n and 'engraving' not in n or 'brushed' in n: s.material = made.setdefault(('b', loc), None) or made.update({('b', loc): metal(colour, .24, loc, True)}) or made[('b', loc)]
            elif any(w in n for w in ('gold', 'platinum', 'silver', 'white metal', 'polished')): s.material = made.setdefault(('p', loc), None) or made.update({('p', loc): metal(colour, .085, loc)}) or made[('p', loc)]
            elif 'glass' in n:
                m, nt, b = material('crystal'); N = nt.nodes.new; gl = N('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .02; tr = N('ShaderNodeBsdfTransparent')
                fr = N('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.25; mx = N('ShaderNodeMixShader')      # an anti-reflective sapphire crystal
                nt.links.new(fr.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs['Surface']); s.material = m
            print('  ', code, o.name[:30], '|', n[:34], flush=True) if '--names' in sys.argv else None
    # A dial set with stones (the iced watch's Square shape): light inside a dial stone passes the dial plate, as an open
    # setting lets it, and the crystal is left out of the still (as render_watch_poster.py does), which would grey the dial.
    if any(o.name.startswith('Dial diamond') for o in ms):
        for o in ms:
            if o.name == 'Dial': o.visible_transmission = False
            if o.get('ames_glass'): o.hide_render = True
    # light: metal sees the set, stones see the set with its lamps
    w = bpy.data.worlds.new('set'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes.new
    th, ph = {'front': (0, 75), 'three_quarter': (35, 40)}[preset]; th, ph = math.radians(th), math.radians(ph)
    view = Vector((math.sin(ph) * math.sin(th), -math.sin(ph) * math.cos(th), math.cos(ph)))
    tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.vector_type = 'POINT'; nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    mp.inputs['Rotation'].default_value = (0, 0, math.atan2(-view.x, -view.y) * 1 + math.pi / 2 + math.pi / 2 if False else -(math.atan2(view.y, view.x)))
    mixs = N('ShaderNodeMixShader'); path = N('ShaderNodeLightPath'); bg = []
    for nm, arr, k in (('metal', studio_light(white='white-gold' in url or 'palladium' in url or 'platinum' in url), 1.0), ('stone', stone_light(), 1.4 if 'body' in q else 1.7)):
        e = N('ShaderNodeTexEnvironment'); e.image = image(nm, arr); nt.links.new(mp.outputs['Vector'], e.inputs['Vector'])
        b = N('ShaderNodeBackground'); b.inputs['Strength'].default_value = k; nt.links.new(e.outputs['Color'], b.inputs['Color']); bg.append(b)
    nt.links.new(path.outputs['Is Transmission Ray'], mixs.inputs[0]); nt.links.new(bg[0].outputs[0], mixs.inputs[1]); nt.links.new(bg[1].outputs[0], mixs.inputs[2])
    soft = N('ShaderNodeBackground'); soft.inputs['Strength'].default_value = 1.75; nt.links.new(bg[0].inputs['Color'].links[0].from_socket, soft.inputs['Color'])   # dials and leather: a fill card
    last = N('ShaderNodeMixShader'); nt.links.new(path.outputs['Is Diffuse Ray'], last.inputs[0]); nt.links.new(mixs.outputs[0], last.inputs[1]); nt.links.new(soft.outputs[0], last.inputs[2])
    nt.links.new(last.outputs[0], nt.nodes['World Output'].inputs['Surface']); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 1024
    # camera: a 100 mm macro, the piece framed by its own outline
    cd = bpy.data.cameras.new('macro'); cam = bpy.data.objects.new('macro', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.lens = 100; cd.sensor_width = 36
    cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (-view).to_track_quat('-Z', 'Y'); R = np.array(cam.rotation_quaternion.to_matrix())
    dist = size * 100 / 36 * 1.15; c = (allp - np.array(centre)) @ R; z = dist - c[:, 2]; px, py = c[:, 0] / z, c[:, 1] / z
    half = max(np.ptp(px), np.ptp(py)) / 2 * 900 / 880; cam.location = centre + view * dist
    cd.sensor_width = 2 * half * 100; cd.shift_x = float((px.max() + px.min()) / 2 / (2 * half)); cd.shift_y = float((py.max() + py.min()) / 2 / (2 * half)); cd.clip_start = dist / 100; cd.clip_end = dist * 20
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
    cy.max_bounces = 24; cy.transmission_bounces = 20; cy.glossy_bounces = 8; cy.diffuse_bounces = 3; cy.transparent_max_bounces = 12; cy.caustics_reflective = cy.caustics_refractive = True; cy.blur_glossy = .4; cy.sample_clamp_indirect = 12
    r = sc.render; r.resolution_x = r.resolution_y = RES; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.filepath = os.path.abspath(f'{OUT}/{code}.png')
    sc.view_settings.view_transform = 'Khronos PBR Neutral'; sc.view_settings.exposure = float(q.get('ev', 0))
    bpy.ops.render.render(write_still=True); print(code, f'{time.time() - t0:.0f}s', flush=True)

for it in ITEMS:
    code, rest = it.split('=', 1); url, preset = rest.rsplit('@', 1); shoot(code, url, preset)
