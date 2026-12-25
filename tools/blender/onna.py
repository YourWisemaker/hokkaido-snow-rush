"""Bakes the Yuki-onna into src/assets/onna.bin: a snow ghost in a white kimono with long sleeves, on frosted planks with icicles for poles.
Her hair is grown, and her hem faded away, in src/render/skier/onna.ts.
Run: /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 --python tools/blender/onna.py

Built round the skier's joints with the Yeti's tools, so the same rig drives her. She has no feet: ghosts here never do.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yeti import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/onna.bin')
SKIN, ICE = HIDE, WOOD
ROBE, SASH, SLEEVE, COLLAR = range(6, 10)
FC = V(0, 1.640, -.030)  # middle of the head
c = lambda x, y, z: FC + V(x, y, z)


# ---------- head ----------
def face_n(p):
    q = mir(p)
    d = ell(p, c(0, .022, .012), (.074, .098, .090))
    d = smin(d, ell(p, c(0, -.038, -.030), (.054, .058, .056)), .030)
    d = smin(d, ell(p, c(0, -.082, -.056), (.017, .014, .017)), .022)  # small chin
    d = smin(d, ell(q, c(.034, -.022, -.058), (.022, .021, .020)), .018)
    d = smin(d, cone(p, c(0, .014, -.082), c(0, -.017, -.094), .0045, .0068), .012)  # nose
    d = smax(d, -ell(q, c(.030, .010, -.098), (.019, .010, .014)), .010)  # hollow of the eye
    d = smin(d, ell(q, c(.030, .008, -.0715), (.0165, .0095, .0125)), .003)
    d = smin(d, ell(p, c(0, -.046, -.080), (.0145, .0065, .0080)), .005)  # lips
    d = smax(d, -ell(p, c(0, -.0455, -.090), (.015, .0010, .005)), .0015)
    return smin(d, cone(p, V(0, 1.44, .012), c(0, -.05, .010), .046, .043), .022)


def hair(p):
    """Cap, a fall down the back as far as the sash, and a lock in front of each ear."""
    q = mir(p)
    d = ell(p, c(0, .032, .022), (.089, .109, .104))
    d = smax(d, -ell(p, c(0, -.030, -.120), (.060, .098, .100)), .010)
    y = p[..., 1]; k = np.clip((1.66 - y) / .50, 0, 1)
    back = np.interp(y, [1.10, 1.30, 1.45, 1.60], [.215, .185, .120, .070])
    fall = (np.hypot(p[..., 0] / (.092 + .030 * np.sin(np.pi * k)), (p[..., 2] - back) / .036) - 1) * .034
    fall = smax(smax(fall, y - 1.66, .03), 1.13 + .02 * np.sin(p[..., 0] * 60) - y, .03)
    d = smin(d, fall, .045)
    side = smin(cone(q, c(.077, .010, -.036), V(.082, 1.50, -.070), .014, .013), cone(q, V(.082, 1.50, -.070), V(.076, 1.29, -.128), .013, .005), .01)
    return smin(d, side, .012)


# ---------- kimono ----------
def trunk_n(p):
    q = mir(p)
    d = smin(ell(p, V(0, 1.31, .012), (.162, .175, .112)), ell(p, V(0, 1.10, .025), (.140, .17, .108)), .08)
    d = smin(d, cone(q, V(.03, 1.485, .012), S + V(-.02, -.012, 0), .056, .062), .05)
    return smax(d, p[..., 1] - 1.505, .012)


def robe(p):
    y = p[..., 1]; k = np.clip((1.06 - y) / .92, 0, 1)
    x, z = p[..., 0], p[..., 2] - .030 - .03 * k
    a = np.arctan2(x, -z)
    fold = (np.cos(a * 9 + 2.2 * np.sin(y * 5)) * .010 + np.cos(a * 17 + 1) * .004) * sstep(.10, .7, k)
    rx, rz = .150 + .105 * k ** .8, .118 + .100 * k ** .8
    d = (np.hypot(x / rx, z / rz) - 1) * rz - fold
    d = smax(smax(d, y - 1.10, .05), .10 - y, .02)
    return smin(d, trunk_n(p), .035)


def sash(p):
    d = smax(trunk_n(p) - .016, np.abs(p[..., 1] - 1.085) - .062, .010)
    d = smin(d, smax(trunk_n(p) - .024, np.abs(p[..., 1] - 1.085) - .008, .004), .004)  # the cord round it
    for w, y, h in ((.088, 1.105, .050), (.074, 1.060, .040)): d = smin(d, box(p, V(0, y, .172), (w, h, .022), .018), .010)  # folded into a drum behind
    for s in (1, -1):
        a, b = V(s * .030, 1.05, .185), V(s * .055, .78, .215)
        ax = np.stack([unit(np.cross(a - b, V(0, 0, 1))), unit(a - b), V(0, 0, 1)])
        d = np.minimum(d, box(p, (a + b) / 2, (.026, .130, .005), .004, ax))
    return d


def collar(p):
    """Two bands crossed high on the breast, the wearer's left over the right, and round the back of the neck."""
    y, d = p[..., 1], 9.
    for s, up in ((1, .009), (-1, .013)):  # -x is the wearer's left
        band = np.abs(p[..., 0] - s * np.interp(y, [1.12, 1.30, 1.40, 1.47, 1.50], [-.110, -.045, .000, .034, .048])) - .017
        d = np.minimum(d, smax(smax(trunk_n(p) - up, band, .004), p[..., 2] + .01, .004))
    ring = np.hypot(np.hypot(p[..., 0], p[..., 2] - .014) - .058, (y - 1.497) * .45) - .0105
    return np.minimum(smax(d, y - 1.505, .004), ring)


