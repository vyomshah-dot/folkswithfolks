"""Do Bhai asset builder. Run headless:
    blender -b -P do-bhai/blender/assets.py -- [group ...]
Groups: tiles buildings stalls props vehicles chars items   (default: all)
Outputs:
    do-bhai/game/assets/<name>.png (+ _n.png night light pass), manifest.js
    do-bhai/art/models/<name>.glb, do-bhai/art/do_bhai_<group>.blend
"""
import bpy, sys, os, math, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
if os.environ.get('EXPORT_ONLY') == '1':
    lib.DETAIL = False   # plain Principled colours survive glTF export (node-graph grime does not)

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SPR = os.path.join(ROOT, 'game', 'assets')
GLB = os.path.join(ROOT, 'art', 'models')
os.makedirs(SPR, exist_ok=True); os.makedirs(GLB, exist_ok=True)
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GROUPS = argv or ['tiles', 'buildings', 'stalls', 'props', 'vehicles', 'chars', 'items']
ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None

# ------------------------------------------------------------------ palette
for n, c, *rest in [
    ('asphalt', '#38373b', .9), ('asphalt2', '#2f2e32', .9), ('paint', '#ece6d2', .7), ('paintY', '#e9b72c', .7),
    ('paver', '#b8a586', .95), ('paver2', '#a9967a', .95), ('kerb', '#d8d2c4', .9), ('kerbB', '#2a2a2a', .9),
    ('prom', '#d9ccb0', .9), ('sand', '#e2c992', 1), ('sand2', '#d4b97f', 1), ('water', '#1f6688', .15),
    ('foam', '#e8f2f4', .6), ('plat', '#a7a096', .9), ('platY', '#e8c22a', .7), ('ballast', '#6b6258', 1),
    ('sleeper', '#4b3a2c', .9), ('rail', '#b8b8bc', .3, 0, 1), ('grass', '#6f8f43', 1), ('grass2', '#5f7f38', 1),
    ('dirt', '#8a6a48', 1), ('dirt2', '#7a5c3c', 1), ('court', '#9b8f7c', .95),
    # buildings
    ('cream', '#e6d6b2', .85), ('creamD', '#cdb98f', .85), ('deco_pink', '#e0a89a', .85), ('deco_mint', '#a9cdb8', .85),
    ('deco_yel', '#e6c27a', .85), ('stone', '#cfb98a', .9), ('stoneD', '#a98f62', .9), ('chawl_blue', '#8fb1c4', .9),
    ('chawl_grn', '#9fb98a', .9), ('stain', '#6e6a5a', 1), ('concrete', '#9a9890', .95), ('concreteD', '#7e7c74', .95),
    ('glass', '#3d6f93', .08, 0, .6), ('glassD', '#203a52', .1, 0, .5), ('win', '#2a3340', .3), ('frame', '#efe9dc', .7),
    ('wood', '#7b4f2c', .8), ('woodD', '#4e3018', .8), ('rust', '#8a4b2a', .9), ('tin', '#8d8f93', .5, 0, .6),
    ('tileroof', '#a9472e', .8), ('black', '#1c1c1e', .6), ('white', '#f2efe8', .7), ('steel', '#c3c6ca', .3, 0, .9),
    ('sintex', '#1f2a24', .6), ('ac', '#e4e4e0', .6), ('rail_iron', '#3a3c40', .5, 0, .6),
    ('shutter', '#7f8a8f', .5, 0, .5), ('shutterB', '#2f6db5', .6), ('shutterR', '#b8322a', .6), ('shutterG', '#2f8f5f', .6),
    ('signR', '#c0262d', .5), ('signY', '#f2c418', .5), ('signB', '#1f4fa0', .5), ('signG', '#1f7a4a', .5), ('signTxt', '#fff7e0', .5),
    ('signBlk', '#141414', .5), ('saffron', '#f08a1c', .7), ('tarp', '#2f6db5', .6), ('tarpO', '#d8692a', .6),
    ('bamboo', '#b8955a', .8), ('netG', '#2e7d4f', .9), ('brick', '#a5482f', .95), ('cement', '#bdb6a6', 1),
    ('clothR', '#d0342c', .9), ('clothY', '#f0c330', .9), ('clothB', '#2a5db0', .9), ('clothP', '#c64b9a', .9), ('clothG', '#3c9a5f', .9),
    ('marigold', '#f29a16', .9), ('marigoldY', '#f6c624', .9), ('leaf', '#3f7a32', .9), ('leaf2', '#4f8f3a', .9),
    ('gulmohar', '#e2452a', .9), ('trunk', '#5a4030', .9), ('clock', '#f6f2e4', .5),
    ('bulb', '#ffd27a', .4, 12, 0, '#ffc060'), ('winlit', '#ffd98a', .4, 4.5, 0, '#ffc870'),
    ('neonR', '#ff4040', .4, 6, 0, '#ff3030'), ('neonB', '#40a0ff', .4, 6, 0, '#3090ff'),
    ('lampR', '#ff3b30', .3, 10), ('lampG', '#3ddc6a', .3, 10), ('lampA', '#ffb020', .3, 10), ('lampOff', '#2a2a2a', .4),
    # vehicles
    ('taxiY', '#f2c418', .35), ('taxiB', '#151515', .35), ('autoG', '#2e7d3a', .4), ('autoY', '#f2c418', .4),
    ('busR', '#b3241f', .4), ('busC', '#e9e2d0', .5), ('carW', '#e8e8e6', .25), ('carS', '#8a96a6', .25), ('tyre', '#161616', .8),
    ('chrome', '#d8d8d8', .15, 0, 1), ('headl', '#fff4d0', .2, 2), ('trainM', '#7b1e2b', .45), ('trainY', '#f0c43a', .45),
    ('trainG', '#9aa0a6', .5, 0, .4),
    # people
    ('skin', '#8a5a3c', .6), ('skinL', '#a8714c', .6), ('hairB', '#140e0a', .7), ('eye', '#0c0806', .3),
    ('shirtA', '#c8452c', .9), ('pantsA', '#3b3a52', .9), ('shirtK', '#e8b53a', .9), ('shortsK', '#5a4632', .9),
    ('bagK', '#2f6db5', .8), ('khaki', '#c2a066', .9), ('khakiD', '#8f7446', .9), ('capBlue', '#1f3f7a', .7),
    ('belt', '#3a2a1a', .6), ('pakyaS', '#1d1d22', .8), ('jeans', '#3c5578', .9), ('gold', '#e8b830', .25, 0, 1),
    ('whiteK', '#f0ece2', .9), ('saree', '#b0306a', .7), ('sareeB', '#e8b53a', .7), ('officeS', '#cfe0f0', .8),
    ('officeP', '#2c2c34', .8), ('tie', '#7a1e2a', .7), ('tourS', '#e86a3a', .9), ('hatS', '#e8d8a8', .9),
    ('kidS', '#3c9a5f', .9), ('chappal', '#5a3a22', .8), ('lathi', '#8a6a3a', .8),
]:
    defmat(n, c, *rest)

MANIFEST_PATH = os.path.join(SPR, 'manifest.json')
manifest = json.load(open(MANIFEST_PATH)) if os.path.exists(MANIFEST_PATH) else {}
R = random.Random(7)
ALL_ROOTS = []


def want(name):
    return ONLY is None or name in ONLY


EXPORT_ONLY = os.environ.get('EXPORT_ONLY') == '1'
RT = os.path.join(ROOT, 'game', 'models3d'); os.makedirs(RT, exist_ok=True)


def finish(c, name, glb=True, **kw):
    if EXPORT_ONLY:   # real-time GLBs for the 3D cameras: no render, no baked bevels
        if glb:
            bpy.ops.object.select_all(action='DESELECT')
            for o in c.all_objects:
                o.select_set(True)
            bpy.ops.export_scene.gltf(filepath=os.path.join(RT, name + '.glb'), use_selection=True, export_apply=False,
                                      export_texcoords=False, export_normals=True, export_extras=False, export_cameras=False, export_lights=False)
        for o in c.all_objects:
            o.hide_render = True
        return
    if 'samples' in kw: kw['samples'] = int(kw['samples'] * 1.5)
    render_coll(c, name, SPR, manifest, **kw)
    if glb:
        bpy.ops.object.select_all(action='DESELECT')
        for o in c.all_objects:
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(GLB, name + '.glb'), use_selection=True, export_apply=True)
    for o in c.all_objects:
        o.hide_render = True
    json.dump(manifest, open(MANIFEST_PATH, 'w'), indent=0)


# ================================================================== TILES
def tile_base(b, m, m2=None, h=0.06):
    b.box(0, 0, -h, 1, 1, 0, m)


def build_tiles():
    defs = {}

    def road(b):
        tile_base(b, 'asphalt')
        for i in range(6):
            x, y = R.random() * .8 + .1, R.random() * .8 + .1
            b.box(x, y, 0, x + .12, y + .05, .002, 'asphalt2')
    defs['t_road'] = road

    def road_dx(b):
        road(b); b.box(.15, .47, 0, .6, .53, .004, 'paint')
    defs['t_road_dx'] = road_dx

    def road_dy(b):
        road(b); b.box(.47, .15, 0, .53, .6, .004, 'paint')
    defs['t_road_dy'] = road_dy

    def zebra_x(b):  # stripes for crossing a road that runs along x
        road(b)
        for i in range(4):
            b.box(.06 + i * .25, .08, 0, .18 + i * .25, .92, .004, 'paint')
    defs['t_zebra_x'] = zebra_x

    def zebra_y(b):
        road(b)
        for i in range(4):
            b.box(.08, .06 + i * .25, 0, .92, .18 + i * .25, .004, 'paint')
    defs['t_zebra_y'] = zebra_y

    def foot(b):
        b.box(0, 0, -.06, 1, 1, .05, 'kerb')
        for i in range(4):
            for j in range(4):
                b.box(i * .25 + .01, j * .25 + .01, .05, i * .25 + .24, j * .25 + .24, .06 + R.random() * .006, R.choice(['paver', 'paver', 'paver2']))
    defs['t_foot'] = foot

    def prom(b):
        b.box(0, 0, -.06, 1, 1, .04, 'prom')
        for i in range(2):
            for j in range(2):
                b.box(i * .5 + .01, j * .5 + .01, .04, i * .5 + .49, j * .5 + .49, .045, R.choice(['prom', 'kerb']))
    defs['t_prom'] = prom

    def sand(b):
        b.box(0, 0, -.06, 1, 1, 0, 'sand')
        for i in range(8):
            x, y = R.random() * .85, R.random() * .85
            b.box(x, y, 0, x + .14, y + .1, .01, 'sand2')
    defs['t_sand'] = sand

    def water(b):
        b.box(0, 0, -.12, 1, 1, -.04, 'water')
        for i in range(3):
            y = R.random() * .8 + .1
            b.box(R.random() * .4, y, -.04, .5 + R.random() * .4, y + .02, -.035, 'foam')
    defs['t_water'] = water

    def plat(b):
        b.box(0, 0, -.06, 1, 1, .22, 'plat')
        for i in range(3):
            b.box(0, i * .33, .22, 1, i * .33 + .005, .222, 'concreteD')
    defs['t_plat'] = plat

    def plat_edge(b):  # edge toward -y (track side)
        plat(b); b.box(0, .02, .22, 1, .14, .225, 'platY')
    defs['t_plat_edge'] = plat_edge

    def track(b):
        b.box(0, 0, -.06, 1, 1, .02, 'ballast')
        for i in range(5):
            b.box(i * .2 + .04, .12, .02, i * .2 + .14, .88, .06, 'sleeper')
        for y in (.3, .7):
            b.box(0, y - .03, .06, 1, y + .03, .12, 'rail')
    defs['t_track'] = track

    def grass(b):
        b.box(0, 0, -.06, 1, 1, .02, 'grass')
        for i in range(10):
            x, y = R.random() * .9, R.random() * .9
            b.box(x, y, .02, x + .05, y + .05, .05, R.choice(['grass2', 'leaf2']))
    defs['t_grass'] = grass

    def dirt(b):
        b.box(0, 0, -.06, 1, 1, .01, 'dirt')
        for i in range(6):
            x, y = R.random() * .85, R.random() * .85
            b.box(x, y, .01, x + .12, y + .09, .02, 'dirt2')
    defs['t_dirt'] = dirt

    def court(b):
        b.box(0, 0, -.06, 1, 1, .03, 'court')
        for i in range(3):
            x, y = R.random() * .8, R.random() * .8
            b.box(x, y, .03, x + .2, y + .03, .032, 'stain')
    defs['t_court'] = court

    for name, f in defs.items():
        if not want(name):
            continue
        c = new_coll(name)
        b = B(); f(b); b.obj(name, c)
        finish(c, name, glb=False, samples=12, shadow=False, pad=0.02)


# ================================================================== BUILDING HELPERS
FLOOR = 1.05


def _face_box(b, face, at, u0, n0, z0, u1, n1, z1, m):
    """Box on a facade. face 'y': the +y face at y=at, u runs along x. face 'x': the +x face at x=at, u runs along y. n = outward depth."""
    if face == 'y':
        b.box(u0, at + n0, z0, u1, at + n1, z1, m)
    else:
        b.box(at + n0, u0, z0, at + n1, u1, z1, m)


