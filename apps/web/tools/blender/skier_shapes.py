"""Shapes of the skier as signed distance fields, plus skin weights. Used by skier.py.
Axes are the game's: +x right, +y up, -z forward, metres. Joint positions must match REST in src/sim/ragdoll.ts.
A 1.75 m adult: 0.44 m thigh, 0.42 m shin, 0.23 m from chin to crown.
"""
import numpy as np

V = lambda *a: np.array(a, float)
A, K, H = V(.13, .15, .04), V(.13, .555, -.07), V(.095, .975, .055)
P, C, N, HD = V(0, .995, .05), V(0, 1.27, .02), V(0, 1.485, .0), V(0, 1.635, -.02)
S, EL, HA = V(.19, 1.43, .01), V(.35, 1.205, -.05), V(.425, 1.045, -.25)
BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'hat', 'pom', 'hem', 'zip', 'pass', 'tail'] + [b + s for s in 'LR' for b in
         ['hip', 'thigh', 'knee', 'shin', 'boot', 'ski', 'arm', 'upper', 'elbow', 'fore', 'hand', 'pole', 'strap']]
JACKET, PANTS, BOOT, METAL, GLOVE, SKIN, HAIR, HAT, POM, STRAP, LENS, BUFF, SKI, BASE, BIND, SHAFT, GRIP, CARD = range(18)

unit = lambda v: v / np.linalg.norm(v)
sstep = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
length = lambda v: np.sqrt((v * v).sum(-1))


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


smax = lambda a, b, k: -smin(-a, -b, k)


def seg(p, a, b):
    """Position along a-b (0..1) and distance from it."""
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return t, length(p - a - t[..., None] * ab)


def cone(p, a, b, ra, rb):
    t, d = seg(p, a, b)
    return d - (ra + (rb - ra) * t)


def ell(p, c, r):
    r = V(*r)
    q = (p - c) / r
    k = length(q)
    return k * (k - 1) / np.maximum(length(q / r), 1e-6)


def box(p, c, h, r, ax=None):
    q = p - c
    if ax is not None: q = q @ np.stack(ax).T
    q = np.abs(q) - V(*h) + r
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


mir = lambda p: np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
ridge = lambda x: 1 - np.abs(np.sin(x))  # sharp crest, round valley

F = unit(HA - EL)  # along the forearm
UP = unit(V(0, 1, 0) - F[1] * F)  # along the pole
SD = np.cross(F, UP)
SHIN = unit(A - K)

# ---------- the body under the clothes ----------
YS = [.86, .93, 1.0, 1.08, 1.16, 1.26, 1.35, 1.42, 1.465, 1.50, 1.54]
RX = [.140, .166, .164, .146, .141, .158, .170, .156, .120, .084, .060]
RZ = [.098, .112, .108, .096, .096, .112, .114, .098, .078, .066, .058]
CZ = [.066, .064, .052, .036, .026, .016, .014, .012, .010, .006, .004]


def torso(p, ease=0.):
    y = p[..., 1]
    rx, rz, cz = (np.interp(y, YS, v) for v in (RX, RZ, CZ))
    rx, rz = rx + ease, rz + ease
    q = np.stack([p[..., 0] / rx, (p[..., 2] - cz) / rz], -1)
    k = ((np.abs(q) ** 2.35).sum(-1)) ** (1 / 2.35)  # squarer than an ellipse, as a ribcage is
    return (k - 1) * np.minimum(rx, rz) * .92


def trunk(p, ease=0.):
    q = mir(p)
    d = smax(torso(p, ease), p[..., 1] - 1.56, .02)
    if ease < .04:  # rounded underneath
        low = np.stack([p[..., 0], np.minimum(p[..., 1], 1.0), p[..., 2]], -1)
        d = smax(d, ell(low, V(0, 1.0, .055), (.19 + ease, .165 + ease, .15 + ease)) - .6 * np.maximum(p[..., 1] - 1.0, 0), .05)
    else: d = smax(d, .72 - p[..., 1], .02)  # a skirt, for the jacket's lower edge
    d = smin(d, ell(q, V(.072, .925, .108), (.086 + ease, .088 + ease, .078 + ease)), .04)
    return smin(d, ell(q, S + V(-.026, -.026, 0), (.070 + ease, .062 + ease, .068 + ease)), .06)


