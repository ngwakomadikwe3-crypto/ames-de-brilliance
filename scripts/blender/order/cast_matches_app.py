# SPDX-License-Identifier: GPL-3.0-or-later
"""Is the ring the workshop casts the ring the customer sees? For every ring in the shop and each of its choices: build
the casting, put it through every casting check, write its STL and read it back, then measure it against the finished
ring: the same stones in the same places, and how far any finished surface lies from the casting (owner, 23 Dec 2026).

    python3 cast_matches_app.py OUT_DIR [--weights] [R1 R5 ...]

--weights also writes the casting's weight into each published model (the ames_design note inside the GLB).
OUT_DIR/report-<codes>.json holds the results; exit code 2 if any ring fails."""
import copy, itertools, json, math, os, struct, sys

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '../../..')); sys.path.insert(0, HERE)
args = [a for a in sys.argv[1:] if a != '--weights']; WEIGHTS = '--weights' in sys.argv; out, only = args[0], args[1:]
sys.argv = sys.argv[:1]                                   # the app scripts read argv when they load
import bpy  # noqa: E402
import ames_order  # noqa: E402
from ames_order import checks, export  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import generations_to_app, moderns_to_app, young_and_golden_to_app  # noqa: E402

src = open(os.path.join(HERE, 'order_to_app.py')).read().split('\nrepo = sys.argv')[0]
app = {'__file__': os.path.join(HERE, 'order_to_app.py'), '__name__': 'order_to_app'}; exec(compile(src, 'order_to_app.py', 'exec'), app)
published = json.load(open(os.path.join(REPO, 'src/lib/design-variants.json')))


def jobs():
    for code, (spec_name, slug, title, default, axes) in app['DESIGNS'].items():
        if code[0] != 'R' or code in ('R3', 'R4') or (only and code not in only):
            continue
        for combo in itertools.product(*[list(axes[k]) for k in axes]):
            spec = app['app_spec'](code, spec_name)
            for k, c in zip(axes, combo):
                axes[k][c](spec)
            yield code, '|'.join(combo), spec, published[code]['files'].get('|'.join(combo))
    for mod in (young_and_golden_to_app, moderns_to_app, generations_to_app):
        for code, d in mod.DESIGNS.items():
            if code in ('K4', 'K5', 'S4', 'S5', 'R12', 'R13', 'K12') and (not only or code in only):
                folder = os.path.join(REPO, 'public/atelier/designs', code)
                yield code, '', copy.deepcopy(d[2]), next((f'/atelier/designs/{code}/{f}' for f in sorted(os.listdir(folder)) if f.endswith('.glb')), None)


def fresh(spec, render):
    bpy.ops.wm.read_homefile(use_empty=True)
    s = copy.deepcopy(spec); s['render'] = render
    return ames_order.build_order(s)[:2]


def mesh(b):
    bm = checks.evaluated_bmesh(b.metal, triangulate=True)
    v = [x.co.copy() for x in bm.verts]; f = [tuple(y.index for y in x.verts) for x in bm.faces]; bm.free()
    return v, f


def stones(b):
    return sorted(tuple(round(c, 2) for c in g.matrix_world.translation) for g in b.gems if g.name in bpy.data.objects)


def write_weight(url, grams):
    p = os.path.join(REPO, 'public' + url); d = open(p, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]
    j = json.loads(d[20:20 + n]); hit = 0; old = None
    for node in j['nodes']:
        note = node.get('extras', {}).get('ames_design')
        if note:
            old = note.get('weight_g'); note['weight_g'] = grams; hit += 1
    assert hit == 1, url
    t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' ' * (-len(t) % 4); rest = d[20 + n:]
    open(p, 'wb').write(struct.pack('<4sII', b'glTF', 2, 20 + len(t) + len(rest)) + struct.pack('<I4s', len(t), b'JSON') + t + rest)
    return old


os.makedirs(out, exist_ok=True); report, bad = {}, 0
for code, choice, spec, url in jobs():
    fin, _ = fresh(spec, True); fv, _ = mesh(fin); fs = stones(fin)
    b, res = fresh(spec, False); cs = stones(b); v, f = mesh(b); tree = BVHTree.FromPolygons(v, f)
    # how far a finished surface stands outside the casting: metal the workshop would not have to work with
    missing = 0.0
    for p in fv[::3]:
        hit = tree.find_nearest(p)
        if hit[0] is not None and (p - hit[0]).dot(hit[1]) > 0:
            missing = max(missing, hit[3])
    size = lambda vs: [round(max(p[i] for p in vs) - min(p[i] for p in vs), 2) for i in range(3)]
    name = f'{code}-{choice}'.strip('-').replace('|', '-').replace(' ', '').replace('é', 'e')
    err = list(res['errors'])
    if fs != cs:
        err.append(f'stones differ: {len(fs)} finished, {len(cs)} cast')
    stl = ''
    if res['pass']:
        files, _ = export.export_order(b, res, os.path.join(out, name), name, preview=False)
        stl = files['stl']; open_edges, tris = checks.stl_watertight(stl)
        if open_edges:
            err.append(f'the STL has {open_edges} open edges')
    row = {'weight_g': res['weight_chosen_g'], 'weights': res['weight_g'], 'stones': len(cs), 'cast_mm': size(v), 'finished_mm': size(fv), 'missing_mm': round(missing, 2), 'errors': err,
           'warnings': res['warnings'], 'stl': os.path.basename(stl)}
    if WEIGHTS and url and not err:
        row['was_g'] = write_weight(url, res['weight_chosen_g'])
    report[name] = row; bad += bool(err)
    print('RING', name, 'OK' if not err else 'FAIL', row['weight_g'], 'g', row.get('was_g', ''), row['cast_mm'], row['finished_mm'], 'missing', row['missing_mm'], err, flush=True)
json.dump(report, open(os.path.join(out, 'report-' + ('-'.join(only) or 'all') + '.json'), 'w'), indent=1, ensure_ascii=False)
sys.exit(2 if bad else 0)