def dress_window(b, face, at, c, zb, lit, wm, frame, balcony, ac, idx):
    fb = lambda u0, n0, z0, u1, n1, z1, m: _face_box(b, face, at, u0, n0, z0, u1, n1, z1, m)
    glass = 'winlit' if R.random() < lit else wm
    fb(c - .17, -.03, zb, c + .17, .005, zb + .45, glass)                 # recessed glass
    if glass == 'winlit' and R.random() < .6:                               # curtain half-drawn
        fb(c - .17, -.02, zb, c - .02, .008, zb + .45, R.choice(['clothR', 'clothY', 'clothP', 'clothB', 'clothG']))
    fb(c - .2, 0, zb - .05, c + .2, .06, zb, frame)                         # sill
    fb(c - .2, 0, zb + .45, c + .2, .03, zb + .49, frame)                   # lintel
    fb(c - .2, 0, zb, c - .17, .03, zb + .45, frame); fb(c + .17, 0, zb, c + .2, .03, zb + .45, frame)
    fb(c - .015, 0, zb, c + .015, .02, zb + .45, frame)                     # mullion
    fb(c - .28, 0, zb + .52, c + .28, .24, zb + .56, 'concrete')            # chajja sunshade
    if balcony:
        fb(c - .3, 0, zb - .1, c + .3, .3, zb - .05, 'concrete')
        for k in range(7):
            u = c - .28 + k * .093
            fb(u, .27, zb - .05, u + .018, .29, zb + .22, 'rail_iron')
        fb(c - .3, .27, zb + .2, c + .3, .3, zb + .23, 'rail_iron')
        if R.random() < .5:                                                 # potted plants / laundry on balcony
            fb(c - .25, .05, zb - .05, c - .13, .17, zb + .06, 'brick'); b_ = R.choice(['leaf', 'leaf2'])
            fb(c - .27, .03, zb + .06, c - .11, .19, zb + .18, b_)
        else:
            fb(c - .1, .2, zb + .05, c + .14, .22, zb + .25, R.choice(['clothR', 'clothY', 'clothB', 'clothP', 'whiteK']))
    else:
        r = R.random()
        if r < .45:                                                         # window grill cage
            fb(c - .21, .0, zb - .02, c + .21, .14, zb + .005, 'rail_iron')
            fb(c - .21, .0, zb + .47, c + .21, .14, zb + .49, 'rail_iron')
            for k in range(6):
                u = c - .2 + k * .08
                fb(u, .12, zb, u + .012, .135, zb + .47, 'rail_iron')
            if R.random() < .5:
                fb(c - .12, .02, zb + .005, c - .02, .1, zb + .08, 'brick'); fb(c - .14, .0, zb + .08, c, .12, zb + .17, 'leaf2')
        elif ac and r < .7:
            fb(c - .15, 0, zb - .32, c + .15, .2, zb - .08, 'ac')
            fb(c - .1, .2, zb - .28, c + .1, .205, zb - .12, 'rail_iron')
    if idx % 3 == 2 and R.random() < .5:                                    # drain pipe between bays
        if face == 'y':
            b.cyl(c + .33, at + .05, 0, zb + .6, .028, 'concreteD', seg=8)
        else:
            b.cyl(at + .05, c + .33, 0, zb + .6, .028, 'concreteD', seg=8)


def windows_on(b, x0, y0, x1, y1, z0, floors, bays_x, bays_y, wm='win', lit=.35, balcony=False, ac=True, frame='frame'):
    """Dressed windows on the visible +y face (y=y1) along x, and +x face (x=x1) along y."""
    for f in range(floors):
        zb = z0 + f * FLOOR + .35
        for i in range(bays_x):
            dress_window(b, 'y', y1, x0 + (i + .5) * (x1 - x0) / bays_x, zb, lit, wm, frame, balcony and i % 2 == 0, ac, i)
        for j in range(bays_y):
            dress_window(b, 'x', x1, y0 + (j + .5) * (y1 - y0) / bays_y, zb, lit, wm, frame, balcony and j % 2 == 1, ac, j)
    if R.random() < .6:                                                     # satellite dish
        zz = z0 + floors * FLOOR - .2
        b.sphere(x1 + .12, y0 + (y1 - y0) * .3, zz, .16, 'ac', sx=.35, seg=10, rings=4, half=True)


def rooftop(b, x0, y0, x1, y1, z):
    b.box(x0, y0, z, x1, y0 + .06, z + .25, 'concreteD'); b.box(x0, y1 - .06, z, x1, y1, z + .25, 'concreteD')
    b.box(x0, y0, z, x0 + .06, y1, z + .25, 'concreteD'); b.box(x1 - .06, y0, z, x1, y1, z + .25, 'concreteD')
    tx, ty = x0 + (x1 - x0) * R.uniform(.25, .7), y0 + (y1 - y0) * R.uniform(.25, .7)
    b.cyl(tx, ty, z, z + .45, .2, 'sintex', seg=14)
    b.cyl(tx, ty, z + .45, z + .5, .12, 'sintex', seg=10)
    b.cyl(x0 + .3, y0 + .3, z, z + .9, .015, 'rail_iron', seg=5)
    b.box(x0 + .15, y0 + .28, z + .85, x0 + .45, y0 + .32, z + .88, 'rail_iron')
    # clothes line
    lx = x1 - .3
    b.box(lx, y0 + .3, z + .5, lx + .01, y1 - .3, z + .51, 'rail_iron')
    yy = y0 + .4
    while yy < y1 - .5:
        b.box(lx - .01, yy, z + .3, lx + .02, yy + .16, z + .5, R.choice(['clothR', 'clothY', 'clothB', 'clothP', 'clothG']))
        yy += .3


def shopfront(b, x0, y0, x1, y1, signs, coll, label_mats=('signR', 'signY', 'signB', 'signG')):
    """Ground-floor shutters + signboards on +y face; signs = list of texts."""
    n = max(1, int((x1 - x0) / 1.0))
    for i in range(n):
        a, c = x0 + i * (x1 - x0) / n + .05, x0 + (i + 1) * (x1 - x0) / n - .05
        sm = R.choice(['shutter', 'shutterB', 'shutterR', 'shutterG'])
        open_ = R.random() < .6
        b.box(a, y1, 0, c, y1 + .02, .75, 'win' if open_ else sm)
        if open_:
            for k in range(3):
                b.box(a + .05, y1 + .02, .15 + k * .2, c - .05, y1 + .14, .18 + k * .2, 'wood')
                for q in range(4):
                    b.box(a + .08 + q * (c - a - .16) / 4, y1 + .03, .18 + k * .2, a + .08 + q * (c - a - .16) / 4 + .07, y1 + .12, .3 + k * .2,
                          R.choice(['clothR', 'clothY', 'clothB', 'signG', 'white', 'saffron']))
        lm = label_mats[i % len(label_mats)]
        b.box(a, y1, .8, c, y1 + .06, 1.05, lm)
        if i < len(signs):
            text(coll, signs[i], (a + c) / 2, y1 + .065, .925, .13, 'signTxt' if lm != 'signY' else 'signBlk')
    b.box(x0, y1, .75, x1, y1 + .4, .79, 'tin')


# ================================================================== BUILDINGS
def building(name, fn, night=True, samples=40):
    if not want(name):
        return
    c = new_coll(name)
    b = B(); fn(b, c); b.obj(name, c)
    finish(c, name, night=night, samples=samples)


