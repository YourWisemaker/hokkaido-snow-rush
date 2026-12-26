"""Snow Haori: men's formal winter wear. A silk haori over a kimono, with pleated hakama. Run by skier_wardrobe.py.
The kimono itself is the skier's own jacket, painted as silk; its V-neck, under-collar and sash are made here.
"""
from skier_costume import *

HAORI, HAKAMA, LINING, KIMONO, JUBAN, SASH, CORD = range(FIRST, FIRST + 7)
SLEEVE_DROP = .235  # how far the square sleeve hangs below the arm
HEM = .800


def arm_line(p):
    """Seen from above: distance from the line of the arm, how far along it (metres from the shoulder), and the arm's height there."""
    q = mir(p); flat = V(1, 0, 1)
    out, along, height, done = np.full(q.shape[:-1], 9.), np.zeros(q.shape[:-1]), np.zeros(q.shape[:-1]), 0.
    for a, b in ((S, EL), (EL, HA)):
        ab = (b - a) * flat; l = np.linalg.norm(ab)
        t = np.clip(((q - a) @ ab) / l ** 2, 0, 1)
        d = length((q - a) * flat - t[..., None] * ab); near = d < out
        out, along, height = np.where(near, d, out), np.where(near, done + t * l, along), np.where(near, a[1] + (b[1] - a[1]) * t, height)
        done += l
    return out, along, height


def sleeves(p):
    d, along, y = arm_line(p)
    low = y - p[..., 1]
    fall = SLEEVE_DROP * sstep(.02, .10, along)
    q = np.stack([d - .058, np.maximum(low - fall, -low - .066)], -1)
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - .008


def haori_blank(p):
    y = p[..., 1]; k = np.clip((1.16 - y) / .36, 0, 1)
    q = np.stack([p[..., 0] / (.200 + .056 * k), (p[..., 2] - .034) / (.165 + .055 * k)], -1)
    skirt = ((np.abs(q) ** 2.3).sum(-1) ** (1 / 2.3) - 1) * .14
    skirt = smax(smax(skirt, y - 1.20, .04), HEM - .06 - y, .02)
    top = smax(trunk(p, .046) + .012 * sstep(1.32, 1.45, y), 1.12 - y, .04)
    return smin(smin(top, skirt, .04), sleeves(p), .03)


def share(p):
    """How much of a point is sleeve. The skirt hangs below the arm too, but lower than any sleeve so close to the body."""
    d, along, y = arm_line(p); x = np.abs(p[:, 0])
    low = y - SLEEVE_DROP * sstep(.02, .10, along) - .066
    return sstep(.195, .240, x) * (d < .09) * np.maximum(sstep(.270, .300, x), sstep(-.07, -.02, p[:, 1] - low))


def w_haori(p):
    """The hanging part of a sleeve belongs to the arm straight above it. The skirt hangs from the waist and never turns with the thighs."""
    d, along, y = arm_line(p); q = mir(p)
    over = np.stack([q[:, 0], np.maximum(q[:, 1], y - .02), q[:, 2]], 1)
    k, r = share(p), (p[:, 0] > 0) * 1.
    return add(mul(w_trunk(p), 1 - k), mul(arm_w(over, 'R'), k * r), mul(arm_w(over, 'L'), k * (1 - r)))


def opening(p):
    """The front stands open: a hand wide at the hem, closer at the cord."""
    y = p[:, 1]
    gap = np.interp(y, [.74, 1.10, 1.24, 1.40, 1.50], [.062, .042, .032, .046, .075])
    wrist = unit(F * V(1, 0, 1))
    return (np.abs(p[:, 0]) < gap) & (p[:, 2] < 0) | ((mir(p) - HA) @ wrist > -.045) & (np.abs(p[:, 0]) > .30)


CHEST = 1.24  # height of the cord