def w_robe(p):
    """Above the sash it is the trunk's, below it hangs between both legs."""
    up, r = sstep(.86, 1.04, p[:, 1]), sstep(-.14, .14, p[:, 0])
    q = mir(p)
    return add(mul(w_trunk(p), up), mul(add(mul(leg_w(q, 'R'), r), mul(leg_w(q, 'L'), 1 - r)), 1 - up))


OUT_ = unit(F * V(1, 0, 1))  # the way the forearm points, seen from above
ACROSS = np.cross(OUT_, V(0, 1, 0))
WRIST = (HA - EL) @ OUT_


def sleeve(p):
    """A narrow upper arm, and below the forearm a long soft sheet of silk."""
    q = p - EL
    along, off = q @ OUT_, q @ ACROSS
    low = np.interp(along, [0, WRIST], [0, HA[1] - EL[1]]) - q[..., 1]  # below the arm
    d = smin(cone(p, S + V(-.01, -.004, 0), EL, .056, .050), cone(p, EL, HA - F * .035, .050, .056), .03)
    drop = .43 * np.sqrt(sstep(-.03, WRIST * .75, along)) * (1 - .12 * sstep(WRIST * .7, WRIST * 1.1, along))
    wave = .016 * np.sin(along * 34 + low * 7) * sstep(.03, .25, low) + .006 * np.sin(along * 71 - low * 11) * sstep(.05, .3, low)
    thick = np.interp(low, [0, .08, .40], [.046, .022, .011])
    sheet = np.stack([np.abs(off - wave) - thick, np.maximum(low - drop, -low), np.maximum(along - WRIST + .010, -along - .03)], -1)
    sheet = length(np.maximum(sheet, 0)) + np.minimum(sheet.max(-1), 0) - .006
    return smax(smin(d, sheet * .85, .035), (p - HA + F * .035) @ F, .008)


def w_sleeve(p):
    """What hangs belongs to the forearm above it, so it never creases at the elbow."""
    k = sstep(-.02, .05, (p - EL) @ OUT_) * sstep(.05, .10, np.interp((p - EL) @ OUT_, [0, WRIST], [0, HA[1] - EL[1]]) - (p - EL)[:, 1])
    fore = arm_w(np.tile(EL + F * .15, (len(p), 1)), 'R')
    return add(mul(arm_w(p, 'R'), 1 - k), mul(fore, k))


def w_hair(p):
    k = sstep(1.40, 1.56, p[:, 1])
    return add(mul(w_trunk(p), 1 - k), {'head': k})


def icicle(p):
    a, b = HA + UP * .13, HA - UP * 1.0
    t, _ = seg(p, a, b)
    r = np.interp(t, [0, .1, .8, 1], [.010, .0145, .0095, .0015]) + .0012 * np.sin(t * 90)
    return (length(p - a - t[..., None] * (b - a)) - r) * .9


def coat(kind, p, n):
    q = p - FC
    front = sstep(-.02, -.07, p[:, 2])
    l = (.085 + .070 * sstep(1.45, 1.20, p[:, 1])) * (1 - .55 * front) * sstep(-.004, .008, ell(p, c(0, -.030, -.120), (.060, .098, .100)))
    way = V(0, -1, .10) + np.sign(p[:, :1]) * V(.6, 0, 0) * sstep(.06, .12, q[:, 1])[:, None]  # parted in the middle
    return l, way - n * ((way * n).sum(1) - .03)[:, None]  # flat on the head


hand_n = grown(glove, HA, .86)

CAST = [
    (FUR, 'hair', hair, (-.17, 1.00, -.20), (.17, 1.82, .32), .0085, (.16, .05), w_hair, False),
    (SKIN, None, face_n, FC - V(.13, .23, .14), FC + V(.13, .16, .14), .0036, (.10, .016), solid('head'), False),
    (ROBE, None, robe, (-.34, .06, -.30), (.34, 1.56, .36), .0105, (.13, .035), w_robe, False),
    (COLLAR, None, collar, (-.13, 1.10, -.18), (.13, 1.55, .12), .0055, (.10, .025), w_trunk, False),
    (SASH, None, sash, (-.22, .72, -.18), (.22, 1.20, .26), .0060, (.080, .020), w_robe, False),
    (SLEEVE, None, sleeve, (.08, .54, -.42), (.60, 1.56, .16), .0090, (.12, .035), w_sleeve, True),
    (SKIN, None, hand_n, HA - .16, HA + .16, .0058, (.060, .016), w_glove, True),
    (ICE, None, icicle, np.minimum(HA + UP * .13, HA - UP) - .04, np.maximum(HA + UP * .13, HA - UP) + .04, .0052, (.10, .03), solid('poleR'), True),
]

if __name__ == '__main__':
    write(OUT, [pack(build(lod, CAST, coat), open_=(SKIN,)) for lod in (0, 1)])
