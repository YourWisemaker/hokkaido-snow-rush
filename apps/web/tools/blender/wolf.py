"""Bakes the wolf spirit into src/assets/wolf.bin. He stands on the bear's joints, so bear.ts makes him run, rear and charge. What he is made of is in src/render/skier/wolf.ts.
Run: /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 --python tools/blender/wolf.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bear import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/wolf.bin')
LONG = V(.74, .90, 1.24)  # the bear's jaws, nose and eyes, drawn out into a narrow muzzle
lean = lambda f: lambda p: f((p - HC) / LONG + HC) * .74


def trunk_w(p):
    q = mir(p)
    d = smin(ell(p, V(0, .90, .48), (.175, .205, .30)), ell(p, V(0, .92, .10), (.170, .185, .42)), .14)
    d = smin(d, ell(p, V(0, .88, -.32), (.200, .275, .30)), .14)  # a deep chest
    d = smin(d, ell(q, V(.13, .88, -.40), (.110, .220, .17)), .07)
    d = smin(d, cone(p, V(0, .97, -.46), at(0, .0, .08), .190, .125), .10)
    d = smin(d, ell(p, V(0, .92, -.64), (.150, .190, .17)), .08)  # the ruff
    d = smin(d, cone(p, V(0, .98, .70), V(0, .82, 1.02), .055, .095), .06)  # the brush
    return smin(d, cone(p, V(0, .82, 1.02), V(0, .66, 1.30), .095, .018), .06)


def fore_w(p):
    d = smin(cone(p, SH + V(-.03, 0, 0), ELB, .105, .066), cone(p, ELB, WR, .062, .044), .05)
    d = smin(d, ell(p, V(.215, .060, -.50), (.056, .048, .092)), .04)
    return smax(d, .012 - p[..., 1], .02)


def hind_w(p):
    d = smin(ell(p, HP + V(-.02, -.05, -.01), (.100, .230, .170)), cone(p, HP + V(.0, -.10, -.04), KN, .110, .070), .06)
    d = smin(d, cone(p, KN, HK, .066, .040), .04)
    d = smin(d, cone(p, HK, V(.215, .060, .58), .040, .044), .04)
    d = smin(d, ell(p, V(.215, .052, .53), (.052, .044, .100)), .04)
    return smax(d, .012 - p[..., 1], .02)


def ear_w(p):
    a, b = at(.070, .095, .045), at(.098, .285, .050)
    t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[..., None]
    q = (p - (a + (b - a) * t)) * V(1, 1, 1.7)
    d = length(q) - .054 * (1 - t[..., 0]) ** .8 - .004
    return smax(d, -ell(p, V(*(a + (b - a) * .42)) + V(0, 0, -.030), (.030, .078, .022)), .006)


def coat_w(kind, p, n):
    back = np.tile(V(0, -.25, 1.), (len(p), 1))
    if kind == 'trunk':
        l = .060 + .060 * sstep(-.30, -.60, p[:, 2]) + .060 * sstep(.75, 1.0, p[:, 2]) + .025 * sstep(.80, .65, p[:, 1])
        buried = np.minimum(np.minimum(fore_w(mir(p)) + .06, hind_w(mir(p)) + .06), big(lean(skull_b))(p) + .03)
        return l * sstep(-.03, .0, buried), back + n * .30
    if kind in ('fore', 'hind'):
        l = .055 - .035 * sstep(.50, .15, p[:, 1])
        return l * sstep(.035, .06, p[:, 1]) * sstep(-.14, -.10, trunk_w(p)), V(0, -1, .6) + n * .25
    q = (p - HC) / BIG
    l = .010 + .075 * sstep(-.10, .08, q[:, 2])
    if kind == 'ear': l = np.full(len(p), .014)
    if kind == 'jaw': l = .012 + .03 * sstep(-.18, -.04, q[:, 2])
    return l * sstep(-.40, -.34, q[:, 2]), V(0, -.25, 1) + norm(q * V(1, .6, 0)) * .5 + n * .25


big_lean = lambda f: big(lean(f))
box_of = lambda lo, hi: (HC + V(*lo) * LONG * BIG, HC + V(*hi) * LONG * BIG)
CAST = [
    (FUR, 'trunk', trunk_w, (-.32, .48, -1.10), (.32, 1.24, 1.36), .024, (.18, .05), w_trunk_b, False),
    (FUR, 'fore', fore_w, (.02, -.02, -.70), (.36, 1.02, -.16), .0160, (.13, .04), w_fore, True),
    (FUR, 'hind', hind_w, (-.02, -.02, .24), (.36, 1.02, .78), .0170, (.12, .035), w_hind, True),
    (FUR, 'skull', big_lean(skull_b), *box_of((-.22, -.18, -.42), (.22, .20, .24)), .0070, (.12, .03), solid('head'), False),
    (FUR, 'jaw', big_lean(jaw_b), *box_of((-.10, -.23, -.34), (.10, -.02, .06)), .0060, (.12, .04), solid('jaw'), False),
    (FUR, 'ear', big(ear_w), HC + V(.0, .03, -.03) * BIG, HC + V(.18, .32, .13) * BIG, .0070, (.20, .06), solid('head'), True),
    (HIDE, None, big_lean(nose_b), *box_of((-.06, -.05, -.41), (.06, .04, -.33)), .0040, (.20, .06), solid('head'), False),
    (EYE, None, big_lean(eye_b), *box_of((-.10, .0, -.18), (.10, .05, -.12)), .0030, (.30, .08), solid('head'), False),
    (TOOTH, None, big_lean(teeth_b), *box_of((-.07, -.16, -.35), (.07, -.03, -.13)), .0034, (.12, .03), solid('head'), False),
]

if __name__ == '__main__':
    write(OUT, [pack(build(i, CAST, coat_w, lambda lod: []), BEAR, (FUR, EYE, TOOTH, HIDE), .80) for i in (0, 1)])
