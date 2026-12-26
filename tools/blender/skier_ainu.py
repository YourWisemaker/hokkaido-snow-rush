"""Ainu robe: a straight wide-sleeved coat, worn open over the skier's own jacket and trousers, with a woven sash under it. Run by skier_wardrobe.py.
It is cut like the haori. Which of the four garments it is comes from the paint in src/render/skier/ainu.ts.
"""
from skier_haori import *

ROBE, INSIDE, BELT = range(FIRST, FIRST + 3)


def arm_share(p):
    """The haori's, but cloth this far out is sleeve however low it hangs. Left to the hips, it stands out like a board in the tuck."""
    return np.maximum(share(p), sstep(.30, .34, np.abs(p[:, 0])))


def w_robe(p):
    d, along, y = arm_line(p); q = mir(p)
    over = np.stack([q[:, 0], np.maximum(q[:, 1], y - .02), q[:, 2]], 1)
    k, r = arm_share(p), (p[:, 0] > 0) * 1.
    return add(mul(w_trunk(p), 1 - k), mul(arm_w(over, 'R'), k * r), mul(arm_w(over, 'L'), k * (1 - r)))


def sew_robe(get):
    edge = lambda p: np.exp(-((np.abs(p[:, 0]) - .036) / .020) ** 2 - ((p[:, 1] - CHEST) / .025) ** 2) * (p[:, 2] < 0)
    collar = lambda p: sstep(.125, .100, np.hypot(p[:, 0], p[:, 2])) * (p[:, 1] > 1.42)
    return garment('robe', haori_blank, (-.56, .68, -.42), (.56, 1.62, .34), .0135, [(V(0, HEM - .01, .04), V(0, -1, 0))], w_robe, body, w_body, ((-.52, .56, -.32), (.52, 1.52, .28)),
                   pin=lambda p: np.maximum(collar(p), .9 * edge(p)), grow=lambda p: .010 + 0 * p[:, 0], stiff=1.1, hole=NECK_HOLE, reach=REACH, slit=opening)


CLOTH = {'robe': (sew_robe, w_robe)}


def dress(robe):
    mesh = read_skier(); _, p, t, _, part, cloth, *_ = mesh
    cuts = [GAUNTLET, [JACKET, 1, 0, 0, .130, 0, .385]]
    t = t[~unseen(p, t, part, cuts)]
    low = lower(robe, 7000)
    d = low['delta']; far = arm_share(low['a']) * sstep(.10, .20, length(d))  # a corner of a sleeve that caught on something in the tuck is let go
    low['delta'] = d * (1 - far + far * .13 / np.maximum(length(d), 1e-6))[:, None]
    under = t[np.isin(part[t[:, 0]], (JACKET, PANTS)) & cloth[t[:, 0]] & (p[t][:, :, 1].min(1) > .70)]
    settle(mesh, low, [over_base(mesh, under)], .010, skip=(arm_share(low['a']) > .3) & (np.abs(low['a'][:, 0]) < .36), most=.05)
    jacket = only(base_garment(mesh, JACKET, w_jacket), lambda q: sleeve_share(q) < .5)
    sash = waistband(jacket, 1.070, [(-.034, -.003), (-.034, .010), (0, .012), (.034, .010), (.034, -.003)], BELT, far=.24)
    sash['t'] = sash['t'][sash['p'][sash['t']][:, :, 2].max(1) < -.02]  # the robe hides it behind
    write_costume('ainu', mesh, [(robe, low, ROBE, robe_panels)], [sash, lining(low, INSIDE)], [CARD, 'zip'], cuts, turn_in=.02)