def build_buildings():
    def deco(col, w, d, floors, signs, curved=False):
        def f(b, c):
            H = floors * FLOOR + .9
            b.box(0, 0, 0, w, d, .12, 'stoneD')
            b.box(.05, .05, .12, w, d, H, col)
            for k in range(1, floors + 1):  # horizontal deco bands
                z = .9 + k * FLOOR - .08
                b.box(.05, d - .02, z, w + .03, d + .04, z + .06, 'cream')
                b.box(w - .02, .05, z, w + .04, d + .04, z + .06, 'cream')
            # vertical fins (art deco)
            for xx in (w * .33, w * .66):
                b.box(xx - .05, d, .9, xx + .05, d + .08, H + .35, 'cream')
            b.box(w * .3, d - .1, H, w * .7, d + .08, H + .35, 'cream')
            if curved:
                b.cyl(w, d, .12, H, .5, col, seg=18)
                for k in range(1, floors + 1):
                    z = .9 + k * FLOOR - .32
                    b.cyl(w, d, z, z + .05, .78, 'concrete', seg=18)
                    b.cyl(w, d, z + .05, z + .3, .78, 'rail_iron', seg=18, r2=.78, cap=False) if False else None
            windows_on(b, 0, 0, w, d, .9, floors, int(w / .7), int(d / .7), balcony=True)
            shopfront(b, .05, 0, w - (.5 if curved else 0), d, signs, c)
            rooftop(b, .05, .05, w, d, H)
            text(c, '1938', w * .5, d + .085, H + .17, .14, 'stoneD')
        return f

    building('b_deco_a', deco('deco_yel', 4, 3, 5, ['LAXMI', 'CHEMIST', 'IRANI']))
    building('b_deco_b', deco('deco_pink', 3, 3, 4, ['TAILOR', 'XEROX', 'PAAN'], curved=True))
    building('b_deco_c', deco('deco_mint', 4, 3, 6, ['JEWELLERS', 'CYCLE', 'MOBILE', 'SWEETS']))

    def chawl(col):
        def f(b, c):
            w, d, floors = 6, 2.4, 3
            H = floors * FLOOR + .2
            b.box(0, 0, 0, w, d, H, col)
            for i in range(14):  # weathering stains
                x, z = R.uniform(0, w - .4), R.uniform(.2, H - .5)
                b.box(x, d, z, x + R.uniform(.15, .5), d + .005, z + R.uniform(.2, .6), 'stain')
            for f_ in range(floors):
                z = f_ * FLOOR
                if f_ > 0:
                    b.box(0, d, z - .06, w, d + .55, z, 'concrete')  # gallery slab
                    for k in range(int(w / .2)):
                        b.box(k * .2, d + .52, z, k * .2 + .025, d + .55, z + .5, 'rail_iron')
                    b.box(0, d + .5, z + .48, w, d + .56, z + .52, 'rail_iron')
                for k in range(6):  # doors + windows per room
                    x = .3 + k * 1.0
                    b.box(x, d, z + .05, x + .32, d + .02, z + .78, R.choice(['wood', 'woodD', 'shutterB', 'shutterG']))
                    m = 'winlit' if R.random() < .45 else 'win'
                    b.box(x + .45, d, z + .4, x + .75, d + .02, z + .72, m)
                    for q in range(3):
                        b.box(x + .45 + q * .14, d + .02, z + .4, x + .47 + q * .14, d + .03, z + .72, 'rail_iron')
                    if f_ > 0 and R.random() < .6:  # laundry on gallery
                        b.box(x + .1, d + .45, z + .28, x + .4, d + .47, z + .5, R.choice(['clothR', 'clothY', 'clothB', 'clothP', 'clothG']))
                    if R.random() < .35:
                        b.cyl(x + .85, d + .15, z, z + .2, .06, R.choice(['signR', 'signB', 'signG', 'steel']), seg=8)
                for k in range(2):  # side face windows
                    y = .4 + k * 1.1
                    b.box(w, y, z + .4, w + .02, y + .35, z + .72, 'winlit' if R.random() < .4 else 'win')
            # staircase block at right end
            b.box(w - .1, d * .3, 0, w + .5, d * .7, H + .3, 'concreteD')
            for f_ in range(floors * 3):
                b.box(w + .5, d * .3 + .05, f_ * .35 + .1, w + .52, d * .7 - .05, f_ * .35 + .14, 'rail_iron')
            # tin roof
            b.box(-.1, -.1, H, w + .1, d + .65, H + .08, 'tin')
            for k in range(int(w / .5)):
                b.box(k * .5, -.1, H + .08, k * .5 + .3, d + .65, H + .1, 'rust' if R.random() < .3 else 'tin')
            b.cyl(1.2, .8, H + .1, H + .6, .22, 'sintex', seg=14)
            b.cyl(4.4, .9, H + .1, H + .55, .2, 'sintex', seg=14)
            text(c, 'SHANTI NIWAS', 3.0, d + .03, H - .25, .22, 'signBlk')
            # saffron flag
            b.cyl(.3, .3, H, H + 1.2, .02, 'bamboo', seg=5)
            b.quad([(.3, .3, H + 1.2), (.3, .9, H + 1.05), (.3, .3, H + .9)], 'saffron')
        return f

    building('b_chawl_a', chawl('chawl_blue'))
    building('b_chawl_b', chawl('chawl_grn'))

    def tower(b, c):
        w, d, floors = 3, 3, 11
        H = floors * FLOOR
        b.box(0, 0, 0, w, d, 1.0, 'stone')
        b.box(.1, .1, 1.0, w - .05, d - .05, H, 'glass')
        for k in range(floors):
            z = 1.0 + k * FLOOR
            b.box(.1, d - .06, z, w - .05, d - .02, z + .08, 'concrete')
            b.box(w - .06, .1, z, w - .02, d - .05, z + .08, 'concrete')
            for i in range(8):
                xx = .1 + i * (w - .15) / 7
                if R.random() < .5:
                    b.box(xx - .1, d - .045, z + .15, xx + .1, d - .04, z + .9, 'winlit')
                b.box(xx - .015, d - .05, z, xx + .015, d - .02, z + FLOOR, 'steel')
                yy = .1 + i * (d - .15) / 7
                if R.random() < .5:
                    b.box(w - .045, yy - .1, z + .15, w - .04, yy + .1, z + .9, 'winlit')
                b.box(w - .05, yy - .015, z, w - .02, yy + .015, z + FLOOR, 'steel')
        b.box(.3, d, 0, w - .3, d + .02, .9, 'glassD')
        b.box(.2, d, .9, w - .2, d + .6, 1.0, 'concrete')
        text(c, 'NARIMAN HOUSE', w / 2, d + .61, .95, .16, 'signBlk', face='py')
        b.box(.4, .4, H, w - .4, d - .4, H + .6, 'concreteD')
        b.cyl(w / 2, d / 2, H + .6, H + 2.0, .04, 'steel', seg=6)
        b.sphere(w / 2, d / 2, H + 2.0, .06, 'neonR', seg=6, rings=3)
        b.box(.2, d - .05, H - .5, w - .2, d + .03, H - .1, 'signB')
        text(c, 'SAWANT INFRA', w / 2, d + .035, H - .3, .2, 'signTxt')
    building('b_tower', tower, samples=40)

    def office(b, c):
        w, d, floors = 3, 2, 6
        H = floors * FLOOR + .9
        b.box(0, 0, 0, w, d, H, 'concrete')
        windows_on(b, 0, 0, w, d, .9, floors, 5, 3, ac=True, lit=.5)
        b.box(.8, d, 0, 2.2, d + .02, .8, 'glassD')
        b.box(.6, d, .8, 2.4, d + .5, .88, 'concreteD')
        text(c, 'DALAL CHAMBERS', 1.5, d + .02, .84 + .25, .14, 'signBlk')
        rooftop(b, 0, 0, w, d, H)
    building('b_office', office)

    def shops(b, c):
        w, d = 4, 2
        b.box(0, 0, 0, w, d, 2.2, 'cream')
        windows_on(b, 0, 0, w, d, 1.1, 1, 5, 2, ac=True)
        shopfront(b, 0, 0, w, d, ['KIRANA', 'BHEL', 'CHAPPAL', 'PHONE'], c)
        b.box(-.05, -.05, 2.2, w + .05, d + .05, 2.3, 'tileroof')
        rooftop(b, 0, 0, w, d, 2.3)
    building('b_shops', shops)

    def station(b, c):
        w, d = 5, 5
        H = 2.6
        b.box(0, 0, 0, w, d, .15, 'stoneD')
        b.box(.1, .1, .15, w, d, H, 'stone')
        for i in range(5):  # arches on +y and +x faces
            cx = .5 + i * .95
            b.box(cx - .28, d, .15, cx + .28, d + .03, 1.3, 'win')
            b.cyl(cx, 1.3, d, d + .03, .28, 'win', axis='y', seg=12) if False else b.cyl(cx, 1.3, d - .001, d + .03, .28, 'win', seg=12, axis='y')
            b.box(cx - .35, d, 1.65, cx + .35, d + .05, 1.72, 'cream')
            b.box(cx - .18, d, 1.85, cx + .18, d + .02, 2.35, 'winlit' if i % 2 else 'win')
            b.box(w, cx - .28, .15, w + .03, cx + .28, 1.3, 'win')
            b.cyl(cx, 1.3, w - .001, w + .03, .28, 'win', seg=12, axis='x')
            b.box(w, cx - .18, 1.85, w + .02, cx + .18, 2.35, 'winlit' if i % 2 == 0 else 'win')
        b.box(.1, d, H - .1, w, d + .1, H, 'cream'); b.box(w, .1, H - .1, w + .1, d, H, 'cream')
        # tiled pitched roof (stepped)
        for k in range(5):
            b.box(.1 + k * .2, .1 + k * .2, H + k * .18, w - k * .2, d - k * .2, H + (k + 1) * .18, 'tileroof')
        # clock tower on the +x/+y corner
        tx, ty = w - .9, d - .9
        b.box(tx - .6, ty - .6, H, tx + .6, ty + .6, H + 2.2, 'stone')
        b.box(tx - .65, ty - .65, H + 2.2, tx + .65, ty + .65, H + 2.35, 'cream')
        b.cyl(tx, H + 1.5, ty + .6, ty + .63, .38, 'clock', axis='y', seg=20)
        b.box(tx - .02, ty + .63, H + 1.5, tx + .02, ty + .65, H + 1.8, 'black')
        b.box(tx, ty + .63, H + 1.48, tx + .22, ty + .65, H + 1.52, 'black')
        b.cyl(ty, H + 1.5, tx + .6, tx + .63, .38, 'clock', axis='x', seg=20)
        b.cyl(tx, ty, H + 2.35, H + 3.4, .6, 'tileroof', r2=0, seg=4)
        b.cyl(tx, ty, H + 3.4, H + 3.8, .02, 'gold', seg=5)
        b.box(.6, d, 2.45, 3.6, d + .08, 2.75, 'signB')
        text(c, 'CHURCHGATE', 2.1, d + .085, 2.6, .22, 'signTxt')
    building('b_station', station)

    def canopy(b, c):
        w = 6
        for i in range(4):
            x = .5 + i * 1.65
            b.cyl(x, .5, .22, 1.7, .05, 'rail_iron', seg=8)
        b.box(0, 0, 1.7, w, 1.0, 1.76, 'tin')
        for k in range(int(w / .25)):
            b.box(k * .25, 0, 1.76, k * .25 + .12, 1.0, 1.79, 'tin')
        b.box(2.2, .45, 1.3, 3.6, .55, 1.6, 'signBlk')
        text(c, 'DADAR  F 9:42', 2.9, .555, 1.45, .1, 'lampA')
        b.box(4.5, .3, .22, 5.2, .7, .5, 'steel')  # bench
    building('b_canopy', canopy, night=False)

    def temple(b, c):
        b.box(0, 0, 0, 2, 2, .3, 'stone')
        b.box(.2, .2, .3, 1.8, 1.8, .4, 'white')
        b.box(.4, .4, .4, 1.6, 1.6, 1.4, 'white')
        b.box(.75, 1.6, .4, 1.25, 1.62, 1.1, 'saffron')
        for k in range(5):
            s = .6 - k * .1
            b.box(1 - s, 1 - s, 1.4 + k * .3, 1 + s, 1 + s, 1.7 + k * .3, 'saffron' if k % 2 else 'white')
        b.cyl(1, 1, 2.9, 3.4, .12, 'gold', r2=0, seg=8)
        b.cyl(.3, .3, .3, 2.6, .02, 'bamboo', seg=5)
        b.quad([(.3, .3, 2.6), (.3, 1.0, 2.4), (.3, .3, 2.2)], 'saffron')
        for i in range(6):
            b.sphere(.5 + i * .2, 1.85, .34, .03, 'bulb', seg=6, rings=3)
        b.cyl(1.0, 1.75, .9, 1.0, .06, 'gold', r2=.03, seg=8)  # bell
        text(c, 'LANGAR 12-2', 1, 1.625, 1.25, .1, 'signTxt')
    building('b_temple', temple)

    def site(b, c):  # construction site
        w, d = 4, 3
        b.box(0, 0, 0, w, d, .1, 'cement')
        for f_ in range(3):
            z = f_ * 1.1
            for x in (.2, 2.0, 3.8):
                for y in (.2, 2.8):
                    b.box(x - .1, y - .1, z, x + .1, y + .1, z + 1.1, 'concrete')
            if f_ < 2:
                b.box(.1, .1, z + 1.05, w - .1, d - .1, z + 1.15, 'concrete')
        for k in range(8):  # rebar on top
            b.box(.1 + k * .5, .2, 3.3, .12 + k * .5, .22, 3.7, 'rust')
        # bamboo scaffold on +y face
        for i in range(9):
            b.cyl(i * .5, d + .35, 0, 3.4, .025, 'bamboo', seg=6)
        for k in range(7):
            b.box(0, d + .33, k * .5 + .3, w, d + .37, k * .5 + .33, 'bamboo')
        b.quad([(2.2, d + .4, .4), (w, d + .4, .4), (w, d + .4, 3.0), (2.2, d + .4, 3.0)], 'netG')
        # hoist
        b.box(w + .1, 1.2, 0, w + .2, 1.3, 3.6, 'signY')
        b.box(w + .1, 1.0, 3.5, w + .7, 1.5, 3.6, 'signY')
        b.box(w + .3, 1.0, .2, w + .8, 1.5, .25, 'steel')
        b.box(.2, d, .4, 1.8, d + .04, 1.0, 'signY')
        text(c, 'SAWANT INFRA', 1.0, d + .045, .7, .17, 'signBlk')
    building('b_site', site, night=False)

    def tarp(b, c):
        for x, y, h in [(.15, .15, 1.0), (1.85, .15, 1.0), (.15, 1.85, .65), (1.85, 1.85, .65)]:
            b.cyl(x, y, 0, h, .035, 'bamboo', seg=6)
        b.quad([(.05, .05, 1.02), (1.95, .05, 1.02), (1.95, 1.95, .67), (.05, 1.95, .67)], 'tarp')
        b.quad([(.05, .05, 1.0), (.05, 1.95, .65), (.05, 1.95, 0), (.05, .05, 0)], 'tarp')
        b.quad([(.05, .05, 1.0), (1.95, .05, 1.0), (1.95, .05, 0), (.05, .05, 0)], 'tarpO')
        b.box(.2, .3, 0, 1.6, 1.6, .02, 'clothR')  # chatai
        b.box(.3, .4, .02, .8, .7, .3, 'steel')  # trunk
        b.cyl(1.4, .5, .02, .22, .12, 'steel', seg=12)  # the dabba
        b.cyl(1.4, .5, .22, .25, .13, 'steel', seg=12)
        b.box(1.2, 1.2, .02, 1.5, 1.4, .1, 'black')  # stove
        b.box(.15, 1.95, .5, 1.85, 1.96, .51, 'rail_iron')
        b.box(.4, 1.94, .3, .7, 1.96, .5, 'clothY'); b.box(1.0, 1.94, .28, 1.3, 1.96, .5, 'clothR')
        b.sphere(1.0, .15, .95, .05, 'bulb', seg=6, rings=3)
    building('b_tarp', tarp, samples=32)

    def kholi(b, c):
        b.box(0, 0, 0, 2, 2, 1.5, 'chawl_blue')
        b.box(.6, 2, 0, 1.2, 2.02, 1.1, 'tin')
        b.box(1.4, 2, .6, 1.8, 2.02, 1.0, 'winlit')
        b.box(-.1, -.1, 1.5, 2.1, 2.2, 1.58, 'tin')
        b.sphere(.9, 2.1, 1.25, .05, 'bulb', seg=6, rings=3)
        b.box(2, .5, .5, 2.02, 1.2, 1.0, 'win')
        text(c, 'KABIR + ARJUN', 1.0, 2.025, 1.3, .1, 'signBlk')
    building('b_kholi', kholi, samples=32)


# ================================================================== STALLS
def wheel(b, x, y, r=.12, axis='y'):
    if axis == 'y':
        b.cyl(x, r, y - .03, y + .03, r, 'tyre', axis='y', seg=12)
    else:
        b.cyl(y, r, x - .03, x + .03, r, 'tyre', axis='x', seg=12)