def legs(p, e0, e1, e2, e3):
    q = mir(p)
    d = smin(cone(q, H + V(.004, -.02, .006), K, .090 + e0, .060 + e1), cone(q, K, K + SHIN * .37, .058 + e2, .050 + e3), .03)
    return smin(d, ell(q, K + V(0, .010, -.022), (.052 + e1, .070 + e1, .046 + e1)), .03)


def arms(p, ease=0.):
    q = mir(p)
    return smin(cone(q, S, EL, .054 + ease, .043 + ease), cone(q, EL, HA - F * .06, .043 + ease, .031 + ease), .02)


def body(p):
    return smin(smin(trunk(p), legs(p, 0, 0, 0, 0), .04), arms(p), .03)


# ---------- garment blanks: the cut of the cloth before it is worn ----------
def jacket_blank(p):
    return smin(smin(smax(trunk(p, .019), .98 - p[..., 1], .02), smax(trunk(p, .0401), p[..., 1] - .97, .03), .10), arms(p, .024), .05)


def pants_blank(p):
    seat = smax(trunk(p, .009), p[..., 1] - 1.12, .02)
    d = smin(seat, legs(p, .013, .034, .040, .056), .045)
    return smin(d, cone(mir(p), K + SHIN * .2, K + SHIN * .45, .092, .108), .03)


NECK_HOLE = .088  # the collar stands in it
JACKET_CUTS = [(V(0, .845, .05), V(0, -1, -.10)), (HA - F * .070, F), ((HA - F * .070) * V(-1, 1, 1), F * V(-1, 1, 1))]
PANTS_CUTS = [(V(0, 1.055, 0), V(0, 1, 0)), (K + SHIN * .375, unit(SHIN + V(0, 0, .10)))]


under_pants = lambda p: np.minimum.reduce([body(p), boot(mir(p)), power_strap(mir(p)) - .004, buckles(mir(p)) - .002])


# ---------- collar ----------
def stand_collar(n=56):
    th = np.arange(n) / n * 2 * np.pi
    rows = []
    for y, k in ((-.050, .008), (-.02, .0075), (.02, .007), (.052, .0065), (.0585, .003), (.0585, -.002), (.052, -.0055), (.02, -.006), (-.03, -.007)):
        r = .0745 + .10 * max(-y, 0) + .10 * max(y, 0) + k + .0016 * np.sin(th * 5 + y * 50) + .0012 * np.sin(th * 11 - y * 30)
        dip = .012 * np.exp(-(np.sin(th) / .3) ** 2) * (np.cos(th) < 0)
        rows.append(np.stack([r * np.sin(th) * 1.02, y - dip * (y > 0) + .008 * np.cos(th) * (y > 0), r * np.cos(th)], 1) + N + V(0, .008, -.002))
    m = strip(rows, True)
    c = m[0] - N - V(0, .008, -.002); c[:, 1] = 0
    side = np.repeat([1, 1, 1, 1, .5, -.5, -1, -1, -1], n)
    return facing(m, c * side[:, None])


