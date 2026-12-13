"""Пуф за фото: модель, запікання букле й AO, експорт GLB і контрольний рендер.

blender -b -P build_pufa.py -- <length_m> <out.glb> <tex_dir> [render_prefix]

Осі Blender: X — довжина, Y — глибина (перед = −Y), Z — вгору.
Петлі кришки — на задньому довгому боці (+Y); піднімається передній край (−Y).
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

argv = sys.argv[sys.argv.index("--") + 1 :]
L = float(argv[0])
OUT = argv[1]
TEX = argv[2]
RENDER = argv[3] if len(argv) > 3 else ""
BAKE_RES = 2048

# --- Розміри (м), пропорції з фото ------------------------------------------
D = min(0.384, L)
LEG_H = 0.105
FRAME_H = 0.042
WALL = 0.016
FLOOR_T = 0.01
CUSH_H = 0.122
BOX_TOP = LEG_H + FRAME_H
CUSH_INSET = 0.002
CUSH_RX = 0.036  # заокруглення в плані
CUSH_RZ = 0.05  # заокруглення по висоті
PIPING_R = 0.0042
BOUCLE_TILE = 0.13  # фізичний розмір плитки букле
WALNUT_TILE_V = FRAME_H * 1.15
WALNUT_TILE_U = WALNUT_TILE_V * 3.5

# --- Сцена -------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.unit_settings.system = "METRIC"
cprefs = bpy.context.preferences.addons["cycles"].preferences
for dev_type in ("OPTIX", "CUDA"):
    try:
        cprefs.compute_device_type = dev_type
        cprefs.get_devices()
        if any(d.type == dev_type for d in cprefs.devices):
            break
    except TypeError:
        continue
for d in cprefs.devices:
    d.use = True
scene.cycles.device = "GPU"

export_col = scene.collection


def link(ob):
    export_col.objects.link(ob)
    return ob


def mesh_object(name, bm, mat=None, smooth=True):
    if smooth:
        for f in bm.faces:
            f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    if mat:
        me.materials.append(mat)
    return ob


def set_parent(child, parent):
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_world = mw


def box_bm(size, center, bm=None):
    bm = bm or bmesh.new()
    res = bmesh.ops.create_cube(bm, size=1.0)
    for v in res["verts"]:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + Vector(center)
    return bm


def uv_metres(bm, tile_u, tile_v, along="x"):
    """UV у метрах; на горизонтальних гранях u іде вздовж `along` (волокна дерева)."""
    uv = bm.loops.layers.uv.verify()
    bm.normal_update()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            c = loop.vert.co
            if az >= ax and az >= ay:
                u, v = (c.x, c.y) if along == "x" else (c.y, c.x)
            elif ax >= ay:
                u, v = c.y, c.z
            else:
                u, v = c.x, c.z
            loop[uv].uv = (u / tile_u, v / tile_v)


def bevel_modifier(ob, width, segments=2):
    m = ob.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.harden_normals = False
    return m


# --- Матеріали ---------------------------------------------------------------
def image(name, colorspace="sRGB"):
    img = bpy.data.images.load(os.path.join(TEX, name), check_existing=True)
    img.colorspace_settings.name = colorspace
    return img


def principled(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, tex=None, coat=0.0, sheen=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if coat:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.35
    if sheen:
        bsdf.inputs["Sheen Weight"].default_value = sheen
        bsdf.inputs["Sheen Roughness"].default_value = 0.6
    if tex:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = image(tex)
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


M_WALNUT = principled("Walnut", rough=0.42, tex="walnut.png", coat=0.25)
M_METAL = principled("LegMetal", srgb("#1f1f21"), rough=0.38, metal=0.85)
M_BRASS = principled("Brass", srgb("#d4af6a"), rough=0.32, metal=0.55)
M_LINING = principled("Lining", srgb("#c4bcaf"), rough=0.95)
M_DUST = principled("DustCover", srgb("#2c2927"), rough=1.0)
M_LEATHER = principled("Leather", srgb("#7a4528"), rough=0.55)
M_LEATHER_DARK = principled("LeatherStrap", srgb("#4e2a17"), rough=0.5)
M_PAGES = principled("Pages", srgb("#ece3d2"), rough=0.9)
M_KNIT = {
    n: principled(n, rough=1.0, tex=f"{n}.png", sheen=0.4)
    for n in ("knit_cream", "knit_taupe", "knit_fringe", "knit_rust")
}

# --- Подушка: м'який брусок з кантом ----------------------------------------


def axis_points(half, r, n_edge, step):
    inner = half - r
    n_mid = max(2, round(2 * inner / step))
    pts = [-half + r * (i / n_edge) for i in range(n_edge)]
    pts += [-inner + 2 * inner * (i / n_mid) for i in range(n_mid + 1)]
    pts += [inner + r * (i / n_edge) for i in range(1, n_edge + 1)]
    return pts


def make_deform(hx, hy, hz, crown, bulge, lump):
    def smooth(a, b, x):
        t = min(1.0, max(0.0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)

    def deform(p):
        fx = max(0.0, 1 - (p.x / hx) ** 2)
        fy = max(0.0, 1 - (p.y / hy) ** 2)
        fz = max(0.0, 1 - (p.z / hz) ** 2)
        q = p.copy()
        q.z += crown * fx * fy * smooth(0, hz, p.z)
        q.x += math.copysign(1, p.x) * bulge * fz * fy * smooth(hx * 0.6, hx, abs(p.x))
        q.y += math.copysign(1, p.y) * bulge * fz * fx * smooth(hy * 0.6, hy, abs(p.y))
        if lump:
            # Нерівності набивки: легкі горбки, сильніші на верху
            n = noise.noise(p * 9.0) * 0.7 + noise.noise(p * 23.0) * 0.3
            q.z += lump * n * smooth(0, hz, p.z) * fx * fy
        return q

    return deform


def soft_box(w, d, h, rx, rz, crown=0.0, bulge=0.0, lump=0.0, step=0.008, n_edge=8):
    hx, hy, hz = w / 2, d / 2, h / 2
    xs = axis_points(hx, rx, n_edge, step)
    ys = axis_points(hy, rx, n_edge, step)
    zs = axis_points(hz, rz, n_edge, step)
    bm = bmesh.new()
    cache = {}

    def vert(x, y, z):
        key = (round(x, 7), round(y, 7), round(z, 7))
        v = cache.get(key)
        if v is None:
            v = bm.verts.new((x, y, z))
            cache[key] = v
        return v

    def grid(us, vs, fn):
        for i in range(len(us) - 1):
            for j in range(len(vs) - 1):
                a = vert(*fn(us[i], vs[j]))
                b = vert(*fn(us[i + 1], vs[j]))
                c = vert(*fn(us[i + 1], vs[j + 1]))
                e = vert(*fn(us[i], vs[j + 1]))
                bm.faces.new((a, b, c, e))

    grid(xs, ys, lambda u, v: (u, v, hz))
    grid(xs, ys, lambda u, v: (u, v, -hz))
    grid(xs, zs, lambda u, v: (u, hy, v))
    grid(xs, zs, lambda u, v: (u, -hy, v))
    grid(ys, zs, lambda u, v: (hx, u, v))
    grid(ys, zs, lambda u, v: (-hx, u, v))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    ix, iy, iz = hx - rx, hy - rx, hz - rz
    deform = make_deform(hx, hy, hz, crown, bulge, lump)
    for v in bm.verts:
        p = v.co
        c = Vector((max(-ix, min(ix, p.x)), max(-iy, min(iy, p.y)), max(-iz, min(iz, p.z))))
        o = Vector(((p.x - c.x) / rx, (p.y - c.y) / rx, (p.z - c.z) / rz))
        if o.length > 1e-9:
            o.normalize()
            p = Vector((c.x + o.x * rx, c.y + o.y * rx, c.z + o.z * rz))
        v.co = deform(p)
    return bm, deform


def piping(w, d, h, rx, rz, deform, side, radius):
    hx, hy, hz = w / 2, d / 2, h / 2
    ix, iy = hx - rx, hy - rx
    s = math.sqrt(0.5)
    rc = rx * s + radius * 0.5
    z = (hz - rz + rz * s + radius * 0.5) * (1 if side == "top" else -1)
    pts = []
    corners = [(ix, iy, 0.0), (-ix, iy, math.pi / 2), (-ix, -iy, math.pi), (ix, -iy, 1.5 * math.pi)]
    for k, (cx, cy, a0) in enumerate(corners):
        for i in range(12):
            a = a0 + (i / 12) * (math.pi / 2)
            pts.append(Vector((cx + math.cos(a) * rc, cy + math.sin(a) * rc, z)))
        nx, ny, _ = corners[(k + 1) % 4]
        a1 = a0 + math.pi / 2
        p0 = Vector((cx + math.cos(a1) * rc, cy + math.sin(a1) * rc, z))
        p1 = Vector((nx + math.cos(a1) * rc, ny + math.sin(a1) * rc, z))
        n = max(2, int((p1 - p0).length / 0.02))
        for i in range(n):
            pts.append(p0.lerp(p1, i / n))
    pts = [deform(p) for p in pts]

    cu = bpy.data.curves.new(f"piping_{side}", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = 2
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, pt in zip(sp.points, pts):
        p.co = (pt.x, pt.y, pt.z, 1)
    sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new(f"piping_{side}", cu))
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    return bm


# Кришка: порожній вузол на осі петель, подушка всередині
lid = link(bpy.data.objects.new("Lid", None))
lid.location = (0, D / 2, BOX_TOP)

cw, cd = L - 2 * CUSH_INSET, D - 2 * CUSH_INSET
cush_bm, cush_deform = soft_box(
    cw, cd, CUSH_H, CUSH_RX, CUSH_RZ, crown=0.01, bulge=0.006, lump=0.003, step=0.013, n_edge=7
)
for side in ("top", "bottom"):
    pbm = piping(cw, cd, CUSH_H, CUSH_RX, CUSH_RZ, cush_deform, side, PIPING_R)
    tmp = bpy.data.meshes.new("tmp")
    pbm.to_mesh(tmp)
    pbm.free()
    cush_bm.from_mesh(tmp)
    bpy.data.meshes.remove(tmp)
bmesh.ops.translate(cush_bm, verts=cush_bm.verts, vec=Vector((0, 0, BOX_TOP + CUSH_H / 2)))
cushion = mesh_object("Cushion", cush_bm)

# Пилозахисна тканина під подушкою (видно, коли кришка відкрита)
dust_bm = bmesh.new()
bmesh.ops.create_grid(dust_bm, x_segments=1, y_segments=1, size=0.5)
for v in dust_bm.verts:
    # На все дно: у закритому стані між подушкою й рамою видно темний шов, як на фото
    v.co = Vector((v.co.x * (cw - 0.006), v.co.y * (cd - 0.006), BOX_TOP - 0.0006))
bmesh.ops.reverse_faces(dust_bm, faces=dust_bm.faces)
dust = mesh_object("DustCover", dust_bm, M_DUST, smooth=False)

# --- Рама: горіховий лоток -------------------------------------------------
frame_bm = bmesh.new()
z_wall = LEG_H + FRAME_H / 2
for s in (-1, 1):
    box_bm((L, WALL, FRAME_H), (0, s * (D / 2 - WALL / 2), z_wall), frame_bm)
uv_metres(frame_bm, WALNUT_TILE_U, WALNUT_TILE_V, "x")
frame_long = mesh_object("FrameLong", frame_bm, M_WALNUT, smooth=False)
bevel_modifier(frame_long, 0.0012)

ends_bm = bmesh.new()
for s in (-1, 1):
    box_bm((WALL, D - 2 * WALL, FRAME_H), (s * (L / 2 - WALL / 2), 0, z_wall), ends_bm)
uv_metres(ends_bm, WALNUT_TILE_U, WALNUT_TILE_V, "y")
frame_ends = mesh_object("FrameEnds", ends_bm, M_WALNUT, smooth=False)
bevel_modifier(frame_ends, 0.0012)

bottom_bm = box_bm((L - 2 * WALL, D - 2 * WALL, FLOOR_T), (0, 0, LEG_H + FLOOR_T / 2))
uv_metres(bottom_bm, WALNUT_TILE_U, WALNUT_TILE_V, "x")
mesh_object("FrameBottom", bottom_bm, M_WALNUT, smooth=False)

# Світла оббивка всередині й перегородка
lin_bm = bmesh.new()
floor_z = LEG_H + FLOOR_T
in_h = FRAME_H - FLOOR_T
box_bm((L - 2 * WALL, D - 2 * WALL, 0.002), (0, 0, floor_z + 0.001), lin_bm)
for s in (-1, 1):
    box_bm((L - 2 * WALL, 0.002, in_h), (0, s * (D / 2 - WALL - 0.001), floor_z + in_h / 2), lin_bm)
    box_bm((0.002, D - 2 * WALL, in_h), (s * (L / 2 - WALL - 0.001), 0, floor_z + in_h / 2), lin_bm)
big = L >= 0.6
if big:
    box_bm((0.008, D - 2 * WALL, in_h - 0.004), (0, 0, floor_z + (in_h - 0.004) / 2), lin_bm)
mesh_object("Lining", lin_bm, M_LINING, smooth=False)

# --- Ніжки: горизонтальна консоль під рамою + звужена ніжка -------------------
legs_bm = bmesh.new()
for sx in (-1, 1):
    for sy in (-1, 1):
        lx = sx * (L / 2 - 0.07)
        ly = sy * (D / 2 - 0.032)
        # консоль уздовж довжини, від ніжки до кута
        box_bm((0.07, 0.02, 0.008), (lx + sx * 0.028, ly, LEG_H - 0.004), legs_bm)
        # ніжка: прямокутний переріз, звужується донизу і трохи відхилена назовні
        bm2 = bmesh.new()
        res = bmesh.ops.create_cube(bm2, size=1.0)
        for v in res["verts"]:
            t = (v.co.z + 0.5)  # 0 — низ, 1 — верх
            wx = 0.014 + 0.012 * t
            wy = 0.013 + 0.007 * t
            z = t * (LEG_H - 0.006)
            off = (1 - t) * 0.004
            v.co = Vector((lx + v.co.x * wx + sx * off, ly + v.co.y * wy + sy * off * 0.4, z))
        tmp = bpy.data.meshes.new("tmp")
        bm2.to_mesh(tmp)
        bm2.free()
        legs_bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
legs = mesh_object("Legs", legs_bm, M_METAL, smooth=False)
bevel_modifier(legs, 0.0015)

# Латунна табличка на торці з петлями
plaque_bm = box_bm((0.0016, 0.07, 0.028), (L / 2 + 0.0008, 0, z_wall))
plaque = mesh_object("Plaque", plaque_bm, M_BRASS, smooth=False)
bevel_modifier(plaque, 0.0006)

# --- Вміст: пледи й книжки --------------------------------------------------


def blanket(name, w, d, layers, th, mat, pos, rot=0.0, fringe_side=None):
    bm = bmesh.new()
    rng = 0
    for i in range(layers):
        lb, _ = soft_box(w - i * 0.006, d - i * 0.004, th, 0.012, th / 2 - 0.0004, crown=0.002, bulge=0.002, lump=0.0015, step=0.022, n_edge=4)
        bmesh.ops.translate(lb, verts=lb.verts, vec=Vector(((i % 2) * 0.004 - 0.002, (i % 2) * -0.003, th / 2 + i * th * 0.92)))
        tmp = bpy.data.meshes.new("tmp")
        lb.to_mesh(tmp)
        lb.free()
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
    if fringe_side:
        top = layers * th * 0.92 + th * 0.1
        count = int(d / 0.007)
        for i in range(count):
            rng = (rng * 1103515245 + 12345 + i * 7919) % 2147483647
            r1 = (rng % 1000) / 1000
            y = -d / 2 + 0.008 + (d - 0.016) * i / (count - 1)
            length = 0.035 + r1 * 0.02
            droop = 1.0 + r1 * 0.35
            x0 = fringe_side * (w / 2 - 0.004)
            cone = bmesh.ops.create_cone(bm, cap_ends=False, segments=5, radius1=0.0016, radius2=0.001, depth=length)
            direction = Vector((fringe_side * math.cos(droop), 0, -math.sin(droop)))
            start = Vector((x0, y, top))
            m = Matrix.Translation(start + direction * (length / 2)) @ (
                Vector((0, 0, 1)).rotation_difference(direction).to_matrix().to_4x4()
            )
            bmesh.ops.transform(bm, matrix=m, verts=cone["verts"])
    uv_metres(bm, 0.08, 0.08, "x")
    ob = mesh_object(name, bm, mat)
    ob.location = pos
    ob.rotation_euler.z = rot
    return ob


def book(name, w, d, h, pos, rot):
    bm = bmesh.new()
    box_bm((w, d, 0.003), (0, 0, 0.0015), bm)
    box_bm((w, d, 0.003), (0, 0, h - 0.0015), bm)
    box_bm((0.003, d, h), (-w / 2 + 0.0015, 0, h / 2), bm)
    cover = mesh_object(name + "Cover", bm, M_LEATHER, smooth=False)
    pages = mesh_object(name + "Pages", box_bm((w - 0.007, d - 0.006, h - 0.006), (0.002, 0, h / 2)), M_PAGES, smooth=False)
    strap = mesh_object(name + "Strap", box_bm((0.012, d + 0.002, h + 0.002), (w * 0.2, 0, h / 2)), M_LEATHER_DARK, smooth=False)
    for ob in (cover, pages, strap):
        ob.location = pos
        ob.rotation_euler.z = rot


bay_w = (L / 2 - WALL - 0.004) if big else (L - 2 * WALL)
bw = min(0.3, bay_w - 0.03)
bd = D - 2 * WALL - 0.05
hinge_bay_x = (L / 4) if big else 0.0
blanket("BlanketRust", bw, bd, 2, 0.018, M_KNIT["knit_rust"], (hinge_bay_x, 0.0, floor_z))
blanket("BlanketCream", bw - 0.02, bd - 0.03, 2, 0.02, M_KNIT["knit_cream"], (hinge_bay_x + 0.006, -0.008, floor_z + 0.034), rot=0.03)
book("BookA", 0.15, 0.21, 0.018, (hinge_bay_x - 0.01, 0.01, floor_z + 0.072), 1.45)
book("BookB", 0.14, 0.2, 0.016, (hinge_bay_x + 0.004, 0.012, floor_z + 0.09), 1.62)
if big:
    far_x = -L / 4
    blanket("BlanketTaupe", bw, bd, 2, 0.022, M_KNIT["knit_taupe"], (far_x + 0.01, 0.0, floor_z), rot=-0.02)
    blanket(
        # Повернутий на 90°: бахрома звисає з переднього краю, до глядача
        "BlanketFringe", bd - 0.04, bw - 0.03, 2, 0.02, M_KNIT["knit_fringe"],
        (far_x - 0.004, 0.012, floor_z + 0.04), rot=math.pi / 2 + 0.02, fringe_side=-1,
    )

# --- Запікання букле: колір (деталь × AO) і нормалі ----------------------------
bpy.ops.object.select_all(action="DESELECT")
cushion.select_set(True)
bpy.context.view_layer.objects.active = cushion
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=0.003, scale_to_bounds=False)
bpy.ops.object.mode_set(mode="OBJECT")

bake_mat = bpy.data.materials.new("FabricBake")
bake_mat.use_nodes = True
nt = bake_mat.node_tree
nodes, links = nt.nodes, nt.links
out = nodes["Material Output"]
bsdf = nodes["Principled BSDF"]
coord = nodes.new("ShaderNodeTexCoord")
mapping = nodes.new("ShaderNodeMapping")
mapping.inputs["Scale"].default_value = (1 / BOUCLE_TILE,) * 3
links.new(coord.outputs["Object"], mapping.inputs["Vector"])
det = nodes.new("ShaderNodeTexImage")
det.image = image("boucle_detail.png")
det.projection = "BOX"
det.projection_blend = 0.3
links.new(mapping.outputs["Vector"], det.inputs["Vector"])
hgt = nodes.new("ShaderNodeTexImage")
hgt.image = image("boucle_height.png", "Non-Color")
hgt.projection = "BOX"
hgt.projection_blend = 0.3
links.new(mapping.outputs["Vector"], hgt.inputs["Vector"])
bump = nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = 1.0
bump.inputs["Distance"].default_value = 0.0012
links.new(hgt.outputs["Color"], bump.inputs["Height"])
links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
ao = nodes.new("ShaderNodeAmbientOcclusion")
ao.samples = 24
ao.inputs["Distance"].default_value = 0.06
gamma = nodes.new("ShaderNodeGamma")  # AO м'якше: темніє лише в кутах і під кантом
gamma.inputs["Gamma"].default_value = 0.7
links.new(ao.outputs["AO"], gamma.inputs["Color"])
mul = nodes.new("ShaderNodeMix")
mul.data_type = "RGBA"
mul.blend_type = "MULTIPLY"
mul.inputs["Factor"].default_value = 1.0
mix_in = [i for i in mul.inputs if i.type == "RGBA"]
links.new(det.outputs["Color"], mix_in[0])
links.new(gamma.outputs["Color"], mix_in[1])
emit = nodes.new("ShaderNodeEmission")
links.new([o for o in mul.outputs if o.type == "RGBA"][0], emit.inputs["Color"])

img_color = bpy.data.images.new("fabric_color", BAKE_RES, BAKE_RES, alpha=False)
img_normal = bpy.data.images.new("fabric_normal", BAKE_RES, BAKE_RES, alpha=False)
img_normal.colorspace_settings.name = "Non-Color"
target = nodes.new("ShaderNodeTexImage")
cushion.data.materials.clear()
cushion.data.materials.append(bake_mat)

scene.cycles.samples = 32
scene.render.bake.margin = 12

target.image = img_color
nodes.active = target
links.new(emit.outputs["Emission"], out.inputs["Surface"])
bpy.ops.object.bake(type="EMIT")

target.image = img_normal
nodes.active = target
links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT")

tex_out = os.path.join(TEX, "_bake")  # проміжні PNG — поруч із текстурами, не в public
os.makedirs(tex_out, exist_ok=True)
for img in (img_color, img_normal):
    img.filepath_raw = os.path.join(tex_out, f"{img.name}_{int(L * 100)}.png")
    img.file_format = "PNG"
    img.save()

# Остаточний матеріал тканини для GLB
fabric = bpy.data.materials.new("Fabric")
fabric.use_nodes = True
fnt = fabric.node_tree
fb = fnt.nodes["Principled BSDF"]
fb.inputs["Roughness"].default_value = 0.95
fb.inputs["Sheen Weight"].default_value = 0.5
fb.inputs["Sheen Roughness"].default_value = 0.7
tc = fnt.nodes.new("ShaderNodeTexImage")
tc.image = img_color
fnt.links.new(tc.outputs["Color"], fb.inputs["Base Color"])
tn = fnt.nodes.new("ShaderNodeTexImage")
tn.image = img_normal
nm = fnt.nodes.new("ShaderNodeNormalMap")
fnt.links.new(tn.outputs["Color"], nm.inputs["Color"])
fnt.links.new(nm.outputs["Normal"], fb.inputs["Normal"])
cushion.data.materials.clear()
cushion.data.materials.append(fabric)

set_parent(cushion, lid)
set_parent(dust, lid)

# --- Експорт -----------------------------------------------------------------
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_apply=True,
    export_yup=True,
    export_image_format="WEBP",
    export_image_quality=82,
    export_cameras=False,
    export_lights=False,
)
print("EXPORTED", OUT)

# --- Контрольний рендер (не входить у GLB) ------------------------------------
if RENDER:
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 900
    scene.view_settings.view_transform = "Standard"
    # Для порівняння з фото — бежевий колір, як у товару (на сайті колір задає код)
    fnodes = fabric.node_tree.nodes
    tint = fnodes.new("ShaderNodeMix")
    tint.data_type = "RGBA"
    tint.blend_type = "MULTIPLY"
    tint.inputs[0].default_value = 1.0
    t_in = [i for i in tint.inputs if i.type == "RGBA"]
    t_in[1].default_value = (*srgb("#cdb89b"), 1)
    fabric.node_tree.links.new(tc.outputs["Color"], t_in[0])
    fabric.node_tree.links.new([o for o in tint.outputs if o.type == "RGBA"][0], fb.inputs["Base Color"])
    world = bpy.data.worlds.new("W")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.82, 0.78, 0.72, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.6
    scene.world = world
    floor = bpy.data.objects.new("Floor", bpy.data.meshes.new("Floor"))
    fbm = bmesh.new()
    bmesh.ops.create_grid(fbm, x_segments=1, y_segments=1, size=6)
    fbm.to_mesh(floor.data)
    fbm.free()
    floor.data.materials.append(principled("FloorMat", (0.75, 0.73, 0.7), rough=0.6))
    scene.collection.objects.link(floor)
    sun = bpy.data.objects.new("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 3.5
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(60))
    scene.collection.objects.link(sun)
    area = bpy.data.objects.new("Area", bpy.data.lights.new("Area", "AREA"))
    area.data.energy = 120
    area.data.size = 3
    area.location = (-2.5, -2.5, 2.2)
    area.rotation_euler = (math.radians(55), 0, math.radians(-45))
    scene.collection.objects.link(area)

    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    cam.data.lens = 50
    scene.collection.objects.link(cam)
    scene.camera = cam

    def shoot(name, loc, target_pt):
        cam.location = loc
        direction = Vector(target_pt) - Vector(loc)
        cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = f"{RENDER}-{name}.png"
        bpy.ops.render.render(write_still=True)

    # Ракурс як на фото pufa-bok: з боку торця з табличкою, трохи згори
    shoot("closed", (L / 2 + 1.0, -0.85, 0.75), (0.0, 0.0, 0.14))
    lid.rotation_euler.x = -math.radians(50)
    shoot("open", (L / 2 + 1.0, -0.85, 0.85), (0.0, 0.0, 0.2))
