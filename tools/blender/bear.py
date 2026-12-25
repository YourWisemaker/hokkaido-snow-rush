"""Bakes the charging brown bear into src/assets/bear.bin: hide, head, claws. Its fur is grown in the game (src/render/skier/fur.ts), its gallop is worked out in bear.ts.
Run: /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 --python tools/blender/bear.py

A 2.4 m Ezo brown bear in metres, standing square, facing -z. Joints must match LEGS in bear.ts.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yeti import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/bear.bin')
BEAR = ['rear', 'front', 'neck', 'head', 'jaw'] + [b + s for s in 'LR' for b in ('foreUp', 'foreLow', 'forePaw', 'hindUp', 'hindLow', 'hindPaw')]
MOUTH, CLAW = 4, 5
SH, ELB, WR = V(.20, .86, -.46), V(.225, .50, -.36), V(.215, .155, -.44)
HP, KN, HK = V(.17, .80, .52), V(.235, .47, .40), V(.215, .20, .64)
HC = V(0, .985, -1.00)
BIG = 1.16  # the head is drawn at one size and baked at another
at = lambda x, y, z: HC + V(x, y, z)


def trunk_b(p):
    q = mir(p)
    d = smin(ell(p, V(0, .80, .52), (.285, .310, .36)), ell(p, V(0, .74, .08), (.290, .300, .46)), .16)
    d = smin(d, ell(p, V(0, .79, -.36), (.290, .330, .34)), .14)
    d = smin(d, ell(p, V(0, 1.02, -.36), (.165, .170, .27)), .13)  # the hump that marks a brown bear
    d = smin(d, ell(q, V(.17, .80, -.42), (.150, .250, .20)), .08)
    d = smin(d, cone(p, V(0, .93, -.50), at(0, -.03, .10), .225, .150), .10)
    return smin(d, ell(p, V(0, .86, .90), (.050, .070, .055)), .05)  # stub of a tail


def fore_b(p):
    d = smin(cone(p, SH, ELB, .165, .110), cone(p, ELB, WR, .112, .084), .06)
    d = smin(d, ell(p, V(.215, .085, -.51), (.085, .070, .115)), .05)
    return smax(d, .012 - p[..., 1], .02)


def hind_b(p):
    d = smin(ell(p, HP + V(.03, -.08, -.01), (.150, .270, .215)), cone(p, HP + V(.02, -.10, -.04), KN, .160, .105), .07)
    d = smin(d, cone(p, KN, HK, .105, .066), .05)
    d = smin(d, cone(p, HK, V(.215, .075, .60), .066, .070), .05)
    d = smin(d, ell(p, V(.215, .070, .53), (.080, .058, .135)), .05)
    return smax(d, .012 - p[..., 1], .02)


def skull_b(p):
    q = mir(p)
    d = ell(p, at(0, .022, .02), (.152, .146, .172))
    d = smin(d, ell(q, at(.085, -.040, .01), (.075, .085, .115)), .04)  # cheeks
    d = smin(d, cone(p, at(0, -.005, -.12), at(0, -.030, -.325), .082, .056), .045)
    d = smin(d, ell(p, at(0, -.014, -.345), (.047, .038, .034)), .02)
    d = smin(d, ell(q, at(.028, -.052, -.29), (.030, .028, .075)), .015)  # upper lips
    d = smin(d, ell(q, at(.062, .052, -.125), (.030, .017, .030)), .02)  # brow
    d = smax(d, -ell(q, at(.066, .026, -.158), (.017, .015, .018)), .008)
    roof = smax(ell(p, at(0, -.112, -.24), (.062, .062, .155)), -(p[..., 1] - HC[1] + .19), .01)
    return smax(d, -roof, .010)


def jaw_b(p):
    d = smin(cone(p, at(0, -.115, -.045), at(0, -.158, -.255), .072, .036), ell(p, at(0, -.155, -.265), (.040, .026, .038)), .02)
    return smax(d, -ell(p, at(0, -.085, -.20), (.045, .060, .125)), .010)


def ear_b(p):
    c = at(.122, .125, .070)
    ax = (unit(V(.8, .45, -.1)), unit(V(-.45, .85, .05)), unit(V(.1, 0, 1)))
    q = np.stack([(p - c) @ a for a in ax], -1)
    return smax(ell(q, V(0, 0, 0), (.054, .060, .026)), -ell(q, V(0, .004, -.026), (.036, .042, .024)), .008)


def nose_b(p):
    q = mir(p)
    d = smin(ell(p, at(0, -.004, -.368), (.036, .027, .022)), ell(q, at(.020, -.010, -.366), (.018, .018, .018)), .01)
    return smax(d, -ell(q, at(.016, -.010, -.386), (.0085, .0070, .012)), .004)


def mouth_b(p):
    """Tongue and gums."""
    tongue = smin(cone(p, at(0, -.115, -.09), at(0, -.128, -.262), .032, .025), ell(p, at(0, -.128, -.262), (.030, .012, .030)), .01) + .012 * np.exp(-(p[..., 0] / .006) ** 2) * .3
    palate = ell(p, at(0, -.052, -.215), (.050, .018, .125))
    throat = ell(p, at(0, -.095, -.065), (.055, .055, .035))
    return np.minimum(np.minimum(tongue, palate), throat)


def teeth_b(p):
    q = mir(p)
    d = np.minimum(cone(q, at(.034, -.060, -.300), at(.037, -.108, -.304), .0115, .0022), cone(q, at(.029, -.142, -.268), at(.031, -.098, -.282), .0100, .0022))
    for x in (.007, .020): d = np.minimum(d, box(q, at(x, -.062, -.325 + .3 * x), (.0055, .012, .0045), .003))
    for z in (-.245, -.205, -.165): d = np.minimum(d, ell(q, at(.045, -.066, z), (.007, .015, .016)))
    for z in (-.215, -.175): d = np.minimum(d, ell(q, at(.043, -.112, z), (.007, .014, .015)))
    return d


eye_b = lambda p: ell(mir(p), at(.0655, .0255, -.1545), (.0145, .0145, .0145))


def claws(cx, cz, spread):
    def f(p):
        d = np.full(p.shape[:-1], 9.)
        for i in range(5):
            x = (i - 2) * spread
            z = cz + .016 * abs(i - 2)
            d = np.minimum(d, smin(cone(p, V(cx + x, .058, z), V(cx + x * 1.15, .040, z - .045), .0125, .0085), cone(p, V(cx + x * 1.15, .040, z - .045), V(cx + x * 1.2, .010, z - .072), .0085, .002), .004))
        return d
    return f


big = lambda f: grown(f, HC, BIG)


# ---------- fur ----------
def coat_b(kind, p, n):
    back = np.tile(V(0, -.35, 1.), (len(p), 1))
    if kind == 'trunk':
        l = .075 + .040 * sstep(.95, 1.10, p[:, 1]) * sstep(.1, -.2, p[:, 2]) + .035 * sstep(.62, .45, p[:, 1]) + .030 * sstep(-.45, -.65, p[:, 2])
        buried = np.minimum(np.minimum(fore_b(mir(p)) + .07, hind_b(mir(p)) + .07), big(skull_b)(p) + .03)
        return l * sstep(-.03, .0, buried), back + V(0, -.5, 0) * sstep(.95, .6, p[:, 1])[:, None] + n * .30
    if kind in ('fore', 'hind'):
        l = .078 - .048 * sstep(.32, .10, p[:, 1])
        return l * sstep(.035, .06, p[:, 1]) * sstep(-.20, -.16, trunk_b(p)), V(0, -1, .45) + n * .30
    q = (p - HC) / BIG
    l = .016 + .050 * sstep(-.10, .06, q[:, 2]) + .030 * sstep(-.02, -.10, q[:, 1]) * sstep(-.12, .02, q[:, 2])
    if kind == 'ear': l = np.full(len(p), .017)
    if kind == 'jaw': l = .018 + .030 * sstep(-.18, -.04, q[:, 2])
    return l * sstep(-.33, -.29, q[:, 2]), V(0, -.25, 1) + norm(q * V(1, .6, 0)) * .5 + n * .30


# ---------- weights ----------
def w_trunk_b(p):
    f = sstep(.32, -.18, p[:, 2])
    k = sstep(-.55, -.72, p[:, 2])
    h = sstep(-.80, -.98, p[:, 2])
    return {'rear': 1 - f, 'front': f * (1 - k), 'neck': f * k * (1 - h), 'head': f * k * h}


def limb_w(p, a, b, c, bones, body, r):
    t = sstep(-r, r, (p - b) @ unit(unit(b - a) + unit(c - b)))
    up = {bones[0]: 1 - t, bones[1]: t}
    low = sstep(c[1] + .055, c[1] - .035, p[:, 1])
    top = sstep(-.02, -.16, (p - a) @ unit(b - a)) * .6
    w = add(mul(up, 1 - low), {bones[2]: low})
    return add(mul(w, 1 - top), {body: top})


w_fore = lambda p: limb_w(p, SH, ELB, WR, ('foreUpR', 'foreLowR', 'forePawR'), 'front', .08)
w_hind = lambda p: limb_w(p, HP, KN, HK, ('hindUpR', 'hindLowR', 'hindPawR'), 'rear', .08)

BEARCAST = [
    (FUR, 'trunk', trunk_b, (-.36, .36, -1.10), (.36, 1.26, 1.02), .026, (.15, .045), w_trunk_b, False),
    (FUR, 'fore', fore_b, (.02, -.02, -.70), (.42, 1.06, -.12), .0185, (.11, .035), w_fore, True),
    (FUR, 'hind', hind_b, (-.02, -.02, .22), (.42, 1.02, .82), .0190, (.10, .030), w_hind, True),
    (FUR, 'skull', big(skull_b), HC + V(-.22, -.18, -.42) * BIG, HC + V(.22, .20, .24) * BIG, .0072, (.09, .022), solid('head'), False),
    (FUR, 'jaw', big(jaw_b), HC + V(-.10, -.23, -.34) * BIG, HC + V(.10, -.02, .06) * BIG, .0065, (.12, .04), solid('jaw'), False),
    (FUR, 'ear', big(ear_b), HC + V(.04, .04, .0) * BIG, HC + V(.21, .22, .13) * BIG, .0070, (.16, .05), solid('head'), True),
    (HIDE, None, big(nose_b), HC + V(-.06, -.05, -.41) * BIG, HC + V(.06, .04, -.33) * BIG, .0038, (.20, .06), solid('head'), False),
    (MOUTH, None, big(mouth_b), HC + V(-.08, -.17, -.36) * BIG, HC + V(.08, .0, .0) * BIG, .0060, (.12, .035), solid('jaw'), False),
    (EYE, None, big(eye_b), HC + V(-.10, .0, -.18) * BIG, HC + V(.10, .05, -.12) * BIG, .0030, (.30, .08), solid('head'), False),
    (TOOTH, None, big(teeth_b), HC + V(-.07, -.16, -.35) * BIG, HC + V(.07, -.03, -.13) * BIG, .0032, (.12, .03), solid('head'), False),
    (CLAW, None, claws(.215, -.600, .030), (.11, -.01, -.70), (.32, .09, -.55), .0042, (.09, .025), solid('forePawR'), True),
    (CLAW, None, claws(.215, .425, .027), (.12, -.01, .33), (.31, .09, .48), .0042, (.08, .025), solid('hindPawR'), True),
]

if __name__ == '__main__':
    lods = [pack(build(i, BEARCAST, coat_b, lambda lod: []), BEAR, (FUR, EYE, TOOTH, MOUTH, HIDE), .80) for i in (0, 1)]
    write(OUT, lods)
