"""Builds the Do Bhai cast from MakeHuman's CC0 body, clothes and skins.
    MH=<makehuman repo>/makehuman/data  PACK=<system assets pack>  python3 build_humans.py [name ...]
Writes ../game/humans.js : skinned meshes (16 bones, identity rest rotations) + one 1024 atlas each.
1 game unit = 2.1 metres."""
import numpy as np, os, sys, json, base64, io, re
from PIL import Image
MH, PACK = os.environ['MH'], os.environ['PACK']; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game', 'humans.js'); UNIT = 2.1

def load_obj(p):
    v, vt, f, ft, g, cur = [], [], [], [], [], ''
    for l in open(p, errors='ignore'):
        s = l.split()
        if not s: continue
        if s[0] == 'v': v.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt': vt.append([float(x) for x in s[1:3]])
        elif s[0] == 'g': cur = s[1] if len(s) > 1 else ''
        elif s[0] == 'f':
            a = [q.split('/') for q in s[1:]]; f.append([int(q[0]) - 1 for q in a]); ft.append([int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in a]); g.append(cur)
    return np.array(v), np.array(vt if vt else [[0, 0]]), f, ft, g
BV, BT, BF, BFT, BG = load_obj(f'{MH}/3dobjs/base.obj'); BG = np.array(BG)
def target(p):
    d = np.zeros_like(BV)
    for l in open(p):
        s = l.split()
        if len(s) == 4 and s[0][0] != '#': d[int(s[0])] = [float(x) for x in s[1:]]
    return d
SK = json.load(open(f'{MH}/rigs/default.mhskel')); WT = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']
BONES = ['hips', 'spine', 'chest', 'neck', 'head'] + [b + s for s in 'LR' for b in ('thigh', 'shin', 'foot', 'upper', 'fore', 'hand')]
PARENT = dict(hips=None, spine='hips', chest='spine', neck='chest', head='neck'); HEADJ = dict(hips='spine05', spine='spine03', chest='spine01', neck='neck01', head='head')
for s in 'LR':
    PARENT.update({f'thigh{s}': 'hips', f'shin{s}': f'thigh{s}', f'foot{s}': f'shin{s}', f'upper{s}': 'chest', f'fore{s}': f'upper{s}', f'hand{s}': f'fore{s}'})
    HEADJ.update({f'thigh{s}': f'upperleg01.{s}', f'shin{s}': f'lowerleg01.{s}', f'foot{s}': f'foot.{s}', f'upper{s}': f'upperarm01.{s}', f'fore{s}': f'lowerarm01.{s}', f'hand{s}': f'wrist.{s}'})
def bmap(n):
    s = n[-1] if n[-2:] in ('.L', '.R') else ''
    for pat, b in (('upperleg', 'thigh'), ('lowerleg', 'shin'), ('foot', 'foot'), ('toe', 'foot'), ('upperarm', 'upper'), ('lowerarm', 'fore'), ('wrist', 'hand'), ('finger', 'hand'), ('metacarpal', 'hand')):
        if n.startswith(pat): return b + s
    if n in ('root', 'spine05') or n.startswith('pelvis'): return 'hips'
    if n in ('spine04', 'spine03'): return 'spine'
    if n in ('spine02', 'spine01') or re.match('breast|clavicle|shoulder', n): return 'chest'
    return 'neck' if n.startswith('neck') else 'head'
BW = np.zeros((len(BV), len(BONES)))
for n, l in WT.items():
    j = BONES.index(bmap(n))
    for i, w in l: BW[int(i), j] += w
have = BW.sum(1) > 1e-6
if not have.all():   # helpers without weights borrow the nearest body vertex
    src = np.where(have)[0]
    for i in np.where(~have)[0]: BW[i] = BW[src[np.argmin(((BV[src] - BV[i]) ** 2).sum(1))]]
BW /= BW.sum(1, keepdims=True)

