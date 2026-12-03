"""A studio still of a house watch for its tile and poster: the built GLB as the viewers show it, rendered in Cycles on
a transparent ground. Pavé ships as layouts (8 floats per stone on 'Pavé ·' carriers) that the viewers expand; this
expands them too, sets the hands to ten past ten and leaves only one date (the 10th) on the wheel.

Run:  python scripts/blender/render_watch_poster.py <watch.glb> <out.png> [size=900] [samples=48]      (bpy module)
"""
import base64, math, struct, sys
import bpy
from mathutils import Matrix, Quaternion, Vector

i = next(k for k, a in enumerate(sys.argv) if a.endswith('.glb'))
SRC, OUT = sys.argv[i], sys.argv[i + 1]
SIZE = int(sys.argv[i + 2]) if len(sys.argv) > i + 2 else 900; SAMPLES = int(sys.argv[i + 3]) if len(sys.argv) > i + 3 else 48

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
sc = bpy.context.scene

# glTF -> Blender basis (x, y, z) -> (x, -z, y): the layout is in the carrier parent's glTF frame
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
for o in [o for o in bpy.data.objects if o.get('ames_pave_layout')]:
    raw = base64.b64decode(o['ames_pave_layout']); n = len(raw) // 32
    for i in range(n):
        x, y, z, qx, qy, qz, qw, d = struct.unpack_from('<8f', raw, i * 32)
        s = bpy.data.objects.new(f'{o.name} {i}', o.data); sc.collection.objects.link(s); s.parent = o.parent
        R = C @ Quaternion((qw, qx, qy, qz)).to_matrix() @ C.inverted()
        s.matrix_basis = Matrix.Translation(C @ Vector((x, y, z))) @ R.to_4x4() @ Matrix.Diagonal((d, d, d, 1))
    o.hide_render = True

for o in bpy.data.objects:
    if o.get('ames_glass'): o.hide_render = True                  # the crystal: clear in the viewers, left out of the still
    k, day = o.get('ames_watch_hand'), o.get('ames_date_digit')
    if k: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Quaternion((0, 1, 0), -math.radians({'hour': 305, 'minute': 60, 'second': 150}[k]))
    if day is not None and int(day) != 10: o.hide_render = True

# stones as stones, the crystal clear
for m in bpy.data.materials:
    b = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
    if not b: continue
    name = m.name.lower()
    if 'diamond' in name or 'house-' in name or 'accent' in name:
        tint = {'pink': (0.97, 0.45, 0.62), 'yellow': (1.0, 0.8, 0.25)}
        col = next((v for k, v in tint.items() if k in name), (1, 1, 1))
        b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = 0; b.inputs['Roughness'].default_value = 0.0
        b.inputs['Transmission Weight'].default_value = 1.0; b.inputs['IOR'].default_value = 2.42 if 'diamond' in name else 1.77
    if 'glass' in name:
        b.inputs['Transmission Weight'].default_value = 1.0; b.inputs['Roughness'].default_value = 0.0; b.inputs['IOR'].default_value = 1.5
        b.inputs['Base Color'].default_value = (1, 1, 1, 1)

# the camera: three-quarter front, a little above, the bracelet rising behind the case
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 85
target = Vector((0.0, 0.012, 0.004))
cam.location = Vector((0.085, -0.19, 0.11))
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
# frame the whole piece (VIEW=front: the design tile, the dial straight on with the bracelet rising above it)
bpy.context.view_layer.update()
pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render for c in o.bound_box]
span = max((max(p[i] for p in pts) - min(p[i] for p in pts)) for i in range(3))
cam.location = target + (cam.location - target).normalized() * span * 2.7
if __import__('os').environ.get('VIEW') == 'front':
    target = Vector((0.0, 0.0, 0.006))
    cam.location = target + Vector((0, -1, 0.12)).normalized() * float(__import__('os').environ.get('DIST', '0.15'))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()

# studio light: three soft boxes, a pale grey world for the metal to mirror
w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.2, 0.21, 0.23, 1); bg.inputs[1].default_value = 1.0
for i, (loc, e, size) in enumerate((((0.25, -0.3, 0.3), 14, 0.3), ((-0.3, -0.2, 0.15), 6, 0.25), ((0.0, 0.25, 0.35), 8, 0.35), ((0.12, -0.25, -0.05), 5, 0.6), ((-0.15, -0.3, 0.35), 4, 0.15))):
    L = bpy.data.objects.new(f'box {i}', bpy.data.lights.new(f'box {i}', 'AREA')); L.data.energy = e; L.data.size = size
    L.location = loc; sc.collection.objects.link(L); L.rotation_euler = (target - L.location).to_track_quat('-Z', 'Y').to_euler()

# sparkle: a ring of small hard lights in front, as jewellery is lit, so each facet catches a point of fire
for k in range(8):
    a = math.tau * k / 8
    P = bpy.data.objects.new(f'spark {k}', bpy.data.lights.new(f'spark {k}', 'POINT')); P.data.energy = 2.5; P.data.shadow_soft_size = 0.002
    P.location = target + Vector((0.18 * math.cos(a), -0.22, 0.18 * math.sin(a) + 0.08)); sc.collection.objects.link(P)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 12; sc.cycles.transmission_bounces = 10; sc.cycles.glossy_bounces = 6
sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.name for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
sc.view_settings.exposure = float(__import__('os').environ.get('EXPOSURE', '-2.0'))
sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('poster', OUT)
