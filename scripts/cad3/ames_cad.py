"""AMES parametric jewellery library (build123d, OpenCASCADE B-rep), open source, no paid CAD.

Everything is an exact solid in real millimetres, so the same piece gives the app its GLB and a workshop its
STEP/STL for printing and casting. Axes: the finger runs along Y, a ring's head points up +Z, the band lies in XZ.

  gem(cut, length, width)        faceted stone by its facet planes: round brilliant and the fancy brilliants
                                 (oval, pear, marquise, heart, cushion, princess, radiant) and step cuts
                                 (emerald, asscher); every stone also gives its seat cutter
  shank_comfort / shank_knife / shank_tapered    ring bands at an exact US size
  claw(path...)                  a tapered, filed claw swept along a path, tip bent over the crown
  basket / halo / cathedral      head settings, see the functions
  pave_seats(...)                drilled seats for pavé, shared beads
  weight(solids, alloy)          metal weight

Proportions are the usual ideal ones and are design inputs, not grading or alloy claims.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

from build123d import (Axis, Box, Compound, Cone, Cylinder, Keep, Location, Plane, Polyline, Solid, Sphere, Torus,
                       Vector, Wire, loft, Circle, Ellipse, Spline, Rectangle, RectangleRounded, revolve, make_face,
                       Pos, Rot, Face, Edge)

TAU = math.tau

# --- sizes and metals ---------------------------------------------------------------------------------------------

def us_inner_diameter(size: float) -> float:
    """Inside diameter of a ring, mm, for a US/Canada size (ISO 8653 line: 11.63 mm at size 0, +0.8128 mm a size)."""
    return 11.63 + 0.8128 * size


# Densities, g/cm³ (typical values for these alloys; a caster's own figures win).
DENSITY = {'925 silver': 10.36, '18k white gold': 14.7, '18k yellow gold': 15.5, '18k rose gold': 15.1, 'platinum 950': 20.7}


def weight(solids, alloy: str) -> float:
    """Grams of metal in these solids (volumes in mm³)."""
    return sum(s.volume for s in solids) / 1000 * DENSITY[alloy]


# --- stones -------------------------------------------------------------------------------------------------------

def _cut_convex(planes, size):
    """Intersection of half-spaces n·(x - p) <= 0, built by splitting a block (exact planar B-rep)."""
    s = Solid.make_box(size * 4, size * 4, size * 4).moved(Location((-size * 2, -size * 2, -size * 2)))
    for p, n in planes:
        s = s.split(Plane(origin=p, z_dir=n), keep=Keep.BOTTOM)
    return s


def _plane3(a, b, c, outward):
    """Plane through three points, normal turned away from the stone's inside point."""
    a, b, c = Vector(*a), Vector(*b), Vector(*c)
    n = (b - a).cross(c - a)
    if n.dot(a - Vector(*outward)) < 0:
        n = -n
    return a, n.normalized()


def _plane_fit(points, outward):
    """Best plane through several (nearly coplanar) points, e.g. a kite facet's four corners."""
    import numpy as np
    P = np.array(points, float); c = P.mean(0)
    n = np.linalg.svd(P - c)[2][-1]
    n = Vector(*n)
    if n.dot(Vector(*c) - Vector(*outward)) < 0:
        n = -n
    return Vector(*c), n.normalized()


def _hull(pts):
    pts = sorted(set(pts))
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, hi = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(hi) >= 2 and cross(hi[-2], hi[-1], p) <= 0: hi.pop()
        hi.append(p)
    return lo[:-1] + hi[:-1]


def _poly_radial(pts):
    """Radius of a closed outline (around the origin) along the ray at polar angle t."""
    pts = list(pts)

    def r(t):
        dx, dy = math.cos(t), math.sin(t)
        best = 0.0
        for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
            ex, ey = x1 - x0, y1 - y0
            den = dx * ey - dy * ex
            if abs(den) < 1e-12:
                continue
            u = (x0 * ey - y0 * ex) / den
            v = (x0 * dy - y0 * dx) / den
            if u > 0 and -1e-9 <= v <= 1 + 1e-9:
                best = max(best, u)
        return best
    return r


# Outline of the girdle: a function from polar angle to radius, for a stone of length L (along X) and width W.
def _outline(cut, L, W):
    a, b = L / 2, W / 2
    if cut in ('round',):
        return lambda t: a
    if cut == 'oval':
        return lambda t: a * b / math.hypot(b * math.cos(t), a * math.sin(t))
    if cut == 'cushion':      # a soft square: superellipse
        n = 3.2
        return lambda t: (abs(math.cos(t) / a) ** n + abs(math.sin(t) / b) ** n) ** (-1 / n)
    if cut in ('princess',):
        return lambda t: min(a / max(abs(math.cos(t)), 1e-9), b / max(abs(math.sin(t)), 1e-9))
    if cut in ('radiant', 'emerald', 'asscher'):
        k = {'radiant': .17, 'emerald': .14, 'asscher': .25}[cut] * min(L, W)   # corner cut length

        def r(t):
            c, s = abs(math.cos(t)), abs(math.sin(t))
            cands = [a / max(c, 1e-9), b / max(s, 1e-9)]
            # corner line x/a' + y/b' = 1 through (a-k, b) and (a, b-k)
            cands.append((a + b - k) / max(c + s, 1e-9))
            return min(cands)
        return r
    if cut == 'marquise':     # two circular arcs meeting at points on the X axis
        R = (a * a + b * b) / (2 * b)

        def r(t):
            c, s = math.cos(t), abs(math.sin(t))
            # circle centred at (0, b - R): x² + (y - (b - R))² = R², y >= 0 branch
            d = b - R
            # solve (r c)² + (r s - d)² = R²  -> r² - 2 r s d + d² - R² = 0
            return s * d + math.sqrt((s * d) ** 2 - (d * d - R * R))
        return r
    if cut == 'pear':         # a round end at -X, two arcs sweeping to a point at +X
        cx = -a + b
        R = ((a - cx) ** 2 + b * b) / (2 * b)
        pts = [(cx + b * math.cos(t), b * math.sin(t)) for t in [math.pi / 2 + k * math.pi / 40 for k in range(41)]]
        # lower arc from (cx, -b) to the point, centre (cx, -b + R); upper is its mirror
        lo = []
        a0 = -math.pi / 2; a1 = math.atan2(0 - (-b + R), a - cx)
        for k in range(1, 41):
            t = a0 + (a1 - a0) * k / 40
            lo.append((cx + R * math.cos(t), -b + R + R * math.sin(t)))
        pts += lo + [(x, -y) for x, y in reversed(lo[:-1])]
        return _poly_radial(pts)
    if cut == 'heart':        # two round lobes at -X and flanks to a point at +X; the cleft is cut afterwards
        rr = b * .53
        pts = []
        for sgn in (1, -1):
            oy, ox = sgn * (b - rr), -a + rr
            pts += [(ox + rr * math.cos(t), oy + rr * math.sin(t)) for t in [k * TAU / 60 for k in range(60)]]
        pts.append((a, 0))
        return _poly_radial(_hull(pts))
    raise ValueError(cut)