# ---------- boots, right foot ----------
def boot(p):
    x, y, z = p[..., 0] - A[0], p[..., 1], p[..., 2] - A[2]
    q = np.stack([x, y, z], -1)
    foot = box(q, V(0, .092, -.055), (.047, .040, .150), .034)
    foot = smin(foot, ell(q, V(0, .125, -.070), (.043, .050, .100)), .03)
    d = smin(foot, ell(q, V(0, .110, .052), (.044, .068, .052)), .03)
    d = d - .0035 * sstep(.004, -.004, x - .010 + .15 * (z + .05)) * sstep(.10, .115, y)  # shell overlap
    d = d + .0030 * np.exp(-((z + .012 - .6 * (y - .10)) / .003) ** 2) * sstep(.095, .105, y)  # shell panel line
    d = d + .0022 * np.exp(-((y - .090) / .0025) ** 2)  # groove above the sole
    d = smin(d, box(q, V(0, .062, -.050), (.036, .014, .168), .005), .005)
    n = -SHIN
    a = V(0, .15, 0)
    s = (q - a) @ n
    cuff = cone(q, a - n * .01, a + n * .19, .058, .063)
    cuff = smax(cuff, s - .185 + .40 * np.maximum(z + .03, 0) - .10 * np.maximum(-z - .02, 0), .008)
    cuff = smax(cuff, -.030 - s + .5 * np.maximum(-z - .02, 0), .006) - .0028 * sstep(.004, -.004, x - .012)
    d = np.minimum(d, cuff)
    d = smin(d, ell(q, V(.058, .152, .012), (.007, .013, .013)), .002)  # cuff pivot
    liner = np.abs(cone(q, a, a + n * .3, .054, .056)) - .006
    d = np.minimum(d, smax(smax(liner, s - .215, .008), .12 - s, .004))
    return smax(d, -smax(cone(q, a, a + n * .3, .048, .050), -s + .13, .01), .004)


def buckles(p):
    q = p - V(A[0], 0, A[2])
    n = -SHIN
    d = np.full(p.shape[:-1], 9.)
    for z, y in [(-.100, .128), (-.048, .150)]:  # two across the foot
        arch = np.abs(np.hypot(q[..., 0] / .047, (q[..., 1] - .098) / (y - .094)) - 1.07) * .043 - .0032
        d = np.minimum(d, smax(smax(arch, np.abs(q[..., 2] - z) - .007, .002), .100 - q[..., 1], .002))
        d = np.minimum(d, box(q, V(.050, .122, z), (.0055, .018, .010), .003, (unit(V(1, .5, 0)), unit(V(-.5, 1, 0)), V(0, 0, 1))))
    for h in (.045, .110):  # two round the shin
        c = V(0, .15, 0) + n * h
        off = (q - c) - ((q - c) @ n)[..., None] * n
        ring = smax(np.abs(length(off) - .0655) - .0030, np.abs((q - c) @ n) - .007, .002)
        d = np.minimum(d, smax(ring, q[..., 2] - c[2] - .01, .003))
        d = np.minimum(d, box(q, c + V(.060, 0, -.028), (.006, .010, .022), .003))
    return d


def power_strap(p):
    q = p - V(A[0], .15, A[2])
    s = q @ -SHIN
    r = length(q + s[..., None] * SHIN)
    return smax(np.abs(r - .0665) - .0035, np.abs(s - .168) - .018, .003)


# ---------- gloves, right hand ----------
def glove(p):
    q = np.stack([(p - HA) @ F, (p - HA) @ UP, (p - HA) @ SD], -1)  # along the arm, up the pole, across the palm
    d = box(q, V(-.030, .001, -.021), (.030, .040, .015), .013)  # back of the hand
    d = smin(d, box(q, V(-.040, 0, -.006), (.022, .036, .020), .015), .01)
    for i in range(4):
        y, r = .0335 - i * .0222, (.0118, .0122, .0118, .0106)[i]
        a, b, c, e = V(-.004, y, -.026), V(.027, y, -.014), V(.026, y - .001, .013), V(.003, y - .002, .025)
        f = smin(smin(cone(q, a, b, r * 1.08, r), cone(q, b, c, r, r * .96), .004), cone(q, c, e, r * .96, r * .88), .004)
        d = smin(d, f, .0022)
    th = smin(cone(q, V(-.045, .020, .012), V(-.014, .036, .024), .0165, .0135), cone(q, V(-.014, .036, .024), V(.018, .034, .021), .0135, .0110), .006)
    d = smin(d, th, .004)
    ang = np.arctan2(q[..., 1], q[..., 2])
    cuff = cone(q, V(-.045, 0, -.004), V(-.115, 0, 0), .033, .022) - .0012 * np.sin(ang * 9 + q[..., 0] * 90)
    d = smin(d, cuff, .010)
    d = d - .0032 * sstep(.012, .009, np.abs(q[..., 0] + .070))  # wrist strap
    return d - .002 * sstep(.004, -.004, box(q, V(-.022, .002, -.036), (.020, .030, .012), .006))  # padded panel


