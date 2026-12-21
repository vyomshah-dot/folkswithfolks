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


def finish(c, name, glb=True, **kw):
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


def windows_on(b, x0, y0, x1, y1, z0, floors, bays_x, bays_y, wm='win', lit=.35, balcony=False, ac=True, frame='frame'):
    """Windows on the visible +y face (y=y1) along x, and +x face (x=x1) along y."""
    for f in range(floors):
        zb = z0 + f * FLOOR + .35
        for i in range(bays_x):
            cxw = x0 + (i + .5) * (x1 - x0) / bays_x
            m = 'winlit' if R.random() < lit else wm
            b.box(cxw - .17, y1, zb, cxw + .17, y1 + .02, zb + .45, m)
            b.box(cxw - .2, y1, zb - .04, cxw + .2, y1 + .05, zb, frame)
            b.box(cxw - .2, y1, zb + .45, cxw + .2, y1 + .04, zb + .49, frame)
            if balcony and i % 2 == 0:
                b.box(cxw - .3, y1, zb - .1, cxw + .3, y1 + .3, zb - .05, 'concrete')
                for k in range(5):
                    xx = cxw - .28 + k * .14
                    b.box(xx, y1 + .27, zb - .05, xx + .02, y1 + .29, zb + .22, 'rail_iron')
                b.box(cxw - .3, y1 + .27, zb + .2, cxw + .3, y1 + .3, zb + .23, 'rail_iron')
            elif ac and R.random() < .25:
                b.box(cxw - .14, y1, zb - .3, cxw + .14, y1 + .18, zb - .08, 'ac')
        for j in range(bays_y):
            cyw = y0 + (j + .5) * (y1 - y0) / bays_y
            m = 'winlit' if R.random() < lit else wm
            b.box(x1, cyw - .17, zb, x1 + .02, cyw + .17, zb + .45, m)
            b.box(x1, cyw - .2, zb - .04, x1 + .05, cyw + .2, zb, frame)
            b.box(x1, cyw - .2, zb + .45, x1 + .04, cyw + .2, zb + .49, frame)
            if balcony and j % 2 == 1:
                b.box(x1, cyw - .3, zb - .1, x1 + .3, cyw + .3, zb - .05, 'concrete')
                for k in range(5):
                    yy = cyw - .28 + k * .14
                    b.box(x1 + .27, yy, zb - .05, x1 + .29, yy + .02, zb + .22, 'rail_iron')
                b.box(x1 + .27, cyw - .3, zb + .2, x1 + .3, cyw + .3, zb + .23, 'rail_iron')
            elif ac and R.random() < .25:
                b.box(x1, cyw - .14, zb - .3, x1 + .18, cyw + .14, zb - .08, 'ac')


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


# ================================================================== VEHICLES
DIRS = {'px': (1, 0), 'py': (0, 1), 'nx': (-1, 0), 'ny': (0, -1)}


def build_vehicles():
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
    veh('v_taxi', taxi, 1.8, .8, .96)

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
CHARS = {
    #       h      skin     shirt      pants      hair    extras
    'arjun': dict(h=1.25, skin='skin', shirt='shirtA', pants='pantsA', hair='hairB', long=True, extra=['sleeves']),
    'kabir': dict(h=.95, skin='skinL', shirt='shirtK', pants='shortsK', hair='hairB', long=False, extra=['bag']),
    'havaldar': dict(h=1.35, skin='skin', shirt='khaki', pants='khaki', hair='hairB', long=True, extra=['cap', 'belt', 'lathi', 'belly', 'mustache']),
    'pakya': dict(h=1.3, skin='skin', shirt='pakyaS', pants='jeans', hair='hairB', long=True, extra=['chain', 'shades']),
    'office': dict(h=1.3, skin='skinL', shirt='officeS', pants='officeP', hair='hairB', long=True, extra=['tie', 'briefcase']),
    'saree': dict(h=1.2, skin='skinL', shirt='saree', pants='saree', hair='hairB', long=True, extra=['saree', 'bun']),
    'dabbawala': dict(h=1.28, skin='skin', shirt='whiteK', pants='whiteK', hair='hairB', long=True, extra=['gandhicap', 'tiffin']),
    'kid': dict(h=.85, skin='skin', shirt='kidS', pants='shortsK', hair='hairB', long=False, extra=[]),
    'tourist': dict(h=1.35, skin='skinL', shirt='tourS', pants='hatS', hair='clothY', long=False, extra=['hat', 'camera']),
    'boss': dict(h=1.35, skin='skin', shirt='whiteK', pants='whiteK', hair='hairB', long=True, extra=['chain', 'belly', 'shades']),
}
POSES = {'idle': (0, 0, 0), 'w1': (28, -28, 0), 'w2': (-28, 28, 0), 'c1': (24, -24, 1), 'c2': (-24, 24, 1), 'ci': (0, 0, 1)}