def sew_haori(get):
    edge = lambda p: np.exp(-((np.abs(p[:, 0]) - .036) / .020) ** 2 - ((p[:, 1] - CHEST) / .025) ** 2) * (p[:, 2] < 0)
    collar = lambda p: sstep(.125, .100, np.hypot(p[:, 0], p[:, 2])) * (p[:, 1] > 1.42)
    return garment('haori', haori_blank, (-.56, .68, -.42), (.56, 1.62, .34), .0135, [(V(0, HEM - .01, .04), V(0, -1, 0))], w_haori, body, w_body, ((-.52, .56, -.32), (.52, 1.52, .28)),
                   pin=lambda p: np.maximum(collar(p), .9 * edge(p)), grow=lambda p: .010 + 0 * p[:, 0], stiff=1.1, hole=NECK_HOLE, below=get('hakama'), reach=REACH, slit=opening)


def hakama_blank(p):
    """One wide pleated tube, as the undivided kind is: two narrow ones would tangle between the skis."""
    y = p[..., 1]; k = np.clip((1.02 - y) / .80, 0, 1)
    x, z = p[..., 0] / (.180 + .078 * k), (p[..., 2] - .035) / (.142 + .078 * k)
    fold = np.cos(np.arctan2(x, -z) * 16) * .010 * sstep(.05, .45, k)  # pleats that open towards the hem
    d = ((np.abs(np.stack([x, z], -1)) ** 2.3).sum(-1) ** (1 / 2.3) - 1) * (.142 + .078 * k) - fold
    return smax(d, .16 - y, .02)


def w_hakama(p):
    """Like trousers, but the cloth between the legs belongs to both."""
    R = sstep(-.12, .12, p[:, 0]); q = mir(p)
    return add(mul(leg_w(q, 'R'), R), mul(leg_w(q, 'L'), 1 - R))


def sew_hakama(get):
    return garment('hakama', hakama_blank, (-.36, .12, -.30), (.36, 1.16, .36), .0125, [(V(0, 1.085, 0), V(0, 1, 0)), (V(0, .215, 0), V(0, -1, 0))], w_hakama, under_pants, w_under_pants, ((-.30, .02, -.26), (.30, 1.18, .26)),
                   pin=lambda p: sstep(1.040, 1.065, p[:, 1]), grow=lambda p: .010 * sstep(1.0, .90, p[:, 1]), stiff=3., reach=REACH)


CLOTH = {'hakama': (sew_hakama, w_hakama), 'haori': (sew_haori, w_haori)}


def neckband(g, part, lift, half, rows, z0):
    """Collar of the kimono: up from the crossing on the breast, round the neck and down again, the wearer's left side over the right."""
    ys = np.linspace(1.225, 1.470, 16); xs = np.interp(ys, [1.225, 1.36, 1.470], [-.020, .040, .074])
    side = lambda s: np.stack([s * xs, ys, 0 * ys + z0], 1)
    out = []
    for s, up in ((1, 0.), (-1, .0035)):  # -x is the wearer's left
        line = side(s); along = np.gradient(line, axis=0); across = np.cross(along, V(0, 0, -1)); across /= length(across)[:, None]
        o = np.stack([line + across * half * w for w in np.linspace(-1, 1, rows)])
        high = (lift + up) * (1 - np.abs(np.linspace(-1, 1, rows)) ** 6)[:, None] - .001
        out.append(trim(g, o, np.broadcast_to(V(0, 0, -1), o.shape), np.repeat(high, len(ys), 1), 0, part, close=False, blur=5))
    th = np.linspace(-2.35, 2.35, 34)  # the part behind the neck stands up by itself
    r = .080 + lift
    ring = [np.stack([(r + dr) * np.sin(th), 1.492 + dy + .018 * np.cos(th), (r + dr) * np.cos(th)], 1) for dr, dy in ((.010, -.030), (.012, -.010), (.007, .012), (.004, .015), (.000, .012), (.002, -.020))]
    m = strip(ring); m = facing(m, np.tile(np.stack([np.sin(th), 0 * th, np.cos(th)], 1), (6, 1)) * np.repeat([1, 1, 1, .3, -1, -1], 34)[:, None])
    return out + [loose_piece(m, w_collar(m[0]), part)]


