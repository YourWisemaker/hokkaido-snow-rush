"""Snow Samurai: laced armour over the skier's own jacket and trousers, which are painted as a silk under-robe. Nothing here is simulated. Run by skier_wardrobe.py.
The crest is our own: a six-armed snow crystal between two swept feathers.
"""
from skier_costume import *

LACQUER, IRON, GOLD, SILK, HIDE = range(FIRST, FIRST + 5)  # LACQUER plates are laced with silk, painted by their place on the plate
CLOTH = {}


def plate(g, o, d, lift, part, tilt=.004, thick=.0035, **how):
    """One lame. o: (rows, across, 3) from its top edge to its bottom edge. The bottom stands out by `tilt`, the ends dive under."""
    n, m = o.shape[:2]
    ends = 1 - np.abs(np.linspace(-1, 1, m)) ** 10
    out = lift + tilt * np.linspace(0, 1, n)[:, None] + thick * ends
    rows, up = np.concatenate([o[:1], o, o[-1:]]), np.concatenate([out[:1] - thick * 1.6, out, out[-1:] - thick * 1.6])
    return laid(trim(g, rows, np.broadcast_to(d, (n, m, 3))[[0, *range(n), -1]], up, 0, part, close=False, **how), n + 2)


def subset(mesh, tris):
    """The points these triangles use, as a small skier of its own that is quick to pose."""
    used, tri = np.unique(tris, return_inverse=True); head, p, _, n, part, cloth, bi, bw, tuck = mesh
    return head, p[used], tri.reshape(-1, 3), n[used], part[used], cloth[used], bi[used], bw[used], tuck[used]


# ---------- the shell round the trunk: hoops that keep their shape and turn as a whole ----------
HOOPS = np.linspace(1.330, 1.032, 7)  # edges of six lames, from the armpits to the sash
FULL = 1  # the first lame leaves the arms free, the others close round the body
BOARD = 1.378  # upper edge of the breast plate
level = lambda y: {b: float(v[0]) for b, v in w_trunk(V(0, y, 0)[None]).items()}


def oval(d, size):
    """Distance to the shell in the directions d (n, 3). size: half width, depth in front, depth behind."""
    rx, rf, rb = size
    return (np.abs(d[:, 0] / rx) ** 2.35 + np.abs(d[:, 2] / np.where(d[:, 2] < 0, rf, rb)) ** 2.35) ** (-1 / 2.35)


def fit_hoops(mesh, bands, gap=.008):
    """Sizes of level hoops that clear the clothes in every pose, one for each (lower, upper) band. Even from top to bottom."""
    q = mesh[1][np.unique(mesh[2])]; used = np.unique(mesh[2]); keep = used[(sleeve_share(q) < .3) & (np.abs(q[:, 0]) < .185)]
    mids = [(a + b) / 2 for a, b in bands]
    size = np.array([[np.interp(y, YS, RX) + .012, np.interp(y, YS, RZ) + .012, np.interp(y, YS, RZ) + .012] for y in mids]); seen = [[] for _ in mids]
    for M in poses():
        low = base_in(mesh, M)[keep]
        for i, (a, b) in enumerate(bands):
            local = skin(low, np.linalg.inv(blend(M, level(mids[i]), 1))[[0] * len(low)]) - V(0, 0, np.interp(mids[i], YS, CZ))
            seen[i].append(local[(local[:, 1] > a - .004) & (local[:, 1] < b + .004)])
    for i, at in enumerate(seen):
        at = np.concatenate(at); far = np.hypot(at[:, 0], at[:, 2]) + gap; d = at * V(1, 0, 1) / np.hypot(at[:, 0], at[:, 2])[:, None]
        for _ in range(200):
            out = far > oval(d, size[i])
            if not out.any(): break
            side = np.abs(d[out, 0]) > .88
            for k, hit in enumerate((side, ~side & (d[out, 2] < 0), ~side & (d[out, 2] >= 0))): size[i][k] += .001 * hit.any()
    print('hoops, mm', np.round(size * 1000).astype(int).tolist())
    for _ in range(6): size[1:-1] = np.maximum(size[1:-1], (size[:-2] + size[2:]) / 2 - .003)
    return size


