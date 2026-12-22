"""Shared helpers for the Do Bhai asset pipeline (Blender 4.x).

Coordinate convention: everything is authored in GAME space.
  game x  -> screen right-down,  game y -> screen left-down,  z up.  1 unit = 1 map tile.
Game space is mirrored relative to Blender, so a point (gx, gy, gz) lives at Blender (gy, gx, gz).
"""
import bpy, bmesh, math, os, json
from mathutils import Vector, Matrix, Euler

K = 90.51                      # render pixels per metre (2x the in-game 45.25 px/m)
CAM_ROT = Euler((math.radians(60), 0, math.radians(135)))
CAM_R = CAM_ROT.to_matrix()


def hexlin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


# ---------------------------------------------------------------- materials
PALETTE = {}
MATS = {}


def defmat(name, col, rough=0.8, emit=0.0, metal=0.0, emit_col=None, alpha=1.0, **kw):
    PALETTE[name] = dict(col=col, rough=rough, emit=emit, metal=metal, emit_col=emit_col or col, alpha=alpha, **kw)


def mat(name):
    if name in MATS:
        return MATS[name]
    p = PALETTE[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links
    bsdf = N['Principled BSDF']
    base = hexlin(p['col'])
    bsdf.inputs['Roughness'].default_value = p['rough']
    bsdf.inputs['Metallic'].default_value = p['metal']
    if p['alpha'] < 1:
        bsdf.inputs['Alpha'].default_value = p['alpha']
    if p['emit']:
        bsdf.inputs['Base Color'].default_value = base
        bsdf.inputs['Emission Color'].default_value = hexlin(p['emit_col'])
        bsdf.inputs['Emission Strength'].default_value = p['emit']
    elif DETAIL:
        # AAA surface pass: large-scale grime noise x crevice AO x base colour, roughness breakup, micro bump
        tc = N.new('ShaderNodeTexCoord')
        nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = p.get('nscale', 3.5); nz.inputs['Detail'].default_value = 6; nz.inputs['Roughness'].default_value = .62
        L.new(tc.outputs['Object'], nz.inputs['Vector'])
        cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .35; cr.color_ramp.elements[1].position = .7
        cr.color_ramp.elements[0].color = (1 - p.get('grime', .22),) * 3 + (1,); cr.color_ramp.elements[1].color = (1.04, 1.04, 1.04, 1)
        L.new(nz.outputs['Fac'], cr.inputs['Fac'])
        ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .35; ao.samples = 8
        ar = N.new('ShaderNodeValToRGB'); ar.color_ramp.elements[0].color = (.42, .40, .44, 1); ar.color_ramp.elements[1].position = .85
        L.new(ao.outputs['AO'], ar.inputs['Fac'])
        m1 = N.new('ShaderNodeMix'); m1.data_type = 'RGBA'; m1.blend_type = 'MULTIPLY'; m1.inputs['Factor'].default_value = 1
        m1.inputs[6].default_value = base; L.new(cr.outputs['Color'], m1.inputs[7])
        m2 = N.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs['Factor'].default_value = 1
        L.new(m1.outputs[2], m2.inputs[6]); L.new(ar.outputs['Color'], m2.inputs[7])
        L.new(m2.outputs[2], bsdf.inputs['Base Color'])
        rr = N.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = max(.02, p['rough'] - .15); rr.inputs['To Max'].default_value = min(1, p['rough'] + .1)
        L.new(nz.outputs['Fac'], rr.inputs['Value']); L.new(rr.outputs['Result'], bsdf.inputs['Roughness'])
        if p['metal'] < .5 and p['rough'] > .3:
            nz2 = N.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 60; nz2.inputs['Detail'].default_value = 3
            L.new(tc.outputs['Object'], nz2.inputs['Vector'])
            bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .02
            L.new(nz2.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], bsdf.inputs['Normal'])
        bsdf.inputs['Specular IOR Level'].default_value = .4
    else:
        bsdf.inputs['Base Color'].default_value = base
    if p.get('sss'):
        bsdf.inputs['Subsurface Weight'].default_value = p['sss']; bsdf.inputs['Subsurface Radius'].default_value = (.08, .03, .02)
    m['emissive'] = bool(p['emit'])
    MATS[name] = m
    return m


DETAIL = True
BEVEL = 0.014


