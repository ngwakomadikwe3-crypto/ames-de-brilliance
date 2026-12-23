# SPDX-License-Identifier: GPL-3.0-or-later
"""Order templates. A piece is rebuilt from its order spec (a dict / JSON), never edited by hand: change the size,
stone, prongs or metal in the spec and build again. Stones, prongs and seats come from JewelCraft; shanks, galleries,
halos, bails and signet faces are swept from absolute-mm profiles, so nothing stretches between sizes.

Metal parts are unioned and the seats cut with live Boolean modifiers (Manifold solver, Exact on older Blender) on one "Metal" object, so the
.blend stays editable; checks and exports read the evaluated result."""

import math

import bpy
from mathutils import Matrix, Vector

from . import geom, jc
from .rules import Rules, uk_to_inner_diameter

# Blender 4.5+ has the Manifold solver: watertight output from watertight inputs, and much faster than Exact.
SOLVER = 'MANIFOLD' if 'MANIFOLD' in {i.identifier for i in bpy.types.BooleanModifier.bl_rna.properties['solver'].enum_items} else 'EXACT'

DEFAULTS = {
    'piece': 'solitaire',
    'size': 'N',
    'metal': 'Yellow Gold 18K',
    'stone': {'cut': 'ROUND', 'stone': 'DIAMOND', 'size': 6.5},
    'prongs': {'count': 4, 'tip': 'claw'},
    'shank': {'style': 'comfort', 'width': [2.0, 2.4], 'thickness': [1.5, 1.8]},
    'halo': {'melee': 1.3},
    'pave': {'melee': 1.3, 'arc_deg': 120},
    'signet': {'face': 'oval', 'length': 14.0, 'width': 12.0, 'height': 2.4, 'hollow': True, 'engrave': ''},
    'pendant': {'bail_inner': 3.0, 'wire': 1.1},
    'stud': {'post_d': 0.8, 'post_len': 10.0},
}


def merged(spec):
    out = {k: (dict(v) if isinstance(v, dict) else v) for k, v in DEFAULTS.items()}
    for k, v in (spec or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k].update(v)
        else:
            out[k] = v
    return out