# ---------- head ----------
HC = HD + V(0, .040, .014)
HAT_R = (.0965, .108, .112)


def skull(p):
    return smin(ell(p, HD + V(0, .012, .008), (.078, .110, .098)), ell(p, HD + V(0, -.058, -.026), (.054, .054, .062)), .04)


def face(p):
    q = mir(p)
    d = smin(skull(p), cone(p, N + V(0, -.04, .008), HD + V(0, -.02, .012), .056, .052), .03)
    d = smin(d, ell(q, HD + V(.036, -.026, -.066), (.026, .022, .022)), .018)  # cheeks
    d = smin(d, cone(p, HD + V(0, .015, -.092), HD + V(0, -.020, -.112), .0075, .0110), .010)  # nose
    d = smin(d, ell(q, HD + V(.0095, -.023, -.103), (.0075, .0065, .0090)), .004)
    d = smax(d, -ell(q, HD + V(.0055, -.031, -.106), (.0028, .0030, .0050)), .003)
    d = smin(d, ell(p, HD + V(0, -.088, -.080), (.023, .017, .019)), .014)  # chin
    d = smin(d, ell(p, HD + V(0, -.050, -.090), (.0235, .0055, .0095)), .005)  # lips
    d = smin(d, ell(p, HD + V(0, -.061, -.0885), (.0205, .0062, .0095)), .005)
    d = smax(d, -ell(p, HD + V(0, -.0555, -.102), (.024, .0014, .0070)), .0025)
    d = smax(d, HD[1] - .112 - p[..., 1] - .10 * np.maximum(p[..., 2] - HD[2], 0) / .1, .01)  # the gaiter covers the throat
    ear = smax(ell(q, HD + V(.079, -.004, .014), (.010, .030, .019)), -ell(q, HD + V(.090, -.002, .012), (.007, .019, .011)), .004)
    return smin(d, ear, .006)


def buff(p):
    y = p[..., 1] - HD[1]
    th = np.arctan2(p[..., 0], p[..., 2] + .01)
    d = smin(cone(p, N + V(0, -.05, .008), HD + V(0, -.07, .004), .066, .063), ell(p, HD + V(0, -.082, -.030), (.056, .040, .062)), .03)
    d = d - .0045 * ridge(y * 75 + 1.3 * np.sin(th) + .5 * np.sin(th * 3)) - .002 * np.sin(th * 5 + y * 40) + .010 * sstep(1.56, 1.52, p[..., 1])  # slim under the collar
    return smax(d, y + .080 - .10 * p[..., 2], .008)


def hair(p):
    q = p - HD
    th = np.arctan2(q[..., 0], q[..., 2])
    lock = ridge(th * 6.5 + .7 * np.sin(q[..., 1] * 34) + .5 * np.sin(th * 3))
    low = sstep(.02, -.06, q[..., 1])
    strand = np.sin(th * 41 + 5 * np.sin(q[..., 1] * 25 + th * 3))
    top = np.sin(q[..., 0] * 260 + 6 * np.sin(q[..., 2] * 40)) * sstep(.03, .09, q[..., 1])
    d = ell(p, HD + V(0, .008, .012), (.0855, .121, .1055)) - .007 * lock * low - .0012 * strand - .0018 * top
    fringe = .058 + .012 * ridge(q[..., 0] * 42 + .6)  # hairline over the brow, seen once the hat is gone
    edge = -.105 + .022 * (1 - lock) + .040 * np.abs(np.sin(th))
    d = smax(d, edge - q[..., 1], .008)
    return smax(d, np.where(q[..., 2] < .02, (fringe - q[..., 1]) * sstep(.02, -.05, q[..., 2]) - .02 * sstep(-.03, .02, q[..., 2]), -1), .008)