# ---------------------------------------------------------------- mesh builder
class B:
    """Accumulates geometry (authored in game space) into one bmesh with material slots."""

    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []
        self.M = Matrix.Identity(4)

    def mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def v(self, x, y, z):
        p = self.M @ Vector((x, y, z))
        return self.bm.verts.new((p.y, p.x, p.z))

    def face(self, vs, m):
        f = self.bm.faces.new(vs)
        f.material_index = self.mi(m)
        return f

    def box(self, x0, y0, z0, x1, y1, z1, m):
        P = [self.v(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        for f in [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]:
            self.face([P[i] for i in f], m)

    def cbox(self, cx, cy, cz, sx, sy, sz, m):  # centred box
        self.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, m)

    def quad(self, pts, m):
        self.face([self.v(*p) for p in pts], m)

    def cyl(self, cx, cy, z0, z1, r, m, seg=12, r2=None, axis='z', ry=None, cap=True):
        """Cylinder/cone. axis z: (cx,cy) centre, z0..z1 extent. axis x: cx=y, cy=z, z0..z1 along x. axis y likewise."""
        r2 = r if r2 is None else r2
        ry = ry if ry is not None else 1.0

        def P(a, rad, t):
            u, w = math.cos(a) * rad, math.sin(a) * rad * ry
            if axis == 'z':
                return (cx + u, cy + w, t)
            if axis == 'x':
                return (t, cx + u, cy + w)
            return (cx + u, t, cy + w)
        A = [2 * math.pi * i / seg for i in range(seg)]
        bot = [self.v(*P(a, r, z0)) for a in A]
        if r2 <= 0:
            apex = self.v(*P(0, 0, z1))
            for i in range(seg):
                self.face([bot[i], bot[(i + 1) % seg], apex], m)
        else:
            top = [self.v(*P(a, r2, z1)) for a in A]
            for i in range(seg):
                j = (i + 1) % seg
                self.face([bot[i], bot[j], top[j], top[i]], m)
            if cap:
                self.face(top, m)
        if cap:
            self.face(list(reversed(bot)), m)

    def sphere(self, cx, cy, cz, r, m, sx=1, sy=1, sz=1, seg=10, rings=6, half=False):
        rows = []
        lo = 0 if half else -rings
        for j in range(lo, rings + 1):
            lat = math.pi / 2 * j / rings
            z = cz + math.sin(lat) * r * sz
            rr = math.cos(lat) * r
            if abs(rr) < 1e-5:
                rows.append([self.v(cx, cy, z)])
            else:
                rows.append([self.v(cx + math.cos(2 * math.pi * i / seg) * rr * sx,
                                    cy + math.sin(2 * math.pi * i / seg) * rr * sy, z) for i in range(seg)])
        for a, b in zip(rows, rows[1:]):
            for i in range(seg):
                if len(a) == 1:
                    self.face([a[0], b[i], b[(i + 1) % seg]], m) if False else self.face([b[(i + 1) % seg], b[i], a[0]], m)
                elif len(b) == 1:
                    self.face([a[i], a[(i + 1) % seg], b[0]], m)
                else:
                    self.face([a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]], m)
        if half:
            self.face(list(reversed(rows[0])), m)

    def push(self, M):
        old = self.M
        self.M = old @ M
        return old

    def obj(self, name, coll, parent=None, loc=(0, 0, 0)):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(mat(m))
        o = bpy.data.objects.new(name, me)
        if BEVEL and not getattr(self, 'nobevel', False):
            bv = o.modifiers.new('bevel', 'BEVEL'); bv.width = BEVEL; bv.segments = 2; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(40)
            bv.use_clamp_overlap = True
        o.location = (loc[1], loc[0], loc[2])
        coll.objects.link(o)
        if parent:
            o.parent = parent
        return o


def T(x, y, z=0):
    return Matrix.Translation((x, y, z))


def RZ(a):
    return Matrix.Rotation(a, 4, 'Z')


def RX(a):
    return Matrix.Rotation(a, 4, 'X')


def RY(a):
    return Matrix.Rotation(a, 4, 'Y')


def text(coll, s, gx, gy, gz, size, m, face='py', parent=None, extrude=0.008):
    """Readable sign text standing on the +y (screen-left) or +x (screen-right) face."""
    cu = bpy.data.curves.new('txt', 'FONT')
    cu.body = s
    cu.size = size
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.extrude = extrude
    tob = bpy.data.objects.new('txt', cu)
    bpy.context.scene.collection.objects.link(tob)
    tob.location = (gy, gx, gz)
    tob.rotation_euler = (math.radians(90), 0, math.radians(90 if face == 'py' else 180))
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tob.evaluated_get(dg))
    o = bpy.data.objects.new('sign_' + s[:12], me)
    o.matrix_world = tob.matrix_world.copy()
    me.materials.clear()
    me.materials.append(mat(m))
    coll.objects.link(o)
    bpy.data.objects.remove(tob)
    if parent:
        mw = o.matrix_world.copy()
        o.parent = parent
        o.matrix_world = mw
    return o