class Build:
    def __init__(self, spec):
        self.spec = merged(spec)
        self.rules = Rules(self.spec['metal'])
        self.notes = []
        root = geom.collection('AMES Order', clear=True)
        self.c_parts = geom.collection('Metal parts', root)
        self.c_cut = geom.collection('Seat cutters', root)
        self.c_gems = geom.collection('Gems', root)
        self.c_out = geom.collection('Piece', root)
        self.root = root
        self.gems = []
        self.metal = None
        self.inner_d = None
        self.sprue_at = None
        self.soft_zones = []        # (test(point) -> bool, label): thin spots here are by design, reported as notes

    # ---- shared parts ------------------------------------------------------------------------------------------
    def shank(self, width=None, thickness=None):
        sp = self.spec['shank']
        self.inner_d = uk_to_inner_diameter(self.spec['size'])
        w = list(width or sp['width']); t = list(thickness or sp['thickness'])
        r = self.rules
        if min(t) < r.shank_min_thickness:
            self.notes.append(f'shank thickness raised to {r.shank_min_thickness} mm (caster minimum)')
            t = [max(x, r.shank_min_thickness) for x in t]
        if min(w) < r.shank_min_width:
            self.notes.append(f'shank width raised to {r.shank_min_width} mm (caster minimum)')
            w = [max(x, r.shank_min_width) for x in w]
        self.shank_w, self.shank_t = w, t
        ob = geom.shank('Shank', self.c_parts, self.inner_d, sp.get('style', 'comfort'), tuple(w), tuple(t))
        self.sprue_at = Vector((0, 0, -self.inner_d / 2 - t[0]))   # 6 o'clock, outside
        return ob

    def head(self, center, axis=Vector((0, 0, 1)), base_depth=None, stone=None, prongs=None, rails=True, land=False,
             length_dir=Vector((0, 1, 0)), base='ring', follow_shank=False, leg_y_min=0.0, name='Centre stone',
             upper_rail=True):
        """Centre stone in claw prongs with a two-rail gallery. center: the girdle centre; axis: table direction;
        base_depth: how far below the girdle the prongs reach. land=True (rings): the prongs stop in the lower rail and
        legs curve in to land on the shank inside its width, as a cathedral basket, instead of hanging past its edges."""
        st = stone or self.spec['stone']; pr = prongs or self.spec['prongs']
        m = geom.frame_from(center, axis, length_dir)   # a fancy cut's length runs along length_dir (rings: the finger)
        g = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 6.5)), st.get('width'),
                   matrix=m, collection=self.c_gems, name=name)
        self.gems.append(g)
        crown, pav = jc.gem_z(g)
        dims = jc.gem_dims(g)
        n = int(pr.get('count', 4))
        wire = max(self.rules.min_wall, 0.85)
        rail_z = [-(pav * 0.35), -(pav * 0.82)]               # below the girdle (local)
        if land:
            base = 'shank'
        # every head now ends its prongs inside the base ring (no cut-off prong ends anywhere): rings carry basket legs
        # down to the shank, studs carry them to a solder pad, pendants stop at the ring
        depth = -rail_z[1]                                     # prongs end at the base ring's centre, buried in it
        tip = pr.get('tip', 'claw')
        rounded = st.get('cut', 'ROUND') in ('ROUND', 'OVAL')
        pos = (45.0 if n == 4 else 30.0) if rounded else None          # fancy cuts: JewelCraft's corner placement
        layout_own = st.get('cut', 'ROUND') in ('ROUND', 'OVAL', 'PRINCESS', 'CUSHION', 'ASSCHER', 'RADIANT', 'SQUARE', 'OCTAGON', 'MARQUISE')
        if not layout_own:
            self.notes.append(f"{st.get('cut', '').title()}: prong layout from JewelCraft's preset for the shape (the order's count applies to round, oval, marquise and square-ish cuts)")
        # render geometry (the app): the claws as the setter leaves them, leaning in over the girdle with domed tips, like
        # RhinoArtisan's render mode; the casting keeps them straight and tall for the setter to fold over
        render = bool(self.spec.get('render'))
        # set claws (render): Rohrbach's claws are thicker at the tip than at the base and end low on the crown, the tip a
        # small dome resting over the bezel facets, not a pin standing above the table
        z1_cast = max(0.15 * dims.y, self.rules.prong_tip_min)
        z1_set = max(0.45, crown * 0.6)
        new, props = jc.prongs(g, self.rules, number=n if layout_own else None, z2=depth, position_deg=pos, intersection=(38.0 if render else 30.0) if rounded else None,
                               bump_scale=0.75 if render else (0.5 if tip == 'claw' else 0.85),
                               taper=-0.12 if render else (0.15 if tip == 'claw' else 0.0),
                               alignment=(10.0 if base == 'shank' else 3.0) if render else None,   # long pendant/stud claws lean less
                               z1_scale=(z1_set / z1_cast) if render else 1.0,
                               diameter_scale=0.82 if render else 1.0,   # set claws are filed slimmer than cast wire
                               collection=self.c_parts)
        d = props['diameter']
        self.prong_d = d
        set_head = render and base == 'shank'
        if set_head:
            return self.set_head(g, m, axis, new, dims, crown, pav, rail_z, wire, upper_rail, follow_shank, leg_y_min)
        if rounded:                                       # put every prong on the stone's real outline
            snap_prongs_to_outline(new, m, dims.x / 2, dims.y / 2, d)
        centres = prong_centres(new, m)
        rx = dims.x / 2 + d * 0.2
        ry = dims.y / 2 + d * 0.2
        elliptic = st.get('cut', 'ROUND') in ('ROUND', 'OVAL') or len(centres) < 3
        if elliptic and centres:                           # fit the rail ellipse through the prongs JewelCraft placed
            k = sum(math.sqrt((x / rx) ** 2 + (y / ry) ** 2) for x, y in centres) / len(centres)
            rx, ry = rx * k, ry * k
        # the two rails never graze: at least 0.35 mm clear between them, the upper one at least 0.35 mm under the girdle;
        # on shallow stones where that does not fit there is one rail (the base)
        # the base ring: wide enough to bury each prong end (0.25 mm all round) but low and flat-oval, not a fat tube
        base_rv = max(wire / 2, 0.45 * d + 0.12)
        gap = base_rv + wire / 2 + 0.35
        top_limit = -(wire / 2 + 0.35)
        if rail_z[1] + gap <= top_limit:
            rail_z[0] = min(max(rail_z[0], rail_z[1] + gap), top_limit)
            rail_list = [(0, rail_z[0]), (1, rail_z[1])] if upper_rail else [(1, rail_z[1])]
        else:
            rail_list = [(1, rail_z[1])]
        self.rail_paths = []
        if rails:
            for k, z in rail_list:
                # on rings the lower rail is the head's base ring: thicker than the prongs, so the prong ends and the
                # basket legs both start inside it (no exposed prong end, no lip beside the leg)
                is_base = k == 1
                w = d + 0.5 if is_base else (wire if not render else 0.62)   # base ring: 0.25 mm all round each prong end; set: a fine upper belt
                if render and is_base:                         # render geometry: a slim round rail, as in a RhinoArtisan basket
                    w = d * 0.95 if not follow_shank else d + 0.15   # heads off 12 o'clock: a little fuller (steeper legs)
                if elliptic:                                   # on the prong line, so prong ends and leg starts are buried
                    path = [m @ q for q in geom.circle_path(Vector((0, 0, z)), rx, Vector((0, 0, 1)), rx=rx, ry=ry)]
                else:                                          # corner prongs: the rail runs through them
                    path = [m @ q for q in rounded_loop(centres, z, w / 2 + 0.4)]
                geom.sweep(f'Gallery rail {k + 1}', self.c_parts, path, w / 2, closed=True,
                           radius_up=(base_rv if not render else None) if is_base else None, up=axis)
                self.rail_paths.append((k, w, path))
                if is_base:
                    self.base_ring = (rx, ry, (m @ Vector((0, 0, z))).z, w)
        if base == 'pad':
            # a stud's basket: legs from the base ring down and in to a solder pad under the culet (the post is soldered
            # to the pad, not cast)
            pad_t, pad_r = 1.0, 1.0
            zp = -(pav + 0.45 + pad_t / 2)
            self.pad_bottom = m @ Vector((0, 0, zp - pad_t / 2))
            geom.cylinder('Solder pad', self.c_parts, m @ Vector((0, 0, zp + pad_t / 2)), m @ Vector((0, 0, zp - pad_t / 2)), pad_r * 2)
            for k, (px, py) in enumerate(centres):
                top = m @ Vector((px, py, rail_z[1]))
                bottom = m @ Vector((px * 0.22, py * 0.22, zp))
                geom.sweep(f'Basket leg {k + 1}', self.c_parts, [top.lerp(bottom, i / 6) for i in range(7)], d / 2 * 0.94)
        if base == 'shank':
            r_top = geom.shank_surface(self.inner_d, self.shank_t, 0.0)
            half_w = self.shank_w[1] / 2
            sink = 0.5 * self.shank_t[1]
            for k, (px, py) in enumerate(centres):
                # straight from inside the base ring at the prong down and in to the shank: no bend, so the leg can
                # never fold into itself; it lands inside the shank's width
                top = m @ Vector((px, py, rail_z[1]))
                tw = m @ Vector((px * 0.45, py * 0.45, 0))
                ly = math.copysign(min(abs(tw.y), max(0.0, half_w - d / 2 - 0.15)), tw.y)
                if leg_y_min:                                  # a split shank: each leg lands on an arm, not in the slot
                    ly = math.copysign(min(max(abs(ly), leg_y_min), max(leg_y_min, half_w - d / 2 - 0.15)), tw.y or 1.0)
                if follow_shank:                               # a head off 12 o'clock: land on the band where it is
                    ang = math.asin(max(-0.95, min(0.95, tw.x / r_top)))
                    f = (1 + math.cos(ang)) / 2                # the band is narrower there
                    hw_here = (self.shank_w[0] + (self.shank_w[1] - self.shank_w[0]) * f) / 2
                    ly = math.copysign(min(abs(ly), max(0.0, hw_here - d / 2 - 0.15)), ly or 1.0)
                    zs = geom.shank_surface(self.inner_d, self.shank_t, ang) * math.cos(ang)
                    bottom = Vector((tw.x, ly, zs - sink))
                else:
                    bottom = Vector((tw.x, ly, r_top - sink))
                path = [top.lerp(bottom, i / 6) for i in range(7)]
                geom.sweep(f'Basket leg {k + 1}', self.c_parts, path, d / 2 * 0.94)   # never coaxial with the prong
        # the gallery is open underneath, so no light hole: JewelCraft's default hole runs 2x the stone depth below the
        # girdle and would slice the shank or the halo frame
        if rounded:
            jc.cutters([g], self.rules, hole=False, collection=self.c_cut)
            # the seat notch leaves sharp lips on each prong at the girdle (the setter recuts the seat): thin samples
            # there are reported as notes; anything else on the head stays strict
            inv = m.inverted(); a_, b_ = dims.x / 2, dims.y / 2
            def at_notch(p, inv=inv, a_=a_, b_=b_, d=d, crown=crown):
                q = inv @ p
                if not (-0.6 <= q.z <= crown + 0.6):
                    return False
                th = math.atan2(q.y, q.x)
                edge = a_ * b_ / math.sqrt((b_ * math.cos(th)) ** 2 + (a_ * math.sin(th)) ** 2)
                return edge - 0.3 <= math.hypot(q.x, q.y) <= edge + d + 0.1
            self.soft_zones.append((at_notch, 'the lips of the prong seat notches (the setter recuts the seats)'))
        else:
            # square-ish cuts: JewelCraft places the claws just outside the corners (negative intersection) so the stone
            # drops in; a CAD notch there would meet the claw almost tangentially and leave paper-thin walls. The claws
            # stay whole and the setter burrs the seats at the bench, as is usual for fancy shapes.
            self.notes.append(f"{st.get('cut', '').title()} claws left whole: the setter cuts the seats at the bench")
        self.base_z = (m @ Vector((0, 0, rail_z[1]))).z
        self.claw_reach = max(math.hypot(x, y) for x, y in centres) + d / 2 if centres else max(rx, ry) + d / 2
        self.prong_world = [m @ Vector((x, y, 0)) for x, y in centres]
        self.head_axis = axis.normalized()
        return g, d

    def set_head(self, g, m, axis, jc_prongs, dims, crown, pav, rail_z, wire, upper_rail, follow_shank, leg_y_min):
        """The head as it leaves the setter's bench (the app; a casting keeps its straight wires): claws that grow out of
        a small base ring, open like a tulip round the pavilion, grip the girdle and are drawn down to a fine rounded
        tip over the crown (owner's ring audit, 23 Dec 2026: the claws read as pins with balls on)."""
        from mathutils.bvhtree import BVHTree
        import bmesh
        bpy.context.view_layer.update()
        corners = prong_centres(jc_prongs, m)
        for o in jc_prongs:
            bpy.data.objects.remove(o, do_unlink=True)
        inv = m.inverted() @ g.matrix_world
        bm = bmesh.new(); bm.from_mesh(g.data); bm.transform(inv); tree = BVHTree.FromBMesh(bm); bm.free()
        big = max(dims.x, dims.y)
        rho = min(0.46, max(0.27, 0.066 * min(dims.x, dims.y)))
        zb = rail_z[1]
        def edge(u):                                       # the girdle in this direction, on the stone's real outline
            hit = tree.ray_cast(Vector((u.x * big, u.y * big, -0.01)), Vector((-u.x, -u.y, 0)))[0]
            return math.hypot(hit.x, hit.y) if hit else big / 2
        def top(r, u):
            hit = tree.ray_cast(Vector((u.x * r, u.y * r, crown + 2)), Vector((0, 0, -1)))[0]
            return hit.z if hit else 0.0
        dirs = [Vector((x, y, 0)).normalized() for x, y in corners]
        small = min(dims.x, dims.y) / 2
        spread = lambda re, z: (0.60 * re) + (re + rho * 0.45 - 0.60 * re) * math.sin(min(1.0, (z - zb) / (-0.12 - zb)) * math.pi / 2) ** 0.9
        for k, u in enumerate(dirs):
            re = edge(u); rg = re + rho * 0.45
            rt = re - max(0.55, 0.2 * small)                 # the tip rests this far in over the crown
            zt = top(rt, u) + rho * 0.34; zs = top(re - 0.12, u)
            pts, rad = [], []
            for i in range(13):                            # up round the pavilion
                z = zb + (-0.12 - zb) * i / 12
                pts.append((spread(re, z), z)); rad.append(rho * (0.84 + 0.16 * i / 12))
            p0, p1, p2 = (rg, -0.12), (rg + rho * 0.02, zs + rho * 0.95), (rt, zt)
            for i in range(1, 13):                         # and over the girdle, drawn down to the tip
                s_ = i / 12
                pts.append(tuple(a * (1 - s_) ** 2 + 2 * c * s_ * (1 - s_) + e * s_ * s_ for a, c, e in zip(p0, p1, p2)))
                rad.append(rho * (1 - 0.46 * s_ ** 1.3))
            geom.taper_sweep(f'Claw {k + 1}', self.c_parts, [m @ Vector((u.x * r, u.y * r, z)) for r, z in pts], rad)
        rounded = g['gem']['cut'] in ('ROUND', 'OVAL') if 'gem' in g else True
        def loop(z, r_w):
            if rounded:
                ex = spread(small, z) - small
                return [m @ q for q in geom.circle_path(Vector((0, 0, z)), 1, Vector((0, 0, 1)), rx=dims.x / 2 * (0.6 if z == zb else 1) + (0 if z == zb else ex),
                                                        ry=dims.y / 2 * (0.6 if z == zb else 1) + (0 if z == zb else ex))]
            return [m @ q for q in rounded_loop([(u.x * spread(edge(u), z), u.y * spread(edge(u), z)) for u in dirs], z, r_w + 0.4)]
        geom.sweep('Gallery rail 2', self.c_parts, loop(zb, rho), rho * 0.92, closed=True, radius_up=rho * 0.8, up=axis)
        if upper_rail and pav > 1.5:
            geom.sweep('Gallery rail 1', self.c_parts, loop(-pav * 0.36, 0.26), 0.26, closed=True, up=axis)
        r_top = geom.shank_surface(self.inner_d, self.shank_t, 0.0); half_w = self.shank_w[1] / 2; sink = 0.5 * self.shank_t[1]
        for k, u in enumerate(dirs):                       # short feet, flaring into the band
            r0 = 0.6 * edge(u); a = m @ Vector((u.x * r0, u.y * r0, zb)); tw = m @ Vector((u.x * r0 * 0.92, u.y * r0 * 0.92, 0))
            lim = max(0.0, half_w - rho - 0.12); ang = 0.0
            if follow_shank:
                ang = math.asin(max(-0.95, min(0.95, tw.x / r_top))); f = (1 + math.cos(ang)) / 2
                lim = max(0.0, (self.shank_w[0] + (self.shank_w[1] - self.shank_w[0]) * f) / 2 - rho - 0.12)
            ly = min(abs(tw.y), lim)
            if leg_y_min:
                ly = max(ly, leg_y_min)
            zs = geom.shank_surface(self.inner_d, self.shank_t, ang) * math.cos(ang) if follow_shank else math.sqrt(max(1.0, r_top ** 2 - tw.x ** 2))
            foot = Vector((tw.x, math.copysign(ly, tw.y or 1.0), zs - sink))
            geom.taper_sweep(f'Basket foot {k + 1}', self.c_parts, [a.lerp(foot, i / 8) for i in range(9)],
                             [rho * (0.84 + 0.3 * (i / 8) ** 2) for i in range(9)], round_end=False)
        # the stone's own shape is taken out of the claws, so each grips it with no gap and no metal inside the stone
        seat = bpy.data.objects.new('Stone seat', g.data.copy()); seat.matrix_world = g.matrix_world.copy(); seat.scale = seat.scale * 0.992
        self.c_cut.objects.link(seat)
        self.base_ring = (dims.x * 0.3, dims.y * 0.3, (m @ Vector((0, 0, zb))).z, rho * 1.8)
        self.base_z = self.base_ring[2]
        self.prong_d = d = rho * 2
        self.claw_reach = max(edge(u) for u in dirs) + rho * 1.5
        self.prong_world = [m @ (u * (edge(u) + rho * 0.45)) for u in dirs]
        self.head_axis = axis.normalized()
        self.soft_zones.append((lambda p, c=m.translation.copy(), r=self.claw_reach + 0.4, h=pav + 1.0: (p - c).length < max(r, h) + 0.6, 'the finished head (claws drawn to fine tips; the casting keeps full wires)'))
        return g, d

    def melee_ring(self, center, radius, melee, axis=Vector((0, 0, 1)), z=0.0, name='Halo', phase=0.0):
        """Melee round brilliants evenly round a circle with the caster's girdle-to-girdle spacing, set in shared
        beads with JewelCraft seats."""
        n = max(6, int(math.floor(math.tau * radius / (melee + self.rules.gem_spacing))))
        gems = []
        m = geom.frame_from(center, axis)
        for i in range(n):
            a = math.tau * (i + phase) / n               # phase 0.5: a gap between stones on the x axis
            p = m @ Vector((radius * math.cos(a), radius * math.sin(a), z))
            g = jc.gem('ROUND', 'DIAMOND', melee, matrix=geom.frame_from(p, axis), collection=self.c_gems, name=f'{name} stone {i + 1}')
            gems.append(g)
        self.gems += gems
        jc.beads(gems, self.rules, collection=self.c_parts, render=bool(self.spec.get('render')))
        jc.cutters(gems, self.rules, hole=True, collection=self.c_cut)
        return gems

    def pave_on_shank(self, melee, arc_deg, clear=0.0, from_deg=None):
        """One row of melee along the top of the shank, centred on 12 o'clock (arc_deg = 360 for an eternity).
        clear (mm): leave the top free for that half-width each side, for a head (pavé shoulders)."""
        r = self.rules
        need_w = melee + 2 * r.metal_between_seats
        if min(self.shank_w) < need_w:
            self.notes.append(f'shank width must be at least {need_w:.2f} mm for {melee} mm pavé')
        R_out = lambda a: geom.shank_surface(self.inner_d, self.shank_t, a)
        crown = melee * 0.17
        R_gem = lambda a: R_out(a) - crown - 0.05          # the girdles' circle at angle a (thinner toward 6 o'clock)
        pitch = melee + r.gem_spacing + 0.02
        half = math.radians(min(arc_deg, 359.0)) / 2
        if arc_deg >= 359:                                  # eternity: even spacing at the thinnest radius
            k = int(math.tau * R_gem(math.pi) // pitch); step = math.tau / k; angles = [i * step for i in range(k)]
        else:                                               # walk out from 12 o'clock, each step at the local radius
            right = [0.0]
            while True:
                a = right[-1] + pitch / R_gem(right[-1])
                if a > half:
                    break
                right.append(a)
            angles = [-x for x in reversed(right[1:])] + right
            if clear:                                       # shoulders: start beside the head, keep the spacing
                a0 = math.asin(min(0.95, (clear + melee / 2) / R_gem(0.0)))
                angles = [a for a in angles if abs(a) >= a0 - 1e-9]
            if from_deg is not None:                        # beyond a cathedral arch's foot
                angles = [a for a in angles if abs(a) >= math.radians(from_deg)]
        gems = []
        for i, a in enumerate(angles):
            d = Vector((math.sin(a), 0, math.cos(a)))
            p = d * (R_out(a) - crown - 0.05)                  # table just proud of the metal
            gems.append(jc.gem('ROUND', 'DIAMOND', melee, matrix=geom.frame_from(p, d), collection=self.c_gems, name=f'Pavé stone {i + 1}'))
        self.gems += gems
        jc.beads(gems, self.rules, collection=self.c_parts, render=bool(self.spec.get('render')))
        # light holes right through to the inside of the ring: a hole that stops short leaves a thin skin over the finger
        jc.cutters(gems, self.rules, hole=True, collection=self.c_cut, hole_depth=max(self.shank_t) + 3.0)
        if self.spec.get('render') and angles:              # bright-cut pavé: a polished V-groove along each side
            step = pitch / R_gem(0.0)
            groups, cur = [], [angles[0]]
            for a in angles[1:]:
                if a - cur[-1] > step * 1.6:
                    groups.append(cur); cur = []
                cur.append(a)
            groups.append(cur)
            full = arc_deg >= 359
            for grp in groups:
                a0, a1 = (0.0, math.tau) if full else (grp[0] - step * 0.55, grp[-1] + step * 0.55)
                nseg = max(8, int(abs(a1 - a0) / math.radians(2)))
                for side in (1, -1):
                    path = [Vector((math.sin(a) * (R_out(a) + 0.1), side * (melee / 2 + 0.18), math.cos(a) * (R_out(a) + 0.1)))
                            for a in (a0 + (a1 - a0) * i / nseg for i in range(nseg + (0 if full else 1)))]
                    geom.sweep('Bright cut', self.c_cut, path, 0.26, closed=full)
        return gems

    def bright_cut_ring(self, center, radius, melee, z_top, axis=Vector((0, 0, 1))):
        """Render geometry: polished grooves just inside and outside a ring of melee (a halo), cut into its top."""
        if not self.spec.get('render'):
            return
        m = geom.frame_from(center, axis)
        for r in (radius - melee / 2 - 0.18, radius + melee / 2 + 0.18):
            path = [m @ q for q in geom.circle_path(Vector((0, 0, z_top + 0.1)), r, Vector((0, 0, 1)))]
            geom.sweep('Bright cut', self.c_cut, path, 0.24, closed=True)

    # ---- the metal: union the parts, cut the seats (live modifiers) -------------------------------------------
    def combine(self):
        import bmesh
        for o in [o for o in self.c_parts.all_objects if o.type == 'MESH']:
            # JewelCraft's prong caps can carry near-duplicate pole points (0.0001 mm apart): weld them in each part
            # before the Booleans, or they surface as an open edge in the STL where a prong end is exposed
            bm = bmesh.new(); bm.from_mesh(o.data)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(o.data); bm.free()
            split_islands(o)                      # JewelCraft prongs/beads are overlapping shells (body + tip)
        parts = [o for o in self.c_parts.all_objects if o.type == 'MESH']
        if not parts:
            raise RuntimeError('No metal parts were built.')
        base = parts[0]
        me = base.data.copy()
        metal = bpy.data.objects.new('Metal', me)
        metal.matrix_world = base.matrix_world.copy()
        self.c_out.objects.link(metal)
        others = geom.collection('Metal parts (union)', self.root)
        for o in parts[1:]:
            others.objects.link(o)
        for o in parts[1:]:                       # one live Boolean per part: each union sees the result so far
            u = metal.modifiers.new(f'Union {o.name}', 'BOOLEAN')
            u.operation = 'UNION'; u.operand_type = 'OBJECT'; u.object = o; u.solver = SOLVER
        cutters = [o for o in self.c_cut.all_objects if o.type == 'MESH']
        for o in cutters:
            d = metal.modifiers.new(f'Cut {o.name}', 'BOOLEAN')
            d.operation = 'DIFFERENCE'; d.operand_type = 'OBJECT'; d.object = o; d.solver = SOLVER
        for c in (self.c_parts, self.c_cut, others):
            c.hide_render = True
            for o in c.all_objects:
                o.hide_set(True) if o.name in bpy.context.view_layer.objects else None
        base.hide_render = True
        self.metal = metal
        metal['ames_order'] = repr(self.spec)
        dress(self)
        return metal


def prong_centres(prong_objs, gem_matrix):
    """Where JewelCraft actually put each prong, as (x, y) in the stone's frame (local mm). Round/oval stones get prongs
    on an ellipse; princess, cushion and other square-ish cuts get them at the corners, so rails and legs must follow
    these points rather than assume a shape."""
    import bmesh
    bpy.context.view_layer.update()                     # JewelCraft just made them: refresh their world matrices
    inv = gem_matrix.inverted()
    pts = []
    for o in prong_objs:
        if o.type != 'MESH':
            continue
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
        seen = set()
        for v in bm.verts:
            if v.index in seen:
                continue
            st, g = [v], []
            seen.add(v.index)
            while st:
                x = st.pop(); g.append(inv @ (o.matrix_world @ x.co))
                for e in x.link_edges:
                    y = e.other_vert(x)
                    if y.index not in seen:
                        seen.add(y.index); st.append(y)
            c = sum(g, Vector()) / len(g)
            pts.append((c.x, c.y))
        bm.free()
    merged = []                                         # a prong body and its tip are two shells on one axis
    for x, y in pts:
        for m in merged:
            if (m[0] - x) ** 2 + (m[1] - y) ** 2 < 0.25:
                break
        else:
            merged.append((x, y))
    merged.sort(key=lambda q: math.atan2(q[1], q[0]))
    return merged


def snap_prongs_to_outline(prong_objs, gem_matrix, a, b, d, overlap=0.3):
    """Slide each JewelCraft prong (body + tip shells) along its own radius so it overlaps the stone's elliptical
    girdle by `overlap` of its diameter. JewelCraft spaces prongs on a circle, which works for four prongs but leaves
    the side prongs of a six-prong oval standing off the stone."""
    import bmesh
    bpy.context.view_layer.update()
    for o in prong_objs:
        if o.type != 'MESH':
            continue
        mw, mw_inv = o.matrix_world.copy(), o.matrix_world.inverted()
        to_s, from_s = gem_matrix.inverted() @ mw, mw_inv @ gem_matrix
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
        seen = set(); groups = []
        for v in bm.verts:
            if v.index in seen:
                continue
            st, g = [v], []
            seen.add(v.index)
            while st:
                x = st.pop(); g.append(x)
                for e in x.link_edges:
                    y = e.other_vert(x)
                    if y.index not in seen:
                        seen.add(y.index); st.append(y)
            groups.append(g)
        cents = [sum(((to_s @ v.co) for v in g), Vector()) / len(g) for g in groups]
        for g, c in zip(groups, cents):
            th = math.atan2(c.y, c.x)
            r_edge = a * b / math.sqrt((b * math.cos(th)) ** 2 + (a * math.sin(th)) ** 2)
            r_new = r_edge + d * (0.5 - overlap)
            r_old = math.hypot(c.x, c.y)
            if r_old < 1e-6:
                continue
            delta = Vector((math.cos(th) * (r_new - r_old), math.sin(th) * (r_new - r_old), 0))
            for v in g:
                v.co = from_s @ ((to_s @ v.co) + delta)
        bm.to_mesh(o.data); bm.free()
        o.data.update()


def rounded_loop(points, z, r_min, n=10):
    """Rounded loop whose corner arcs still pass through the given points (the prong centres): each corner is pushed
    out by exactly what the rounding pulls in, so a prong standing on a corner stays buried in the rail."""
    P = [Vector((x, y, 0)) for x, y in points]
    k = len(P)
    if k < 3:
        return _rounded_loop(points, z, r_min, n)
    moved = []
    for i in range(k):
        a, b, c = P[i - 1], P[i], P[(i + 1) % k]
        u, v = (a - b), (c - b)
        if u.length < 1e-6 or v.length < 1e-6:
            moved.append(b); continue
        la, lc = u.length, v.length
        u.normalize(); v.normalize()
        ang = math.acos(max(-1.0, min(1.0, u.dot(v))))
        t = min(r_min / max(math.tan(ang / 2), 1e-3), 0.45 * la, 0.45 * lc)
        inward = (u + v)
        if inward.length < 1e-6:
            moved.append(b); continue
        moved.append(b - inward.normalized() * (0.5 * t * math.cos(ang / 2)))   # the arc's midpoint lands on b
    return _rounded_loop([(q.x, q.y) for q in moved], z, r_min, n)


def _rounded_loop(points, z, r_min, n=10):
    """A closed loop round the prong centres with every corner rounded to at least r_min (so a thick wire swept along
    it can never fold into itself at a sharp pear or heart tip). Corners are cut tangentially and joined with a
    quadratic arc; straight runs stay straight."""
    P = [Vector((x, y, 0)) for x, y in points]
    k = len(P)
    out = []
    for i in range(k):
        a, b, c = P[i - 1], P[i], P[(i + 1) % k]
        u, v = (a - b), (c - b)
        la, lc = u.length, v.length
        if la < 1e-6 or lc < 1e-6:
            continue
        u.normalize(); v.normalize()
        ang = math.acos(max(-1.0, min(1.0, u.dot(v))))            # interior angle at the prong
        t = min(r_min / max(math.tan(ang / 2), 1e-3), 0.45 * la, 0.45 * lc)
        p0, p2 = b + u * t, b + v * t
        for j in range(n + 1):
            s_ = j / n
            q = p0 * (1 - s_) ** 2 + b * (2 * (1 - s_) * s_) + p2 * s_ * s_
            out.append(Vector((q.x, q.y, z)))
    return out


def loop_through(points, z, n=24):
    """A smooth closed loop (Catmull-Rom) through the prong centres at height z (stone frame)."""
    P = [Vector((x, y, z)) for x, y in points]
    k = len(P); out = []
    for i in range(k):
        p0, p1, p2, p3 = P[i - 1], P[i], P[(i + 1) % k], P[(i + 2) % k]
        for j in range(n):
            t = j / n; t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    return out


def split_islands(ob):
    """Split a mesh object into one object per loose part (same transform), so each overlapping shell gets its own
    Boolean union. Returns the objects (the original keeps the first island)."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    seen, groups = set(), []
    for v in bm.verts:
        if v.index in seen:
            continue
        st, g = [v], []
        seen.add(v.index)
        while st:
            x = st.pop(); g.append(x.index)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y.index not in seen:
                    seen.add(y.index); st.append(y)
        groups.append(set(g))
    if len(groups) < 2:
        bm.free(); return [ob]
    out = []
    for k, g in enumerate(groups):
        b2 = bm.copy(); b2.verts.ensure_lookup_table()
        bmesh.ops.delete(b2, geom=[v for v in b2.verts if v.index not in g], context='VERTS')
        if k == 0:
            b2.to_mesh(ob.data); out.append(ob)
        else:
            me = bpy.data.meshes.new(f'{ob.name}.{k}'); b2.to_mesh(me)
            o2 = bpy.data.objects.new(f'{ob.name}.{k}', me); o2.matrix_world = ob.matrix_world.copy()
            for c in ob.users_collection:
                c.objects.link(o2)
            out.append(o2)
        b2.free()
    bm.free()
    return out


# ---- materials: real metal and stones for previews, the app and the studio photo -------------------------------
METAL_LOOK = {          # linear base colour, roughness (hand polish, not chrome)
    'yellow': ((1.0, 0.77, 0.34), 0.10), 'rose': ((0.97, 0.64, 0.53), 0.10),
    'white': ((0.86, 0.86, 0.84), 0.09), 'silver': ((0.97, 0.96, 0.94), 0.11), 'platinum': ((0.82, 0.81, 0.79), 0.10),
}
STONE_LOOK = {          # JewelCraft stone -> (studio gem id, IOR, linear colour)
    'DIAMOND': ('diamond', 2.417, (1, 1, 1)), 'SAPPHIRE': ('stone-sapphire', 1.762, (0.07, 0.16, 0.72)),
    'RUBY': ('stone-ruby', 1.762, (0.74, 0.0, 0.03)), 'EMERALD': ('stone-emerald', 1.577, (0.04, 0.45, 0.13)),
    'TANZANITE': ('stone-tanzanite', 1.69, (0.23, 0.15, 0.71)), 'MORGANITE': ('stone-morganite', 1.585, (0.94, 0.62, 0.62)),
    'AQUAMARINE': ('stone-aquamarine', 1.577, (0.42, 0.72, 0.84)), 'AMETHYST': ('stone-amethyst', 1.544, (0.45, 0.17, 0.62)),
    'CITRINE': ('stone-citrine', 1.544, (0.96, 0.62, 0.12)), 'GARNET': ('stone-garnet', 1.79, (0.45, 0.02, 0.04)),
    'PERIDOT': ('stone-peridot', 1.67, (0.27, 0.66, 0.01)), 'SPINEL': ('stone-spinel', 1.718, (0.29, 0.1, 0.49)),
    'TOPAZ': ('stone-topaz', 1.62, (0.2, 0.61, 1.0)), 'TOURMALINE': ('stone-tourmaline', 1.624, (0.02, 0.22, 0.05)),
    'CUBIC_ZIRCONIA': ('diamond', 2.15, (1, 1, 1)), 'ZIRCON': ('stone-zircon', 1.93, (0.88, 0.42, 0.11)),
}


def metal_material(metal):
    key = ('yellow' if 'Yellow' in metal else 'rose' if 'Rose' in metal else 'silver' if 'Silver' in metal
           else 'platinum' if ('Platinum' in metal or 'Palladium' in metal) else 'white')
    name = metal if key != 'white' else f'{metal} (white metal)'
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    col, rough = METAL_LOOK[key]
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = 1.0
    b.inputs['Roughness'].default_value = rough
    m.diffuse_color = (*col, 1); m.metallic = 1.0; m.roughness = rough
    return m


def stone_material(stone):
    gid, ior, col = STONE_LOOK.get(stone, STONE_LOOK['DIAMOND'])
    name = 'Diamond' if gid == 'diamond' else f'Gem {stone.title()}'
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = 0.0
    b.inputs['IOR'].default_value = ior
    b.inputs['Transmission Weight'].default_value = 1.0
    m.diffuse_color = (*col, 0.55)
    return m, gid


def dress(build):
    """Real materials on the piece: polished metal in the alloy's colour, stones as clear refracting gems (coloured
    stones carry their colour inside). The glTF preview, the app and the studio photo all read these."""
    if build.metal is not None:
        build.metal.data.materials.clear(); build.metal.data.materials.append(metal_material(build.spec['metal']))
        build.metal['ames_optical_mode'] = 'conductor'
    for g in build.gems:
        if g.name not in bpy.data.objects:
            continue
        m, gid = stone_material(g['gem']['stone'])
        g.data = g.data.copy() if g.data.users > 1 else g.data
        g.data.materials.clear(); g.data.materials.append(m)
        g['ames_optical_mode'] = 'closed-dielectric-visual'
        if gid != 'diamond':
            g['ames_gemstone_id'] = gid


# ---- the templates -------------------------------------------------------------------------------------------------
def head_height(b, r_top, st, pav):
    """Girdle height for a raised head: the culet clears the shank by 0.3 mm and the base ring (lower rail) clears it
    by 0.5 mm, whichever is higher, so nothing in the head grazes the shank at small sizes."""
    d = b.rules.prong_diameter(float(st.get('size', 6.5)) if not st.get('width') else min(float(st['size']), float(st['width'])))
    return r_top + max(0.3 + pav, 0.5 + (d + 0.5) / 2 + 0.82 * pav)


def cathedral(b: Build, start_deg=42.0, thickness=1.3, land_in=0.1):
    """Cathedral shoulders (RhinoArtisan's Advanced Cathedral): each side of the shank rises from start_deg off the
    top in a smooth arch and lands in the head's base ring, so the head grows out of the band instead of sitting on it.
    The arches have the band's width and a slim, rounded section."""
    rx, ry, zb, w = b.base_ring
    if b.spec.get('render'):
        # finished look: each shoulder lifts off the band in one clean line, the band's own width where it leaves it and
        # slimmer as it reaches the head (the ring audit, 23 Dec 2026: the old arch overshot and folded)
        for sgn in (1, -1):
            a0 = math.radians(start_deg + 10) * sgn
            f = (1 + math.cos(a0)) / 2; hw = (b.shank_w[0] + (b.shank_w[1] - b.shank_w[0]) * f) / 2
            p0 = Vector((math.sin(a0), 0, math.cos(a0))) * (geom.shank_surface(b.inner_d, b.shank_t, a0) - thickness * 0.62)
            t0 = Vector((-math.cos(a0) * sgn, 0, math.sin(a0) * sgn)).normalized()
            p1 = Vector((sgn * (rx - w * land_in), 0, zb)); t1 = Vector((-sgn * 1.0, 0, 0.55)).normalized()
            L = (p1 - p0).length; c0, c1 = p0 + t0 * L * 0.36, p1 - t1 * L * 0.34
            path = [((1 - u) ** 3) * p0 + 3 * ((1 - u) ** 2) * u * c0 + 3 * (1 - u) * u * u * c1 + (u ** 3) * p1 for u in (i / 32 for i in range(33))]
            geom.taper_sweep(f'Cathedral {"right" if sgn > 0 else "left"}', b.c_parts, path,
                             [hw * (0.97 - 0.45 * (i / 32) ** 1.2) for i in range(33)], [thickness * (0.5 - 0.1 * i / 32) for i in range(33)],
                             up=Vector((math.sin(a0), 0, math.cos(a0))), sides=36, round_end=False)
        return
    half_w = min(b.shank_w) * 0.45
    for sgn in (1, -1):
        a0 = math.radians(start_deg) * sgn
        R0 = geom.shank_surface(b.inner_d, b.shank_t, a0) - thickness * 0.55          # buried a little in the band
        p0 = Vector((math.sin(a0), 0, math.cos(a0))) * R0
        t0 = Vector((-math.cos(a0) * sgn, 0, math.sin(a0) * sgn)).normalized()      # along the band, toward the top
        p1 = Vector((sgn * (rx + w * land_in), 0, zb))                               # landing inside the ring it carries
        t1 = Vector((-sgn, 0, 0.35)).normalized()                                    # arriving inward, still rising
        L = (p1 - p0).length
        c0, c1 = p0 + t0 * L * 0.55, p1 - t1 * L * 0.45
        path = [((1 - u) ** 3) * p0 + 3 * ((1 - u) ** 2) * u * c0 + 3 * (1 - u) * u * u * c1 + (u ** 3) * p1
                for u in (i / 28 for i in range(29))]
        geom.sweep(f'Cathedral {"right" if sgn > 0 else "left"}', b.c_parts, path, half_w, radius_up=thickness / 2,
                   up=Vector((0, 0, 1)))
    b.notes.append(f'cathedral shoulders rising from {start_deg:.0f} degrees into the head')


def solitaire(b: Build):
    sh = b.shank()
    r_top = geom.shank_surface(b.inner_d, b.shank_t, 0.0)
    st = b.spec['stone']                           # measure the stone first (girdle -> culet) for the head height
    probe = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 6.5)), st.get('width'))
    crown, pav = jc.gem_z(probe); bpy.data.objects.remove(probe)
    girdle_z = r_top + 0.3 + pav                    # high set: the culet clears the shank by 0.3 mm
    sink = 0.6 * b.shank_t[1]                       # prongs reach 60 % into the shank
    b.head(Vector((0, 0, girdle_z)), land=True)
    arch = b.spec.get('cathedral')
    if arch:
        cathedral(b)
    if b.spec.get('pave_shoulders'):               # pavé shoulders: clear of the claws, and beyond the arches' feet
        pv = b.spec.get('pave', {})
        b.pave_on_shank(float(pv.get('melee', 1.2)), float(pv.get('arc_deg', 140)), clear=b.claw_reach + 0.5,
                        from_deg=46.0 if arch else None)
    return b.combine()


