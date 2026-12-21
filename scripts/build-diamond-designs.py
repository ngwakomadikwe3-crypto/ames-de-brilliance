"""Mount the ten authored cuts and prepare the two-tone watch for the house collection."""
import copy
import re
import json
import math
import base64
import struct
from pathlib import Path

base = Path('public/ames-engine')


def read(path):
    raw = path.read_bytes()
    n = struct.unpack_from('<I', raw, 12)[0]
    return json.loads(raw[20:20+n]), raw[28+n:]


def save(path, doc, binary):
    data = json.dumps(doc, separators=(',', ':')).encode()
    data += b' ' * (-len(data) % 4)
    binary += bytes(-len(binary) % 4)
    path.write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28+len(data)+len(binary), len(data), 0x4e4f534a) + data + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


folder = base/'demo-pave-solitaire/web'
for path in sorted((base/'gallery-cuts').glob('*/stone-amethyst.glb')):
    cut = path.parent.name
    ring, binary = read(folder/'solitaire-all-blue-v2.glb')
    shape, data = read(path)
    centre = next(n for n in ring['nodes'] if n['name'] == 'Solitaire diamond')
    prim = ring['meshes'][centre['mesh']]['primitives'][0]
    original = ring['accessors'][prim['attributes']['POSITION']]
    incoming = shape['accessors'][0]
    def span(accessor, i):
        return accessor['max'][i] - accessor['min'][i]
    # Preserve the authored outline's proportions and seat the girdle at the original height.
    width = max(span(original, i) for i in (0, 2))
    setting_width = width
    # Every cut lies along the finger (z), as the marquise and radiant already did: turn the ones drawn across it.
    data = bytearray(data)
    if span(incoming, 0) > span(incoming, 2)*1.15:
        for k in range(incoming['count']*2):   # positions, then normals
            x, y, z = struct.unpack_from('<3f', data, k*12)
            struct.pack_into('<3f', data, k*12, -z, y, x)
        low, high = incoming['min'], incoming['max']
        incoming.update(min=[-high[2], low[1], low[0]], max=[-low[2], high[1], high[0]])
    # a long cut of the same weight measures longer than the round; the others keep the approved round's width
    if span(incoming, 2) > span(incoming, 0)*1.15: width *= 1.18
    scale = [width/max(span(incoming, 0), span(incoming, 2))]*3
    scale[1] = span(original, 1)/span(incoming, 1)
    centre['scale'] = scale
    offset = [(original['max'][i]+original['min'][i] - scale[i]*(incoming['max'][i]+incoming['min'][i]))/2 for i in range(3)]
    # Bake the offset into local positions before the authored node rotation.
    for k in range(incoming['count']):
        xyz = struct.unpack_from('<3f', data, k*12)
        struct.pack_into('<3f',data,k*12,*(xyz[i]+offset[i]/scale[i] for i in range(3)))
    for key in ('min','max'):
        incoming[key] = [v+offset[i]/scale[i] for i,v in enumerate(incoming[key])]
    # Claws: the approved solitaire's own claw, its thickness and height kept, carried out to this cut's edge and stood
    # where a setter puts them: the corners of a square cut, round an oval, and on every point (pear, marquise, heart).
    points = [struct.unpack_from('<3f', data, k*12) for k in range(incoming['count'])]
    def reach(angle):
        """How far the stone's outline stands from the centre in a direction (radians from x towards z), in metres."""
        c, s, far = math.cos(angle), math.sin(angle), 0
        for k in range(0, len(points), 3):
            tri = [(p[0]*scale[0], p[2]*scale[2]) for p in points[k:k+3]]
            for (ax, az), (bx, bz) in zip(tri, tri[1:]+tri[:1]):
                u, v = az*c-ax*s, bz*c-bx*s
                if u*v > 0 or abs(u-v) < 1e-12: continue
                t = u/(u-v); far = max(far, (ax+t*(bx-ax))*c+(az+t*(bz-az))*s)
        return far
    half_x, half_z = span(incoming, 0)*scale[0]/2, span(incoming, 2)*scale[2]/2
    corner = math.degrees(math.atan2(half_z, half_x))
    # which end is the point: the outline is narrower just off it
    point = 1 if reach(math.radians(60))+reach(math.radians(120)) < reach(math.radians(-60))+reach(math.radians(-120)) else -1
    plan = dict(Pear=[90, 12, 168, 232, 308], Heart=[90, 8, 172, 236, 304], Marquise=[90, 270, 38, 142, 218, 322]).get(cut) or [corner, 180-corner, 180+corner, 360-corner]
    angles = [math.radians(a if cut not in ('Pear', 'Heart') else a*point) for a in plan]
    model = next(n for n in ring['nodes'] if n['name'] == 'Claw 3')['mesh']
    source = ring['meshes'][model]['primitives'][0]
    def vectors(key):
        acc = ring['accessors'][source['attributes'][key]]; view = ring['bufferViews'][acc['bufferView']]
        at, step = view.get('byteOffset', 0)+acc.get('byteOffset', 0), view.get('byteStride', 12)
        return [struct.unpack_from('<3f', binary, at+k*step) for k in range(acc['count'])]
    idx = ring['accessors'][source['indices']]
    at = ring['bufferViews'][idx['bufferView']].get('byteOffset', 0)+idx.get('byteOffset', 0)
    indices = binary[at:at+idx['count']*2]
    base_p, base_n, root, girdle, round_edge = vectors('POSITION'), vectors('NORMAL'), .00998, .01428, setting_width/2
    claw_data, claw_parts = bytearray(), []
    for angle in angles:
        out, c, s_ = reach(angle)-round_edge, math.cos(angle), math.sin(angle)
        placed = []
        for x, y, z in base_p:
            t = min(1, max(0, (y-root)/(girdle-root))); r, side = (x+z)/math.sqrt(2)+out*t*t*(3-2*t), (z-x)/math.sqrt(2)
            placed.append((r*c-side*s_, y, r*s_+side*c))
        turned = [((x+z)/math.sqrt(2)*c-(z-x)/math.sqrt(2)*s_, y, (x+z)/math.sqrt(2)*s_+(z-x)/math.sqrt(2)*c) for x, y, z in base_n]
        # stored as 32-bit: the accessor's bounds must be the stored values exactly
        placed = [struct.unpack('<3f', struct.pack('<3f', *v)) for v in placed]
        claw_parts.append((len(claw_data), list(map(min, zip(*placed))), list(map(max, zip(*placed)))))
        for v in placed+turned: claw_data.extend(struct.pack('<3f', *v))
    index_at = len(claw_data); claw_data.extend(indices); claw_data.extend(bytes(-len(claw_data) % 4))
    def fit_setting(doc, node, buffer, offset):
        """This cut's claws and rail in a ring; the claw geometry lies in the given buffer from the offset."""
        node.pop('rotation', None)
        old = [n for n in doc['nodes'] if n.get('name', '').startswith('Claw ')]
        material = doc['meshes'][old[0]['mesh']]['primitives'][0].get('material')
        count, views, accessors = len(base_p), doc['bufferViews'], doc['accessors']
        views.append(dict(buffer=buffer, byteOffset=offset+index_at, byteLength=len(indices)))
        accessors.append(dict(bufferView=len(views)-1, componentType=5123, count=idx['count'], type='SCALAR')); faces = len(accessors)-1
        parent = next((n['children'] for n in doc['nodes'] if doc['nodes'].index(old[0]) in n.get('children', [])), doc['scenes'][doc.get('scene', 0)]['nodes'])
        for k, (start, low, high) in enumerate(claw_parts):
            views.append(dict(buffer=buffer, byteOffset=offset+start, byteLength=count*24))
            accessors.append(dict(bufferView=len(views)-1, componentType=5126, count=count, type='VEC3', min=low, max=high))
            accessors.append(dict(bufferView=len(views)-1, byteOffset=count*12, componentType=5126, count=count, type='VEC3'))
            doc['meshes'].append(dict(primitives=[dict(attributes=dict(POSITION=len(accessors)-2, NORMAL=len(accessors)-1), indices=faces, material=material)]))
            if k < len(old): claw = old[k]
            else:
                claw = dict(name=f'Claw {k}', extras=dict(old[0].get('extras', {}))); parent.append(len(doc['nodes'])); doc['nodes'].append(claw)
            claw['mesh'] = len(doc['meshes'])-1; claw.pop('scale', None); claw.pop('translation', None)
        rail = next(n for n in doc['nodes'] if n.get('name') == 'Gallery rail')
        rail['scale'] = [half_x/round_edge, 1, half_z/round_edge]
    data += bytes(-len(data) % 4)
    fit_setting(ring,centre,0,len(binary)+len(data))
    start = len(ring['bufferViews'])
    for view in shape['bufferViews']:
        ring['bufferViews'].append(dict(view, byteOffset=len(binary)+view.get('byteOffset',0)))
    first = len(ring['accessors'])
    ring['accessors'].extend(dict(a,bufferView=start+a['bufferView']) for a in shape['accessors'])
    prim.clear()
    prim.update(attributes={'POSITION':first,'NORMAL':first+1},material=next(i for i,m in enumerate(ring['materials']) if 'Ice blue' in m['name']))
    centre['extras']['ames_cut'] = cut.lower()
    ring['buffers'][0]['byteLength'] = len(binary)+len(data)+len(claw_data)
    save(folder/('solitaire-'+cut.lower()+'.glb'),ring,binary+data+claw_data)

    # Share the fitted centre mesh across all gemstone rings, retaining each stone's material.
    samples = base/'jewellery-samples'
    cut_folder = samples/cut
    cut_folder.mkdir(exist_ok=True)
    uv = bytearray()
    for k in range(incoming['count']):
        x, _, z = struct.unpack_from('<3f',data,k*12)
        uv.extend(struct.pack('<2f',(x-incoming['min'][0])/span(incoming,0),(z-incoming['min'][2])/span(incoming,2)))
    (samples/(cut+'.bin')).write_bytes(data+uv+claw_data)
    for sample in samples.glob('stone-*-ring.gltf'):
        variant = json.loads(sample.read_text())
        for resource in variant['buffers'] + variant.get('images',[]):
            if 'uri' in resource: resource['uri'] = '../'+resource['uri']
        n = next(n for n in variant['nodes'] if n['name']=='Solitaire diamond')
        n['scale'] = scale
        n['extras'].pop('ames_cut',None)
        buf = len(variant['buffers'])
        variant['buffers'].append(dict(uri='../'+cut+'.bin',byteLength=len(data)+len(uv)+len(claw_data)))
        fit_setting(variant,n,buf,len(data)+len(uv))
        start = len(variant['bufferViews'])
        variant['bufferViews'].extend(dict(v,buffer=buf) for v in shape['bufferViews'])
        variant['bufferViews'].append(dict(buffer=buf,byteOffset=len(data),byteLength=len(uv)))
        first = len(variant['accessors'])
        variant['accessors'].extend(dict(a,bufferView=start+a['bufferView']) for a in shape['accessors'])
        variant['accessors'].append(dict(bufferView=start+2,count=incoming['count'],componentType=5126,type='VEC2'))
        primitive = variant['meshes'][n['mesh']]['primitives'][0]
        material = primitive['material']
        primitive.clear()
        primitive.update(attributes=dict(POSITION=first,NORMAL=first+1,TEXCOORD_0=first+2),material=material)
        (cut_folder/sample.name).write_text(json.dumps(variant,separators=(',',':')))

