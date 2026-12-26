"""Jacket and trousers: cloth sewn a little too big, dropped on the body, then carried into a tuck by Blender's cloth solver.
The folds of both moments are baked to tangent space normals and occlusion on one low mesh, so the game can cross-fade them joint by joint.
"""
import bmesh, bpy, os, subprocess, tempfile, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from skier_mesh import *

STAND, MOVE, HOLD = 26, 44, 18  # frames: settle, sink into the tuck, settle again
KEYS = 12
MAP = 1024


def cut(pos, quad, planes, hole=0, slit=None):
    ob = mesh_object('c', pos, quad)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    for at, n, *above in planes:  # above: the height below which this cut does not reach
        high = lambda x: not above or min(v.co.y for v in getattr(x, 'verts', [x])) > above[0]
        bmesh.ops.bisect_plane(bm, geom=[x for x in bm.verts[:] + bm.edges[:] + bm.faces[:] if high(x)], dist=.0012, plane_co=at, plane_no=n, clear_outer=True)
    if hole:  # neck opening: drop what lies inside the ring, then pull the edge onto it
        inside = [v for v in bm.verts if v.co.y > 1.46 and np.hypot(v.co.x, v.co.z) < hole]
        bmesh.ops.delete(bm, geom=inside, context='VERTS')
        for v in bm.verts:
            if v.co.y > 1.46 and v.is_boundary:
                k = hole / np.hypot(v.co.x, v.co.z); v.co.x *= k; v.co.z *= k
    if slit:
        gone = slit(np.array([v.co[:] for v in bm.verts]))
        bmesh.ops.delete(bm, geom=[v for v, g in zip(bm.verts[:], gone) if g], context='VERTS')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0015)
    todo, scraps = set(bm.verts), []
    while todo:  # scraps that hang on nothing would fall to the ground
        piece = [todo.pop()]
        for v in piece: near = {e.other_vert(v) for e in v.link_edges} & todo; todo -= near; piece += near
        if len(piece) < .05 * len(bm.verts): scraps += piece
    bmesh.ops.delete(bm, geom=scraps, context='VERTS')
    bm.verts.index_update()
    p = np.array([v.co[:] for v in bm.verts]); f = [tuple(v.index for v in q.verts) for q in bm.faces]
    bm.free(); bpy.data.objects.remove(ob)
    return p, f


def walk(p, w):
    """The mesh at every key on the way from the bind pose into the tuck."""
    return [skin(p, blend(pose(t * t * (3 - 2 * t)), w, len(p))) for t in np.arange(KEYS + 1) / KEYS]


def animate(ob, path):
    for i, p in enumerate(path): ob.shape_key_add(name=str(i)).data.foreach_set('co', p.ravel())
    keys = ob.data.shape_keys
    keys.use_relative = False
    first, last = keys.key_blocks[0].frame, keys.key_blocks[-1].frame
    for fr, v in ((1, first), (STAND, first), (STAND + MOVE, last), (STAND + MOVE + HOLD, last)):
        keys.eval_time = v; keys.keyframe_insert('eval_time', frame=fr)
    act = keys.animation_data.action
    curves = act.fcurves if hasattr(act, 'fcurves') else [c for l in act.layers for s in l.strips for b in s.channelbags for c in b.fcurves]
    for c in curves:
        for k in c.keyframe_points: k.interpolation = 'LINEAR'


def group(ob, name, w):
    g = ob.vertex_groups.new(name=name)
    for i, v in enumerate(w):
        if v > 1e-3: g.add([i], float(v), 'REPLACE')
    return name


def collider(ob, path):
    animate(ob, path)
    ob.modifiers.new('hit', 'COLLISION')
    ob.collision.thickness_outer, ob.collision.thickness_inner, ob.collision.cloth_friction = .003, .02, 6
    return ob


