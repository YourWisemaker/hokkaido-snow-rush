"""What the costumes share: they are worn on the baked skier in src/assets/skier.bin and replace some of its parts.
A costume script sews its cloth, adds trims that ride on it, and packs src/assets/costume-<name>.bin.
Run by skier_wardrobe.py
"""
import functools, subprocess
from skier import *

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/')
FIRST = 18  # part ids from here on belong to the costume and are painted by it
HATS = [HAT, POM, 46, 47]  # every hat's paint, those of gear.py too
REACH = .50  # metres the tuck may move a costume
GAUNTLET = [GLOVE, *-F, .068 - HA @ F, 0]  # top of the glove, always deep inside a costume's sleeve


def read_skier(lining=True):
    """The near mesh as shipped, as (header, points, triangles, normals, part, is cloth, bone ids, weights, tuck offsets)."""
    data = open(ASSETS + 'skier.bin', 'rb').read()
    n = int.from_bytes(data[:4], 'little')
    head, at = json.loads(data[4:4 + n]), 4 + n
    lod = head['lods'][0]; v, i, c = lod['v'], lod['i'], lod['cloth']
    def take(kind, count, wide):
        nonlocal at
        a = np.frombuffer(data, kind, count * wide, at).reshape(count, wide); at += a.nbytes
        return a
    p = take('<u2', v, 3) / 65535 * (np.array(lod['hi']) - lod['lo']) + lod['lo']
    t = take('<u2', i // 3, 3).astype(int); take('<u2', c, 2)
    nor, meta, bi, bw = take('i1', v, 3) / 127, take('u1', v, 4), take('u1', v, 4), take('u1', v, 4) / 255
    take('i1', c, 4)
    tuck = np.zeros((v, 3)); tuck[:c] = take('i1', c, 3) / 127 * .08
    part, keep = meta[:, 0], np.ones(v, bool)
    for k in () if lining else (JACKET, PANTS):  # leave out the lining that rim() appended to each garment: it turns to shreds when simplified
        ids = np.flatnonzero(part[:c] == k); q = p[ids]; end = len(q)
        m = next(m for m in range(end // 4, 20, -1) if np.array_equal(q[end - 3 * m:end - 2 * m], q[end - 2 * m:end - m]))
        keep[ids[end - 4 * m:]] = False
    return head, p, t[keep[t].all(1)], nor, part, np.arange(v) < c, bi, bw, tuck


def bends(head, M, p, part):
    """How far each point is on its way from the standing shape to the tucked one, as the game works it out in material.ts."""
    ang = lambda a, b: np.arccos(np.clip((np.trace(M[a][:3, :3].T @ M[b][:3, :3]) - 1) / 2, -1, 1))
    f = head['flex']; right = sstep(-.03, .03, p[:, 0]); mix = lambda a, b, k: a + (b - a) * k
    hip = mix(ang('pelvis', 'thighL'), ang('pelvis', 'thighR'), right) / f['hip']; knee = mix(ang('thighL', 'shinL'), ang('thighR', 'shinR'), right) / f['knee']
    elbow = mix(ang('upperL', 'foreL'), ang('upperR', 'foreR'), right) / f['elbow']
    bend = mix(mix(knee, hip, sstep(.66, .78, p[:, 1])), ang('pelvis', 'chest') / f['waist'], sstep(1.0, 1.12, p[:, 1]))
    top = (part == JACKET) | (part >= FIRST)
    return np.clip(mix(bend, elbow, sstep(.17, .23, np.abs(p[:, 0])) * top * ((p[:, 1] >= 1) | (np.abs(p[:, 0]) > .3))), 0, 1)


def base_in(mesh, M):
    head, p, t, n, part, cloth, bi, bw, tuck = mesh
    B = np.einsum('nk,nkij->nij', bw, np.stack([M[b] for b in head['bones']])[bi]); B /= B[:, 3:, 3:]
    return skin(p + tuck * bends(head, M, p, part)[:, None], B)


def unseen(p, t, part, cuts):
    """Triangles of the base that a costume always covers. cuts: [part, x, y, z, d, out, to, near], gone where the point lies beyond that plane but not beyond `to`, and between `out` and `near` from the middle, on both sides of the body. The last two may be left out."""
    q = mir(p)
    at = lambda x, y, z, d, out, to=9, near=9: (q @ V(x, y, z) > d) & (q @ V(x, y, z) < to) & (q[:, 0] > out) & (q[:, 0] < near)
    return np.any([(part[t[:, 0]] == k) & at(*c)[t].all(1) for k, *c in cuts], 0)


def posed(head, g, M):
    """Where a garment lies in a pose, its blend matrices, and how far each point is bent."""
    B, bend = blend(M, g['wf'](g['a']), len(g['a'])), bends(head, M, g['a'], np.full(len(g['a']), FIRST))
    return skin(g['a'] + g['delta'] * bend[:, None], B), B, bend


def over_base(mesh, tris):
    """Part of the skier as a layer that a garment has to stay outside of."""
    used, tri = np.unique(tris, return_inverse=True)
    return lambda M: base_in(mesh, M)[used], tri.reshape(-1, 3)


def over_cloth(mesh, g): return lambda M: posed(mesh[0], g, M)[0], g['t']


@functools.cache
def poses():
    """The two baked moments and what lies between them, then every pose of the layer test, straight from the game."""
    found = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'skier_poses.mjs')], stdout=subprocess.PIPE, check=True).stdout
    return [pose(k) for k in (0, 1, .5, .75, .25)] + [{b: np.array(e).reshape(4, 4).T for b, e in p.items()} for p in json.loads(found)]