folder = base/'ames-iced-watch/web'
watch, binary = read(folder/'watch-v10.glb')
gems = [n for n in watch['nodes'] if n.get('extras',{}).get('ames_gemstone_id')]
# Preserve the printed face while giving the case, bracelet and hands their own finishes.
for m in watch['materials']:
    pbr=m.setdefault('pbrMetallicRoughness',{})
    if 'white gold' in m['name'].lower() or 'Blued hands' in m['name']:
        brushed='brushed' in m['name'].lower()
        m['name']=('Brushed' if brushed else 'Polished')+' silver steel'
        pbr.update(baseColorFactor=[.78,.82,.86,1],metallicFactor=1,roughnessFactor=.26 if brushed else .085)
    if m['name']=='Dial sunburst':
        m['name']='White enamel dial';pbr.update(baseColorFactor=[1,1,1,1],metallicFactor=0,roughnessFactor=.25)
binary=bytearray(binary)
def add_vec3(values, bounds=False):
    start=len(binary)
    for value in values: binary.extend(struct.pack('<3f',*value))
    view=len(watch['bufferViews'])
    watch['bufferViews'].append(dict(buffer=0,byteOffset=start,byteLength=len(binary)-start))
    accessor=dict(bufferView=view,componentType=5126,count=len(values),type='VEC3')
    if bounds: accessor.update(min=list(map(min,zip(*values))),max=list(map(max,zip(*values))))
    watch['accessors'].append(accessor)
    return len(watch['accessors'])-1