def cord(at, w):
    """Haori-himo: a braid from edge to edge, tied in the middle, with two tufts."""
    knot = at + V(0, -.020, -.004)
    f = lambda p: np.minimum.reduce([smin(cone(mir(p), at + V(.040, 0, .006), knot + V(.006, 0, 0), .0036, .0036), ell(p, knot, (.010, .008, .007)), .004),
                                     cone(mir(p), knot + V(.004, -.004, -.001), knot + V(.011, -.052, -.002), .0036, .0036), cone(mir(p), knot + V(.011, -.052, -.002), knot + V(.015, -.092, -.002), .0052, .0088)])
    m = surface(f, knot - V(.05, .11, .02), knot + V(.05, .04, .03), .0026, .30)
    return loose_piece(m, w(np.tile(at, (len(m[0]), 1))), CORD)


def dress(hakama, haori):
    mesh = read_skier(False); _, p, t, _, part, cloth, *_ = mesh
    cuts = [GAUNTLET, [JACKET, 0, 1, 0, 1.445, 0], [JACKET, 1, 0, 0, .130, 0, .385], [JACKET, 0, 0, 1, .03, 0, 9, .21], [JACKET, 0, -1, 0, -1.035, 0, 9, .25]]  # the stand collar, the pockets, the sleeves but for the cuffs, the back, and what is tucked into the hakama
    kimono = base_garment(mesh, JACKET, w_jacket)
    t = t[~unseen(p, t, part, cuts)]
    legs_ = lower(hakama, 8000); robe = lower(haori, 7000)
    hard = np.isin(part[t[:, 0]], (BOOT, METAL, GRIP)) & (p[t][:, :, 1].max(1) < .45) & (p[t][:, :, 1].min(1) > .20)
    settle(mesh, legs_, [over_base(mesh, t[hard])], .008)
    body_ = t[(part[t[:, 0]] == JACKET) & cloth[t[:, 0]] & (p[t][:, :, 1].min(1) > 1.00)]
    settle(mesh, robe, [over_base(mesh, body_), over_cloth(mesh, legs_)], .010, skip=(share(robe['a']) > .3) & (np.abs(robe['a'][:, 0]) < .36), most=.04)
    front = only(kimono, lambda q: sleeve_share(q) < .5)
    pieces = [*neckband(front, JUBAN, .006, .017, 7, 0.), *neckband(front, KIMONO, .010, .024, 7, .0)]
    for x in pieces[3:]: x['p'] = x['p'] + V(0, -.012, 0)  # a finger of white shows above the silk
    pieces.append(waistband(front, 1.070, [(-.034, -.003), (-.034, .010), (0, .012), (.034, .010), (.034, -.003)], SASH, far=.24))
    pieces.append(waistband(legs_, 1.040, [(-.012, -.003), (-.012, .007), (.012, .007), (.012, -.003)], HAKAMA, far=.24))
    for x in pieces[-2:]: x['t'] = x['t'][x['p'][x['t']][:, :, 2].max(1) < -.02]  # behind, the haori hides both bands
    at = V(0, CHEST, .036 - on_cloth(front, V(0, CHEST, .036)[None], V(0, 0, -1)[None])[0] - .020)
    pieces += [cord(at, w_haori), lining(robe, LINING)]
    write_costume('haori', mesh, [(haori, robe, HAORI, robe_panels), (hakama, legs_, HAKAMA, lambda q: panels(PANTS, q))], pieces, [PANTS, CARD, 'zip'], cuts, turn_in=.02)


def robe_panels(q):
    k = share(q) > .5; r = (q[:, 0] > 0) * 1
    d = q - np.stack([np.sign(q[:, 0]) * np.interp(np.abs(q[:, 0]), [S[0], EL[0], HA[0]], [S[0], EL[0], HA[0]]), 0 * r, np.interp(np.abs(q[:, 0]), [S[0], EL[0], HA[0]], [S[2], EL[2], HA[2]])], 1)
    return np.where(k, 2 + r + 2 * (d[:, 2] > 0), (q[:, 2] > .034) * 1)
