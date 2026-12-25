"""Bakes the blue oni into src/assets/oni.bin: a muscular ogre with horns, tiger-skin shorts, plank skis and an iron club. Hair and beard are grown in src/render/skier/oni.ts.
Run: /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 --python tools/blender/oni.py

Built round the skier's joints with the Yeti's tools, so the same rig drives him. The club rides the right pole's bone and points up the shaft.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yeti import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/oni.bin')
SKIN = HIDE
HORN, TIGER, SASH, IRON = range(6, 10)
FC = V(0, 1.655, -.060)  # middle of the head
c = lambda x, y, z: FC + V(x, y, z)


# ---------- body ----------
def trunk_o(p):
    q = mir(p)
    d = smin(ell(p, V(0, 1.33, .025), (.225, .19, .145)), ell(p, V(0, 1.08, .025), (.172, .20, .122)), .08)
    d = smin(d, ell(p, V(0, .955, .05), (.182, .13, .140)), .06)
    d = smin(d, ell(q, V(.175, 1.27, .055), (.075, .17, .085)), .05)  # lats
    d = smin(d, cone(q, V(.045, 1.53, .025), V(.205, 1.455, .02), .070, .072), .04)  # traps
    d = smin(d, cone(p, V(0, 1.46, .01), FC + V(0, -.03, .045), .088, .080), .035)  # neck
    d = smin(d, ell(q, V(.098, 1.375, -.082), (.108, .080, .060)), .014)  # chest
    for y, r in ((1.245, .031), (1.180, .031), (1.112, .034)): d = smin(d, ell(q, V(.041, y, -.080), (.040, r, .036)), .010)
    d = smin(d, ell(q, V(.125, 1.16, -.045), (.050, .10, .055)), .02)  # flanks
    d = smin(d, ell(q, V(.085, 1.36, .135), (.085, .10, .045)), .02)
    d = smax(d, -cone(q, V(0, 1.44, .19), V(0, 1.02, .175), .020, .016), .03)  # furrow of the spine
    return smax(d, -ell(p, V(0, 1.075, -.125), (.009, .013, .022)), .008)


def arm_o(p):
    q = HA - F * .055
    a = unit(EL - S)
    front = unit(V(0, 0, -1) + a * a[2])
    d = smin(cone(p, S + V(.01, 0, 0), EL, .074, .058), cone(p, EL, q, .062, .045), .04)
    d = smin(d, ell(p, S + V(.028, -.015, .0), (.088, .100, .092)), .018)  # shoulder cap
    mid = (S + EL) / 2
    d = smin(d, ell(p, mid + a * .025 + front * .030, (.050, .075, .050)), .016)  # biceps
    d = smin(d, ell(p, mid + a * .010 - front * .032, (.052, .085, .048)), .018)
    d = smin(d, cone(p, EL + F * .035 + UP * .018, EL + F * .13 + UP * .010, .052, .036), .020)
    return smax(d, (p - q) @ F - .005, .03)


def leg_o(p):
    low = V(A[0], .19, .035)
    d = smin(cone(p, H + V(.02, 0, .01), K, .118, .080), cone(p, K, low, .074, .052), .04)
    m = (H + K) / 2
    d = smin(d, ell(p, m + V(.030, -.035, -.045), (.058, .125, .052)), .02)
    d = smin(d, ell(p, m + V(-.030, -.075, -.045), (.046, .085, .046)), .016)  # the drop above the knee
    d = smin(d, ell(p, K + V(0, .005, -.045), (.040, .044, .034)), .015)
    d = smin(d, ell(p, K + V(.0, -.125, .060), (.062, .105, .058)), .022)  # calf
    return smin(d, ell(p, V(A[0], .125, 0), (.062, .070, .100)), .04)


# ---------- head ----------
def face_o(p):
    q = mir(p)
    d = ell(p, c(0, .012, .010), (.110, .128, .118))
    d = smin(d, ell(p, c(0, -.078, -.038), (.084, .062, .078)), .03)  # square jaw
    d = smin(d, ell(q, c(.052, -.108, -.040), (.034, .026, .046)), .02)
    d = smin(d, ell(p, c(0, -.122, -.088), (.038, .024, .030)), .014)  # chin
    d = smin(d, cone(q, c(.013, .030, -.119), c(.082, .064, -.082), .021, .014), .012)  # brow, drawn down in anger
    d = smin(d, ell(q, c(.070, -.022, -.080), (.033, .021, .030)), .014)  # cheekbone
    d = smin(d, cone(p, c(0, .024, -.118), c(0, -.020, -.150), .013, .021), .012)  # broad nose
    d = smin(d, ell(q, c(.024, -.026, -.130), (.019, .015, .019)), .007)
    d = smax(d, -ell(q, c(.0145, -.037, -.146), (.0075, .0065, .012)), .004)
    d = smin(d, cone(q, c(.036, -.030, -.122), c(.064, -.078, -.094), .010, .008), .010)  # fold beside the mouth
    d = smax(d, -ell(q, c(.043, .014, -.118), (.025, .015, .022)), .008)
    ring = np.maximum(ell(q, c(.043, .013, -.098), (.0225, .0205, .0200)), -ell(q, c(.043, .0115, -.113), (.0175, .0098, .02)))
    d = smin(d, ring, .003)
    x = q[..., 0]
    dy = p[..., 1] - FC[1] + .070 + 2.6 * x * x  # bared teeth, corners pulled down
    lip = smax(np.hypot(np.maximum(x - .034, 0), dy) - .031, np.abs(p[..., 2] - FC[2] + .112) - .028, .012)
    d = smin(d, lip, .010)
    d = smax(d, -smax(np.hypot(np.maximum(x - .036, 0), dy) - .0205, p[..., 2] - FC[2] + .085, .004), .005)
    wrinkle = .0016 * np.sin((p[..., 1] - 1.1 * x) * 430) * sstep(.050, .065, p[..., 1] - FC[1]) * sstep(.10, .085, p[..., 1] - FC[1])
    frown = -.0035 * np.exp(-((x - .010) / .0035) ** 2) * sstep(.02, .035, p[..., 1] - FC[1]) * sstep(.075, .055, p[..., 1] - FC[1])
    return d + wrinkle - frown


def ear_o(p):
    a, b = c(.104, -.006, .022), c(.172, .066, .050)
    ax = (unit(b - a), unit(np.cross(unit(b - a), V(.3, 0, 1))))
    ax = (*ax, np.cross(*ax))
    q = np.stack([(p - (a + b) / 2) @ v for v in ax], -1)
    t = (q[..., 0] / .100 + .5).clip(0, 1)
    wide = .036 * np.sqrt(np.clip(1 - t, 0, 1)) + .003
    d = (np.hypot(np.hypot(q[..., 1] / wide, q[..., 2] / (.35 * wide + .004)), np.maximum(np.abs(q[..., 0]) - .046, 0) / .008) - 1) * .010
    return smax(d, -(length((q - V(-.012, 0, -.012)) / V(.034, .020, .011)) - 1) * .011, .004)


eyes_o = lambda p: ell(mir(p), c(.043, .0115, -.1005), (.0178, .0178, .0178))


def horns(p):
    q = mir(p)
    pts = [c(.060, .098, -.055), c(.074, .152, -.072), c(.079, .198, -.070), c(.076, .238, -.052)]
    d = np.full(p.shape[:-1], 9.)
    for i, (r0, r1) in enumerate(((.0265, .0215), (.0215, .0145), (.0145, .0030))): d = smin(d, cone(q, pts[i], pts[i + 1], r0, r1), .004)
    return d + .0011 * np.sin((p[..., 1] - FC[1]) * 420) * sstep(.21, .13, p[..., 1] - FC[1])


def teeth(p):
    q = mir(p)
    d = np.full(p.shape[:-1], 9.)
    for x in (.0065, .0195, .0325):
        bend = 2.6 * x * x
        z = -.112 + 9 * x * x
        for y in (-.0585, -.0815): d = np.minimum(d, box(q, c(x, y - bend, z), (.0062, .0095, .0055), .003))
    d = np.minimum(d, cone(q, c(.046, -.096, -.098), c(.049, -.050, -.114), .0095, .0022))  # tusks from below
    return np.minimum(d, cone(q, c(.0405, -.058, -.104), c(.0415, -.091, -.111), .0078, .0018))


def scalp(p):
    d = smin(ell(p, c(0, .048, .035), (.126, .118, .122)), ell(p, c(0, -.03, .075), (.110, .110, .075)), .04)
    d = smax(d, -ell(p, c(0, -.012, -.150), (.104, .102, .140)), .015)
    return smax(d, -ell(mir(p), c(.140, .02, .03), (.040, .050, .040)), .01)  # room for the ears


def beard(p):
    d = smin(face_o(p) - .010, ell(p, c(0, -.128, -.066), (.070, .042, .056)), .02)
    q = mir(p)
    edge = np.hypot(np.maximum(q[..., 0] - .020, 0) / .064, (p[..., 1] - FC[1] + .040) / .076) - 1  # a ring round the bare face
    d = smax(d, -edge * .06, .006)
    d = smax(d, (p[..., 1] - FC[1] - .005), .006)
    return smax(d, (p[..., 2] - FC[2] - .045), .01)


def brows(p):
    q = mir(p)
    return smin(cone(q, c(.016, .037, -.133), c(.058, .070, -.116), .0070, .0085), cone(q, c(.058, .070, -.116), c(.092, .072, -.082), .0085, .0040), .004)


# ---------- clothes ----------
def zig(p): return .018 * np.sin(np.arctan2(p[..., 0] - A[0], p[..., 2]) * 5) + .008 * np.sin(np.arctan2(p[..., 0] - A[0], p[..., 2]) * 11 + 1)


short_leg = lambda p: smax(smax(leg_o(p) - .020 - .05 * sstep(.86, .70, p[..., 1]) * .5, .715 + zig(p) - p[..., 1], .006), p[..., 1] - .985, .006)
short_hip = lambda p: smax(smax(trunk_o(p) - .026, .790 - p[..., 1], .01), p[..., 1] - 1.030, .008)


def sash(p):
    d = trunk_o(p) - .046 - .006 * np.sin(p[..., 1] * 150 + p[..., 0] * 22)
    d = smax(d, np.abs(p[..., 1] - 1.012 - .02 * p[..., 0]) - .030, .016)
    d = smin(d, ell(p, V(.03, 1.005, -.160), (.036, .030, .026)), .008)
    for a, b in ((V(.02, .995, -.165), V(-.018, .850, -.172)), (V(.045, .995, -.160), V(.078, .870, -.158))):
        t, _ = seg(p, a, b)
        d = np.minimum(d, box(p, (a + b) / 2, (.017, .072, .006), .005, np.stack([unit(np.cross(a - b, V(0, 0, 1))), unit(a - b), V(0, 0, 1)])))
    return d


def cuffs(p):
    a, b = EL + F * .115, EL + F * .165
    return smax(smax(arm_o(p) - .010, (p - b) @ F, .004), (a - p) @ F, .004)


def anklet(p):
    return smax(leg_o(p) - .012 - .003 * np.sin(p[..., 1] * 330), np.abs(p[..., 1] - .235) - .024, .006)


# ---------- club ----------
BUTT, NOSE = HA - UP * .150, HA + UP * .83


def club(p):
    q = p - HA
    y = q @ UP
    off = q - y[..., None] * UP
    a, r = np.arctan2(off @ SD, off @ F), length(off)
    thick = np.interp(y, [-.15, .10, .135, .17, .60, .80, .83], [.0185, .0195, .030, .034, .058, .064, .050])
    eight = r * np.cos((a + np.pi / 8) % (np.pi / 4) - np.pi / 8)
    d = smax(eight - thick, np.abs(y - .34) - .49, .012)
    for i in range(7):
        h, n = .215 + i * .088, 6
        k = (a + (i % 2) * np.pi / n + np.pi / n) % (2 * np.pi / n) - np.pi / n
        root = np.interp(h, [.17, .60, .80], [.034, .058, .064])
        u = np.stack([r * np.cos(k) - root, r * np.sin(k), y - h], -1)
        t = (u[..., 0] / .026).clip(0, 1)
        d = smin(d, np.hypot(np.hypot(u[..., 1], u[..., 2]), np.maximum(u[..., 0] - .026, 0)) - (.0165 - .0125 * t), .003)
    ring = q + UP * .182
    d = smin(d, np.hypot(np.hypot(ring @ UP, ring @ F) - .030, ring @ SD) - .0095, .004)
    return smin(d, np.abs(y + .148) * .9 + np.maximum(r - .022, 0) - .008, .004) * .8


def grip(p):
    q = p - HA
    y = q @ UP
    return smax(length(q - y[..., None] * UP) - .0235 - .0022 * np.sin(y * 380 + 2 * np.arctan2(q @ SD, q @ F)), np.abs(y) - .115, .003)


def coat(kind, p, n):
    q = p - FC
    if kind == 'hair':
        l = .062 + .028 * sstep(.05, .14, q[:, 1]) + .040 * sstep(.04, .11, q[:, 2])
        l = l * sstep(-.010, .006, ell(p, c(0, -.012, -.150), (.104, .102, .140)))
        return l, n * .55 + V(0, .10, .9)[None] * sstep(0, .10, q[:, 1])[:, None] + V(0, -1, .35)[None] * sstep(.05, -.05, q[:, 1])[:, None]
    if kind == 'brows': return np.full(len(p), .020), n * .5 + V(0, .5, 0) + np.sign(p[:, :1]) * V(.8, 0, 0)
    return .034 + .030 * sstep(-.09, -.14, q[:, 1]), n * .55 + V(0, -.9, -.25)


hand_o = grown(glove, HA, 1.42)

# part, name, field, bounds, cell, share of triangles kept (near, far), weights, mirrored
CAST = [
    (FUR, 'hair', scalp, FC - .22, FC + .23, .0115, (.25, .08), solid('head'), False),
    (FUR, 'beard', beard, FC - .20, FC + V(.16, .04, .10), .0075, (.16, .05), solid('head'), False),
    (FUR, 'brows', brows, c(-.11, .01, -.16), c(.11, .10, -.07), .0040, (.20, .06), solid('head'), False),
    (SKIN, None, trunk_o, (-.36, .78, -.26), (.36, 1.68, .28), .0095, (.085, .018), w_trunk_y, False),
    (SKIN, None, arm_o, (.04, .98, -.36), (.52, 1.60, .16), .0085, (.080, .018), w_arm, True),
    (SKIN, None, leg_o, (-.06, .03, -.22), (.28, 1.14, .22), .0095, (.075, .018), w_leg, True),
    (SKIN, None, face_o, FC - .19, FC + .17, .0040, (.085, .014), solid('head'), False),
    (SKIN, None, ear_o, c(.07, -.06, -.05), c(.20, .11, .10), .0045, (.10, .04), solid('head'), True),
    (SKIN, None, hand_o, HA - .20, HA + .20, .0062, (.060, .016), w_glove, True),
    (SKIN, None, foot_y, (.01, .02, -.34), (.25, .15, .13), .0068, (.065, .022), solid('bootR'), True),
    (TOOTH, None, nails, (.03, .04, -.32), (.24, .11, -.22), .0045, (.10, 0), solid('bootR'), True),
    (EYE, None, eyes_o, c(-.08, -.03, -.14), c(.08, .05, -.06), .0032, (.30, .06), solid('head'), False),
    (TOOTH, None, teeth, c(-.07, -.12, -.14), c(.07, -.03, -.07), .0027, (.22, .04), solid('head'), False),
    (HORN, None, horns, c(-.13, .05, -.12), c(.13, .26, -.01), .0050, (.16, .05), solid('head'), False),
    (TIGER, None, short_leg, (-.08, .64, -.24), (.32, 1.02, .26), .0085, (.085, .025), w_leg, True),
    (TIGER, None, short_hip, (-.28, .74, -.24), (.28, 1.07, .28), .0085, (.080, .025), w_trunk_y, False),
    (SASH, None, sash, (-.28, .82, -.25), (.28, 1.08, .28), .0065, (.090, .022), w_trunk_y, False),
    (STRAP, None, cuffs, EL + F * .14 - .12, EL + F * .14 + .12, .0060, (.10, .03), w_arm, True),
    (STRAP, None, anklet, (.03, .18, -.12), (.24, .29, .16), .0060, (.10, .03), w_leg, True),
    (STRAP, None, straps, (.01, 0, -.24), (.25, .20, .21), .0050, (.045, .013), solid('skiR'), True),
    (IRON, None, club, np.minimum(BUTT, NOSE) - .12, np.maximum(BUTT, NOSE) + .12, .0062, (.11, .025), solid('poleR'), False),
    (STRAP, None, grip, np.minimum(HA - UP * .12, HA + UP * .12) - .04, np.maximum(HA - UP * .12, HA + UP * .12) + .04, .0045, (.06, 0), solid('poleR'), False),
]

if __name__ == '__main__':
    parts = (SKIN, EYE, TOOTH, HORN)
    write(OUT, [pack(build(lod, CAST, coat), open_=parts) for lod in (0, 1)])