def lame(top, low, size, under, part, half=None, n=72):
    """One lame of the shell. size, under: of its upper and its lower edge. half: width to either side when it does not close, negative behind."""
    y = (top + low) / 2; c = V(0, 0, np.interp(y, YS, CZ))
    if half is None: th = np.linspace(0, 2 * np.pi, n + 1)
    else: th = np.linspace(-1, 1, 25) * abs(half) + (np.pi if half > 0 else 0)
    d = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); ends = 0 if half is None else .006 * np.abs(np.linspace(-1, 1, 25)) ** 12
    upper, lower = oval(d, size) - ends, oval(d, under) - ends
    rows = [c + V(0, h, 0) + d * r[:, None] for h, r in ((top + .024, upper - .009), (top + .024, upper - .006), (top, upper), (y, (upper + lower) / 2 + .001), (low, lower), (low, lower - .005))]
    m = facing(strip(rows), np.tile(d, (6, 1)))
    return laid(loose_piece(m, level(y), part), 6)


def cuirass(size):
    for i, (top, low) in enumerate(zip(HOOPS, HOOPS[1:])):
        under = np.maximum(size[i] + .005, size[min(i + 1, len(size) - 1)] + .009)  # its edge lies over the next lame
        for half in (None,) if i >= FULL else (.95, -.95): yield lame(top, low, size[i], under, LACQUER, half)
    for half in (.80, -.80):
        yield lame(BOARD, HOOPS[0], size[0] - .003, size[0] + .004, LACQUER, half)
        m = lame(BOARD + .012, BOARD - .002, size[0] - .005, size[0] - .002, HIDE, half * .97); m['p'][:, 1] -= .002; yield m


def sash(size):
    """Folded silk tied over the lower edge of the shell."""
    prof = [(.016, -.006), (.016, .003), (.009, .0065), (.003, .004), (-.004, .0070), (-.011, .0045), (-.022, .003), (-.022, -.006)]
    th, d = spin(72); c = V(0, 1.018, np.interp(1.018, YS, CZ)); r = oval(d, size + .003)
    m = facing(strip([c + V(0, h, 0) + d * (r + l)[:, None] for h, l in prof], True), np.tile(d, (len(prof), 1)))
    return loose_piece(m, level(1.018), SILK)


# ---------- the skirt: eight stiff panels that hang from the sash ----------
PANELS, LAMES, TALL = 8, 4, .053
HANG = .988  # the bend of the hip rules a panel only below this height


flat = lambda q: unit(np.cross(q[4, -1] - q[4, 0], q[4, 6] - q[1, 6]))  # across a lame of 6 rows, downwards, to the body


def buried(tree, p, n, deep, gap):
    """How far a point has to go along n to leave the body and stand `gap` above it, 0 if it does already."""
    at, nor, _, far = tree.ray_cast(Vector(p - n * gap), Vector(n), deep)
    return far if at is not None and nor.dot(Vector(n)) > 0 else 0.


def hang(tree, top, across, half, gap=.006):
    """Turns a panel's lames, one by one, as close to the plumb line as the body lets them. Returns the direction down and the outward normal of each."""
    out = unit(np.cross(across, V(0, 1, 0)))
    ways = np.linspace(-.35, 2.0, 48); down = lambda a: out * np.sin(a) - V(0, 1, 0) * np.cos(a); face = lambda a: out * np.cos(a) + V(0, 1, 0) * np.sin(a)
    def hits(at, a): return sum(buried(tree, at + down(a) * TALL * k + across * half * w, face(a), .5, gap) > 0 for k in (.4, .7, 1.05) for w in (-1, -.5, 0, .5, 1))
    found, at, last = [], top, None
    for j in range(LAMES):
        cost = [hits(at, a) + .5 * min(hits(at + down(a) * TALL, b) for b in ways[::3] if a - .6 < b < a + .25) if last is None or a > last - .5 else 99 for a in ways]
        last = ways[int(np.argmin(cost))]; found.append((down(last), face(last))); at = at + down(last) * TALL
    return found