def bezel(b: Build):
    """Bezel solitaire: a wall of metal all round the centre stone (Rohrbach's tutorial 4 rules). The cup reaches below
    the culet so the whole stone is protected and lands in the band; the stone bears on a ledge under the girdle and the
    pavilion cutter leaves the cup open underneath for light. The cast lip stands above the girdle for the setter to
    burnish; the app's render version shows it already pushed over the crown's edge."""
    sh = b.shank()
    r_top = geom.shank_surface(b.inner_d, b.shank_t, 0.0)
    st = b.spec['stone']
    if st.get('cut', 'ROUND') not in ('ROUND', 'OVAL'):
        raise ValueError('bezel: round or oval stones (a fancy shape needs a shaped wall)')
    r = b.rules
    m = geom.frame_from(Vector((0, 0, 0)), Vector((0, 0, 1)))
    probe = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 6.5)), st.get('width'))
    crown, pav = jc.gem_z(probe); dims = jc.gem_dims(probe); bpy.data.objects.remove(probe)
    girdle_z = r_top + (0.2 if b.spec.get('render') else 0.35) + pav                   # the culet clears the band by 0.35 mm
    g = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 6.5)), st.get('width'),
               matrix=geom.frame_from(Vector((0, 0, girdle_z)), Vector((0, 0, 1))), collection=b.c_gems, name='Centre stone')
    b.gems.append(g)
    a, bb = dims.x / 2, dims.y / 2                   # girdle half-length (along the finger: y) and half-width
    render = bool(b.spec.get('render'))
    wall = 0.55 if render else r.bezel_wall         # the setter thins the cast wall as he pushes it over
    lip = 0.26 if render else r.bezel_lip_cast
    z0 = r_top - 0.55 * b.shank_t[1]                # the cup's foot is buried in the band
    z1 = girdle_z + lip
    r_in = bb * 0.42                                # light opening underneath; the pavilion cutter leaves the stone's
                                                    # bearing as a cone, with no thin ledge at the bore
    # Rohrbach's bezel: the outside slims toward the band (a cone, not a tube); the wall keeps its thickness at the seat
    seat_h = z1 - (girdle_z - pav * 0.5)                # wall height that must stay full thickness
    taper = min(0.9, (bb + wall - r_in - wall) * 0.5) if z1 - z0 > seat_h + 0.5 else 0.0
    if render:                                      # finished look: a tulip cup, slim at the band, a fine burnished edge
        Ro = bb + r.seat_clearance + wall; H = girdle_z - z0
        out = [(Ro * (0.60 + 0.40 * math.sin(math.pi / 2 * min(1.0, i / 14)) ** 1.15), z0 + (H - 0.35) * i / 14) for i in range(15)]
        sec = [(r_in, z0)] + out + [(Ro, girdle_z + 0.02), (Ro - 0.05, z1 - 0.12), (Ro - 0.16, z1 - 0.02), (Ro - 0.28, z1), (r_in, z1)]
        geom.lathe('Bezel', b.c_parts, sec, rx_scale=a / bb)
    else:
        geom.band_ring('Bezel', b.c_parts, Vector((0, 0, 0)), r_in, bb + r.seat_clearance + wall, z0, z1,
                       rx_scale=a / bb, edge=0.25, taper=taper)
    jc.cutters([g], r, hole=False, collection=b.c_cut, straight_top=True)
    # the opening above the girdle: straight walls the girdle's size, so the lip keeps its full thickness to the top
    seat = max(0.01 * dims.y, r.seat_clearance)      # JewelCraft's girdle clearance: the opening matches it (no groove)
    op = geom.cylinder('Bezel opening', b.c_cut, Vector((0, 0, girdle_z - 0.02)), Vector((0, 0, z1 + 1.0)),
                       2 * (bb + seat), sides=96)
    op.scale.x = (a + seat) / (bb + seat)
    b.notes.append(f'bezel: {wall:.2f} mm wall, {lip:.2f} mm lip above the girdle ({"as set" if render else "for the setter to burnish"})')
    R_out = bb + r.seat_clearance + wall
    if render:
        b.base_ring = (R_out * a / bb * 0.8, R_out * 0.8, r_top + (girdle_z - r_top) * 0.42, 0.5)
    else:
        b.base_ring = (R_out * a / bb - wall / 2, R_out - wall / 2, z0 + 0.8, wall)
    b.claw_reach = max(a, bb) + wall + r.seat_clearance
    if b.spec.get('cathedral'):
        cathedral(b, start_deg=44.0, thickness=1.3, land_in=0.0)
    if b.spec.get('pave_shoulders'):
        pv = b.spec.get('pave', {})
        b.pave_on_shank(float(pv.get('melee', 1.2)), float(pv.get('arc_deg', 140)), clear=b.claw_reach + 0.5,
                        from_deg=48.0 if b.spec.get('cathedral') else None)
    return b.combine()