BRILLIANT_CUTS = ('round', 'oval', 'pear', 'marquise', 'heart', 'cushion', 'princess', 'radiant')
STEP_CUTS = ('emerald', 'asscher')
CUTS = BRILLIANT_CUTS + STEP_CUTS
# Length : width for each cut's usual shape.
RATIO = {'round': 1, 'oval': 1.4, 'pear': 1.55, 'marquise': 2.0, 'heart': 1.0, 'cushion': 1.08, 'princess': 1,
         'radiant': 1.25, 'emerald': 1.4, 'asscher': 1}


@dataclass
class Stone:
    cut: str
    length: float
    width: float
    solid: Solid
    girdle_top: float          # z of the girdle's top edge (stone sits with its girdle at z 0)
    crown: float               # table above the girdle top
    pavilion: float            # culet below the girdle bottom
    outline: object = field(repr=False, default=None)

    def seat(self, clearance=.04, depth_extra=.2, hole=None):
        """A seat cutter: the girdle outline as a short wall, a cone for the pavilion, and a drilled hole."""
        r = self.width / 2 * (1 + clearance / 2)
        if self.cut == 'round':
            wall = Cylinder(r, 1.6, align=None).moved(Location((0, 0, -self.girdle_top)))
            cone = Cone(r, max(.2, r * .25), self.pavilion + depth_extra, align=None).moved(Location((0, 0, -self.girdle_top - self.pavilion - depth_extra)))
            parts = [wall, cone]
            if hole:
                parts.append(Cylinder(hole, 10, align=None).moved(Location((0, 0, -self.girdle_top - 10 + .01))))
            return Compound(children=parts)
        # fancy shapes: the stone itself, a bit larger, extruded up
        s = self.solid.scale(1 + clearance)
        up = s.moved(Location((0, 0, 1.2)))
        return Compound(children=[s, up])


def gem(cut='round', length=6.5, width=None, *, table=.57, crown_angle=34.5, pavilion_angle=40.75, girdle=.03,
        star=.5, lower=.77, facets=64):
    """A faceted stone with its girdle centred on z 0, table up. Length along X, width along Y, in mm."""
    if width is None:
        width = length / RATIO.get(cut, 1)
    out = _outline(cut, length, width)
    R = max(length, width) / 2
    gt = girdle * min(length, width)          # girdle thickness
    g0, g1 = gt / 2, -gt / 2
    size = R * 2
    P = lambda t, z, k=1.0: (out(t) * k * math.cos(t), out(t) * k * math.sin(t), z)
    inside = (0, 0, 0)
    planes = []
    # faceted girdle: vertical planes
    for i in range(facets):
        t0, t1 = i * TAU / facets, (i + 1) * TAU / facets
        a, b = P(t0, 0), P(t1, 0)
        planes.append(_plane3(a, b, (a[0], a[1], 1), inside))
    rmin = min(length, width) / 2
    if cut == 'princess':
        return _princess(length, width, out, g0, g1, girdle, table, facets, inside, planes, size)
    if cut in STEP_CUTS:
        crown_h = math.tan(math.radians(crown_angle)) * (1 - table) * rmin * .95
        pav_h = math.tan(math.radians(pavilion_angle + 6)) * rmin * .98
        # crown: three steps from the girdle to the table; pavilion: three steps to a keel
        levels_c = [(1.0, g0), (.84, g0 + crown_h * .45), (.70 + (table - .57) * .5, g0 + crown_h * .78), (table, g0 + crown_h)]
        kx = (length - width) / length if length > width else 0.0
        # each step flatter than the one above it, so the stone stays convex
        levels_p = [(1.0, 1.0, g1), (.78, .76, g1 - pav_h * .48), (.5, .46, g1 - pav_h * .82), (max(kx, .02), .02, g1 - pav_h)]
        n = facets
        # step facets follow the outline's straight edges: use the octagon's 8 edges
        edges = _octagon_edges(cut, length, width)
        for (k1, z1), (k2, z2) in zip(levels_c, levels_c[1:]):
            for (x0, y0), (x1, y1) in edges:
                planes.append(_plane3((x0 * k1, y0 * k1, z1), (x1 * k1, y1 * k1, z1), (x0 * k2, y0 * k2, z2), inside))
        planes.append(((0, 0, g0 + crown_h), Vector(0, 0, 1)))
        for (kx1, ky1, z1), (kx2, ky2, z2) in zip(levels_p, levels_p[1:]):
            for (x0, y0), (x1, y1) in edges:
                planes.append(_plane3((x0 * kx1, y0 * ky1, z1), (x1 * kx1, y1 * ky1, z1), (x0 * kx2, y0 * ky2, z2), inside))
        solid = _cut_convex(planes, size)
        return Stone(cut, length, width, solid, g0, crown_h, pav_h, out)

    crown_h = math.tan(math.radians(crown_angle)) * (1 - table) * rmin
    pav_h = math.tan(math.radians(pavilion_angle)) * rmin
    # elongated stones keep a short keel instead of a point culet
    keel = (length - width) / 2 * .38 if length > width * 1.05 else 0
    T = lambda t: P(t, g0 + crown_h, table)                         # table corner
    G = lambda t, z=g0: P(t, z)                                     # girdle point
    def S(t):                                                       # star tip, part way down the crown
        tz = g0 + crown_h * (1 - star)
        k = table + (1 - table) * star
        return P(t, tz, k)
    C = lambda t: (keel * (1 if math.cos(t) >= 0 else -1) * min(1, abs(math.cos(t)) * 3), 0, g1 - pav_h)

    def Q(t):                                                       # lower-half tip, part way to the culet
        g = G(t, g1); c = C(t)
        return tuple(g[i] + (c[i] - g[i]) * lower for i in range(3))
    planes.append(((0, 0, g0 + crown_h), Vector(0, 0, 1)))          # table
    for k in range(8):
        tk = k * TAU / 8 + (TAU / 16 if cut in ('princess', 'radiant', 'cushion') else 0)
        h = TAU / 16
        # bezel (kite): table corner, girdle point, and the two star tips beside it
        planes.append(_plane_fit([T(tk), S(tk - h), G(tk), S(tk + h)], inside))
        # star: two table corners and the star tip between them
        planes.append(_plane3(T(tk), T(tk + 2 * h), S(tk + h), inside))
        # upper halves: girdle points either side of the star tip's azimuth
        planes.append(_plane3(G(tk), G(tk + h), S(tk + h), inside))
        planes.append(_plane3(G(tk + h), G(tk + 2 * h), S(tk + h), inside))
        # pavilion main: culet, girdle point, the lower-half tips beside it
        planes.append(_plane_fit([C(tk), Q(tk - h), G(tk, g1), Q(tk + h)], inside))
        # lower halves
        planes.append(_plane3(G(tk, g1), G(tk + h, g1), Q(tk + h), inside))
        planes.append(_plane3(G(tk + h, g1), G(tk + 2 * h, g1), Q(tk + h), inside))
    solid = _cut_convex(planes, size)
    if cut == 'heart':        # the cleft between the lobes: a V cut down through the stone
        tri = Polyline((-length / 2 - .5, -width * .16, -size), (-length / 2 + length * .2, 0, -size), (-length / 2 - .5, width * .16, -size), close=True)
        solid = solid.cut(Solid.extrude(Face(tri), Vector(0, 0, size * 2))).solids()[0]
    return Stone(cut, length, width, solid, g0, crown_h, pav_h, out)


