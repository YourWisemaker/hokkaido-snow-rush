"""Bakes the shop's other skis, hats and goggles into src/assets/gear.bin. The first of each kind is part of skier.bin.
Run: /Applications/Blender.app/Contents/MacOS/Blender --factory-startup -b --python-exit-code 1 --python tools/blender/gear.py

Each shape is a near and a far mesh in the skier's bind pose, every vertex on one bone. src/render/skier/gear.ts puts them on the body.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skier import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/assets/gear.bin')
# Paint ids of src/render/skier/gearpaint.ts. The body's own ids stay below 40.
BASE_, CARVER, POWDER, PARK, RACE, PLATE, RIB, FOX, RETRO, MIRROR = range(40, 50)
BEAR = 78
NIGHT, NIGHT_LENS, BALLISTIC, HERO, HERO_LENS, WIRE, COIN = range(54, 61)  # 50 to 53 belong to the pumpkin and the repainted skis

# Metres. Widths are half widths from tail (0) to tip (1). ends: share of the length that rounds off, and how square. rise: where it starts, how high, how sharply.
SKIS = {
    'carver': dict(top=CARVER, z=(.70, -.88), half=([0, .06, .30, .46, .64, .90, 1], [.061, .063, .042, .0325, .043, .071, .069]),
                   tip=(.075, 2.8), tail=(.03, 3.), rise=(.84, .085, 2.), kick=(.06, .012), thick=.0115, plate=(-.315, .275)),
    'powder': dict(top=POWDER, z=(.84, -1.04), half=([0, .08, .30, .46, .60, .80, .92, 1], [.054, .064, .0605, .0590, .0605, .0715, .0600, .042]),
                   tip=(.14, 2.1), tail=(.08, 2.2), rise=(.56, .200, 2.1), kick=(.22, .045), thick=.020, plate=None),
    'park': dict(top=PARK, z=(.92, -.84), half=([0, .13, .32, .5, .68, .87, 1], [.057, .0595, .049, .0440, .049, .0595, .057]),
                 tip=(.10, 2.2), tail=(.10, 2.2), rise=(.80, .115, 1.9), kick=(.20, .115), thick=.020, plate=None),
    'race': dict(top=RACE, z=(.94, -1.11), half=([0, .05, .30, .48, .66, .92, 1], [.0415, .043, .0365, .0330, .0375, .0500, .046]),
                 tip=(.055, 2.5), tail=(.02, 3.), rise=(.88, .062, 1.8), kick=(.04, .008), thick=.0115, plate=(-.345, .305)),
}


def planks(s, rows):
    """One right ski, as (mesh, part)."""
    u = np.linspace(0, 1, rows)
    u = .5 - .5 * np.cos(np.pi * u) * (.72 + .28 * np.abs(np.cos(np.pi * u)))  # more rows at the ends
    z = s['z'][0] + (s['z'][1] - s['z'][0]) * u
    fine = np.linspace(0, 1, 241)
    side = np.convolve(np.pad(np.interp(fine, *s['half']), 14, mode='edge'), np.hanning(31)[1:-1] / np.hanning(31).sum(), 'valid')
    cap = lambda t, end: np.sqrt(np.clip(1 - np.clip(1 - t / end[0], 0, 1) ** end[1], 0, 1))
    f = np.maximum(np.interp(u, fine, side) * cap(1 - u, s['tip']) * cap(u, s['tail']), .003)
    start, height, sharp = s['rise']
    y = height * np.clip((u - start) / (1 - start), 0, 1) ** sharp + s['kick'][1] * np.clip(1 - u / s['kick'][0], 0, 1) ** 1.9
    th = np.interp(u, [0, .2, .42, .62, .85, 1], np.array([.35, .62, 1, 1, .58, .35]) * max(s['thick'], .0135))
    th = np.minimum(th, s['thick'])
    row = lambda xs, ys: np.stack([np.stack([A[0] + f * xk, y + yk, z], -1) for xk, yk in zip(xs, ys)], 1)
    parts = [(facing(strip(row([-.90, -.45, 0, .45, .90], [th, th + .0012, th + .0016, th + .0012, th])), V(0, 1, 0)), s['top'])]
    steel = 1 - .0028 / np.maximum(f, .0056)
    for k in (1, -1):
        parts.append((facing(strip(row([.90 * k, .985 * k], [th, .0040 + 0 * th])), V(k, .4, 0)), GRIP))  # bevelled sidewall
        parts.append((facing(strip(row([.985 * k, k, k], [.0040 + 0 * th, .0034 + 0 * th, 0 * th])), V(k, 0, 0)), METAL))
        parts.append((facing(strip(row([k, steel * k], [0 * th, 0 * th])), V(0, -1, 0)), METAL))
    parts.append((facing(strip(row([steel, 0, -steel], [0 * th] * 3)), V(0, -1, 0)), BASE_))
    if s['plate']:
        a, b = s['plate']
        zs, w = np.array([a, a, a + .02, b - .02, b, b]), np.array([.024, .024, .0335, .0335, .024, .024])
        lo, hi = np.array([.0105] * 6), np.array([.0120, .0180, .0208, .0208, .0180, .0120])
        across = lambda xs, ys: np.stack([np.stack([A[0] + w * x, yk, zs], -1) for x, yk in zip(xs, ys)], 1)
        parts.append((facing(strip(across([-1, 1], [hi, hi])), V(0, 1, 0)), PLATE))
        for k in (1, -1): parts.append((facing(strip(across([k, k], [hi, lo])), V(k, 0, 0)), PLATE))
    ends = {'tip': [float(y[-1]), float(z[-1])], 'tail': [float(y[0]), float(z[0])], 'half': float(np.interp((A[2] - s['z'][0]) / (s['z'][1] - s['z'][0]), fine, side))}
    return parts, ends


# ---------- hats: same footprint as the pom beanie where a goggle strap crosses them ----------
def cuffed(n, hi):
    """A deep folded cuff and a crown that gathers into eight wedges."""
    th = np.arange(n) / n * 2 * np.pi
    gather = lambda L: -.055 * float(sstep(.125, .170, L)) * np.abs(np.cos(th * 4)) ** 6 + .020 * np.sin(th * 2 + .6) * float(sstep(.07, .12, L))
    inner = [hat_ring(th, L, .955) for L in ((.15, .10, .05, .02, .004) if hi else (.06, .004))]
    cuff = [hat_ring(th, L, k) for L, k in ((-.004, .985), (-.005, 1.035), (0, 1.066), (.010, 1.076), (.030, 1.080), (.050, 1.086), (.062, 1.088), (.0685, 1.072), (.0680, 1.030))]
    crown = [hat_ring(th, L, 1.012, gather(L)) for L in ((.078, .092, .106, .120, .133, .145, .155, .164, .172, .177) if hi else (.09, .12, .15, .177))]
    m = strip(inner + (cuff if hi else cuff[::2]) + crown, True)
    out = m[0] - HC
    out[:len(inner) * n] *= -1
    return facing(m, out)


brim_line = lambda p: p[..., 1] - HC[1] + .032 + .30 * (p[..., 2] - HC[2])


def beast(p, muzzle, ear):
    """A fleece cap with ear flaps. `muzzle` is its half size, `ear(q)` one ear on the right."""
    q = mir(p)
    cap = lambda k: ell(p, HC + V(0, .010, .004), np.array(HAT_R) * k)
    d = smax(cap(1.045), -brim_line(p), .010)
    d = smin(d, ell(p, HC + V(0, .020, -.100), muzzle), .014)  # over the goggles
    # Flaps over the ears, slim enough to pass under a goggle strap.
    y = q[..., 1] - HD[1]
    wide = np.interp(y, [-.070, -.055, -.01, .04], [.012, .022, .033, .040])
    flap = smax(np.abs(q[..., 0] - .0945 + .10 * np.maximum(-y - .02, 0)) - .0045, smax(np.abs(q[..., 2] - HD[2] - .018) - wide, np.maximum(-.068 - y, y - .045), .012), .005) * .85
    d = smin(d, flap, .010)
    d = smax(d, -cap(.955), .003)
    return smin(d, smax(ear(q), -cap(.99), .002), .010)


def fox_ear(q):
    """A flat cone, hollow in front."""
    s = V(1, 1, 1.2)
    a, b = HC + V(.052, .094, .008), HC + V(.086, .184, .012)
    ear = cone(q * s, a * s, b * s, .049, .009) * .62
    return smax(ear, -cone((q - V(0, -.004, -.032)) * s, a * s, b * s, .040, .002) * .62, .004)


def bear_ear(q):
    """A thick round disc, dished in front."""
    at = HC + V(.074, .108, .012)
    return smax(ell(q, at, (.041, .041, .019)), -ell(q, at + V(0, 0, -.021), (.026, .026, .013)), .005)


fox = lambda p: beast(p, (.030, .017, .013), fox_ear)
bear = lambda p: beast(p, (.039, .024, .021), bear_ear)


# ---------- goggles ----------
def strap_band(n, half_height):
    """goggle_strap with another width."""
    p, m, t = goggle_strap(n)
    y = HD[1] + .018
    p = p.copy(); p[:, 1] = y + (p[:, 1] - y) * half_height / .018
    return p, m, t


clip_at = lambda p, h: box(mir(p), HD + V(.094, .012, -.046), (.006, h, .016), .004)


def visor(p, grow=0., back=-.034):
    """Curved round the face only, dead straight up and down."""
    q = p - HD
    r = np.hypot(q[..., 0] / (.0935 + grow), (q[..., 2] + .014) / (.107 + grow))
    d = (r - 1) * .0935
    arch = .026 * np.exp(-(q[..., 0] / .021) ** 2)
    corner = .016 * sstep(.045, .092, np.abs(q[..., 0]))
    lim = np.maximum(q[..., 1] - .046 - grow + corner, -q[..., 1] - .040 - grow + arch + corner)
    return smax(smax(d, lim, .004), q[..., 2] - back, .004)


def visor_lens(p):
    """A thin curved sheet, open behind: no frame round it, only the dark body it is clipped to."""
    q = p - HD
    return smax(visor(p), (1 - np.hypot(q[..., 0] / .0890, (q[..., 2] + .014) / .1025)) * .0890, .001)


def visor_frame(p):
    return np.minimum(visor(p, -.0050, -.016), clip_at(p, .020))


def rounds(p):
    """Outline of two round eyes with a bridge, in the plane of the face."""
    q = mir(p) - HD
    d = np.hypot(q[..., 0] - .0345, q[..., 1] - .003) - .0305
    return smin(d, box(np.stack([q[..., 0], q[..., 1], 0 * q[..., 2]], -1), V(0, .011, 0), (.022, .008, .1), .004), .012)


def retro_lens(p):
    q = p - HD
    return smax(smax(ell(p, HD + V(0, .004, -.014), (.0890, .120, .1035)), rounds(p), .005), q[..., 2] + .030, .004)


def retro_frame(p):
    q = mir(p) - HD
    shell = ell(p, HD + V(0, .004, -.014), (.0930, .124, .1075))
    out = rounds(p)
    rim_ = smax(smax(shell, out - .0085, .005), q[..., 2] + .022, .006)
    rim_ = smax(rim_, -np.maximum(out + .0005, q[..., 2] + .058), .002)
    arm = cone((mir(p) - HD) * V(1, .5, 1), V(.072, .005, -.052), V(.090, .006, -.046), .0062, .0055)  # hinge out to the strap
    return np.minimum.reduce([rim_, arm, clip_at(p, .013)])


def tubes(p, r, z0, z1, k=.004):
    """Two cylinders pointing forward from the eyes."""
    q = mir(p) - HD
    return smax(np.hypot(q[..., 0] - .0345, q[..., 1] - .006) - r, np.maximum(q[..., 2] - z0, z1 - q[..., 2]), k)


def night_body(p):
    """Night vision: a housing over the brow and two eyepieces with focus rings, open in front for the lens."""
    q = mir(p) - HD
    bar = box(mir(p), HD + V(0, .012, -.118), (.060, .017, .013), .007)
    bar = smin(bar, box(p, HD + V(0, .040, -.112), (.019, .020, .014), .005), .006)  # mount
    d = smin(bar, tubes(p, .0250, -.100, -.166), .006)
    for z in (-.134, -.146, -.162): d = np.minimum(d, tubes(p, .0282, z + .004, z - .004, .0015))
    d = smax(d, -tubes(p, .0205, -.158, -.200, .001), .0015)
    pod = cone(q, V(.062, .014, -.108), V(.092, .012, -.050), .0085, .0075)
    return np.minimum.reduce([d, pod, clip_at(p, .017)])


night_lens = lambda p: ell(mir(p), HD + V(.0345, .006, -.156), (.0212, .0212, .0062))


def armour(p):
    """Ballistic: the first goggles' lens in a deep square frame, vented along the top."""
    q = mir(p) - HD
    f = smax(goggles(p, .0100), -box(p, HD + V(0, .011, -.10), (.074, .0290, .085), .016), .003)
    vent = np.maximum(np.abs(np.mod(q[..., 0] + .009, .018) - .009) - .0055, np.maximum(np.abs(q[..., 0]) - .062, np.abs(q[..., 1] - .0465) - .0022))
    return np.minimum(smax(f, -vent, .001), box(mir(p), HD + V(.096, .012, -.050), (.007, .020, .019), .004))


