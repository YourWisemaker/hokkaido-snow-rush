"""Reindeer: a padded plush suit, and a big soft head whose open mouth frames the skier's face and goggles. Run by skier_wardrobe.py."""
from skier_costume import *

PLUSH, TAIL, HEAD, EYE, NOSE, FELT, KNIT, BELL = range(FIRST, FIRST + 8)
TOP = HD + V(0, .075, .012)  # middle of the mascot's head


def suit_blank(p):
    q = mir(p)
    d = smin(trunk(p, .039), legs(p, .040, .046, .042, .048), .06)
    d = smin(d, ell(p, V(0, 1.06, -.030), (.170, .165, .130)), .06)  # belly
    d = smin(d, ell(q, V(.085, .930, .100), (.110, .110, .100)), .05)
    return smin(d, arms(p, .036) + .012 * sstep(1.32, 1.44, p[..., 1]), .06)


def padding(p):
    """The foam under the plush keeps the suit round when the skier bends."""
    return np.minimum.reduce([body(p) - .020, boot(mir(p)), power_strap(mir(p)) - .004, buckles(mir(p)) - .002])


def sew_suit(get):
    return garment('suit', suit_blank, (-.54, .12, -.34), (.54, 1.62, .34), .0150, [*[(*c, .85) for c in JACKET_CUTS[1:]], PANTS_CUTS[1]], w_body, padding, w_under_pants, ((-.52, .02, -.32), (.52, 1.54, .30)),
                   pin=lambda p: np.maximum(sstep(.105, .092, np.hypot(p[:, 0], p[:, 2])) * (p[:, 1] > 1.44), sstep(-.098, -.082, (mir(p) - HA) @ F)),
                   grow=lambda p: .012 + .014 * (sleeve_share(p) > .5) * sstep(1.40, 1.28, p[:, 1]) - .08 * sstep(.270, .215, p[:, 1]), stiff=3., hole=NECK_HOLE, reach=REACH)


CLOTH = {'suit': (sew_suit, w_body)}


def turned(p, c, up, side, r):
    """Ellipsoid with radii along `side`, `up` and across both."""
    y = unit(up); x = unit(side - (side @ y) * y)
    return ell((p - c) @ np.stack([x, y, np.cross(x, y)]).T, V(0, 0, 0), r)


def mascot_head(p):
    q = mir(p)
    d = ell(p, TOP, (.152, .178, .162))
    d = smin(d, ell(q, HD + V(.085, -.030, -.070), (.060, .062, .066)), .05)  # cheeks, which end as a soft jaw
    d = smin(d, ell(p, HD + V(0, .106, -.150), (.070, .044, .066)), .035)  # muzzle, over the goggles
    d = smax(d, -ell(p, TOP + V(0, -.004, .004), (.130, .156, .138)), .010)
    x, y = p[..., 0] / .100, (p[..., 1] - HD[1] + .022) / .074
    mouth = ((np.abs(x) ** 2.6 + np.abs(y) ** 2.6) ** (1 / 2.6) - 1) * .070
    d = smax(d, -smax(mouth, p[..., 2] + .020, .010), .014)
    return smax(d, -smax(np.hypot(p[..., 0], p[..., 2] + .004) - .080, p[..., 1] - HD[1] + .040, .010), .012)  # the neck goes through


def ears(p): return turned(mir(p), HD + V(.180, .150, .022), V(1, -.10, .12), V(0, 1, .2), (.036, .078, .019)) + .010 * np.exp(-(length((mir(p) - HD - V(.180, .150, .004)) / V(.055, .018, .02))) ** 2)


def antlers(p):
    q = mir(p); at = lambda x, y, z: HD + V(x, y, z)
    a, b, c, e = at(.060, .215, .020), at(.100, .300, .034), at(.148, .362, .020), at(.166, .430, -.014)
    d = smin(smin(cone(q, a, b, .024, .021), cone(q, b, c, .021, .019), .008), cone(q, c, e, .019, .016), .008)
    d = smin(d, cone(q, b, at(.142, .322, -.046), .019, .015), .012)
    return smin(d, cone(q, c, at(.206, .404, .034), .018, .015), .012)