def simulate(name, pos, faces, wf, under, w_under, bounds, pin, grow, stiff, below):
    """grow: share of extra cloth per vertex, 0 = cut to size, negative = elastic."""
    sc = bpy.context.scene
    sc.gravity = (0, -9.81, 0)
    sc.frame_start, sc.frame_end = 1, STAND + MOVE + HOLD
    p, q = nets(under, *bounds, .020)
    cols = [collider(mesh_object(name + '-body', p, q), walk(p, w_under(p)))]
    if below: cols.append(collider(polygons(name + '-below', below['path'][0], below['faces']), below['path']))
    ob = polygons(name, pos, faces)
    pg = group(ob, 'pin', pin)
    lo, hi = -.16, .16
    sg = group(ob, 'shrink', (-grow - lo) / (hi - lo))
    animate(ob, walk(pos, wf(pos)))
    m = ob.modifiers.new('cloth', 'CLOTH')
    s, c = m.settings, m.collision_settings
    s.quality, s.mass, s.time_scale = 6, .12, 1.
    s.vertex_group_mass, s.pin_stiffness = pg, 1.
    s.vertex_group_shrink, s.shrink_min, s.shrink_max = sg, lo, hi
    s.tension_stiffness = s.compression_stiffness = 28 * stiff
    s.shear_stiffness, s.bending_stiffness = 9 * stiff, .35 * stiff
    s.tension_damping = s.compression_damping = s.shear_damping = 12
    s.bending_damping, s.air_damping = .8, 2.5
    c.collision_quality, c.distance_min = 2, .004
    c.use_self_collision, c.self_distance_min, c.self_friction = True, .0035, 4
    m.point_cache.frame_start, m.point_cache.frame_end = 1, sc.frame_end
    shots, path, t0 = [], [], time.time()
    stops = {STAND + round(MOVE * i / KEYS) for i in range(KEYS)} | {sc.frame_end}
    print(name, len(pos), 'cloth', len(p), 'body', flush=True)
    for fr in range(1, sc.frame_end + 1):
        sc.frame_set(fr)
        if fr % 10 == 0: print(name, 'frame', fr, round(time.time() - t0), 's', flush=True)
        if fr in (STAND, sc.frame_end): shots.append(evaluated(ob)[0])
        if fr in stops: path.append(evaluated(ob)[0])
    for o in [ob] + cols: bpy.data.objects.remove(o)
    print(name, len(pos), 'verts, moved', [round(float(length(b - pos).mean()), 3) for b in shots], 'worst', round(float(length(shots[1] - shots[0]).max()), 2))
    return shots, path


def polygons(name, pos, faces):
    ob = mesh_object(name, pos, np.empty((0, 3), int))
    ob.data.clear_geometry(); ob.data.from_pydata(pos.tolist(), [], faces)
    return ob


def refine(shots, faces):
    """One level of smooth subdivision, the same for both moments."""
    out = []
    for p in shots:
        ob = polygons('s', p, faces)
        ob.modifiers.new('s', 'SUBSURF').levels = 1
        q, f = evaluated(ob)
        out.append(q); bpy.data.objects.remove(ob)
    return out, triangles(f)


def garment(name, blank, lo, hi, h, cuts, wf, under, w_under, box, pin, grow, stiff=1., hole=0, below=None, reach=.08, slit=None):
    p, q = nets(blank, lo, hi, h)
    p, f = cut(p, q, cuts, hole, slit)
    shots, path = simulate(name, p, f, wf, under, w_under, box, pin(p), grow(p), stiff, below)
    (a, b), t = refine(shots, f)
    w = wf(a)
    M = blend(pose(1.), w, len(a))
    back = np.linalg.inv(M)
    nb = np.einsum('nij,nj->ni', back[:, :3, :3], vertex_normals(b, t))
    return dict(path=path, faces=f, a=a, b=b, t=t, na=vertex_normals(a, t), nb=nb / np.maximum(length(nb), 1e-9)[:, None], delta=np.clip(skin(b, back) - a, -reach, reach), wf=wf)


def sample(tree, g, p, *fields):
    """Read vertex fields of the fine cloth at the nearest point of its surface."""
    idx, bar = np.empty(len(p), int), np.empty((len(p), 3))
    for i, v in enumerate(p):
        at, _, idx[i], _ = tree.find_nearest(Vector(v))
        a, b, c = (g['a'][k] for k in g['t'][idx[i]])
        u, v2, q = b - a, c - a, np.array(at) - a
        uu, uv, vv, qu, qv = u @ u, u @ v2, v2 @ v2, q @ u, q @ v2
        d = max(uu * vv - uv * uv, 1e-18)
        y, z = (vv * qu - uv * qv) / d, (uu * qv - uv * qu) / d
        b = np.clip([1 - y - z, y, z], 0, 1); bar[i] = b / b.sum()  # never beyond the corners of a sliver
    k = g['t'][idx]
    return [np.einsum('ni,ni...->n...', bar, f[k]) for f in fields]


def tidy(bm, lab):
    """Scraps of a panel left behind on its neighbour join the neighbour."""
    seen = np.zeros(len(lab), bool)
    for f in bm.faces:
        if seen[f.index]: continue
        piece, edge, todo = [], [], [f]
        seen[f.index] = True
        while todo:
            g = todo.pop(); piece.append(g.index)
            for h in {h for e in g.edges for h in e.link_faces if h is not g}:
                if lab[h.index] != lab[f.index]: edge.append(lab[h.index])
                elif not seen[h.index]: seen[h.index] = True; todo.append(h)
        if len(piece) < 60 and edge: lab[piece] = np.bincount(edge).argmax()