def hat_ring(th, L, k, sag=0.):
    """Points round the head at height L above the brim line, on the hat's ellipsoid scaled by k."""
    c, y = HC + V(0, .010, .004), np.full_like(th, 0.)
    rx, ry, rz = np.array(HAT_R) * k
    for _ in range(12):
        s = np.sqrt(np.clip(1 - (np.minimum(y, ry * .9995) / ry) ** 2, 1e-7, 1))
        z = rz * s * np.cos(th)
        y = y * .4 + .6 * np.clip(L - .032 - .30 * (z + .004) - .010, -ry * .5, ry * .9995)
    s = np.sqrt(np.clip(1 - (y / ry) ** 2, 1e-7, 1)) + sag
    return np.stack([rx * s * np.sin(th), y, rz * s * np.cos(th)], 1) + c


def hat(n=60, hi=True):
    th = np.arange(n) / n * 2 * np.pi
    top = .172
    slack = lambda L: (.022 * np.sin(th * 3 + 1) + .016 * np.sin(th * 5 + L * 90)) * float(sstep(.06, .10, L)) * float(sstep(.17, .13, L))
    inner = [hat_ring(th, L, .955) for L in ((.15, .10, .05, .02, .004) if hi else (.06, .004))]
    brim = [hat_ring(th, L, k) for L, k in ((-.001, .985), (-.001, 1.045), (.004, 1.070), (.018, 1.078), (.034, 1.078), (.048, 1.068), (.0525, 1.045), (.0515, 1.012))]
    crown = [hat_ring(th, L, 1.0, slack(L)) for L in ((.062, .076, .090, .104, .118, .130, .142, .152, .162, top) if hi else (.08, .11, .14, top))]
    m = strip(inner + brim + crown, True)
    out = m[0] - HC
    out[:len(inner) * n] *= -1
    return facing(m, out)


def goggle_strap(n=44):
    """A flat elastic round the back of the hat."""
    th = np.linspace(-2.02, 2.02, n)
    rows = []
    for dy, k in ((-.0170, 1.075), (-.0180, 1.098), (-.0165, 1.106), (0, 1.108), (.0165, 1.106), (.0180, 1.098), (.0170, 1.075)):
        s = np.array(HAT_R) * k
        y = HD[1] + .018 + dy + .012 * (np.cos(th) > 0) * np.cos(th)
        r = np.sqrt(np.clip(1 - ((y - HC[1] - .010) / s[1]) ** 2, .2, 1))
        rows.append(np.stack([s[0] * r * np.sin(th), y, HC[2] + .004 + s[2] * r * np.cos(th)], 1))
    m = strip(rows)
    out = m[0] - HC; out[:, 1] = 0
    return facing(m, out)


POMC = HC + V(0, .143, .010)


def pom(p):
    q = p - POMC
    n = q / np.maximum(length(q), 1e-6)[..., None]
    fuzz = np.sin(n[..., 0] * 13 + 1) * np.sin(n[..., 1] * 12) * np.sin(n[..., 2] * 13 + 2)
    return (length(q) - .034 - .006 * fuzz) * .8


def goggles(p, grow=0.):
    q = p - (HD + V(0, .010, 0))
    d = ell(p, HD + V(0, .010, -.016), (.0835 + grow, .115, .103 + grow))
    nose = .022 * np.exp(-(q[..., 0] / .018) ** 2)
    lim = smax(q[..., 1] - .040 - grow * .5, -q[..., 1] - .038 - grow * .5 + nose * sstep(0, -.02, q[..., 1]), .008)
    return smax(smax(d, lim, .016), q[..., 2] + .026, .008)