def keen(p, grow=0.):
    """Outline of two big eyes that sweep up at the outside, joined over the nose."""
    q = mir(p) - HD
    x, y = q[..., 0] - .0385, q[..., 1] - .008 - .20 * (q[..., 0] - .0385)
    d = np.hypot(np.maximum(np.abs(x) - .0190, 0), np.maximum(np.abs(y) - .0140 - .10 * x, 0)) - .0150
    return smin(d, box(np.stack([q[..., 0], q[..., 1], 0 * q[..., 2]], -1), V(0, .010, 0), (.014, .0075, .1), .003), .008) - grow


keen_lens = lambda p: smax(smax(ell(p, HD + V(0, .004, -.014), (.0930, .130, .1060)), keen(p), .004), p[..., 2] - HD[2] + .030, .004)


def keen_frame(p):
    q = mir(p) - HD
    rim_ = smax(smax(ell(p, HD + V(0, .004, -.014), (.0985, .134, .1130)), keen(p, .0100), .004), q[..., 2] + .020, .005)
    rim_ = smax(rim_, -np.maximum(keen(p, -.0010), q[..., 2] + .058), .002)
    bolt = smax(np.hypot(q[..., 1] - .014, q[..., 2] + .044) - .0125, np.abs(q[..., 0] - .0985) - .0050, .002)
    return np.minimum(rim_, bolt)