def add_beads(node):
    positions=[];normals=[]
    for x,y,z,qx,qy,qz,qw,d in struct.iter_unpack('<8f',base64.b64decode(node['extras']['ames_pave_layout'])):
        for side in (-1,1):
            for k in range(6):
                for t,h in [(k+1,0),(k,0),(k+.5,1)]:
                    angle=t*math.tau/6
                    u,v,w=math.cos(angle)*(1-h),h,math.sin(angle)*(1-h)
                    a,b,c=(side*.39+u*.085)*d,(.04+v*.12)*d,(side*.24+w*.085)*d
                    def orient(a,b,c):
                        i,j,l=2*(qy*c-qz*b),2*(qz*a-qx*c),2*(qx*b-qy*a)
                        return a+qw*i+qy*l-qz*j,b+qw*j+qz*i-qx*l,c+qw*l+qx*j-qy*i
                    dx,dy,dz=orient(a,b,c);positions.append((x+dx,y+dy,z+dz));normals.append(orient(u,v,w))
    prim=dict(attributes={'POSITION':add_vec3(positions,True),'NORMAL':add_vec3(normals)},material=0)
    parent=next(p for p in watch['nodes'] if watch['nodes'].index(node) in p.get('children',[]))
    parent['children'].append(len(watch['nodes']))
    watch['nodes'].append(dict(name='Setting beads '+node['name'],mesh=len(watch['meshes'])))
    watch['meshes'].append(dict(primitives=[prim]))