def frame(p):
    q = p - HD
    f = smax(goggles(p, .0065), -box(p, HD + V(0, .011, -.10), (.078, .0325, .085), .028), .003)  # opening for the lens
    clip = box(mir(p), HD + V(.094, .012, -.046), (.006, .019, .016), .004)
    return np.minimum(f, clip)


# ---------- skin weights: {bone: weight array} ----------
def chain(d, r, a, mid, b):
    """a -> mid -> b across a joint; d is the signed distance past it. The half-way bone keeps the volume in deep bends."""
    t = np.clip(d / r, -1, 1)
    return {a: np.maximum(-t, 0), mid: 1 - np.abs(t), b: np.maximum(t, 0)}


mul = lambda w, k: {b: v * k for b, v in w.items()}


def add(*ws):
    out = {}
    for w in ws:
        for b, v in w.items(): out[b] = out.get(b, 0) + v
    return out


def arm_w(q, s):
    n1 = unit(EL - S)
    dE = (q - EL) @ unit(n1 + F)
    sh = chain((q - S) @ n1 - .015, .085, 'chest', 'arm' + s, 'upper' + s)
    el = chain(dE, .075, 'upper' + s, 'elbow' + s, 'fore' + s)
    k = sstep(-.12, -.06, dE)
    return add(mul(sh, 1 - k), mul(el, k))


def leg_w(q, s):
    dK = (q - K) @ unit(unit(K - H) + SHIN)
    hp = chain(-(q[:, 1] - H[1] + .040) - .25 * (q[:, 2] - .05), .095 + .6 * np.clip(q[:, 2] - .04, 0, .12), 'pelvis', 'hip' + s, 'thigh' + s)
    kn = chain(dK, .085, 'thigh' + s, 'knee' + s, 'shin' + s)
    k = sstep(-.18, -.09, dK)
    return add(mul(hp, 1 - k), mul(kn, k))


def w_pants(p):
    R = sstep(-.03, .03, p[:, 0])
    return add(mul(leg_w(mir(p), 'R'), R), mul(leg_w(mir(p), 'L'), 1 - R))


sleeve_share = lambda p: sstep(-.035, .035, trunk(p) - arms(p) - .012)


def w_trunk(p):
    t = np.interp(p[:, 1], [1.0, 1.13, 1.27], [0, 1, 2])
    return {'pelvis': np.clip(1 - t, 0, 1), 'spine': 1 - np.abs(np.clip(t, 0, 2) - 1), 'chest': np.clip(t - 1, 0, 1)}


def with_arms(w, p):
    q, arm, r = mir(p), sleeve_share(p), (p[:, 0] > 0) * 1.
    return add(mul(w, 1 - arm), mul(arm_w(q, 'R'), arm * r), mul(arm_w(q, 'L'), arm * (1 - r)))


def w_jacket(p):
    # Round the hips the jacket has exactly the trousers' weights, so the two layers can never drift apart or cross.
    hip = sstep(1.08, .99, p[:, 1])
    return with_arms(add(mul(w_trunk(p), 1 - hip), mul(w_pants(p), hip)), p)


def w_body(p):
    low = sstep(1.08, .99, p[:, 1])
    return with_arms(add(mul(w_trunk(p), 1 - low), mul(w_pants(p), low)), p)


def w_under_pants(p):
    boots = (np.minimum(boot(mir(p)), power_strap(mir(p)) - .004) < .006) * 1.
    r = (p[:, 0] > 0) * 1.
    wb = w_boot(mir(p))
    return add(mul(w_body(p), 1 - boots), *[mul({b[:-1] + s: v for b, v in wb.items()}, boots * k) for s, k in (('R', r), ('L', 1 - r))])