def shift(g, move, B, bend):
    """Take over a correction found in a pose, into the standing shape where the body is straight and into the tuck where it is bent."""
    push = np.linalg.solve(B[:, :3, :3], spread(move, g['t'])[..., None])[..., 0]
    push *= np.minimum(1, .03 / np.maximum(length(push), 1e-9))[:, None]  # a crushed blend has no true inverse
    bent = sstep(.15, .45, bend)[:, None]
    g['a'] = g['a'] + push * (1 - bent)
    g['delta'] = np.clip(g['delta'] + push * bent / np.maximum(bend, .4)[:, None], -REACH, REACH)
    return float(length(push).max())


def settle(mesh, g, layers, gap=.012, rounds=3, skip=None, firm=False, most=9):
    """Lift a garment over the layers below it in every pose. skip: points left alone. firm: it has no tuck of its own. most: no point goes further than this in all."""
    base = np.cumsum([0] + [len(at(poses()[0])) for at, _ in layers])
    tri = np.concatenate([t + b for (_, t), b in zip(layers, base)])
    was = {k: g[k] for k in ('a', 'delta')}
    for _ in range(rounds):
        worst = 0
        for M in poses():
            low = np.concatenate([at(M) for at, _ in layers])
            q, B, bend = posed(mesh[0], g, M)
            move = keep_over((low, tri), q, vertex_normals(q, g['t']), gap, .05) - q
            if skip is not None: move[skip] = 0
            worst = max(worst, shift(g, move, B, bend * (not firm)))
        for k, old in was.items(): d = g[k] - old; g[k] = old + d * np.minimum(1, most / np.maximum(length(d), 1e-9))[:, None]
        print('settled to', round(worst * 1000, 1), 'mm')
    surface_of(g)


def wristed(g):
    """Sleeves are gathered at the wrist: from there on they turn with the forearm and do not slump in the tuck."""
    along = (mir(g['a']) - HA) @ F
    g['delta'] = g['delta'] * (1 - sstep(-.21, -.15, along) * (np.abs(g['a'][:, 0]) > .28))[:, None]
    return surface_of(g)


def as_cloth(piece): return dict(a=piece['p'], t=piece['t'], delta=piece['delta'], wf=lambda _: piece['w'])


def rest(mesh, trims_, layers, gap=.002, rounds=2, firm=False, most=.05, even=0.):
    """Settle trims, which keep their own normals. No point goes further than `most`. even: metres over which they move as one, so that plates do not cross."""
    at = np.cumsum([0] + [len(x['p']) for x in trims_]); n = at[-1]
    w = {b: np.concatenate([np.broadcast_to(x['w'].get(b, 0.), len(x['p'])) for x in trims_]) for b in {b for x in trims_ for b in x['w']}}
    g = dict(a=np.concatenate([x['p'] for x in trims_]), t=np.concatenate([outward(x['p'], x['n'], x['t']) + i for x, i in zip(trims_, at)]), delta=np.concatenate([x['delta'] for x in trims_]), wf=lambda _: w)
    was = g['a'], g['delta']
    near = even and np.exp(-((was[0][:, None] - was[0][None]) ** 2).sum(-1) / even ** 2)
    for _ in range(rounds):
        settle(mesh, g, layers, gap, 1, firm=firm)
        for k, old in zip(('a', 'delta'), was):
            d = g[k] - old
            if even: pull = near * (length(d) + 1e-5); d = pull @ d / pull.sum(1)[:, None]  # the furthest move counts most
            g[k] = old + d * np.minimum(1, most / np.maximum(length(d), 1e-9))[:, None]
    for x, i, j in zip(trims_, at, at[1:]): x['p'], x['delta'] = g['a'][i:j], g['delta'][i:j]