def make_char(name, spec, c):
    s = spec['h'] / 1.25
    root = bpy.data.objects.new(name + '_root', None); c.objects.link(root)
    hip = .58 * s

    def part(nm, fn, pivot):
        b = B(); fn(b)
        o = b.obj(f'{name}_{nm}', c, parent=root, loc=pivot)
        return o
    legw = .085 * s
    parts = {}
    for side, sx in (('L', -.075), ('R', .075)):
        def leg(b, sx=sx):
            if spec['long']:
                b.box(-legw, -legw, -hip + .06 * s, legw, legw, 0, spec['pants'])
            else:
                b.box(-legw, -legw, -hip * .45, legw, legw, 0, spec['pants'])
                b.box(-legw * .8, -legw * .8, -hip + .06 * s, legw * .8, legw * .8, -hip * .45, spec['skin'])
            b.box(-legw, -legw * .9, -hip, legw, legw * 1.6, -hip + .05 * s, 'chappal')
        if 'saree' in spec['extra']:
            def leg(b):
                b.box(-legw * .7, -legw * .7, -hip + .05 * s, legw * .7, legw * .7, 0, spec['skin'])
                b.box(-legw, -legw * .9, -hip, legw, legw * 1.6, -hip + .05 * s, 'chappal')
        parts['leg' + side] = part('leg' + side, leg, (sx * s, 0, hip))
    tor_h = .42 * s
    sh = hip + tor_h

    def torso(b):
        bw = .17 * s
        b.box(-bw, -.1 * s, hip - .04, bw, .1 * s, sh, spec['shirt'])
        b.cyl(0, 0, sh, sh + .07 * s, .045 * s, spec['skin'], seg=8)
        hs = .145 * s; hz = sh + .2 * s
        b.sphere(0, 0, hz, hs, spec['skin'], seg=14, rings=7)
        b.sphere(0, -.035 * s, hz + .035 * s, hs * 1.02, spec['hair'], sy=1.0, seg=14, rings=7, half=True)
        b.box(-hs, -.06 * s, hz - .02 * s, hs, .02 * s, hz + .04 * s, spec['hair'])
        for ex_ in (-1, 1):
            b.box(ex_ * .055 * s - .022 * s, hs * .86, hz - .005 * s, ex_ * .055 * s + .022 * s, hs * .92, hz + .03 * s, 'white')
            b.box(ex_ * .05 * s - .012 * s, hs * .9, hz - .002 * s, ex_ * .05 * s + .012 * s, hs * .95, hz + .026 * s, 'eye')
        b.box(-.04 * s, hs * .84, hz - .07 * s, .04 * s, hs * .9, hz - .055 * s, 'woodD')
        b.sphere(0, hs * .95, hz - .025 * s, .022 * s, spec['skin'], seg=6, rings=3)
        ex = spec['extra']
        if 'belly' in ex:
            b.sphere(0, .05 * s, hip + .15 * s, .16 * s, spec['shirt'], sy=.8, seg=10, rings=5)
        if 'mustache' in ex:
            b.box(-.05 * s, .14 * s, sh + .14 * s, .05 * s, .155 * s, sh + .16 * s, 'hairB')
        if 'belt' in ex:
            b.box(-bw - .005, -.105 * s, hip + .02, bw + .005, .105 * s, hip + .06, 'belt')
        if 'cap' in ex:
            b.cyl(0, 0, sh + .3 * s, sh + .4 * s, .16 * s, 'khaki', seg=12)
            b.cyl(0, 0, sh + .28 * s, sh + .31 * s, .16 * s, 'capBlue', seg=12)
            b.box(-.1 * s, .1 * s, sh + .28 * s, .1 * s, .24 * s, sh + .3 * s, 'black')
        if 'gandhicap' in ex:
            b.box(-.11 * s, -.15 * s, sh + .3 * s, .11 * s, .15 * s, sh + .39 * s, 'whiteK')
        if 'hat' in ex:
            b.cyl(0, 0, sh + .3 * s, sh + .32 * s, .26 * s, 'hatS', seg=14)
            b.cyl(0, 0, sh + .32 * s, sh + .42 * s, .15 * s, 'hatS', seg=12)
        if 'chain' in ex:
            b.box(-.08 * s, .1 * s, sh - .12 * s, .08 * s, .11 * s, sh - .1 * s, 'gold')
        if 'shades' in ex:
            b.box(-.09 * s, .14 * s, sh + .19 * s, .09 * s, .16 * s, sh + .235 * s, 'black')
        if 'tie' in ex:
            b.box(-.02 * s, .1 * s, sh - .25 * s, .02 * s, .11 * s, sh - .02 * s, 'tie')
        if 'bag' in ex:
            b.box(-.13 * s, -.2 * s, hip + .05, .13 * s, -.1 * s, sh - .02, 'bagK')
            b.box(-.12 * s, -.1 * s, sh - .06, -.09 * s, .1 * s, sh - .02, 'bagK'); b.box(.09 * s, -.1 * s, sh - .06, .12 * s, .1 * s, sh - .02, 'bagK')
        if 'saree' in ex:
            b.cyl(0, 0, .02, hip + .04, .2 * s, 'saree', r2=.16 * s, seg=12)
            b.box(-.17 * s, -.11 * s, sh - .25 * s, .05 * s, .11 * s, sh - .2 * s, 'sareeB')
        if 'bun' in ex:
            b.sphere(0, -.15 * s, sh + .22 * s, .07 * s, 'hairB', seg=8, rings=4)
        if 'camera' in ex:
            b.box(-.06 * s, .1 * s, sh - .2 * s, .06 * s, .16 * s, sh - .12 * s, 'black')
        if 'sleeves' in ex:
            b.box(-.17 * s, .1 * s, hip + .2 * s, .17 * s, .105 * s, hip + .23 * s, 'shirtA')
    parts['torso'] = part('torso', torso, (0, 0, 0))
    for side, sx in (('L', -1), ('R', 1)):
        def arm(b, sx=sx):
            aw = .05 * s
            b.box(-aw, -aw, -.36 * s, aw, aw, 0, spec['shirt'] if spec['long'] else spec['skin'])
            b.box(-aw * 1.2, -aw * 1.2, -.16 * s, aw * 1.2, aw * 1.2, .02, spec['shirt'])
            b.sphere(0, 0, -.38 * s, .045 * s, spec['skin'], seg=6, rings=3)
            if sx == 1 and 'lathi' in spec['extra']:
                b.cyl(0, 0, -.9 * s, .1, .015 * s, 'lathi', seg=6)
            if sx == 1 and 'briefcase' in spec['extra']:
                b.box(-.03 * s, -.15 * s, -.6 * s, .03 * s, .15 * s, -.4 * s, 'woodD')
            if sx == 1 and 'tiffin' in spec['extra']:
                b.cyl(0, 0, -.62 * s, -.4 * s, .07 * s, 'steel', seg=8)
        parts['arm' + side] = part('arm' + side, arm, (sx * .225 * s, 0, sh - .03 * s))
    return root, parts


