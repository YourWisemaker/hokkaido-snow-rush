"""Sews and bakes the costumes, src/assets/costume-<name>.bin, one after the other in a single Blender.
Run: Blender --factory-startup -b --python-exit-code 1 --python tools/blender/skier_wardrobe.py -- santa reindeer samurai haori
Cloth takes minutes to simulate, so it is kept in $SEWN (a folder) when that is set. Delete a file there to sew that piece again.
"""
import gc, importlib, os, pickle, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skier import sew_pants, w_pants

KEEP = os.environ.get('SEWN')


def sewn(name, sew, wf):
    """A finished garment, from the cache if it is there. Weight functions cannot be stored."""
    path = KEEP and os.path.join(KEEP, name + '.pkl')
    if path and os.path.exists(path):
        with open(path, 'rb') as f: return {**pickle.load(f), 'wf': wf}
    g = sew()
    if path:
        with open(path, 'wb') as f: pickle.dump({k: v for k, v in g.items() if k != 'wf'}, f)
    return g


for name in sys.argv[sys.argv.index('--') + 1:]:
    costume = importlib.import_module('skier_' + name)
    done = {}
    def get(piece):
        if piece not in done:
            sew, wf = costume.CLOTH[piece] if piece in costume.CLOTH else (lambda _: sew_pants(), w_pants)
            done[piece] = sewn(piece, lambda: sew(get), wf)
        return done[piece]
    costume.dress(*[get(piece) for piece in costume.CLOTH])
    done.clear(); gc.collect()
