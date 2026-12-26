"""Bakes a reindeer in harness, and Santa in his loaded sleigh, into src/assets/sleigh.bin. The gallop, the reins and the stardust are made in src/render/sky/sleigh.ts.
Run: /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 --python tools/blender/sleigh.py

Both face -z with their feet at y = 0. The file is the Yeti's format, with a reindeer where the near model goes and the sleigh where the far one does.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yeti import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/sleigh.bin')
PELT, ANTLER, HOOF, HARNESS, NOSE, DARK, WOOD_, GOLD, CLOTH, WHITE, SKIN, SACK, GIFT = range(13)
still = solid('head')


# ---------- reindeer ----------
def body(p):
    q = mir(p)
    d = smin(ell(p, V(0, 1.03, .06), (.235, .265, .60)), ell(p, V(0, 1.06, -.36), (.215, .285, .29)), .10)
    d = smin(d, ell(p, V(0, 1.08, .46), (.215, .245, .25)), .10)
    d = smin(d, cone(p, V(0, 1.16, -.48), V(0, 1.52, -.82), .175, .105), .12)
    return smin(d, ell(p, V(0, 1.18, -.66), (.12, .22, .14)), .10)  # the ruff under the neck


def legs(p):
    q = mir(p)
    fore = smin(cone(q, V(.125, .95, -.40), V(.130, .52, -.43), .100, .050), cone(q, V(.130, .52, -.43), V(.130, .08, -.40), .046, .034), .03)
    hind = smin(cone(q, V(.130, 1.02, .47), V(.140, .58, .60), .135, .055), cone(q, V(.140, .58, .60), V(.140, .08, .54), .047, .035), .03)
    return np.minimum(fore, hind)


def head(p):
    q = mir(p)
    d = smin(ell(p, V(0, 1.60, -.90), (.092, .105, .135)), cone(p, V(0, 1.57, -.98), V(0, 1.50, -1.17), .076, .056), .05)
    d = smin(d, ell(p, V(0, 1.49, -1.19), (.056, .048, .045)), .03)
    ear = ell(q, V(.150, 1.655, -.81), (.085, .036, .026))
    d = smin(d, ear, .025)
    return smin(d, ell(p, V(0, 1.17, .73), (.055, .10, .06)), .001)  # the tail


deer = lambda p: smin(smin(body(p), legs(p), .07), head(p), .05)


def antlers(p):
    q = mir(p)
    main = [V(.045, 1.68, -.87), V(.150, 1.83, -.76), V(.290, 2.04, -.72), V(.315, 2.26, -.82), V(.225, 2.44, -.96)]
    d = np.full(p.shape[:-1], 9.)
    for i, r in enumerate((.026, .024, .021, .017)): d = smin(d, cone(q, main[i], main[i + 1], r, (.024, .021, .017, .009)[i]), .008)
    for a, b, r in ((main[1], V(.120, 1.86, -1.02), .016), (V(.120, 1.86, -1.02), V(.085, 1.96, -1.10), .012), (main[2], V(.350, 2.10, -.56), .015), (main[3], V(.420, 2.38, -.74), .014), (V(.29, 2.34, -.88), V(.33, 2.50, -.92), .012)):
        d = smin(d, cone(q, a, b, r, r * .5), .008)
    return d


hooves = lambda p: np.minimum(ell(mir(p), V(.130, .045, -.41), (.045, .050, .056)), ell(mir(p), V(.140, .045, .53), (.046, .050, .056)))
noseball = lambda p: ell(p, V(0, 1.505, -1.235), (.042, .038, .034))
eyes_d = lambda p: ell(mir(p), V(.078, 1.625, -.955), (.018, .020, .022))


def harness(p):
    at = lambda z, w: smax(np.abs(body(p)) - .020, np.abs(p[..., 2] - z + .16 * (p[..., 1] - 1.05)) - w, .006)
    neck = smax(np.abs(body(p)) - .022, np.abs((p - V(0, 1.30, -.60)) @ unit(V(0, .75, -.66))) - .030, .006)
    trace = smax(np.abs(body(p)) - .018, np.abs(p[..., 1] - 1.10) - .022, .006)
    return smax(np.minimum(np.minimum(at(-.12, .034), neck), trace), p[..., 2] - .62, .01)


bells = lambda p: np.minimum.reduce([ell(mir(p), V(x, y, -.645 - .02 * k), (.030, .030, .030)) for k, (x, y) in enumerate(((.050, 1.045), (.135, 1.135)))])

# ---------- sleigh ----------
def tub(p):
    """The body, high behind and swept up in front."""
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    rim = np.interp(z, [-1.25, -.85, -.35, .45, .95, 1.30], [1.42, 1.12, .92, 1.00, 1.52, 1.74])
    keel = np.interp(z, [-1.30, -.9, -.4, .7, 1.2, 1.45], [.98, .62, .46, .46, .66, 1.05])
    wide = .56 + .10 * np.clip((y - .5) / .8, 0, 1)
    outer = smax(smax(x - wide, keel - y, .10), np.abs(z - .08) - 1.28, .10)
    inner = smax(smax(x - wide + .055, keel + .075 - y, .10), np.abs(z - .08) - 1.21, .10)
    return smax(smax(outer, y - rim, .01), -inner, .01) * .8


def rim_(p):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    top = np.interp(z, [-1.25, -.85, -.35, .45, .95, 1.30], [1.42, 1.12, .92, 1.00, 1.52, 1.74])
    side = np.hypot(x - .600, (y - top) * .8) - .030
    side = smax(side, np.abs(z - .06) - 1.27, .02)
    ends = np.minimum(np.hypot(y - 1.42, z + 1.215) - .032, np.hypot(y - 1.74, z - 1.33) - .036)
    return np.minimum(side, smax(ends, x - .62, .02)) * .8


def runners(p):
    q = mir(p)
    path = [V(.50, .30, 1.62), V(.50, .10, 1.30), V(.50, .06, .6), V(.50, .06, -1.1), V(.50, .16, -1.55), V(.50, .46, -1.88), V(.50, .84, -1.92), V(.50, 1.08, -1.70), V(.50, 1.05, -1.47), V(.50, .90, -1.46)]
    d = np.full(p.shape[:-1], 9.)
    for a, b in zip(path, path[1:]): d = smin(d, cone(q, a, b, .036, .036), .015)
    for z in (-.75, .05, .85): d = smin(d, cone(q, V(.50, .06, z), V(.50, .56, z + .06), .026, .026), .02)
    scroll = np.hypot(np.hypot((q[..., 1] - .84) / 1., q[..., 2] - .62) - .15, q[..., 0] - .655) - .016
    return np.minimum(d, np.minimum(scroll, np.hypot(np.hypot(q[..., 1] - .76, q[..., 2] + .10) - .10, q[..., 0] - .640) - .014))


def santa(p):
    q = mir(p)
    d = smin(ell(p, V(0, 1.16, .16), (.36, .38, .34)), ell(p, V(0, 1.42, .16), (.29, .26, .25)), .10)
    d = smin(d, smin(cone(q, V(.27, 1.50, .14), V(.42, 1.26, -.06), .115, .095), cone(q, V(.42, 1.26, -.06), V(.25, 1.27, -.36), .095, .080), .04), .05)
    d = smin(d, cone(q, V(.17, .95, .05), V(.18, .92, -.45), .14, .12), .06)
    hat = smin(cone(p, V(0, 1.93, .13), V(.02, 2.16, .24), .150, .085), cone(p, V(.02, 2.16, .24), V(.07, 2.12, .46), .085, .035), .05)
    return np.minimum(d, hat)


def trim_(p):
    q = mir(p)
    brim = np.hypot(np.hypot(p[..., 0], p[..., 2] - .11) - .145, (p[..., 1] - 1.905) + .25 * (p[..., 2] - .11)) - .042
    beard = smin(ell(p, V(0, 1.68, -.06), (.150, .175, .105)), ell(p, V(0, 1.56, -.09), (.095, .13, .075)), .05)
    tache = cone(q, V(.015, 1.765, -.085), V(.085, 1.735, -.065), .032, .014)
    hair = ell(p, V(0, 1.80, .18), (.150, .125, .110))
    cuffs = np.hypot(np.maximum(np.abs((q - V(.262, 1.27, -.33)) @ unit(V(-.17, 0, -.30))) - .012, 0), np.maximum(length(np.cross(q - V(.262, 1.27, -.33), unit(V(-.17, 0, -.30)))) - .066, 0)) - .034
    return np.minimum.reduce([brim, smin(beard, tache, .015), hair, cuffs, ell(p, V(.07, 2.09, .50), (.062, .062, .062))]) + .006 * np.sin(p[..., 0] * 60) * np.sin(p[..., 1] * 50 + p[..., 2] * 40)


def face_s(p):
    return smin(ell(p, V(0, 1.80, .06), (.128, .135, .125)), smin(ell(p, V(0, 1.795, -.075), (.030, .028, .030)), ell(mir(p), V(.062, 1.785, -.035), (.038, .032, .032)), .01), .012)


mitts = lambda p: np.minimum(ell(mir(p), V(.215, 1.275, -.43), (.066, .062, .080)), smax(np.abs(ell(p, V(0, 1.16, .16), (.36, .38, .34)) - .008) - .014, np.abs(p[..., 1] - 1.17) - .040, .006))
eyes_s = lambda p: ell(mir(p), V(.042, 1.832, -.052), (.0135, .0165, .012))


def sack(p):
    d = smin(ell(p, V(0, 1.42, .84), (.50, .52, .36)), ell(p, V(.05, 1.88, .86), (.24, .22, .22)), .15)
    a = np.arctan2(p[..., 0], p[..., 2] - .84)
    return smin(d, ell(p, V(.08, 2.12, .88), (.13, .07, .13)), .06) + .014 * np.cos(a * 9 + 3 * p[..., 1]) * sstep(1.2, 1.9, p[..., 1])


def gifts(p):
    def b(at, h, turn):
        cs, sn = np.cos(turn), np.sin(turn)
        return box(p, at, h, .010, np.stack([V(cs, 0, sn), V(0, 1, 0), V(-sn, 0, cs)]))
    return np.minimum.reduce([b(V(-.36, 1.70, .72), (.15, .13, .14), .4), b(V(.40, 1.62, .66), (.13, .16, .13), -.3), b(V(-.20, 1.98, .92), (.12, .11, .12), .9), b(V(.36, 1.88, .98), (.12, .10, .13), .2)])


DEER = [
    (PELT, None, deer, (-.36, .02, -1.32), (.36, 1.80, .86), .017, (.075, 0), still, False),
    (ANTLER, None, antlers, (-.50, 1.62, -1.18), (.50, 2.58, -.48), .0105, (.075, 0), still, False),
    (HOOF, None, hooves, (-.22, -.03, -.52), (.22, .13, .64), .013, (.18, 0), still, False),
    (HARNESS, None, harness, (-.30, .74, -.86), (.30, 1.56, .66), .0115, (.075, 0), still, False),
    (NOSE, None, noseball, V(-.06, 1.44, -1.30), V(.06, 1.57, -1.18), .008, (.30, 0), still, False),
    (DARK, None, eyes_d, V(-.12, 1.58, -1.0), V(.12, 1.67, -.91), .006, (.30, 0), still, False),
    (GOLD, None, bells, V(-.20, .98, -.74), V(.20, 1.20, -.58), .009, (.25, 0), still, False),
]
SLEIGH = [
    (WOOD_, None, tub, (-.76, .36, -1.34), (.76, 1.86, 1.50), .021, (0, .075), still, False),
    (GOLD, None, rim_, (-.72, .80, -1.36), (.72, 1.86, 1.46), .0165, (0, .09), still, False),
    (GOLD, None, runners, (-.72, -.02, -2.02), (.72, 1.18, 1.72), .0165, (0, .09), still, False),
    (CLOTH, None, santa, (-.60, .70, -.66), (.60, 2.32, .62), .016, (0, .085), still, False),
    (WHITE, None, trim_, (-.38, 1.16, -.46), (.38, 2.22, .62), .0125, (0, .15), still, False),
    (SKIN, None, face_s, (-.18, 1.62, -.16), (.18, 1.98, .22), .011, (0, .22), still, False),
    (DARK, None, mitts, (-.44, .78, -.56), (.44, 1.56, .56), .013, (0, .18), still, False),
    (DARK, None, eyes_s, (-.07, 1.80, -.08), (.07, 1.87, -.02), .0055, (0, .35), still, False),
    (SACK, None, sack, (-.60, .84, .40), (.60, 2.28, 1.30), .021, (0, .085), still, False),
    (GIFT, None, gifts, (-.62, 1.38, .44), (.62, 2.14, 1.20), .015, (0, .12), still, False),
]

if __name__ == '__main__':
    none = lambda lod: []
    write(OUT, [pack(build(0, DEER, kit=none), open_=()), pack(build(1, SLEIGH, kit=none), open_=())])