def skirt(mesh, size):
    """Each lame stays flat. Where it lies when the hips are straight and when they are bent is worked out on the body, and corrected as a whole in every other pose."""
    M0, M1 = pose(0.), pose(1.); trees = [BVHTree.FromPolygons(base_in(mesh, M).tolist(), mesh[2].tolist()) for M in (M0, M1)]
    c = V(0, 0, np.interp(HANG, YS, CZ)); th = np.linspace(0, 2 * np.pi, 721); d = np.stack([np.sin(th), 0 * th, np.cos(th)], 1)
    line = c + d * oval(d, size + .001)[:, None]; way = np.concatenate([[0], np.cumsum(length(np.diff(line, axis=0)))])
    at = lambda s: np.array([np.interp(s, way, line[:, k]) for k in range(3)])
    lames = []
    for i in range(PANELS):
        a, b = at(way[-1] * i / PANELS), at(way[-1] * (i + 1) / PANELS); mid, across = (a + b) / 2 + V(0, HANG, 0), unit(b - a); half = length(b - a) / 2 - .009
        side = 'R' if mid[0] > 0 else 'L'
        flank = abs(mid[0]) > .12 and mid[2] < c[2]; ways = []
        for M, tree in zip((M0, M1), trees):
            B = blend(M, {'pelvis': 1.}, 1); top, x = skin(mid[None], B)[0], unit(B[0, :3, :3] @ across)
            if flank and M is M1: x = V(0, 0, np.sign(across[2]))  # beside the raised thigh, not across it
            ways.append((top, x, hang(tree, top, x, half)))
        print('panel', i, 'turns, degrees', [[round(float(np.degrees(np.arctan2(f[1], -g[1])))) for g, f in h] for *_, h in ways])
        for j in range(LAMES):
            k = (j + .5) / LAMES; w = {'pelvis': 1 - k, 'hip' + side: k}
            wide = half + .0022 * j; u = np.linspace(-1, 1, 12); bow = -.10 * wide * u ** 2 - .004 * np.abs(u) ** 14
            shape = []
            for top, x, turns in ways:
                start = top + sum((turns[n][0] * TALL for n in range(j)), V(0, 0, 0)); go, face = turns[j]
                rows = [start + go * s + x * (u * wide)[:, None] + face * (bow + l)[:, None] for s, l in ((-.010, -.004), (-.010, -.0005), (0, .0005), (TALL * .5, .0035), (TALL, .0065), (TALL, .001))]
                shape.append(np.concatenate(rows))
            shape = [skin(q, np.linalg.inv(blend(M, w, 72))) for q, M in zip(shape, (M0, M1))]
            piece = laid(loose_piece(facing(strip(shape[0].reshape(6, 12, 3)), np.tile(ways[0][2][j][1], (72, 1))), w, LACQUER), 6)
            piece['delta'] = np.clip(shape[1] - shape[0], -REACH, REACH); lames.append(piece)
    head = mesh[0]
    for _ in range(3):
        worst = 0
        for M in poses():
            tree = BVHTree.FromPolygons(base_in(mesh, M).tolist(), mesh[2].tolist())
            for i in range(PANELS):
                for j in range(LAMES):
                    x = lames[i * LAMES + j]; B = blend(M, x['w'], 72); bend = bends(head, M, x['p'], np.full(72, FIRST)); q = skin(x['p'] + x['delta'] * bend[:, None], B).reshape(6, 12, 3)
                    n = -flat(q)
                    push = 0.
                    for p in q[2:5, ::2].reshape(-1, 3): push = max(push, buried(tree, p, n, .06, .003))
                    if push < .0005: continue
                    worst = max(worst, push); bent = float(sstep(.15, .45, bend.mean()))
                    for o in range(LAMES):  # the panel turns about its upper edge up to here, and goes along below
                        y = lames[i * LAMES + o]; move = np.linalg.solve(B[0, :3, :3], n) * push * min(1, (o + .5) / (j + .5))
                        y['p'] = y['p'] + move * (1 - bent); y['delta'] = np.clip(y['delta'] + move * bent / max(bend.mean(), .4), -REACH, REACH)
        print('panels moved', round(worst * 1000, 1), 'mm')
    return lames