def add_link_backs():
    """A solid satin plate inside every bracelet link, just within its metal. Seen from the wearer's side the pavé links
    read as open lattice in the live viewer (stones and seats showing through); the plate closes the skin side, and it
    stays hidden wherever the link metal is already whole."""
    brushed = next(i for i, m in enumerate(watch['materials']) if m['name'] == 'Brushed silver steel')
    for link in [n for n in watch['nodes'] if re.fullmatch(r'Bracelet link \d+', n.get('name', ''))]:
        metal = next((watch['nodes'][c] for c in link.get('children', []) if watch['nodes'][c]['name'].endswith(' metal')), None)
        if not metal: continue
        s, t = (metal.get('scale') or [1, 1, 1])[0], metal.get('translation') or [0, 0, 0]
        lo, hi = [9e9] * 3, [-9e9] * 3
        for prim in watch['meshes'][metal['mesh']]['primitives']:
            acc = watch['accessors'][prim['attributes']['POSITION']]
            k = 1 / 32767 if acc.get('normalized') and acc['componentType'] == 5122 else 1
            for i in range(3):
                lo[i] = min(lo[i], acc['min'][i] * k * s + t[i]); hi[i] = max(hi[i], acc['max'][i] * k * s + t[i])
        inset = .06
        x0, x1, y0, y1, z0, z1 = lo[0]+inset, hi[0]-inset, lo[1]+inset, min(hi[1]-inset, lo[1]+2.05), lo[2]+inset, hi[2]-inset
        c = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        faces = [((0,1,3,2),(-1,0,0)), ((4,6,7,5),(1,0,0)), ((0,4,5,1),(0,-1,0)), ((2,3,7,6),(0,1,0)), ((0,2,6,4),(0,0,-1)), ((1,5,7,3),(0,0,1))]
        positions, normals = [], []
        for (a, b, cc, d), n in faces:
            for q in (a, b, cc, a, cc, d): positions.append(c[q]); normals.append(n)
        prim = dict(attributes={'POSITION': add_vec3(positions, True), 'NORMAL': add_vec3(normals)}, material=brushed)
        link['children'].append(len(watch['nodes']))
        watch['nodes'].append(dict(name=link['name'] + ' back plate', mesh=len(watch['meshes'])))
        watch['meshes'].append(dict(primitives=[prim]))
