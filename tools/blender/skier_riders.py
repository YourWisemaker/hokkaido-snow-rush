"""Bakes src/assets/riders.bin: people sitting on the chairlift, static, posed from the finished skier in src/assets/skier.bin.
Run: Blender -b --python tools/blender/skier_riders.py

The seat contact point is the origin, they face -z, in metres. Three people, each with a near, a middle and a far mesh.
The chair they fit (src/render/props/objects.ts): back rest face at z .205, safety bar at y .23 z -.32, foot rest at y -.53 z -.56.
"""
import json, os, sys
import bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skier_costume import *

BUDGET = (5750, 1000, 200)
# Share of the triangles each part gets, near / middle / far. Nothing means the part is left out.
SHARE = {JACKET: (.27, .27, .28), PANTS: (.19, .20, .22), BOOT: (.095, .13, .10), GLOVE: (.13, .09, .06), SKIN: (.055, .035, .04), HAIR: (.03, 0, 0), HAT: (.06, .06, .10),
         POM: (.02, .02, 0), STRAP: (.035, .02, 0), LENS: (.02, .03, .04), BUFF: (.02, .02, 0), SKI: (.03, .06, .16), BIND: (.02, 0, 0), SHAFT: (.02, .035, 0), GRIP: (.015, 0, 0)}


def turn(y, x=0., z=0.):
    c, s = np.cos(y), np.sin(y); cz, sz = np.cos(z), np.sin(z)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]) @ rot_x(x) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])


def fist(up, forearm):
    """Turns a hand so that what it holds lies along `up`."""
    return basis(up, np.cross(forearm, up)) @ basis(UP, np.cross(F, UP)).T


def seated(slouch, head, hands, feet, spread):
    """hands: per side the place of the fist and what it holds, 'bar' or the direction from the grip of a pole down to its tip."""
    Rp, Rc = rot_x(.16 + slouch), rot_x(.04 - slouch)
    hipmid = V(0, .092, .060)
    pel = hipmid - Rp @ (H * V(0, 1, 1) - P)
    che = pel + half(Rp, Rc) @ (C - P)
    legs, arms = {}, {}
    for s, n in ((1, 'R'), (-1, 'L')):
        side = lambda v: v * V(s, 1, 1)
        hip = pel + Rp @ (side(H) - P); lift, toe, out = feet[n]
        foot = V(s * (.125 + spread), -.355 + lift, -.515)
        legs[n] = hip, reach(hip, foot, np.linalg.norm(H - K), np.linalg.norm(K - A), V(s * (.12 + spread), 1, -.8)), foot, turn(-s * out, toe)
        sho, (hand, holds) = che + Rc @ (side(S) - C), hands[n]
        elb = reach(sho, hand, np.linalg.norm(EL - S), np.linalg.norm(HA - EL), V(.55 * s, -.75, .35))
        arms[n] = sho, elb, hand, fist(V(-s, 0, 0) if holds == 'bar' else -unit(V(*holds)), unit(hand - elb))
    return skeleton(Rp, Rc, turn(*head), pel, che, legs, arms)


BAR = lambda x: (V(x, .232, -.322), 'bar')
PEOPLE = [  # pose, size, girth in metres, which hand holds both poles
    (seated(.05, (.38, -.05), {'R': (V(.05, .285, -.205), (-.05, -.84, -.55)), 'L': BAR(-.24)}, {'R': (0, .10, .05), 'L': (.012, .17, .10)}, .0), 1.0, 0., 'R'),
    (seated(-.02, (-.55, .03, .06), {'R': (V(.055, .30, -.200), (-.03, -.86, -.50)), 'L': (V(-.055, .285, -.205), (.03, -.84, -.54))}, {'R': (.02, .16, -.02), 'L': (0, .08, .03)}, -.012), .93, -.004, None),
    (seated(.12, (-.16, -.16, -.05), {'R': BAR(.29), 'L': (V(-.06, .275, -.205), (.05, -.83, -.56))}, {'R': (.0, .07, .16), 'L': (.03, .22, .14)}, .035), 1.05, .008, 'L'),
]


def person(mesh, M, size, girth, both):
    head, p, t, n, part, cloth, bi, bw, tuck = mesh
    M = dict(M)
    if both:  # the second pole lies next to the first in the same fist
        other = 'L' if both == 'R' else 'R'
        slide = np.eye(4); slide[:3, 3] = HA * V(1 if both == 'R' else -1, 1, 1) - HA * V(1 if other == 'R' else -1, 1, 1) + V(.004, -.045, .021)
        for b in ('pole', 'strap'): M[b + other] = M[b + both] @ slide
    bend = bends(head, M, p, part)
    mats = np.stack([M[b] for b in head['bones']])
    B = np.einsum('nk,nkij->nij', bw, mats[bi]); B /= B[:, 3:, 3:]
    rest = p + tuck * bend[:, None] + n * (girth * cloth)[:, None]
    leg = part == PANTS
    rest[leg, 1] = np.maximum(rest[leg, 1], .225 + .06 * np.maximum(rest[leg, 2] + .05, 0))  # a straight cuff: its folds would turn to rags at this size
    q = skin(rest, B)
    # Cloth lies flat on the seat and against the back rest.
    soft = cloth & (p[:, 1] > .60)
    q[soft & (q[:, 2] > -.36), 1] = np.maximum(q[soft & (q[:, 2] > -.36), 1], 0)
    calf = cloth & ~soft & (q[:, 1] < 0) & (q[:, 1] > -.10)
    q[calf, 2] = np.minimum(q[calf, 2], -.345 / size)  # pressed against the front edge of the seat
    q[soft, 2] = np.minimum(q[soft, 2], .200 + .17 * np.maximum(q[soft, 1] - .18, 0))
    return q, np.einsum('nij,nj->ni', B[:, :3, :3], n)