def pinch(mesh, g, band, near, gap=.0015, rounds=2):
    """Hold the cloth under a band that is tied round it, in every pose."""
    tie, faces = as_cloth(band), outward(band['p'], band['n'], band['t'])
    for _ in range(rounds):
        for M in poses():
            over, q = posed(mesh[0], tie, M)[0], posed(mesh[0], g, M)
            move = keep_under(over, faces, q[0], g['t'], gap) - q[0]
            move[~near] = 0
            shift(g, move, *q[1:])
    surface_of(g)


def surface_of(g):
    g['tree'], g['na'] = BVHTree.FromPolygons(g['a'].tolist(), g['t'].tolist()), vertex_normals(g['a'], g['t'])
    return g


def lower(fine, tris):
    """The mesh the game draws, cut down from the simulated cloth."""
    surface_of(fine)
    a, t = decimate(fine['a'], fine['t'], tris / len(fine['t']))
    return surface_of(dict(a=a, t=t, delta=sample(fine['tree'], fine, a, fine['delta'])[0], wf=fine['wf']))


def only(g, keep):
    """The same garment, but rays meet only the triangles for which keep(centre) holds."""
    return dict(g, tree=BVHTree.FromPolygons(g['a'].tolist(), g['t'][keep(g['a'][g['t']].mean(1))].tolist()))


def base_garment(mesh, kind, wf):
    """Jacket or trousers of the skier as a garment that trims can be sewn onto."""
    head, p, t, n, part, cloth, bi, bw, tuck = mesh
    used, tri = np.unique(t[(part[t[:, 0]] == kind) & cloth[t[:, 0]]], return_inverse=True)
    return surface_of(dict(a=p[used], t=tri.reshape(-1, 3), delta=tuck[used], wf=wf))


def on_cloth(g, o, d, far=.25):
    """The outermost cloth met from each origin along each direction: distance, with nan where there is none."""
    r = np.full(len(o), np.nan)
    for i, (a, b) in enumerate(zip(o, d)):
        hit = g['tree'].ray_cast(Vector(a + b * far), Vector(-b), far)
        if hit[0] is not None: r[i] = far - hit[3]
    return r


def trim(g, o, d, lift, along, part, close=True, blur=3, fur=0., far=.25):
    """A band sewn onto a garment. o, d: origins and directions of rays, (rows, around, 3). lift: height over the cloth, along: shift in metres, per row or point."""
    rows, m = o.shape[:2]
    r = on_cloth(g, o.reshape(-1, 3), d.reshape(-1, 3), far).reshape(rows, m)
    assert np.isfinite(r).any(1).all() and np.isfinite(r).mean() > .6, 'a trim misses its cloth'
    for row in r:  # bridge the gaps from both sides
        ok, k = np.flatnonzero(np.isfinite(row)), np.arange(m)
        row[:] = np.interp(k, ok, row[ok], period=m) if close else np.interp(k, ok, row[ok])
    soft = r
    for _ in range(blur):
        e = np.concatenate([soft[:, -1:], soft, soft[:, :1]], 1) if close else np.pad(soft, ((0, 0), (1, 1)), 'edge')
        soft = np.maximum((e[:, :-2] + e[:, 1:-1] + e[:, 2:]) / 3, r)
    at = o + d * soft[..., None]
    p, n, t = facing(strip(at + d * lift[..., None] + along, close), d.reshape(-1, 3) * np.repeat(np.where(lift.mean(1) < 0, -.2, 1.), m)[:, None])
    foot = at.reshape(-1, 3)
    delta = sample(g['tree'], g, foot, g['delta'])[0].reshape(rows, m, 3)
    for _ in range(6):  # a stiff band does not follow every wrinkle
        e = np.concatenate([delta[:, -1:], delta, delta[:, :1]], 1) if close else np.pad(delta, ((0, 0), (1, 1), (0, 0)), 'edge')
        delta = (e[:, :-2] + e[:, 1:-1] + e[:, 2:]) / 3
        e = np.pad(delta, ((1, 1), (0, 0), (0, 0)), 'edge'); delta = (e[:-2] + e[1:-1] + e[2:]) / 3
    return dict(p=p, n=n, t=t, w=g['wf'](foot), part=part, delta=delta.reshape(-1, 3), fur=fur)