def shape(sex, age, eth, muscle='averagemuscle', weight='averageweight', wmix=1.0, scale=1.0):
    v = BV.copy(); M = f'{MH}/targets/macrodetails'
    for a, wa in age.items():
        for e, we in eth.items(): v += target(f'{M}/{e}-{sex}-{a}.target') * wa * we
        v += target(f'{M}/universal-{sex}-{a}-{muscle}-{weight}.target') * wa * wmix
        if wmix < 1: v += target(f'{M}/universal-{sex}-{a}-averagemuscle-averageweight.target') * wa * (1 - wmix)
    return v * scale
class Mesh:
    def __init__(s, v, w, uv, tri, slot): s.v, s.w, s.uv, s.tri, s.slot = v, w, uv, tri, slot
def tris(f, ft):
    a = []
    for q, t in zip(f, ft):
        for k in range(1, len(q) - 1): a.append([(q[0], t[0]), (q[k], t[k]), (q[k + 1], t[k + 1])])
    return a
def weld(V, W, VT, T, slot):
    key, idx, out = {}, [], []
    for t in T:
        r = []
        for vi, ti in t:
            k = (vi, ti)
            if k not in key: key[k] = len(idx); idx.append(k)
            r.append(key[k])
        out.append(r)
    vi = [k[0] for k in idx]; ti = [k[1] for k in idx]; return Mesh(V[vi], W[vi], VT[ti], np.array(out).reshape(-1, 3), slot)
def fit(body, path):
    """MakeHuman clothes fitting: every garment vertex rides three body vertices + a scaled offset."""
    sc, ref, dele, mode, obj = [1, 1, 1], [], set(), None, None
    for l in open(path, errors='ignore'):
        s = l.split()
        if not s or s[0][0] == '#': continue
        if s[0] in ('x_scale', 'y_scale', 'z_scale'): k = 'xyz'.index(s[0][0]); sc[k] = abs(body[int(s[1])][k] - body[int(s[2])][k]) / float(s[3])
        elif s[0] == 'obj_file': obj = s[1]
        elif s[0] == 'verts': mode = 'v'
        elif s[0] == 'delete_verts': mode = 'd'; s = s[1:]
        elif s[0][0].isalpha(): continue
        if mode == 'v' and s and s[0].isdigit():
            ref.append(([int(s[0])] * 3, [1, 0, 0], [0, 0, 0]) if len(s) == 1 else ([int(x) for x in s[:3]], [float(x) for x in s[3:6]], [float(x) for x in s[6:9]] if len(s) >= 9 else [0, 0, 0]))
        elif mode == 'd':
            i = 0
            while i < len(s):
                if s[i].isdigit():
                    if i + 2 < len(s) and s[i + 1] == '-': dele.update(range(int(s[i]), int(s[i + 2]) + 1)); i += 3
                    else: dele.add(int(s[i])); i += 1
                else: i += 1
    R = np.array([r[0] for r in ref]); K = np.array([r[1] for r in ref]); D = np.array([r[2] for r in ref]) * sc
    v = (body[R] * K[:, :, None]).sum(1) + D; w = (BW[R] * np.clip(K, 0, None)[:, :, None]).sum(1); w /= w.sum(1, keepdims=True)
    return v, w, R, dele, os.path.join(os.path.dirname(path), obj) if obj else None
def garment(body, path, slot):
    v, w, R, dele, obj = fit(body, path); _, vt, f, ft, _ = load_obj(obj); return weld(v, w, vt, tris(f, ft), slot), dele
def vnorm(v, t):
    n = np.zeros_like(v); a = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3): np.add.at(n, t[:, k], a)
    # smooth across uv seams
    key = np.round(v, 4); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); m = np.zeros((inv.max() + 1, 3)); np.add.at(m, inv, n); n = m[inv]; return n / np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))