def _princess(L, W, out, g0, g1, girdle, table, facets, inside, planes, size):
    """Princess: a square brilliant. Crown of a bezel per side and a kite at each corner round a square table;
    pavilion of three nested chevrons per side (each a V of two facets) running down to the culet."""
    a, b = L / 2, W / 2
    crown_h = .1 * L
    pav_h = .52 * L
    top = g0 + crown_h
    culet = (0, 0, g1 - pav_h)
    corners = [(a, b), (-a, b), (-a, -b), (a, -b)]
    T = lambda x, y: (x * table, y * table, top)
    planes.append(((0, 0, top), Vector(0, 0, 1)))
    for i in range(4):
        (x0, y0), (x1, y1) = corners[i], corners[(i + 1) % 4]
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        # crown bezel: from the middle of the girdle edge up to the table edge
        planes.append(_plane3((x0 * .55 + mx * .45, y0 * .55 + my * .45, g0), (x1 * .55 + mx * .45, y1 * .55 + my * .45, g0), T(mx, my), inside))
        # corner kite: from where the bezels either side of the corner start on the girdle, up to the table corner
        (px, py) = corners[i - 1]
        pmx, pmy = (px + x0) / 2, (py + y0) / 2
        planes.append(_plane3((x0 * .55 + mx * .45, y0 * .55 + my * .45, g0), (x0 * .55 + pmx * .45, y0 * .55 + pmy * .45, g0), T(x0, y0), inside))
        # pavilion chevrons: corner line goes deeper than the mid line at each step
        # a bowl, steep at the girdle and flatter toward the culet, so each chevron step is its own facet
        dz = lambda f, k: g1 - pav_h * (1 - (1 - f) ** k)
        cl = lambda f, x=x0, y=y0: (x * (1 - f), y * (1 - f), dz(f, 1.5))
        cr = lambda f, x=x1, y=y1: (x * (1 - f), y * (1 - f), dz(f, 1.5))
        ml = lambda f: (mx * (1 - f), my * (1 - f), dz(f, 1.9))
        def down(pp, q, r):          # a pavilion facet always faces down and out
            o, n = _plane3(pp, q, r, inside)
            return (o, -n) if n.Z > 0 else (o, n)
        for f, g in ((.0, .0), (.32, .18), (.62, .44)):
            g2 = g + .3
            planes.append(down(cl(f), ml(g), ml(g2)))
            planes.append(down(cr(f), ml(g2), ml(g)))
    solid = _cut_convex(planes, size)
    return Stone('princess', L, W, solid, g0, crown_h, pav_h, out)


def _octagon_edges(cut, L, W):
    a, b = L / 2, W / 2
    k = {'emerald': .14, 'asscher': .25}[cut] * min(L, W)
    pts = [(a, b - k), (a - k, b), (-a + k, b), (-a, b - k), (-a, -b + k), (-a + k, -b), (a - k, -b), (a, -b + k)]
    return [(pts[i], pts[(i + 1) % 8]) for i in range(8)]


def carat(stone: Stone, density=3.52) -> float:
    """Weight of the stone in carats (diamond density by default)."""
    return stone.solid.volume / 1000 * density / .2


# --- metal --------------------------------------------------------------------------------------------------------

def tube(points, radius, *, sections=None, ends=True, flat_tip=0.0, flatten=(.3, .35)):
    """A smooth tapered tube along a spline through points. radius: number or f(u) with u 0..1 along the path.
    flat_tip: from this u on, the section flattens into a filed ellipse (wider, thinner) like a claw tip."""
    path = Spline(*[Vector(*p) for p in points])
    n = sections or max(8, len(points) * 3)
    rf = radius if callable(radius) else (lambda u: radius)
    profiles = []
    for i in range(n + 1):
        u = i / n
        p = path.position_at(u); t = path.tangent_at(u)
        r = rf(u)
        x_dir = Vector(0, 0, 1).cross(t)
        if x_dir.length < 1e-6:
            x_dir = Vector(1, 0, 0)
        pl = Plane(origin=p, x_dir=x_dir.normalized(), z_dir=t)
        if flat_tip and u > flat_tip:
            f = (u - flat_tip) / (1 - flat_tip)
            profiles.append(Wire.make_ellipse(r * (1 + flatten[0] * f), r * (1 - flatten[1] * f), pl))
        else:
            profiles.append(Wire.make_circle(r, pl))
    body = Solid.make_loft(profiles)
    if ends:
        cap0 = Solid.make_sphere(rf(0)).moved(Location(path.position_at(0)))
        cap1 = Solid.make_sphere(rf(1) * (1 - flatten[1] if flat_tip else 1)).moved(Location(path.position_at(1)))
        # caps stay separate solids: fusing a sphere into the loft's end leaves slivers the mesher can't close
        return Compound(children=[body, cap0, cap1])
    return body


def shank_comfort(size=7.0, width=2.0, thickness=1.7, *, dome=.35, comfort=.25, cut_top=0.0):
    """Comfort-fit band at an exact US size: flat-ish domed outside, softly rounded inside, rounded edges.
    Profile revolved about the finger (Y) axis. cut_top: leave this arc (radians) open at the top for a head."""
    r_in = us_inner_diameter(size) / 2
    w, t = width / 2, thickness
    pts = []
    n = 14
    for i in range(n + 1):            # inside: a gentle convex curve toward the finger
        y = -w + 2 * w * i / n
        pts.append((r_in + comfort * (1 - (y / w) ** 2) * -1 + comfort, y))
    for i in range(n + 1):            # outside dome, back across
        y = w - 2 * w * i / n
        pts.append((r_in + t - dome * (y / w) ** 2 * .6 + 0, y))
    # in the XZ plane we revolve a profile drawn in (radius, y): place it as (x=radius, y=y, z=0) and spin about Y
    wire = Polyline(*[(x, y, 0) for x, y in pts], close=True)
    face = make_face(wire)
    band = revolve(face, Axis.Y, 360)
    return band, r_in