def coins(p):
    """Outline of two small round glasses."""
    q = mir(p) - HD
    return np.hypot(q[..., 0] - .0365, q[..., 1] - .003) - .0300


def disc(p, inner, outer):
    q = p - HD
    shell = lambda k: ell(p, HD + V(0, .004, -.014), (.140 + k, .170 + k, .1080 + k))  # flatter than the face, so they stay round from the side
    return smax(smax(shell(outer), -shell(inner), .0008), q[..., 2] + .040, .002)


coin_lens = lambda p: smax(disc(p, -.0014, .0014), coins(p), .0008)


def wire(p):
    """Thin round rims, a bridge, and arms over the ears."""
    q = mir(p) - HD
    rims = smax(disc(p, -.0024, .0024), np.abs(coins(p)) - .0029, .0010)
    bridge = np.hypot(np.hypot(q[..., 0], q[..., 1] - .004) - .0080, q[..., 2] + .1215) - .0025
    bridge = np.maximum(bridge, .004 - q[..., 1])
    arm = np.minimum(cone(q, V(.0660, .007, -.1070), V(.0915, .012, -.0480), .0026, .0024), cone(q, V(.0915, .012, -.0480), V(.0940, .012, .0100), .0023, .0023))
    return np.minimum.reduce([rims, bridge, arm])


