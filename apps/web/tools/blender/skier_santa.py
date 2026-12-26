"""Santa: a velvet coat to the thigh with fur trims and a belt, and a floppy hat. Run by skier_wardrobe.py."""
from skier_costume import *

WAIST = 1.065  # middle of the belt


def coat_blank(p):
    y = p[..., 1]
    k = np.clip((WAIST - y) / .30, 0, 1)
    rx, rz, cz = .172 + .066 * k, .128 + .062 * k, .036 - .006 * k
    q = np.stack([p[..., 0] / rx, (p[..., 2] - cz) / rz], -1)
    skirt = ((np.abs(q) ** 2.2).sum(-1) ** (1 / 2.2) - 1) * np.minimum(rx, rz) * .92
    skirt = smax(smax(skirt, y - WAIST - .03, .03), .64 - y, .02)
    slope = sstep(1.30, 1.44, y)  # close over the shoulders, roomy below: anything else stands up square
    top = trunk(p, .024) + .015 * slope
    return smin(smin(smax(top, WAIST - .06 - y, .03), skirt, .03), arms(p, .028) + .018 * slope, .06)


CUTS = [(V(0, .715, .04), V(0, -1, -.06)), *JACKET_CUTS[1:]]


def w_coat(p):
    """As the jacket, but the skirt spans both legs instead of splitting between them."""
    R = sstep(-.09, .09, p[:, 0]); q = mir(p)
    legs_ = add(mul(leg_w(q, 'R'), R), mul(leg_w(q, 'L'), 1 - R))
    hip = sstep(1.08, .99, p[:, 1])
    return with_arms(add(mul(w_trunk(p), 1 - hip), mul(legs_, hip)), p)


def sew_coat(get):
    belt = lambda p: np.exp(-((p[:, 1] - WAIST) / .028) ** 2) * (sleeve_share(p) < .5)
    return garment('coat', coat_blank, (-.52, .62, -.34), (.52, 1.62, .32), .0125, CUTS, w_coat, body, w_body, ((-.50, .50, -.32), (.50, 1.52, .28)),
                   pin=lambda p: np.maximum.reduce([sstep(.105, .092, np.hypot(p[:, 0], p[:, 2])) * (p[:, 1] > 1.44), sstep(-.098, -.082, (mir(p) - HA) @ F), .10 * belt(p)]),
                   grow=lambda p: np.where(sleeve_share(p) > .5, .045 - .045 * sstep(1.28, 1.40, p[:, 1]), .016 - .012 * sstep(1.28, 1.40, p[:, 1])) - .12 * belt(p), stiff=2.2, hole=NECK_HOLE, below=get('pants'), reach=REACH)


CLOTH = {'coat': (sew_coat, w_coat)}


VELVET, FUR, LEATHER, BRASS, HATCLOTH = range(FIRST, FIRST + 5)
PILE = .015  # length of the fur beyond its backing