def halo(b: Build):
    sh = b.shank()
    r_top = geom.shank_surface(b.inner_d, b.shank_t, 0.0)
    st = b.spec['stone']; melee = float(b.spec['halo'].get('melee', 1.3))
    probe = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 6.5)), st.get('width'))
    crown, pav = jc.gem_z(probe); dims = jc.gem_dims(probe); bpy.data.objects.remove(probe)
    girdle_z = r_top + 0.35 + pav if b.spec.get('render') else head_height(b, r_top, st, pav)
    g, d = b.head(Vector((0, 0, girdle_z)), land=True)
    # halo just outside the claws (measured: a princess's corner claws reach further than its width), its girdles
    # 0.3 mm below the centre girdle
    render = bool(b.spec.get('render'))
    R = max(max(dims.x, dims.y) / 2 + (0 if render else d * 0.8), b.claw_reach) + (-0.05 if render else 0.35) + melee / 2   # 0.35: claw tips bulge past the prong
    hz = girdle_z - 0.3
    arches = bool(b.spec.get('cathedral')) and not render      # finished look: the halo stands on ribs from the head's base
    gems = b.melee_ring(Vector((0, 0, hz)), R, melee, phase=0.5 if arches else 0.0)   # arches land between stones
    mpav = melee * 0.43
    frame_w = melee + (0.44 if render else 2 * b.rules.metal_between_seats)      # finished look: a fine rim beside the stones
    z0 = hz - mpav - 0.35; z1 = hz - melee * 0.05
    geom.band_ring('Halo frame', b.c_parts, Vector((0, 0, 0)), R - frame_w / 2, R + frame_w / 2, z0, z1)
    b.bright_cut_ring(Vector((0, 0, 0)), R, melee, z1)
    # two vertical posts carry the halo down into the shank at 3 and 9 o'clock (the plane the shank runs in). The
    # melee light holes leave only ~0.6 mm of frame between them, so the posts join the frame's outer wall (overlapping
    # it by 0.3 mm), clear of every hole, and end just under the frame top.
    post = max(b.rules.min_wall * 1.5, 1.2)
    step = 360.0 / len(gems)
    if arches:                                     # cathedral arches carry the halo (no posts outside the frame)
        # landing on the frame's outer wall from below (clear of the melee holes, which run through the frame itself)
        b.base_ring = (R, R, z0 - 0.1, frame_w)          # tucked up under the outer edge, overlapping the frame
        cathedral(b, start_deg=48.0, thickness=1.3, land_in=(frame_w / 2 - 0.12) / frame_w)
    if render:
        n_r = 8; rb = b.base_ring[0]; zb = b.base_ring[2]
        for i in range(n_r):
            q = math.tau * (i + 0.5) / n_r; u = Vector((math.cos(q), math.sin(q), 0))
            p0, p2 = u * rb + Vector((0, 0, zb)), u * (R + frame_w * 0.18) + Vector((0, 0, z0 + 0.2)); p1 = u * (R * 0.92) + Vector((0, 0, zb + (z0 - zb) * 0.35))
            geom.taper_sweep(f'Halo rib {i + 1}', b.c_parts, [p0 * (1 - s) ** 2 + p1 * 2 * s * (1 - s) + p2 * s * s for s in (k / 12 for k in range(13))],
                             [0.36 - 0.06 * k / 12 for k in range(13)], round_end=False)
        if b.spec.get('cathedral'):                 # clean shoulders rising under the halo to the head's base
            cathedral(b, start_deg=40.0, thickness=1.2)
    for a in (() if arches or render else (0, 180)):
        aa = math.radians(round(a / step) * step + step / 2)
        rp = R + frame_w / 2 + post / 2 - 0.3
        x, y = rp * math.cos(aa), rp * math.sin(aa)
        ang = math.asin(max(-0.99, min(0.99, x / geom.shank_surface(b.inner_d, b.shank_t, 0.0))))
        surf = geom.shank_surface(b.inner_d, b.shank_t, ang) * math.cos(ang)
        geom.cylinder(f'Halo post {a}', b.c_parts, Vector((x, y, z1 - 0.15)), Vector((x, y, surf - 0.5 * b.shank_t[1])), post)
    if b.spec.get('pave_shoulders'):               # pavé shoulders, starting just clear of the halo and its posts
        pv = b.spec.get('pave', {})
        b.pave_on_shank(float(pv.get('melee', 1.2)), float(pv.get('arc_deg', 150)), clear=(R * 0.6 if render else R + frame_w / 2 + post) + 0.4,
                        from_deg=52.0 if arches else None)
    return b.combine()