def laid(piece, rows):
    """Coordinates for the paint of a plate: metres across it, and 0 at its top edge to 1 at its lower one."""
    p = piece['p'].reshape(rows, -1, 3); step = lambda a: np.concatenate([[0], np.cumsum(a)])
    u, v = step(length(np.diff(p[rows // 2], axis=0))), length(p - p[0]).mean(1)
    v = v / v.max(); v[v.argmax():] = 1  # what turns back under the lower edge counts as the edge
    piece['on'] = np.stack(np.broadcast_arrays(u, v[:, None]), -1).reshape(-1, 2)
    return piece


def stiffen(piece, bone=None, give=1):
    """A trim that keeps its shape: one offset, and one bone if given. give: 0 to stay put in the tuck."""
    piece['delta'] = np.tile(piece['delta'].mean(0) * give, (len(piece['p']), 1))
    if bone: piece['w'] = {bone: np.ones(len(piece['p']))}
    return piece


def spin(n, x=V(1, 0, 0), z=V(0, 0, 1)):
    """n directions round an axis, starting at z and turning towards x."""
    th = np.arange(n) / n * 2 * np.pi
    return th, np.sin(th)[:, None] * x + np.cos(th)[:, None] * z


def cuff(g, prof, part, side, m=32, **how):
    """A band round the forearm. prof: [place along it from the hand, height over the sleeve, shift along the arm]."""
    s = V(side, 1, 1); d = spin(m, SD, UP)[1] * s
    o = np.stack([np.tile((HA + F * f) * s, (m, 1)) for f, _, _ in prof])
    piece = trim(g, o, np.broadcast_to(d, o.shape), np.repeat([[l] for _, l, _ in prof], m, 1), np.array([a for *_, a in prof])[:, None, None] * F * s, part, far=.10, **how)
    return stiffen(piece, 'foreR' if side > 0 else 'foreL')


def waistband(g, y, prof, part, n=64, z=.036, blur=14, **how):
    """A level band round the body. prof: [height over y, height over the cloth]."""
    th, d = spin(n)
    o = np.stack([np.stack([0 * th, 0 * th + y + h, 0 * th + z], 1) for h, _ in prof])
    return trim(g, o, np.broadcast_to(d, o.shape), np.repeat([[l] for _, l in prof], n, 1), 0, part, blur=blur, **how)


def roll(mid, out, thick, tall, part_rows=12):
    """A closed fat ring: mid is its core line, out points away from the axis."""
    n, a = len(mid), np.arange(part_rows) / part_rows * 2 * np.pi
    rows = [mid + out * thick * np.cos(x) + V(0, tall, 0) * np.sin(x) for x in a]
    core = np.tile(mid, (part_rows + 1, 1))
    p, _, t = facing(strip(rows + rows[:1], True), np.concatenate(rows + rows[:1]) - core)
    nor = p - core
    return p, nor / length(nor)[:, None], t


def rigid_piece(g, mesh, at, part):
    """Something hard fixed to the garment at one point."""
    p, n, t = mesh; at = at[None]
    return dict(p=p, n=n, t=t, w={b: np.repeat(v, len(p)) for b, v in g['wf'](at).items()}, part=part, delta=np.repeat(sample(g['tree'], g, at, g['delta'])[0], len(p), 0), fur=0.)


def loose_piece(mesh, w, part, fur=0.):
    p, n, t = mesh
    return dict(p=p, n=n, t=t, w=w, part=part, delta=np.zeros_like(p), fur=fur)


def lining(g, part, gap=.004):
    """The inside of an open garment."""
    n = vertex_normals(g['a'], g['t'])
    return dict(p=g['a'] - n * gap, n=-n, t=g['t'][:, ::-1], w=g['wf'](g['a']), part=part, delta=g['delta'], fur=0., inside=True)


def write_costume(name, mesh, cloths, pieces, drop, cuts, turn_in=.06):
    """cloths: (simulated cloth, settled low mesh, part, panels). drop: parts of the base that go, and 'zip' for the zip pull."""
    head, p, t, n, base_part, *_ = mesh
    keep = ~np.isin(base_part, [k for k in drop if k != 'zip'])
    shown = t[keep[t].all(1) & ~unseen(p, t, base_part, cuts) & ~((base_part[t] == PANTS) & (p[t][:, :, 1] > .74)).any(1)]
    M = pose(1.); base = p, base_in(mesh, M)
    uvs = unwrap([(l['a'], l['t']) for _, l, _, _ in cloths], [panel(l['a'][l['t']].mean(1)) for _, l, _, panel in cloths]) if cloths else []
    sewn, lows, tangents = [], [], []
    for (_, low, part, _), corner in zip(cloths, uvs):
        src, tri, u, nor, T = weld(low['a'], low['t'], corner)
        q = low['a'][src]; lows.append((q, tri, u, nor, T))
        ids, rp, rn, rf = rim(q, nor, tri, turn_in)
        grown = lambda a: np.concatenate([a, a[ids]])
        tangents.append(grown(T))
        sewn.append(dict(p=np.concatenate([q, rp]), n=np.concatenate([nor, rn]), t=np.concatenate([tri, rf]), w={b: grown(np.broadcast_to(v, len(q))) for b, v in low['wf'](q).items()}, part=part, delta=grown(low['delta'][src]), uv=grown(u)))
    everything = sewn + pieces
    for x in everything: x['b'] = skin(x['p'] + x['delta'], blend(M, x['w'], len(x['p'])))
    solid = [x for x in pieces if 'inside' not in x]  # a lining lies on its cloth and would shade it black
    soup = {'p': [(base[0], shown)] + [(x['p'], x['t']) for x in solid], 'b': [(base[1], shown)] + [(x['b'], x['t']) for x in solid]}
    fine = [f for f, *_ in cloths]
    for f in fine:
        surface_of(f)
        f['oa'] = occlusion(f['a'], f['na'], soup['p'] + [(g['a'], g['t']) for g in fine], rays=28)
        f['ob'] = occlusion(f['b'], vertex_normals(f['b'], f['t']), soup['b'] + [(g['b'], g['t']) for g in fine], rays=28)
    img = bake(fine, lows) if cloths else np.concatenate([np.full((4, 8, 8), .5), np.ones((2, 8, 8))])
    maps = webp(img[:4], 62), webp(img[4:], 45)
    full = {k: soup[k] + [(x[k], x['t']) for x in sewn] for k in 'pb'}
    pos, no, meta, bi, bw, idx, dl, uv, at = [], [], [], [], [], [], [], [], 0
    for x in everything:
        k = len(x['p']); x['t'] = outward(x['p'], x['n'], x['t'])
        R = blend(M, x['w'], k)[:, :3, :3]
        ao = occlusion(x['p'], x['n'], full['p']), occlusion(x['b'], np.einsum('nij,nj->ni', R, x['n']), full['b'])
        i, w = skin_bytes(x['w'], k)
        pos.append(x['p']); no.append(x['n']); bi.append(i); bw.append(w); idx.append(x['t'] + at); dl.append(x['delta']); at += k
        uv.append(x['uv'] if 'uv' in x else x['on'] if 'on' in x else np.tile([0, x['fur'] / .05], (k, 1)))
        meta.append(np.stack([np.full(k, x['part']), np.round(ao[0] * 255), np.round(ao[1] * 255), np.full(k, 255 * ('uv' in x))], 1))
        print('  part', x['part'], 'tris', len(x['t']))
    pos, no, meta, bi, bw, idx, dl, uv = map(np.concatenate, (pos, no, meta, bi, bw, idx, dl, uv))
    assert at < 65536
    lo, hi = pos.min(0), pos.max(0)
    i8 = lambda a: np.round(a.clip(-1, 1) * 127).astype('i1').tobytes()
    far = np.argsort(-np.abs(dl).max(1))[:400:80]
    for i in far: print('largest tuck moves', int(meta[i, 0]), np.round(pos[i], 2), np.round(dl[i], 2))
    blob = b''.join([np.round((pos - lo) / (hi - lo) * 65535).astype('<u2').tobytes(), idx.astype('<u2').tobytes(), np.round(uv * 65535).astype('<u2').tobytes(),
                     np.round(dl / REACH * 32767).clip(-32767, 32767).astype('<i2').tobytes(), i8(no), meta.astype('u1').tobytes(), bi.astype('u1').tobytes(), bw.astype('u1').tobytes(), *[i8(T) for T in tangents]])
    h = json.dumps({'v': at, 'i': int(idx.size), 'cloth': sum(len(x['p']) for x in sewn), 'lo': lo.tolist(), 'hi': hi.tolist(), 'reach': REACH, 'drop': drop, 'fur': sorted({x['part'] for x in pieces if x['fur']}), 'cuts': [np.round(c, 5).tolist() for c in cuts], 'map': img.shape[1], 'maps': [len(m) for m in maps]}).encode()
    h += b' ' * (-len(h) % 4)
    data = len(h).to_bytes(4, 'little') + h
    for b in (blob, *maps): data += b + b'\0' * (-len(b) % 4)
    open(ASSETS + f'costume-{name}.bin', 'wb').write(data)
    print(f'costume-{name}.bin', len(data) // 1024, 'KB', at, 'verts', idx.size // 3, 'tris')
