"""Bakes src/assets/forest.webp: fir fronds and frosted birch sprays modelled as real needles, twigs and snow.
  /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/forest.py -- [--fast]
RGBA, y down. RG = normal across the tile, B = shade: wood and needles in 0..0.5, snow in 0.5..1, each scaled by occlusion. A = coverage.
  x 0..512    y 0, 256, 512   frond from above (1.6 x 0.8 m, root at the left): heavy snow, medium, needles
              y 768, 896      heavy and medium frond from the side (1.6 x 0.4 m)
  x 512..1024 y 0, 512        two birch sprays (1.3 m square, root at the bottom centre)
Needs `cwebp` on the PATH."""
import math, os, subprocess, sys, tempfile
import bpy
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SAMPLES = 24 if "--fast" in sys.argv else 48
rng = np.random.default_rng(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = False
scene.cycles.pixel_filter_type = "BLACKMAN_HARRIS"
scene.cycles.filter_width = 1.1
scene.render.film_transparent = True
scene.view_settings.view_transform = "Raw"
scene.render.image_settings.file_format = "OPEN_EXR"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "32"
TMP = tempfile.mkdtemp()


# ---------------------------------------------------------------- materials: emission of data, never light
def data_material(name, snow):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputMaterial"); em = t.nodes.new("ShaderNodeEmission")
    t.links.new(em.outputs[0], out.inputs[0])
    geo = t.nodes.new("ShaderNodeNewGeometry")
    # Camera-space normal, folded towards the viewer.
    cam = t.nodes.new("ShaderNodeVectorTransform"); cam.vector_type = "NORMAL"; cam.convert_from = "WORLD"; cam.convert_to = "CAMERA"
    t.links.new(geo.outputs["Normal"], cam.inputs[0])
    sep = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(cam.outputs[0], sep.inputs[0])
    ao = t.nodes.new("ShaderNodeAmbientOcclusion"); ao.samples = 16; ao.inputs["Distance"].default_value = 0.09
    frost = t.nodes.new("ShaderNodeAttribute"); frost.attribute_name = "frost"
    def math_node(op, a, b):
        n = t.nodes.new("ShaderNodeMath"); n.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: t.links.new(v, n.inputs[i])
        return n.outputs[0]
    shade = math_node("ADD", 0.5, math_node("MULTIPLY", 0.5, ao.outputs["AO"])) if snow else math_node("MULTIPLY", frost.outputs["Fac"], math_node("ADD", 0.25, math_node("MULTIPLY", 0.75, ao.outputs["AO"])))
    comb = t.nodes.new("ShaderNodeCombineColor")
    t.links.new(math_node("ADD", 0.5, math_node("MULTIPLY", 0.5, sep.outputs[0])), comb.inputs[0])
    t.links.new(math_node("ADD", 0.5, math_node("MULTIPLY", 0.5, sep.outputs[1])), comb.inputs[1])
    t.links.new(shade, comb.inputs[2])
    t.links.new(comb.outputs[0], em.inputs[0])
    return m

SNOW, PLANT = data_material("snow", True), data_material("plant", False)


def mesh_object(name, verts, faces, mat, frost=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update()
    if frost is not None:
        me.attributes.new("frost", "FLOAT", "POINT").data.foreach_set("value", np.asarray(frost, dtype=np.float32))
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob)
    return ob


def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def blades(base, direction, length, width, frost0, frost1):
    """Thin three-sided spikes. Used for needles and for hoar crystals."""
    d = unit(direction); a = unit(np.cross(d, unit(rng.normal(size=d.shape)))); b = np.cross(d, a)
    n = len(base); w = np.broadcast_to(np.asarray(width), (n,))[:, None]; l = np.broadcast_to(np.asarray(length), (n,))[:, None]
    ring = [base + w * (a * math.cos(k * 2.094) + b * math.sin(k * 2.094)) for k in range(3)]
    mid = [r + d * l * 0.6 for r in ring]
    verts = np.stack(ring + mid + [base + d * l], 1).reshape(-1, 3)
    f = []
    for i in range(n):
        o = i * 7
        for k in range(3):
            j = (k + 1) % 3
            f += [(o + k, o + j, o + 3 + j, o + 3 + k), (o + 3 + k, o + 3 + j, o + 6)]
    fr = np.stack([frost0] * 3 + [(frost0 + frost1) / 2] * 3 + [frost1], 1).reshape(-1)
    return verts, f, fr


def tubes(lines, sides=6):
    """lines: [(points Nx3, radii N, frost)]"""
    V, F, A = [], [], []
    for p, r, fr in lines:
        o = sum(len(v) for v in V)
        t = unit(np.gradient(p, axis=0)); u = unit(np.cross(t, [0.31, 0.77, 0.55])); w = np.cross(t, u)
        for i in range(len(p)):
            ang = np.arange(sides) / sides * 2 * math.pi
            V.append(p[i] + r[i] * (np.cos(ang)[:, None] * u[i] + np.sin(ang)[:, None] * w[i]))
            A.append(np.full(sides, fr))
            if i:
                for k in range(sides):
                    a, b = o + (i - 1) * sides + k, o + (i - 1) * sides + (k + 1) % sides
                    F.append((a, b, b + sides, a + sides))
    return np.concatenate(V), F, np.concatenate(A)


def noise(p, freq, seed):
    from mathutils import Vector, noise as mn
    off = Vector((seed * 7.3, seed * 3.1, seed * 5.7))
    return np.array([mn.noise(Vector(q) * freq + off) for q in p])


def snow_mesh(points, radii, voxel, rough, seed, soft=3):
    """Union of many balls, remeshed and roughened, so clumps get irregular crumbly edges."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1)
    ball = bpy.context.object; bv = np.array([v.co for v in ball.data.vertices]); bf = np.array([p.vertices for p in ball.data.polygons])
    bpy.data.objects.remove(ball)
    V = (points[:, None] + radii[:, None, None] * bv[None] * np.array([1, 1, 0.8])).reshape(-1, 3)
    F = (bf[None] + (np.arange(len(points)) * len(bv))[:, None, None]).reshape(-1, 3)
    ob = mesh_object("snow", V, F, SNOW)
    m = ob.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel
    s = ob.modifiers.new("s", "SMOOTH"); s.factor = 0.5; s.iterations = soft
    for k, (size, strength) in enumerate(((0.05, rough), (0.013, rough * 0.55))):
        tex = bpy.data.textures.new(f"n{seed}{k}", "CLOUDS"); tex.noise_scale = size; tex.noise_depth = 2
        d = ob.modifiers.new(f"d{k}", "DISPLACE"); d.texture = tex; d.strength = strength; d.mid_level = 0.5
    for p in ob.data.polygons: p.use_smooth = True
    return ob


# ---------------------------------------------------------------- fir frond, stem along +x, up +z
L = 1.56
def frond(kind, seed):
    global rng
    rng = np.random.default_rng(seed)
    drop = lambda p: np.stack([p[..., 0], p[..., 1], p[..., 2] - 0.42 * np.abs(p[..., 1]) ** 1.25 - 0.05 * p[..., 0] ** 2], -1)
    lines = []
    ts = np.linspace(0, 1, 24)
    stem = np.stack([ts * L * 0.97, 0.02 * np.sin(ts * 5 + seed), 0 * ts], 1)
    lines.append((stem, 0.011 * (1 - ts * 0.8), 0.16))
    x = 0.05
    side = 1
    while x < L * 0.95:
        t = x / L
        reach = 0.4 * min(1, (t + 0.09) / 0.3) ** 0.7 * (1 - t) ** 0.62 * (0.72 + 0.4 * rng.random()) + 0.035
        ang = math.radians(rng.uniform(46, 62)) * side
        n = 9; s = np.linspace(0, 1, n)
        bend = ang * (1 - 0.35 * s)
        step = reach / (n - 1)
        px = x + np.concatenate([[0], np.cumsum(np.cos(bend[1:]) * step)]); py = np.concatenate([[0], np.cumsum(np.sin(bend[1:]) * step)])
        tw = np.stack([px, py, rng.normal(0, 0.012) + 0.02 * s], 1)
        lines.append((tw, 0.005 * (1 - s * 0.7), 0.16))
        for q in np.arange(0.22, 0.95, 0.055 / max(reach, 0.06)):
            i = min(int(q * (n - 1)), n - 2); o = tw[i] + (tw[i + 1] - tw[i]) * (q * (n - 1) - i)
            for sg in (1, -1):
                if rng.random() < 0.18: continue
                ln = reach * 0.42 * (1 - q * 0.75) * rng.uniform(0.6, 1.15) + 0.018
                a2 = bend[i] + sg * math.radians(rng.uniform(38, 55)); r = np.linspace(0, 1, 4)
                lines.append((np.stack([o[0] + np.cos(a2) * ln * r, o[1] + np.sin(a2) * ln * r, o[2] + 0.012 * r], 1), 0.003 * (1 - r * 0.6), 0.18))
        side = -side
        x += rng.uniform(0.024, 0.036) * (1.15 - 0.4 * t)
    lines = [(drop(p), r, f) for p, r, f in lines]
    v, f, a = tubes(lines, 4)
    mesh_object("wood", v, f, PLANT, a)

    base, dirs, tops = [], [], []
    for p, _, _ in lines[0:]:
        seg = np.linalg.norm(np.diff(p, axis=0), axis=1); total = seg.sum(); k = max(2, int(total / 0.0042))
        u = np.linspace(0, 1, k); cum = np.concatenate([[0], np.cumsum(seg)]) / total
        q = np.stack([np.interp(u, cum, p[:, c]) for c in range(3)], 1); d = unit(np.gradient(q, axis=0))
        lat = unit(np.cross(d, [0, 0, 1.0])); up = np.cross(lat, d)
        for ang in (0.15, math.pi - 0.15, 1.0, math.pi - 1.0, -0.6, math.pi + 0.6):
            j = ang + rng.normal(0, 0.25, k)
            keep = rng.random(k) < (0.95 if abs(math.sin(ang)) < 0.5 else 0.6)
            base.append(q[keep]); dirs.append((d * rng.uniform(0.55, 1.0, (k, 1)) + lat * np.cos(j)[:, None] + up * np.sin(j)[:, None])[keep])
        tops.append(np.concatenate([q, np.full((k, 1), total)], 1))
    base, dirs, tops = np.concatenate(base), np.concatenate(dirs), np.concatenate(tops)
    n = len(base)
    rime = np.clip(noise(base[:, :3], 9, seed) * 0.5 + (0.3 if kind == "bare" else 0.6), 0, 1)
    ln = rng.uniform(0.015, 0.024, n)
    # Tips carry rime, so needles go from dark green to frosted along their length.
    v, f, a = blades(base, dirs, ln, 0.00125, 0.10 + 0.10 * rng.random(n), 0.16 + 0.2 * rime)
    mesh_object("needles", v, f, PLANT, a)
    print(kind, "needles", n)

    if kind == "bare": keep_at, size = 0.38, 0.012
    elif kind == "medium": keep_at, size = -0.02, 0.021
    else: keep_at, size = -0.30, 0.027
    pick = tops[rng.permutation(len(tops))[:14000]]
    cover = noise(pick[:, :3], 7.5, seed + 3) + 0.45 * noise(pick[:, :3], 23, seed + 5)
    pick = pick[cover > keep_at]; c = cover[cover > keep_at] - keep_at
    r = size * (0.45 + np.clip(c * 1.6, 0, 1)) * rng.uniform(0.8, 1.12, len(pick)) * (1 - 0.35 * pick[:, 0] / L)
    pts = pick[:, :3] + np.stack([0 * r, 0 * r, 0.008 + r * 0.75], 1) + rng.normal(0, 0.005, (len(pick), 3))
    snow_mesh(pts, r, 0.004, 0.012, seed, 12)
    # Loose crumbs caught between needles.
    m = 2600 if kind != "bare" else 1100
    cr = tops[rng.integers(0, len(tops), m)][:, :3] + rng.normal(0, 0.011, (m, 3)) + [0, 0, 0.008]
    snow_mesh(cr, rng.uniform(0.003, 0.0075, m), 0.0022, 0.003, seed + 20)


# ---------------------------------------------------------------- birch spray, root at the origin, up +z, seen along +y
def spray(seed):
    global rng
    rng = np.random.default_rng(seed)
    lines = []
    def grow(o, d, ln, r, depth):
        n = 10; p = [o]; dd = d
        for _ in range(n - 1):
            dd = unit(dd + rng.normal(0, 0.10, 3) + np.array([0, 0, 0.05])); p.append(p[-1] + dd * ln / (n - 1))
        p = np.array(p); s = np.linspace(0, 1, n)
        lines.append((p, r * (1 - 0.6 * s) + 0.0007, 0.13))
        if depth == 0: return
        k = int({4: 6, 3: 7, 2: 6, 1: 5}[depth] * rng.uniform(0.8, 1.2)); turn = rng.random() * 6.28
        for i in range(k):
            q = 0.2 + 0.78 * (i + rng.random() * 0.7) / k; j = min(int(q * (n - 1)), n - 2)
            t = unit(p[j + 1] - p[j]); turn += 2.4
            a = unit(np.cross(t, [math.cos(turn), math.sin(turn), 0.3])); a[1] *= 0.6
            grow(p[j] + (p[j + 1] - p[j]) * (q * (n - 1) - j), unit(t * 0.85 + a * rng.uniform(0.55, 0.95)), ln * rng.uniform(0.38, 0.6) * (1.12 - 0.45 * q), r * 0.5, depth - 1)
    for tilt, ln in ((0, 1.0), (-0.5, 0.86), (0.55, 0.88), (-0.2, 0.7), (0.25, 0.66)):
        grow(np.array([0, 0, 0.0]), unit(np.array([tilt, 0, 1.0])), ln, 0.0062, 3)
    v, f, a = tubes(lines, 5); mesh_object("twigs", v, f, PLANT, a)
    pts, dirs, rad = [], [], []
    for p, r, _ in lines:
        seg = np.linalg.norm(np.diff(p, axis=0), axis=1); total = seg.sum(); k = max(3, int(total / 0.0035)); u = np.linspace(0, 1, k); cum = np.concatenate([[0], np.cumsum(seg)]) / total
        pts.append(np.stack([np.interp(u, cum, p[:, c]) for c in range(3)], 1)); rad.append(np.interp(u, cum, r)); dirs.append(np.gradient(pts[-1], axis=0))
    pts, rad, dirs = np.concatenate(pts), np.concatenate(rad), unit(np.concatenate(dirs))
    # Rime: a rough sleeve on the windward and upper side, thicker on fine wood.
    c = noise(pts, 11, seed); on = c > -0.2
    q = pts[on]; r = (0.0022 + 0.0036 * np.clip(c[on] + 0.3, 0, 1)) * rng.uniform(0.7, 1.3, on.sum()) + rad[on] * 0.45
    snow_mesh(q + np.stack([0.4 * r + rad[on] * 0.5, 0 * r - 0.3 * r, 0.5 * r + rad[on] * 0.4], 1), r, 0.0021, 0.004, seed)
    pick = np.repeat(pts[on], 2, 0); d = np.repeat(dirs[on], 2, 0) * 0.5 + rng.normal(0, 0.8, (len(pick), 3)) + [0.5, 0, 0.35]
    fr = np.full(len(pick), 0.47)
    v, f, a = blades(pick, d, rng.uniform(0.005, 0.014, len(pick)), 0.0008, fr, fr); mesh_object("hoar", v, f, PLANT, a)
    # Pads of snow in the forks.
    m = 90; at = pts[rng.integers(0, len(pts), m)]
    snow_mesh(np.repeat(at, 6, 0) + rng.normal(0, 0.008, (m * 6, 3)) + [0, 0, 0.008], rng.uniform(0.005, 0.014, m * 6), 0.003, 0.006, seed + 9)


# ---------------------------------------------------------------- render
def shoot(eye, look, width_m, w, h):
    from mathutils import Vector
    cd = bpy.data.cameras.new("c"); cd.type = "ORTHO"; cd.ortho_scale = max(width_m, width_m * h / w); cd.clip_end = 20
    c = bpy.data.objects.new("c", cd); scene.collection.objects.link(c); scene.camera = c
    c.location = eye
    c.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = w, h, 100
    path = os.path.join(TMP, "t.exr"); scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path); img.colorspace_settings.name = "Non-Color"
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1].copy()
    bpy.data.images.remove(img); bpy.data.objects.remove(c)
    rgb = a[..., :3] / np.maximum(a[..., 3:], 1e-4)  # un-premultiply
    # Bleed colour outwards so filtering at the cut edge never picks up black.
    have = a[..., 3] > 0.05; fill = rgb * have[..., None]; wt = have.astype(np.float32)
    for _ in range(48):
        s = sum(np.roll(fill, d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0))); n = sum(np.roll(wt, d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0)))
        new = (~(wt > 0)) & (n > 0); fill[new] = s[new] / n[new][:, None]; wt[new] = 1
    fill[wt == 0] = (0.5, 0.5, 0.6)
    return np.concatenate([np.where(have[..., None], rgb, fill), a[..., 3:]], -1)


def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)

atlas = np.zeros((1024, 1024, 4), np.float32)
for i, kind in enumerate(("heavy", "medium", "bare")):
    frond(kind, 11 + i)
    atlas[i * 256:i * 256 + 256, 0:512] = shoot((0.8, 0, 5), (0.8, 0, 0), 1.6, 512, 256)
    if i < 2: atlas[768 + i * 128:896 + i * 128, 0:512] = shoot((0.8, -5, -0.07), (0.8, 0, -0.07), 1.6, 512, 128)
    clear()
for i in range(2):
    spray(31 + i)
    atlas[i * 512:i * 512 + 512, 512:1024] = shoot((0, -5, 0.64), (0, 0, 0.64), 1.3, 512, 512)
    clear()

img = bpy.data.images.new("atlas", 1024, 1024, alpha=True, float_buffer=False, is_data=True); img.alpha_mode = "CHANNEL_PACKED"
img.pixels[:] = np.clip(atlas[::-1], 0, 1).reshape(-1)
png = os.path.join(TMP, "forest.png"); img.filepath_raw = png; img.file_format = "PNG"; img.save()
out = os.path.join(ROOT, "src/assets/forest.webp")
subprocess.run(["cwebp", "-quiet", "-exact", "-q", "88", "-alpha_q", "100", "-sharp_yuv", "-m", "6", png, "-o", out], check=True)
print("wrote", out, os.path.getsize(out), png)