def shank_profile_band(size, width_fn, thick_fn, *, n=48, comfort=.22, ridge=0.0):
    """A band whose width and thickness change round the finger (tapered / knife-edge shoulders).
    width_fn(a), thick_fn(a): mm at angle a from the top (0) to the bottom (pi)."""
    r_in = us_inner_diameter(size) / 2
    sections = []
    for i in range(n):
        a = i * TAU / n
        aa = abs(((a + math.pi) % TAU) - math.pi)
        w, t = width_fn(aa) / 2, thick_fn(aa)
        rad = Vector(math.sin(a), 0, math.cos(a))
        tang = Vector(math.cos(a), 0, -math.sin(a))
        pts = []
        m = 10
        for j in range(m + 1):
            y = -w + 2 * w * j / m
            pts.append(rad * (r_in + comfort * (1 - (1 - (y / w) ** 2))) + Vector(0, y, 0))
        for j in range(m + 1):
            y = w - 2 * w * j / m
            # outside: a soft dome, or a knife-edge ridge down the middle
            out = t - .3 * (y / w) ** 2 if not ridge else t - ridge * abs(y / w) ** 1.15
            pts.append(rad * (r_in + out) + Vector(0, y, 0))
        sections.append(Polyline(*pts, close=True))
    # two half lofts (a single closed loft through 48 sections is fragile), joined at top and bottom
    half = n // 2
    a = Solid.make_loft(sections[:half + 1])
    b = Solid.make_loft(sections[half:] + [sections[0]])
    return a.fuse(b), r_in


# --- settings -----------------------------------------------------------------------------------------------------

@dataclass
class Piece:
    name: str
    metal: list = field(default_factory=list)       # (name, solid)
    stones: list = field(default_factory=list)      # (name, solid, cut)
    info: dict = field(default_factory=dict)
    instances: dict = field(default_factory=dict)

    def add_metal(self, name, solid):
        self.metal.append((name, solid))

    def add_stone(self, name, solid, cut, proto=None, loc=None):
        """proto/loc: the stone is `proto` placed by Location `loc` (lets the app share one mesh for all of them)."""
        self.stones.append((name, solid, cut))
        if proto is not None:
            self.instances[name] = (proto, loc)


def _place(stone: Stone, z, spin=0.0, at=(0, 0), tilt=None):
    s = stone.solid.rotate(Axis.Z, spin)
    if tilt is not None:   # tilt: (axis, degrees) applied before moving
        s = s.rotate(tilt[0], tilt[1])
    return s.moved(Location((at[0], at[1], z)))


def claw_path(angle, girdle_r, girdle_z, crown_h, table_r, *, root=(0.95, None), rail=None, bite=.55, claw_r=.4):
    """Points for a claw at polar angle `angle` round the head: from its root up the pavilion, round the girdle,
    then bent over so the filed tip lies on the crown `bite` mm in from the girdle."""
    out = Vector(math.cos(angle), math.sin(angle), 0)
    at = lambda r, z: tuple(out * r + Vector(0, 0, z))
    crown_at = lambda r: girdle_z + crown_h * min(1, max(0, (girdle_r - r) / max(girdle_r - table_r, 1e-6)))
    root_r, root_z = root
    pts = [at(root_r, root_z)]
    if rail:
        pts.append(at(rail[0] + .08, rail[1]))
    tip = girdle_r - bite
    pts += [at(girdle_r + .05, girdle_z - .7), at(girdle_r + claw_r * .55, girdle_z + .05),
            at(girdle_r + claw_r * .2, crown_at(girdle_r - .12) + claw_r * .55), at(tip, crown_at(tip) + claw_r * .42)]
    return pts


def table_of(stone):
    return .57 if stone.cut not in STEP_CUTS else .62


def _scale_xy(solid, sx, sy, sz=1.0):
    from build123d import Matrix
    return solid.transform_geometry(Matrix([[sx, 0, 0, 0], [0, sy, 0, 0], [0, 0, sz, 0]]))


def claw_angles(stone: Stone, prongs=4):
    """Where the claws go round each shape (degrees, in the stone's own frame: length along X).
    Corners for square and oblong shapes, the point(s) of a pear, marquise or heart get their own V claw."""
    corner = math.degrees(math.atan2(stone.width, stone.length))
    if stone.cut == 'round':
        return [(45 if prongs == 4 else 30) + i * 360 / prongs for i in range(prongs)]
    if stone.cut == 'pear':
        return [0, 75, 150, 210, 285]
    if stone.cut == 'marquise':
        return [0, 65, 115, 180, 245, 295]
    if stone.cut == 'heart':
        return [0, 115, 180, 245]
    if prongs == 6:
        return [corner, 90, 180 - corner, 180 + corner, 270, 360 - corner]
    return [corner, 180 - corner, 180 + corner, 360 - corner]


def _ring_on_outline(stone: Stone, k, z, tube_r):
    """A wire ring following the stone's outline at k times its size (a gallery rail)."""
    pts = [(stone.outline(t) * k * math.cos(t), stone.outline(t) * k * math.sin(t), z) for t in [i * TAU / 72 for i in range(72)]]
    path = Spline(*[Vector(*q) for q in pts], periodic=True)
    sec = Face(Wire.make_circle(tube_r, Plane(origin=path.position_at(0), z_dir=path.tangent_at(0))))
    from build123d import sweep
    try:
        r = sweep(sec, path)
        return r.solids()[0] if r.solids() else r
    except Exception:          # a sharp point (heart) can defeat the sweep: an oval wire of the same reach instead
        rx, ry = stone.outline(0) * k, stone.outline(math.pi / 2) * k
        return _scale_xy(Solid.make_torus(1, tube_r / min(rx, ry)), rx, ry, min(rx, ry)).moved(Location((0, 0, z)))