def _stone_probe(st):
    probe = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 6.5)), st.get('width'))
    crown, pav = jc.gem_z(probe); dims = jc.gem_dims(probe); bpy.data.objects.remove(probe)
    return crown, pav, dims


def row_of_heads(b: Build, stones, gap):
    """Stones in a row across the top of the band (three-stone, toi-et-moi), each in its own claw head landing on the
    band where it sits. stones: [(stone spec, name)], centred on 12 o'clock; gap: girdle to girdle along the band.
    Each girdle sits so its culet clears the band below it by 0.3 mm (Rohrbach: the stone never touches the metal)."""
    r_top = geom.shank_surface(b.inner_d, b.shank_t, 0.0)
    probes = [_stone_probe(st) for st, _ in stones]
    half = [p[2].x / 2 for p in probes]                     # half the girdle across the band (x)
    widths = [2 * h for h in half]
    total = sum(widths) + gap * (len(stones) - 1)
    if b.spec.get('render'):
        # finished look: the heads follow the band, each leaning out with it, low and almost touching (the ring audit,
        # 23 Dec 2026: upright heads stood on stilts at the sides)
        near = 0.32; angs = [0.0]; rad = [r_top + 0.25 + p[1] for p in probes]
        lean = lambda a: a * 0.8
        place = lambda k, a: Vector((math.sin(a), 0, math.cos(a))) * rad[k]
        for k in range(1, len(stones)):                      # turn each on until its girdle clears the last one's, evenly
            a = angs[-1]
            while (place(k, a) - place(k - 1, angs[-1])).length < half[k - 1] + half[k] + near:
                a += 0.002
            angs.append(a)
        mid = (angs[0] + angs[-1]) / 2; angs = [a - mid for a in angs]; reach = 0.0
        for k, ((st, name), a) in enumerate(zip(stones, angs)):
            b.head(place(k, a), axis=Vector((math.sin(lean(a)), 0, math.cos(lean(a)))), stone=st, land=True, follow_shank=True, name=name, length_dir=Vector((0, 1, 0)))
            reach = max(reach, abs(place(k, a).x) + half[k] * 0.8)
        b.claw_reach = reach
        return reach
    x = -total / 2
    reach = 0.0
    for (st, name), (crown, pav, dims), h in zip(stones, probes, half):
        cx = x + h; x += 2 * h + gap
        ang = math.asin(max(-0.9, min(0.9, cx / r_top)))
        surf = geom.shank_surface(b.inner_d, b.shank_t, ang) * math.cos(ang)
        d = b.rules.prong_diameter(min(dims.x, dims.y))
        gz = max(surf + 0.3 + pav, surf + 0.5 + (d + 0.5) / 2 + 0.82 * pav)
        b.head(Vector((cx, 0, gz)), stone=st, land=True, follow_shank=True, name=name,
               length_dir=Vector((0, 1, 0)))
        reach = max(reach, abs(cx) + h + d)
    b.claw_reach = reach
    return reach