def helper(body, group, keep, inflate, uvf, slot):
    F = [i for i in np.where(BG == group)[0] if keep(body[BF[i]].mean(0), BW[BF[i]].mean(0), BF[i])]
    if not F: return None
    T = tris([BF[i] for i in F], [BF[i] for i in F]); m = weld(body, BW, np.zeros((len(body), 2)), T, slot); m.v = m.v + vnorm(m.v, m.tri) * inflate; m.uv = uvf(m.v); return m

SLOT = dict(body=(0, 0, .5), cloth=(.5, 0, .5), fabric=(.5, .5, .5), hair=(0, .5, .25), shoes=(.25, .5, .25), eyes=(0, .75, .125), brow=(.125, .75, .125), hat=(.25, .75, .25))
def lum(a): return a[..., :3] @ [.3, .59, .11]
def to_mean(im, col, mix=1.0):
    a = np.asarray(im.convert('RGBA')).astype(float); m = a[..., 3] > 40; k = np.array(col) / np.maximum(1, a[m][:, :3].mean(0)); a[..., :3] = np.clip(a[..., :3] * (1 + (k - 1) * mix), 0, 255); return Image.fromarray(a.astype('uint8'))
def tint(im, col, gain=1.0):
    a = np.asarray(im.convert('RGBA')).astype(float); l = lum(a)[..., None] * gain; a[..., :3] = np.clip(l * np.array(col) / 255, 0, 255); return Image.fromarray(a.astype('uint8'))
SHIRT = None   # uv-space mask of everything that is not trousers, set while a character is being built
def shirt_mask(m, waist, size):
    from PIL import ImageDraw, ImageFilter
    par = list(range(len(m.v)))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    key = {}
    for i, v in enumerate(np.round(m.v, 3)):
        k = tuple(v); par[f(i)] = f(key.setdefault(k, i))
    for t in m.tri: par[f(t[0])] = f(t[1]); par[f(t[1])] = f(t[2])
    root = np.array([f(i) for i in range(len(m.v))]); im = Image.new('L', size); d = ImageDraw.Draw(im)
    top = {r: m.v[root == r, 1].min() > waist * .62 or m.v[root == r, 1].mean() > waist * 1.02 for r in np.unique(root)}
    for t in m.tri:
        if top[root[t[0]]]: d.polygon([(m.uv[i][0] % 1.0001 * size[0], (1 - m.uv[i][1] % 1.0001) * size[1]) for i in t], fill=255)
    return im.filter(ImageFilter.MaxFilter(9))
def split_tint(im, top, legs=None):
    """recolour the shirt and the denim separately; prints and logos on the shirt are smoothed away"""
    from PIL import ImageFilter
    a = np.asarray(im.convert('RGBA')).astype(float); r, b = a[..., 0], a[..., 2]; l = lum(a); mx, mn = a[..., :3].max(-1), a[..., :3].min(-1); sat = (mx - mn) / np.maximum(1, mx); H = a.shape[0]
    denim = np.asarray(SHIRT.resize(im.size)) < 128 if SHIRT is not None else l < 0; k = 9
    if legs is None or top is None: return im
    o = a.copy(); t = ~denim; q = np.where(t, l, np.median(l[t])); q = np.asarray(Image.fromarray(q.astype('uint8')).filter(ImageFilter.GaussianBlur(H / 26))).astype(float)
    q = np.clip(q / max(30, np.percentile(q[t], 60)), .55, 1.18); rng = np.random.RandomState(1); q *= 1 + rng.normal(0, .025, q.shape)
    o[t, :3] = np.clip(q[t][:, None] * np.array(top), 0, 255); o[denim, :3] = np.clip((l[denim] / max(40, np.percentile(l[denim], 85)))[:, None] * np.array(legs), 0, 255)
    return Image.fromarray(o.astype('uint8'))
def diffuse(path):
    d = os.path.dirname(path)
    for l in open(path.replace('.mhclo', '.mhmat')) if os.path.exists(path.replace('.mhclo', '.mhmat')) else []:
        if l.startswith('diffuseTexture'): return Image.open(os.path.join(d, os.path.basename(l.split()[-1]))).convert('RGBA')
    return Image.open([os.path.join(d, x) for x in sorted(os.listdir(d)) if 'diff' in x and x.endswith('.png')][0]).convert('RGBA')
