"""Packs a rigged Iki character for the game: python tools/yuki/pack.py character.iki
Pictures become one WebP file, numbers are rounded, and what the game drives itself (motions, expressions, physics) is left out."""
import base64, io, json, math, pathlib, sys
import numpy as np
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parents[2] / 'src/yuki'
model = json.load(open(sys.argv[1]))
for key in ('expressions', 'motions', 'loops', 'physics', 'physicsChains', 'generator'):
    model.pop(key, None)

# The pieces are laid out again, 16 pixels apart: the game shrinks this picture, and closer neighbours would bleed into each other.
GAP, WIDTH = 16, 3920
sheets = [Image.open(io.BytesIO(base64.b64decode(t['source'].split(',')[1]))).convert('RGBA') for t in model['textures']]


def tidy_lashes():
    """Closed eyes are the open lash, bent. Its end by the nose is split and gets pulled into a spike.
    So closed eyes get their own copy, where that end runs along the curve of the rest and thins out to a point."""
    for part in [p for p in model['parts'] if p['id'].startswith(('lash_closed', 'lash_smile'))]:
        sheet, uv = sheets[part['texture']['index']], part['texture']['uv']
        x, y, w, h = (round(v) for v in (uv['x'] * sheet.width, uv['y'] * sheet.height, uv['width'] * sheet.width, uv['height'] * sheet.height))
        flip = part['id'].endswith('_L')  # now the nose is on the right
        old = np.array(sheet.crop((x, y, x + w, y + h)))[:, ::-1 if flip else 1].astype(float)
        ink = old[..., 3]
        good = np.arange(int(w * 0.3), int(w * 0.72))
        middle = np.array([(ink[:, c] @ np.arange(h)) / ink[:, c].sum() for c in good])
        thick = np.array([ink[:, c].sum() / 255 for c in good])
        curve, end = np.polyfit(good, middle, 2), good[-1]
        new = old.copy()
        for c in range(end, w):
            far = (c - end) / (w - 1 - end)
            size = max(0.05, thick[-6:].mean() * (1 - far ** 1.6))
            source = end - int(far * (w * 0.2))
            rows = middle[source - good[0]] + (np.arange(h) - min(np.polyval(curve, c), h - 3)) * thick[source - good[0]] / size
            for k in range(4):
                new[:, c, k] = np.interp(rows, np.arange(h), old[:, source, k], 0, 0) if k == 3 else np.interp(rows, np.arange(h), old[:, source, k])
        copy = Image.new('RGBA', sheet.size)
        copy.paste(Image.fromarray(new[:, ::-1 if flip else 1].round().astype('uint8')), (x, y))
        part['texture']['index'] = len(sheets)
        sheets.append(copy)
        points = np.array(part['mesh']['vertices']).reshape(-1, 2)
        inward = points[:, 0] * (-1 if flip else 1)  # 0.5 at the nose
        shut = next(k for k in part['warps'][0]['keyforms'] if k['value'] == 0)
        moved = np.array(shut['offsets']).reshape(-1, 2)
        sure = (inward > -0.2) & (inward < 0.22)
        bend = np.polyfit(inward[sure], moved[sure, 1], 2)
        moved[inward > 0.22, 1] = np.polyval(bend, inward[inward > 0.22])
        if 'closed' in part['id']:  # its mesh was cut around the old end: carry on from the last good column instead
            uvs = np.array(part['mesh']['uvs']).reshape(-1, 2)
            centre = lambda i: (y + np.polyval(curve, (inward[i] + 0.5) * w)) / sheet.height
            line = np.polyfit(inward[sure], points[sure, 1] + moved[sure, 1], 2)
            last = np.flatnonzero(points[:, 0] == points[sure][inward[sure].argmax(), 0])
            for px in np.unique(points[inward > 0.22, 0]):
                rows = np.flatnonzero(points[:, 0] == px)
                points[rows, 1] = points[last, 1]
                moved[rows, 1] = np.polyval(line, inward[rows]) - points[last, 1].mean()
                uvs[rows, 1] = uvs[last, 1] + centre(rows) - centre(last)
            part['mesh']['vertices'] = [float(v) for v in points.ravel()]
            part['mesh']['uvs'] = [float(v) for v in uvs.ravel()]
        shut['offsets'] = [float(v) for v in moved.ravel()]


tidy_lashes()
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