def three_stone(b: Build):
    """Trilogy: a centre stone with a smaller stone each side, each in four claws (sides 0.65 of the centre)."""
    b.shank()
    st = dict(b.spec['stone']); ts = b.spec.get('three_stone', {})
    side = dict(st); side['cut'] = ts.get('side_cut', 'ROUND')
    side['size'] = round(float(ts.get('side_ratio', 0.65)) * float(st.get('size', 6.5)), 2); side.pop('width', None)
    reach = row_of_heads(b, [(side, 'Side stone left'), (st, 'Centre stone'), (side, 'Side stone right')], gap=float(ts.get('gap', 0.9)))
    if b.spec.get('pave_shoulders'):
        pv = b.spec.get('pave', {})
        b.pave_on_shank(float(pv.get('melee', 1.2)), float(pv.get('arc_deg', 200)), clear=reach + 0.5)
    b.notes.append('three-stone: each stone in its own four-claw head, landing on the band where it sits')
    return b.combine()


def toi_et_moi(b: Build):
    """Toi-et-moi ('you and me'): two stones side by side across the band, each in its own claws."""
    b.shank()
    st = dict(b.spec['stone']); tm = b.spec.get('toi_et_moi', {})
    other = dict(st); other.update(tm.get('second', {}))
    reach = row_of_heads(b, [(st, 'Centre stone'), (other, 'Second stone')], gap=float(tm.get('gap', 0.9)))
    if b.spec.get('pave_shoulders'):
        pv = b.spec.get('pave', {})
        b.pave_on_shank(float(pv.get('melee', 1.2)), float(pv.get('arc_deg', 200)), clear=reach + 0.5)
    return b.combine()


def hidden_halo(b: Build):
    """Hidden halo: a ring of melee tucked just under the centre stone's girdle, seen from the side and hardly from above.
    The melee follow the girdle's circle under the crown's shadow; at each claw the ring breaks so the claw passes
    (the claws hold the end stones, shared beads hold the rest). They sit in a frame that replaces the head's upper rail."""
    b.shank()
    r_top = geom.shank_surface(b.inner_d, b.shank_t, 0.0)
    st = b.spec['stone']; r = b.rules
    melee = float(b.spec.get('hidden_halo', {}).get('melee', 1.0))
    crown, pav, dims = _stone_probe(st)
    R = min(dims.x, dims.y) / 2
    mpav = melee * 0.43; mcrown = melee * 0.17
    fin = bool(b.spec.get('render'))
    Rh = R - (0.42 if fin else 0.1)                                            # under the girdle's edge
    # tables 0.15 mm below the centre's pavilion at the melee's inner edge
    zt = -pav * (1 - (Rh - melee / 2) / R) - (0.34 if fin else 0.15)
    drop = -zt + mcrown                                     # melee girdle below the centre girdle
    girdle_z = r_top + max(0.3 + pav, drop + mpav + (0.9 if fin else 0.4 + 1.4))
    g, d = b.head(Vector((0, 0, girdle_z)), land=True, upper_rail=False)
    hz = girdle_z - drop
    claws = [math.atan2(p.y, p.x) for p in b.prong_world]
    keep = (d / 2 + melee / 2 + r.gem_spacing + 0.1) / Rh   # angular half-window kept clear round each claw
    step = (melee + r.gem_spacing + 0.02) / Rh
    gems = []
    for ci in range(len(claws)):
        a0 = claws[ci] + keep; a1 = claws[(ci + 1) % len(claws)] - keep
        while a1 <= a0:
            a1 += math.tau
        k = int((a1 - a0) // step) + 1
        if k <= 0:
            continue
        span = (k - 1) * step; start = a0 + ((a1 - a0) - span) / 2
        for i in range(k):
            a = start + i * step
            p = Vector((Rh * math.cos(a), Rh * math.sin(a), hz))
            gems.append(jc.gem('ROUND', 'DIAMOND', melee, matrix=geom.frame_from(p, Vector((0, 0, 1))), collection=b.c_gems,
                               name=f'Hidden halo stone {len(gems) + 1}'))
    b.gems += gems
    jc.beads(gems, r, collection=b.c_parts, render=bool(b.spec.get('render')))
    jc.cutters(gems, r, hole=True, collection=b.c_cut, hole_depth=mpav + 0.3)   # light holes into the frame, clear of the base ring
    frame_w = melee + (0.36 if fin else 2 * r.metal_between_seats)
    z1 = hz - melee * 0.05; z0 = hz - mpav - 0.35 if b.spec.get('render') else b.base_ring[2]     # finished look: a slim ring carried by the claws; cast: the frame stands on the base ring: one solid, no sliver between
    geom.band_ring('Hidden halo frame', b.c_parts, Vector((0, 0, 0)), Rh - frame_w / 2, Rh + frame_w / 2, z0, z1)
    b.notes.append(f'hidden halo: {len(gems)} x {melee} mm under the girdle')
    if b.spec.get('cathedral'):
        cathedral(b)
    if b.spec.get('pave_shoulders'):
        pv = b.spec.get('pave', {})
        b.pave_on_shank(float(pv.get('melee', 1.2)), float(pv.get('arc_deg', 190)), clear=max(b.claw_reach, Rh + frame_w / 2) + 0.5,
                        from_deg=46.0 if b.spec.get('cathedral') else None)
    return b.combine()


def split_slot(b: Build, start_deg, gap):
    """A slot through the top of the band that opens from nothing at start_deg each side to `gap` at 12 o'clock: the
    band divides into two arms that carry the head (Rohrbach's split shank)."""
    A = math.radians(start_deg); n = 80
    r_in = b.inner_d / 2 - 1.0
    verts, faces = [], []
    for i in range(n + 1):
        a = -A + 2 * A * i / n
        s_ = 1 - abs(a) / A
        fin = b.spec.get('render'); hw = max(0.05 if fin else 0.45, gap / 2 * math.sin(math.pi / 2 * s_)); ch = 0.45 * hw / (gap / 2) if fin else 0.45      # opens from a 0.9 mm slot (no knife-edge tip), then parts
        c, sn = math.cos(a), math.sin(a)
        rs = geom.shank_surface(b.inner_d, b.shank_t, a)
        r_out = rs + 0.15                                  # through the band only, never into the head above
        # the top edges of the opening are chamfered (0.3 mm at 45 degrees), polished, not knife edges
        for rr, y in ((r_in, -hw), (rs - 0.3, -hw), (r_out, -hw - ch), (r_out, hw + ch), (rs - 0.3, hw), (r_in, hw)):
            verts.append(Vector((sn * rr, y, c * rr)))
    K = 6
    for i in range(n):
        for j in range(K):
            j2 = (j + 1) % K
            faces.append((i * K + j, i * K + j2, (i + 1) * K + j2, (i + 1) * K + j))
    faces.append(tuple(range(K - 1, -1, -1))); faces.append(tuple(n * K + j for j in range(K)))
    ob = geom.mesh_object('Split slot', verts, faces, b.c_cut, smooth=False)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)       # one consistent outward winding, caps included
    bm.to_mesh(ob.data); bm.free()
    return ob