def solitaire_head(piece: Piece, stone: Stone, seat_z, *, prongs=4, claw_r=.48, rails=True, root_z=None, rail_k=.62, trellis=False, tulip=False):
    """Basket head: claws rising from the band, two gallery rails, the centre stone with its girdle at
    seat_z + clearance. Claws sit on the stone's actual outline. Returns (girdle z, rail z)."""
    girdle_z = seat_z + stone.pavilion + .7                        # culet well clear of the band
    piece.add_stone('Centre stone', _place(stone, girdle_z), stone.cut)
    rail_z = girdle_z - stone.pavilion * .62
    for i, deg in enumerate(claw_angles(stone, prongs)):
        a = math.radians(deg)
        R = stone.outline(a)
        root = (min(R * rail_k, 1.0) * .95, seat_z - .25) if root_z is None else (R * rail_k, root_z)
        pts = claw_path(a, R, girdle_z + stone.girdle_top, stone.crown, R * table_of(stone), root=root,
                        rail=(R * rail_k, rail_z) if root_z is None else None, claw_r=claw_r * .8)
        if trellis:
            # the claw starts a quarter-turn round from where it ends: neighbouring claws cross like a lattice
            sweep_back = math.radians(38 if i % 2 else -38)
            lower = 2 if root_z is None else 1
            for k in range(lower):
                x, y, z = pts[k]
                ca, sa = math.cos(sweep_back), math.sin(sweep_back)
                pts[k] = (x * ca - y * sa, x * sa + y * ca, z)
        radius = lambda u, cr=claw_r: cr * (1 - .18 * min(1, u / .7) - .08 * max(0, (u - .7) / .3))
        if tulip:     # petals: each claw widens into a flat leaf as it rises and cups the stone
            radius = lambda u, cr=claw_r: cr * (.75 + .25 * math.sin(math.pi * min(1, u * 1.1)))
            piece.add_metal('Petal %d' % i, tube(pts, radius, sections=28, flat_tip=.22, flatten=(2.6, .55)))
        else:
            piece.add_metal('Claw %d' % i, tube(pts, radius, sections=26, flat_tip=.82))
    if rails:
        piece.add_metal('Gallery rail', _ring_on_outline(stone, rail_k, rail_z, .27))
        piece.add_metal('Upper rail', _ring_on_outline(stone, .86, girdle_z - stone.pavilion * .22, .22))
    return girdle_z, rail_z


def halo(piece: Piece, centre: Stone, girdle_z, *, melee=1.3, gap=.18, drop=0.0, name='Halo'):
    """Small stones round the centre stone following its outline, in a frame with drilled seats and shared beads."""
    m = gem('round', melee)
    off = gap + melee / 2 + .08
    from shapely.geometry import Polygon
    shape = Polygon([(centre.outline(t) * math.cos(t), centre.outline(t) * math.sin(t)) for t in [i * TAU / 360 for i in range(360)]])
    def ring_at(d):
        """The outline grown by d mm all round (round corners), as a closed list of points."""
        g = shape.buffer(d, quad_segs=24) if d else shape
        return list(g.exterior.coords)[:-1]
    path = ring_at(off)
    seg = [math.dist(path[i], path[(i + 1) % len(path)]) for i in range(len(path))]
    L = sum(seg)
    n = max(8, int(L / (melee * 1.1)))
    def at_length(s):
        s %= L
        for i, d in enumerate(seg):
            if s <= d:
                (x0, y0), (x1, y1) = path[i], path[(i + 1) % len(path)]
                f = s / d if d else 0
                return x0 + (x1 - x0) * f, y0 + (y1 - y0) * f
            s -= d
        return path[0]
    centres = [at_length(k * L / n) for k in range(n)]
    gaps = [at_length((k + .5) * L / n) for k in range(n)]
    z = girdle_z - centre.girdle_top - m.crown * .2 - .15 - drop
    top = z - m.girdle_top                                           # frame top at the small stones' girdle
    frame_h = m.pavilion + .4
    def outline_wire(d, zz):
        return Polyline(*[(x, y, zz) for x, y in ring_at(off + d)[::2]], close=True)
    outer = Solid.make_loft([outline_wire(melee / 2 + .22, top), outline_wire(melee / 2 + .17, top - .25),
                             outline_wire(melee / 2 - .2, top - frame_h)])
    inner = Solid.extrude(Face(outline_wire(-melee / 2 - .12, top - frame_h - 1)), Vector(0, 0, frame_h + 2))
    frame = outer.cut(inner)
    seats = []
    for k, (x, y) in enumerate(centres):
        loc = Location((x, y, z)) * Location((0, 0, 0), (0, 0, 1), 7 * k)
        piece.add_stone('%s stone %02d' % (name, k), m.solid.moved(loc), 'round', m.solid, loc)
        seats += m.seat(hole=melee * .28).moved(Location((x, y, z))).solids()
    piece.add_metal('%s frame' % name, frame.cut(*seats))
    # shared beads between neighbours, one each side of the row (along the row's normal)
    for k, (x, y) in enumerate(gaps):
        x2, y2 = at_length((k + .5) * L / n + .05)
        tx, ty = x2 - x, y2 - y; tl = math.hypot(tx, ty) or 1
        nx, ny = ty / tl, -tx / tl
        for d in (melee / 2 * .74, -melee / 2 * .74):
            piece.add_metal('%s bead' % name, Solid.make_sphere(.17).moved(Location((x + nx * d, y + ny * d, top + .08))))
    piece.info['halo_stones'] = n
    return z, top - frame_h


def pave_band(piece: Piece, size, thickness, *, melee=1.15, per_side=10, start=None, step=1.27):
    """Shoulder pavé: stones down the top of the band either side of the head, in drilled seats with shared beads."""
    band_name, band = piece.metal[0]
    r_in = us_inner_diameter(size) / 2
    outer = r_in + thickness
    m = gem('round', melee)
    a0 = start if start is not None else 3.2 / outer
    cutters, rows = [], []
    for side in (-1, 1):
        ang, row = side * a0, []
        for j in range(per_side):
            radial = Vector(math.sin(ang), 0, math.cos(ang))
            row.append(ang)
            at = radial * (outer + .03)
            # stone girdle just above the metal, table facing out from the band
            loc = Location(tuple(at)) * Location((0, 0, 0), (0, 1, 0), math.degrees(ang)) * Location((0, 0, 0), (0, 0, 1), (j * 37) % 45)
            piece.add_stone('Pave stone %s %02d' % ('L' if side < 0 else 'R', j), m.solid.moved(loc), 'round', m.solid, loc)
            cut = m.seat(hole=.3)
            cutters += [c.rotate(Axis.Y, math.degrees(ang)).moved(Location(tuple(radial * outer))) for c in cut.solids()]
            ang += side * step / outer
        rows.append((side, row))
    piece.metal[0] = (band_name, band.cut(*cutters))
    for side, row in rows:
        edges = [row[0] - side * .5 * step / outer] + [(row[i] + row[i + 1]) / 2 for i in range(len(row) - 1)] + [row[-1] + side * .5 * step / outer]
        for ang in edges:
            radial = Vector(math.sin(ang), 0, math.cos(ang))
            for off in (-1, 1):
                c = radial * (outer + .07) + Vector(0, off * .44, 0)
                piece.add_metal('Pave bead', Solid.make_sphere(.19).moved(Location(tuple(c))))
    piece.info['pave_stones'] = 2 * per_side