add_link_backs()

def add_case_body():
    """The rectangular case had no flank between its back plate and the bezel: only the channel of side stones, so from
    the side or the back the case read as glass. A solid polished body inside the stone ring (head millimetres: side stones
    centred at ±19.26 and reaching in to 18.4; dial at z 5.9, back from z −1.85) closes it."""
    # satin, not mirror: a mirror-polished flank reflects the dark studio and reads as glass from the side and back
    polished = next(i for i, m in enumerate(watch['materials']) if m['name'] == 'Brushed silver steel')
    head = next(n for n in watch['nodes'] if n['name'] == 'Watch head')
    hx, hy, r, z0, z1, seg = 18.3, 18.3, 3.2, -1.6, 5.8, 10
    ring = []
    for cx, cy, a0 in ((hx-r, hy-r, 0), (-(hx-r), hy-r, 90), (-(hx-r), -(hy-r), 180), (hx-r, -(hy-r), 270)):
        for k in range(seg+1):
            a = math.radians(a0 + 90*k/seg); ring.append((cx+r*math.cos(a), cy+r*math.sin(a), math.cos(a), math.sin(a)))
    positions, normals = [], []
    for i in range(len(ring)):
        x0, y0, nx0, ny0 = ring[i]; x1, y1, nx1, ny1 = ring[(i+1) % len(ring)]
        for (x, y, nx, ny, z) in ((x0,y0,nx0,ny0,z0),(x1,y1,nx1,ny1,z0),(x1,y1,nx1,ny1,z1),(x0,y0,nx0,ny0,z0),(x1,y1,nx1,ny1,z1),(x0,y0,nx0,ny0,z1)):
            positions.append((x, y, z)); normals.append((nx, ny, 0))
        for z, n, (pa, pb) in ((z1, (0,0,1), ((x0,y0),(x1,y1))), (z0, (0,0,-1), ((x1,y1),(x0,y0)))):
            for p in ((0, 0), pa, pb): positions.append((*p, z)); normals.append(n)
    prim = dict(attributes={'POSITION': add_vec3(positions, True), 'NORMAL': add_vec3(normals)}, material=polished)
    head['children'].append(len(watch['nodes']))
    watch['nodes'].append(dict(name='Case body', mesh=len(watch['meshes'])))
    watch['meshes'].append(dict(primitives=[prim]))
add_case_body()

