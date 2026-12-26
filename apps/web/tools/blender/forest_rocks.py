"""Bakes the two basalt boulders: src/assets/forest-rocks.webp and src/assets/forest-rocks.bin.
  /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/blender/forest_rocks.py
Texture: one 512 square per boulder, side by side, y down. RGB = normal in boulder space (three.js axes), A = shade: stone 0..0.5, snow 0.5..1.
Mesh, little endian, per boulder: u32 vertices, u32 indices, f32 position xyz + uv per vertex, u16 indices (padded to 4 bytes).
Needs `cwebp` on the PATH."""
import math, os, struct, subprocess, tempfile
import bpy, bmesh
import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SIZE, TRIS = 512, 1000
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 32
scene.view_settings.view_transform = "Raw"


def link(name, me):
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); return ob

def only(*obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]

def apply_all(ob):
    only(ob); bpy.ops.object.convert(target="MESH")

def join(obs):
    only(*obs); bpy.ops.object.join(); return bpy.context.view_layer.objects.active

def clouds(ob, size, strength, seed, kind="CLOUDS", squash=1.0):
    tex = bpy.data.textures.new("t", kind); tex.noise_scale = size
    if kind == "CLOUDS": tex.noise_depth = 4
    e = bpy.data.objects.new("e", None); scene.collection.objects.link(e); e.location = (seed * 3.7, seed * 1.9, seed * 2.3); e.scale = (1, 1, squash)
    d = ob.modifiers.new("d", "DISPLACE"); d.texture = tex; d.texture_coords = "OBJECT"; d.texture_coords_object = e; d.strength = strength; d.mid_level = 0.5


def stone(rng, seed):
    """Flat beds stacked and split by upright joints."""
    blocks, z, drift = [], -0.75, np.zeros(2)
    while z < 0.86:
        h = rng.uniform(0.13, 0.3); mid = z + h / 2
        rad = 0.9 * math.sqrt(max(0.05, 1 - max(0, mid / 1.12) ** 2.4)) * rng.uniform(0.86, 1.02)
        n = rng.integers(6, 9); drift = drift * 0.6 + rng.normal(0, 0.05, 2)
        a = (np.arange(n) + rng.uniform(-0.3, 0.3, n)) / n * 2 * math.pi; q = rad * rng.uniform(0.82, 1.06, n)
        bm = bmesh.new(); tilt = rng.normal(0, 0.05, 2)
        ring = lambda zz, k: [bm.verts.new((math.cos(t) * r * k + drift[0], math.sin(t) * r * k + drift[1], zz + math.cos(t) * r * tilt[0] + math.sin(t) * r * tilt[1])) for t, r in zip(a, q)]
        lo, hi = ring(z, 1), ring(z + h, rng.uniform(0.94, 1.0))
        bm.faces.new(lo[::-1]); bm.faces.new(hi)
        for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        me = bpy.data.meshes.new("slab"); bm.to_mesh(me); bm.free()
        parts = [me]
        for _ in range(rng.integers(1, 3)):  # upright joints
            ang = rng.uniform(0, math.pi); no = Vector((math.cos(ang), math.sin(ang), rng.normal(0, 0.12))); co = Vector((*(drift + rng.normal(0, 0.25, 2)), mid)); out = []
            for m in parts:
                for keep in (1, -1):
                    b = bmesh.new(); b.from_mesh(m)
                    cut = bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=co + no * keep * 0.012, plane_no=no * keep, clear_inner=True)
                    edges = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
                    if b.verts and edges: bmesh.ops.contextual_create(b, geom=edges)
                    if len(b.verts) > 3:
                        off = rng.normal(0, 0.022, 3)
                        for v in b.verts: v.co += Vector(off)
                        o = bpy.data.meshes.new("part"); b.to_mesh(o); out.append(o)
                    b.free()
            parts = out
        blocks += [link("b", p) for p in parts]
        z += h * 0.97
    ob = join(blocks)
    m = ob.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = 0.011
    s = ob.modifiers.new("s", "SMOOTH"); s.iterations = 2; s.factor = 0.5
    clouds(ob, 0.45, 0.13, seed); clouds(ob, 0.12, 0.05, seed + 1, squash=0.35); clouds(ob, 0.03, 0.014, seed + 2, squash=0.4)
    apply_all(ob)
    return ob