def cathedral_arches(piece: Piece, r_out, rail_r, rail_z, *, width=1.9, thick=1.35, spread=48):
    """The band's shoulders lift off the band, following its curve, and sweep up in arches to the head's rail."""
    for side in (-1, 1):
        a0 = math.radians(spread)
        rmid = r_out - thick * .45
        start = Vector(side * rmid * math.sin(a0), 0, rmid * math.cos(a0))
        t0 = Vector(-side * math.cos(a0), 0, math.sin(a0))                 # along the band, toward the top
        top = Vector(side * (rail_r + .1), 0, rail_z + .05)
        mid = Vector(side * (rail_r + (rmid * math.sin(a0) - rail_r) * .42), 0, (start.Z + top.Z) / 2 + .9)
        path = Spline(start, mid, top, tangents=(t0, Vector(-side * .5, 0, .85).normalized()))
        secs, n = [], 16
        for i in range(n + 1):
            u = i / n
            p = path.position_at(u); t = path.tangent_at(u)
            w = width * (1 - .42 * u ** 1.3); h = thick * (1 - .38 * u)
            pl = Plane(origin=p, x_dir=Vector(0, 1, 0), z_dir=t)
            secs.append(_rounded_rect(pl, w, h))
        piece.add_metal('Cathedral arch %s' % ('L' if side < 0 else 'R'), Solid.make_loft(secs))


def _rounded_rect(pl, w, h, r=None):
    r = r or min(w, h) * .42
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(5):
            a = math.radians(a0 + k * 22.5)
            pts.append(pl.from_local_coords((cx + r * math.cos(a), cy + r * math.sin(a), 0)))
    return Polyline(*pts, close=True)


def head_foot(piece: Piece, z, r=1.5):
    """A low rounded collet where the claws gather, sunk into the band so it reads as one piece of metal."""
    piece.add_metal('Head foot', _ellipsoid(r, r * .62, .7).moved(Location((0, 0, z))))


def _ellipsoid(a, b, c):
    from build123d import Matrix
    s = Solid.make_sphere(1)
    return s.transform_geometry(Matrix([[a, 0, 0, 0], [0, b, 0, 0], [0, 0, c, 0]]))


# --- rings --------------------------------------------------------------------------------------------------------

BANDS = ('comfort', 'tapered', 'knife')


def _band(piece, size, width, thickness, style='comfort'):
    """The shank: 'comfort' (even comfort-fit), 'tapered' (wider and heavier under the head, slimmer under the
    finger) or 'knife' (a ridge down the outside that catches the light)."""
    if style == 'comfort':
        band, r_in = shank_comfort(size, width, thickness)
    elif style == 'tapered':
        band, r_in = shank_profile_band(size, lambda a: width * (1.35 - .45 * a / math.pi), lambda a: thickness * (1.08 - .16 * a / math.pi))
    elif style == 'knife':
        band, r_in = shank_profile_band(size, lambda a: width * 1.05, lambda a: thickness * 1.1, ridge=.55)
    else:
        raise ValueError(style)
    piece.add_metal({'comfort': 'Comfort-fit band', 'tapered': 'Tapered band', 'knife': 'Knife-edge band'}[style], band)
    piece.info['band_style'] = style
    piece.info.update(size_us=size, inner_diameter_mm=round(2 * r_in, 2), band_width_mm=width, band_thickness_mm=thickness)
    return r_in, r_in + thickness


def _head_along_finger(piece, head: Piece, stone: Stone):
    """Fancy shapes are worn with their length along the finger: turn the head a quarter about the vertical."""
    turn = 90 if stone.length > stone.width * 1.02 or stone.cut in ('pear', 'marquise', 'heart') else 0
    for name, solid in head.metal:
        piece.add_metal(name, solid.rotate(Axis.Z, turn) if turn else solid)
    for name, solid, cut in head.stones:
        inst = head.instances.get(name)
        if inst and turn:
            inst = (inst[0], Location((0, 0, 0), (0, 0, 1), turn) * inst[1])
        piece.add_stone(name, solid.rotate(Axis.Z, turn) if turn else solid, cut, *(inst or ()))
    piece.info.update(head.info)


def ring_solitaire(size=7, cut='round', length=6.5, *, prongs=4, band=(1.9, 1.65), band_style='comfort', trellis=False):
    """Solitaire in a basket: comfort-fit band (or tapered / knife-edge), two gallery rails, filed claws.
    trellis: the claws cross over each other in pairs on their way up (a woven basket)."""
    p = Piece('Solitaire basket')
    r_in, top = _band(p, size, *band, style=band_style)
    stone = gem(cut, length)
    head_foot(p, top - .1)
    h = Piece('head')
    gz, _ = solitaire_head(h, stone, top + .6, prongs=prongs, trellis=trellis)
    _head_along_finger(p, h, stone)
    p.info.update(setting='trellis' if trellis else 'solitaire', centre_cut=cut, centre_ct=round(carat(stone), 2))
    return p


def ring_halo(size=7, cut='round', length=6.0, *, melee=1.25, band=(1.8, 1.6), pave=True):
    """Halo: the centre stone in four claws, ringed by small stones in a drilled frame the claws carry, and a
    pavé band."""
    p = Piece('Halo')
    r_in, top = _band(p, size, *band)
    if pave:
        pave_band(p, size, band[1], start=(stone_reach := 5.2) / (r_in + band[1]))
    stone = gem(cut, length)
    head_foot(p, top - .1, r=1.7)
    h = Piece('head')
    gz, _ = solitaire_head(h, stone, top + .9, prongs=4, rails=False)
    hz, hbottom = halo(h, stone, gz, melee=melee)
    h.add_metal('Under gallery', _ring_on_outline(stone, .66, (hbottom + top) / 2 + .2, .3))
    _head_along_finger(p, h, stone)
    p.info.update(setting='halo', centre_cut=cut, centre_ct=round(carat(stone), 2))
    return p


def ring_cathedral(size=7, cut='round', length=6.5, *, band=(2.0, 1.7)):
    """Cathedral: the band's shoulders rise in arches either side of a four-claw basket and hold it up."""
    p = Piece('Cathedral')
    r_in, top = _band(p, size, *band)
    stone = gem(cut, length)
    h = Piece('head')
    rail_z = top + 1.3 + stone.pavilion + .7 - stone.pavilion * .62
    solitaire_head(h, stone, top + 1.3, prongs=4, root_z=rail_z)
    _head_along_finger(p, h, stone)
    # the arches meet the rail across the finger: the rail's reach along X once the head is turned
    turned = stone.length > stone.width * 1.02 or stone.cut in ('pear', 'marquise', 'heart')
    reach = (stone.outline(math.pi / 2) if turned else stone.outline(0)) * .62
    cathedral_arches(p, top, reach, rail_z, width=band[0], thick=band[1] * .9)
    p.info.update(setting='cathedral', centre_cut=cut, centre_ct=round(carat(stone), 2))
    return p