def fabric(kind, c1, c2):
    rng = np.random.RandomState(3); a = np.zeros((512, 512, 4)); a[..., 3] = 255; base = np.array(c1, float); weave = 1 + .05 * np.sin(np.arange(512) * 1.7)[None, :] * np.sin(np.arange(512) * 1.7)[:, None]
    folds = 1 + .11 * np.sin(np.arange(512) / 512 * 2 * np.pi * 14)[None, :] + .05 * np.sin(np.arange(512) / 512 * 2 * np.pi * 37 + 1)[None, :]; k = (weave * folds * (1 + rng.normal(0, .02, (512, 512))))[..., None]; a[..., :3] = np.clip(base * k, 0, 255)
    if kind == 'saree':
        g = np.array(c2, float); a[478:512, :, :3] = g * k[478:512]; a[466:470, :, :3] = g * .9; yy, xx = np.mgrid[0:512, 0:512]; dots = (((xx % 32) - 16) ** 2 + ((yy % 32) - 16) ** 2 < 7) & (yy < 460); a[dots, :3] = g
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def cyl_uv(y0, y1):
    def f(v): return np.stack([(np.arctan2(v[:, 0], v[:, 2]) / (2 * np.pi) + .5), np.clip((v[:, 1] - y0) / (y1 - y0), 0, 1)], 1)
    return f
def lathe(prof, cx, cz, seg=20, squash=1.0):
    """hat / cap from a (radius, y) profile"""
    v, t = [], []
    for r, y in prof:
        for i in range(seg): a = i / seg * 2 * np.pi; v.append([cx + np.sin(a) * r, y, cz + np.cos(a) * r * squash])
    for j in range(len(prof) - 1):
        for i in range(seg): a, b = j * seg + i, j * seg + (i + 1) % seg; t += [[a, b, a + seg], [b, b + seg, a + seg]]
    return np.array(v), np.array(t)