def shelve(uv, tri, lab, gap=.008):
    """Panels at one common scale, stood upright and set side by side on shelves that fill the unit square."""
    cross = lambda a, b: np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0])
    pieces = []
    for l in np.unique(lab):
        i = lab == l
        u = uv[i]
        k = np.sqrt(length(np.cross(tri[i, 1] - tri[i, 0], tri[i, 2] - tri[i, 0])).sum() / cross(u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]).sum())
        best = None
        for a in np.linspace(0, np.pi, 60):
            v = u @ np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]) * k
            v = v - v.min((0, 1)); s = v.max((0, 1))
            if s[1] >= s[0] and (best is None or s.prod() < best[1].prod()): best = v, s
        pieces.append((i, *best))
    pieces.sort(key=lambda q: -q[2][1])
    def lay(scale):
        spot, x, y, row = [], gap, gap, 0
        for _, _, s in pieces:
            w, h = s * scale + gap
            if x + w > 1: x, y, row = gap, y + row, 0
            spot.append((x, y)); x += w; row = max(row, h)
        return spot, y + row <= 1
    scale = max(k for k in np.linspace(.2, 1.5, 261) if lay(k)[1])
    out = np.empty_like(uv)
    for (i, v, _), at in zip(pieces, lay(scale)[0]): out[i] = v * scale + at
    print('atlas', round(1 / scale / MAP * 1000, 2), 'mm a texel')
    return out


def unwrap(meshes, regions):
    """Cut along the real seams and flatten each panel. Returns one uv per triangle corner for every mesh."""
    p = np.concatenate([m[0] for m in meshes]); base = np.cumsum([0] + [len(m[0]) for m in meshes])
    t = np.concatenate([m[1] + base[i] for i, m in enumerate(meshes)])
    ob = mesh_object('uv', p, t)
    lab = np.concatenate([r + 100 * i for i, r in enumerate(regions)])
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.faces.ensure_lookup_table()
    tidy(bm, lab)
    for e in bm.edges: e.seam = len(e.link_faces) == 2 and bool(lab[e.link_faces[0].index] != lab[e.link_faces[1].index])
    bm.to_mesh(ob.data); bm.free()
    ob.data.uv_layers.new(name='uv')
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', margin=.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(t) * 6); ob.data.uv_layers['uv'].data.foreach_get('uv', uv)
    bpy.data.objects.remove(ob)
    uv = shelve(uv.reshape(-1, 3, 2), p[t], lab)
    a, b = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    print('atlas filled', round(float(np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum() / 2), 2))
    n = np.cumsum([0] + [len(m[1]) for m in meshes])
    return [uv[n[i]:n[i + 1]] for i in range(len(meshes))]


def weld(p, t, uv):
    """Split vertices where the uv jumps, and give each one a tangent frame."""
    key = np.concatenate([t.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 65535).astype(int)], 1)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    src, tri, u = uniq[:, 0], inv.reshape(-1, 3), uniq[:, 1:] / 65535
    n = vertex_normals(p, t)[src]
    q = p[src]
    e1, e2, d1, d2 = q[tri[:, 1]] - q[tri[:, 0]], q[tri[:, 2]] - q[tri[:, 0]], u[tri[:, 1]] - u[tri[:, 0]], u[tri[:, 2]] - u[tri[:, 0]]
    det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
    s = np.where(det < 0, -1., 1.)
    ft, fb = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) * s[:, None], (e2 * d1[:, :1] - e1 * d2[:, :1]) * s[:, None]
    T, B_ = np.zeros_like(q), np.zeros_like(q)
    for k in range(3): np.add.at(T, tri[:, k], ft); np.add.at(B_, tri[:, k], fb)
    T = T - n * (T * n).sum(1)[:, None]
    T /= np.maximum(length(T), 1e-12)[:, None]
    hand = np.where((np.cross(n, T) * B_).sum(1) < 0, -1., 1.)
    return src, tri, u, n, np.concatenate([T, hand[:, None]], 1)