def snow(rock, rng, seed):
    dg = bpy.context.evaluated_depsgraph_get(); tree = BVHTree.FromObject(rock, dg)
    step, half = 0.02, 60; n = half * 2 + 1
    top = np.full((n, n), np.nan); up = np.zeros((n, n))
    for i in range(n):
        for j in range(n):
            hit, nn, _, _ = tree.ray_cast(Vector(((i - half) * step, (j - half) * step, 3)), Vector((0, 0, -1)))
            if hit: top[i, j] = hit.z; up[i, j] = nn.z
    on = (~np.isnan(top)) & (up > 0.45); soft = on.astype(float)
    # Deep where there is room, thin near an edge. Steps in the stone count as edges.
    z = np.where(np.isnan(top), -9, top)
    for d in ((0, 1), (0, -1), (1, 0), (-1, 0)): soft *= np.where(np.abs(np.roll(z, d, (0, 1)) - z) > 0.07, 0.2, 1)
    for _ in range(9): soft = (soft + sum(np.roll(soft, d, (0, 1)) for d in ((0, 1), (0, -1), (1, 0), (-1, 0)))) / 5
    at, rad = [], []
    for i in range(n):
        for j in range(n):
            if not on[i, j]: continue
            x, y = (i - half) * step, (j - half) * step; k = noise.noise(Vector((x * 3, y * 3, seed))) * 0.5 + noise.noise(Vector((x * 11, y * 11, seed))) * 0.2
            deep = (soft[i, j] - 0.4 + k * 0.4) * 0.3 * (0.65 + 0.6 * max(0, top[i, j]))
            if deep < 0.012 or top[i, j] < 0.05: continue
            r = min(0.05, deep * 0.75 + 0.008)
            for q in np.arange(0, max(deep - r, 0) + 0.02, 0.03): at.append((x + rng.normal(0, 0.006), y + rng.normal(0, 0.006), top[i, j] + q)); rad.append(r)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1); ball = bpy.context.object
    bv = np.array([v.co for v in ball.data.vertices]); bf = np.array([p.vertices for p in ball.data.polygons]); bpy.data.objects.remove(ball)
    V = (np.array(at)[:, None] + np.array(rad)[:, None, None] * bv[None]).reshape(-1, 3); F = (bf[None] + (np.arange(len(at)) * len(bv))[:, None, None]).reshape(-1, 3)
    me = bpy.data.meshes.new("snow"); me.from_pydata(V.tolist(), [], F.tolist()); me.update(); ob = link("snow", me)
    m = ob.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = 0.011
    s = ob.modifiers.new("s", "SMOOTH"); s.iterations = 14; s.factor = 0.5
    clouds(ob, 0.09, 0.022, seed + 5); clouds(ob, 0.02, 0.006, seed + 6)
    apply_all(ob)
    return ob


