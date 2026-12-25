"""Bakes the skiing Yeti into src/assets/yeti.bin: hide, face, feet, plank skis and stick poles. The fur itself is grown in src/render/skier/yeti.ts.
Run: /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 --python tools/blender/yeti.py

Built round the skier's own joints, so the same rig drives it, and scaled up in the game. Trunk, head, arms and legs are separate
hides that overlap: in the bind pose the arms lie inside the belly's fur, and one fused skin would tear there.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skier_mesh import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/yeti.bin')
FUR, HIDE, EYE, TOOTH, WOOD, STRAP = range(6)
M1 = V(-1, 1, 1)
FC = V(0, 1.600, -.150)  # middle of the head: low and well in front of the shoulders
norm = lambda v: v / np.maximum(length(v), 1e-9)[:, None]


# ---------- hide ----------
def trunk_y(p):
    q = mir(p)
    d = smin(ell(p, V(0, 1.09, .015), (.265, .27, .225)), ell(p, V(0, 1.33, .03), (.300, .23, .225)), .10)
    d = smin(d, ell(q, V(.20, 1.445, .035), (.165, .130, .150)), .08)
    d = smin(d, ell(p, V(0, 1.49, .085), (.21, .125, .15)), .08)  # hump behind the head
    d = smin(d, ell(p, V(0, .955, .05), (.215, .15, .19)), .08)
    return smin(d, cone(p, V(0, 1.48, -.02), FC + V(0, -.02, .05), .15, .115), .05)


def arm_y(p):
    q = V(HA[0], HA[1], HA[2]) - F * .055
    d = smin(cone(p, S + V(.02, .0, 0), EL, .128, .092), cone(p, EL, q, .090, .070), .05)
    d = smin(d, ell(p, EL + F * .10 + V(.012, -.018, 0), (.108, .108, .118)), .06)
    return smax(d, (p - q) @ F - .005, .03)


def leg_y(p):
    d = smin(cone(p, H + V(.03, .0, .01), K, .165, .118), cone(p, K, V(A[0], .19, .02), .115, .098), .05)
    d = smin(d, ell(p, K + V(0, -.16, .05), (.105, .15, .105)), .05)
    return smin(d, ell(p, V(A[0], .135, -.015), (.090, .085, .150)), .05)


def crown(p):
    q = p - FC
    d = smin(ell(p, FC + V(0, .030, .035), (.128, .140, .135)), ell(p, FC + V(0, .085, .045), (.095, .105, .105)), .04)
    d = smin(d, ell(mir(p), FC + V(.085, -.075, .0), (.060, .080, .080)), .04)  # jowls
    hole = ell(p, FC + V(0, -.020, -.16), (.098, .118, .125))
    return smax(d, -hole, .02)


# ---------- bare skin ----------
def face_y(p):
    q = mir(p)
    c = lambda x, y, z: FC + V(x, y, z)
    d = ell(p, FC + V(0, -.005, 0), (.112, .130, .112))
    d = smin(d, cone(q, c(.012, .041, -.112), c(.082, .055, -.076), .026, .021), .018)  # brow, one heavy bar
    d = smin(d, ell(q, c(.070, -.026, -.082), (.034, .028, .032)), .02)
    d = smin(d, ell(p, c(0, -.058, -.092), (.074, .048, .056)), .03)  # muzzle
    d = smin(d, ell(p, c(0, -.108, -.084), (.066, .034, .054)), .02)  # the lower jaw sticks out
    d = smin(d, cone(p, c(0, .030, -.112), c(0, -.012, -.140), .016, .021), .015)
    d = smin(d, ell(q, c(.020, -.020, -.138), (.017, .013, .017)), .008)
    d = smax(d, -ell(q, c(.0125, -.027, -.156), (.0072, .0055, .012)), .004)
    d = smax(d, -ell(q, c(.043, .014, -.118), (.024, .017, .022)), .010)
    ring = np.maximum(ell(q, c(.043, .014, -.098), (.0225, .0215, .0200)), -ell(q, c(.043, .0125, -.113), (.0165, .0095, .02)))
    d = smin(d, ring, .003)
    x = q[..., 0]
    line = p[..., 1] - FC[1] + .079 - 3.2 * x * x  # a wide mouth that turns up at the ends
    d = smax(d, -smax(np.abs(line) - .0052, np.maximum(x - .062, p[..., 2] - FC[2] + .075), .004), .005)
    wr = .0016 * np.sin(p[..., 1] * 520 + 3 * np.sin(p[..., 0] * 40)) * sstep(.055, .075, p[..., 1] - FC[1]) + .0013 * np.sin((p[..., 0] + p[..., 1] * .3) * 420) * sstep(-.05, -.02, p[..., 1] - FC[1]) * sstep(.05, .07, x)
    return d + wr


def ear(p):
    c = FC + V(.142, .030, .045)
    ax = (unit(V(.9, .1, .45)), unit(V(-.1, 1, 0)), unit(V(-.45, 0, .9)))
    q = np.stack([(p - c) @ a for a in ax], -1)
    return smax(ell(q, V(0, 0, 0), (.034, .040, .015)), -ell(q, V(.006, 0, -.018), (.024, .029, .015)), .006)


grown = lambda f, at, k: lambda p: f((p - at) / k + at) * k
hand_y = grown(glove, HA, 1.55)


def foot_y(p):
    """Bare toes under the fur."""
    d = box(p, V(A[0], .078, -.075), (.070, .040, .160), .036)
    for i, (x, r) in enumerate(((-.054, .029), (-.017, .0255), (.018, .024), (.051, .022))):
        d = smin(d, cone(p, V(A[0] + x * .9, .080, -.17), V(A[0] + x * 1.08, .070, -.262 + .010 * i), r, r * .92), .008)
    return d


def nails(p):
    d = np.full(p.shape[:-1], 9.)
    for i, (x, r) in enumerate(((-.054, .029), (-.017, .0255), (.018, .024), (.051, .022))):
        d = np.minimum(d, ell(p, V(A[0] + x * 1.09, .080, -.282 + .010 * i), (r * .62, .011, .020)))
    return d


eyes = lambda p: ell(mir(p), FC + V(.043, .0125, -.1005), (.0175, .0175, .0175))


def fangs(p):
    q = mir(p)
    d = cone(q, FC + V(.040, -.092, -.119), FC + V(.044, -.056, -.136), .0125, .0028)
    for x in (.009, .025):  # small teeth between them
        d = np.minimum(d, box(q, FC + V(x, -.081, -.128 + .16 * x * x * 10), (.0068, .0070, .0045), .003))
    return d


# ---------- kit ----------
def straps(p):
    """Rawhide over the toes and round the ankle, tied down to the ski."""
    q = p - V(A[0], 0, A[2])
    d = np.full(p.shape[:-1], 9.)
    for z, ry in ((-.175, .118), (-.050, .178)):
        r = np.hypot(q[..., 0] / .104, np.maximum(q[..., 1] - .02, 0) / (ry - .02))
        d = np.minimum(d, smax(np.abs(r - 1) * .085 - .0052, np.abs(q[..., 2] - z + .10 * (q[..., 1] - .05)) - .017, .003))
    d = smax(d, .012 - q[..., 1], .002)
    return np.minimum(d, box(q, V(0, .030, -.03), (.078, .010, .20), .004))


def plank(rows):
    """A hewn board with a high curled tip."""
    u = .5 - .5 * np.cos(np.pi * np.linspace(0, 1, rows))
    z = .74 - 1.72 * u
    f = np.interp(u, [0, .12, .5, .82, .93, 1], [.066, .076, .070, .082, .062, .016]) * np.sqrt(np.clip(1 - .55 * np.clip((.04 - u) / .04, 0, 1) ** 2, 0, 1))
    c = np.clip((u - .76) / .24, 0, 1)
    y, z = .235 * c ** 2.1, z + .07 * c ** 3
    th = np.interp(u, [0, .3, .5, .7, 1], [.014, .024, .030, .024, .012])
    row = lambda xs, ys: np.stack([np.stack([A[0] + f * xk, y + yk, z], -1) for xk, yk in zip(xs, ys)], 1)
    return [facing(strip(row([-.93, -.4, 0, .4, .93], [th, th + .003, th + .004, th + .003, th])), V(0, 1, 0)),
            facing(strip(row([.93, 1], [th, th * .55])), V(1, .5, 0)), facing(strip(row([1, 1], [th * .55, 0 * th])), V(1, 0, 0)),
            facing(strip(row([-.93, -1], [th, th * .55])), V(-1, .5, 0)), facing(strip(row([-1, -1], [th * .55, 0 * th])), V(-1, 0, 0)),
            facing(strip(row([1, 0, -1], [0 * th] * 3)), V(0, -1, 0))]


END = HA - UP * .98


def stick(p):
    """A peeled branch, not quite straight, with knots."""
    t, _ = seg(p, END, HA + UP * .16)
    bow = .010 * np.sin(t * 7)[..., None] * SD + .007 * np.sin(t * 11 + 1)[..., None] * F
    r = .0155 + .005 * t + sum(.006 * np.exp(-((t - k) / .012) ** 2) for k in (.22, .43, .61, .95))
    return (length(p - bow - END - ((p - END) @ UP).clip(0, 1.14)[..., None] * UP) - r) * .8


def hoop(p):
    """Snow basket: a bent twig tied on with a cross of rawhide."""
    q = p - (END + UP * .085)
    y, off = q @ UP, q - (q @ UP)[..., None] * UP
    d = np.hypot(length(off) - .074, y) - .0075
    for a in (F, SD): d = np.minimum(d, np.hypot(np.hypot(y, off @ np.cross(UP, a)), np.maximum(np.abs(off @ a) - .074, 0)) - .0045)
    return d


def binding_wrap(p):
    q = p - (HA + UP * .115)
    y = q @ UP
    return smax(length(q - y[..., None] * UP) - .0275 - .0025 * np.sin(y * 420), np.abs(y) - .026, .003)


# ---------- fur: how long, and which way it lies ----------
def coat(kind, p, n):
    down = np.tile(V(0, -1, .10), (len(p), 1))
    if kind == 'trunk':
        side = (p - V(0, 1.2, .02)) * V(1, 0, 1)
        l = .100 + .025 * sstep(1.15, .95, p[:, 1]) + .022 * sstep(.05, .15, p[:, 2])
        buried = np.minimum(leg_y(mir(p)), ell(p, FC + V(0, .0, .01), (.13, .15, .13)))
        return l * sstep(-.115, -.085, buried), down + norm(side) * .30 + n * .30
    if kind == 'arm':
        t = (p - EL) @ F
        l = .105 + .030 * sstep(-.05, .06, t) - .055 * sstep(.13, .19, t)
        l = l * np.maximum(sstep(-.19, -.16, trunk_y(p)), p[:, 1] < 1.3)  # the shoulders sit further out once posed
        return l, down * .8 + (F * .55)[None] * sstep(-.10, .05, t)[:, None] + n * .30
    if kind == 'leg':
        l = .095 - .045 * sstep(.20, .10, p[:, 1])
        toe = sstep(-.07, -.13, p[:, 2]) * sstep(.17, .13, p[:, 1])
        return l * (1 - toe * .55) * sstep(.045, .075, p[:, 1]) * sstep(-.09, -.03, trunk_y(p)), down + n * .35 + V(.1, 0, 0)
    q = p - FC
    ring = norm(q * V(1, 1, 0))  # away from the face
    front = sstep(.02, -.06, q[:, 2])[:, None]
    l = .070 + .030 * sstep(0, -.10, q[:, 1]) + .018 * sstep(.10, .17, q[:, 1])
    l = l * sstep(-.014, .000, ell(p, FC + V(0, -.020, -.16), (.098, .118, .125)))
    back = V(0, .10, 1)[None] * sstep(-.02, .10, q[:, 1])[:, None] + V(0, -1, .25)[None] * sstep(.06, -.04, q[:, 1])[:, None]
    return l, ring * front * .9 + back * (1 - front * .55) + n * .35


def w_trunk_y(p):
    k = sstep(1.46, 1.60, p[:, 1]) * sstep(.03, -.07, p[:, 2])
    w = mul(w_trunk(p), 1 - k)
    return add(w, {'neck': k * .6, 'head': k * .4})


w_arm = lambda p: add(mul(arm_w(p, 'R'), 1 - w_glove(p)['handR'] * .8), {'handR': w_glove(p)['handR'] * .8})


def w_leg(p):
    k = sstep(.27, .17, p[:, 1])
    return add(mul(leg_w(p, 'R'), 1 - k), {'bootR': k})


# part, name, field, bounds, cell, share of triangles kept (near, far), weights, mirrored
CAST = [
    (FUR, 'trunk', trunk_y, (-.42, .74, -.34), (.42, 1.70, .34), .020, (.12, .035), w_trunk_y, False),
    (FUR, 'arm', arm_y, (.02, .98, -.42), (.60, 1.62, .20), .0165, (.10, .035), w_arm, True),
    (FUR, 'leg', leg_y, (-.10, .02, -.24), (.32, 1.18, .24), .0175, (.09, .025), w_leg, True),
    (FUR, 'crown', crown, FC - .24, FC + .25, .0125, (.25, .07), solid('head'), False),
    (HIDE, None, face_y, FC - .19, FC + .15, .0042, (.070, .014), solid('head'), False),
    (HIDE, None, ear, FC + V(.07, -.05, -.03), FC + V(.22, .11, .13), .0055, (.12, .05), solid('head'), True),
    (HIDE, None, hand_y, HA - .22, HA + .22, .0065, (.055, .016), w_glove, True),
    (HIDE, None, foot_y, (.01, .02, -.34), (.25, .15, .13), .0068, (.065, .025), solid('bootR'), True),
    (TOOTH, None, nails, (.03, .04, -.32), (.24, .11, -.22), .0045, (.10, 0), solid('bootR'), True),
    (EYE, None, eyes, FC + V(-.08, -.03, -.14), FC + V(.08, .05, -.06), .0032, (.30, .06), solid('head'), False),
    (TOOTH, None, fangs, FC + V(-.07, -.12, -.16), FC + V(.07, -.03, -.08), .0030, (.25, .05), solid('head'), False),
    (STRAP, None, straps, (.01, 0, -.24), (.25, .20, .21), .0050, (.045, .013), solid('skiR'), True),
    (WOOD, None, stick, np.minimum(END, HA + UP * .16) - .04, np.maximum(END, HA + UP * .16) + .04, .0066, (.06, .013), solid('poleR'), True),
    (STRAP, None, hoop, END + UP * .085 - .10, END + UP * .085 + .10, .0050, (.10, .03), solid('poleR'), True),
    (STRAP, None, binding_wrap, HA + UP * .115 - .05, HA + UP * .115 + .05, .0040, (.10, 0), solid('poleR'), True),
]


def flip(w): return {b[:-1] + 'L' if b.endswith('R') else b: v for b, v in w.items()}


def build(lod, cast=None, coat=coat, kit=lambda lod: [(m, WOOD, 'skiR') for m in plank([26, 12][lod])]):
    parts = []
    def put(p, n, t, w, part, l=None, c=None):
        l = np.zeros(len(p)) if l is None else l
        c = np.zeros_like(p) if c is None else c
        fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        if ((fn * n[t].sum(1)).sum(1) < 0).mean() > .5: t = t[:, ::-1]
        parts.append((p, n, t, w, part, l, c))
    for part, name, f, lo, hi, h, keep, wf, both in cast or CAST:
        if not keep[lod]: continue
        p, n, t = surface(f, lo, hi, h, keep[lod])
        l, c = coat(name, p, n) if name else (None, None)
        if name: c = norm(c)
        put(p, n, t, wf(p), part, l, c)
        if both: put(p * M1, n * M1, t[:, ::-1], flip(wf(p)), part, l, None if c is None else c * M1)
        print('  ', name or f.__name__, len(t) * (1 + both))
    for (p, n, t), part, bone in kit(lod):
        put(p, n, t, {bone: 1.}, part)
        put(p * M1, n * M1, t[:, ::-1], flip({bone: 1.}), part)
    return parts


def skin_bytes(w, n, bones):
    names = list(w)
    W = np.stack([np.broadcast_to(np.asarray(w[b], float), n) for b in names], 1)
    if W.shape[1] < 4: W = np.pad(W, ((0, 0), (0, 4 - W.shape[1]))); names += [bones[0]] * (4 - len(names))
    order = np.argsort(-W, 1)[:, :4]
    top = np.take_along_axis(W, order, 1)
    q = np.round(top / top.sum(1, keepdims=True) * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    ids = np.array([bones.index(b) for b in names])[order]
    ids[q == 0] = 0
    return ids, q


def pack(parts, bones=BONES, open_=(HIDE, EYE, TOOTH), above=1.4):
    out, idx, base = [], [], 0
    # The bind pose hides the flanks behind the arms, so each hide is shaded by itself and the face by everything near it.
    for p, n, t, w, part, l, c in parts:
        soup = [(q[0], q[2]) for q in parts if q[4] in (part, HIDE, EYE, FUR)] if part in open_ and p[:, 1].mean() > above else [(p, t)]
        ao = occlusion(p, n, soup, rays=24) if part not in (WOOD,) else np.ones(len(p))
        ids, q = skin_bytes(w, len(p), bones)
        out.append((p, n, np.stack([np.full(len(p), part), np.round(ao * 255), np.round(l / .16 * 255).clip(0, 255), 0 * ao], 1), ids, q, c))
        idx.append(t + base); base += len(p)
    pos, nor, meta, bi, bw, comb = (np.concatenate([o[k] for o in out]) for k in range(6))
    idx = np.concatenate(idx)
    assert base < 65536
    lo, hi = pos.min(0), pos.max(0)
    i8 = lambda a: np.round(a.clip(-1, 1) * 127).astype('i1').tobytes()
    blob = b''.join([np.round((pos - lo) / (hi - lo) * 65535).astype('<u2').tobytes(), idx.astype('<u2').tobytes(), i8(nor), i8(comb),
                     meta.astype('u1').tobytes(), bi.astype('u1').tobytes(), bw.astype('u1').tobytes()])
    print('lod', base, 'verts', len(idx), 'tris')
    return {'v': base, 'i': int(idx.size), 'lo': lo.tolist(), 'hi': hi.tolist()}, blob


def write(path, lods):
    head = json.dumps({'lods': [h for h, _ in lods]}).encode()
    head += b' ' * (-(len(head) + 4) % 4)
    data = len(head).to_bytes(4, 'little') + head
    for _, b in lods: data += b + b'\0' * (-len(b) % 4)
    open(path, 'wb').write(data)
    print(os.path.basename(path), len(data) // 1000, 'KB')


if __name__ == '__main__': write(OUT, [pack(build(0)), pack(build(1))])
