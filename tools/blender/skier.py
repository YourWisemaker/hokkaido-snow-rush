"""Bakes the skier (body, clothes, skis, poles) into src/assets/skier.bin. Needs cwebp on the path.
Run: /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 --python tools/blender/skier.py

Hard parts are signed distance fields (skier_shapes.py) meshed onto their exact surface. Jacket and trousers are cloth simulations (skier_cloth.py),
baked twice: standing and in a tuck. The output is one packed file: json header, near and far mesh, cloth maps.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skier_cloth import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/skier.bin')
SMALL = {'zip': HD, 'pass': V(.196, .935, .010)}


def sew_pants():
    # Trousers hang from the waist. Extra length bunches over the boot and behind the knee.
    return garment('pants', pants_blank, (-.32, .12, -.26), (.32, 1.14, .30), .0125, PANTS_CUTS, w_pants, under_pants, w_under_pants, ((-.30, .02, -.26), (.30, 1.16, .26)),
                    pin=lambda p: sstep(1.02, 1.045, p[:, 1]),
                    grow=lambda p: .030 + .030 * sstep(.75, .60, p[:, 1]) - .025 * sstep(.82, .90, p[:, 1]) - .05 * sstep(.235, .20, p[:, 1]), stiff=1.5)


def sew():
    pants = sew_pants()
    # The jacket is pinned at collar and cuffs, gathered at the hem. Sleeves are cut longest.
    jacket = garment('jacket', jacket_blank, (-.52, .76, -.32), (.52, 1.62, .30), .0125, JACKET_CUTS, w_jacket, body, w_body, ((-.50, .66, -.30), (.50, 1.52, .26)),
                     pin=lambda p: np.maximum.reduce([sstep(.105, .092, np.hypot(p[:, 0], p[:, 2])) * (p[:, 1] > 1.44), sstep(-.098, -.082, (mir(p) - HA) @ F), .08 * sstep(.90, .86, p[:, 1])]),
                     grow=lambda p: np.where(sleeve_share(p) > .5, .050, .022 - .018 * sstep(1.10, 1.25, p[:, 1]) * (p[:, 2] > .03)) - .022 * sstep(.90, .87, p[:, 1]), hole=NECK_HOLE, below=pants)
    return [jacket, pants]


def panels(kind, p):
    """Which piece of cloth a face belongs to: the seams a tailor would sew."""
    q, r = mir(p), (p[:, 0] > 0) * 1
    if kind == JACKET:
        arm = sleeve_share(p) > .5
        axis = np.where((((q - EL) @ F) > 0)[:, None], F, unit(EL - S))
        off = (q - EL) - ((q - EL) * axis).sum(1)[:, None] * axis
        return np.where(arm, 2 + r + 2 * (off @ V(-.6, -.5, .6) > 0), (p[:, 2] > np.interp(p[:, 1], YS, CZ)) * 1)
    mid = np.interp(p[:, 1], [.15, .555, .975], [.04, -.045, .055])
    return r + 2 * (p[:, 2] > mid)


# part, field, bounds, cell size, share of triangles kept (near, far), weights, mirrored
CAST = [
    (BOOT, boot, (.04, .03, -.22), (.22, .42, .16), .0062, (.10, .022), w_boot, True),
    (GRIP, power_strap, (.04, .24, -.16), (.22, .38, .10), .0040, (.09, 0), w_boot, True),
    (GLOVE, glove, HA - .15, HA + .15, .0042, (.13, .022), w_glove, True),
    (POM, pom, POMC - .06, POMC + .06, .0050, (.36, .10), solid('pom'), False),
    (HAIR, hair, HD - .16, HD + .17, .0062, (.18, .03), solid('head'), False),
    (LENS, goggles, HD - .15, HD + .12, .0070, (.16, .06), solid('head'), False),
    (STRAP, frame, HD - V(.13, .07, .15), HD + V(.13, .09, .03), .0034, (.14, .02), solid('head'), False),
    (BUFF, buff, HD - .24, HD + .16, .0070, (.14, .03), w_neck, False),
    (SKIN, face, HD - .20, HD + .16, .0045, (.11, .02), solid('head'), False),
    (METAL, buckles, (.05, .05, -.16), (.23, .40, .10), .0034, (.10, 0), w_boot, True),
    (BIND, binding, (.07, 0, -.29), (.19, .15, .27), .0056, (.13, .03), solid('skiR'), True),
    (METAL, brake, (.06, .02, .10), (.20, .10, .29), .0026, (.16, 0), solid('skiR'), True),
]


def trinkets():
    """Small things that swing: lift pass on the hip, zip pull at the throat, loose end of the goggle strap."""
    pas, z = SMALL['pass'], N + V(0, .052, -.094)
    yield CARD, lambda p: np.minimum(box(p, pas + V(.004, -.050, 0), (.0012, .043, .0275), .001), box(p, pas + V(.003, .002, 0), (.0014, .014, .003), .001)), pas + V(-.03, -.11, -.05), pas + V(.04, .03, .05), .0026, .10, 'pass'
    yield GRIP, lambda p: np.minimum(box(p, z + V(0, -.020, -.004), (.0032, .018, .0018), .0015), box(p, z, (.005, .005, .003), .002)), z - .05, z + .03, .0020, .22, 'zip'
    e = HC + V(.053, -.012, .106)
    yield STRAP, lambda p: box(p, e + V(.006, -.028, .006), (.0085, .026, .0014), .001, (unit(V(1, 0, -.45)), V(0, 1, 0), unit(V(.45, 0, 1)))), e - .07, e + .05, .0024, .16, 'tail'


def mirror(p, n, t, w):
    m = V(-1, 1, 1)
    return p * m, n * m, t[:, ::-1], {b[:-1] + 'L' if b.endswith('R') else b: v for b, v in w.items()}


def hard_parts(lod):
    out = []
    def put(mesh, part, w, both):
        p, n, t = mesh
        out.append((p, n, t, w, part))
        if both: out.append((*mirror(p, n, t, w), part))
    for part, f, lo, hi, h, keep, wf, both in CAST:
        if not keep[lod]: continue
        mesh = surface(f, lo, hi, h, keep[lod])
        put(mesh, part, wf(mesh[0]), both)
    if not lod:
        for part, f, lo, hi, h, keep, bone in trinkets(): put(surface(f, lo, hi, h, keep), part, {bone: 1.}, False)
    put(stand_collar([56, 18][lod]), JACKET, w_collar(stand_collar([56, 18][lod])[0]), False)
    put(hat([64, 18][lod], not lod), HAT, {'hat': 1.}, False)
    put(goggle_strap([44, 12][lod]), STRAP, {'hat': 1.}, False)
    for m, part in ski([40, 16][lod]): put(m, part, {'skiR': 1.}, True)
    for m, part, bone in pole([9, 5][lod], not lod): put(m, part, {bone: 1.}, True)
    return out


def skin_bytes(w, n):
    names = list(w)
    W = np.stack([np.broadcast_to(np.asarray(w[b], float), n) for b in names], 1)
    if W.shape[1] < 4: W = np.pad(W, ((0, 0), (0, 4 - W.shape[1]))); names += ['pelvis'] * (4 - len(names))
    order = np.argsort(-W, 1)[:, :4]
    top = np.take_along_axis(W, order, 1)
    q = np.round(top / top.sum(1, keepdims=True) * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    ids = np.array([BONES.index(b) for b in names])[order]
    ids[q == 0] = 0
    return ids, q


def outward(p, n, t):
    fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    ok = length(fn) > 1e-10
    t, fn = t[ok], fn[ok]
    return t[:, ::-1] if ((fn * n[t].sum(1)).sum(1) < 0).mean() > .5 else t


def pack(cloth, hard):
    """cloth: (p, n, t, w, part, tangent, uv, delta). Its vertices come first and are the only ones with a tangent, uv and tuck offset."""
    M = pose(1.)
    parts = [c[:5] for c in cloth] + hard
    posed = [skin(p, blend(M, w, len(p))) for p, n, t, w, part in parts]
    for i, c in enumerate(cloth): posed[i] = skin(c[0] + c[7], blend(M, c[3], len(c[0])))
    soups = [[(p, t) for p, n, t, w, part in parts], [(q, part[2]) for q, part in zip(posed, parts)]]
    pos, nor, meta, bi, bw, idx, base = [], [], [], [], [], [], 0
    for i, (p, n, t, w, part) in enumerate(parts):
        t = outward(p, n, t)
        ao = [np.ones(len(p))] * 2
        if part not in (SHAFT, SKI, BASE):
            R = blend(M, w, len(p))[:, :3, :3]
            ao = [occlusion(p, n, soups[0]), occlusion(posed[i], np.einsum('nij,nj->ni', R, n), soups[1])]
        ids, q = skin_bytes(w, len(p))
        pos.append(p); nor.append(n); bi.append(ids); bw.append(q); idx.append(t + base)
        meta.append(np.stack([np.full(len(p), part), np.round(ao[0] * 255), np.round(ao[1] * 255), 0 * ao[0]], 1))
        base += len(p)
    pos, nor, meta, bi, bw, idx = map(np.concatenate, (pos, nor, meta, bi, bw, idx))
    assert base < 65536
    lo, hi = pos.min(0), pos.max(0)
    i8 = lambda a: np.round(a.clip(-1, 1) * 127).astype('i1').tobytes()
    tan, uv, dl = (np.concatenate([c[k] for c in cloth]) for k in (5, 6, 7))
    blob = b''.join([np.round((pos - lo) / (hi - lo) * 65535).astype('<u2').tobytes(), idx.astype('<u2').tobytes(), np.round(uv * 65535).astype('<u2').tobytes(),
                     i8(nor), meta.astype('u1').tobytes(), bi.astype('u1').tobytes(), bw.astype('u1').tobytes(), i8(tan), i8(dl / .08)])
    for k in sorted(set(int(m) for m in meta[:, 0])): print('  part', k, 'tris', int((meta[idx[:, 0], 0] == k).sum()))
    return {'v': base, 'i': int(idx.size), 'cloth': len(uv), 'lo': lo.tolist(), 'hi': hi.tolist()}, blob


def straight_hem(g):
    """The simulated jacket curls in under the seat when standing. Let it hang straight from the hips, keeping its folds."""
    p = g['a'].copy()
    hip = (p[:, 1] < 1.06) & (np.abs(p[:, 0]) < .27)
    q = p[hip] - V(0, 0, .03)
    th, rad, y = np.arctan2(q[:, 0], q[:, 2]), np.hypot(q[:, 0], q[:, 2]), q[:, 1]
    near = np.cos(th[:, None] - np.linspace(-np.pi, np.pi, 72, endpoint=False)[None])
    ring = np.exp((near - 1) * 60) * (np.exp(-((y - .945) / .035) ** 2))[:, None]  # one radius per direction, taken over the hips
    R = (ring * rad[:, None]).sum(0) / ring.sum(0) - .010
    to = np.exp((near - 1) * 60); want = (to * R).sum(1) / to.sum(1)
    levels = np.linspace(y.min(), y.max(), 14)  # the cloth without its folds, by height and direction
    w = to[None] * np.exp(-((y[None, :, None] - levels[:, None, None]) / .016) ** 2)
    prof = (w * rad[None, :, None]).sum(1) / np.maximum(w.sum(1), 1e-9)
    f = np.clip((y - levels[0]) / (levels[1] - levels[0]), 0, 12.999); i = f.astype(int); f = (f - i)[:, None]
    even = (to * (prof[i] * (1 - f) + prof[i + 1] * f)).sum(1) / to.sum(1)
    k = sstep(1.05, .95, y)
    new = rad + k * (want + .7 * (rad - even) - rad)
    p[hip, 0], p[hip, 2] = q[:, 0] * new / rad, q[:, 2] * new / rad + .03
    g['a'], g['na'] = p, vertex_normals(p, g['t'])
    B = blend(pose(1.), g['wf'](p), len(p))
    g['delta'] = np.linalg.solve(B[:, :3, :3], (g['b'] - B[:, :3, 3])[..., None])[..., 0] - p


def tucked_in(p, t):
    """Trousers under the jacket: gone above the hips, pulled inwards below, so they can never show through it."""
    t = t[p[t][:, :, 1].min(1) < .955]
    used, t = np.unique(t, return_inverse=True); p, t = p[used], t.reshape(-1, 3)
    return p - vertex_normals(p, t) * (.026 * sstep(.845, .895, p[:, 1]) + .018 * sstep(.92, .98, p[:, 1]) + .010 * sstep(.13, .17, np.abs(p[:, 0])) * sstep(.86, .885, p[:, 1]))[:, None], t


def rim_points(p, t):
    e, n = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0, return_counts=True)
    return p[np.unique(e[n == 1])]


def hidden(outer, ot, p, t, margin=.040, reach=.12):
    """Vertices with the outer layer in front of them and its edge at least `margin` away."""
    tree, rim_, out = BVHTree.FromPolygons(outer.tolist(), ot.tolist()), rim_points(outer, ot), np.zeros(len(p), bool)
    for i, (v, n) in enumerate(zip(p, vertex_normals(p, t))):
        out[i] = length(rim_ - v).min() > margin and tree.ray_cast(Vector(v), Vector(n), reach)[0] is not None
    return out


def keep_under(outer, ot, inner, it, gap, reach=.05):
    """Push the inner layer in wherever it comes closer than `gap` to the outer one, or through it."""
    inner = inner.copy()
    edge = np.sort(np.concatenate([ot[:, [0, 1]], ot[:, [1, 2]], ot[:, [2, 0]]]), 1)
    pairs, n = np.unique(edge, axis=0, return_counts=True)
    rim_ = set(pairs[n == 1].ravel().tolist())
    for _ in range(4):
        tree = BVHTree.FromPolygons(outer.tolist(), ot.tolist())
        for i, v in enumerate(inner):
            at, nor, f, dist = tree.find_nearest(Vector(v), reach)
            if at is None or sum(int(k) in rim_ for k in ot[f]) > 1: continue
            d = (Vector(v) - at).dot(nor)
            if d > -gap: inner[i] = v - np.array(nor) * (d + gap)
        for i, (v, n) in enumerate(zip(inner, vertex_normals(inner, it))):  # looking inwards the outer layer must not come next
            at, nor, _, far = tree.ray_cast(Vector(v), Vector(-n), reach)
            if at is not None and nor.dot(Vector(n)) > .3: inner[i] = v - n * (far + gap)
    return inner


def keep_over(inner, outer, n, gap, reach=.045):
    """Lift the outer layer along its normals wherever a rigid part below comes closer than `gap`, or through it."""
    outer, tree = outer.copy(), BVHTree.FromPolygons(inner[0].tolist(), inner[1].tolist())
    for i, v in enumerate(outer):
        at, nor, _, far = tree.ray_cast(Vector(v + n[i] * reach), Vector(-n[i]), reach + gap)
        if at is not None and nor.dot(Vector(n[i])) > 0: outer[i] = v + n[i] * (reach + gap - far)
    return outer


def rigid(hard, parts, moved):
    """The rigid parts a garment covers, as one mesh, standing or in the tuck."""
    out, base = ([], []), 0
    M = pose(1.)
    for p, n, t, w, part in hard:
        if part not in parts: continue
        out[0].append(skin(p, blend(M, w, len(p))) if moved else p); out[1].append(outward(p, n, t) + base); base += len(p)
    return np.concatenate(out[0]), np.concatenate(out[1])


COVERS = {JACKET: (GLOVE,), PANTS: (BOOT, METAL, GRIP)}


def spread(move, t):
    """Neighbours follow a corrected vertex, so the cloth shifts as a patch and never folds over."""
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]])
    for _ in range(3):
        total, n = np.zeros_like(move), np.zeros(len(move))
        np.add.at(total, e[:, 0], move[e[:, 1]]); np.add.at(n, e[:, 0], 1)
        near = total / np.maximum(n, 1)[:, None] * .9
        move = np.where((length(near) > length(move))[:, None], near, move)
    return move


def tuck_offsets(gs, lod, hard):
    """What the tuck adds to each low garment, with the layers kept apart there and half way."""
    M, d = pose(1.), []
    for g, kind, (low, tris) in zip(gs, (JACKET, PANTS), lod):
        delta, = sample(g['tree'], g, low, g['delta'])
        B = blend(M, g['wf'](low), len(low)); q = skin(low + delta, B)
        q = keep_over(rigid(hard, COVERS[kind], True), q, vertex_normals(q, tris), .019 if kind == JACKET else .009)
        d.append(np.linalg.solve(B[:, :3, :3], (q - B[:, :3, 3])[..., None])[..., 0] - low)
    (jl, jt), (pl, pt) = lod
    hip = (sstep(1.08, 1.04, jl[:, 1]) * sstep(-.06, -.03, jl[:, 2]))[:, None]  # in front the thigh may rise past the hem
    for k in (1, .75, .5, .3, .85, 1):
        at = pl + d[1] * k
        d[1] = d[1] + spread(keep_under(jl + d[0] * k, jt, at, pt, .015) - at, pt) / k
        at = jl + d[0] * k
        d[0] = d[0] + hip * spread(keep_over((pl + d[1] * k, pt), at, vertex_normals(at, jt), .004, .03) - at, jt) / k
    return d


def cloth_lods(gs, hard):
    near, far = [], []
    for g, kind, keep in zip(gs, (JACKET, PANTS), ((.105, .008), (.095, .008))):
        g['tree'] = BVHTree.FromPolygons(g['a'].tolist(), g['t'].tolist())
        fit = tucked_in if kind == PANTS else lambda p, t: (p, t)
        near.append(fit(*decimate(g['a'], g['t'], keep[0]))); far.append(fit(*decimate(g['a'], g['t'], keep[1])))
    for lod in (near, far):
        for i, kind in enumerate((JACKET, PANTS)): lod[i] = keep_over(rigid(hard[0], COVERS[kind], False), lod[i][0], vertex_normals(*lod[i]), .012 if kind == JACKET else .009), lod[i][1]
        lod[1] = keep_under(*lod[0], *lod[1], .015), lod[1][1]
        # Trousers that stay covered both standing and tucked are not needed at all.
        (jp, jt), (p, t) = lod
        moved = [q + sample(g['tree'], g, q, g['delta'])[0] for g, q in zip(gs, (jp, p))]
        t = t[~(hidden(jp, jt, p, t) & hidden(moved[0], jt, moved[1], t))[t].all(1)]
        used, t = np.unique(t, return_inverse=True)
        lod[1] = p[used], t.reshape(-1, 3)
    uvs = unwrap(near, [panels(k, p[t].mean(1)) for k, (p, t) in zip((JACKET, PANTS), near)])
    lows, out, offsets = [], ([], []), [tuck_offsets(gs, lod, hard[0]) for lod in (near, far)]
    for g, kind, (p, t), uv, (fp, ft) in zip(gs, (JACKET, PANTS), near, uvs, far):
        src, tri, u, n, T = weld(p, t, uv)
        lows.append((p[src], tri, u, n, T))
        for lod, (p_, t_, u_, n_, T_) in enumerate((lows[-1], (fp, ft, np.zeros((len(fp), 2)), vertex_normals(fp, ft), np.tile([1., 0, 0, 1], (len(fp), 1))))):
            delta = offsets[lod][len(lows) - 1]
            if not lod: delta = delta[src]
            ids, rp, rn, rf = rim(p_, n_, t_)
            grown = lambda a: np.concatenate([a, a[ids]])
            w = {b: grown(np.broadcast_to(v, len(p_))) for b, v in g['wf'](p_).items()}
            out[lod].append((np.concatenate([p_, rp]), np.concatenate([n_, rn]), np.concatenate([t_, rf]), w, kind, grown(T_), grown(u_), grown(delta)))
    return lows, out


def fine_occlusion(gs, hard):
    """Occlusion on the simulated cloth itself, so every fold shades its own valley."""
    M = pose(1.)
    still = [(p, t) for p, n, t, w, part in hard]
    tucked = [(skin(p, blend(M, w, len(p))), t) for p, n, t, w, part in hard]
    # Round the hips the trousers get pulled in later: they must not shade the jacket from outside.
    under = {k: gs[1][k] - vertex_normals(gs[1][k], gs[1]['t']) * (.030 * sstep(.80, .88, gs[1]['a'][:, 1]))[:, None] for k in 'ab'}
    shown = gs[1]['t'][gs[1]['a'][gs[1]['t']][:, :, 1].max(1) < .90]
    cloth = {k: [(gs[0][k], gs[0]['t']), (under[k], shown)] for k in 'ab'}
    for g in gs:
        g['oa'] = occlusion(g['a'], g['na'], still + cloth['a'], rays=28)
        g['ob'] = occlusion(g['b'], vertex_normals(g['b'], g['t']), tucked + cloth['b'], rays=28)


def write(gs):
    straight_hem(gs[0])
    hard = [hard_parts(0), hard_parts(1)]
    lows, cloth = cloth_lods(gs, hard)
    fine_occlusion(gs, hard[0])
    img = bake(gs, lows)
    maps = webp(img[:4], 82), webp(img[4:], 70)
    lods = [pack(c, h) for c, h in zip(cloth, hard)]
    names = dict(pelvis=P, chest=C, neck=N, head=HD, shoulderR=S, elbowR=EL, handR=HA, hipR=H, kneeR=K, footR=A, pom=POMC, strapR=STRAP_AT,
                 zip=N + V(0, .052, -.094), **{'pass': SMALL['pass']}, tail=HC + V(.055, -.014, .107))
    B, angle = pose(1.), lambda a, b: round(float(np.arccos(np.clip((np.trace(B[a][:3, :3].T @ B[b][:3, :3]) - 1) / 2, -1, 1))), 3)
    flex = {'hip': angle('pelvis', 'thighR'), 'knee': angle('thighR', 'shinR'), 'elbow': angle('upperR', 'foreR'), 'waist': angle('pelvis', 'chest')}
    head = json.dumps({'bones': BONES, 'flex': flex, 'joints': {k: np.round(v, 5).tolist() for k, v in names.items()}, 'map': MAP, 'maps': [len(m) for m in maps], 'lods': [h for h, _ in lods]}).encode()
    head += b' ' * (-(len(head) + 4) % 4)
    data = len(head).to_bytes(4, 'little') + head
    for b in [b for _, b in lods] + list(maps): data += b + b'\0' * (-len(b) % 4)
    open(OUT, 'wb').write(data)
    print('skier.bin', len(data) // 1024, 'KB', 'maps', [len(m) // 1024 for m in maps], [(h['v'], h['i'] // 3) for h, _ in lods])
    return cloth, hard


if __name__ == '__main__': write(sew())