def split_solitaire(b: Build):
    """Split-shank solitaire: the band parts into two arms from about 50 degrees each side and the head's legs land on
    the arms. The band widens toward the top so each arm keeps the caster's minimum."""
    sp = b.spec.get('split', {}); gap = float(sp.get('gap', 1.6))
    arm = max(1.5, b.rules.min_wall * 1.8)
    sh = b.spec['shank']
    b.shank(width=[sh['width'][0], max(sh['width'][1], 2 * arm + gap)], thickness=sh['thickness'])
    r_top = geom.shank_surface(b.inner_d, b.shank_t, 0.0)
    st = b.spec['stone']
    crown, pav, dims = _stone_probe(st)
    b.head(Vector((0, 0, r_top + 0.3 + pav)), land=True, leg_y_min=gap / 2 + 0.8)
    split_slot(b, float(sp.get('from_deg', 55)), gap)
    if b.spec.get('pave_shoulders'):
        pv = b.spec.get('pave', {})
        b.notes.append('pavé shoulders are not offered on a split band (each arm is too narrow for a seat)')
    b.notes.append(f'split shank: two {arm:.1f} mm arms either side of a {gap} mm opening')
    return b.combine()


def pave_band(b: Build):
    sp = b.spec['pave']; melee = float(sp.get('melee', 1.3))
    domed = b.spec['shank'].get('style', 'comfort') in ('d', 'knife', 'comfort')
    # a domed top falls away at the edges, so seats near the edge need more width than on a flat top
    # (+0.2: the polished, rounded edges take a little metal from beside the seats)
    w_need = melee + 2 * (b.rules.metal_between_seats + 0.2 + (0.3 if domed else 0.0))
    sh = b.spec['shank']
    w = [max(x, w_need) for x in sh['width']]
    t = [max(x, b.rules.shank_min_thickness, melee * 0.43 + 0.9) for x in sh['thickness']]
    if float(sp.get('arc_deg', 120)) >= 359:          # eternity: stones all round, so the full thickness all round
        t = [max(t)] * 2
    b.shank(width=w, thickness=t)
    b.pave_on_shank(melee, float(sp.get('arc_deg', 120)))
    return b.combine()


def band(b: Build):
    b.shank()
    if b.spec.get('row'):                          # a row of diamonds across the top ('pave' has defaults for every piece)
        pv = b.spec['row']
        b.pave_on_shank(float(pv.get('melee', 1.5)), float(pv.get('arc_deg', 40)))
    return b.combine()


