"""The collections' photographs, path traced (owner, 21 Dec 2026: "this looks far from looking realistic" ... "both").

The set exactly as the app lays it out (the live scene's own export: the case, every stand, every link where it rests;
see CollectionScene's development export) is dressed with real materials: velvet with a microfibre sheen, its pile and
soft crush; lacquer under a clear coat; a satin lining with the house mark; the catalogue photographs' own diamonds,
stones and polished metal (photo_tiles.py). A real case's hardware is added: two hinges, a clasp, piping round the tray.
Lit as a jewellery photographer lights a window piece, shot on an 85 mm lens with a shallow focus, on a transparent
ground that keeps the case's shadow, so the app sets the photograph on whichever silk the visitor chose.

  /tmp/bpy13/bin/python scripts/blender/collection_photo.py EXPORT.glb OUT_DIR [--colours Ruby,Sapphire] [--res 1400] [--spp 96]
"""
import json, math, os, sys, time
import numpy as np
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
args = sys.argv[1:]
def opt(name, default):
    if name in args: i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return type(default)(v)
    return default
RES, SPP, COLOURS = opt('--res', 1400), opt('--spp', 96), opt('--colours', 'Ruby,Sapphire,Emerald,Amethyst,Rose,Onyx')
SPOTS_ONLY = '--spots-only' in args
if SPOTS_ONLY: args.remove('--spots-only')
SRC, OUT = args[0], args[1]; os.makedirs(OUT, exist_ok=True)

# the catalogue photographs' own materials and light (photo_tiles.py), shared so a collection matches its pieces' photos
_src = open(os.path.join(HERE, 'photo_tiles.py')).read(); _argv = sys.argv; _shared = {'__file__': os.path.join(HERE, 'photo_tiles.py')}
sys.argv = ['photo_tiles', '/tmp/cy-unused']; exec(compile(_src[:_src.index('MINERALS = ')], 'photo_tiles.py', 'exec'), _shared); sys.argv = _argv
studio_light, stone_light, image, material, metal, stone = (_shared[k] for k in ('studio_light', 'stone_light', 'image', 'material', 'metal', 'stone'))