def trims(g):
    n = 72
    th, d = spin(n)
    # Hem: find where the cloth ends in every direction, then fold a fat band round the edge.
    off = g['a'] - V(0, 0, .03); low = g['a'][:, 1] < .9
    turn_ = np.arctan2(off[low, 0], off[low, 2])
    edge = np.array([g['a'][low, 1][np.cos(turn_ - a) > .994].min() for a in th])
    for _ in range(4): edge = (np.roll(edge, 1) + edge + np.roll(edge, -1)) / 3
    prof = [(.070, -.003), (.066, .006), (.054, .011), (.038, .013), (.022, .013), (.008, .011), (.008, .003), (.008, -.007), (.040, -.009)]
    drop = [0, 0, 0, 0, 0, -.004, -.010, -.010, 0]
    o = np.stack([np.stack([0 * th, edge + h, 0 * th + .03], 1) for h, _ in prof])
    yield trim(g, o, np.broadcast_to(d, o.shape), np.repeat([[l] for _, l in prof], n, 1), np.array(drop)[:, None, None] * V(0, 1, 0), FUR, fur=PILE, far=.33)
    # Down the front, sunk away under the belt.
    ys = np.linspace(edge[n // 2] + .068, 1.492, 40); xs = np.linspace(-1, 1, 9)
    belt = np.exp(-((ys - WAIST) / .040) ** 6)
    rise = .012 * (1 - np.abs(xs) ** 4) - .002
    o = np.stack([np.stack([x * .030 + 0 * ys, ys, 0 * ys - .03], 1) for x in xs])
    yield trim(g, o, np.broadcast_to(V(0, 0, -1), o.shape), rise[:, None] * (1 - belt) - .020 * belt, 0, FUR, close=False, blur=4, fur=PILE * .8)
    fluff = [(-.146, -.003, 0), (-.143, .006, 0), (-.130, .011, 0), (-.112, .013, 0), (-.094, .012, 0), (-.080, .009, .004), (-.076, .001, .010), (-.076, -.007, .010), (-.100, -.009, 0)]
    for side in (1, -1): yield cuff(only(g, lambda q: np.abs(q[:, 0]) > .28), fluff, FUR, side, fur=PILE * .9)
    # Leather bridges the folds of the cloth.
    yield waistband(g, WAIST, [(-.026, -.004), (-.0275, .003), (-.0255, .0058), (0, .0062), (.0255, .0058), (.0275, .003), (.026, -.004)], LEATHER)


def buckle(at):
    def f(p):
        q = p - at
        q = np.stack([q[..., 0], q[..., 1], q[..., 2] + 6 * q[..., 0] ** 2 * -1], -1)  # bent round the waist
        ring = smax(box(q, V(0, 0, 0), (.041, .036, .0042), .010), -box(q, V(0, 0, 0), (.0275, .0225, .02), .005), .003)
        return np.minimum(ring, cone(q, V(-.034, 0, -.004), V(.032, 0, -.006), .0036, .0030))
    return surface(f, at - V(.05, .045, .02), at + V(.05, .045, .02), .0032, .30)


def collar_ring(n=56):
    th, out = spin(n); front = np.exp(-((th - np.pi) / .5) ** 2)
    mid = np.stack([.096 * np.sin(th), 1.507 + .008 * np.cos(th) - .030 * front - .012 * np.abs(np.sin(th)), .094 * np.cos(th) * (1 + .06 * front)], 1)
    return roll(mid, out, .024, .029, 14)


SPINE_ = [(V(0, .016, .004), .100, .117), (V(0, .050, .006), .096, .112), (V(0, .084, .008), .090, .107), (V(.004, .114, .020), .072, .088), (V(.014, .124, .050), .053, .058),
          (V(.032, .126, .082), .042, .044), (V(.054, .110, .110), .034, .035), (V(.074, .080, .130), .027, .027), (V(.088, .046, .142), .021, .021), (V(.095, .018, .148), .015, .015)]
END = HC + V(.098, -.004, .150)


def hat_cloth(m=36, rows=38):
    """Velvet cone, slumped back over the right ear. Creases gather on the inside of the bend."""
    u, k = np.linspace(0, 1, rows), np.linspace(0, 1, len(SPINE_))
    def smooth_(v):
        v = np.array(v, float); x = np.interp(u, k, v)
        for _ in range(6): x[1:-1] = (x[:-2] + 2 * x[1:-1] + x[2:]) / 4
        return x
    c = np.stack([smooth_([s[0][i] for s in SPINE_]) for i in range(3)], 1)
    rx, rz = smooth_([s[1] for s in SPINE_]), smooth_([s[2] for s in SPINE_])
    th = np.arange(m) / m * 2 * np.pi
    along = np.gradient(c, axis=0); along /= length(along)[:, None]
    rings, mids = [], []
    for i in range(rows):
        e1 = unit(V(1, 0, 0) - along[i][0] * along[i]); e2 = np.cross(e1, along[i])
        fold = 1 + (.035 * np.sin(u[i] * 58 + 1.6 * np.cos(th - .6)) + .020 * np.sin(u[i] * 91 + th * 2)) * sstep(.22, .40, u[i]) + .016 * np.sin(th * 5 + u[i] * 9) * sstep(0, .2, u[i])
        rings.append(c[i] + HC + (np.sin(th) * rx[i] * fold)[:, None] * e1 + (np.cos(th) * rz[i] * fold)[:, None] * e2); mids.append(np.tile(c[i] + HC, (m, 1)))
    mesh = strip(rings, True)
    return facing(mesh, mesh[0] - np.concatenate(mids)), np.repeat(u, m)


def hat_band(n=56):
    """Fat fur round the brow, above the goggles in front and over their strap behind."""
    th = np.arange(n) / n * 2 * np.pi
    mid = hat_ring(th, .026, 1.045)
    out = mid - HC; out[:, 1] = 0
    return roll(mid, out / length(out)[:, None], .017, .029)


CUTS_BASE = [[PANTS, .35, 1, .4, .842, 0], GAUNTLET]


def dress(coat):
    mesh = read_skier()
    _, p, t, _, part, *_ = mesh
    low = lower(wristed(coat), 7200)
    t = t[~unseen(p, t, part, CUTS_BASE)]
    under = t[(part[t[:, 0]] == PANTS) & (p[t][:, :, 1].min(1) > .54) | (part[t[:, 0]] == GLOVE) & (((mir(p) - HA) @ F)[t].max(1) < -.06)]
    settle(mesh, low, [over_base(mesh, under)], .010, 5, np.abs(low['a'][:, 0]) > .28)
    pieces = list(trims(low))
    rest(mesh, pieces[:1], [over_base(mesh, under)], .006)
    along = (mir(low['a']) - HA) @ F
    for band, near in zip(pieces[2:], [(along > -.140) & (low['a'][:, 0] > .28), (along > -.140) & (low['a'][:, 0] < -.28), np.abs(low['a'][:, 1] - WAIST) < .045]): pinch(mesh, low, band, near)
    front = on_cloth(low, V(0, WAIST, .036)[None], V(0, 0, -1)[None])[0]
    pieces.append(rigid_piece(low, buckle(V(0, WAIST, .036 - front - .013)), V(0, WAIST, .036 - front), BRASS))
    c = collar_ring(); pieces.append(loose_piece(c, w_collar(c[0]), FUR, PILE))
    (hp, hn, ht), u = hat_cloth(); k = sstep(.46, .74, u)
    pieces.append(loose_piece((hp, hn, ht), {'hat': 1 - k, 'pom': k}, HATCLOTH)); hair = over_base(mesh, t[part[t[:, 0]] == HAIR]); rest(mesh, pieces[-1:], [hair], .005, 4, True)
    b = hat_band(); pieces.append(loose_piece(b, solid('hat')(b[0]), FUR, PILE)); rest(mesh, pieces[-1:], [hair], .003, 4, True)
    ball = surface(lambda q: length(q - END) - .026, END - .04, END + .04, .006, .5); pieces.append(loose_piece(ball, solid('pom')(ball[0]), FUR, .022))
    write_costume('santa', mesh, [(coat, low, VELVET, lambda q: panels(JACKET, q))], pieces, [JACKET, *HATS, CARD, 'zip'], CUTS_BASE)