for node in gems:
    if node['name'].startswith('Pavé · bracelet '):
        # The six large stones occupy the centre of the link. Smaller pavé
        # covers the two exposed shoulders without bridging the moving links.
        packed = base64.b64decode(node['extras']['ames_pave_layout'])
        records = list(struct.iter_unpack('<8f', packed))
        for side in (-1, 1):
            for row in range(5):
                for col in range(5):
                    x = (col-2)*1.16 + (.18 if row%2 else -.18)
                    z = side*(2.72 + row*1.25)
                    records.append((x,1.36,z,0,0,0,1,1.10))
        node['extras']['ames_pave_layout'] = base64.b64encode(b''.join(struct.pack('<8f',*r) for r in records)).decode()
    pink = 'case side' in node['name'] or 'lugs' in node['name'] or ('bracelet ' in node['name'] and int(node['name'].split()[-1])%2==0)
    white = 'bezel' in node['name'] or 'Crown' in node['name'] or ('bracelet ' in node['name'] and int(node['name'].split()[-1])%3==0)
    colour = [1,1,1] if white else [0.96,0.34,0.51] if pink else [0.98,0.75,0.19]
    if 'ames_pave_layout' in node['extras']: add_beads(node)
    mesh = copy.deepcopy(watch['meshes'][node['mesh']])
    node['mesh'] = len(watch['meshes'])
    watch['meshes'].append(mesh)
    node['extras']['ames_gemstone_id'] = 'house-white-diamond' if white else 'house-pink-sapphire' if pink else 'house-yellow-sapphire'
    for prim in mesh['primitives']:
        m = copy.deepcopy(watch['materials'][prim['material']])
        m['name'] = node['extras']['ames_gemstone_id']
        m['extensions'] = {'KHR_materials_ior':{'ior':2.417 if white else 1.762},'KHR_materials_transmission':{'transmissionFactor':1},'KHR_materials_volume':{'thicknessFactor':1,'attenuationColor':colour}}
        prim['material'] = len(watch['materials'])
        watch['materials'].append(m)
watch['buffers'][0]['byteLength']=len(binary)
for ext in ('KHR_materials_ior','KHR_materials_volume','KHR_materials_transmission'):
    if ext not in watch['extensionsUsed']: watch['extensionsUsed'].append(ext)
# Set real diamond hour markers into the dial, their tables just under the hour hand (z 6.2): at z 6.58 they stood taller
# than the hands, up against the crystal (the owner, 21 Dec 2026: "the diamonds are on the glass of the watch").
head = next(n for n in watch['nodes'] if n['name']=='Watch head')
crown = next(n for n in watch['nodes'] if n['name']=='Crown diamond')
for hour in range(12):
    angle = hour*math.tau/12
    marker = copy.deepcopy(crown)
    marker.update(name=f'Dial diamond {hour or 12}',translation=[12.1*math.sin(angle),12.1*math.cos(angle),5.65],
                  rotation=[math.sqrt(.5),0,0,math.sqrt(.5)],scale=[.93,.78,.93])
    head['children'].append(len(watch['nodes']))
    watch['nodes'].append(marker)
save(folder/'watch-pink-yellow.glb',watch,binary)

for name, width in [('square', 1.19), ('slim', .81)]:
    head = next(n for n in watch['nodes'] if n['name'] == 'Watch head')
    head['scale'] = [width, 1, 1]
    save(folder/('watch-'+name+'.glb'), watch, binary)