# The case colours (src/lib/boutique-stands.ts CASE_COLOURS), sRGB.
CASE = {
    'Ruby': dict(shell='#6a0818', velvet='#2a0108', sheen='#ff2448', lining='#55071a'),
    'Sapphire': dict(shell='#0d2f82', velvet='#030f33', sheen='#2f6dff', lining='#0b266c'),
    'Emerald': dict(shell='#075234', velvet='#011a10', sheen='#12d184', lining='#06432b'),
    'Amethyst': dict(shell='#45146c', velvet='#16042a', sheen='#a24dff', lining='#3a115c'),
    'Rose': dict(shell='#7d1846', velvet='#2e0517', sheen='#ff3d97', lining='#661238'),
    'Onyx': dict(shell='#0e0f11', velvet='#050506', sheen='#7c838e', lining='#18191c'),
}
def lin(hexs, k=1.0):
    c = [int(hexs[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(min(1.0, k * (x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4)) for x in c) + (1.0,)

def node(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items(): n.inputs[k].default_value = v
    return n

def bumps(nt, layers):
    """Chained bumps in object space: (scale, strength, distance, detail)."""
    co = node(nt, 'ShaderNodeTexCoord'); last = None
    for scale, strength, dist, detail in layers:
        n = node(nt, 'ShaderNodeTexNoise', Scale=scale, Detail=detail); nt.links.new(co.outputs['Object'], n.inputs['Vector'])
        b = node(nt, 'ShaderNodeBump', Strength=strength, Distance=dist); nt.links.new(n.outputs['Fac'], b.inputs['Height'])
        if last: nt.links.new(last.outputs['Normal'], b.inputs['Normal'])
        last = b
    return last

def velvet(tone):
    """Velvet: a dark pile that glows in its own colour where it turns from the light (Cycles' microfibre sheen), with the
    pile's fine grain and the soft crush a dressed stand has; never a grey sheen, which reads as dust."""
    m, nt, b = material('velvet'); b.inputs['Base Color'].default_value = lin(tone['velvet'], 1.15); b.inputs['Roughness'].default_value = 1
    b.inputs['Sheen Weight'].default_value = .7; b.inputs['Sheen Roughness'].default_value = .34; b.inputs['Sheen Tint'].default_value = lin(tone['sheen'], .55)
    b.inputs['Specular IOR Level'].default_value = .12
    n = bumps(nt, [(4.0, .22, .00006, 2), (1.1, .10, .0003, 3), (.05, .06, .002, 2)])   # fibre, pile, crush: per millimetre of the model
    nt.links.new(n.outputs['Normal'], b.inputs['Normal']); return m

def lacquer(tone):
    m, nt, b = material('lacquer'); b.inputs['Base Color'].default_value = lin(tone['shell'], 1.2); b.inputs['Roughness'].default_value = .32
    b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .035; b.inputs['Coat IOR'].default_value = 1.52
    n = bumps(nt, [(.6, .025, .0004, 2)])   # the faint orange peel of hand-sprayed lacquer
    nt.links.new(n.outputs['Normal'], b.inputs['Coat Normal']); return m

def lining(tone, texture):
    """Satin: the lining's own colour, the house mark from the exported texture (its white letters), a soft lustre."""
    m, nt, b = material('satin lining'); b.inputs['Roughness'].default_value = .3; b.inputs['Sheen Weight'].default_value = .5; b.inputs['Sheen Roughness'].default_value = .3
    b.inputs['Anisotropic'].default_value = .6; b.inputs['Specular IOR Level'].default_value = .35
    base = lin(tone['lining'], 1.1)
    if texture:
        t = node(nt, 'ShaderNodeTexImage'); t.image = texture; t.interpolation = 'Cubic'
        ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = .55; ramp.color_ramp.elements[1].position = .85
        hsv = node(nt, 'ShaderNodeSeparateColor'); hsv.mode = 'HSV'; nt.links.new(t.outputs['Color'], hsv.inputs[0]); nt.links.new(hsv.outputs[2], ramp.inputs[0])
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; nt.links.new(ramp.outputs['Color'], mix.inputs[0])
        mix.inputs[6].default_value = base; mix.inputs[7].default_value = (.92, .92, .92, 1); nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = base
    n = bumps(nt, [(.02, .05, .003, 2)]); nt.links.new(n.outputs['Normal'], b.inputs['Normal']); return m

def chrome():
    m, nt, b = material('hinge'); b.inputs['Base Color'].default_value = (.86, .87, .88, 1); b.inputs['Metallic'].default_value = 1; b.inputs['Roughness'].default_value = .12; return m

def hardware(case_obj, lid_obj, tone_mat):
    """Hinges, a clasp, piping: the case's local frame is the export's (millimetres, y up, +z toward the viewer)."""
    M = case_obj.matrix_world
    def at(x, y, z): return M @ Vector((x, -z, y))   # glTF y-up local -> Blender
    made = []; hinge = chrome()
    w, d, h, wall, floor = 430, 252, 42, 10, 12
    for x in (-110, 110):   # two barrel hinges on the back edge, on the lid's own pivot
        bpy.ops.mesh.primitive_cylinder_add(radius=4.2, depth=34, vertices=40, location=(0, 0, 0)); o = bpy.context.object
        o.matrix_world = M @ Matrix.Translation(Vector((x, d / 2 + 2.6, h + 1.5))) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        o.data.materials.append(hinge); bpy.ops.object.shade_smooth(); made.append(o)
    bpy.ops.mesh.primitive_cube_add(size=1); c = bpy.context.object   # the clasp at the front, a small polished plate
    c.matrix_world = M @ Matrix.Translation(Vector((0, -d / 2 - 1.6, h - 9))) @ Matrix.Diagonal(Vector((26, 3.2, 12, 1)))
    bv = c.modifiers.new('round', 'BEVEL'); bv.width = .35; bv.segments = 4; c.data.materials.append(hinge); made.append(c)
    # piping round the velvet tray where it meets the walls
    cu = bpy.data.curves.new('piping', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.3; cu.bevel_resolution = 4
    sp = cu.splines.new('POLY'); iw, id_ = (w - 2 * wall) / 2 - 1.2, (d - 2 * wall) / 2 - 1.2; r = 6; pts = []
    for cx, cz, a0 in ((iw - r, id_ - r, 0), (-(iw - r), id_ - r, 90), (-(iw - r), -(id_ - r), 180), (iw - r, -(id_ - r), 270)):
        for k in range(7): a = math.radians(a0 + 15 * k); pts.append((cx + r * math.cos(a), floor + 1.3, cz + r * math.sin(a)))
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (q[0], -q[2], q[1], 1)
    sp.use_cyclic_u = True; po = bpy.data.objects.new('piping', cu); bpy.context.scene.collection.objects.link(po); po.matrix_world = M.copy()
    po.data.materials.append(tone_mat); made.append(po)
    return made

def setup(src):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
    sc = bpy.context.scene; bpy.context.view_layer.update()
    return sc

def dress(sc, tone, cache):
    case_obj = bpy.data.objects.get('Jewellery case'); lid = bpy.data.objects.get('Lid')
    mats = {'velvet': velvet(tone), 'lacquer': lacquer(tone)}
    lining_tex = None
    for m in bpy.data.materials:
        if m.name.startswith('AMES lining') and m.node_tree:
            t = next((n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image), None)
            if t: lining_tex = t.image
    mats['lining'] = lining(tone, lining_tex)
    for o in [o for o in sc.objects if o.type == 'MESH']:
        size = max(o.dimensions) * 1000 or 1
        for s in o.material_slots:
            m0 = s.material; n = (m0.name if m0 else '').lower()
            if n.startswith('ames silk'): o.is_shadow_catcher = True; continue
            if n.startswith('ames velvet'): s.material = mats['velvet']
            elif n.startswith('ames lacquer'): s.material = mats['lacquer']
            elif n.startswith('ames lining'): s.material = mats['lining']
            elif o.get('ames_stone') or 'diamond' in n or 'accent' in n or 'stone' in n or 'gem' in n:
                b = m0.node_tree.nodes.get('Principled BSDF') if m0 and m0.node_tree else None
                c = tuple(b.inputs['Base Color'].default_value)[:3] if b else (1, 1, 1)
                clear = max(c) - min(c) < .12 and min(c) > .5
                e = sorted(o.dimensions)[0] or .0015   # its own depth, metres (as photo_tiles measures it)
                key = ('stone', clear, tuple(round(x, 2) for x in c), round(e, 1))
                if key not in cache: cache[key] = stone(None, e, (2.417, .044, None) if clear else (1.765, .018, [min(.97, max(.02, x)) for x in c]))
                s.material = cache[key]
            elif 'satin' in n and 'engraving' not in n or 'brushed' in n:
                b = m0.node_tree.nodes.get('Principled BSDF'); c = tuple(b.inputs['Base Color'].default_value)[:3]
                key = ('brushed', tuple(round(x, 2) for x in c))
                if key not in cache: cache[key] = metal(c, .24, 40, True)
                s.material = cache[key]
            elif any(w in n for w in ('gold', 'platinum', 'silver', 'white metal', 'polished', 'metal', 'steel', 'rhodium')):
                b = m0.node_tree.nodes.get('Principled BSDF'); c = tuple(b.inputs['Base Color'].default_value)[:3] if b else (.9, .9, .9)
                key = ('metal', tuple(round(x, 2) for x in c))
                if key not in cache: cache[key] = metal(c, .085, 40)
                s.material = cache[key]
            elif 'glass' in n or 'crystal' in n:
                o.hide_render = True   # the crystal greys a dial in a still (render_watch_poster.py does the same)
    made = hardware(case_obj, lid, mats['lacquer']) if case_obj and not bpy.data.objects.get('Piping') else []   # newer exports carry their own
    return made

def light(sc):
    """The photographer's set (photo_tiles) for reflections and the stones, with softboxes for shape and the window spot."""
    w = bpy.data.worlds.new('set'); sc.world = w; w.use_nodes = True; nt = w.node_tree; N = nt.nodes.new
    path = N('ShaderNodeLightPath'); mixs = N('ShaderNodeMixShader'); bg = []
    for nm, arr, k in (('metal', studio_light(white=True), .42), ('stone', stone_light(), 1.3)):
        e = N('ShaderNodeTexEnvironment'); e.image = image(nm, arr); b = N('ShaderNodeBackground'); b.inputs['Strength'].default_value = k
        nt.links.new(e.outputs['Color'], b.inputs['Color']); bg.append(b)
    nt.links.new(path.outputs['Is Transmission Ray'], mixs.inputs[0]); nt.links.new(bg[0].outputs[0], mixs.inputs[1]); nt.links.new(bg[1].outputs[0], mixs.inputs[2])
    nt.links.new(mixs.outputs[0], nt.nodes['World Output'].inputs['Surface'])
    def area(name, loc, size, energy, colour=(1, 1, 1)):
        d = bpy.data.lights.new(name, 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y = size; d.energy = energy; d.color = colour
        o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = loc
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector((0, 0, .1)) - Vector(loc)).to_track_quat('-Z', 'Y')
    area('key softbox', (-.55, -.75, .95), (.9, .6), 120, (1, .97, .93))   # front left, above: the big soft light
    area('fill', (.8, -.6, .35), (.5, .9), 18, (.95, .97, 1))
    area('rim', (.45, .75, .55), (.7, .25), 80)                            # behind: edges on every piece
    d = bpy.data.lights.new('window spot', 'SPOT'); d.energy = 45; d.spot_size = math.radians(42); d.spot_blend = .8; d.shadow_soft_size = .08; d.color = (1, .95, .88)
    o = bpy.data.objects.new('window spot', d); sc.collection.objects.link(o); o.location = (.14, -.46, .66)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector((0, 0, .05)) - Vector(o.location)).to_track_quat('-Z', 'Y')

def camera(sc):
    """The app's own view of the case, on an 85 mm lens, framed to the case with a little air, focused on the set's middle."""
    src = next((o for o in sc.objects if o.type == 'CAMERA'), None); case_obj = bpy.data.objects.get('Jewellery case')
    pts = []
    for o in sc.objects:
        if o.type != 'MESH' or o.is_shadow_catcher: continue
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]; pts += bb
    P = np.array([tuple(p) for p in pts]); lo, hi = P.min(0), P.max(0); centre = Vector(((lo + hi) / 2).tolist())
    view = (src.matrix_world.to_quaternion() @ Vector((0, 0, 1))) if src else Vector((0, -.88, .48))
    view.normalize()
    cd = bpy.data.cameras.new('85mm'); cam = bpy.data.objects.new('85mm', cd); sc.collection.objects.link(cam); sc.camera = cam; cd.lens = 85; cd.sensor_width = 36
    cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (-view).to_track_quat('-Z', 'Y'); R = np.array(cam.rotation_quaternion.to_matrix())
    dist = float(np.linalg.norm(hi - lo)) * 85 / 36 * 1.05
    c = (P - np.array(centre)) @ R; z = dist - c[:, 2]; px, py = c[:, 0] / z, c[:, 1] / z
    half = max(np.ptp(px), np.ptp(py)) / 2 * 1.12; cam.location = centre + view * dist
    cd.sensor_width = 2 * half * 85; cd.shift_x = float((px.max() + px.min()) / 2 / (2 * half)); cd.shift_y = float((py.max() + py.min()) / 2 / (2 * half))
    cd.clip_start = dist / 200; cd.clip_end = dist * 20
    cd.dof.use_dof = True; cd.dof.focus_distance = dist; cd.dof.aperture_fstop = 5.6   # sharp across the set, softening toward the lid and the front edge

def render(sc, path):
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .025
    cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
    cy.max_bounces = 16; cy.transmission_bounces = 14; cy.glossy_bounces = 6; cy.diffuse_bounces = 3; cy.transparent_max_bounces = 10
    cy.caustics_reflective = cy.caustics_refractive = False; cy.blur_glossy = .5; cy.sample_clamp_indirect = 10
    r = sc.render; r.resolution_x = r.resolution_y = RES; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
    r.filepath = path; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = -0.6
    bpy.ops.render.render(write_still=True)

def hotspots(sc, path):
    """Where each piece sits in the photograph (0..1 from the top left), for the page's look-closer zoom."""
    cam = sc.camera; cd = cam.data; R = np.array(cam.rotation_quaternion.to_matrix()); half = cd.sensor_width / (2 * cd.lens); eye = np.array(cam.location)
    def view(p):   # the square photograph's own projection (as camera() framed it), 0..1 from the top left
        c = (np.array(p) - eye) @ R; z = -c[2]; return .5 + c[0] / z / (2 * half) - cd.shift_x, .5 - c[1] / z / (2 * half) + cd.shift_y
    out = {}
    for o in sc.objects:
        if not o.name.startswith('AMES piece '): continue
        _, _, code, category = (o.name.split(' ') + ['', ''])[:4]
        xs, ys = [], []
        for m in [c for c in o.children_recursive if c.type == 'MESH']:
            if any(sl.material and sl.material.name.startswith('velvet') for sl in m.material_slots): continue
            for c in m.bound_box:
                u, v = view(m.matrix_world @ Vector(c)); xs.append(float(u)); ys.append(float(v))
        if xs: out[code] = {'category': category, 'box': [round(max(0, min(xs)), 4), round(max(0, min(ys)), 4), round(min(1, max(xs)), 4), round(min(1, max(ys)), 4)]}
    json.dump(out, open(path, 'w'), indent=1); print('hotspots', out, flush=True)

name = os.path.splitext(os.path.basename(SRC))[0]
for colour in COLOURS.split(','):
    t0 = time.time(); sc = setup(SRC); dress(sc, CASE[colour], {}); light(sc); camera(sc)
    if colour == COLOURS.split(',')[0]: hotspots(sc, os.path.abspath(f'{OUT}/{name}.json'))
    if SPOTS_ONLY: break
    out = os.path.abspath(f'{OUT}/{name}-{colour.lower()}.png'); render(sc, out); print(name, colour, f'{time.time() - t0:.0f}s', flush=True)