def w_collar(p):
    k = sstep(-.03, .05, p[:, 1] - N[1]) * .35
    return {'chest': 1 - k, 'neck': k}


def w_boot(p):
    k = sstep(.165, .20, p[:, 1] + .25 * (p[:, 2] - A[2]))
    return {'bootR': 1 - k, 'shinR': k}


solid = lambda b: lambda p: {b: np.ones(len(p))}


def w_glove(p):
    k = sstep(-.030, -.068, (p - HA) @ F)
    return {'handR': 1 - k, 'foreR': k}


def w_neck(p):
    k = sstep(HD[1] - .115, N[1] - .03, p[:, 1])
    return {'head': 1 - k, 'neck': k * .6, 'chest': k * .4}


# ---------- lofted hard goods ----------
def vertex_normals(p, t):
    fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    nor = np.zeros_like(p)
    for k in range(3): np.add.at(nor, t[:, k], fn)
    return nor / np.maximum(length(nor), 1e-12)[:, None]


def strip(rings, close=False):
    """Grid of points to a mesh with smooth normals. rings: (n, m, 3)."""
    r = np.asarray(rings)
    n, m = r.shape[:2]
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m if close else m - 1), indexing='ij')
    a, b = i * m + j, i * m + (j + 1) % m
    c, d = a + m, b + m
    t = np.stack([np.stack([a, c, b], -1), np.stack([b, c, d], -1)], 2).reshape(-1, 3)
    p = r.reshape(-1, 3)
    return p, vertex_normals(p, t), t


def facing(mesh, out):
    """Flip a strip that was wound inside out. `out` points outward, one vector or one per vertex."""
    p, n, t = mesh
    return mesh if (n * out).sum() > 0 else (p, -n, t[:, ::-1])


def ski(rows):
    u = np.linspace(0, 1, rows)
    u = .5 - .5 * np.cos(np.pi * u) * (.75 + .25 * np.abs(np.cos(np.pi * u)))  # more rows at the ends
    z = .81 - 1.77 * u  # tail to tip
    f = np.interp(u, [0, .10, .46, .62, .86, 1], [.056, .058, .041, .042, .0640, .060])  # sidecut
    f = np.convolve(np.pad(f, 3, mode='edge'), np.ones(7) / 7, 'valid')
    f = f * np.sqrt(np.clip(1 - np.clip((u - .90) / .10, 0, 1) ** 2.6, 0, 1)) * np.sqrt(np.clip(1 - .75 * np.clip((.05 - u) / .05, 0, 1) ** 2, 0, 1))
    f = np.maximum(f, .003)
    y = .100 * np.clip((u - .80) / .20, 0, 1) ** 2 + .022 * np.clip((.10 - u) / .10, 0, 1) ** 2
    th = np.interp(u, [0, .2, .45, .6, .85, 1], [.007, .012, .020, .020, .011, .007])
    row = lambda xs, ys: np.stack([np.stack([A[0] + f * xk, y + yk, z], -1) for xk, yk in zip(xs, ys)], 1)
    parts = [(facing(strip(row([-.88, -.45, 0, .45, .88], [th, th + .0012, th + .0016, th + .0012, th])), V(0, 1, 0)), SKI)]
    for s in (1, -1):
        parts.append((facing(strip(row([.88 * s, .985 * s], [th, .0045 + 0 * th])), V(s, .4, 0)), SKI))  # bevelled sidewall
        parts.append((facing(strip(row([.985 * s, s, s], [.0045 + 0 * th, .0035 + 0 * th, 0 * th])), V(s, 0, 0)), BASE))  # steel edge
    parts.append((facing(strip(row([1.0, 0, -1.0], [0 * th, 0 * th, 0 * th])), V(0, -1, 0)), BASE))
    return parts