def soft(f, lo, hi, h, keep):
    return surface(f, HD + V(*lo), HD + V(*hi), h, keep)


def shapes(lod):
    """{name: (slot, [(p, n, t, part, bone)], extra)}"""
    out = {}
    for name, s in SKIS.items():
        parts, ends = planks(s, [44, 16][lod])
        two = []
        for (p, n, t), part in parts:
            two.append((p, n, t, part, 'skiR'))
            two.append((p * V(-1, 1, 1), n * V(-1, 1, 1), t[:, ::-1], part, 'skiL'))
        out[name] = 'skis', two, ends
    out['cuff'] = 'hat', [(*cuffed([72, 18][lod], not lod), RIB, 'hat')], {}
    out['fox'] = 'hat', [(*soft(fox, (-.13, -.085, -.15), (.13, .26, .16), .0046, [.10, .012][lod]), FOX, 'hat')], {}
    out['bear'] = 'hat', [(*soft(bear, (-.14, -.085, -.16), (.14, .22, .16), .0046, [.10, .012][lod]), BEAR, 'hat')], {}
    band = lambda h: (*strap_band([44, 12][lod], h), STRAP, 'head')
    out['mirror'] = 'goggles', [(*soft(visor_lens, (-.12, -.07, -.15), (.12, .08, .0), .0024, [.085, .010][lod]), MIRROR, 'head'),
                                (*soft(visor_frame, (-.12, -.07, -.15), (.12, .08, .01), .0040, [.10, .015][lod]), STRAP, 'head'), band(.021)], {}
    out['retro'] = 'goggles', [(*soft(retro_lens, (-.10, -.06, -.14), (.10, .07, .0), .0045, [.16, .04][lod]), LENS, 'head'),
                               (*soft(retro_frame, (-.12, -.06, -.14), (.12, .07, .01), .0032, [.12, .015][lod]), RETRO, 'head'), band(.0125)], {}
    face_box = (-.12, -.06, -.14), (.12, .08, .01)
    out['night'] = 'goggles', [(*soft(night_lens, (-.07, -.03, -.17), (.07, .04, -.14), .0026, [.30, .08][lod]), NIGHT_LENS, 'head'),
                               (*soft(night_body, (-.12, -.04, -.18), (.12, .08, .01), .0030, [.13, .015][lod]), NIGHT, 'head'), band(.018)], {}
    out['ballistic'] = 'goggles', [(*soft(goggles, *face_box, .0045, [.16, .04][lod]), LENS, 'head'),
                                   (*soft(armour, *face_box, .0030, [.11, .013][lod]), BALLISTIC, 'head'), band(.023)], {}
    out['hero'] = 'goggles', [(*soft(keen_lens, *face_box, .0042, [.18, .04][lod]), HERO_LENS, 'head'),
                              (*soft(keen_frame, *face_box, .0032, [.13, .015][lod]), HERO, 'head'), band(.016)], {}
    out['coin'] = 'goggles', [(*soft(coin_lens, (-.08, -.04, -.13), (.08, .05, -.05), .0014, [.10, .02][lod]), COIN, 'head'),
                              (*soft(wire, (-.10, -.04, -.13), (.10, .05, .02), .0014, [.09, .02][lod]), WIRE, 'head')], {}  # arms over the ears, so no strap
    return out