def shoulder_guards():
    """Six lames hung over each upper arm. They turn with it, so a sleeve can never come through."""
    down, out = unit(EL - S), unit(V(.225, .16, .01)); out = unit(out - (out @ down) * down); across = np.cross(down, out)
    w = np.linspace(-1, 1, 11)
    for i in range(6):
        a = -.026 + i * .036; lift = .070 + .0035 * i
        def row(s, h): return S + down * s + out * (h - .030 * w[:, None] ** 2) + across * (w[:, None] * (.088 + .002 * i))
        rows = [row(a, lift - .001), row(a, lift + .003), row(a + .021, lift + .005), row(a + .042, lift + .0065), row(a + .042, lift + .002), row(a, lift - .001)]
        m = facing(strip(rows), np.tile(out, (66, 1)) * np.repeat([0, 1, 1, 1, 0, -1], 11)[:, None])
        for x, b in ((m, 'upperR'), (mirror(*m, {})[:3], 'upperL')): yield laid(loose_piece(x, solid(b)(x[0]), LACQUER), 6)


def sleeves_and_shins(jacket, trousers):
    ribs = lambda n: np.cos(np.arange(n) / n * 2 * np.pi * 9)
    for side in (1, -1):
        s = V(side, 1, 1); m = 54
        arm = only(jacket, lambda q: side * q[:, 0] > .28)
        d = spin(m, SD, UP)[1] * s; fs = np.array([-.205, -.203, -.17, -.13, -.09, -.078, -.076])
        o = np.stack([np.tile((HA + F * f) * s, (m, 1)) for f in fs])
        lift = np.array([-.002, .005, .006, .006, .006, .005, -.002])[:, None] + .0022 * np.maximum(ribs(m), 0)[None] * (np.abs(fs + .14) < .06)[:, None]
        yield stiffen(laid(trim(arm, o, np.broadcast_to(d, o.shape), lift, 0, IRON, far=.11, blur=8), 7), 'foreR' if side > 0 else 'foreL', 0)
        # Shins and knees: plates in front, open behind.
        leg = only(trousers, lambda q: side * q[:, 0] > 0); th = np.linspace(-1.75, 1.75, 34) + np.pi
        d = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); axis = lambda y: (K + (A - K) * (K[1] - y) / (K[1] - A[1])) * s
        o = np.stack([np.tile(axis(y), (34, 1)) for y in np.linspace(.490, .300, 6)])
        ridges = .0025 * np.maximum(np.cos((th - np.pi) * 6), 0)
        yield plate(leg, o, d, .006 + ridges[None], IRON, tilt=.002, blur=8, far=.17)
        cap = np.linspace(-1.1, 1.1, 18) + np.pi; dc = np.stack([np.sin(cap), 0 * cap, np.cos(cap)], 1)
        o = np.stack([np.tile(axis(.555) + V(0, y, 0), (18, 1)) for y in np.linspace(.060, -.062, 7)])
        dome = .006 + .012 * np.sqrt(np.clip(1 - np.linspace(-1, 1, 7) ** 2, 0, 1))[:, None] * np.cos(cap - np.pi)[None]
        yield stiffen(plate(leg, o, dc, dome, LACQUER, tilt=0, blur=8, far=.17), 'kneeR' if side > 0 else 'kneeL')


BOWL = HC + V(0, .010, .006)


def bowl(p):
    """Iron bowl of riveted ribs, open below, with a gilt-ringed hole on top."""
    q = p - BOWL; th = np.arctan2(q[..., 0], q[..., 2])
    ribs = .0020 * np.maximum(np.cos(th * 16), 0) ** 4 * sstep(.022, .05, np.hypot(q[..., 0], q[..., 2]))
    d = smax(ell(p, BOWL, (.121, .132, .137)) - ribs, -ell(p, BOWL, (.112, .123, .128)), .002)
    return smax(d, HD[1] + .046 - p[..., 1] - .22 * p[..., 2], .003)


def rim_of(th, r=0., y=0.):
    """On the lower edge of the bowl, r further out and y higher."""
    d = np.stack([np.sin(th), 0 * th, np.cos(th)], 1)
    at = BOWL + d * (V(.121, 0, .137) + r)
    at[:, 1] = HD[1] + .046 - .22 * at[:, 2] + y
    return at