def tube(a, b, ra, rb, n, sides, prof=None):
    ax = unit(b - a)
    u = unit(np.cross(ax, V(1, 0, .3)))
    w = np.cross(ax, u)
    ts = np.linspace(0, 1, n) if prof is None else np.array(prof[0])
    rs = ra + (rb - ra) * ts if prof is None else np.array(prof[1])
    th = np.arange(sides) / sides * 2 * np.pi
    m = strip([[a + (b - a) * t + r * (np.cos(x) * u + np.sin(x) * w) for x in th] for t, r in zip(ts, rs)], True)
    off = m[0] - a
    return facing(m, off - (off @ ax)[:, None] * ax)


def double(s):
    """A thin flat thing seen from both sides."""
    return [s, (s[0], -s[1], s[2][:, ::-1])]


TIP = HA - UP * 1.03
STRAP_AT = HA + UP * .075


def pole(sides, hi):
    """(mesh, part, bone) for the right pole."""
    out = [(tube(HA - UP * .08, TIP + UP * .06, .0085, .0058, 4, sides), SHAFT, 'poleR')]
    out.append((tube(TIP + UP * .06, TIP - UP * .018, 0, 0, 0, sides, ([0, .4, .75, .8, 1], [.009, .009, .006, .0032, .0006])), GRIP, 'poleR'))
    out.append((tube(HA + UP * .098, HA - UP * .085, 0, 0, 0, sides + 4,
                     ([0, .02, .08, .17, .22, .34, .39, .51, .56, .68, .73, .85, .97, 1], [.0005, .013, .0185, .0175, .0150, .0162, .0148, .0162, .0148, .0162, .0148, .0155, .0130, .0088])), GRIP, 'poleR'))
    out.append((tube(TIP + UP * .050, TIP + UP * .074, 0, 0, 0, sides * 2, ([0, 0, .06, .16, .35, .7, 1], [.006, .036, .043, .044, .036, .014, .009])), GRIP, 'poleR'))
    if hi:  # wrist strap: a loop of webbing from the top of the grip
        th = np.linspace(0, 2 * np.pi, 25)
        loop = [[STRAP_AT - F * (.050 - .050 * np.cos(t)) + UP * (-.062 * np.sin(t / 2) ** 2) + SD * (.030 * np.sin(t)) + UP * w * .0095 for w in (-1, 1)] for t in th]
        out += [(s, GRIP, 'strapR') for s in double(strip(loop))]
    return out


def binding(p):
    q = p - V(A[0], 0, A[2])
    d = box(q, V(0, .026, -.045), (.030, .006, .185), .004)
    d = np.minimum(d, box(q, V(0, .034, -.150), (.026, .006, .030), .003))  # friction pad
    toe = smin(box(q, V(0, .044, -.238), (.030, .024, .028), .010), box(q, V(0, .070, -.232), (.017, .014, .024), .008), .006)
    wings = box(mir(q), V(.026, .078, -.206), (.007, .010, .020), .005, (unit(V(1, 0, .5)), V(0, 1, 0), unit(V(-.5, 0, 1))))
    heel = smin(box(q, V(0, .050, .150), (.026, .030, .034), .009), box(q, V(0, .094, .126), (.024, .013, .017), .007), .008)
    lever = smin(box(q, V(0, .103, .172), (.012, .005, .034), .004), box(q, V(0, .110, .204), (.019, .005, .010), .004), .004)
    d = np.minimum.reduce([d, toe, wings, heel, lever])
    return d + .0025 * sstep(.0015, 0, np.abs(np.abs(q[..., 0]) - .016) - .001) * (q[..., 2] > .11)  # moulded lines


def brake(p):
    """Brake arms folded up along the ski while the boot is in."""
    q = mir(p - V(A[0], 0, A[2]))
    a, b, c = V(.036, .030, .075), V(.050, .036, .130), V(.050, .052, .235)
    wire = np.minimum(cone(q, a, b, .0028, .0028), cone(q, b, c, .0028, .0028))
    return np.minimum(wire, cone(q, c - V(0, .004, .035), c, .0050, .0068))