IND = {'caucasian': .5, 'asian': .25, 'african': .25}; BROWN, DARK, WHEAT = (150, 104, 76), (118, 78, 56), (172, 124, 94)
C, HR = lambda n: f'{PACK}/clothes/{n}/{n}.mhclo', lambda n: f'{PACK}/hair/{n}/{n}.mhclo'
CAST = {
  'arjun':     dict(sex='male', age={'child': .42, 'young': .58}, h=1.66, skin=('young_caucasian_male', BROWN), cloth='male_casualsuit06', rec=lambda i: split_tint(i, (156, 52, 38), (70, 80, 104)), hair='short02', weight='minweight', wmix=.55, hero=1),
  'kabir':     dict(sex='male', age={'child': .82, 'baby': .18}, h=1.31, skin=('young_caucasian_male', WHEAT), cloth='male_casualsuit04', rec=lambda i: split_tint(i, (204, 150, 48), (118, 98, 74)), hair='short01', weight='minweight', wmix=.4, hero=1, bag=(46, 96, 168)),
  'havaldar':  dict(sex='male', age={'young': .55, 'old': .45}, h=1.74, skin=('middleage_caucasian_male', DARK), cloth='male_casualsuit01', rec=lambda i: tint(i, (205, 172, 118), 2.0), hair='short04', shoes='shoes03', weight='maxweight', wmix=.4, cap='police', brow='eyebrow010'),
  'pakya':     dict(sex='male', age={'young': 1}, h=1.76, skin=('young_caucasian_male', BROWN), cloth='male_casualsuit05', rec=lambda i: split_tint(i, (52, 48, 52), (48, 56, 78)), hair='short03', shoes='shoes05', brow='eyebrow010'),
  'office':    dict(sex='male', age={'young': .8, 'old': .2}, h=1.72, skin=('young_caucasian_male', WHEAT), cloth='male_casualsuit03', rec=lambda i: split_tint(i, (188, 208, 228), (58, 56, 62)), hair='short04', shoes='shoes04'),
  'saree':     dict(sex='female', age={'young': .75, 'old': .25}, h=1.57, skin=('middleage_caucasian_female', BROWN), hair='braid01', drape='saree', c=((168, 40, 96), (222, 172, 60)), blouse=(92, 26, 64)),
  'dabbawala': dict(sex='male', age={'young': .4, 'old': .6}, h=1.68, skin=('middleage_caucasian_male', DARK), hair='short04', drape='kurta', c=((232, 228, 216), None), cap='gandhi', shoes='shoes01'),
  'kid':       dict(sex='male', age={'child': .72, 'baby': .28}, h=1.2, skin=('young_caucasian_male', DARK), cloth='male_casualsuit04', rec=lambda i: split_tint(i, (70, 142, 98), (96, 84, 70)), hair='short03', weight='minweight', wmix=.35),
  'tourist':   dict(sex='male', age={'young': 1}, h=1.82, skin=('young_caucasian_male2', (214, 166, 142)), eth={'caucasian': 1}, cloth='male_casualsuit06', rec=lambda i: split_tint(i, (222, 120, 70), (150, 140, 116)), hair='short02', haircol=(150, 104, 58), shoes='shoes06', hat='fedora01'),
  'boss':      dict(sex='male', age={'young': .3, 'old': .7}, h=1.72, skin=('old_caucasian_male', WHEAT), hair='short02', haircol=(150, 148, 144), drape='kurta', c=((240, 236, 226), None), vest=(44, 42, 48), shoes='shoes04', weight='maxweight', wmix=.5),
  'bashir':    dict(sex='male', age={'young': .2, 'old': .8}, h=1.7, skin=('old_caucasian_male', BROWN), hair='short02', haircol=(168, 164, 158), drape='kurta', c=((128, 150, 168), None), vest=(84, 66, 48), shoes='shoes01', weight='maxweight', wmix=.35),
  'reporter':  dict(sex='female', age={'young': 1}, h=1.62, skin=('young_caucasian_female', WHEAT), cloth='female_casualsuit01', rec=lambda i: split_tint(i, (48, 138, 132), (60, 68, 92)), hair='ponytail01', shoes='shoes05', bag=(190, 138, 62)),
}
def build(name, c=None):
    c = c or CAST[name]
    body = shape(c['sex'], c['age'], c.get('eth', IND), weight=c.get('weight', 'averageweight'), wmix=c.get('wmix', 1)); real = np.arange(13380); y0 = body[real, 1].min(); body[:, 1] -= y0; k = c['h'] * 10 / body[real, 1].max(); body *= k
    J = {n: body[SK['joints'][SK['bones'][HEADJ[n]]['head']]].mean(0) for n in BONES}; parts, dele, tex = [], set(), {}
    waist, knee, sh = J['spine'][1], J['shinL'][1], J['upperL'][1]; bi = {b: i for i, b in enumerate(BONES)}; hand = lambda w: w[bi['handL']] + w[bi['handR']]; fore = lambda w: w[bi['foreL']] + w[bi['foreR']]; upper = lambda w: w[bi['upperL']] + w[bi['upperR']]; leg = lambda w: sum(w[bi[b + s]] for b in ('thigh', 'shin', 'foot') for s in 'LR'); head = lambda w: w[bi['head']] + w[bi['neck']]
    if 'cloth' in c: g, d = garment(body, C(c['cloth']), 'cloth'); parts.append(g); dele |= d; globals()['SHIRT'] = shirt_mask(g, waist, (512, 512)); tex['cloth'] = c['rec'](diffuse(C(c['cloth'])))
    if 'drape' in c:
        tex['fabric'] = fabric(c['drape'], *c['c']); ankle = J['footL'][1]
        if c['drape'] == 'kurta':
            parts.append(helper(body, 'helper-tights', lambda p, w, f: hand(w) < .35 and head(w) < .5 and leg(w) < .55 and p[1] > waist - 1.2, .16, cyl_uv(0, sh + 1), 'fabric')); parts.append(helper(body, 'helper-skirt', lambda p, w, f: p[1] > knee - .15, .1, cyl_uv(0, sh + 1), 'fabric')); parts.append(helper(body, 'helper-tights', lambda p, w, f: leg(w) > .3 and p[1] < knee + 2.2 and p[1] > ankle + .15, .3, cyl_uv(0, sh + 1), 'fabric'))
        else:
            parts.append(helper(body, 'helper-skirt', lambda p, w, f: True, .06, lambda v: np.stack([np.arctan2(v[:, 0], v[:, 2]) / (2 * np.pi) + .5, np.clip((v[:, 1] - v[:, 1].min()) / (sh + 2), 0, 1)], 1), 'fabric')); tex['cloth'] = fabric('kurta', c['blouse'], None); parts.append(helper(body, 'helper-tights', lambda p, w, f: head(w) < .4 and fore(w) < .1 and hand(w) < .1 and leg(w) < .5 and p[1] > waist - .6 and abs(p[0]) < J['upperL'][0] * 1.75, .07, cyl_uv(0, sh + 1), 'cloth'))
            a = np.array([.62, .78]); a /= np.linalg.norm(a); mid = (waist + sh) / 2 + .1; band = lambda p, wd: abs((p[0] * a[0] * (1 if p[2] > J['chest'][2] else 1) * -1 + (p[1] - mid) * a[1])) < wd; parts.append(helper(body, 'helper-tights', lambda p, w, f: head(w) < .5 and fore(w) < .05 and leg(w) < .4 and p[1] > waist - 1 and band(p, .95), .2, lambda v: np.stack([(v[:, 0] * .15) % 1, np.clip(.2 + v[:, 1] * .04, .12, .9)], 1), 'fabric'))
            sk = parts[-3]; lo = sk.v[:, 1].min(); m = sk.v[:, 1] < knee; sk.v[m, 1] = knee - (knee - sk.v[m, 1]) * (knee - .22) / (knee - lo)
        dele |= {i for i in range(13380) if hand(BW[i]) < .3 and head(BW[i]) < .35 and ((body[i, 1] > ankle + .5) if c['drape'] == 'kurta' else ((body[i, 1] < waist and body[i, 1] > ankle) or (fore(BW[i]) + upper(BW[i]) < .5 and body[i, 1] < sh - .25 and body[i, 1] > waist)))}
        if 'vest' in c: tex['cloth'] = fabric('kurta', c['vest'], None); parts.append(helper(body, 'helper-tights', lambda p, w, f: head(w) < .3 and upper(w) < .35 and fore(w) < .05 and leg(w) < .5 and p[1] > waist - 1 and not (p[2] > J['chest'][2] + .3 and abs(p[0]) < .22), .27, cyl_uv(0, sh + 1), 'cloth'))
    if 'shoes' in c: g, d = garment(body, C(c['shoes']), 'shoes'); parts.append(g); dele |= d; tex['shoes'] = diffuse(C(c['shoes']))
    g, _ = garment(body, HR(c['hair']), 'hair'); parts.append(g); tex['hair'] = to_mean(diffuse(HR(c['hair'])), c.get('haircol', (30, 24, 22)))
    if 'hat' in c: g, _ = garment(body, C(c['hat']), 'hat'); parts.append(g); tex['hat'] = tint(diffuse(C(c['hat'])), (216, 200, 164), 1.7)
    g, _ = garment(body, f'{PACK}/eyes/low-poly/low-poly.mhclo', 'eyes'); parts.append(g); tex['eyes'] = Image.open(f'{PACK}/eyes/materials/brown_eye.png').convert('RGBA')
    b = c.get('brow', 'eyebrow001'); g, _ = garment(body, f'{PACK}/eyebrows/{b}/{b}.mhclo', 'brow'); parts.append(g); tex['brow'] = to_mean(diffuse(f'{PACK}/eyebrows/{b}/{b}.mhclo'), (26, 20, 18))
    hd = body[[i for i in range(13380) if BW[i, bi['head']] > .9]]; top, cx, cz, rad = hd[:, 1].max(), 0, (hd[hd[:, 1] > hd[:, 1].max() - .8][:, 2].min() + hd[hd[:, 1] > hd[:, 1].max() - .8][:, 2].max()) / 2, (hd[hd[:, 1] > hd[:, 1].max() - .8][:, 0].max())
    W1 = lambda n, b: np.eye(len(BONES))[[bi[b]] * n]
    if 'cap' in c:
        r = rad * 1.22; prof = [(r * 1.0, top - .72), (r * 1.03, top - .3), (r * 1.3, top + .12), (r * 1.28, top + .2), (0.01, top + .27)] if c['cap'] == 'police' else [(r * 1.0, top - .62), (r * .92, top + .28), (r * .5, top + .3), (0.01, top + .22)]
        v, t = lathe(prof, cx, cz, 24, 1.22 if c['cap'] == 'gandhi' else 1.18); parts.append(Mesh(v, W1(len(v), 'head'), np.stack([np.full(len(v), .25), np.clip((v[:, 1] - top + .72) / 1.0, .02, .98)], 1), t, 'hat')); im = Image.new('RGBA', (256, 256), (192, 158, 104, 255) if c['cap'] == 'police' else (240, 238, 230, 255))
        if c['cap'] == 'police':
            im.paste((28, 44, 92, 255), (0, 150, 256, 256)); im.paste((18, 16, 16, 255), (128, 0, 256, 256)); a = np.linspace(-1.05, 1.05, 9); P = [[np.sin(q) * r * 1.02, top - .6, cz + np.cos(q) * r * 1.2] for q in a] + [[np.sin(q) * r * 1.12, top - .82, cz + np.cos(q) * r * 1.2 + .52 * np.cos(q)] for q in a]; T = []
            for i in range(8): T += [[i, i + 1, i + 9], [i + 1, i + 10, i + 9]]
            parts.append(Mesh(np.array(P), W1(18, 'head'), np.full((18, 2), .75), np.array(T), 'hat'))
        tex['hat'] = im
    if 'bag' in c:   # a soft-cornered school bag on the back
        back = body[[i for i in range(13380) if BW[i, bi['chest']] > .5], 2].min(); y1, y0b = sh - .1, waist - .1; w2 = J['upperL'][0] * .92; n = 14; v, t = [], []
        for j, (s, zz) in enumerate([(.0, .02), (.86, 0), (1, .35), (1, .8), (.84, 1.12), (0, 1.16)]):
            for i in range(n):
                a = i / n * 2 * np.pi; ex = lambda q: np.sign(q) * abs(q) ** .45; v.append([ex(np.cos(a)) * w2 * s, (y0b + y1) / 2 + ex(np.sin(a)) * (y1 - y0b) / 2 * s, back - zz])
            if j:
                for i in range(n): p, q = (j - 1) * n + i, (j - 1) * n + (i + 1) % n; t += [[p, p + n, q], [q, p + n, q + n]]
        v = np.array(v); parts.append(Mesh(v, W1(len(v), 'chest'), np.stack([(v[:, 0] / w2 * .45 + .5), (v[:, 1] - y0b) / (y1 - y0b)], 1), np.array(t), 'hat')); im = np.array(fabric('kurta', c['bag'], None).resize((256, 256))); im[118:126] = im[118:126] * .5; im[150:226, 60:196, :3] = im[150:226, 60:196, :3] * .82; im[..., 3] = 255; tex['hat'] = Image.fromarray(im)
        for sgn in (-1, 1): m = helper(body, 'helper-tights', lambda p, w, f: head(w) < .3 and upper(w) < .5 and p[1] > waist + .4 and abs(p[0] * sgn - J['upperL'][0] * .62) < .22, .24, lambda v: np.full((len(v), 2), .5), 'hat'); m and parts.append(m)
    prox = f'{PACK}/proxymeshes/male_generic/male_generic.proxy' if c.get('hero') else f"{PACK}/proxymeshes/{'male1591/male1591' if c['sex'] == 'male' else 'female1605/female1605'}.proxy"
    v, w, R, _, obj = fit(body, prox); _, vt, f, ft, _ = load_obj(obj or prox.replace('.proxy', '.obj')); gone = np.array([all(int(q) in dele for q in r) for r in R]); keep = [i for i, q in enumerate(f) if not all(gone[x] for x in q)]; parts.insert(0, weld(v, w, vt, tris([f[i] for i in keep], [ft[i] for i in keep]), 'body')); sk = f"{PACK}/skins/{c['skin'][0]}"; tex['body'] = to_mean(Image.open([f'{sk}/{x}' for x in sorted(os.listdir(sk)) if x.endswith('.png') and 'diff' in x][0]), c['skin'][1])
    atlas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    for s, im in tex.items():
        x, y, z = SLOT[s]; im = im.resize((int(z * 1024),) * 2, Image.LANCZOS)
        if s not in ('hair', 'brow', 'hat'): im.putalpha(255)
        else:  # bleed colour under transparent texels so edges do not go black
            a = np.array(im).astype(float); m = a[..., 3] > 30; a[~m, :3] = a[m][:, :3].mean(0) if m.any() else 0; im = Image.fromarray(a.astype('uint8'))
        atlas.paste(im, (int(x * 1024), int(y * 1024)))
    P, W, U, T, off = [], [], [], [], 0
    for m in [p for p in parts if p is not None and len(p.tri)]:
        x, y, z = SLOT[m.slot]; uv = m.uv.copy(); big = (uv < -.001) | (uv > 1.001); uv[big] = uv[big] % 1; uv = np.clip(uv, .004, .996); P.append(m.v); W.append(m.w); U.append(np.stack([x + uv[:, 0] * z, y + (1 - uv[:, 1]) * z], 1)); T.append(m.tri + off); off += len(m.v)
    P, W, U, T = map(np.concatenate, (P, W, U, T)); N = vnorm(P, T); P = P / 10 / UNIT; o = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o, 1); w4 /= w4.sum(1, keepdims=True); w8 = np.round(w4 * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    buf = io.BytesIO(); atlas.save(buf, 'WEBP', quality=86 if c.get('hero') else 78, alpha_quality=90); e = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode(); lo, hi = P.min(0), P.max(0)
    print(name, 'verts', len(P), 'tris', len(T), 'height %.2f m' % (P[:, 1].max() * UNIT), 'atlas', buf.tell() // 1024, 'KB', flush=True)
    return dict(h=round(float(c['h'] / UNIT), 4), lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), p=e((P - lo) / (hi - lo) * 65535, '<u2'), n=e(np.clip(N * 127, -127, 127), 'i1'), u=e(U * 65535, '<u2'), si=e(o, 'u1'), sw=e(w8, 'u1'), i=e(T, '<u4'), bones=[[b, BONES.index(PARENT[b]) if PARENT[b] else -1, *(J[b] / 10 / UNIT).round(5).tolist()] for b in BONES], tex='data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode())
if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    names = sys.argv[1:] or list(CAST)
    old = json.loads(open(OUT).read()[14:-2]) if os.path.exists(OUT) and sys.argv[1:] else {}
    with ProcessPoolExecutor(4) as ex:
        for n, r in zip(names, ex.map(build, names, [None] * len(names))): old[n] = r
    open(OUT, 'w').write('window.HUMANS=' + json.dumps(old, separators=(',', ':')) + ';\n'); print(os.path.getsize(OUT) // 1024, 'KB')