def bezel_cup(piece: Piece, stone: Stone, seat_z, *, wall=.45, lip=.22):
    """A bezel: a metal collar round the whole girdle, its lip burnished a little over the crown, tapering down
    into the band, open underneath to let light into the stone. Returns the girdle z."""
    girdle_z = seat_z + stone.pavilion * .9 + .5
    piece.add_stone('Centre stone', _place(stone, girdle_z), stone.cut)
    def wire(d, z, k=1.0):
        q = [((stone.outline(t) * k + d) * math.cos(t), (stone.outline(t) * k + d) * math.sin(t), z) for t in [i * TAU / 96 for i in range(96)]]
        return Polyline(*q, close=True)
    top = girdle_z + stone.girdle_top + stone.crown * .18
    outer = Solid.make_loft([wire(wall, top), wire(wall + .08, girdle_z - stone.pavilion * .25),
                             wire(0, girdle_z - stone.pavilion * .7, .62), wire(0, seat_z - .3, .3)])
    # inside: the stone's own shape (a little roomy), opened right through below so light gets in
    seat = stone.solid.scale(1.01).moved(Location((0, 0, girdle_z)))
    window = Solid.extrude(Face(wire(0, seat_z - 2, .55)), Vector(0, 0, girdle_z - seat_z + 2))
    above = Solid.extrude(Face(wire(-lip, top - .01)), Vector(0, 0, 2))
    piece.add_metal('Bezel', outer.cut(seat, window, above))
    return girdle_z


def ring_bezel(size=7, cut='round', length=6.5, *, band=(1.9, 1.65)):
    """Bezel: the stone held all round by a collar, modern and snag-free."""
    p = Piece('Bezel')
    r_in, top = _band(p, size, *band)
    stone = gem(cut, length)
    h = Piece('head')
    bezel_cup(h, stone, top + .35)
    _head_along_finger(p, h, stone)
    p.info.update(setting='bezel', centre_cut=cut, centre_ct=round(carat(stone), 2))
    return p


def ring_hidden_halo(size=7, cut='round', length=6.5, *, melee=1.1, band=(1.8, 1.6)):
    """Hidden halo: a four-claw solitaire with a ring of small stones tucked under the girdle, seen from the side."""
    p = Piece('Hidden halo')
    r_in, top = _band(p, size, *band)
    stone = gem(cut, length)
    head_foot(p, top - .1)
    h = Piece('head')
    gz, _ = solitaire_head(h, stone, top + .9, prongs=4)
    halo(h, stone, gz, melee=melee, gap=-melee * .78, drop=stone.pavilion * .42, name='Hidden halo')
    _head_along_finger(p, h, stone)
    p.info.update(setting='hiddenhalo', centre_cut=cut, centre_ct=round(carat(stone), 2))
    return p


def ring_six_claw(size=7, cut='round', length=6.5, *, band=(1.8, 1.6)):
    """Six-claw solitaire (fancy shapes keep their own claw plan; oblong shapes gain claws on the long sides)."""
    p = ring_solitaire(size, cut, length, prongs=6, band=band)
    p.name = 'Six-claw'; p.info['setting'] = 'sixclaw'
    return p


def ring_three_stone(size=7, cut='round', length=6.2, *, side=.6, band=(2.0, 1.65)):
    """Three-stone: the centre stone with a smaller round brilliant either side, each in its own basket,
    the side heads set down the shoulders and leaning in."""
    p = Piece('Three-stone')
    r_in, top = _band(p, size, *band)
    stone = gem(cut, length)
    head_foot(p, top - .1)
    h = Piece('head')
    gz, _ = solitaire_head(h, stone, top + .6, prongs=4)
    _head_along_finger(p, h, stone)
    sl = length * side
    st = gem('round', sl)
    across = (stone.width if stone.length > stone.width * 1.02 or stone.cut in ('pear', 'marquise', 'heart') else stone.length) / 2
    ang = (across + sl / 2 + .2) / (top + 1.2)          # side baskets close in against the centre's claws
    for sgn, nm in ((-1, 'L'), (1, 'R')):
        sh = Piece('side')
        solitaire_head(sh, st, top + .15, prongs=4, claw_r=.38, rails=True)
        for name, solid in sh.metal:
            p.add_metal('Side %s %s' % (nm, name), solid.rotate(Axis.Y, math.degrees(sgn * ang)))
        for name, solid, c in sh.stones:
            p.add_stone('Side stone %s' % nm, solid.rotate(Axis.Y, math.degrees(sgn * ang)), c)
        p.add_metal('Side %s foot' % nm, _ellipsoid(1.1, .8, .55).moved(Location((0, 0, top - .1))).rotate(Axis.Y, math.degrees(sgn * ang)))
    p.info.update(setting='threestone', centre_cut=cut, centre_ct=round(carat(stone), 2), side_ct=round(2 * carat(st), 2))
    return p


def ring_trellis(size=7, cut='round', length=6.5, **kw):
    """Trellis: a solitaire whose claws cross in pairs, a woven basket seen from the side."""
    p = ring_solitaire(size, cut, length, trellis=True, **kw)
    p.name = 'Trellis'
    return p


def ring_toi_et_moi(size=7, cut='round', length=5.6, *, second='pear', band=(1.9, 1.6)):
    """Toi et moi ("you and me"): two stones side by side on a bypass, the centre-cut stone and a pear,
    each in its own claws, set on a diagonal across the finger."""
    p = Piece('Toi et moi')
    r_in, top = _band(p, size, *band)
    a, b = gem(cut, length), gem(second, length * 1.05)
    for stone, sign, nm in ((a, -1, 'Centre stone'), (b, 1, 'Second stone')):
        h = Piece('h')
        solitaire_head(h, stone, top + .45, prongs=4, claw_r=.44)
        reach = max(stone.length, stone.width) / 2 + .25
        # set on a diagonal: each head leans out along the band and is nudged along the finger the other way
        ang = math.degrees(sign * reach * .82 / (top + 1))
        turn = 90 + sign * 35 if stone.length > stone.width * 1.02 or stone.cut in ('pear', 'marquise', 'heart') else sign * 35
        mv = lambda s_, sg=sign, an=ang, tu=turn: s_.rotate(Axis.Z, tu).moved(Location((0, -sg * .9, 0))).rotate(Axis.Y, an)
        h.add_metal('Foot', _ellipsoid(1.15, .85, .55).moved(Location((0, 0, top - .1))))   # each basket roots in its own low foot
        for name, solid in h.metal:
            p.add_metal('%s %s' % (nm, name), mv(solid))
        for name, solid, c in h.stones:
            p.add_stone(nm, mv(solid), c)
    p.info.update(setting='toietmoi', centre_cut=cut, centre_ct=round(carat(a), 2), second_ct=round(carat(b), 2))
    return p