def build_stalls():
    def stall(name, fn, night=True):
        if not want(name):
            return
        c = new_coll(name)
        b = B(); fn(b, c); b.obj(name, c)
        finish(c, name, night=night, samples=40)

    def vada(b, c):
        b.box(.1, .2, .35, .9, .8, .42, 'wood')
        b.box(.1, .2, .42, .9, .8, .75, 'saffron')
        wheel(b, .25, .2); wheel(b, .75, .2); wheel(b, .25, .8); wheel(b, .75, .8)
        b.cyl(.35, .5, .75, .85, .16, 'black', r2=.2, seg=14)  # kadhai
        b.cyl(.35, .5, .62, .75, .06, 'black', seg=8)
        for i in range(6):
            b.sphere(.62 + (i % 3) * .1, .4 + (i // 3) * .12, .8, .05, 'saffron', sz=.7, seg=8, rings=4)
        for i in range(4):
            b.box(.6 + i * .07, .65, .76, .66 + i * .07, .76, .8, 'creamD')
        b.cyl(.5, .5, .75, 1.6, .025, 'bamboo', seg=6)
        b.cyl(.5, .5, 1.45, 1.75, .75, 'signR', r2=0, seg=12)
        b.box(.15, .8, .45, .85, .82, .7, 'signY')
        text(c, 'VADA PAV 15', .5, .825, .575, .11, 'signBlk')
        b.sphere(.5, .5, 1.42, .05, 'bulb', seg=6, rings=3)
    stall('s_vada', vada)

    def chai(b, c):
        b.box(.05, .05, 0, .95, .95, .2, 'woodD')
        b.box(.05, .05, .2, .95, .2, 1.3, 'wood'); b.box(.05, .05, .2, .2, .95, 1.3, 'wood')
        b.box(.05, .2, .2, .95, .95, .7, 'wood')
        b.box(0, 0, 1.3, 1.05, 1.05, 1.38, 'signG')
        b.cyl(.4, .5, .7, .75, .1, 'black', seg=10)
        b.sphere(.4, .5, .85, .1, 'steel', sz=.9, seg=10, rings=5)
        for i in range(5):
            b.cyl(.6 + i * .06, .75, .7, .78, .022, 'glass', seg=8)
        b.box(.1, .95, .9, .9, .97, 1.15, 'signG')
        text(c, 'CHAI 10', .5, .975, 1.02, .12, 'signTxt')
        b.box(.2, 1.15, 0, .8, 1.35, .25, 'wood')  # bench
        for i in range(4):
            b.box(.1 + i * .22, .2, 1.05, .25 + i * .22, .22, 1.25, R.choice(['clothR', 'clothY', 'signB']))  # hanging packets
        b.sphere(.5, .5, 1.25, .045, 'bulb', seg=6, rings=3)
    stall('s_chai', chai)

    def kabadi(b, c):
        b.box(0, 0, 0, 2, 1, .08, 'concreteD')
        b.box(0, 0, .08, 2, .15, 1.4, 'tin'); b.box(0, 0, .08, .1, 1, 1.4, 'tin')
        b.box(-.05, -.05, 1.4, 2.05, 1.1, 1.46, 'rust')
        for i in range(5):
            b.sphere(.3 + i * .35, .45, .3, .22, R.choice(['whiteK', 'cement', 'clothB']), sz=.9, seg=8, rings=4)
        for i in range(3):
            b.box(.2 + i * .5, .2, .08, .6 + i * .5, .5, .35 + i * .1, 'paver')
        for i in range(10):
            b.cyl(1.4 + (i % 4) * .1, .8 + (i // 4) * .08, .08, .3, .03, R.choice(['glass', 'clothG', 'water']), seg=6)
        b.box(.5, .9, .08, .9, 1.0, .6, 'rail_iron'); b.box(.4, .85, .55, 1.0, 1.05, .6, 'steel')
        b.box(.2, 1.0, 1.05, 1.8, 1.04, 1.32, 'signY')
        text(c, 'GAFOOR KABADI', 1.0, 1.045, 1.185, .12, 'signBlk')
    stall('s_kabadi', kabadi, night=False)

    def flower(b, c):
        b.box(.05, .05, 0, .95, .95, .35, 'wood')
        for i in range(12):
            b.sphere(.2 + (i % 4) * .2, .25 + (i // 4) * .25, .4, .1, R.choice(['marigold', 'marigoldY', 'gulmohar', 'white']), sz=.7, seg=8, rings=4)
        for i in range(4):
            b.box(.1, .95, .5 + i * .12, .9, .97, .53 + i * .12, R.choice(['marigold', 'white']))
        b.cyl(.85, .85, .35, 1.5, .02, 'bamboo', seg=5)
        b.cyl(.85, .85, 1.35, 1.6, .65, 'shutterB', r2=0, seg=10)
    stall('s_flower', flower, night=False)

    def panipuri(b, c):
        b.box(.1, .25, .35, .9, .75, .7, 'steel')
        wheel(b, .25, .25); wheel(b, .75, .25); wheel(b, .25, .75); wheel(b, .75, .75)
        b.box(.2, .3, .7, .8, .7, 1.0, 'glass')
        for i in range(12):
            b.sphere(.3 + (i % 4) * .13, .4 + (i // 4) * .1, .74, .045, 'creamD', seg=6, rings=3)
        b.cyl(.2, .8, .7, .9, .08, 'black', seg=10)
        b.box(.15, .75, .4, .85, .77, .65, 'signR')
        text(c, 'PANI PURI', .5, .775, .525, .11, 'signTxt')
        b.sphere(.5, .5, 1.12, .05, 'bulb', seg=6, rings=3)
    stall('s_panipuri', panipuri)

    def dabba(b, c):  # dabbawala rack on platform
        for k in range(2):
            b.box(.1, .1 + k * .45, .22, .9, .45 + k * .45, .3, 'wood')
            for i in range(4):
                for j in range(2):
                    x, y = .2 + i * .2, .2 + k * .45 + j * .15
                    b.cyl(x, y, .3, .5, .06, 'steel', seg=10)
                    b.box(x - .06, y - .01, .5, x + .06, y + .01, .56, R.choice(['clothR', 'clothY', 'clothB', 'whiteK']))
        b.box(.1, .9, .3, .9, .92, .6, 'whiteK')
        text(c, 'TIFFIN', .5, .925, .45, .12, 'signR')
    stall('s_dabba', dabba, night=False)

    def balloon(b, c):
        b.box(.3, .3, 0, .7, .7, .6, 'wood'); wheel(b, .3, .5, .1, 'x') if False else None
        b.cyl(.5, .5, .6, 1.3, .015, 'bamboo', seg=5)
        for i in range(9):
            a = i * 2.4
            b.sphere(.5 + math.cos(a) * .2, .5 + math.sin(a) * .2, 1.4 + (i % 3) * .15, .1,
                     R.choice(['signR', 'signY', 'signB', 'clothP', 'clothG']), sz=1.2, seg=8, rings=4)
    stall('s_balloon', balloon, night=False)


# ================================================================== PROPS
def build_props():
    def prop(name, fn, night=False, samples=24):
        if not want(name):
            return
        c = new_coll(name)
        b = B(); fn(b, c); b.obj(name, c)
        finish(c, name, night=night, samples=samples)

    def lamp(b, c):
        b.cyl(.5, .5, 0, .2, .07, 'concreteD', seg=8)
        b.cyl(.5, .5, .2, 2.6, .035, 'rail_iron', seg=8)
        b.box(.5, .48, 2.55, .5 + .02, .52, 2.6, 'rail_iron')
        b.box(.5, .44, 2.55, 1.0, .56, 2.62, 'rail_iron')
        b.box(.75, .45, 2.5, 1.0, .55, 2.55, 'bulb')
    prop('p_lamp', lamp, night=True)

    for st in ('r', 'a', 'g'):
        def sig(b, c, st=st):
            b.cyl(.5, .5, 0, 2.2, .045, 'black', seg=8)
            b.box(.38, .55, 1.5, .62, .7, 2.25, 'black')
            b.box(.55, .38, 1.5, .7, .62, 2.25, 'black')
            for k, (s, m) in enumerate([('r', 'lampR'), ('a', 'lampA'), ('g', 'lampG')]):
                mm = m if s == st else 'lampOff'
                b.cyl(.5, 2.12 - k * .24, .7, .73, .08, mm, axis='y', seg=10)
                b.cyl(.5, 2.12 - k * .24, .7, .73, .08, mm, axis='x', seg=10)
            b.box(.3, .55, 1.0, .7, .58, 1.3, 'signY')
        prop('p_signal_' + st, sig, samples=20)

    def gulmohar(b, c):
        b.cyl(.5, .5, 0, 1.4, .1, 'trunk', r2=.07, seg=8)
        b.cyl(.5, .5, 0, .08, .35, 'brick', seg=12)
        for i in range(9):
            a = i * 0.7
            r = .3 + (i % 3) * .12
            b.sphere(.5 + math.cos(a) * r, .5 + math.sin(a) * r, 1.6 + (i % 4) * .15, .42, R.choice(['gulmohar', 'leaf', 'gulmohar', 'leaf2']), sz=.6, seg=10, rings=5)
    prop('p_gulmohar', gulmohar, samples=24)

    def palm(b, c):
        for k in range(8):
            b.cyl(.5 + k * .03, .5 + k * .02, k * .35, (k + 1) * .35, .09 - k * .005, 'trunk', seg=8)
        top = (.5 + 8 * .03, .5 + 8 * .02, 2.8)
        for i in range(9):
            a = i * 2 * math.pi / 9
            old = b.push(T(*top) @ RZ(a) @ RY(math.radians(25)))
            b.sphere(.55, 0, -.05, .55, 'leaf' if i % 2 else 'leaf2', sx=1, sy=.22, sz=.08, seg=8, rings=3)
            b.M = old
        for i in range(4):
            b.sphere(top[0] + math.cos(i * 1.6) * .1, top[1] + math.sin(i * 1.6) * .1, 2.72, .07, 'trunk', seg=6, rings=3)
    prop('p_palm', palm)

    def bench(b, c):
        b.box(.1, .35, .25, .9, .65, .3, 'wood')
        b.box(.1, .35, .3, .9, .4, .55, 'wood')
        for x in (.15, .8):
            b.box(x, .35, 0, x + .05, .65, .25, 'rail_iron')
    prop('p_bench', bench)

    def tetrapod(b, c):
        for i, (dx, dy) in enumerate([(.2, .2), (.65, .3), (.4, .7)]):
            old = b.push(T(dx + .1, dy + .1, .25) @ RZ(i * 1.1))
            for a, tilt in [(0, 0), (0, 109.5), (120, 109.5), (240, 109.5)]:
                o2 = b.push(RZ(math.radians(a)) @ RX(math.radians(tilt)))
                b.cyl(0, 0, 0, .38, .1, 'concrete', r2=.06, seg=6)
                b.M = o2
            b.M = old
    prop('p_tetrapod', tetrapod)

    def busstop(b, c):
        for x in (.1, 1.9):
            b.box(x, .2, 0, x + .05, .25, 1.3, 'steel')
        b.box(0, 0, 1.3, 2, .8, 1.36, 'busR')
        b.box(.1, .2, .1, 1.95, .23, 1.3, 'glass')
        b.box(.3, .3, .3, 1.7, .55, .35, 'steel')
        b.box(.6, .23, 1.0, 1.4, .26, 1.25, 'busC')
        text(c, 'BEST  123', 1.0, .265, 1.12, .1, 'busR')
    prop('p_busstop', busstop)

    def bin_(b, c):
        b.cyl(.5, .5, 0, .5, .2, 'signB', seg=12)
        b.cyl(.5, .5, .5, .55, .21, 'signB', seg=12)
    prop('p_bin', bin_)

    def tap(b, c):
        b.box(.3, .3, 0, .7, .7, .15, 'concrete')
        b.cyl(.5, .5, .15, .9, .04, 'signB', seg=8)
        b.box(.5, .46, .82, .7, .54, .86, 'steel')
        for i in range(4):
            b.cyl(.2 + i * .2, .85, 0, .35, .09, R.choice(['signY', 'signR', 'signB', 'steel']), seg=10)
    prop('p_tap', tap)

    def stumps(b, c):
        for i in range(3):
            b.cyl(.4 + i * .1, .5, 0, .5, .015, 'woodD', seg=5)
        b.box(.35, .48, .5, .65, .52, .52, 'woodD')
        b.box(.7, .3, 0, .78, .9, .06, 'wood')  # bat lying
    prop('p_stumps', stumps)

    def handcart(b, c):
        b.box(.05, .2, .35, 1.4, .8, .42, 'wood')
        for x in (.05, 1.35):
            b.box(x, .2, .42, x + .05, .8, .6, 'wood')
        wheel(b, .7, .15, .3); wheel(b, .7, .85, .3)
        b.box(1.4, .45, .38, 1.9, .5, .42, 'wood'); b.box(1.4, .5, .38, 1.9, .55, .42, 'wood')
        for i in range(4):
            b.cyl(.3 + i * .3, .5, .42, .65, .12, R.choice(['whiteK', 'cement']), seg=8)
    prop('p_handcart', handcart)

    def bricks(b, c):
        for k in range(5):
            for i in range(3):
                for j in range(2):
                    b.box(.15 + i * .25, .2 + j * .3 + (k % 2) * .05, k * .1, .38 + i * .25, .46 + j * .3 + (k % 2) * .05, k * .1 + .09, 'brick')
        for i in range(3):
            b.box(.2 + i * .2, .85, 0, .38 + i * .2, .98, .25, 'cement')
    prop('p_bricks', bricks)

    def cycle(b, c):
        for x in (.25, .95):
            b.cyl(.5, .3, x - .02, x + .02, .28, 'tyre', axis='x', seg=14, cap=True)
        b.box(.25, .48, .3, .95, .52, .34, 'black'); b.box(.55, .48, .3, .6, .52, .65, 'black')
        b.box(.85, .4, .65, .95, .6, .68, 'chrome')
        b.box(.1, .4, .55, .45, .6, .58, 'black')
        for i in range(3):
            b.cyl(.2 + i * .1, .5, .58, .75, .05, 'steel', seg=8)
    prop('p_cycle', cycle)

    def ganpati(b, c):  # festival pandal idol
        b.box(.1, .1, 0, 1.9, 1.9, .3, 'clothR')
        for x, y in [(.15, .15), (1.85, .15), (.15, 1.85), (1.85, 1.85)]:
            b.cyl(x, y, .3, 2.2, .04, 'bamboo', seg=6)
        b.box(0, 0, 2.2, 2, 2, 2.3, 'clothY')
        b.sphere(1, 1, .9, .45, 'saffron', sz=1.1, seg=12, rings=6)
        b.sphere(1, 1, 1.55, .3, 'saffron', seg=12, rings=6)
        b.cyl(1, 1.25, 1.2, 1.5, .08, 'saffron', r2=.04, seg=8)
        b.cyl(1, 1, 1.8, 2.05, .18, 'gold', r2=.05, seg=10)
        for i in range(10):
            b.sphere(.2 + i * .17, 1.95, 2.15, .04, 'bulb', seg=6, rings=3)
    prop('p_ganpati', ganpati, night=True, samples=32)

    def hoarding(b, c):  # film billboard on a steel frame
        for x in (.3, 2.7):
            b.box(x, .45, 0, x + .08, .53, 2.0, 'rail_iron')
        for z in (.7, 1.3):
            b.box(.3, .5, z, 2.78, .52, z + .04, 'rail_iron')
        b.box(0, .52, 1.9, 3.0, .62, 3.5, 'black')
        b.box(.05, .62, 1.95, 2.95, .63, 3.45, 'clothP')
        b.box(.05, .63, 1.95, 1.3, .64, 3.45, 'signR')
        b.sphere(.65, .66, 2.8, .32, 'skinM', sx=.9, sy=.2, seg=12, rings=6)
        b.sphere(.65, .66, 3.0, .3, 'hairB', sx=1.0, sy=.22, sz=.6, seg=12, rings=6, half=True)
        b.box(.3, .64, 2.0, 1.0, .65, 2.5, 'shirtA')
        text(c, 'DIL SE', 2.15, .645, 3.1, .3, 'signY')
        text(c, 'BAMBAI', 2.15, .645, 2.7, .3, 'signTxt')
        text(c, 'NOW SHOWING', 2.15, .645, 2.25, .13, 'signTxt')
        for x in (.4, 1.5, 2.6):
            b.box(x, .62, 3.5, x + .04, .9, 3.54, 'rail_iron'); b.box(x - .08, .85, 3.45, x + .12, .95, 3.52, 'bulb')
    prop('p_hoarding', hoarding, night=True, samples=40)

    def scooter(b, c):
        b.cyl(.5, .14, .12, .2, .14, 'tyre', axis='y', seg=14); b.cyl(.5, .14, .95, 1.03, .14, 'tyre', axis='y', seg=14)
        b.sphere(.5, .32, .28, .19, 'signB', sx=.75, sy=1.4, sz=.75, seg=12, rings=6)
        b.box(.42, .55, .15, .58, .75, .4, 'signB')
        b.box(.4, .2, .45, .6, .55, .5, 'black')
        b.cyl(.5, .8, .2, .95, .025, 'chrome', seg=6) if False else b.box(.48, .82, .2, .52, .86, .9, 'chrome')
        b.box(.3, .84, .88, .7, .88, .91, 'black'); b.sphere(.5, .9, .82, .06, 'headl', seg=8, rings=4)
    prop('p_scooter', scooter)

    def cylinders(b, c):
        for i, (x, y) in enumerate([(.3, .35), (.6, .4), (.45, .7)]):
            b.cyl(x, y, 0, .45, .13, 'signR', seg=14); b.cyl(x, y, .45, .52, .09, 'signR', seg=12, r2=.05)
            b.cyl(x, y, .52, .58, .04, 'steel', seg=8)
    prop('p_cylinders', cylinders)

    def chairs(b, c):
        for i, (x, y, m) in enumerate([(.3, .35, 'clothR'), (.7, .55, 'signB')]):
            b.box(x - .14, y - .14, .3, x + .14, y + .14, .34, m)
            b.box(x - .14, y - .15, .34, x + .14, y - .11, .62, m)
            for dx in (-.12, .12):
                for dy in (-.12, .12):
                    b.box(x + dx - .015, y + dy - .015, 0, x + dx + .015, y + dy + .015, .3, m)
    prop('p_chairs', chairs)

    def crates(b, c):
        for i, (x, y, z) in enumerate([(.1, .15, 0), (.5, .2, 0), (.3, .5, 0), (.25, .3, .3)]):
            b.box(x, y, z, x + .38, y + .32, z + .3, 'wood')
            for k in range(3):
                b.box(x - .005, y - .005, z + .04 + k * .09, x + .385, y + .325, z + .07 + k * .09, 'woodD')
            if i < 2:
                for q in range(4):
                    b.sphere(x + .08 + (q % 2) * .2, y + .08 + (q // 2) * .15, z + .32, .06, R.choice(['saffron', 'signG', 'signR', 'marigoldY']), seg=8, rings=4)
    prop('p_crates', crates)


# ================================================================== VEHICLES
DIRS = {'px': (1, 0), 'py': (0, 1), 'nx': (-1, 0), 'ny': (0, -1)}


VEH_FN = {}


def build_vehicles(render=True):
    def veh(name, fn, L, Wd, Hh, dirs=DIRS, night=False):
        for dn, (fx, fy) in dirs.items():
            nm = f'{name}_{dn}'
            if not want(nm) and not want(name):
                continue
            c = new_coll(nm)
            root = bpy.data.objects.new(nm + '_root', None); c.objects.link(root)
            b = B(); fn(b, c); o = b.obj(nm, c, parent=root)
            for ob in c.all_objects:
                if ob.parent is None and ob is not root:
                    mw = ob.matrix_world.copy(); ob.parent = root; ob.matrix_world = mw
            # vehicle authored facing game +x (blender +Y); rotate to face (fx,fy)
            target = math.atan2(fx, fy)
            root.rotation_euler = (0, 0, target - math.pi / 2)
            bpy.context.view_layer.update()
            r = max(L, Wd) / 2 + .1
            finish(c, nm, glb=(dn == 'px'), samples=32, fixed_box=((-r, -r, 0), (r, r, Hh + .1)), night=night)

    def taxi(b, c):
        L, W = 1.7, .78
        b.box(-L / 2, -W / 2, .14, L / 2, W / 2, .5, 'taxiB')
        b.box(-L / 2 + .02, -W / 2 + .02, .34, L / 2 - .02, W / 2 - .02, .5, 'taxiB')
        b.box(-.4, -W / 2 + .05, .5, .45, W / 2 - .05, .8, 'glassD')
        b.box(-.38, -W / 2 + .06, .78, .43, W / 2 - .06, .84, 'taxiY')
        b.box(-.42, -W / 2 + .02, .5, -.36, W / 2 - .02, .8, 'taxiY'); b.box(.4, -W / 2 + .02, .5, .46, W / 2 - .02, .8, 'taxiY')
        b.box(-.05, -.17, .84, .15, .17, .96, 'taxiY')
        text(c, 'TAXI', .05, .175, .9, .07, 'signBlk')
        for x in (-.55, .55):
            for y in (-W / 2, W / 2):
                b.cyl(x, .14, y - .05, y + .05, .14, 'tyre', axis='y', seg=12)
        b.box(L / 2, -.3, .3, L / 2 + .02, -.18, .4, 'headl'); b.box(L / 2, .18, .3, L / 2 + .02, .3, .4, 'headl')
        b.box(L / 2, -W / 2, .14, L / 2 + .05, W / 2, .2, 'chrome'); b.box(-L / 2 - .05, -W / 2, .14, -L / 2, W / 2, .2, 'chrome')
        b.box(-.3, -.3, .84, .3, .3, .86, 'rail_iron')  # carrier
    VEH_FN.update(veh=veh, v_taxi=taxi)
    if render: veh('v_taxi', taxi, 1.8, .8, .96)

    def auto(b, c):
        b.box(-.55, -.32, .12, .4, .32, .42, 'autoG')
        b.box(.35, -.12, .12, .62, .12, .5, 'autoG')
        b.box(.3, -.3, .42, .38, .3, .85, 'glassD')
        b.cyl(0, .85, -.55, .4, .34, 'autoY', axis='x', seg=12, ry=.45)
        b.box(-.55, -.34, .42, .4, -.3, .85, 'black'); b.box(-.55, .3, .42, .4, .34, .65, 'black')
        b.box(-.2, -.25, .42, .1, .25, .55, 'tyre')  # seat
        b.cyl(.55, .12, -.03, .03, .12, 'tyre', axis='y', seg=10)
        for y in (-.32, .32):
            b.cyl(-.4, .12, y - .04, y + .04, .12, 'tyre', axis='y', seg=10)
        b.box(.62, -.05, .35, .64, .05, .45, 'headl')
        b.box(-.56, -.25, .5, -.55, .25, .65, 'signBlk')
    VEH_FN['v_auto'] = auto
    if not render: return
    veh('v_auto', auto, 1.2, .7, 1.05)

    def bus(b, c):
        L, W = 3.0, .95
        b.box(-L / 2, -W / 2, .18, L / 2, W / 2, 1.35, 'busR')
        b.box(-L / 2, -W / 2 - .01, .75, L / 2, W / 2 + .01, .82, 'busC')
        for i in range(7):
            x = -L / 2 + .2 + i * .4
            b.box(x, -W / 2 - .01, .85, x + .32, W / 2 + .01, 1.2, 'glassD')
        b.box(L / 2, -W / 2 + .05, .5, L / 2 + .01, W / 2 - .05, 1.2, 'glassD')
        b.box(L / 2, -W / 2 + .1, 1.22, L / 2 + .02, W / 2 - .1, 1.32, 'signBlk')
        text(c, '123 COLABA', 0, W / 2 + .015, 1.27, .08, 'lampA') if False else None
        b.box(-L / 2 + .3, W / 2, .18, -L / 2 + .7, W / 2 + .01, 1.15, 'black')  # door
        for x in (-1.0, 1.0):
            for y in (-W / 2, W / 2):
                b.cyl(x, .18, y - .06, y + .06, .18, 'tyre', axis='y', seg=12)
        b.box(-L / 2, -W / 2, 1.35, L / 2, W / 2, 1.4, 'busC')
        b.box(L / 2, -.4, .3, L / 2 + .02, -.25, .4, 'headl'); b.box(L / 2, .25, .3, L / 2 + .02, .4, .4, 'headl')
    veh('v_bus', bus, 3.1, 1.0, 1.45)

    def car(b, c):
        L, W = 1.6, .78
        b.box(-L / 2, -W / 2, .14, L / 2, W / 2, .48, 'carW')
        b.box(-.45, -W / 2 + .06, .48, .3, W / 2 - .06, .78, 'glassD')
        b.box(-.43, -W / 2 + .08, .76, .28, W / 2 - .08, .8, 'carW')
        for x in (-.5, .5):
            for y in (-W / 2, W / 2):
                b.cyl(x, .14, y - .05, y + .05, .14, 'tyre', axis='y', seg=12)
        b.box(L / 2, -.3, .3, L / 2 + .02, -.18, .38, 'headl'); b.box(L / 2, .18, .3, L / 2 + .02, .3, .38, 'headl')
        b.box(-L / 2 - .01, -.3, .3, -L / 2, -.18, .38, 'lampR'); b.box(-L / 2 - .01, .18, .3, -L / 2, .3, .38, 'lampR')
    veh('v_car', car, 1.7, .8, .82)

    def train(b, c):
        L, W = 4.0, .95
        b.box(-L / 2, -W / 2, .25, L / 2, W / 2, 1.0, 'trainM')
        b.box(-L / 2, -W / 2, 1.0, L / 2, W / 2, 1.45, 'trainY')
        b.cyl(0, 1.45, -L / 2, L / 2, .48, 'trainG', axis='x', seg=14, ry=.25)
        for x in (-1.3, 0, 1.3):  # open doors
            b.box(x - .25, W / 2 - .02, .3, x + .25, W / 2 + .01, 1.35, 'black')
            b.box(x - .25, -W / 2 - .01, .3, x + .25, -W / 2 + .02, 1.35, 'black')
            b.box(x - .02, W / 2 - .02, .3, x + .02, W / 2 + .02, 1.35, 'steel')
        for x in (-1.85, -.75, .65, 1.75):
            for y in (W / 2, -W / 2):
                b.box(x - .2, y - .01, 1.0, x + .2, y + .01, 1.3, 'glassD')
                for k in range(4):
                    b.box(x - .2, y - .015, 1.03 + k * .07, x + .2, y + .015, 1.045 + k * .07, 'steel')
        for x in (-1.5, 1.5):
            b.box(x - .4, -W / 2 + .05, 0, x + .4, W / 2 - .05, .25, 'black')
        b.box(-.4, -.2, 1.62, .4, .2, 1.65, 'rail_iron')
        b.box(-.3, -.02, 1.65, .3, .02, 1.95, 'rail_iron')
    veh('v_train', train, 4.0, 1.0, 2.0, dirs={'px': (1, 0)})


# ================================================================== CHARACTERS
# ------------------------------------------------------------------ characters v2 (jointed, 8 directions)
for n, c, *rest in [('skinD', '#7a4b30', .55), ('skinM', '#93603f', .55), ('skinLt', '#b07a55', .55), ('lip', '#5a2a22', .5),
                    ('hairG', '#8a8682', .7), ('vest', '#f2efe8', .9), ('jacket', '#2b2b30', .8), ('cargo', '#7d7a5a', .9),
                    ('shoeB', '#2a1c14', .5), ('shoeW', '#e8e4dc', .6), ('bindi', '#c0102a', .4), ('glassesF', '#111111', .3),
                    ('sareeG', '#d9a520', .4), ('kurtaW', '#f4f0e6', .9), ('khakiB', '#6b5a3a', .7), ('redCheck', '#b8352a', .9)]:
    defmat(n, c, *rest, grime=.08)
CHARS = {
  'arjun':    dict(h=1.25, skin='skinM', shirt='shirtA', pants='pantsA', shoe='chappal', hair='messy', sleeves='rolled', long=True, extra=['hem', 'pocket']),
  'kabir':    dict(h=.98, skin='skinLt', shirt='shirtK', pants='shortsK', shoe='chappal', hair='mop', sleeves='short', long=False, kid=True, extra=['bag', 'baggy']),
  'havaldar': dict(h=1.35, skin='skinD', shirt='khaki', pants='khaki', shoe='shoeB', hair='short', sleeves='short', long=True, extra=['cap', 'belt', 'lathi', 'belly', 'mustache', 'pocket']),
  'pakya':    dict(h=1.32, skin='skinM', shirt='pakyaS', pants='jeans', shoe='shoeW', hair='slick', sleeves='rolled', long=True, extra=['vest', 'chain', 'shades']),
  'office':   dict(h=1.3, skin='skinLt', shirt='officeS', pants='officeP', shoe='shoeB', hair='side', sleeves='long', long=True, extra=['tie', 'briefcase', 'glasses']),
  'saree':    dict(h=1.2, skin='skinLt', shirt='saree', pants='saree', shoe='chappal', hair='bun', sleeves='short', long=True, female=True, extra=['saree', 'bindi']),
  'dabbawala':dict(h=1.28, skin='skinD', shirt='kurtaW', pants='kurtaW', shoe='chappal', hair='short', sleeves='long', long=True, extra=['gandhicap', 'kurta', 'tiffin', 'mustache']),
  'kid':      dict(h=.86, skin='skinD', shirt='kidS', pants='shortsK', shoe='chappal', hair='mop', sleeves='short', long=False, kid=True, extra=[]),
  'tourist':  dict(h=1.36, skin='skinLt', shirt='tourS', pants='cargo', shoe='shoeW', hair='side', sleeves='short', long=False, extra=['hat', 'camera', 'backpack']),
  'boss':     dict(h=1.36, skin='skinM', shirt='kurtaW', pants='kurtaW', shoe='shoeB', hair='grey', sleeves='long', long=True, extra=['kurta', 'nehru', 'chain', 'belly', 'glasses', 'mustacheG']),
}
NDIR = 8
SIT_ONLY = os.environ.get('SIT_ONLY') == '1'


def capsule(b, x, y, z0, z1, r0, r1, m, seg=12):
    b.cyl(x, y, z0, z1, r0, m, seg=seg, r2=r1, cap=False)
    b.sphere(x, y, z0, r0, m, seg=seg, rings=4)
    b.sphere(x, y, z1, r1, m, seg=seg, rings=4)


def make_char(name, sp, c):
    s = sp['h'] / 1.3
    kid = sp.get('kid'); hs = 1.18 if kid else 1.0           # kids: bigger heads
    ex = sp['extra']; fem = sp.get('female')
    root = bpy.data.objects.new(name + '_root', None); c.objects.link(root)
    knee, hip, chest, sh = .36 * s, .66 * s, .9 * s, 1.02 * s
    if kid: knee, hip, chest, sh = .31 * s, .58 * s, .82 * s, .93 * s
    bw = (1.12 if 'baggy' in ex else 1.0) * (.92 if fem else 1.0)
    P = {}

    def part(nm, fn, pivot, parent):
        bb = B(); bb.nobevel = True; fn(bb)
        o = bb.obj(f'{name}_{nm}', c, parent=parent, loc=pivot)
        for poly in o.data.polygons: poly.use_smooth = True
        P[nm] = o; return o

    # --- body (pelvis + torso + head), pivot at hip
    def body(b):
        tl = sh - hip
        b.sphere(0, 0, .02 * s, .118 * s * bw, sp['pants'], sx=1.12, sy=.82, sz=.75, seg=14, rings=6)          # pelvis
        b.cyl(0, 0, -.02 * s, tl - .04 * s, .108 * s * bw, sp['shirt'], seg=16, r2=.125 * s * bw, ry=.72)         # torso
        b.sphere(0, 0, tl - .05 * s, .13 * s * bw, sp['shirt'], sx=1.08, sy=.66, sz=.55, seg=16, rings=6)        # shoulders
        if fem:
            b.sphere(-.045 * s, .06 * s, tl - .16 * s, .05 * s, sp['shirt'], seg=10, rings=5); b.sphere(.045 * s, .06 * s, tl - .16 * s, .05 * s, sp['shirt'], seg=10, rings=5)
        if 'hem' in ex:   # untucked shirt hem
            b.cyl(0, 0, -.06 * s, .02 * s, .122 * s, sp['shirt'], seg=16, r2=.112 * s, ry=.75)
        if 'baggy' in ex:
            b.cyl(0, 0, -.1 * s, .0, .135 * s, sp['shirt'], seg=16, r2=.12 * s, ry=.78)
        if 'kurta' in ex:  # long kurta to the knee
            b.cyl(0, 0, -(hip - knee) - .04 * s, .02 * s, .15 * s, sp['shirt'], seg=16, r2=.118 * s, ry=.8)
        if 'belly' in ex:
            b.sphere(0, .05 * s, .14 * s, .13 * s, sp['shirt'], sx=1.0, sy=.85, sz=.95, seg=14, rings=6)
        if 'pocket' in ex:
            b.box(.035 * s, .088 * s, tl - .22 * s, .085 * s, .094 * s, tl - .15 * s, sp['shirt'])
        for k in range(4):
            b.sphere(0, .09 * s, .06 * s + k * (tl - .12 * s) / 4, .009 * s, 'white' if sp['shirt'] != 'whiteK' else 'gold', sy=.5, seg=6, rings=3)  # buttons
        if 'vest' in ex:
            b.box(-.05 * s, .086 * s, .1 * s, .05 * s, .092 * s, tl - .06 * s, 'vest')
        if 'nehru' in ex:
            b.cyl(0, 0, .0, tl - .05 * s, .124 * s, 'jacket', seg=16, r2=.132 * s, ry=.76, cap=False)
            b.box(-.004 * s, .099 * s, .02 * s, .004 * s, .102 * s, tl - .07 * s, 'gold')
        if 'belt' in ex:
            b.cyl(0, 0, .0, .035 * s, .118 * s * bw, 'belt', seg=16, ry=.76)
            b.box(-.02 * s, .085 * s, .005 * s, .02 * s, .095 * s, .03 * s, 'gold')
        if 'tie' in ex:
            b.box(-.016 * s, .087 * s, .06 * s, .016 * s, .097 * s, tl - .07 * s, 'tie'); b.sphere(0, .092 * s, tl - .065 * s, .02 * s, 'tie', seg=6, rings=3)
        if 'chain' in ex:
            for k in range(9):
                a = math.pi * (.15 + .7 * k / 8)
                b.sphere(math.cos(a) * .06 * s, .07 * s + math.sin(a) * .02 * s, tl - .06 * s - math.sin(a) * .07 * s, .009 * s, 'gold', seg=6, rings=3)
        if 'saree' in ex:  # draped skirt + pallu across the chest
            b.cyl(0, 0, -hip + .03 * s, .04 * s, .17 * s, 'saree', seg=18, r2=.12 * s, ry=.85)
            b.cyl(0, 0, -hip + .03 * s, -hip + .07 * s, .172 * s, 'sareeG', seg=18, r2=.168 * s, ry=.85)
            old = b.push(T(0, .0, tl - .2 * s) @ RY(math.radians(38)))
            b.box(-.035 * s, -.1 * s, -.16 * s, .035 * s, .105 * s, .16 * s, 'saree')
            b.box(-.037 * s, .1 * s, -.16 * s, .037 * s, .108 * s, .16 * s, 'sareeG')
            b.M = old
        if 'bag' in ex:
            b.box(-.1 * s, -.19 * s, .06 * s, .1 * s, -.08 * s, tl - .04 * s, 'bagK')
            b.box(-.09 * s, -.2 * s, .08 * s, .09 * s, -.185 * s, .2 * s, 'clothY')
            for xx in (-.07, .07):
                b.box((xx - .015) * s, -.1 * s, tl - .1 * s, (xx + .015) * s, .1 * s, tl - .05 * s, 'bagK')
        if 'backpack' in ex:
            b.box(-.11 * s, -.21 * s, .05 * s, .11 * s, -.08 * s, tl - .02 * s, 'cargo')
        if 'camera' in ex:
            b.box(-.05 * s, .1 * s, tl - .26 * s, .05 * s, .15 * s, tl - .19 * s, 'black'); b.cyl(0, tl - .225 * s, .15 * s, .18 * s, .022 * s, 'glassD', axis='y', seg=10)
        # neck + head
        hz = tl + .16 * s * hs
        b.cyl(0, 0, tl - .04 * s, hz - .06 * s, .042 * s, sp['skin'], seg=10)
        H = .105 * s * hs
        b.sphere(0, 0, hz, H, sp['skin'], sx=.9, sy=.98, sz=1.08, seg=18, rings=9)                            # skull
        b.sphere(0, .03 * s, hz - .045 * s * hs, H * .72, sp['skin'], sx=.95, sy=.9, sz=.7, seg=14, rings=6)    # jaw
        for xx in (-1, 1):
            b.sphere(xx * H * .9, -.005 * s, hz - .005 * s, H * .2, sp['skin'], sx=.5, seg=8, rings=4)          # ears
            b.sphere(xx * H * .34, H * .82, hz + .008 * s, H * .13, 'white', sx=1.15, sy=.45, sz=.8, seg=10, rings=5)  # eye white
            b.sphere(xx * H * .34, H * .88, hz + .006 * s, H * .075, 'eye', sy=.45, seg=8, rings=4)               # iris
            b.sphere(xx * H * .34, H * .8, hz + H * .1, H * .15, sp['skin'], sx=1.1, sy=.5, sz=.35, seg=10, rings=4)  # upper lid
            b.box(xx * H * .36 - H * .18, H * .8, hz + H * .27, xx * H * .36 + H * .18, H * .92, hz + H * .36, 'hairB' if sp['hair'] != 'grey' else 'hairG')  # brows
        b.sphere(0, H * .98, hz - H * .18, H * .14, sp['skin'], sx=.8, sz=1.2, seg=8, rings=4)                    # nose
        b.box(-H * .17, H * .86, hz - H * .5, H * .17, H * .9, hz - H * .465, 'lip')                              # mouth
        b.sphere(-H * .19, H * .85, hz - H * .46, H * .04, 'lip', seg=6, rings=3); b.sphere(H * .19, H * .85, hz - H * .46, H * .04, 'lip', seg=6, rings=3)  # smile corners
        hm = 'hairG' if sp['hair'] == 'grey' else 'hairB'
        hst = sp['hair']
        if hst in ('messy', 'mop', 'short', 'side', 'slick', 'grey', 'bun'):
            b.sphere(0, -H * .1, hz + H * .18, H * 1.04, hm, sx=.94, sy=1.02, sz=.92, seg=16, rings=8, half=True)
            b.sphere(0, -H * .35, hz + H * .02, H * .9, hm, sx=.95, sy=.75, sz=.85, seg=14, rings=6)          # back of head
        if hst == 'messy':
            for k in range(7):
                a = k * .9
                b.sphere(math.cos(a) * H * .5, math.sin(a) * H * .5 - H * .05, hz + H * .85, H * .32, hm, seg=8, rings=4)
            b.sphere(H * .3, H * .65, hz + H * .58, H * .3, hm, sz=.6, seg=8, rings=4)
        if hst == 'mop':
            b.sphere(0, H * .5, hz + H * .55, H * .62, hm, sx=1.3, sy=.6, sz=.5, seg=12, rings=5)               # fringe
            for k in range(6):
                a = k * 1.05
                b.sphere(math.cos(a) * H * .55, math.sin(a) * H * .45 - H * .1, hz + H * .78, H * .3, hm, seg=8, rings=4)
        if hst == 'side':
            b.sphere(H * .35, H * .35, hz + H * .7, H * .5, hm, sx=1.4, sz=.45, seg=10, rings=5)
        if hst == 'slick':
            b.sphere(0, H * .1, hz + H * .75, H * .75, hm, sx=1.05, sy=1.25, sz=.45, seg=12, rings=5)
        if hst == 'bun':
            b.sphere(0, -H * 1.05, hz + H * .05, H * .45, hm, seg=10, rings=5)
            b.sphere(0, H * .25, hz + H * .7, H * .7, hm, sx=1.2, sy=.8, sz=.4, seg=10, rings=5)
        if 'mustache' in ex or 'mustacheG' in ex:
            b.sphere(0, H * .9, hz - H * .33, H * .3, 'hairG' if 'mustacheG' in ex else 'hairB', sx=1.6, sy=.45, sz=.35, seg=10, rings=4)
        if 'beard' in ex:
            b.sphere(0, H * .5, hz - H * .55, H * .55, 'beardG', sx=1.1, sy=.85, sz=.75, seg=12, rings=6)
        if 'scarf' in ex:
            b.cyl(0, 0, tl - .05 * s, tl + .03 * s, .085 * s, 'scarf', seg=14, r2=.07 * s); b.box(-.09 * s, .085 * s, tl - .26 * s, -.03 * s, .105 * s, tl - .02 * s, 'scarf')
        if 'bindi' in ex:
            b.sphere(0, H * .98, hz + H * .3, H * .07, 'bindi', sy=.4, seg=6, rings=3)
        if 'shades' in ex:
            b.box(-H * .7, H * .86, hz - H * .02, H * .7, H * 1.0, hz + H * .2, 'glassesF')
        if 'glasses' in ex:
            for xx in (-1, 1):
                b.cyl(xx * H * .36, hz + .006 * s, H * .95, H * 1.0, H * .2, 'glassesF', axis='y', seg=10, r2=H * .2)
            b.box(-H * .16, H * .95, hz + H * .05, H * .16, H * 1.0, hz + H * .09, 'glassesF')
        if 'cap' in ex:
            b.cyl(0, -H * .05, hz + H * .45, hz + H * 1.25, H * 1.08, 'khaki', seg=18, r2=H * 1.12)
            b.cyl(0, -H * .05, hz + H * .45, hz + H * .65, H * 1.1, 'capBlue', seg=18)
            b.sphere(0, H * .85, hz + H * .5, H * .6, 'black', sx=1.2, sy=.8, sz=.12, seg=12, rings=4, half=True)
            b.sphere(0, H * 1.0, hz + H * .9, H * .14, 'gold', sy=.4, seg=8, rings=3)
        if 'gandhicap' in ex:
            b.box(-H * .78, -H * .95, hz + H * .55, H * .78, H * .95, hz + H * 1.25, 'kurtaW')
            b.box(-H * .78, -H * .95, hz + H * .55, H * .78, H * .95, hz + H * .65, 'whiteK')
        if 'hat' in ex:
            b.cyl(0, 0, hz + H * .6, hz + H * .68, H * 1.9, 'hatS', seg=20)
            b.cyl(0, 0, hz + H * .68, hz + H * 1.35, H * 1.0, 'hatS', seg=16, r2=H * .9)
            b.cyl(0, 0, hz + H * .68, hz + H * .82, H * 1.02, 'clothR', seg=16)
    part('body', body, (0, 0, hip), root)
    # --- legs: thigh (pivot hip) -> shin (pivot knee)
    for side, sx in (('L', -1), ('R', 1)):
        lx = sx * .068 * s * bw
        def thigh(b):
            r = .058 * s
            if sp['long'] or 'kurta' in ex:
                capsule(b, 0, 0, -(hip - knee), 0, r * .82, r, sp['pants'])
            else:
                capsule(b, 0, 0, -(hip - knee) * .45, 0, r * 1.06, r * 1.12, sp['pants'])
                capsule(b, 0, 0, -(hip - knee), -(hip - knee) * .45, r * .78, r * .85, sp['skin'])
        def shin(b):
            r = .045 * s; L_ = knee - .055 * s
            capsule(b, 0, 0, -L_, 0, r * .8, r, sp['pants'] if sp['long'] else sp['skin'])
            if sp['long']:
                b.cyl(0, 0, -L_ - .01 * s, -L_ + .05 * s, r * 1.02, sp['pants'], seg=12)
            b.sphere(0, .035 * s, -L_ - .03 * s, .05 * s, sp['shoe'], sx=.85, sy=1.75, sz=.55, seg=12, rings=5)   # foot/shoe
        th = part('thigh' + side, thigh, (lx, 0, hip), root)
        part('shin' + side, shin, (0, 0, -(hip - knee)), th)
    # --- arms: upper (pivot shoulder, child of body) -> fore (pivot elbow)
    ua, fa = .27 * s, .25 * s
    if kid: ua, fa = .23 * s, .21 * s
    for side, sx in (('L', -1), ('R', 1)):
        def upper(b):
            r = .04 * s
            sl = sp['sleeves']
            if sl in ('long', 'rolled') or sp['shirt'] in ('kurtaW',):
                capsule(b, 0, 0, -ua, 0, r * .9, r * 1.12, sp['shirt'])
            else:
                capsule(b, 0, 0, -ua, 0, r * .85, r * .95, sp['skin'])
                b.cyl(0, 0, -ua * .5, .02 * s, r * 1.3, sp['shirt'], seg=12, r2=r * 1.35)                     # short sleeve
            if 'nehru' in ex: pass
        def fore(b, sx=sx):
            r = .034 * s
            sl = sp['sleeves']
            fm = sp['shirt'] if sl == 'long' else sp['skin']
            capsule(b, 0, 0, -fa, 0, r * .82, r, fm)
            if sl == 'rolled':
                b.cyl(0, 0, -.06 * s, .015 * s, r * 1.3, sp['shirt'], seg=12)
            b.sphere(0, .01 * s, -fa - .03 * s, .038 * s, sp['skin'], sx=.75, sy=1.0, sz=1.2, seg=10, rings=5)  # hand
            if sx == 1 and 'lathi' in ex:
                b.cyl(0, .02 * s, -fa - .55 * s, -fa + .35 * s, .013 * s, 'lathi', seg=6)
            if sx == 1 and 'briefcase' in ex:
                b.box(-.03 * s, -.13 * s, -fa - .24 * s, .03 * s, .13 * s, -fa - .05 * s, 'woodD')
            if sx == 1 and 'tiffin' in ex:
                for k in range(3):
                    b.cyl(0, .0, -fa - .26 * s + k * .07 * s, -fa - .2 * s + k * .07 * s, .06 * s, 'steel', seg=12)
        up = part('upper' + side, upper, (sx * .155 * s * bw, 0, sh - hip - .045 * s), P['body'])
        part('fore' + side, fore, (0, 0, -ua), up)
    return root, P


def pose_char(P, kind, k, base_h):
    """kind: idle | walk | carry | carryidle ; k: frame index 0..5"""
    ph = 2 * math.pi * k / 6
    walk = kind in ('walk', 'carry')
    def leg(side, phi):
        th = -26 * math.sin(phi) if walk else (2 if side == 'L' else -2)
        kn = 5 + 34 * max(0, math.cos(phi)) if walk else 3
        P['thigh' + side].rotation_euler = (0, math.radians(th), 0)
        P['shin' + side].rotation_euler = (0, math.radians(kn), 0)
    leg('L', ph); leg('R', ph + math.pi)
    P['body'].location.z = base_h + (.014 * math.cos(2 * ph) if walk else 0)
    P['body'].rotation_euler = (0, math.radians(-4 if walk else 0), math.radians(5 * math.sin(ph) if walk else 0))
    if kind == 'sit':
        for sd, sg in (('L', 1), ('R', -1)):
            P['thigh' + sd].rotation_euler = (math.radians(sg * 8), math.radians(-78), 0); P['shin' + sd].rotation_euler = (0, math.radians(70), 0)
            P['upper' + sd].rotation_euler = (math.radians(sg * 8), math.radians(-42), 0); P['fore' + sd].rotation_euler = (0, math.radians(-28), 0)
    elif kind in ('carry', 'carryidle'):
        for sd in 'LR':
            P['upper' + sd].rotation_euler = (math.radians(-12 if sd == 'L' else 12), math.radians(-158), 0)
            P['fore' + sd].rotation_euler = (0, math.radians(-30), 0)
    else:
        for sd, sg in (('L', 1), ('R', -1)):
            a = sg * 24 * math.sin(ph) if walk else 0
            P['upper' + sd].rotation_euler = (math.radians(sg * -6), math.radians(a), 0)
            P['fore' + sd].rotation_euler = (0, math.radians(-14 - (12 * max(0, -a / 24) if walk else 0)), 0)


def portrait(c, name, out):
    """Close-up 3/4 bust for dialogue cards."""
    s = bpy.context.scene
    body = [o for o in c.all_objects if o.name.endswith('_body')][0]
    bpy.context.view_layer.update()
    head = body.matrix_world @ Vector((0, 0, 0))
    hz = max((body.matrix_world @ Vector(v.co)).z for v in body.data.vertices) - .16 * CHARS[name]['h'] / 1.3
    tgt = Vector((head.x, head.y, hz - .05))
    cam = bpy.data.objects.new('PCam', bpy.data.cameras.new('PCam')); cam.data.lens = 85
    s.collection.objects.link(cam)
    d = CHARS[name]['h'] / 1.3
    cam.location = tgt + Vector((1.6, .75, .12)) * d
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    key = bpy.data.objects.new('PKey', bpy.data.lights.new('PKey', 'AREA')); key.data.energy = 60 * d; key.data.size = 1.2; key.data.color = (1, .9, .78)
    key.location = tgt + Vector((1.0, -.6, .9)) * d; key.rotation_euler = (tgt - key.location).to_track_quat('-Z', 'Y').to_euler()
    s.collection.objects.link(key)
    old = s.camera; s.camera = cam
    for o in s.objects:
        if o.type == 'MESH': o.hide_render = o not in list(c.all_objects)
    s.render.resolution_x = s.render.resolution_y = 420
    s.cycles.samples = 64
    s.render.filepath = os.path.join(out, f'portrait_{name}.png')
    bpy.ops.render.render(write_still=True)
    s.camera = old
    bpy.data.objects.remove(cam); bpy.data.objects.remove(key)
    manifest[f'portrait_{name}'] = dict(w=420, h=420, ax=210, ay=210, portrait=True)


def build_chars():
    for name, spec in CHARS.items():
        if not want('c_' + name):
            continue
        c = new_coll('c_' + name)
        root, P = make_char(name, spec, c)
        base_h = P['body'].location.z
        kinds = [('idle', 1, 'idle'), ('walk', 6, 'w')]
        if name in ('arjun', 'kabir'):
            kinds += [('carry', 6, 'c'), ('carryidle', 1, 'ci'), ('sit', 1, 'sit')]
        if SIT_ONLY and name in ('arjun', 'kabir'): kinds = [('sit', 1, 'sit')]
        root.rotation_euler = (0, 0, math.atan2(1, 1) * 0 + math.pi * .12)
        pose_char(P, 'idle', 0, base_h)
        if not EXPORT_ONLY and not SIT_ONLY: portrait(c, name, SPR)
        for d in range(NDIR):
            a = d * math.pi / 4
            fx, fy = math.cos(a), math.sin(a)
            root.rotation_euler = (0, 0, math.atan2(fx, fy))
            for kind, n, tag in kinds:
                for k in range(n):
                    pose_char(P, kind, k, base_h)
                    bpy.context.view_layer.update()
                    nm = f'c_{name}_{d}_{tag}' + (str(k) if n > 1 else '')
                    finish(c, nm, glb=(d == 2 and kind == 'idle'), samples=28,
                           fixed_box=((-.5, -.5, 0), (.5, .5, 1.85)), catcher_box=((-.42, -.42), (.42, .42)), pad=.04)



# ================================================================== CITY v0.6 — new districts, ride-able vehicles, new cast
for n_, c_, *r_ in [('hutPink', '#d98a8a', .9), ('hutTeal', '#4fa39a', .9), ('hutOchre', '#c98f3a', .9), ('contR', '#a83226', .6), ('contB', '#27588f', .6),
                    ('contG', '#3d7a52', .6), ('contO', '#d07a24', .6), ('craneY', '#e0a81c', .5), ('millB', '#8f4a34', .95), ('domeG', '#1f7a56', .4),
                    ('marble', '#efeae0', .5), ('clay', '#b4623a', .95), ('jeepW', '#e9e6dc', .35), ('jeepB', '#1f3f7a', .4), ('ltR', '#ff3020', .3, 7),
                    ('ltB', '#3070ff', .3, 7), ('lens', '#fff2c0', .3, 9), ('beardG', '#b9b4aa', .8), ('scarf', '#a8443a', .9), ('kurtiT', '#2f8f8a', .85), ('jhola', '#c98f3a', .9)]:
    defmat(n_, c_, *r_)
CHARS['bashir'] = dict(h=1.33, skin='skinM', shirt='officeS', pants='cargo', shoe='chappal', hair='grey', sleeves='rolled', long=True, extra=['nehru', 'belly', 'beard', 'scarf', 'mustacheG'])
CHARS['reporter'] = dict(h=1.24, skin='skinLt', shirt='kurtiT', pants='jeans', shoe='shoeW', hair='bun', sleeves='long', long=True, female=True, extra=['glasses', 'backpack', 'camera'])


def build_city():
    global GROUND
    def hut(col, col2, floors, ladder):
        def f(b, c):
            for k in range(floors):
                z = k * 1.0; o = .08 * (k % 2)
                b.box(o, o, z, 2 - o, 2 - o, z + 1.0, [col, col2, 'brick', col][k])
                b.box(-.05, -.05, z + .96, 2.1, 2.15, z + 1.0, 'tin' if k % 2 else 'rust')
                b.box(.25, 2 - o, z, .65, 2.03, z + .75, R.choice(['wood', 'shutterB', 'shutterG'])); dress_window(b, 'y', 2 - o, 1.35, z + .28, .5, 'win', 'frame', False, False, 0)
                dress_window(b, 'x', 2 - o, .95, z + .3, .5, 'win', 'frame', False, True, 1)
            H = floors * 1.0
            b.quad([(.1, .1, H + .25), (1.9, .1, H + .25), (1.95, 1.95, H + .08), (.05, 1.95, H + .08)], 'tarp')
            for x, y in ((.4, .5), (1.5, .4), (1.2, 1.5)): b.sphere(x, y, H + .22, .12, 'tyre', sz=.45, seg=10, rings=4)
            b.cyl(1.6, 1.0, H + .1, H + .5, .2, 'sintex', seg=12)
            if ladder:
                for y in (.5, .8): b.box(2.05, y, 0, 2.09, y + .03, H - .1, 'bamboo')
                for k in range(int(H / .25)): b.box(2.05, .5, .15 + k * .25, 2.09, .83, .18 + k * .25, 'bamboo')
            for k in range(3): b.box(.3 + k * .5, 2.25, .75, .6 + k * .5, 2.26, 1.02, R.choice(['clothR', 'clothY', 'clothP', 'whiteK', 'clothB']))
            b.box(.2, 2.25, 1.02, 1.85, 2.26, 1.03, 'rail_iron')
        return f
    building('b_hut_a', hut('hutTeal', 'hutPink', 2, True), samples=32); building('b_hut_b', hut('hutPink', 'hutOchre', 3, False), samples=32)

    def kiln(b, c):
        b.box(0, 0, 0, 3, 1.5, 1.3, 'hutOchre'); b.box(-.08, -.08, 1.3, 3.1, 1.75, 1.38, 'rust'); b.box(.4, 1.5, 0, 1.2, 1.52, .95, 'black')
        b.cyl(2.3, 1.95, 0, .7, .42, 'clay', seg=16, r2=.3); b.cyl(2.3, 1.95, .7, .74, .2, 'ltR', seg=12)
        for k in range(14): b.sphere(.2 + (k % 7) * .24, 1.75 + (k // 7) * .24, .13, .11, 'clay', seg=10, rings=4)
        text(c, 'KUMBHAR', 2.1, 1.515, 1.1, .16, 'signTxt')
    building('b_kiln', kiln, samples=32)

    def container(b, c):
        for z, cols, dx in ((0, ('contR', 'contB'), 0), (1.15, ('contG', 'contO'), .15), (2.3, ('contB',), .3)):
            for k, m in enumerate(cols):
                y = k * 1.3
                b.box(dx, y, z, dx + 3.6, y + 1.2, z + 1.1, m)
                for q in range(17): b.box(dx + .1 + q * .21, y + 1.2, z + .08, dx + .18 + q * .21, y + 1.23, z + 1.02, m)
                b.box(dx + 3.6, y + .1, z + .08, dx + 3.63, y + .56, z + 1.02, 'steel'); b.box(dx + 3.6, y + .64, z + .08, dx + 3.63, y + 1.1, z + 1.02, 'steel')
    building('b_container', container, night=False, samples=32)

    def crane(b, c):
        for x in (.2, 2.6):
            for y in (.2, 2.6):
                b.box(x, y, 0, x + .22, y + .22, 6, 'craneY')
        for z in (1.8, 4.0): b.box(.2, .2, z, 2.82, .34, z + .14, 'craneY'); b.box(.2, 2.68, z, 2.82, 2.82, z + .14, 'craneY'); b.box(2.68, .2, z, 2.82, 2.82, z + .14, 'craneY')
        b.box(-.1, .1, 6, 3.1, 2.9, 6.3, 'craneY'); b.box(.2, .3, 6.3, 1.5, 1.6, 7.3, 'white'); b.box(.4, 1.6, 6.5, 1.3, 1.62, 7.1, 'glass')
        b.box(1.3, -1.2, 7.3, 1.7, 5.4, 7.6, 'craneY'); b.cyl(1.5, 4.6, 3.2, 7.3, .025, 'black', seg=6); b.box(1.3, 4.4, 3.0, 1.7, 4.8, 3.2, 'black')
        b.sphere(1.5, 1.5, 7.7, .09, 'ltR', seg=8, rings=4)
    building('b_crane', crane, samples=32)

    def mill(b, c):
        b.box(0, 0, 0, 6, 4, 2.4, 'millB')
        for k in range(5):
            x = k * 1.2; b.face([b.v(x, 0, 2.4), b.v(x, 4, 2.4), b.v(x, 4, 3.3), b.v(x, 0, 3.3)], 'glass')
            b.quad([(x, 0, 3.3), (x, 4, 3.3), (x + 1.2, 4, 2.4), (x + 1.2, 0, 2.4)], 'rust'); b.face([b.v(x, 4, 2.4), b.v(x + 1.2, 4, 2.4), b.v(x, 4, 3.3)], 'millB')
        for k in range(6):
            b.box(.3 + k, 4, .6, .9 + k, 4.03, 1.7, 'winlit' if k == 4 else 'win'); b.box(.25 + k, 4, 1.7, .95 + k, 4.06, 1.8, 'stoneD')
        for k in range(3): b.box(6, .4 + k * 1.2, .6, 6.03, 1.1 + k * 1.2, 1.7, 'win')
        b.cyl(5.2, .9, 0, 8.5, .5, 'millB', seg=16, r2=.32); b.cyl(5.2, .9, 8.2, 8.5, .4, 'black', seg=16)
        b.box(.2, 4, 1.95, 3.9, 4.06, 2.3, 'signBlk'); text(c, 'KOHINOOR COTTON MILL', 2.05, 4.065, 2.12, .2, 'signTxt')
    building('b_mill', mill, samples=32)

    def bungalow(b, c):
        b.box(0, 0, 0, 5, 4, .15, 'marble'); b.box(.5, .4, .15, 4.6, 3.0, 2.6, 'white'); b.box(.9, .4, 2.6, 4.0, 2.6, 4.6, 'white')
        for k in range(5): b.cyl(.7 + k * .92, 3.5, .15, 2.4, .09, 'marble', seg=12)
        b.box(.3, 2.9, 2.4, 4.8, 3.8, 2.6, 'cream'); b.box(.7, .2, 4.6, 4.2, 2.8, 4.75, 'tileroof')
        for k in range(4): dress_window(b, 'y', 3.0, 1.1 + k * .95, .7, 1, 'win', 'frame', False, False, 0)
        for k in range(3): dress_window(b, 'y', 2.6, 1.4 + k * .95, 3.2, 1, 'win', 'frame', False, False, 0)
        b.box(4.6, 1.0, .15, 4.63, 1.8, 1.6, 'wood'); b.box(4.8, .1, .15, 5, 3.9, .7, 'leaf'); b.box(.0, 3.85, .15, 2.0, 4.0, .7, 'leaf'); b.box(3.2, 3.85, .15, 5, 4, .7, 'leaf')
        b.box(2.0, 3.9, 0, 2.15, 4.05, 1.3, 'marble'); b.box(3.05, 3.9, 0, 3.2, 4.05, 1.3, 'marble'); text(c, 'SAWANT', 2.6, 3.81, 2.5, .16, 'gold')
    building('b_bungalow', bungalow, samples=32)

    def studio(b, c):
        b.box(0, 0, 0, 5, 4, 3, 'cream')
        for k in range(8):
            a0, a1 = math.pi * k / 8, math.pi * (k + 1) / 8
            b.quad([(0, 2 - 2 * math.cos(a0), 3 + 1.0 * math.sin(a0)), (5, 2 - 2 * math.cos(a0), 3 + 1.0 * math.sin(a0)), (5, 2 - 2 * math.cos(a1), 3 + 1.0 * math.sin(a1)), (0, 2 - 2 * math.cos(a1), 3 + 1.0 * math.sin(a1))], 'tin')
        b.box(1.2, 4, 0, 3.8, 4.04, 2.3, 'shutterR'); b.box(5, .8, .2, 5.04, 2.6, 2.0, 'shutterB'); b.box(.3, 4, 2.5, 4.7, 4.1, 2.95, 'signBlk')
        text(c, 'CHITRA NAGARI  STAGE 3', 2.5, 4.105, 2.72, .25, 'bulb')
        for k in range(8): b.sphere(.35 + k * .6, 4.13, 2.46, .04, 'bulb', seg=6, rings=3)
        b.cyl(4.4, 4.7, 0, 1.5, .03, 'black', seg=6); b.box(4.2, 4.6, 1.5, 4.6, 4.8, 1.8, 'black'); b.box(4.22, 4.8, 1.53, 4.58, 4.81, 1.77, 'lens')
    building('b_studio', studio, samples=32)

    def dargah(b, c):
        b.box(0, 0, 0, 3, 3, .25, 'marble'); b.box(.3, .3, .25, 2.7, 2.7, 2.0, 'marble'); b.box(.2, .2, 2.0, 2.8, 2.8, 2.12, 'domeG')
        for k in range(3):
            cx_ = .75 + k * .75; b.box(cx_ - .22, 2.7, .25, cx_ + .22, 2.72, 1.2, 'win'); b.cyl(cx_, 1.2, 2.699, 2.72, .22, 'win', axis='y', seg=14)
            b.box(2.7, cx_ - .22, .25, 2.72, cx_ + .22, 1.2, 'win'); b.cyl(cx_, 1.2, 2.699, 2.72, .22, 'win', axis='x', seg=14)
        b.cyl(1.5, 1.5, 2.12, 2.4, .8, 'marble', seg=20); b.sphere(1.5, 1.5, 2.4, .85, 'domeG', sz=1.1, seg=20, rings=8, half=True); b.cyl(1.5, 1.5, 3.3, 3.75, .04, 'gold', seg=6)
        for x in (.35, 2.65):
            for y in (.35, 2.65): b.cyl(x, y, .25, 2.7, .12, 'marble', seg=10); b.sphere(x, y, 2.7, .15, 'domeG', seg=10, rings=5, half=True)
        for k in range(9): b.sphere(.4 + k * .28, 2.82, 1.95, .035, 'bulb', seg=6, rings=3)
    building('b_dargah', dargah, samples=32)

    def church(b, c):
        b.box(0, 0, 0, 3, 4, 2.4, 'white')
        b.quad([(-.1, -.1, 2.4), (1.5, -.1, 3.5), (1.5, 4.1, 3.5), (-.1, 4.1, 2.4)], 'tileroof'); b.quad([(3.1, -.1, 2.4), (1.5, -.1, 3.5), (1.5, 4.1, 3.5), (3.1, 4.1, 2.4)], 'tileroof')
        b.face([b.v(0, 4, 2.4), b.v(3, 4, 2.4), b.v(1.5, 4, 3.45)], 'white'); b.box(1.1, 4, 0, 1.9, 4.03, 1.4, 'wood'); b.cyl(1.5, 1.4, 3.999, 4.03, .4, 'wood', axis='y', seg=14)
        b.cyl(1.5, 2.6, 3.999, 4.04, .3, 'glass', axis='y', seg=16)
        for k in range(3): b.box(3, .6 + k * 1.1, .8, 3.03, 1.0 + k * 1.1, 1.9, 'winlit')
        b.box(.2, 2.9, 2.4, 1.0, 3.7, 4.6, 'white'); b.cyl(.6, 3.3, 4.6, 5.6, .55, 'tileroof', r2=0, seg=4); b.box(.57, 3.28, 5.5, .63, 3.32, 6.0, 'gold'); b.box(.45, 3.28, 5.75, .75, 3.32, 5.81, 'gold')
    building('b_church', church, samples=32)

    def garage(b, c):
        b.box(0, 0, 0, 4, 1.6, 1.8, 'hutTeal'); b.box(0, 1.6, 0, .15, 3, 1.8, 'hutTeal'); b.box(-.1, -.1, 1.8, 4.1, 3.2, 1.9, 'tin')
        for x in (2.0, 3.85): b.cyl(x, 2.95, 0, 1.8, .06, 'rail_iron', seg=8)
        for k in range(5): b.cyl(.55, 2.2, k * .14, k * .14 + .13, .28, 'tyre', seg=16)
        b.box(1.2, 1.6, 0, 3.6, 1.9, .5, 'rust'); b.box(1.4, 1.65, .5, 1.8, 1.85, .7, 'signR'); b.box(2.2, 1.65, .5, 2.5, 1.85, .62, 'steel')
        b.box(.2, 3.2, 1.45, 3.9, 3.26, 1.85, 'signY'); text(c, 'USTAD GARAGE', 2.05, 3.265, 1.65, .27, 'signBlk')
        b.sphere(2, 2.4, 1.72, .06, 'bulb', seg=8, rings=4)
    building('b_garage', garage, samples=32)

    def lighthouse(b, c):
        b.cyl(1, 1, 0, .4, .95, 'stoneD', seg=18)
        for k in range(6): b.cyl(1, 1, .4 + k * 1.05, 1.45 + k * 1.05, .62 - k * .045, 'white' if k % 2 else 'signR', seg=18, r2=.575 - k * .045)
        b.cyl(1, 1, 6.7, 6.8, .6, 'rail_iron', seg=18); b.cyl(1, 1, 6.8, 7.4, .3, 'lens', seg=14); b.cyl(1, 1, 7.4, 7.9, .42, 'signR', r2=0, seg=14); b.box(.75, 1.6, .4, 1.25, 1.65, 1.2, 'wood')
    building('b_lighthouse', lighthouse, samples=32)

    def boat(b, c):
        n = 9
        for k in range(n):
            t0, t1 = k / n, (k + 1) / n; w = lambda t: .52 * math.sin(math.pi * min(1, .12 + t * .88)) ** .6 if t < 1 else .03
            z = lambda t: .45 + .35 * abs(2 * t - 1) ** 2.5
            x0, x1 = t0 * 3, t1 * 3
            for sg in (-1, 1):
                b.quad([(x0, .6, .05), (x1, .6, .05), (x1, .6 + sg * w(t1), z(t1)), (x0, .6 + sg * w(t0), z(t0))], 'contB'); b.quad([(x0, .6, .25), (x1, .6, .25), (x1, .6 + sg * w(t1) * .9, z(t1)), (x0, .6 + sg * w(t0) * .9, z(t0))], 'wood')
        b.cyl(1.3, .6, .2, 2.1, .03, 'bamboo', seg=6); b.quad([(1.3, .6, 2.1), (1.3, 1.5, 1.7), (1.3, .6, 1.4)], 'saffron')
        for k in range(4): b.sphere(2.0 + (k % 2) * .2, .5 + (k // 2) * .2, .42, .12, 'netG', seg=8, rings=4)
    c_ = None
    building('p_boat', boat, night=False, samples=24)

    def barricade(b, c):
        for x in (.1, 1.8): b.box(x, .1, 0, x + .08, .5, .05, 'signY'); b.box(x, .27, 0, x + .08, .33, .95, 'signY')
        for k in range(6): b.box(.1 + k * .3, .33, .5, .1 + (k + 1) * .3, .37, .9, 'signY' if k % 2 else 'black')
        text(c, 'POLICE', 1.0, .375, .7, .2, 'signR')
    building('p_barricade', barricade, night=False, samples=24)

    # ---- ride-able vehicles in 16 directions
    D16 = {f'd{k}': (math.cos(k * math.pi / 8), math.sin(k * math.pi / 8)) for k in range(16)}
    def whl(b, x, y, r, w=.05): b.cyl(x, r, y - w, y + w, r, 'tyre', axis='y', seg=16); b.cyl(x, r, y - w - .005, y + w + .005, r * .5, 'chrome', axis='y', seg=12)
    def scooter(b, c):
        whl(b, .42, 0, .15); whl(b, -.4, 0, .15)
        b.box(-.25, -.12, .13, .3, .12, .18, 'signB'); b.sphere(-.36, 0, .34, .2, 'signB', sx=1.3, sy=.75, sz=.85, seg=14, rings=6)
        b.box(.28, -.15, .16, .34, .15, .68, 'signB'); b.box(.3, -.02, .5, .36, .02, .92, 'chrome'); b.box(.26, -.26, .88, .32, .26, .92, 'black')
        b.sphere(.38, 0, .86, .075, 'headl', seg=10, rings=5); b.box(-.62, -.12, .5, -.02, .12, .57, 'black'); b.sphere(.42, 0, .3, .12, 'signB', sy=.6, seg=12, rings=5, half=True)
    def jeep(b, c):
        L, Wd = 1.8, .86
        b.box(-L / 2, -Wd / 2, .2, L / 2, Wd / 2, .58, 'jeepW'); b.box(-L / 2, -Wd / 2 - .005, .36, L / 2, Wd / 2 + .005, .46, 'jeepB'); b.box(-.75, -Wd / 2 + .04, .58, .3, Wd / 2 - .04, .98, 'glassD')
        b.box(-.78, -Wd / 2 + .02, .96, .32, Wd / 2 - .02, 1.03, 'jeepW')
        for x in (-.76, -.25, .28): b.box(x - .025, -Wd / 2 + .03, .58, x + .025, Wd / 2 - .03, .98, 'jeepW')
        b.box(-.32, -.28, 1.03, -.1, 0, 1.13, 'ltR'); b.box(-.32, 0, 1.03, -.1, .28, 1.13, 'ltB')
        for x in (-.58, .58):
            for y in (-Wd / 2, Wd / 2): whl(b, x, y, .19, .06)
        for y in (-.3, .3): b.sphere(L / 2, y, .44, .075, 'headl', sx=.5, seg=10, rings=5)
        b.box(L / 2, -Wd / 2, .2, L / 2 + .06, Wd / 2, .28, 'black'); text(c, 'POLICE', -.2, Wd / 2 + .008, .41, .12, 'signTxt')
    build_vehicles(render=False)
    CITY_VEH(scooter, jeep, D16)


def CITY_VEH(scooter, jeep, D16):
    src = VEH_FN
    for name, fn, L, Wd, Hh, dirs in [('v_scooter', scooter, 1.2, .55, 1.0, {'px': (1, 0), **D16}), ('v_jeep', jeep, 1.95, .9, 1.2, {'px': (1, 0), **D16}),
                                      ('v_auto', src['v_auto'], 1.2, .7, 1.05, D16), ('v_taxi', src['v_taxi'], 1.8, .8, .96, D16)]:
        src['veh'](name, fn, L, Wd, Hh, dirs=dirs)



def build_cow():
    defmat('cowW', '#e9e2d4', .9); defmat('cowG', '#b9ad9a', .9); defmat('horn', '#6a5a48', .6)
    def cow(b, c):  # sitting in the road, chewing, eternal. centred on the origin, facing +x
        b.sphere(0, 0, .27, .33, 'cowW', sx=1.45, sy=.85, sz=.78, seg=16, rings=7); b.sphere(.2, 0, .5, .17, 'cowG', sx=1.1, sy=.7, sz=.8, seg=12, rings=5)
        b.cyl(.5, 0, .3, .62, .13, 'cowW', seg=12, r2=.1); b.sphere(.62, 0, .68, .13, 'cowW', sx=1.25, sy=.8, sz=.85, seg=14, rings=6); b.sphere(.76, 0, .63, .075, 'cowG', seg=10, rings=5)
        for sg in (-1, 1):
            b.sphere(.56, sg * .15, .7, .07, 'cowG', sx=.6, sy=1.4, sz=.5, seg=8, rings=4); b.cyl(.58, sg * .07, .76, .95, .022, 'horn', seg=8, r2=.006); b.sphere(.69, sg * .085, .71, .017, 'eye', seg=6, rings=3)
            b.sphere(.38, sg * .24, .08, .08, 'cowG', sx=2.2, seg=8, rings=4); b.sphere(-.25, sg * .28, .09, .1, 'cowW', sx=2, seg=8, rings=4)
        b.cyl(-.47, .1, .05, .32, .02, 'cowG', seg=6); b.sphere(-.47, .1, .05, .045, 'eye', seg=6, rings=3)
        for k in range(10): a = k * .628; b.sphere(.47 + math.cos(a) * .04, math.sin(a) * .15, .47 + math.cos(a) * .1, .035, 'marigold' if k % 2 else 'marigoldY', seg=6, rings=3)
    c = new_coll('p_cow'); b = B(); cow(b, c); b.obj('p_cow', c); finish(c, 'p_cow', samples=32)


# ================================================================== CARRY ITEMS
def build_items():
    def item(name, fn):
        if not want(name):
            return
        c = new_coll(name)
        b = B(); fn(b); b.obj(name, c)
        finish(c, name, samples=16, shadow=False, pad=.05)
    item('i_bag', lambda b: (b.cbox(0, 0, .12, .45, .22, .24, 'clothB'), b.cbox(0, 0, .26, .14, .04, .04, 'black')))
    item('i_trunk', lambda b: (b.cbox(0, 0, .16, .7, .4, .32, 'signG'), b.cbox(0, 0, .16, .72, .42, .04, 'steel'), b.cbox(0, .21, .2, .1, .02, .06, 'gold')))
    item('i_tiffin', lambda b: [b.cyl(0, 0, k * .09, k * .09 + .08, .09, 'steel', seg=12) for k in range(4)] + [b.cbox(0, 0, .4, .04, .02, .1, 'steel')])
    item('i_bricks', lambda b: [b.cbox((i % 2) * .24 - .12, 0, (i // 2) * .1 + .05, .22, .11, .09, 'brick') for i in range(8)])
    item('i_balloons', lambda b: [b.sphere(math.cos(i * 2.1) * .12, math.sin(i * 2.1) * .12, .35 + (i % 3) * .1, .09, ['signR', 'signY', 'signB', 'clothP', 'clothG'][i % 5], sz=1.2, seg=8, rings=4) for i in range(6)])
    item('i_gajra', lambda b: (b.cyl(0, 0, 0, .12, .2, 'bamboo', seg=12), [b.sphere(math.cos(i) * .12, math.sin(i) * .12, .14, .05, 'white' if i % 2 else 'marigold', seg=6, rings=3) for i in range(7)]))
    item('i_ledger', lambda b: (b.cbox(0, 0, .03, .3, .22, .06, 'signR'), b.cbox(0, .005, .03, .28, .2, .05, 'white')))
    item('i_packet', lambda b: (b.cbox(0, 0, .08, .3, .2, .16, 'creamD'), b.cbox(0, 0, .08, .31, .03, .17, 'clothR')))


# ================================================================== MAIN
reset_scene()
for g in GROUPS:
    {'tiles': build_tiles, 'buildings': build_buildings, 'stalls': build_stalls, 'props': build_props,
     'vehicles': build_vehicles, 'chars': build_chars, 'items': build_items, 'city': build_city, 'cow': build_cow}[g]()
if not EXPORT_ONLY:
  json.dump(manifest, open(MANIFEST_PATH, 'w'), indent=0)
if not EXPORT_ONLY:
 with open(os.path.join(SPR, 'manifest.js'), 'w') as f:
    f.write('window.ASSET_MANIFEST=' + json.dumps(manifest, separators=(',', ':')) + ';\n')
# keep an editable .blend of this group, collections laid out on a grid
for i, c in enumerate([c for c in bpy.data.collections]):
    for o in c.objects:
        if o.parent is None:
            o.location.x += (i % 8) * 8; o.location.y += (i // 8) * 8
        o.hide_render = False
if not EXPORT_ONLY: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art', 'do_bhai_assets.blend' if len(GROUPS) == 7 else f'do_bhai_{"_".join(GROUPS)}.blend'), compress=True)
print('ASSETS DONE', len(manifest))