eyes = lambda p: ell(mir(p), HD + V(.060, .166, -.112), (.018, .025, .013))
nose = lambda p: ell(p, HD + V(0, .124, -.212), (.029, .024, .022))
tail = lambda p: smin(turned(p, V(0, 1.000, .235), V(0, 1, .55), V(1, 0, 0), (.034, .062, .030)), ell(p, V(0, .965, .205), (.030, .030, .040)), .02)
BELL_AT = N + V(0, .020, -.128)


def scarf(n=60):
    """A thick knitted loop closes the gap between suit and head."""
    th, out = spin(n)
    mid = np.stack([.100 * np.sin(th), 1.500 + .012 * np.cos(th) + .004 * np.sin(th * 3), .100 * np.cos(th) + .002], 1)
    return roll(mid, out, .026 + .003 * np.sin(th * 7)[:, None], .033, 14)


CUFF = [(-.140, -.003, 0), (-.137, .006, 0), (-.125, .011, 0), (-.110, .013, 0), (-.094, .012, 0), (-.080, .009, .004), (-.076, .001, .010), (-.076, -.007, .010), (-.100, -.009, 0)]


def dress(suit):
    mesh = read_skier(); _, p, t, _, part, *_ = mesh
    cuts = [GAUNTLET]
    low = lower(wristed(suit), 11000)
    boots = np.isin(part[t[:, 0]], (BOOT, METAL, GRIP)) & (p[t][:, :, 1].max(1) < .45) & (p[t][:, :, 1].min(1) > .19)
    settle(mesh, low, [over_base(mesh, t[(boots | (part[t[:, 0]] == GLOVE) & (((mir(p) - HA) @ F)[t].max(1) < -.02)) & ~unseen(p, t, part, cuts)])], .010, most=.05)
    # Everything on top of the head bobs a little, as foam does.
    bob = lambda q, k: {'head': 1 - k, 'pom': k}
    pieces = []
    def put(f, lo, hi, h, keep, piece, weights, fur=0.):
        m = surface(f, lo, hi, h, keep); pieces.append(loose_piece(m, weights(m[0]), piece, fur))
    put(mascot_head, TOP - V(.21, .22, .29), TOP + V(.21, .22, .22), .0070, .26, HEAD, solid('head'))
    put(ears, HD + V(-.28, .08, -.05), HD + V(.28, .23, .10), .0060, .40, HEAD, lambda q: bob(q, .55 * sstep(.13, .20, np.abs(q[:, 0]))))
    put(antlers, HD + V(-.25, .17, -.09), HD + V(.25, .47, .08), .0060, .30, FELT, lambda q: bob(q, .45 * sstep(.20, .32, q[:, 1] - HD[1])))
    put(eyes, HD + V(-.09, .13, -.14), HD + V(.09, .20, -.08), .0040, .30, EYE, solid('head'))
    put(nose, HD + V(-.04, .09, -.25), HD + V(.04, .16, -.17), .0040, .40, NOSE, solid('head'))
    back = .036 + on_cloth(low, V(0, .985, .036)[None], V(0, 0, 1)[None])[0]; m = surface(tail, V(-.06, .91, .13), V(.06, 1.09, .31), .0070, .60)
    x = rigid_piece(low, (m[0] + V(0, 0, back - .190), *m[1:]), V(0, .985, back), TAIL); x['fur'] = .016; pieces.append(x)
    along = (mir(low['a']) - HA) @ F
    for side in (1, -1):
        band = cuff(only(low, lambda q: np.abs(q[:, 0]) > .28), CUFF, TAIL, side, fur=.013); pieces.append(band)
        pinch(mesh, low, band, (along > -.140) & (side * low['a'][:, 0] > .28))
    s = scarf(); pieces.append(loose_piece(s, w_collar(s[0]), KNIT))
    put(lambda q: np.minimum(smax(length(q - BELL_AT) - .019, -box(q, BELL_AT - V(0, .014, 0), (.020, .008, .0022), .001), .001), length(q - BELL_AT - V(0, .021, 0)) - .006), BELL_AT - .03, BELL_AT + .034, .0026, .22, BELL, solid('zip'))
    write_costume('reindeer', mesh, [(suit, low, PLUSH, suit_panels)], pieces, [JACKET, PANTS, *HATS, HAIR, CARD, 'zip'], cuts)


def suit_panels(q):
    """Jacket pieces above the hips, trouser pieces below."""
    return np.where(q[:, 1] > .93, panels(JACKET, q), 10 + panels(PANTS, q))
