"""Meshing, posing and ray-cast occlusion for skier.py."""
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree
from skier_shapes import *


def mesh_object(name, pos, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(pos.tolist(), [], faces.tolist())
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def evaluated(ob):
    out = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    p = np.empty(len(out.vertices) * 3)
    out.vertices.foreach_get('co', p)
    return p.reshape(-1, 3), [tuple(q.vertices) for q in out.polygons]


def triangles(faces):
    return np.array([(f[0], f[i], f[i + 1]) for f in faces for i in range(1, len(f) - 1)])


def decimate(pos, tri, ratio):
    ob = mesh_object('d', pos, tri)
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio, mod.use_collapse_triangulate = ratio, True
    p, f = evaluated(ob)
    bpy.data.objects.remove(ob)
    return p, triangles(f)


def grad(f, p, e):
    out = np.empty_like(p)
    for a in range(3):
        d = np.zeros(3); d[a] = e
        out[:, a] = f(p + d) - f(p - d)
    return out / (2 * e)


def nets(f, lo, hi, h, eps=.0015):
    """Surface nets: quads lying exactly on the zero surface of f."""
    lo, hi = V(*lo), V(*hi)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1)
    v = np.stack([f(s) for s in g])  # slice by slice keeps memory low
    ins = v < 0
    ids = np.full(n - 1, -1)
    acc, cnt = np.zeros((*(n - 1), 3)), np.zeros(n - 1)
    corner = lambda a, o: a[tuple(slice(o[i], n[i] - 1 + o[i]) for i in range(3))]
    for ax in range(3):
        for i in range(2):
            for j in range(2):
                o0 = [0, 0, 0]
                o0[(ax + 1) % 3], o0[(ax + 2) % 3] = i, j
                o1 = list(o0); o1[ax] = 1
                a, b = corner(v, o0), corner(v, o1)
                cross = (a < 0) != (b < 0)
                t = np.where(cross, a / np.where(cross, a - b, 1), 0)
                q = np.zeros((*a.shape, 3)); q[...] = o0; q[..., ax] = t
                acc += q * cross[..., None]; cnt += cross
    cell = cnt > 0
    ids[cell] = np.arange(cell.sum())
    pos = lo + h * (np.argwhere(cell) + acc[cell] / cnt[cell][:, None])
    quads = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3
        sl = lambda d: tuple(slice(d if i == ax else 1, (n[i] - 1 + d) if i == ax else n[i] - 1) for i in range(3))
        a, b = ins[sl(0)], ins[sl(1)]
        flip = a[a != b]
        base = np.argwhere(a != b) + np.array([0 if i == ax else 1 for i in range(3)])
        def cid(du, dw):
            q = base.copy(); q[:, u] -= du; q[:, w] -= dw
            return ids[q[:, 0], q[:, 1], q[:, 2]]
        quad = np.stack([cid(1, 1), cid(0, 1), cid(0, 0), cid(1, 0)], 1)
        quad[~flip] = quad[~flip][:, ::-1]
        quads.append(quad)
    for _ in range(4):  # slide onto the true surface, never further than a cell
        gr = grad(f, pos, eps)
        step = f(pos)[:, None] * gr / np.maximum((gr * gr).sum(1), .2)[:, None]
        pos = pos - np.clip(step, -h * .4, h * .4)
    return pos, np.concatenate(quads)


def split(pos, quad):
    d1, d2 = length(pos[quad[:, 0]] - pos[quad[:, 2]]), length(pos[quad[:, 1]] - pos[quad[:, 3]])
    s = (d1 <= d2)[:, None]
    return np.concatenate([np.where(s, quad[:, [0, 1, 2]], quad[:, [0, 1, 3]]), np.where(s, quad[:, [0, 2, 3]], quad[:, [1, 2, 3]])])


def surface(f, lo, hi, h, keep):
    """Finished triangles with normals straight from the field."""
    p, q = nets(f, lo, hi, h)
    p, t = decimate(p, split(p, q), keep)
    n = grad(f, p, .0015)
    return p, n / np.maximum(length(n), 1e-9)[:, None], t


# ---------- a tuck, posed the way src/render/skier/rig.ts poses the game's figure ----------
def basis(up, right):
    y = unit(up)
    x = unit(right - (right @ y) * y)
    return np.stack([x, y, np.cross(x, y)], 1)


def half(a, b):
    q = Matrix(a.tolist()).to_quaternion().slerp(Matrix(b.tolist()).to_quaternion(), .5)
    return np.array(q.to_matrix())


rot_x = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])


def reach(a, end, l1, l2, pole):
    d = end - a
    l = np.linalg.norm(d)
    u = d / l
    along = (l1 * l1 - l2 * l2 + l * l) / (2 * l)
    return a + u * along + unit(pole - (pole @ u) * u) * np.sqrt(max(0, l1 * l1 - along * along))


