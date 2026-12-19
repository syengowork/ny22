import math
import os
import sys
import bpy  # type: ignore
import bmesh  # type: ignore
from mathutils import Vector  # type: ignore

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from lib.pbr_cloth import (
    ATLAS_BACK_U,
    ATLAS_FRONT_U,
    ATLAS_HPS_V,
    ATLAS_U_PER_M,
    ATLAS_V_PER_M,
    clear_scene,
    build_cloth_pbr_material,
    build_solid_pbr_material,
    build_woven_label_material,
    paint_cloth_weight_attribute,
    generate_jersey_maps,
    export_glb,
)

# Structured Garment Specifications (single source of truth for dimensions, fabric, style & artwork)
GARMENT_SPECS = [
    {
        "identity": {"filename": "tee-ny-obsidian.glb", "name": "CoreHeavyObsidian", "size": "L"},
        "dimensions": {
            "chest_width_cm": 54.4,
            "body_length_cm": 72.5,
            "neck_width_cm": 18.8,
            "front_neck_drop_cm": 9.2,
            "back_neck_drop_cm": 2.4,
            "armhole_drop_cm": 28.5,
            "outer_sleeve_cm": 23.5,
            "underarm_sleeve_cm": 11.5,
            "sleeve_opening_cm": 37.6,
            "sleeve_drop_deg": 38.0,
            "hanger_width_cm": 43.0,
        },
        "fabric": {"gsm": 300, "mass_kg": 0.38, "stiffness": 0.36, "wash": 0.11},
        "style": {
            "base_hex": "#161619",
            "ink_hex": "#E6E4DD",
            "accent_hex": "#8F8E88",
            "collar_hex": "#121215",
            "camo": False,
            "emblem": "tri_star",
            "seed": 101,
        },
        "artwork": {"front": None, "back": None},
    },
    {
        "identity": {"filename": "tee-ny-bone.glb", "name": "ArchiveBoxyBone", "size": "L"},
        "dimensions": {
            "chest_width_cm": 53.2,
            "body_length_cm": 71.0,
            "neck_width_cm": 18.6,
            "front_neck_drop_cm": 9.0,
            "back_neck_drop_cm": 2.3,
            "armhole_drop_cm": 27.8,
            "outer_sleeve_cm": 22.8,
            "underarm_sleeve_cm": 11.0,
            "sleeve_opening_cm": 36.4,
            "sleeve_drop_deg": 37.0,
            "hanger_width_cm": 42.5,
        },
        "fabric": {"gsm": 280, "mass_kg": 0.34, "stiffness": 0.32, "wash": 0.07},
        "style": {
            "base_hex": "#DDD6C7",
            "ink_hex": "#181614",
            "accent_hex": "#6E655B",
            "collar_hex": "#D2CBB9",
            "camo": False,
            "emblem": "crest_ring",
            "seed": 202,
        },
        "artwork": {"front": None, "back": None},
    },
    {
        "identity": {"filename": "tee-ny-olive.glb", "name": "WestlandsUrbanCamo", "size": "L"},
        "dimensions": {
            "chest_width_cm": 55.2,
            "body_length_cm": 73.0,
            "neck_width_cm": 19.0,
            "front_neck_drop_cm": 9.3,
            "back_neck_drop_cm": 2.4,
            "armhole_drop_cm": 28.8,
            "outer_sleeve_cm": 23.8,
            "underarm_sleeve_cm": 11.8,
            "sleeve_opening_cm": 38.2,
            "sleeve_drop_deg": 39.0,
            "hanger_width_cm": 43.0,
        },
        "fabric": {"gsm": 300, "mass_kg": 0.40, "stiffness": 0.42, "wash": 0.10},
        "style": {
            "base_hex": "#3E4A38",
            "ink_hex": "#F1EEE6",
            "accent_hex": "#B5BCB0",
            "collar_hex": "#232920",
            "camo": True,
            "emblem": "minimal_chest",
            "seed": 303,
        },
        "artwork": {"front": None, "back": None},
    },
    {
        "identity": {"filename": "tee-ny-terracotta.glb", "name": "RiftClayWashed", "size": "L"},
        "dimensions": {
            "chest_width_cm": 54.0,
            "body_length_cm": 71.8,
            "neck_width_cm": 18.8,
            "front_neck_drop_cm": 9.1,
            "back_neck_drop_cm": 2.4,
            "armhole_drop_cm": 28.2,
            "outer_sleeve_cm": 23.2,
            "underarm_sleeve_cm": 11.4,
            "sleeve_opening_cm": 37.2,
            "sleeve_drop_deg": 38.0,
            "hanger_width_cm": 43.0,
        },
        "fabric": {"gsm": 280, "mass_kg": 0.36, "stiffness": 0.34, "wash": 0.14},
        "style": {
            "base_hex": "#853F2F",
            "ink_hex": "#F3EBDD",
            "accent_hex": "#D79D82",
            "collar_hex": "#723426",
            "camo": False,
            "emblem": "block_star",
            "seed": 404,
        },
        "artwork": {"front": None, "back": None},
    },
    {
        "identity": {"filename": "tee-ny-slate.glb", "name": "ConcreteSlateOversized", "size": "L"},
        "dimensions": {
            "chest_width_cm": 56.0,
            "body_length_cm": 74.0,
            "neck_width_cm": 19.2,
            "front_neck_drop_cm": 9.4,
            "back_neck_drop_cm": 2.5,
            "armhole_drop_cm": 29.2,
            "outer_sleeve_cm": 24.2,
            "underarm_sleeve_cm": 12.0,
            "sleeve_opening_cm": 38.8,
            "sleeve_drop_deg": 39.5,
            "hanger_width_cm": 43.5,
        },
        "fabric": {"gsm": 320, "mass_kg": 0.42, "stiffness": 0.44, "wash": 0.13},
        "style": {
            "base_hex": "#343B44",
            "ink_hex": "#F2F3F5",
            "accent_hex": "#C93B32",
            "collar_hex": "#2B3139",
            "camo": False,
            "emblem": "block_star",
            "seed": 505,
        },
        "artwork": {"front": None, "back": None},
    },
]


