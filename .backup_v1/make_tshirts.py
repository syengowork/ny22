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
    paint_cloth_weight_attribute,
    generate_jersey_maps,
    export_glb,
)

# Capsule Drop 01 — Real Size-L Boxy Streetwear T-Shirt Measurements (meters)
TSHIRT_SPECS = [
    {
        "filename": "tee-ny-obsidian.glb",
        "name": "CoreHeavyObsidian",
        "base_hex": "#161619",
        "ink_hex": "#E6E4DD",
        "accent_hex": "#8F8E88",
        "collar_hex": "#121215",
        "wash": 0.11,
        "camo": False,
        "emblem": "tri_star",
        "mass": 0.38,
        "stiffness": 0.36,
        "length": 0.725,
        "half_w": 0.272,
        "sleeve_len": 0.235,
        "seed": 101,
    },
    {
        "filename": "tee-ny-bone.glb",
        "name": "ArchiveBoxyBone",
        "base_hex": "#DDD6C7",
        "ink_hex": "#181614",
        "accent_hex": "#6E655B",
        "collar_hex": "#D2CBB9",
        "wash": 0.07,
        "camo": False,
        "emblem": "crest_ring",
        "mass": 0.34,
        "stiffness": 0.32,
        "length": 0.710,
        "half_w": 0.266,
        "sleeve_len": 0.228,
        "seed": 202,
    },
    {
        "filename": "tee-ny-olive.glb",
        "name": "WestlandsUrbanCamo",
        "base_hex": "#3E4A38",
        "ink_hex": "#F1EEE6",
        "accent_hex": "#B5BCB0",
        "collar_hex": "#232920",
        "wash": 0.10,
        "camo": True,
        "emblem": "minimal_chest",
        "mass": 0.40,
        "stiffness": 0.42,
        "length": 0.730,
        "half_w": 0.276,
        "sleeve_len": 0.238,
        "seed": 303,
    },
    {
        "filename": "tee-ny-terracotta.glb",
        "name": "RiftClayWashed",
        "base_hex": "#853F2F",
        "ink_hex": "#F3EBDD",
        "accent_hex": "#D79D82",
        "collar_hex": "#723426",
        "wash": 0.14,
        "camo": False,
        "emblem": "block_star",
        "mass": 0.36,
        "stiffness": 0.34,
        "length": 0.718,
        "half_w": 0.270,
        "sleeve_len": 0.232,
        "seed": 404,
    },
    {
        "filename": "tee-ny-slate.glb",
        "name": "ConcreteSlateOversized",
        "base_hex": "#343B44",
        "ink_hex": "#F2F3F5",
        "accent_hex": "#C93B32",
        "collar_hex": "#2B3139",
        "wash": 0.13,
        "camo": False,
        "emblem": "block_star",
        "mass": 0.42,
        "stiffness": 0.44,
        "length": 0.740,
        "half_w": 0.280,
        "sleeve_len": 0.242,
        "seed": 505,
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
    """Sculpted 43 cm luxury matte-black retail hanger tucked cleanly inside the shoulders."""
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


def build_tailored_tshirt(spec, fabric_mat, collar_mat, tag_mat):
    """
    Builds a real-dimension Size-L heavyweight boxy streetwear T-shirt as ONE watertight
    manifold mesh (continuous torso + properly structured drop-shoulder sleeves + folded
    hem/cuff lips) with exact 1:1 physical-scale orthographic front & back UVs.
    """
    half_w = spec["half_w"]         # ~0.272 m (54.4 cm hanging chest width)
    length = spec["length"]         # ~0.725 m (72.5 cm HPS to hem)
    slv_len = spec["sleeve_len"]    # ~0.235 m (23.5 cm drop-shoulder outer sleeve)
    seed = spec["seed"]

    z_hps = -0.092                  # High Point Shoulder resting cleanly on hanger
    z_hem = z_hps - length          # ~ -0.817 m
    z_armpit = z_hps - 0.285        # 28.5 cm below HPS (real streetwear armhole drop)

    NX = 28                         # Columns across torso width
    NZ = 30                         # Rows from hem (0) to shoulder/collar (30)
    NI_L = 9                        # Left collar boundary (~18.6 cm wide crewneck)
    NI_R = 19                       # Right collar boundary
    ARM_J0 = 18                     # Armpit row (rows 18..30 form a true 20.5 cm armhole!)

    mesh = bpy.data.meshes.new("TorsoTailoredMesh")
    obj = bpy.data.objects.new("GarmentBody", mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()

    def shoulder_z(abs_x_norm):
        """
        Matches the 43 cm hanger arch across the inner 78% of the shoulder, then rolls
        smoothly downward into a natural drop-shoulder curve at the outer sleeve seam.
        """
        neck_x = (NI_R - NX * 0.5) / (NX * 0.5)  # ~0.357
        t_sh = max(0.0, (abs_x_norm - neck_x) / (1.0 - neck_x))
        return z_hps - 0.058 * (t_sh ** 1.32) - 0.032 * (t_sh ** 2.6)

    def torso_co(i, j, is_front):
        u_x = (i / NX) * 2.0 - 1.0  # -1 .. +1
        v_z = j / NZ                # 0 (hem) .. 1 (top)
        abs_x = abs(u_x)

        # Open streetwear crewneck: 9.2 cm front drop, 2.4 cm back drop
        if NI_L <= i <= NI_R:
            t_n = (i - (NI_L + NI_R) * 0.5) / ((NI_R - NI_L) * 0.5)
            arc = max(0.0, 1.0 - t_n * t_n) ** 0.78
            neck_dip = (0.092 if is_front else 0.024) * arc
            z_top = z_hps - neck_dip
        else:
            z_top = shoulder_z(abs_x)

        # Distribute rows smoothly: rows 0..ARM_J0 span hem -> armpit; ARM_J0..NZ span armpit -> top
        if j <= ARM_J0:
            t_low = j / ARM_J0
            z = z_hem * (1.0 - t_low) + z_armpit * t_low
        else:
            t_hi = (j - ARM_J0) / (NZ - ARM_J0)
            z = z_armpit * (1.0 - t_hi) + z_top * t_hi

        # Crisp boxy silhouette: straight vertical drop (slight 1.2% relaxed fall at hem, ZERO skirt flare)
        drop_t = max(0.0, min(1.0, (z_hps - z) / length))
        w_cur = half_w * (1.0 + 0.012 * (drop_t ** 1.5) - 0.012 * smoothstep_f(0.18, 0.45, drop_t) * (1.0 - drop_t))
        x = u_x * w_cur

        # Slim, realistic hanging side profile (Y depth):
        #  - Hugs hanger near shoulder (2.4 cm half-depth)
        #  - Smooth, gently curved chest (4.2 cm half-depth -> 8.4 cm total front-to-back)
        #  - Slims slightly toward hem (3.4 cm half-depth -> 6.8 cm total) so side profile looks sleek!
        edge_round = (max(0.0, 1.0 - (abs_x ** 3.2))) ** 0.42
        base_depth = 0.022 + 0.020 * math.sin(min(1.0, drop_t * 1.15) * math.pi * 0.75)
        base_depth -= 0.008 * smoothstep_f(0.55, 1.0, drop_t)

        # Open armhole volume! Keeps armhole open ~7.6 cm front-to-back so sleeves stay full & realistic
        armhole_open = 0.0
        if j > ARM_J0 and j < NZ:
            t_arm = (j - ARM_J0) / (NZ - ARM_J0)
            armhole_open = 0.039 * (math.sin(t_arm * math.pi) ** 0.72) * smoothstep_f(0.72, 1.0, abs_x)

        y_mag = max(base_depth * edge_round, armhole_open)

        # Authentic heavyweight vertical gravity drape pleats (stronger below chest so prints stay clean!)
        pleat_env = smoothstep_f(0.28, 1.0, drop_t) * (0.28 + 0.72 * edge_round)
        pleats = (
            0.0085 * math.sin(u_x * 6.2 + seed * 0.71)
            + 0.0050 * math.cos(u_x * 10.4 - seed * 1.23 + drop_t * 1.3)
            + 0.0030 * math.sin(u_x * 3.1 + seed * 0.41)
        ) * pleat_env

        # Subtle collarbone/shoulder hanger ridge
        sh_curve = -0.006 * (1.0 - drop_t) * (u_x * u_x)

        y_sign = -1.0 if is_front else 1.0
        y = y_sign * (y_mag + pleats) + sh_curve
        return Vector((x, y, z))

    front = [[None] * (NX + 1) for _ in range(NZ + 1)]
    back = [[None] * (NX + 1) for _ in range(NZ + 1)]

    # 1. Create Front & Back Torso vertices with shared side seams (below armpit) & shoulder seams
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

    # 2. Build Front & Back Torso Quads with EXACT 1:1 Physical-Scale Orthographic UVs!
    def front_uv(co):
        u = ATLAS_FRONT_U + co.x * ATLAS_U_PER_M
        v = ATLAS_HPS_V - (z_hps - co.z) * ATLAS_V_PER_M
        return (max(0.015, min(0.485, u)), max(0.395, min(0.985, v)))

    def back_uv(co):
        # Mirror X so back prints read upright left-to-right when viewed from behind (+Y)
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

    # 3. Extrude Structured Boxy Drop-Shoulder Sleeves (hanging naturally at ~36° from vertical!)
    SLV_RINGS = 12
    underarm_len = slv_len * 0.49  # Real T-shirt pattern: shorter underarm seam creates natural drape angle!

    for side in (-1, 1):
        col_i = 0 if side < 0 else NX
        # Closed armhole loop: k=0 is armpit -> up front -> k=n_half is shoulder tip -> down back
        loop0 = [front[j][col_i] for j in range(ARM_J0, NZ + 1)] + [
            back[j][col_i] for j in range(NZ - 1, ARM_J0, -1)
        ]
        n_loop = len(loop0)
        n_half = NZ - ARM_J0  # Index of shoulder seam top vertex

        p_pit = loop0[0].co.copy()
        p_sh = loop0[n_half].co.copy()

        # Target cuff endpoints (true Size-L boxy short sleeve hanging naturally at ~36° off vertical)
        # Outer shoulder edge extends outward + downward; underarm extends cleanly clear of torso
        ang_top = math.radians(38.0)
        ang_bot = math.radians(27.0)
        p_top_end = p_sh + Vector((side * slv_len * math.sin(ang_top), -0.004, -slv_len * math.cos(ang_top)))
        p_bot_end = p_pit + Vector((side * underarm_len * math.sin(ang_bot), 0.002, -underarm_len * math.cos(ang_bot)))

        cuff_center = (p_top_end + p_bot_end) * 0.5
        cuff_half_axis = (p_top_end - p_bot_end) * 0.5  # ~9.2 cm half-span -> ~18.4 cm wide boxy cuff!
        cuff_depth_y = 0.036  # 7.2 cm front-to-back soft oval opening

        rings = [loop0]
        for s in range(1, SLV_RINGS + 1):
            t = s / SLV_RINGS
            ring = []
            for k in range(n_loop):
                theta = (k / n_loop) * math.tau  # 0 = armpit, pi/2 = front mid, pi = shoulder top, 3pi/2 = back mid
                p0 = loop0[k].co
                u_top = 0.5 - 0.5 * math.cos(theta)  # 0 at pit, 1 at top of sleeve
                u_front = -math.sin(theta)           # -1 at front, +1 at back

                # Superellipse-softened cuff opening (boxy yet organically draped)
                cy_shape = math.copysign(abs(u_front) ** 0.88, u_front)
                p1 = cuff_center + cuff_half_axis * (-math.cos(theta)) + Vector((0.0, cy_shape * cuff_depth_y, 0.0))

                p = p0.lerp(p1, t)

                # Smooth drop-shoulder cap curvature over the upper shoulder (prevents sharp corner)
                cap_arch = math.sin(t * math.pi) * (u_top ** 1.3)
                p.x += side * 0.015 * cap_arch
                p.z += 0.014 * cap_arch

                # Natural soft gravity drape crease along lower & outer sleeve
                slv_fold = (
                    0.0055 * math.sin(theta * 3.0 + t * 2.2 + side * seed * 0.5)
                    + 0.0030 * math.cos(theta * 5.0 - seed)
                ) * (t ** 1.15) * (0.4 + 0.6 * abs(u_front))
                p.y += slv_fold

                ring.append(bm.verts.new(p))
            rings.append(ring)

        # Inward-folded 1.8 cm double-needle sleeve cuff lip (gives real tailored fabric edge!)
        cuff_in = []
        axis_dir = (cuff_center - (p_pit + p_sh) * 0.5).normalized()
        for k in range(n_loop):
            p = rings[-1][k].co
            toward_c = (cuff_center - p) * 0.14
            cuff_in.append(bm.verts.new(p + toward_c - axis_dir * 0.018))
        rings.append(cuff_in)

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
                # Dedicated sleeve band in bottom strip of UV atlas (v in 0.04..0.34, never touches prints!)
                u_base = 0.04 if side < 0 else 0.52
                u0_s = u_base + (k / n_loop) * 0.44
                u1_s = u_base + ((k + 1) / n_loop) * 0.44
                f.loops[0][uv_layer].uv = (u0_s, v0_s)
                f.loops[1][uv_layer].uv = (u0_s, v1_s)
                f.loops[2][uv_layer].uv = (u1_s, v1_s)
                f.loops[3][uv_layer].uv = (u1_s, v0_s)

    # 4. Inward-Folded 2.0 cm Bottom Hem Lip (clean, weighted bottom edge)
    hem_loop = [front[0][i] for i in range(NX + 1)] + [back[0][i] for i in range(NX - 1, 0, -1)]
    hem_in = [bm.verts.new((v.co.x * 0.982, v.co.y * 0.72, v.co.z + 0.020)) for v in hem_loop]
    n_hem = len(hem_loop)
    for k in range(n_hem):
        nk = (k + 1) % n_hem
        f = bm.faces.new((hem_loop[k], hem_in[k], hem_in[nk], hem_loop[nk]))
        u0_h = 0.04 + (k / n_hem) * 0.90
        u1_h = 0.04 + ((k + 1) / n_hem) * 0.90
        f.loops[0][uv_layer].uv = (u0_h, 0.02)
        f.loops[1][uv_layer].uv = (u0_h, 0.05)
        f.loops[2][uv_layer].uv = (u1_h, 0.05)
        f.loops[3][uv_layer].uv = (u1_h, 0.02)

    # Snapshot ordered neckline coordinates BEFORE freeing BMesh
    neck_pts = [front[NZ][i].co.copy() for i in range(NI_L, NI_R + 1)] + [
        back[NZ][i].co.copy() for i in range(NI_R - 1, NI_L, -1)
    ]

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if front[NZ // 2][NX // 2].normal.y > 0.0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    bm.to_mesh(mesh)
    bm.free()

    # Smooth 1-level Catmull-Clark Subdivision for crisp tailored curves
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
    paint_cloth_weight_attribute(final_mesh, z_top=-0.145, z_bottom=z_hem, half_width=half_w * 1.45)
    obj.data.materials.append(fabric_mat)

    # 5. Tailored Flat-Knitted 2.3 cm Ribbed Crewneck Band (NOT a puffy turtleneck!)
    col_mesh = bpy.data.meshes.new("CollarRibMesh")
    col_obj = bpy.data.objects.new("CollarRib", col_mesh)
    bpy.context.collection.objects.link(col_obj)
    bm = bmesh.new()

    neck_center = sum(neck_pts, Vector((0.0, 0.0, 0.0))) / len(neck_pts)
    # 2x smooth loop points around neckline
    smooth_neck = []
    n_nk = len(neck_pts)
    for i in range(n_nk):
        p_prev = neck_pts[(i - 1) % n_nk]
        p_cur = neck_pts[i]
        p_next = neck_pts[(i + 1) % n_nk]
        smooth_neck.append(p_cur * 0.76 + (p_prev + p_next) * 0.12)
        smooth_neck.append((p_cur + p_next) * 0.5)

    # Cross-section profile of a real flat-knit 2.3 cm ribbed collar band (thin, crisp, contoured)
    profile_2d = [
        (-0.0022, -0.004),
        (0.0028, -0.004),
        (0.0034, 0.006),
        (0.0026, 0.016),
        (0.0005, 0.019),
        (-0.0018, 0.016),
        (-0.0025, 0.006),
    ]
    c_rings = []
    for p in smooth_neck:
        rad = Vector((p.x - neck_center.x, p.y - neck_center.y, 0.0))
        rad = rad.normalized() if rad.length > 1e-5 else Vector((0.0, -1.0, 0.0))
        ring = []
        for dr, dz in profile_2d:
            ring.append(bm.verts.new(p + rad * dr + Vector((0.0, 0.0, dz))))
        c_rings.append(ring)

    m_nk = len(c_rings)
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

    # 6. Woven Interior Neck Label resting cleanly inside back neckline
    back_mid = max(neck_pts, key=lambda v: v.y)
    tag_mesh = bpy.data.meshes.new("NeckTagMesh")
    tag_obj = bpy.data.objects.new("NeckTag", tag_mesh)
    bpy.context.collection.objects.link(tag_obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= 0.048
        v.co.y *= 0.0022
        v.co.z *= 0.024
        v.co += Vector((0.0, back_mid.y - 0.005, back_mid.z - 0.022))
    bm.to_mesh(tag_mesh)
    bm.free()
    tag_obj.data.materials.append(tag_mat)

    return obj, col_obj, tag_obj


def build_tshirt(spec):
    clear_scene()
    print(f"\nBuilding {spec['filename']} ({spec['name']})...")

    chrome_mat = build_solid_pbr_material("HookChrome", (0.86, 0.87, 0.89, 1.0), roughness=0.10, metallic=0.98)
    hanger_mat = build_solid_pbr_material("HangerMatteBlack", (0.045, 0.045, 0.05, 1.0), roughness=0.58, metallic=0.06)
    collar_mat = build_solid_pbr_material(f"{spec['name']}_Collar", hex_rgba(spec["collar_hex"]), roughness=0.91, metallic=0.0)
    tag_mat = build_solid_pbr_material("WovenNeckTag", (0.06, 0.06, 0.07, 1.0), roughness=0.55, metallic=0.0)

    col_rgb, nrm_rgb, orm_rgb = generate_jersey_maps(
        spec["base_hex"],
        spec["ink_hex"],
        spec["accent_hex"],
        seed=spec["seed"],
        wash_strength=spec["wash"],
        emblem_style=spec["emblem"],
        camo=spec.get("camo", False),
        custom_front_art=spec.get("custom_front_art"),
        custom_back_art=spec.get("custom_back_art"),
        length_m=spec["length"],
        size=1024,
    )
    fabric_mat = build_cloth_pbr_material(
        f"{spec['name']}_CottonJersey",
        col_rgb,
        nrm_rgb,
        orm_rgb,
        base_hex=spec["base_hex"],
        normal_strength=1.05,
        sheen_weight=0.28,
        sheen_roughness=0.68,
        double_sided=True,
    )

    root = bpy.data.objects.new(f"GarmentRoot_{spec['name']}", None)
    bpy.context.collection.objects.link(root)

    root["physics_mass"] = spec["mass"]
    root["cloth_stiffness"] = spec["stiffness"]
    root["garment_width"] = spec["half_w"] * 2.0 + spec["sleeve_len"] * 1.15
    root["garment_depth"] = 0.11

    hook = create_hanger_hook(chrome_mat)
    hanger = create_hanger_body(hanger_mat, span=0.215)
    garment, collar, tag = build_tailored_tshirt(spec, fabric_mat, collar_mat, tag_mat)

    for child in (hook, hanger, garment, collar, tag):
        child.parent = root

    pivot = bpy.data.objects.new("Anchor_HookPivot", None)
    pivot.location = (0.0, 0.0, 0.0)
    pivot.parent = root
    bpy.context.collection.objects.link(pivot)

    out_path = os.path.join(SCRIPT_DIR, "..", "public", "models", "garments", spec["filename"])
    export_glb(os.path.abspath(out_path))


if __name__ == "__main__":
    for item in TSHIRT_SPECS:
        build_tshirt(item)
    print("\nAll 5 tailored true-scale Nairobi Yetu T-shirt GLBs generated.")