def bake(garments, lows):
    """Texture planes: normal A xy, normal B xy, occlusion A, occlusion B, each MAP square."""
    img = np.zeros((6, MAP, MAP)); hit = np.zeros((MAP, MAP), bool)
    for g, (p, tri, u, n, T) in zip(garments, lows):
        rows, cols, pos, frames = [], [], [], []
        xy = u * MAP - .5
        for f in tri:
            a, b, c = xy[f]
            x0, y0 = np.floor(xy[f].min(0)).astype(int); x1, y1 = np.ceil(xy[f].max(0)).astype(int)
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
            det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(det) < 1e-9: continue
            v = ((gx - a[0]) * (c[1] - a[1]) - (gy - a[1]) * (c[0] - a[0])) / det
            w = ((b[0] - a[0]) * (gy - a[1]) - (b[1] - a[1]) * (gx - a[0])) / det
            ok = (v >= -.02) & (w >= -.02) & (v + w <= 1.02)
            bar = np.stack([1 - v[ok] - w[ok], v[ok], w[ok]], 1)
            rows.append(gy[ok]); cols.append(gx[ok]); pos.append(bar @ p[f]); frames.append(np.concatenate([bar @ n[f], bar @ T[f]], 1))
        rows, cols, pos, frames = map(np.concatenate, (rows, cols, pos, frames))
        rows, cols = rows.clip(0, MAP - 1), cols.clip(0, MAP - 1)
        na, nb, oa, ob = sample(g['tree'], g, pos, g['na'], g['nb'], g['oa'], g['ob'])
        N_, T_ = frames[:, :3], frames[:, 3:6]
        N_ = N_ / length(N_)[:, None]
        T_ = T_ - N_ * (T_ * N_).sum(1)[:, None]; T_ /= length(T_)[:, None]
        B_ = np.cross(N_, T_) * np.sign(frames[:, 6:7])
        for k, m in enumerate((na, nb)):
            local = np.stack([(m * T_).sum(1), (m * B_).sum(1), np.maximum((m * N_).sum(1), .05)], 1)
            local /= length(local)[:, None]
            img[k * 2, rows, cols], img[k * 2 + 1, rows, cols] = local[:, 0] * .5 + .5, local[:, 1] * .5 + .5
        img[4, rows, cols], img[5, rows, cols] = oa, ob
        hit[rows, cols] = True
    for _ in range(10):  # bleed over the seams so mip levels stay clean
        s, c = np.zeros_like(img), np.zeros((MAP, MAP))
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            r = np.roll(hit, (dy, dx), (0, 1)); s += np.roll(img * hit, (dy, dx), (1, 2)); c += r
        new = ~hit & (c > 0)
        img[:, new] = (s / np.maximum(c, 1))[:, new]; hit |= new
    img[:4, ~hit], img[4:, ~hit] = .5, 1
    return img


def webp(planes, quality):
    """Greyscale planes stacked into one tall picture: no chroma loss, one decode."""
    g = np.round(np.concatenate(planes).clip(0, 1) * 255).astype('u1')
    with tempfile.TemporaryDirectory() as d:
        pgm, out = os.path.join(d, 'a.pgm'), os.path.join(d, 'a.webp')
        with open(pgm, 'wb') as f: f.write(b'P5\n%d %d\n255\n' % (g.shape[1], g.shape[0])); f.write(g.tobytes())
        subprocess.run(['cwebp', '-quiet', '-q', str(quality), '-m', '6', pgm, '-o', out], check=True)
        return open(out, 'rb').read()


def rim(p, n, tri, depth=.030, thick=.004):
    """Folds every open edge back inside, so no hem shows a hollow. Returns the added vertices' source index, position, normal and faces."""
    e = np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1)
    d = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    third = np.concatenate([tri[:, 2], tri[:, 0], tri[:, 1]])
    where = np.round(p * 1e5).astype(int)  # uv seams are not edges of the cloth
    _, wid = np.unique(where, axis=0, return_inverse=True); wid = wid.ravel()
    we = np.sort(wid[d], 1)
    _, inv, cnt = np.unique(we, axis=0, return_inverse=True, return_counts=True)
    edge = cnt[inv.ravel()] == 1
    d, third = d[edge], third[edge]
    inward, seen = np.zeros((wid.max() + 1, 3)), np.zeros(wid.max() + 1)
    for k in range(2): np.add.at(inward, wid[d[:, k]], p[third] - p[d].mean(1))
    ids = np.unique(d); pos_of = {v: i for i, v in enumerate(ids)}
    dirn = inward[wid[ids]]
    dirn = dirn - n[ids] * (dirn * n[ids]).sum(1)[:, None]; dirn /= np.maximum(length(dirn), 1e-9)[:, None]
    r1, r2 = p[ids] - n[ids] * thick, p[ids] - n[ids] * thick * 2.2 + dirn * depth
    m, base = len(ids), len(p)
    out_p = np.concatenate([p[ids], r1, r1, r2]); out_n = np.concatenate([-dirn, -dirn, -n[ids], -n[ids]])
    faces = []
    for a, b in d:
        i, j = pos_of[a], pos_of[b]
        for lo, hi in ((0, m), (2 * m, 3 * m)): faces += [(base + j + lo, base + i + lo, base + i + hi), (base + j + lo, base + i + hi, base + j + hi)]
    return np.tile(ids, 4), out_p, out_n, np.array(faces)