def wrapped(q, bind, pair):
    """Convex hull, one for each hand or foot."""
    P_, T_, base = [], [], 0
    for side in ((bind[:, 0] > 0, bind[:, 0] < 0) if pair else (np.ones(len(q), bool),)):
        bm = bmesh.new()
        for v in q[side]: bm.verts.new(v)
        hull = bmesh.ops.convex_hull(bm, input=bm.verts)
        bmesh.ops.delete(bm, geom=list({*hull['geom_interior'], *hull['geom_unused']}), context='VERTS')
        bm.verts.index_update(); bmesh.ops.triangulate(bm, faces=bm.faces)
        P_.append(np.array([v.co for v in bm.verts])); T_.append(np.array([[v.index for v in f.verts] for f in bm.faces]) + base); base += len(bm.verts); bm.free()
    return np.concatenate(P_), np.concatenate(T_)


def levels(mesh, q, qn, size):
    head, p, t, n, part, cloth, *_ = mesh
    soup = [(q, t)]
    out = []
    for lod in range(3):
        P_, N_, B_, M_, T_, base = [], [], [], [], [], 0
        for k, share in SHARE.items():
            if not share[lod]: continue
            tri = t[part[t[:, 0]] == k]
            used, tri = np.unique(tri, return_inverse=True); tri = tri.reshape(-1, 3)
            _, first, same = np.unique(np.round(q[used] * 2e4).astype(int), axis=0, return_index=True, return_inverse=True)
            fine, ids = same.ravel()[tri], used[first]
            fine = fine[(fine[:, 0] != fine[:, 1]) & (fine[:, 1] != fine[:, 2]) & (fine[:, 2] != fine[:, 0])]
            rough = k == POM or (lod and k == GLOVE) or (lod == 2 and k == BOOT)  # spikes and fingers do not simplify: wrap them up first
            a, c = decimate(*(wrapped(q[ids], p[ids], k != POM) if rough else (q[ids], fine)), 1.)
            a, c = decimate(a, c, min(1, share[lod] * BUDGET[lod] / len(c)))
            smooth = vertex_normals(q[ids], fine) if k in (JACKET, PANTS) else qn[ids]
            g = {'a': q[ids], 't': fine}
            tree = BVHTree.FromPolygons(q[ids].tolist(), fine.tolist())
            bind, nor = sample(tree, g, a, p[ids], smooth)
            if lod == 2: nor = vertex_normals(a, c)
            P_.append(a); N_.append(nor / np.maximum(length(nor), 1e-9)[:, None]); B_.append(bind); T_.append(c + base); base += len(a)
            M_.append(np.full(len(a), k))
        a, nor, bind, c, kind = map(np.concatenate, (P_, N_, B_, T_, M_))
        ao = occlusion(a, nor, soup if lod < 2 else [(a, c)])
        out.append((a * size, nor, bind, c, kind, ao))
        print('level', lod, len(a), 'verts', len(c), 'tris')
    return out


def pack_riders():
    mesh = read_skier(False)
    box, blobs, heads = np.array([V(-.6, -1.0, -1.6), V(.6, 1.3, .8)]), [], []
    for M, size, girth, both in PEOPLE:
        q, qn = person(mesh, M, size, girth, both)
        # The seated bend is not one of the two baked moments: put the layers back in order here.
        part, t = mesh[4], mesh[2]
        low = lambda k: np.unique(t[part[t[:, 0]] == k])
        jt, pt = (t[(part[t[:, 0]] == k) & mesh[5][t[:, 0]]] for k in (JACKET, PANTS))
        near = np.zeros(len(q), bool); near[low(PANTS)] = True; near &= mesh[1][:, 1] > .85
        q[near] = keep_under(q, jt, q, pt, .010)[near]
        for a, n, bind, c, kind, ao in levels(mesh, q, qn, size):
            i8 = lambda x: np.round(x.clip(-1, 1) * 127).astype('i1').tobytes()
            u16 = lambda x, lo, hi: np.round((x - lo) / (hi - lo) * 65535).clip(0, 65535).astype('<u2').tobytes()
            blob = b''.join([u16(a, *box), u16(bind, V(-.6, -.1, -1.2), V(.6, 2.0, 1.2)), c.astype('<u2').tobytes(), i8(n), kind.astype('u1').tobytes(), np.round(ao * 255).astype('u1').tobytes()])
            blobs.append(blob + b'\0' * (-len(blob) % 4)); heads.append([len(a), int(c.size)])
    head = json.dumps({'box': box.tolist(), 'levels': heads}).encode(); head += b' ' * (-len(head) % 4)
    data = len(head).to_bytes(4, 'little') + head + b''.join(blobs)
    open(ASSETS + 'riders.bin', 'wb').write(data)
    print('riders.bin', len(data) // 1024, 'KB')


if __name__ == '__main__': pack_riders()