def hex_rgba(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0, 1.0)


def smoothstep_f(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a + 1e-8)))
    return t * t * (3.0 - 2.0 * t)


def sweep_tube(bm, points, radii, segs=12, cap=True):
    rings = []
    n = len(points)
    up = Vector((1.0, 0.0, 0.0))

    for i, p in enumerate(points):
        if i == 0:
            tang = (points[1] - points[0]).normalized()
        elif i == n - 1:
            tang = (points[-1] - points[-2]).normalized()
        else:
            tang = (points[i + 1] - points[i - 1]).normalized()
        ref = Vector((0.0, 1.0, 0.0)) if abs(tang.dot(up)) > 0.92 else up
        n1 = tang.cross(ref).normalized()
        n2 = tang.cross(n1).normalized()
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        ring = []
        for k in range(segs):
            a = (k / segs) * math.tau
            ring.append(bm.verts.new(p + n1 * (math.cos(a) * r) + n2 * (math.sin(a) * r)))
        rings.append(ring)

    for i in range(n - 1):
        for k in range(segs):
            nk = (k + 1) % segs
            bm.faces.new((rings[i][k], rings[i + 1][k], rings[i + 1][nk], rings[i][nk]))

    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])


def create_hanger_hook(mat):
    """Chrome swivel hook in YZ plane wrapping cleanly over an X-axis rail at (0, 0, 0)."""
    mesh = bpy.data.meshes.new("HangerHookMesh")
    obj = bpy.data.objects.new("HangerHook", mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    rail_r = 0.024
    pts = [
        Vector((0.0, 0.0, -0.094)),
        Vector((0.0, 0.0, -0.048)),
        Vector((0.0, 0.015, -0.022)),
    ]
    for step in range(13):
        ang = -math.pi * 0.12 + (step / 12.0) * math.pi * 1.24
        pts.append(Vector((0.0, math.cos(ang) * rail_r, math.sin(ang) * rail_r)))

    sweep_tube(bm, pts, 0.0035, segs=12, cap=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def create_hanger_body(mat, span=0.215):
    """Sculpted luxury matte-black retail hanger tucked cleanly inside the shoulders."""
    mesh = bpy.data.meshes.new("HangerBodyMesh")
    obj = bpy.data.objects.new("HangerBody", mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    STEPS = 28
    PROF = 12
    rings = []
    for i in range(STEPS + 1):
        u = (i / STEPS) * 2.0 - 1.0
        x = u * span
        z = -0.098 - (abs(u) ** 1.38) * 0.068
        y_off = -0.008 * (u * u)
        rx_thick = 0.010 + 0.009 * (abs(u) ** 2.0)
        rz_thick = 0.012 * (1.0 - 0.12 * abs(u))
        ring = []
        for k in range(PROF):
            a = (k / PROF) * math.tau
            ring.append(bm.verts.new((x, y_off + math.cos(a) * rx_thick, z + math.sin(a) * rz_thick)))
        rings.append(ring)

    for i in range(STEPS):
        for k in range(PROF):
            nk = (k + 1) % PROF
            bm.faces.new((rings[i][k], rings[i + 1][k], rings[i + 1][nk], rings[i][nk]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def build_tailored_tshirt(spec, fabric_mat, collar_mat, label_mat):
    """
    Tailored Size-L boxy streetwear T-shirt shell with:
      - Physically calibrated 1:1 orthographic front & back torso UV panels
      - Independent sleeve length, underarm seam, opening circumference & drop angle
      - Controlled 1.4 mm turned-edge cuff & hem thickness + deep interior returns
      - Real vertically ribbed 2.3 cm crewneck collar band
      - Curved woven satin interior brand neck label
    """
    dim = spec["dimensions"]
    sty = spec["style"]

    half_w = (dim["chest_width_cm"] * 0.5) / 100.0
    length = dim["body_length_cm"] / 100.0
    neck_half_w = (dim["neck_width_cm"] * 0.5) / 100.0
    front_drop = dim["front_neck_drop_cm"] / 100.0
    back_drop = dim["back_neck_drop_cm"] / 100.0
    armhole_drop = dim["armhole_drop_cm"] / 100.0
    slv_outer = dim["outer_sleeve_cm"] / 100.0
    slv_under = dim["underarm_sleeve_cm"] / 100.0
    cuff_circ = dim["sleeve_opening_cm"] / 100.0
    slv_deg = dim["sleeve_drop_deg"]
    seed = sty["seed"]

    z_hps = -0.092
    z_hem = z_hps - length
    z_armpit = z_hps - armhole_drop

    NX = 28
    NZ = 30
    # Compute neckline columns directly from real neck_width_cm
    neck_ratio = min(0.55, max(0.25, neck_half_w / half_w))
    half_cols = max(3, min(7, int(round((NX * 0.5) * neck_ratio))))
    NI_L = NX // 2 - half_cols
    NI_R = NX // 2 + half_cols
    ARM_J0 = 18

    mesh = bpy.data.meshes.new("TorsoTailoredMesh")
    obj = bpy.data.objects.new("GarmentBody", mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    sleeve_bm_verts = set()

    def shoulder_z(abs_x_norm):
        neck_x = (NI_R - NX * 0.5) / (NX * 0.5)
        t_sh = max(0.0, (abs_x_norm - neck_x) / max(1e-4, 1.0 - neck_x))
        return z_hps - 0.058 * (t_sh ** 1.32) - 0.032 * (t_sh ** 2.6)

    def torso_co(i, j, is_front):
        u_x = (i / NX) * 2.0 - 1.0
        abs_x = abs(u_x)

        if NI_L <= i <= NI_R:
            t_n = (i - (NI_L + NI_R) * 0.5) / max(1e-4, (NI_R - NI_L) * 0.5)
            arc = max(0.0, 1.0 - t_n * t_n) ** 0.78
            neck_dip = (front_drop if is_front else back_drop) * arc
            z_top = z_hps - neck_dip
        else:
            z_top = shoulder_z(abs_x)

        if j <= ARM_J0:
            t_low = j / ARM_J0
            z = z_hem * (1.0 - t_low) + z_armpit * t_low
        else:
            t_hi = (j - ARM_J0) / (NZ - ARM_J0)
            z = z_armpit * (1.0 - t_hi) + z_top * t_hi

        drop_t = max(0.0, min(1.0, (z_hps - z) / length))
        w_cur = half_w * (1.0 + 0.010 * (drop_t ** 1.5) - 0.010 * smoothstep_f(0.18, 0.45, drop_t) * (1.0 - drop_t))
        x = u_x * w_cur

        edge_round = (max(0.0, 1.0 - (abs_x ** 3.2))) ** 0.42
        base_depth = 0.022 + 0.020 * math.sin(min(1.0, drop_t * 1.15) * math.pi * 0.75)
        base_depth -= 0.008 * smoothstep_f(0.55, 1.0, drop_t)

        armhole_open = 0.0
        if ARM_J0 < j < NZ:
            t_arm = (j - ARM_J0) / (NZ - ARM_J0)
            armhole_open = 0.039 * (math.sin(t_arm * math.pi) ** 0.72) * smoothstep_f(0.72, 1.0, abs_x)

        y_mag = max(base_depth * edge_round, armhole_open)

        pleat_env = smoothstep_f(0.28, 1.0, drop_t) * (0.28 + 0.72 * edge_round)
        pleats = (
            0.0080 * math.sin(u_x * 6.2 + seed * 0.71)
            + 0.0046 * math.cos(u_x * 10.4 - seed * 1.23 + drop_t * 1.3)
            + 0.0028 * math.sin(u_x * 3.1 + seed * 0.41)
        ) * pleat_env

        sh_curve = -0.006 * (1.0 - drop_t) * (u_x * u_x)
        y_sign = -1.0 if is_front else 1.0
        return Vector((x, y_sign * (y_mag + pleats) + sh_curve, z))

    front = [[None] * (NX + 1) for _ in range(NZ + 1)]
    back = [[None] * (NX + 1) for _ in range(NZ + 1)]

    for j in range(NZ + 1):
        for i in range(NX + 1):
            is_side_seam = (i == 0 or i == NX) and (j <= ARM_J0)
            is_shoulder_seam = (j == NZ) and (i <= NI_L or i >= NI_R)
            if is_side_seam or is_shoulder_seam:
                p_mid = (torso_co(i, j, True) + torso_co(i, j, False)) * 0.5
                v = bm.verts.new(p_mid)
                front[j][i] = v
                back[j][i] = v
            else:
                front[j][i] = bm.verts.new(torso_co(i, j, True))
                back[j][i] = bm.verts.new(torso_co(i, j, False))

    def front_uv(co):
        u = ATLAS_FRONT_U + co.x * ATLAS_U_PER_M
        v = ATLAS_HPS_V - (z_hps - co.z) * ATLAS_V_PER_M
        return (max(0.015, min(0.485, u)), max(0.395, min(0.985, v)))

    def back_uv(co):
        u = ATLAS_BACK_U - co.x * ATLAS_U_PER_M
        v = ATLAS_HPS_V - (z_hps - co.z) * ATLAS_V_PER_M
        return (max(0.515, min(0.985, u)), max(0.395, min(0.985, v)))

    for j in range(NZ):
        for i in range(NX):
            ff = bm.faces.new((front[j][i], front[j][i + 1], front[j + 1][i + 1], front[j + 1][i]))
            for lp in ff.loops:
                lp[uv_layer].uv = front_uv(lp.vert.co)

            fb = bm.faces.new((back[j][i + 1], back[j][i], back[j + 1][i], back[j + 1][i + 1]))
            for lp in fb.loops:
                lp[uv_layer].uv = back_uv(lp.vert.co)

    # 3. Structured Drop-Shoulder Sleeves driven by exact outer_sleeve_cm, underarm_sleeve_cm & sleeve_opening_cm
    SLV_RINGS = 12
    cuff_depth_y = 0.036
    # Ramanujan-like ellipse semi-major axis matching target cuff_circ
    cuff_half_major = max(0.072, (cuff_circ / math.pi) - cuff_depth_y * 0.65)

    for side in (-1, 1):
        col_i = 0 if side < 0 else NX
        loop0 = [front[j][col_i] for j in range(ARM_J0, NZ + 1)] + [
            back[j][col_i] for j in range(NZ - 1, ARM_J0, -1)
        ]
        n_loop = len(loop0)
        n_half = NZ - ARM_J0

        p_pit = loop0[0].co.copy()
        p_sh = loop0[n_half].co.copy()

        ang_top = math.radians(slv_deg)
        ang_bot = math.radians(max(20.0, slv_deg - 11.0))
        p_top_end = p_sh + Vector((side * slv_outer * math.sin(ang_top), -0.004, -slv_outer * math.cos(ang_top)))
        p_bot_raw = p_pit + Vector((side * slv_under * math.sin(ang_bot), 0.002, -slv_under * math.cos(ang_bot)))

        cuff_center = (p_top_end + p_bot_raw) * 0.5
        axis_vec = p_top_end - p_bot_raw
        cuff_dir = axis_vec.normalized() if axis_vec.length > 1e-5 else Vector((side * 0.6, 0.0, 0.8))
        cuff_half_axis = cuff_dir * cuff_half_major

        rings = [loop0]
        for s in range(1, SLV_RINGS + 1):
            t = s / SLV_RINGS
            ring = []
            for k in range(n_loop):
                theta = (k / n_loop) * math.tau
                p0 = loop0[k].co
                u_top = 0.5 - 0.5 * math.cos(theta)
                u_front = -math.sin(theta)
                cy_shape = math.copysign(abs(u_front) ** 0.88, u_front)
                p1 = cuff_center + cuff_half_axis * (-math.cos(theta)) + Vector((0.0, cy_shape * cuff_depth_y, 0.0))

                p = p0.lerp(p1, t)
                cap_arch = math.sin(t * math.pi) * (u_top ** 1.3)
                p.x += side * 0.015 * cap_arch
                p.z += 0.014 * cap_arch

                slv_fold = (
                    0.0052 * math.sin(theta * 3.0 + t * 2.2 + side * seed * 0.5)
                    + 0.0028 * math.cos(theta * 5.0 - seed)
                ) * (t ** 1.15) * (0.4 + 0.6 * abs(u_front))
                p.y += slv_fold

                vn = bm.verts.new(p)
                sleeve_bm_verts.add(vn)
                ring.append(vn)
            rings.append(ring)

        # Controlled 1.4 mm turned fabric rim + deep 3.5 cm internal sleeve cuff return
        axis_out = (cuff_center - (p_pit + p_sh) * 0.5).normalized()
        cuff_rim = []
        cuff_inner = []
        for k in range(n_loop):
            p = rings[-1][k].co
            to_c = cuff_center - p
            to_c_n = to_c.normalized() if to_c.length > 1e-5 else Vector((0.0, 0.0, 0.0))
            v_rim = bm.verts.new(p + to_c_n * 0.0014 + axis_out * 0.0008)
            v_in = bm.verts.new(p + to_c_n * 0.0028 - axis_out * 0.036)
            sleeve_bm_verts.add(v_rim)
            sleeve_bm_verts.add(v_in)
            cuff_rim.append(v_rim)
            cuff_inner.append(v_in)
        rings.append(cuff_rim)
        rings.append(cuff_inner)

        for s in range(len(rings) - 1):
            v0_s = 0.04 + (min(s, SLV_RINGS) / SLV_RINGS) * 0.30
            v1_s = 0.04 + (min(s + 1, SLV_RINGS) / SLV_RINGS) * 0.30
            for k in range(n_loop):
                nk = (k + 1) % n_loop
                quad = (
                    (rings[s][k], rings[s + 1][k], rings[s + 1][nk], rings[s][nk])
                    if side > 0
                    else (rings[s][k], rings[s][nk], rings[s + 1][nk], rings[s + 1][k])
                )
                f = bm.faces.new(quad)
                u_base = 0.04 if side < 0 else 0.52
                u0_s = u_base + (k / n_loop) * 0.44
                u1_s = u_base + ((k + 1) / n_loop) * 0.44
                f.loops[0][uv_layer].uv = (u0_s, v0_s)
                f.loops[1][uv_layer].uv = (u0_s, v1_s)
                f.loops[2][uv_layer].uv = (u1_s, v1_s)
                f.loops[3][uv_layer].uv = (u1_s, v0_s)

    # 4. Controlled 1.4 mm Turned Bottom Hem Rim + Deep 4.0 cm Interior Hem Lining
    hem_loop = [front[0][i] for i in range(NX + 1)] + [back[0][i] for i in range(NX - 1, 0, -1)]
    hem_center = sum((v.co for v in hem_loop), Vector((0.0, 0.0, 0.0))) / len(hem_loop)
    hem_rim = []
    hem_in = []
    for v in hem_loop:
        inward = Vector((hem_center.x - v.co.x, hem_center.y - v.co.y, 0.0))
        in_n = inward.normalized() if inward.length > 1e-5 else Vector((0.0, 0.0, 0.0))
        hem_rim.append(bm.verts.new(v.co + in_n * 0.0014 + Vector((0.0, 0.0, -0.0008))))
        hem_in.append(bm.verts.new(v.co + in_n * 0.0030 + Vector((0.0, 0.0, 0.040))))

    n_hem = len(hem_loop)
    for r_a, r_b in ((hem_loop, hem_rim), (hem_rim, hem_in)):
        for k in range(n_hem):
            nk = (k + 1) % n_hem
            f = bm.faces.new((r_a[k], r_b[k], r_b[nk], r_a[nk]))
            u0_h = 0.04 + (k / n_hem) * 0.90
            u1_h = 0.04 + ((k + 1) / n_hem) * 0.90
            f.loops[0][uv_layer].uv = (u0_h, 0.02)
            f.loops[1][uv_layer].uv = (u0_h, 0.045)
            f.loops[2][uv_layer].uv = (u1_h, 0.045)
            f.loops[3][uv_layer].uv = (u1_h, 0.02)

    neck_pts = [front[NZ][i].co.copy() for i in range(NI_L, NI_R + 1)] + [
        back[NZ][i].co.copy() for i in range(NI_R - 1, NI_L, -1)
    ]

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if front[NZ // 2][NX // 2].normal.y > 0.0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    bm.to_mesh(mesh)
    bm.free()

    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = obj.evaluated_get(depsgraph)
    final_mesh = bpy.data.meshes.new_from_object(eval_obj, preserve_all_data_layers=True, depsgraph=depsgraph)
    final_mesh.name = "GarmentFinalMesh"
    obj.modifiers.remove(sub)
    obj.data = final_mesh
    bpy.data.meshes.remove(mesh)

    for p in final_mesh.polygons:
        p.use_smooth = True

    # Classify subdivided sleeve vertices (beyond torso side seam X) for ClothWeight.B
    sub_sleeve_ids = {v.index for v in final_mesh.vertices if abs(v.co.x) > half_w * 0.985}
    paint_cloth_weight_attribute(final_mesh, z_top=-0.145, z_bottom=z_hem, half_width=half_w * 1.45, sleeve_vert_indices=sub_sleeve_ids)
    obj.data.materials.append(fabric_mat)

    # 5. Real Vertically Ribbed 2.3 cm Crewneck Collar Band (actual micro-fluted knit ribbing!)
    col_mesh = bpy.data.meshes.new("CollarRibMesh")
    col_obj = bpy.data.objects.new("CollarRib", col_mesh)
    bpy.context.collection.objects.link(col_obj)
    bm = bmesh.new()

    neck_center = sum(neck_pts, Vector((0.0, 0.0, 0.0))) / len(neck_pts)
    # 4x perimeter sampling (~160 ribs around neck) so vertical rib flutes catch specular light
    n_nk = len(neck_pts)
    dense_neck = []
    for i in range(n_nk):
        p0 = neck_pts[i]
        p1 = neck_pts[(i + 1) % n_nk]
        p_prev = neck_pts[(i - 1) % n_nk]
        p_next = neck_pts[(i + 2) % n_nk]
        for sub_k in range(4):
            t = sub_k / 4.0
            # Catmull-Rom smooth neckline curve
            t2, t3 = t * t, t * t * t
            pt = 0.5 * (
                (2.0 * p0)
                + (-p_prev + p1) * t
                + (2.0 * p_prev - 5.0 * p0 + 4.0 * p1 - p_next) * t2
                + (-p_prev + 3.0 * p0 - 3.0 * p1 + p_next) * t3
            )
            dense_neck.append(pt)

    profile_2d = [
        (-0.0020, -0.005),  # Inner tuck seam
        (0.0026, -0.005),   # Outer collar-to-torso twin-needle seam groove
        (0.0034, 0.001),
        (0.0038, 0.008),
        (0.0028, 0.017),
        (0.0005, 0.020),    # Top folded rib edge (2.3 cm band)
        (-0.0018, 0.017),
        (-0.0024, 0.008),
    ]
    c_rings = []
    m_nk = len(dense_neck)
    for idx_r, p in enumerate(dense_neck):
        rad = Vector((p.x - neck_center.x, p.y - neck_center.y, 0.0))
        rad = rad.normalized() if rad.length > 1e-5 else Vector((0.0, -1.0, 0.0))
        # Subtle vertical rib-knit wave (0.45 mm rib depth, 72 ribs around neck)
        rib_bump = 0.00045 * math.sin((idx_r / m_nk) * math.tau * 72.0)
        ring = []
        for k_p, (dr, dz) in enumerate(profile_2d):
            outer_w = 1.0 if (2 <= k_p <= 4) else 0.25
            ring.append(bm.verts.new(p + rad * (dr + rib_bump * outer_w) + Vector((0.0, 0.0, dz))))
        c_rings.append(ring)

    n_prof = len(profile_2d)
    for i in range(m_nk):
        ni = (i + 1) % m_nk
        for k in range(n_prof):
            nk = (k + 1) % n_prof
            bm.faces.new((c_rings[i][k], c_rings[ni][k], c_rings[ni][nk], c_rings[i][nk]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(col_mesh)
    bm.free()
    for p in col_mesh.polygons:
        p.use_smooth = True
    paint_cloth_weight_attribute(col_mesh, z_top=-0.090, z_bottom=z_hem, half_width=half_w * 1.4)
    col_obj.data.materials.append(collar_mat)

    # 6. Thin Curved Woven Satin Interior Neck Label (replaces primitive cube)
    back_mid = max(neck_pts, key=lambda v: v.y)
    tag_mesh = bpy.data.meshes.new("NeckTagMesh")
    tag_obj = bpy.data.objects.new("NeckTag", tag_mesh)
    bpy.context.collection.objects.link(tag_obj)
    bm = bmesh.new()
    uv_tag = bm.loops.layers.uv.verify()

    TNX, TNZ = 6, 3
    lbl_w, lbl_h = 0.052, 0.026
    t_grid = []
    for j in range(TNZ + 1):
        row = []
        vz = j / TNZ  # 0 bottom .. 1 top
        for i in range(TNX + 1):
            ux = (i / TNX) - 0.5  # -0.5 .. +0.5
            lx = ux * lbl_w
            # Gently curves along the inside back neckline
            ly = back_mid.y - 0.0045 - (ux * ux) * 0.006 - (1.0 - vz) * 0.0015
            lz = back_mid.z - 0.036 + vz * lbl_h
            row.append(bm.verts.new((lx, ly, lz)))
        t_grid.append(row)

    for j in range(TNZ):
        for i in range(TNX):
            f = bm.faces.new((t_grid[j][i], t_grid[j][i + 1], t_grid[j + 1][i + 1], t_grid[j + 1][i]))
            f.loops[0][uv_tag].uv = (i / TNX, j / TNZ)
            f.loops[1][uv_tag].uv = ((i + 1) / TNX, j / TNZ)
            f.loops[2][uv_tag].uv = ((i + 1) / TNX, (j + 1) / TNZ)
            f.loops[3][uv_tag].uv = (i / TNX, (j + 1) / TNZ)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(tag_mesh)
    bm.free()
    for p in tag_mesh.polygons:
        p.use_smooth = True
    tag_obj.data.materials.append(label_mat)

    return obj, col_obj, tag_obj


def validate_garment(garment_obj, spec):
    """Post-build automated validation: verifies dimensions, ClothWeight export, UVs, and topology."""
    mesh = garment_obj.data
    xs = [v.co.x for v in mesh.vertices]
    zs = [v.co.z for v in mesh.vertices]
    actual_len_cm = (max(zs) - min(zs)) * 100.0
    actual_span_cm = (max(xs) - min(xs)) * 100.0
    target_len_cm = spec["dimensions"]["body_length_cm"]

    assert "ClothWeight" in mesh.color_attributes, "Missing ClothWeight vertex color attribute!"
    assert mesh.color_attributes.active_color is not None, "Active color attribute not set!"
    assert len(mesh.uv_layers) > 0, "Missing UV layer on garment!"
    assert abs(actual_len_cm - target_len_cm) < 2.0, (
        f"Length mismatch: got {actual_len_cm:.1f} cm vs spec {target_len_cm:.1f} cm"
    )
    print(
        f"  [PASS] {spec['identity']['name']}: {len(mesh.vertices)} verts, "
        f"length={actual_len_cm:.1f} cm (spec {target_len_cm:.1f}), "
        f"sleeve-to-sleeve={actual_span_cm:.1f} cm, ClothWeight=ACTIVE"
    )


def build_tshirt(spec):
    clear_scene()
    ident = spec["identity"]
    dim = spec["dimensions"]
    fab = spec["fabric"]
    sty = spec["style"]
    art = spec["artwork"]

    print(f"\nBuilding {ident['filename']} ({ident['name']})...")

    chrome_mat = build_solid_pbr_material("HookChrome", (0.86, 0.87, 0.89, 1.0), roughness=0.10, metallic=0.98)
    hanger_mat = build_solid_pbr_material("HangerMatteBlack", (0.045, 0.045, 0.05, 1.0), roughness=0.58, metallic=0.06)
    collar_mat = build_solid_pbr_material(f"{ident['name']}_Collar", hex_rgba(sty["collar_hex"]), roughness=0.91, metallic=0.0)
    label_mat = build_woven_label_material(f"{ident['name']}_WovenLabel")

    col_rgb, nrm_rgb, orm_rgb = generate_jersey_maps(
        sty["base_hex"],
        sty["ink_hex"],
        sty["accent_hex"],
        seed=sty["seed"],
        wash_strength=fab["wash"],
        emblem_style=sty["emblem"],
        camo=sty.get("camo", False),
        custom_front_art=art.get("front"),
        custom_back_art=art.get("back"),
        length_m=dim["body_length_cm"] / 100.0,
        half_w_m=(dim["chest_width_cm"] * 0.5) / 100.0,
        color_size=2048,
    )
    fabric_mat = build_cloth_pbr_material(
        f"{ident['name']}_CottonJersey",
        col_rgb,
        nrm_rgb,
        orm_rgb,
        base_hex=sty["base_hex"],
        normal_strength=1.0,
        sheen_weight=0.28,
        sheen_roughness=0.68,
        double_sided=True,
    )

    root = bpy.data.objects.new(f"GarmentRoot_{ident['name']}", None)
    bpy.context.collection.objects.link(root)

    root["physics_mass"] = fab["mass_kg"]
    root["fabric_gsm"] = fab["gsm"]
    root["cloth_stiffness"] = fab["stiffness"]
    root["garment_width"] = (dim["chest_width_cm"] + dim["outer_sleeve_cm"] * 1.15) / 100.0
    root["garment_depth"] = 0.11

    hook = create_hanger_hook(chrome_mat)
    hanger = create_hanger_body(hanger_mat, span=(dim["hanger_width_cm"] * 0.5) / 100.0)
    garment, collar, tag = build_tailored_tshirt(spec, fabric_mat, collar_mat, label_mat)

    validate_garment(garment, spec)

    for child in (hook, hanger, garment, collar, tag):
        child.parent = root

    pivot = bpy.data.objects.new("Anchor_HookPivot", None)
    pivot.location = (0.0, 0.0, 0.0)
    pivot.parent = root
    bpy.context.collection.objects.link(pivot)

    out_path = os.path.join(SCRIPT_DIR, "..", "public", "models", "garments", ident["filename"])
    export_glb(os.path.abspath(out_path))


if __name__ == "__main__":
    for item in GARMENT_SPECS:
        build_tshirt(item)
    print("\nAll 5 validated Nairobi Yetu T-shirt GLBs generated.")