def material(is_snow, channel):
    m = bpy.data.materials.new("m"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputMaterial"); em = t.nodes.new("ShaderNodeEmission"); t.links.new(em.outputs[0], out.inputs[0])
    if channel == "normal":
        g = t.nodes.new("ShaderNodeNewGeometry"); v = t.nodes.new("ShaderNodeVectorMath"); v.operation = "MULTIPLY_ADD"; v.inputs[1].default_value = v.inputs[2].default_value = (0.5, 0.5, 0.5)
        t.links.new(g.outputs["Normal"], v.inputs[0]); t.links.new(v.outputs[0], em.inputs[0]); return m
    ao = t.nodes.new("ShaderNodeAmbientOcclusion"); ao.samples = 24; ao.inputs["Distance"].default_value = 0.16
    r = t.nodes.new("ShaderNodeMapRange"); t.links.new(ao.outputs["AO"], r.inputs[0])
    if is_snow: r.inputs[3].default_value = 0.56; r.inputs[4].default_value = 1; t.links.new(r.outputs[0], em.inputs[0]); return m
    r.inputs[1].default_value = 0.25; r.inputs[3].default_value = 0.03; r.inputs[4].default_value = 0.42
    n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 7; n.inputs["Detail"].default_value = 9; n.inputs["Roughness"].default_value = 0.7
    mp = t.nodes.new("ShaderNodeMapping"); co = t.nodes.new("ShaderNodeNewGeometry"); mp.inputs["Scale"].default_value = (1, 1, 2.6); t.links.new(co.outputs["Position"], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs["Vector"])
    k = t.nodes.new("ShaderNodeMapRange"); k.inputs[1].default_value = 0.3; k.inputs[2].default_value = 0.7; k.inputs[3].default_value = 0.35; k.inputs[4].default_value = 1.1; t.links.new(n.outputs[0], k.inputs[0])
    x = t.nodes.new("ShaderNodeMath"); x.operation = "MULTIPLY"; t.links.new(r.outputs[0], x.inputs[0]); t.links.new(k.outputs[0], x.inputs[1]); t.links.new(x.outputs[0], em.inputs[0])
    return m


tex = np.zeros((SIZE, SIZE * 2, 4), np.float32); blob = b""
for v in range(2):
    rng = np.random.default_rng(40 + v)
    rock = stone(rng, v * 11 + 1); cap = snow(rock, rng, v * 11 + 1)
    for o in (rock, cap):
        for p in o.data.polygons: p.use_smooth = True
    copies = []
    for o in (rock, cap): c = o.copy(); c.data = o.data.copy(); scene.collection.objects.link(c); copies.append(c)
    low = join(copies)
    m = low.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = 0.03; apply_all(low)
    m = low.modifiers.new("d", "DECIMATE"); m.ratio = TRIS / (len(low.data.polygons) * 2); apply_all(low)
    m = low.modifiers.new("t", "TRIANGULATE"); apply_all(low)
    for p in low.data.polygons: p.use_smooth = True
    only(low); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=0.012); bpy.ops.object.mode_set(mode="OBJECT")
    out = {}
    for ch in ("normal", "shade"):
        img = bpy.data.images.new(ch, SIZE, SIZE, float_buffer=True, is_data=True)
        t = bpy.data.materials.new("target"); t.use_nodes = True; n = t.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; t.node_tree.nodes.active = n
        low.data.materials.clear(); low.data.materials.append(t)
        for o, s in ((rock, False), (cap, True)): o.data.materials.clear(); o.data.materials.append(material(s, ch))
        only(low); rock.select_set(True); cap.select_set(True); bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(type="EMIT", use_selected_to_active=True, cage_extrusion=0.05, max_ray_distance=0.12, margin=10)
        out[ch] = np.array(img.pixels[:], dtype=np.float32).reshape(SIZE, SIZE, 4)[::-1]
    nn = out["normal"]; tile = tex[:, v * SIZE:(v + 1) * SIZE]
    tile[..., 0] = nn[..., 0]; tile[..., 1] = nn[..., 2]; tile[..., 2] = 1 - nn[..., 1]; tile[..., 3] = out["shade"][..., 0]
    me = low.data; uv = me.uv_layers.active.data; seen, verts, idx = {}, [], []
    for p in me.polygons:
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; w = uv[li].uv
            key = (me.loops[li].vertex_index, round(w[0], 5), round(w[1], 5))
            if key not in seen: seen[key] = len(verts); verts.append((co.x, co.z, -co.y, (w[0] + v) / 2, 1 - w[1]))
            idx.append(seen[key])
    a = np.array(verts); print("boulder", v, "tris", len(idx) // 3, "verts", len(verts), "low", a.min(0), "high", a.max(0))
    ib = struct.pack(f"<{len(idx)}H", *idx); ib += b"\0" * (-len(ib) % 4)
    blob += struct.pack("<2I", len(verts), len(idx)) + a.astype("<f4").tobytes() + ib
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)

img = bpy.data.images.new("rocks", SIZE * 2, SIZE, alpha=True, is_data=True); img.alpha_mode = "CHANNEL_PACKED"; img.pixels[:] = np.clip(tex[::-1], 0, 1).reshape(-1)
png = os.path.join(tempfile.mkdtemp(), "rocks.png"); img.filepath_raw = png; img.file_format = "PNG"; img.save()
base = os.path.join(ROOT, "src/assets/forest-rocks")
subprocess.run(["cwebp", "-quiet", "-exact", "-q", "78", "-alpha_q", "45", "-sharp_yuv", "-m", "6", png, "-o", base + ".webp"], check=True)
open(base + ".bin", "wb").write(blob)
print("wrote", os.path.getsize(base + ".webp"), os.path.getsize(base + ".bin"))