def helmet():
    def head(m, part, rows=0):
        x = loose_piece(m, solid('head')(m[0]), part)
        return laid(x, rows) if rows else x
    yield head(surface(bowl, BOWL - V(.13, .06, .15), BOWL + V(.13, .15, .15), .0046, .16), IRON)
    knob = BOWL + V(0, .134, 0)
    yield head(surface(lambda p: np.minimum.reduce([cone(p, knob, knob + V(0, .014, 0), .010, .007), cone(p, knob - V(0, .004, 0), knob, .021, .017)]), knob - .026, knob + .028, .0030, .30), GOLD)
    # Peak, over the goggles.
    th = np.linspace(-1.12, 1.12, 26) + np.pi; far = np.cos(th - np.pi) ** .6
    rows = [rim_of(th, -.004, .004), rim_of(th, .003, .005)] + [rim_of(th, .046 * f * far[:, None], .005 - .020 * f ** 1.5 * far) for f in (.4, .8, 1.)] + [rim_of(th, .044 * far[:, None], -.019 * far), rim_of(th, .010 * far[:, None], -.001)]
    yield head(facing(strip(rows), np.tile(V(0, 1, -.4), (7 * 26, 1)) * np.repeat([0, 1, 1, 1, 0, -1, -1], 26)[:, None]), IRON)
    # Neck guard: four laced lames from temple to temple, short enough to clear the back in a tuck.
    th = np.linspace(-2.02, 2.02, 40)
    for i in range(4):
        r, y = .002 + .013 * i, -.004 - .026 * i
        rows = [rim_of(th, r, y + .004), rim_of(th, r + .004, y + .004), rim_of(th, r + .011, y - .012), rim_of(th, r + .017, y - .028), rim_of(th, r + .012, y - .028), rim_of(th, r, y)]
        yield head(facing(strip(rows), np.tile(np.stack([np.sin(th), 0 * th, np.cos(th)], 1), (6, 1)) * np.repeat([0, 1, 1, 1, 0, -1], 40)[:, None]), LACQUER, 6)
    for s in (1, -1):  # turned-back ends of the top lame
        at = rim_of(np.array([s * 2.10]), .020, -.004)[0]
        yield head(surface(lambda p: box(p, at + V(s * .016, .004, -.004), (.024, .026, .0022), .002, (unit(V(s, 0, .55)), V(0, 1, 0), unit(V(-.55 * s, 0, 1)))), at - .05, at + .05, .0032, .25), HIDE)
    yield head(surface(crest, HD + V(-.125, .050, -.200), HD + V(.125, .300, -.040), .0026, .16), GOLD)
    chin = [rim_of(np.array([s * 1.72]), -.012, -.006)[0] for s in (1, -1)]; knot = HD + V(0, -.112, -.068)
    ties = lambda p: np.minimum.reduce([smin(cone(p, c, HD + V(s * .066, -.070, -.030), .0040, .0040), cone(p, HD + V(s * .066, -.070, -.030), knot, .0040, .0040), .004) for c, s in zip(chin, (1, -1))] + [ell(p, knot, (.012, .009, .009))])
    yield head(surface(ties, HD + V(-.13, -.13, -.10), HD + V(.13, .08, .06), .0032, .22), SILK)


def crest(p):
    c = HD + V(0, .128, -.156); q = p - c; x, y = q[..., 0], q[..., 1]
    r, a = np.hypot(x, y), np.arctan2(x, y)
    a = np.abs((a + np.pi / 6) % (np.pi / 3) - np.pi / 6); u, v = r * np.cos(a), r * np.sin(a)
    line = lambda ax, ay, bx, by, w: seg(np.stack([u, v], -1), np.array([ax, ay]), np.array([bx, by]))[1] - w
    star = np.minimum.reduce([line(0, 0, .050, 0, .0036), line(.022, 0, .034, .013, .0026), line(.036, 0, .045, .010, .0024), np.abs(r - .013) - .0024])
    bend = np.abs(x) + .55 * (y - .02) ** 2 / .1
    t, d = seg(np.stack([bend, y], -1), np.array([.026, -.044]), np.array([.106, .142]))
    blade = d - .0125 * np.sin(np.pi * np.clip(t * .92 + .08, 0, 1)) ** .7
    blade = blade + .0016 * (np.abs(np.sin(t * 34 + 9 * d / .012)) > .93)  # barbs
    flat_ = np.maximum(np.minimum(star, blade), np.abs(q[..., 2] - .30 * y + .10 * np.abs(x) ** 1.5) - .0026)  # leans back with the bowl
    return np.minimum(flat_, cone(p, c + V(0, -.040, -.012), c + V(0, -.044, .030), .0055, .0070))