def signet(b: Build):
    sg = b.spec['signet']
    L, W, H = float(sg['length']), float(sg['width']), float(sg['height'])
    sh = b.spec['shank']
    # with a hollow back the shoulders meet the face outside the hollow (no slivers where the shank edge would
    # otherwise skim the pocket); solid faces keep a slimmer shoulder
    top_w = (L - 2 * (b.rules.signet_min_wall + 0.15) + 1.0) if sg.get('hollow', True) else max(W * 0.75, 6.0)
    fin = bool(b.spec.get('render'))
    w0 = sh['width'][0] * 0.93; big = float((sg.get('stones') or {}).get('centre') or 0)
    b.shank(width=[w0, w0 * 1.2] if fin else [max(sh['width'][0], 2.8), top_w], thickness=[1.5, 1.8] if fin else [max(sh['thickness'][0], 1.8), 2.6])
    r_top = geom.shank_surface(b.inner_d, b.shank_t, 0.0)
    top = b.inner_d / 2 + max(2.4, big * 0.44 + 1.0) if fin else r_top + H   # finished look: low on the hand, just deep enough for the stone
    # the face: an oval / round / cushion plate (x across the hand, y along the finger), flat top for engraving
    n = 128; verts = []; faces = []
    shape = sg.get('face', 'oval')
    def outline(a, inset=0.0):
        c, s = math.cos(a), math.sin(a)
        if shape == 'cushion':
            e = 0.5
            x = (W / 2 - inset) * math.copysign(abs(c) ** e, c); y = (L / 2 - inset) * math.copysign(abs(s) ** e, s)
        else:
            rx = (W if shape == 'oval' else L) / 2 - inset
            x, y = rx * c, (L / 2 - inset) * s
        return x, y
    z_bottom = b.inner_d / 2 + 0.4                      # the plate reaches down into the shank
    flare = float(sg.get('flare', 0.0))                 # sides that widen toward the shank, blending into the shoulders
    for i in range(n):
        x, y = outline(math.tau * i / n)
        xb, yb = outline(math.tau * i / n, -flare)
        verts += [(xb, yb, z_bottom), (x, y, top - 0.35)]
    for i in range(n):
        x, y = outline(math.tau * i / n, 0.35)
        verts.append((x, y, top))                        # softened top edge
    verts += [(0, 0, z_bottom), (0, 0, top)]
    cb, ct = len(verts) - 2, len(verts) - 1
    for i in range(n):
        i2 = (i + 1) % n
        faces.append((2 * i, 2 * i2, 2 * i2 + 1, 2 * i + 1))
        faces.append((2 * i + 1, 2 * i2 + 1, 2 * n + i2, 2 * n + i))
        faces.append((2 * i2, 2 * i, cb))
        faces.append((2 * n + i, 2 * n + i2, ct))
    if not fin:
        face = geom.mesh_object('Signet face', verts, faces, b.c_parts, smooth=False)   # length along the finger (y)
    else:
        signet_body(b, outline, top)
    r_in = b.inner_d / 2
    reach = max(L, W) / 2 + 0.5
    pocket_bottom = r_in - (r_in - math.sqrt(max(r_in * r_in - reach * reach, 0.0))) - 0.6   # below the curved inside
    if sg.get('hollow', True):
        # hollow the back from the finger side, leaving the caster's signet wall all round and under the face
        wall = b.rules.signet_min_wall + 0.15         # margin over the minimum for polishing loss
        pv, pf = [], []
        for i in range(n):
            x, y = outline(math.tau * i / n, wall)
            pv += [(x, y, pocket_bottom), (x, y, top - wall - b.rules.engrave_depth)]
        pv += [(0, 0, pocket_bottom), (0, 0, top - wall - b.rules.engrave_depth)]
        c0, c1 = len(pv) - 2, len(pv) - 1
        for i in range(n):
            i2 = (i + 1) % n
            pf += [(2 * i, 2 * i + 1, 2 * i2 + 1, 2 * i2), (2 * i, 2 * i2, c0), (2 * i2 + 1, 2 * i + 1, c1)]
        geom.mesh_object('Signet hollow', pv, pf, b.c_cut, smooth=False)   # open back under the face, as signets are
        b.notes.append(f'back hollowed with a {wall} mm wall (lighter, casts cleaner)')
    stones = sg.get('stones') or {}
    if stones:
        signet_stones(b, stones, outline, top, L, W, shape)
    text = '' if stones else (sg.get('engrave') or '').strip()   # a stone-set face is not engraved
    if text:
        cu = bpy.data.curves.new('Engraving', 'FONT'); cu.body = text; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
        cu.size = min(L, W) * 0.55; cu.extrude = b.rules.engrave_depth
        tob = bpy.data.objects.new('Engraving', cu); b.c_cut.objects.link(tob)
        tob.location = (0, 0, top)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(tob.evaluated_get(dg))
        bpy.data.objects.remove(tob)
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)           # font outlines come in with split seams
        bmesh.ops.holes_fill(bm, edges=bm.edges, sides=0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        closed = all(e.is_manifold for e in bm.edges)
        bm.to_mesh(me); bm.free()
        if closed:
            eng = bpy.data.objects.new('Engraving cutter', me); b.c_cut.objects.link(eng); eng.location = (0, 0, top)
            depth = b.rules.engrave_depth
            b.soft_zones.append((lambda p, top=top, depth=depth, rr=max(L, W) / 2: p.z > top - depth - 0.05 and p.x * p.x + p.y * p.y < rr * rr,
                                 'sharp corners of the engraved letters (not structural)'))
            b.notes.append(f'engraved "{text}" {b.rules.engrave_depth} mm deep: check line widths >= {b.rules.engrave_line_min} mm')
        else:
            bpy.data.meshes.remove(me)
            b.notes.append(f'"{text}" left off the model (this font does not make a closed solid): hand or laser engrave after casting')
    return b.combine()


def signet_body(b: Build, outline, top):
    """The finished signet is one form, not a drum on a band (the ring audit, 23 Dec 2026): the band swells into the
    shoulders and they run straight up to the edge of the face. A hull over the face and the band at each side gives those
    flowing shoulders; the finger's opening is then taken out of it."""
    import bmesh
    pts = []; N = 160
    for inset, z in ((0.42, top), (0.12, top - 0.1), (0.0, top - 0.38), (-0.12, top - 0.9)):   # a softly rounded rim
        pts += [Vector((*outline(math.tau * i / N, inset), z)) for i in range(N)]
    # where a straight line from the face's edge just touches the band: the shoulder leaves the band there with no crease
    ex, R = outline(0.0)[0], b.inner_d / 2 + (b.shank_t[0] + b.shank_t[1]) / 2 + 0.05
    touch = math.degrees(math.atan2(ex, top) + math.acos(min(1.0, R / math.hypot(ex, top))))
    for sgn in (1, -1):
        for deg, tuck in ((touch, 0.0), (touch + 14, 0.05), (touch + 38, 0.25)):   # its feet sink into the band, so no edge shows where they end
            a = math.radians(deg) * sgn; f = (1 + math.cos(a)) / 2; d = Vector((math.sin(a), 0, math.cos(a)))
            w = b.shank_w[0] + (b.shank_w[1] - b.shank_w[0]) * f; t = b.shank_t[0] + (b.shank_t[1] - b.shank_t[0]) * f
            pts += [d * (b.inner_d / 2 + tuck + rr) + Vector((0, y, 0)) for rr, y in geom.shank_profile(b.spec['shank'].get('style', 'comfort'), w - 2 * tuck, t - 2 * tuck, 40)]
    bm = bmesh.new()
    for q in pts:
        bm.verts.new(q)
    out = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    me = bpy.data.meshes.new('Signet body'); bm.to_mesh(me); bm.free()
    b.c_parts.objects.link(bpy.data.objects.new('Signet body', me))
    r, L = b.inner_d / 2, 12.0                         # the opening, eased at both edges as a comfort fit
    sec = [(r + 0.9 * (abs(y) / L) ** 2.2 * 1.6, y) for y in (L * (i / 20 - 1) for i in range(41))]
    n = 200; V, F = [], []
    for rr, y in sec:
        V += [Vector((math.sin(math.tau * i / n) * rr, y, math.cos(math.tau * i / n) * rr)) for i in range(n)]
    for j in range(len(sec) - 1):
        F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    F += [tuple(range(n)), tuple((len(sec) - 1) * n + i for i in range(n - 1, -1, -1))]
    geom.mesh_object('Finger opening', V, F, b.c_cut)


def signet_stones(b: Build, stones, outline, top, L, W, shape):
    """A diamond signet: a flush-set centre stone (table level with the face, a gypsy setting) and, if asked, a pavé
    border of melee following the face's outline in shared beads."""
    r = b.rules
    border = float(stones.get('border') or 0)
    if border:
        inset = 0.35 + border / 2 + r.metal_between_seats      # the soft top edge, then metal outside the seats
        pts = [outline(math.tau * i / 720, inset) for i in range(720)]
        seg = [math.dist(pts[i], pts[(i + 1) % 720]) for i in range(720)]
        perim = sum(seg); k = max(8, int(perim // (border + r.gem_spacing + 0.02)))
        need = border + r.gem_spacing + 0.05
        def place(k):                                   # k points evenly along the outline's length
            step = perim / k; out = []; acc = 0.0; nxt = 0.0; i = 0
            while len(out) < k and i < 720 * 2:
                if acc >= nxt:
                    out.append(pts[i % 720]); nxt += step
                acc += seg[i % 720]; i += 1
            return out
        spots = []
        for q in place(k):                              # tight corners (a cushion face): drop only the stone that crowds
            if not spots or math.dist(q, spots[-1]) >= need:
                spots.append(q)
        while len(spots) > 8 and math.dist(spots[0], spots[-1]) < need:
            spots.pop()
        crown = border * 0.17; gems = []
        for x, y in spots:
            gems.append(jc.gem('ROUND', 'DIAMOND', border, matrix=geom.frame_from(Vector((x, y, top - crown - 0.05)), Vector((0, 0, 1))),
                               collection=b.c_gems, name=f'Border stone {len(gems) + 1}'))
        b.gems += gems
        jc.beads(gems, r, collection=b.c_parts, render=bool(b.spec.get('render')))
        jc.cutters(gems, r, hole=True, collection=b.c_cut)
        b.notes.append(f'pavé border: {len(gems)} x {border} mm melee in shared beads')
        room = min(L, W) / 2 - inset - border / 2 - r.gem_spacing - 0.6
    else:
        room = min(L, W) / 2 - 1.2
    centre = min(float(stones.get('centre') or 0), 2 * room)
    if centre >= 1.0:
        g = jc.gem(stones.get('cut', 'ROUND'), 'DIAMOND', centre, matrix=geom.frame_from(Vector((0, 0, top - (0.3 if b.spec.get('render') else -0.02))), Vector((0, 0, 1))),   # girdle at the face: no cast lip
                   collection=b.c_gems, name='Centre stone')
        b.gems.append(g)
        jc.cutters([g], r, hole=True, collection=b.c_cut, hole_depth=top)
        halo = float(stones.get('halo') or 0)
        if halo:                                         # a ring of melee close round the centre stone, in shared beads
            radius = centre / 2 + r.gem_spacing + 0.25 + halo / 2
            ring = b.melee_ring(Vector((0, 0, top - halo * 0.17 - 0.05)), radius, halo, name='Halo')
            b.bright_cut_ring(Vector((0, 0, 0)), radius, halo, top)
            b.notes.append(f'halo of {len(ring)} x {halo} mm melee round the centre stone')
        b.notes.append(f'centre {centre} mm diamond seated with its girdle at the face; the setter burnishes the edge over it')


def pendant(b: Build):
    pd = b.spec['pendant']
    st = b.spec['stone']
    probe = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 6.5)), st.get('width'))
    crown, pav = jc.gem_z(probe); dims = jc.gem_dims(probe); bpy.data.objects.remove(probe)
    # the stone faces the wearer's front (-Y); a closed bail above the top
    axis = Vector((0, -1, 0))
    g, d = b.head(Vector((0, 0, 0)), axis=axis, length_dir=Vector((0, 0, 1)), base='ring')   # length hangs vertical
    wire = max(float(pd.get('wire', 1.1)), b.rules.min_wall + 0.2)
    inner = float(pd.get('bail_inner', 3.0))
    top = dims.y / 2 + d * 0.2 + wire * 0.5
    # the bail link rises from the highest point of the rail nearest the front (on a heart that is not on the centre
    # line: its top dips between the lobes), buried in the rail tube and in the loop tube
    k, w, path = max(b.rail_paths, key=lambda r: r[0])   # the base ring: the deepest, sturdiest rail
    zmax = max(q.z for q in path)
    ax = b.head_axis
    def clearance(q):                                # distance from the prongs, measured across the head's axis
        return min(((q - p) - ax * (q - p).dot(ax)).length for p in b.prong_world) if b.prong_world else 9.0
    top_pt = max((q for q in path if q.z >= zmax - 0.8), key=clearance)   # high on the rail, clear of the prongs
    loop_r = inner / 2 + wire / 2
    c = Vector((top_pt.x, top_pt.y, top_pt.z + (d + 0.5) / 2 + 0.6 + loop_r))   # loop clear of the base ring by 0.6 mm
    geom.ring_wire('Bail', b.c_parts, c, loop_r, wire, normal=Vector((1, 0, 0)))
    # 0.8 mm: clearly thinner than the base ring's depth, so its end is buried in the ring and it leaves at a clean angle
    link_d = max(b.rules.min_wall, 0.8)
    geom.cylinder('Bail link', b.c_parts, top_pt, Vector((top_pt.x, top_pt.y, top_pt.z + 0.6 + (d + 0.5) / 2)), link_d)
    b.sprue_at = Vector((0, pav + 0.9, 0))
    b.notes.append(f'bail opening {inner} mm: passes chains up to about {inner - 0.6:.1f} mm')
    return b.combine()


def stud(b: Build):
    sd = b.spec['stud']
    st = b.spec['stone']
    probe = jc.gem(st.get('cut', 'ROUND'), st.get('stone', 'DIAMOND'), float(st.get('size', 5.0)), st.get('width'))
    crown, pav = jc.gem_z(probe); bpy.data.objects.remove(probe)
    g, d = b.head(Vector((0, 0, 0)), base='pad')
    # the post: cast with the setting it is weak; it is a hard wire soldered to the pad. Built as a separate part
    # (exported alone).
    post = bpy.data.collections.get('Post') or geom.collection('Post', b.root)
    pz = b.pad_bottom.z
    geom.cylinder('Post (solder, do not cast)', post, Vector((0, 0, pz + 0.3)), Vector((0, 0, pz - float(sd['post_len']))), float(sd['post_d']))
    b.notes.append('post exported separately: solder a 0.8 mm hard wire post to the pad (stronger than cast)')
    b.sprue_at = Vector((0, 0, pz))
    return b.combine()


TEMPLATES = {'solitaire': solitaire, 'bezel': bezel, 'three_stone': three_stone, 'toi_et_moi': toi_et_moi,
             'hidden_halo': hidden_halo, 'split_solitaire': split_solitaire, 'halo': halo, 'pave_band': pave_band, 'band': band, 'signet': signet,
             'pendant': pendant, 'stud': stud}


# the templates for children and older wearers (Dec 2026)
from .young_and_golden import TEMPLATES as _YOUNG_AND_GOLDEN  # noqa: E402
TEMPLATES.update(_YOUNG_AND_GOLDEN)
# the new house designs (19 Dec 2026)
from .moderns import TEMPLATES as _MODERNS  # noqa: E402
TEMPLATES.update(_MODERNS)
from .lines import TEMPLATES as _LINES  # noqa: E402
TEMPLATES.update(_LINES)
from .generations import TEMPLATES as _GENERATIONS  # noqa: E402
TEMPLATES.update(_GENERATIONS)


def build(spec):
    geom.setup_scene_mm()
    jc.ensure()
    b = Build(spec)
    kind = b.spec['piece']
    if kind not in TEMPLATES:
        raise ValueError(f'Unknown piece {kind!r}: choose from {", ".join(TEMPLATES)}')
    TEMPLATES[kind](b)
    return b