def build_chars():
    for name, spec in CHARS.items():
        if not want('c_' + name):
            continue
        c = new_coll('c_' + name)
        root, parts = make_char(name, spec, c)
        poses = POSES if name in ('arjun', 'kabir') else {k: v for k, v in POSES.items() if not k.startswith('c')}
        for dn, (fx, fy) in DIRS.items():
            root.rotation_euler = (0, 0, math.atan2(fx, fy))
            for pn, (l, a, carry) in poses.items():
                # legs swing about game-x axis == blender Y axis
                parts['legL'].rotation_euler = (0, math.radians(l), 0)
                parts['legR'].rotation_euler = (0, math.radians(-l), 0)
                if carry:
                    parts['armL'].rotation_euler = (0, math.radians(-165), 0)
                    parts['armR'].rotation_euler = (0, math.radians(-165), 0)
                else:
                    parts['armL'].rotation_euler = (0, math.radians(a * .8), 0)
                    parts['armR'].rotation_euler = (0, math.radians(-a * .8), 0)
                bpy.context.view_layer.update()
                nm = f'c_{name}_{dn}_{pn}'
                finish(c, nm, glb=(dn == 'py' and pn == 'idle'), samples=20,
                       fixed_box=((-.45, -.45, 0), (.45, .45, 1.95)), catcher_box=((-.4, -.4), (.4, .4)), pad=.05)
        for p in parts.values():
            p.rotation_euler = (0, 0, 0)
        root.rotation_euler = (0, 0, 0)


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
     'vehicles': build_vehicles, 'chars': build_chars, 'items': build_items}[g]()
json.dump(manifest, open(MANIFEST_PATH, 'w'), indent=0)
with open(os.path.join(SPR, 'manifest.js'), 'w') as f:
    f.write('window.ASSET_MANIFEST=' + json.dumps(manifest, separators=(',', ':')) + ';\n')
# keep an editable .blend of this group, collections laid out on a grid
for i, c in enumerate([c for c in bpy.data.collections]):
    for o in c.objects:
        if o.parent is None:
            o.location.x += (i % 8) * 8; o.location.y += (i // 8) * 8
        o.hide_render = False
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'art', 'do_bhai_assets.blend' if len(GROUPS) == 7 else f'do_bhai_{"_".join(GROUPS)}.blend'), compress=True)
print('ASSETS DONE', len(manifest))