def covers_hair(name, parts, scalp):
    """No hair may show through a hat: from every point of the scalp under the brim, the hat comes next."""
    p, t = parts[0][0], outward(*parts[0][:3])
    tree = BVHTree.FromPolygons(p.tolist(), t.tolist())
    q, n, _ = scalp
    under = brim_line(q) > .022
    bare = [i for i in np.nonzero(under)[0] if tree.ray_cast(Vector(q[i]), Vector(unit(q[i] - HC + V(0, .02, 0))), .15)[0] is None]
    assert not bare, (name, len(bare), 'points of hair outside, first at', q[bare[0]] - HD)


def main():
    scalp, skin_, neck = surface(hair, HD - .16, HD + .17, .0080, .2), surface(face, HD - .20, HD + .16, .0070, .2), surface(buff, HD - .24, HD + .16, .0090, .2)
    body = [(m[0], m[2]) for m in (scalp, skin_, neck)]
    pom_hat = hat(48)
    index, blob = {}, b''
    pad = lambda b: b + b'\0' * (-len(b) % 4)
    for lod in (0, 1):
        for name, (slot, parts, extra) in shapes(lod).items():
            if slot == 'hat': covers_hair(name, parts, scalp)
            around = body + ([(pom_hat[0], pom_hat[2])] if slot == 'goggles' else [])
            around += [(p, t) for p, n, t, *_ in parts]
            P_, N_, M_, B_, I_, at = [], [], [], [], [], 0
            for p, n, t, part, bone in parts:
                ao = np.ones(len(p)) if slot == 'skis' else occlusion(p, n, around)
                P_.append(p); N_.append(n); I_.append(outward(p, n, t) + at); B_.append(np.full(len(p), BONES.index(bone)))
                M_.append(np.stack([np.full(len(p), part), np.round(ao * 255)], 1)); at += len(p)
            p, n, m, b, i = map(np.concatenate, (P_, N_, M_, B_, I_))
            lo, hi = p.min(0), p.max(0)
            entry = index.setdefault(name, {'slot': slot, 'lods': [], **extra})
            entry['lods'].append({'at': len(blob), 'v': len(p), 'i': int(i.size), 'lo': lo.tolist(), 'hi': hi.tolist()})
            blob += pad(np.round((p - lo) / (hi - lo) * 65535).astype('<u2').tobytes() + i.astype('<u2').tobytes()
                        + np.round(n.clip(-1, 1) * 127).astype('i1').tobytes() + m.astype('u1').tobytes() + b.astype('u1').tobytes())
            print(name, lod, 'tris', i.size // 3, 'verts', len(p), {k: v for k, v in extra.items()} if not lod else '')
    head = json.dumps(index).encode()
    head += b' ' * (-(len(head) + 4) % 4)
    open(OUT, 'wb').write(len(head).to_bytes(4, 'little') + head + blob)
    print('gear.bin', (len(head) + len(blob)) // 1024, 'KB')


if __name__ == '__main__': main()