def ring_eternity(size=7, *, melee=2.0, band=(2.4, 1.8)):
    """Eternity band: round brilliants all the way round, in drilled seats with shared beads (no centre stone)."""
    p = Piece('Eternity')
    r_in, top = _band(p, size, *band)
    outer = r_in + band[1]
    step = melee * 1.08
    n = int(TAU * outer / step)
    step = TAU * outer / n
    pave_band(p, size, band[1], melee=melee, per_side=n // 2, start=step / 2 / outer, step=step)
    p.info.update(setting='eternity', stones=n)
    return p


def ring_tulip(size=7, cut='round', length=6.5, *, band=(1.9, 1.65)):
    """Tulip: the claws open out into flat petals that cup the stone, like a tulip head."""
    p = Piece('Tulip')
    r_in, top = _band(p, size, *band)
    stone = gem(cut, length)
    head_foot(p, top - .1)
    h = Piece('head')
    solitaire_head(h, stone, top + .6, prongs=4, claw_r=.5, tulip=True)
    _head_along_finger(p, h, stone)
    p.info.update(setting='tulip', centre_cut=cut, centre_ct=round(carat(stone), 2))
    return p


def milgrain(piece: Piece, r, a_from, a_to, *, y, bead=.11, pitch=.3, name='Milgrain'):
    """A row of tiny beads (milgrain) along the band at radius r and width offset y, from angle a_from to a_to."""
    n = max(2, int(abs(a_to - a_from) * r / pitch))
    for i in range(n + 1):
        a = a_from + (a_to - a_from) * i / n
        # each grain its own part named '... bead': the exporter shares one small sphere mesh across all of them
        piece.add_metal(name + ' bead', Solid.make_sphere(bead).moved(Location((r * math.sin(a), y, r * math.cos(a)))))


def ring_vintage(size=7, cut='round', length=7.6, *, band=(2.3, 1.7), melee=1.2, per_side=9):
    """Vintage cathedral (after a reference jewellery film): a tulip head held up by cathedral arches, a small accent
    stone set in each arch, pavé down the shoulders and milgrain beading along both edges of the pavé."""
    p = Piece('Vintage cathedral')
    r_in, top = _band(p, size, *band)
    start = math.radians(35)
    pave_band(p, size, band[1], melee=melee, per_side=per_side, start=start, step=melee + .1)
    end = start + per_side * (melee + .1) / top
    for side in (-1, 1):
        for y in (-1, 1):
            milgrain(p, top + .03, side * (start - .1), side * (end + .05), y=y * (band[0] / 2 - .12))
    stone = gem(cut, length)
    h = Piece('head')
    rail_z = top + 1.3 + stone.pavilion + .7 - stone.pavilion * .62
    solitaire_head(h, stone, top + 1.3, prongs=4, claw_r=.52, tulip=True, root_z=rail_z)
    _head_along_finger(p, h, stone)
    turned = stone.length > stone.width * 1.02 or stone.cut in ('pear', 'marquise', 'heart')
    reach = (stone.outline(math.pi / 2) if turned else stone.outline(0)) * .62
    cathedral_arches(p, top, reach, rail_z, width=band[0] * .8, thick=band[1] * .8, spread=33)
    # an accent stone in each arch, in a small collar, table facing out to the side
    acc = gem('round', 1.5)
    for side in (-1, 1):
        x0 = side * (reach + .55)
        z0 = rail_z - 1.0
        loc = Location((x0, 0, z0)) * Location((0, 0, 0), (0, 1, 0), side * 90)
        p.add_stone('Accent stone %s' % ('L' if side < 0 else 'R'), acc.solid.moved(loc), 'round', acc.solid, loc)
        collar = Solid.make_torus(.86, .18).moved(Location((0, 0, -.05))).moved(loc)
        p.add_metal('Accent collar %s' % ('L' if side < 0 else 'R'), collar)
    p.info.update(setting='vintage', centre_cut=cut, centre_ct=round(carat(stone), 2))
    return p


def ring_split(size=7, cut='round', length=6.5, *, band=(1.9, 1.65), split_at=42):
    """Split shank: each shoulder divides into two slim rails that open out and carry the head between them."""
    p = Piece('Split shank')
    r_in, top = _band(p, size, *band)
    w, t = band
    # cut the band away over the top where it splits
    a0 = math.radians(split_at)
    wedge = Polyline((0, 0, 0), (40 * math.sin(-a0), 0, 40 * math.cos(-a0)), (0, 0, 40), (40 * math.sin(a0), 0, 40 * math.cos(a0)), close=True)
    cutter = Solid.extrude(Face(wedge).moved(Location((0, -5, 0))), Vector(0, 10, 0))
    p.metal[0] = (p.metal[0][0], p.metal[0][1].cut(cutter))
    stone = gem(cut, length)
    h = Piece('head')
    _, rail_z = solitaire_head(h, stone, top + .6, prongs=4)
    _head_along_finger(p, h, stone)
    turned = stone.length > stone.width * 1.02 or stone.cut in ('pear', 'marquise', 'heart')
    half_along = (stone.outline(0) if turned else stone.outline(math.pi / 2)) * .62     # rail half-span along the finger
    rmid = r_in + t / 2
    a1 = math.radians(2.5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            secs = []
            n = 14
            pts = []
            for i in range(n + 1):
                u = i / n
                a = sx * (a0 + math.radians(1.5) - (a0 + math.radians(1.5) - a1) * u)    # starts at the cut, matching the band
                y = sy * (w * .25 + (half_along + .25 - w * .25) * u ** 1.6)
                rr = rmid + (rail_z - .15 - rmid) * u ** 2.5               # rising at the end into the gallery rail
                pts.append(Vector(rr * math.sin(a), y, rr * math.cos(a)))
            for i in range(n + 1):
                tg = (pts[min(i + 1, n)] - pts[max(i - 1, 0)]).normalized()
                pl = Plane(origin=pts[i], x_dir=Vector(0, 1, 0).cross(tg).normalized(), z_dir=tg)
                secs.append(_rounded_rect(pl, w * (.5 - .06 * u), t * (.98 - .14 * u), r=min(w * .5, t) * .3))
            p.add_metal('Split rail', Solid.make_loft(secs))
    p.info.update(setting='split', centre_cut=cut, centre_ct=round(carat(stone), 2))
    return p