# A radial case shares the selected watch's movement, dial texture and bracelet.
def round_case(doc, geometry, buffer_index):
    head = next(n for n in doc['nodes'] if n['name'] == 'Watch head')
    children = head['children']
    parts = {doc['nodes'][i]['name']: doc['nodes'][i] for i in children}
    def accessor(rows, kind):
        offset = len(geometry)
        for row in rows:
            geometry.extend(struct.pack('<'+'f'*len(row), *row))
        view = len(doc['bufferViews'])
        doc['bufferViews'].append(dict(buffer=buffer_index, byteOffset=offset, byteLength=len(geometry)-offset))
        index = len(doc['accessors'])
        doc['accessors'].append(dict(bufferView=view, componentType=5126, count=len(rows), type=kind,
                                     min=list(map(min,zip(*rows))), max=list(map(max,zip(*rows)))))
        return index
    def surface(name, radius, inner, depth):
        node = parts[name]
        pos, norm, uv = [], [], []
        def vertex(r, angle, z, side=False):
            x,y=math.cos(angle),math.sin(angle)
            pos.append((r*x,r*y,z)); norm.append((x,y,0) if side else (0,0,1))
            uv.append((.5+.5*r*x/radius,.5-.5*r*y/radius))
        for k in range(96):
            a,b=k*math.tau/96,(k+1)*math.tau/96
            for r,t in [(inner,a),(radius,a),(radius,b),(inner,a),(radius,b),(inner,b)]:
                vertex(r,t,0)
            if depth:
                for t,z in [(a,-depth),(b,-depth),(b,0),(a,-depth),(b,0),(a,0)]:
                    vertex(radius,t,z,True)
        primitive=doc['meshes'][node['mesh']]['primitives'][0]
        mesh=dict(primitives=[dict(material=primitive['material'],attributes=dict(
            POSITION=accessor(pos,'VEC3'),NORMAL=accessor(norm,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2')))])
        node['mesh']=len(doc['meshes']); doc['meshes'].append(mesh)
        node['scale']=[1,1,1]
    surface('Dial',14.5,0,0)
    surface('Watch glass',14.5,0,0)
    surface('Case and lugs',18.3,14.4,6)
    parts['Case and lugs']['translation']=[0,0,7.25]
    children[:]=[i for i in children if doc['nodes'][i]['name'] not in ('Pavé · bezel','Pavé · case side','Setting beads Pavé · bezel','Setting beads Pavé · case side','Case body')]
    for n in doc['nodes']:
        if n.get('name')=='Case body': n.pop('mesh',None)   # the round case has its own wall
    # The rectangular case contained the original lugs and winding crown.
    # Rebuild both interfaces around the circular case in head-local millimetres.
    metal = doc['meshes'][parts['Case and lugs']['mesh']]['primitives'][0]['material']
    def solid(name, outline, lower, upper, crown=False):
        positions, normals = [], []
        def triangle(a,b,c):
            u=[b[i]-a[i] for i in range(3)]
            v=[c[i]-a[i] for i in range(3)]
            n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
            mag=math.hypot(*n)
            positions.extend((a,b,c)); normals.extend([tuple(x/mag for x in n)]*3)
        top=[(*p,upper) for p in outline]; bottom=[(*p,lower) for p in outline]
        for i in range(1,len(top)-1):
            triangle(top[0],top[i],top[i+1]); triangle(bottom[0],bottom[i+1],bottom[i])
        for i in range(len(top)):
            j=(i+1)%len(top)
            triangle(bottom[i],bottom[j],top[j]); triangle(bottom[i],top[j],top[i])
        mesh=len(doc['meshes'])
        doc['meshes'].append(dict(primitives=[dict(material=metal,attributes=dict(POSITION=accessor(positions,'VEC3'),NORMAL=accessor(normals,'VEC3')))]))
        node=dict(name=name,mesh=mesh)
        if crown: node.update(rotation=[0,math.sqrt(.5),0,math.sqrt(.5)],translation=[0,0,3.8])
        children.append(len(doc['nodes']));doc['nodes'].append(node)
    for side in [-1,1]:
        # over the case the end link stops flush with the case back, so the back reads round; only its outer end
        # drops to the bracelet's links, which leave the case level with it (watch v10)
        inner=[(-10.6,13),(10.6,13),(10.6,19.4),(-10.6,19.4)]
        outer=[(-10.6,19.4),(10.6,19.4),(10.6,20.8),(8.5,24.7),(-8.5,24.7),(-10.6,20.8)]
        solid('Integrated bracelet end link '+str(side),[(x*side,y*side) for x,y in inner],.9,7.1)
        solid('Integrated bracelet end link foot '+str(side),[(x*side,y*side) for x,y in outer],-3.0,7.1)
    rim=[(2.0*math.cos(k*math.tau/48),2.0*math.sin(k*math.tau/48)) for k in range(48)]
    solid('Winding crown',rim,17.6,20.7,True)
    parts['Crown diamond']['translation']=[20.9,0,3.8]
    # the back meets the case wall (r 18.3, from z 1.25): no open ring to see into the case
    disc=[(18.25*math.cos(k*math.tau/96),18.25*math.sin(k*math.tau/96)) for k in range(96)]
    solid('Circular caseback',disc,.9,1.5)
    # A screw-down case back, not a flat plate (Dec 2026 audit): a satin centre standing proud of the polished rim,
    # six notches for the case-back key, and three fine engraved rings across the centre.
    # the satin steel: 'Brushed silver steel' in the shapes, 'Brushed white gold | ...' in the per-stone samples
    satin = next(i for i, m in enumerate(doc['materials']) if 'brushed' in m.get('name', '').lower())
    def annulus(name, r_in, r_out, lower, upper, material, steps=96):
        positions, normals = [], []
        for k in range(steps):
            a, b = k*math.tau/steps, (k+1)*math.tau/steps
            ca, sa, cb, sb = math.cos(a), math.sin(a), math.cos(b), math.sin(b)
            P = lambda r, c, s_, z: (r*c, r*s_, z)
            quads = [  # bottom face (facing -z), outer wall, inner wall
                ((P(r_in,ca,sa,lower), P(r_out,cb,sb,lower), P(r_out,ca,sa,lower), P(r_in,ca,sa,lower), P(r_in,cb,sb,lower), P(r_out,cb,sb,lower)), [(0,0,-1)]*6),
                ((P(r_out,ca,sa,lower), P(r_out,cb,sb,lower), P(r_out,cb,sb,upper), P(r_out,ca,sa,lower), P(r_out,cb,sb,upper), P(r_out,ca,sa,upper)), [(ca,sa,0),(cb,sb,0),(cb,sb,0),(ca,sa,0),(cb,sb,0),(ca,sa,0)]),
            ]
            if r_in > 0:
                quads.append(((P(r_in,ca,sa,lower), P(r_in,cb,sb,upper), P(r_in,cb,sb,lower), P(r_in,ca,sa,lower), P(r_in,ca,sa,upper), P(r_in,cb,sb,upper)), [(-ca,-sa,0),(-cb,-sb,0),(-cb,-sb,0),(-ca,-sa,0),(-ca,-sa,0),(-cb,-sb,0)]))
            for pts, ns in quads: positions.extend(pts); normals.extend(ns)
        mesh = len(doc['meshes'])
        doc['meshes'].append(dict(primitives=[dict(material=material, attributes=dict(POSITION=accessor(positions,'VEC3'), NORMAL=accessor(normals,'VEC3')))]))
        children.append(len(doc['nodes'])); doc['nodes'].append(dict(name=name, mesh=mesh))
    annulus('Case back centre', 0, 14.6, .25, 1.0, satin)
    for r in (5.2, 9.0, 12.4):
        annulus(f'Case back engraving {r}', r - .12, r + .12, .17, .3, metal, 128)
    for k in range(6):
        a = k*math.tau/6 + math.tau/12
        cx, cy, t = 15.55*math.cos(a), 15.55*math.sin(a), a + math.pi/2
        notch = [(cx + dx*math.cos(t) - dy*math.sin(t), cy + dx*math.sin(t) + dy*math.cos(t)) for dx, dy in ((-1.1,-.45),(1.1,-.45),(1.1,.45),(-1.1,.45))]
        solid(f'Case back notch {k}', notch, .55, 1.0)
    for k in range(64):
        a=k*math.tau/64
        gem=copy.deepcopy(parts['Dial diamond 12'])
        gem.update(name=f'Round bezel diamond {k}',translation=[16.4*math.cos(a),16.4*math.sin(a),7.55])
        children.append(len(doc['nodes']));doc['nodes'].append(gem)

watch_dir=base/'ames-iced-watch/web'
doc,payload=read(watch_dir/'watch-pink-yellow.glb')
geometry=bytearray(payload)
round_case(doc,geometry,0)
doc['buffers'][0]['byteLength']=len(geometry)
save(watch_dir/'watch-round.glb',doc,bytes(geometry))
samples=base/'jewellery-samples'
for sample in samples.glob('stone-*-watch.gltf'):
    doc=json.loads(sample.read_text())
    geometry=bytearray()
    round_case(doc,geometry,len(doc['buffers']))
    doc['buffers'].append(dict(uri='watch-round.bin',byteLength=len(geometry)))
    (samples/'watch-round.bin').write_bytes(geometry)
    sample.with_name(sample.stem+'-round.gltf').write_text(json.dumps(doc,separators=(',',':')))