def bow(back):
    """Silk knot between the shoulder blades, two loops and two tassels."""
    at = V(0, 1.330, back)
    f = lambda p: np.minimum.reduce([ell(p, at, (.013, .012, .010))] + [np.abs(length((mir(p) - at - V(.030, .006, 0)) / V(.026, .015, .5)) - 1) * .013 - .0042 + 3 * np.maximum(np.abs(p[..., 2] - back) - .006, 0)]
                                    + [cone(mir(p), at, at + V(.016, -.070, .002), .0042, .0042), cone(mir(p), at + V(.016, -.070, .002), at + V(.020, -.135, .003), .0062, .0115)])
    m = surface(f, at - V(.07, .16, .03), at + V(.07, .04, .03), .0032, .28)
    return loose_piece(m, solid('chest')(m[0]), SILK)


def straps(g):
    """Narrow padded straps over the shoulders, from the breast plate to the back."""
    for s in (1, -1):
        a = np.linspace(-1.40, 1.40, 18); d = np.stack([0 * a, np.cos(a), np.sin(a)], 1)
        o = np.stack([np.tile(V(s * (.098 + w), 1.375, .010), (18, 1)) for w in np.linspace(-.013, .013, 7)])
        yield trim(g, o, np.broadcast_to(d, o.shape), .009 * (1 - np.abs(np.linspace(-1, 1, 7)) ** 4)[:, None] - .001 + 0 * a[None], 0, HIDE, close=False, blur=6)


# Hidden at all times: the lower sleeves, and the jacket inside the shell. Without its folds in there the shell can sit close.
CUTS = [GAUNTLET, [JACKET, *F, HA @ F - .180, .28], [JACKET, 0, 1, 0, 1.015, 0, 1.285, .172], [JACKET, 0, 1, 0, 1.28, 0, 1.335, .115]]


def dress():
    mesh = read_skier(False); _, p, t, _, part, cloth, *_ = mesh
    jacket, trousers = base_garment(mesh, JACKET, w_jacket), base_garment(mesh, PANTS, w_pants)
    torso = only(jacket, lambda q: sleeve_share(q) < .5)
    hips = t[cloth[t[:, 0]] & ((part[t[:, 0]] == JACKET) & (p[t][:, :, 1].max(1) < 1.07) | (part[t[:, 0]] == PANTS) & (p[t][:, :, 1].min(1) > .40))]
    t = t[~unseen(p, t, part, CUTS)]; trunk_, seat = subset(mesh, t[cloth[t[:, 0]] & (part[t[:, 0]] == JACKET)]), subset(mesh, hips)
    size = fit_hoops(trunk_, [*zip(HOOPS[1:], HOOPS)] + [(.996, 1.036)])
    x, y, _ = np.moveaxis(p[t].mean(1), -1, 0); arm = sleeve_share(p[t].mean(1)) > .5
    under = lambda where: [over_base(mesh, t[cloth[t[:, 0]] & np.isin(part[t[:, 0]], (JACKET, PANTS)) & where])]
    bands, limbs = [*straps(torso)], [*sleeves_and_shins(jacket, trousers)]
    rest(mesh, bands, under(~arm & (y > 1.3)), .004, 3, most=.03, even=.03); rest(mesh, limbs, under(arm | (y < .66)), .003, 2, most=.012)
    back = np.interp(1.330, YS, CZ) + size[0][2]
    pieces = [*skirt(seat, size[-1]), *cuirass(size[:-1]), sash(size[-1]), *bands, *shoulder_guards(), *limbs, *helmet(), bow(back + .012)]
    write_costume('samurai', mesh, [], pieces, [*HATS, CARD, 'zip'], CUTS)