def skeleton(Rp, Rc, Rh, pel, che, legs, arms):
    """Bone transforms from the turns of pelvis, chest and head, and per side: hip, knee, foot, ski turn / shoulder, elbow, hand, fist turn."""
    M = {}
    def put(name, R, at, to):
        m = np.eye(4); m[:3, :3] = R; m[:3, 3] = to - R @ at
        M[name] = m
    put('pelvis', Rp, P, pel); put('chest', Rc, C, che); put('spine', half(Rp, Rc), (P + C) / 2, (pel + che) / 2)
    nk = che + Rc @ (N - C)
    put('neck', half(Rc, Rh), N, nk); put('head', Rh, HD, nk + half(Rc, Rh) @ (HD - N))
    for b in ('hat', 'pom', 'tail'): M[b] = M['head']
    M['hem'], M['zip'] = M['pelvis'], M['chest']
    for s, n in ((1, 'R'), (-1, 'L')):
        side = lambda v: v * V(s, 1, 1)
        hip, knee, foot, Rf = legs[n]
        sho, elb, hand, Rg = arms[n]
        for (a, k, b), (a0, k0, b0), sign, fall, R0, (root, up, mid, low) in (
                ((hip, knee, foot), (side(H), side(K), side(A)), -1, V(1, 0, 0), Rp, ('hip', 'thigh', 'knee', 'shin')),
                ((sho, elb, hand), (side(S), side(EL), side(HA)), 1, V(1, .8 * s, -.3 * s), Rc, ('arm', 'upper', 'elbow', 'fore'))):
            hinge = lambda a, k, b, f: np.cross(unit(k - a), unit(b - k)) * sign + f * .22
            h0, h1 = hinge(a0, k0, b0, fall), hinge(a, k, b, R0 @ fall)
            R1, R2 = basis(a - k, h1) @ basis(a0 - k0, h0).T, basis(k - b, h1) @ basis(k0 - b0, h0).T
            put(up + n, R1, a0, a); put(low + n, R2, k0, k); put(mid + n, half(R1, R2), k0, k); put(root + n, half(R1, R0), a0, a)
        for b in ('boot', 'ski'): put(b + n, Rf, side(A), foot)
        for b in ('hand', 'pole', 'strap'): put(b + n, Rg, side(HA), hand)
    M['pass'] = M['hipR']
    return M


def pose(t):
    """Bone transforms, bind to posed, for t = 0 (bind) to 1 (a deep tuck)."""
    L = lambda a, b: a + (b - a) * t
    side = lambda v, s: v * V(s, 1, 1)
    Rp, Rc, Rh = rot_x(-L(0, .62)), rot_x(-L(0, 1.12)), rot_x(-L(0, .30))
    pel = V(0, L(P[1], .745), L(P[2], .185))
    che = pel + half(Rp, Rc) @ (C - P)
    legs, arms = {}, {}
    for s, n in ((1, 'R'), (-1, 'L')):
        hip, foot = pel + Rp @ (side(H, s) - P), side(A, s)
        legs[n] = hip, L(side(K, s), reach(hip, foot, np.linalg.norm(H - K), np.linalg.norm(K - A), V(.06 * s, .25, -1))), foot, np.eye(3)
        sho = che + Rc @ (side(S, s) - C)
        hand = L(side(HA, s) + che - C, che + V(.17 * s, -.09, -.47))
        arms[n] = sho, L(sho + side(EL - S, s), reach(sho, hand, np.linalg.norm(EL - S), np.linalg.norm(HA - EL), V(.45 * s, -.65, .5))), hand, np.eye(3)
    return skeleton(Rp, Rc, Rh, pel, che, legs, arms)


def blend(M, w, n):
    out = np.zeros((n, 4, 4))
    tot = np.zeros(n)
    for b, k in w.items():
        k = np.broadcast_to(np.asarray(k, float), n)
        out += k[:, None, None] * M[b]; tot += k
    return out / tot[:, None, None]


def skin(p, M):
    return np.einsum('nij,nj->ni', M[:, :3, :3], p) + M[:, :3, 3]


# ---------- occlusion ----------
def sphere_dirs(k):
    i = np.arange(k) + .5
    z, a = 1 - 2 * i / k, np.pi * (1 + 5 ** .5) * i
    r = np.sqrt(1 - z * z)
    return np.stack([r * np.cos(a), r * np.sin(a), z], 1)


def occlusion(p, n, soup, reach=.30, rays=36):
    """Cosine-weighted share of open sky over each point, given every surface around it."""
    P_, T_ = [], []
    base = 0
    for q, t in soup: P_.append(q); T_.append(t + base); base += len(q)
    tree = BVHTree.FromPolygons(np.concatenate(P_).tolist(), np.concatenate(T_).tolist())
    dirs = sphere_dirs(rays) * .98
    out = np.empty(len(p))
    for i in range(len(p)):
        d = dirs + n[i]
        d /= np.maximum(length(d), 1e-6)[:, None]
        o = Vector(p[i] + n[i] * .0025)
        s = 0.
        for v in d:
            hit = tree.ray_cast(o, Vector(v), reach)[3]
            s += 1 if hit is None else (hit / reach) ** .7
        out[i] = s / rays
    return out