# ---------------------------------------------------------------- scene / render
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.use_denoising = False
    s.cycles.max_bounces = 4
    s.cycles.diffuse_bounces = 2
    s.cycles.glossy_bounces = 1
    s.cycles.transparent_max_bounces = 4
    s.cycles.filter_width = 1.2
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.compression = 90
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Punchy'
    s.view_settings.exposure = .25
    w = bpy.data.worlds.new('W')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = hexlin('#9db8dc')
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.85
    s.world = w
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    cam.data.type = 'ORTHO'
    cam.data.clip_end = 500
    cam.rotation_euler = CAM_ROT
    s.collection.objects.link(cam)
    s.camera = cam
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 5.2
    sun.data.angle = math.radians(4)
    sun.data.color = (1.0, 0.86, 0.68)
    sun.rotation_euler = Euler((math.radians(38), 0, math.radians(200)))
    s.collection.objects.link(sun)
    rim = bpy.data.objects.new('Rim', bpy.data.lights.new('Rim', 'SUN'))
    rim.data.energy = 1.4; rim.data.color = (.62, .78, 1.0); rim.data.angle = math.radians(10)
    rim.rotation_euler = Euler((math.radians(70), 0, math.radians(20)))
    s.collection.objects.link(rim)
    return s


def new_coll(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def coll_objects(c):
    return [o for o in c.all_objects]


def world_bbox(objs):
    pts = []
    for o in objs:
        if o.type not in ('MESH',):
            continue
        for c in o.bound_box:
            pts.append(o.matrix_world @ Vector(c))
    return pts


def render_coll(c, name, out_dir, manifest, samples=32, shadow=True, night=False, fixed_box=None, pad=0.25, catcher_box=None):
    s = bpy.context.scene
    bpy.context.view_layer.update()
    for o in s.objects:
        if o.type in ('MESH', 'FONT', 'CURVE'):
            o.hide_render = True
    objs = coll_objects(c)
    for o in objs:
        o.hide_render = False
    if fixed_box:
        (x0, y0, z0), (x1, y1, z1) = fixed_box
        pts = [Vector((y, x, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    else:
        pts = world_bbox(objs)
    # shadow catcher
    catcher = None
    if shadow:
        xs = [p.x for p in pts]; ys = [p.y for p in pts]
        if catcher_box:
            (cx0, cy0), (cx1, cy1) = catcher_box
            bx0, bx1, by0, by1 = cy0, cy1, cx0, cx1
        else:
            bx0, bx1, by0, by1 = min(xs) - .6, max(xs) + .6, min(ys) - .6, max(ys) + .6
        me = bpy.data.meshes.new('catch')
        me.from_pydata([(bx0, by0, 0), (bx1, by0, 0), (bx1, by1, 0), (bx0, by1, 0)], [], [(0, 1, 2, 3)])
        catcher = bpy.data.objects.new('catcher', me)
        catcher.is_shadow_catcher = True
        s.collection.objects.link(catcher)
        if not fixed_box:
            pts += [Vector((x, y, 0)) for x in (bx0, bx1) for y in (by0, by1)]
    Rt = CAM_R.transposed()
    loc = [Rt @ p for p in pts]
    minx = min(p.x for p in loc) - pad; maxx = max(p.x for p in loc) + pad
    miny = min(p.y for p in loc) - pad; maxy = max(p.y for p in loc) + pad
    midx, midy = (minx + maxx) / 2, (miny + maxy) / 2
    W = max(8, int(math.ceil((maxx - minx) * K / 2)) * 2)
    H = max(8, int(math.ceil((maxy - miny) * K / 2)) * 2)
    cam = s.camera
    cam.location = CAM_R @ Vector((midx, midy, 200))
    cam.data.ortho_scale = max(W, H) / K
    s.render.resolution_x, s.render.resolution_y = W, H
    s.render.resolution_percentage = 100
    ax = W / 2 + (0 - midx) * K
    ay = H / 2 - (0 - midy) * K
    manifest[name] = dict(w=W, h=H, ax=round(ax, 2), ay=round(ay, 2))

    def go(fn, smp):
        s.cycles.samples = smp
        s.render.filepath = os.path.join(out_dir, fn + '.png')
        bpy.ops.render.render(write_still=True)

    go(name, samples)
    if night:
        if catcher:
            catcher.hide_render = True
        sun = s.objects['Sun']
        e0 = sun.data.energy; sun.data.energy = 0
        rim = s.objects['Rim']; r0 = rim.data.energy; rim.data.energy = 0
        bg = s.world.node_tree.nodes['Background'].inputs['Strength']; b0 = bg.default_value; bg.default_value = 0
        saved = []
        for m in bpy.data.materials:
            if not m.use_nodes or m.get('emissive'):
                continue
            n = m.node_tree.nodes.get('Principled BSDF')
            inp = n.inputs['Base Color']
            src = inp.links[0].from_socket if inp.links else None
            if src:
                m.node_tree.links.remove(inp.links[0])
            saved.append((m, n, tuple(inp.default_value), src))
            inp.default_value = (0, 0, 0, 1)
        go(name + '_n', max(8, samples // 2))
        for m, n, col, src in saved:
            n.inputs['Base Color'].default_value = col
            if src:
                m.node_tree.links.new(src, n.inputs['Base Color'])
        sun.data.energy = e0; bg.default_value = b0; rim.data.energy = r0
        manifest[name]['night'] = True
    if catcher:
        bpy.data.objects.remove(catcher)
