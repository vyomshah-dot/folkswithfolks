"""Packs CC0 Poly Haven scans into two texture-array sheets (game/textures3d.js).
   python3 tools/pack-textures.py <folder with NAME_d.jpg / NAME_n.jpg / NAME_a.jpg / NAME_h.jpg>"""
import sys, io, base64, json, numpy as np
from PIL import Image
D = sys.argv[1]; S = 512
LAYERS = [('plaster','damaged_plaster'),('concrete','concrete_wall_008'),('brick','brick_wall_10'),('tin','corrugated_iron_02'),('rooftile','clay_roof_tiles_02'),('wood','weathered_planks'),('asphalt','asphalt_02'),('paver','concrete_pavers_02'),('sand','coast_sand_01'),('grass','aerial_grass_rock'),('dirt','grass_path_2'),('bark','bark_brown_02'),('sheet','box_profile_metal_sheet'),('worn','concrete_floor_worn_001'),('plaster2','grey_plaster_02'),('stone','concrete_pavement')]
e = lambda im, q: 'data:image/webp;base64,' + (lambda b: (im.save(b, 'WEBP', quality=q), base64.b64encode(b.getvalue()).decode())[1])(io.BytesIO())
out = []
for k, n in LAYERS:
    d = np.asarray(Image.open(f'{D}/{n}_d.jpg').convert('RGB').resize((S, S), Image.LANCZOS)).astype(float); lin = (d / 255) ** 2.2
    # stored relative to its own average, so the model's paint colour stays in charge (0.5 = average)
    rel = lin / lin.mean((0, 1)) * .5; o = Image.fromarray((np.clip(rel, 0, 1) * 255).astype('uint8'))
    nm = np.asarray(Image.open(f'{D}/{n}_n.jpg').convert('RGB').resize((S, S), Image.LANCZOS)); a = np.asarray(Image.open(f'{D}/{n}_a.jpg').convert('RGB').resize((S, S), Image.LANCZOS))
    p = np.stack([nm[..., 0], nm[..., 1], (a[..., 1] * (a[..., 0] / 255.) ** .0).astype('uint8')], -1)
    h = np.asarray(Image.open(f'{D}/{n}_h.jpg').convert('L').resize((S, S), Image.LANCZOS)).astype(float); lo, hi = np.percentile(h, [1, 99]); h = Image.fromarray((np.clip((h - lo) / max(1, hi - lo), 0, 1) * 255).astype('uint8'))  # height, for parallax occlusion
    out.append({'k': k, 'h': e(h, 72), 'a': e(o, 80), 'b': e(Image.fromarray(p), 82), 'avg': [round(float(x), 4) for x in lin.mean((0, 1))]}); print(k, len(out[-1]['h']) // 1024, len(out[-1]['a']) // 1024, len(out[-1]['b']) // 1024, out[-1]['avg'])
open('game/textures3d.js', 'w').write('window.TEX3D=' + json.dumps(out, separators=(',', ':')) + ';\n')
