"""Gakuran: the black wool tunic of a Japanese school uniform. Run by skier_wardrobe.py.
Tunic and trousers are the skier's own, painted as wool. The stiff collar and five gold buttons are made here.
"""
from skier_costume import *

COLLAR, LINER, GOLD = range(FIRST, FIRST + 3)
CLOTH = {}


def stand(r, low, high, thick, part, n=60):
    """A stiff collar that meets in front at the hook. Its foot dives below the neckline, which is lowest there."""
    th = np.linspace(np.pi + .022, 3 * np.pi - .022, n); front = np.exp(-((np.arctan2(np.sin(th), -np.cos(th))) / .6) ** 2)
    prof = [(thick, 0), (thick, .5), (thick * .8, .97), (0, 1), (-thick * .8, .97), (-thick, .5), (-thick, 0)]
    rings = []
    for d, k in prof:
        rr = r + .003 * (1 - k) + d
        rings.append(np.stack([rr * np.sin(th), low + (high - low) * k + .010 * np.cos(th) - (.012 + .018 * (1 - k)) * front, rr * np.cos(th) * (1 + .05 * front)], 1))
    m = strip(rings); out = np.stack([np.sin(th), 0 * th, np.cos(th)], 1)
    m = facing(m, np.tile(out, (len(prof), 1)) * np.repeat([1, 1, 1, .2, -1, -1, -1], n)[:, None])
    return loose_piece(m, w_collar(m[0]), part)


def button(at, r):
    """A domed button with a raised rim."""
    f = lambda p: np.minimum(smax(length(p - at - V(0, 0, r * .9)) - r * 1.32, p[..., 2] - at[2] - .001, .001), smax(np.abs(np.hypot(p[..., 0] - at[0], p[..., 1] - at[1]) - r * .92) - .0011, np.abs(p[..., 2] - at[2] + .0008) - .0016, .0008))
    return surface(f, at - V(r + .004, r + .004, .010), at + V(r + .004, r + .004, .004), .0013, .30)


def dress():
    mesh = read_skier()
    cuts = [[JACKET, 0, 1, -.6, 1.495, 0, 9, .09], [JACKET, 0, 1, 0, 1.480, 0, 9, .078], [JACKET, 0, 1, 0, 1.504, 0, 9, .12]]  # the ski jacket's soft collar
    front = only(base_garment(mesh, JACKET, w_jacket), lambda q: sleeve_share(q) < .5)
    pieces = [stand(.098, 1.464, 1.530, .0022, COLLAR), stand(.0930, 1.470, 1.5335, .0012, LINER)]
    for y in np.linspace(1.395, .945, 5):
        at = V(0, y, .036 - on_cloth(front, V(0, y, .036)[None], V(0, 0, -1)[None])[0])
        pieces.append(rigid_piece(front, button(at - V(0, 0, .002), .0105), at, GOLD))
    write_costume('gakuran', mesh, [], pieces, [CARD, 'zip'], cuts)
