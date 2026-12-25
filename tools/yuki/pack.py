"""Packs a rigged Iki character for the game: python tools/yuki/pack.py character.iki
Pictures become one WebP file, numbers are rounded, and what the game drives itself (motions, expressions, physics) is left out."""
import base64, io, json, math, pathlib, sys
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parents[2] / 'src/yuki'
model = json.load(open(sys.argv[1]))
for key in ('expressions', 'motions', 'loops', 'physics', 'physicsChains', 'generator'):
    model.pop(key, None)

# The pieces are laid out again, 16 pixels apart: the game shrinks this picture, and closer neighbours would bleed into each other.
GAP, WIDTH = 16, 3920
sheets = [Image.open(io.BytesIO(base64.b64decode(t['source'].split(',')[1]))).convert('RGBA') for t in model['textures']]
pieces = {}
for part in model['parts']:
    t = part['texture']
    w, h = sheets[t['index']].size
    uv = t['uv']
    left, top = uv['x'] * w, uv['y'] * h
    box = (math.floor(left), math.floor(top), math.ceil(left + uv['width'] * w), math.ceil(top + uv['height'] * h))
    pieces.setdefault((t['index'], box), []).append((part, left - box[0], top - box[1], uv['width'] * w, uv['height'] * h))
x = y = GAP
shelf, places = 0, {}
for key in sorted(pieces, key=lambda k: k[1][1] - k[1][3]):  # tallest first
    w, h = key[1][2] - key[1][0], key[1][3] - key[1][1]
    if x + w + GAP > WIDTH:
        x, y, shelf = GAP, y + shelf + GAP, 0
    places[key] = (x, y)
    x, shelf = x + w + GAP, max(shelf, h)
height = y + shelf + GAP
atlas = Image.new('RGBA', (WIDTH, height))
for key, (px, py) in places.items():
    atlas.paste(sheets[key[0]].crop(key[1]), (px, py))
    for part, dx, dy, w, h in pieces[key]:
        part['texture'] = {'index': 0, 'uv': {'x': (px + dx) / WIDTH, 'y': (py + dy) / height, 'width': w / WIDTH, 'height': h / height}}
        old, uvs = sheets[key[0]].size, part['mesh']['uvs']  # the mesh points at the whole picture too
        uvs[0::2] = [(u * old[0] - key[1][0] + px) / WIDTH for u in uvs[0::2]]
        uvs[1::2] = [(v * old[1] - key[1][1] + py) / height for v in uvs[1::2]]
atlas.save(OUT / 'yuki.webp', quality=90, alpha_quality=100, method=6)
model['textures'] = [{'source': 'yuki.webp'}]
print('picture', atlas.size)


def short(v):
    if isinstance(v, float):
        return round(v, 5)  # mesh points run from -0.5 to 0.5: this is a hundredth of a pixel
    if isinstance(v, list):
        return [short(x) for x in v]
    if isinstance(v, dict):
        return {k: short(x) for k, x in v.items()}
    return v


for key in ('parts', 'deformers'):
    model[key] = short(model[key])
(OUT / 'yuki.json').write_text(json.dumps(model, separators=(',', ':')))
