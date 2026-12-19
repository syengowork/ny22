import math
import os
import struct
import tempfile
import zlib
import bpy  # type: ignore
import numpy as np  # type: ignore

# Shared 1:1 Physical UV Atlas Contract (1024x1024 -> exact square pixels on chest & back)
# Front torso: u in [0.02..0.48] (center 0.25), v in [0.40..0.96] (HPS at 0.96)
# Back torso:  u in [0.52..0.98] (center 0.75), v in [0.40..0.96] (HPS at 0.96)
# Sleeves/Hem: u in [0.02..0.98], v in [0.02..0.36]
ATLAS_U_PER_M = 0.46 / 0.62   # 0.7419355 UV units per meter (both U and V -> 1:1 exact!)
ATLAS_V_PER_M = ATLAS_U_PER_M
ATLAS_FRONT_U = 0.25
ATLAS_BACK_U = 0.75
ATLAS_HPS_V = 0.96


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.node_groups):
        for item in list(block):
            block.remove(item)


def value_noise_2d(h, w, grid_y, grid_x, seed):
    rng = np.random.default_rng(seed)
    g = rng.random((grid_y, grid_x), dtype=np.float32)
    y = np.linspace(0.0, grid_y, h, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, grid_x, w, endpoint=False, dtype=np.float32)
    yi = np.floor(y).astype(np.int32)
    xi = np.floor(x).astype(np.int32)
    yf = y - yi
    xf = x - xi
    sy = yf * yf * (3.0 - 2.0 * yf)
    sx = xf * xf * (3.0 - 2.0 * xf)
    y0, y1 = yi % grid_y, (yi + 1) % grid_y
    x0, x1 = xi % grid_x, (xi + 1) % grid_x
    c00 = g[np.ix_(y0, x0)]
    c10 = g[np.ix_(y0, x1)]
    c01 = g[np.ix_(y1, x0)]
    c11 = g[np.ix_(y1, x1)]
    top = c00 * (1.0 - sx[None, :]) + c10 * sx[None, :]
    bot = c01 * (1.0 - sx[None, :]) + c11 * sx[None, :]
    return top * (1.0 - sy[:, None]) + bot * sy[:, None]


def fbm_2d(h, w, base_y, base_x=None, octaves=4, seed=1):
    if base_x is None:
        base_x = base_y
    acc = np.zeros((h, w), dtype=np.float32)
    amp = 0.5
    norm = 0.0
    for i in range(octaves):
        gy = max(2, int(base_y * (2 ** i)))
        gx = max(2, int(base_x * (2 ** i)))
        acc += amp * value_noise_2d(h, w, gy, gx, seed + i * 37)
        norm += amp
        amp *= 0.5
    return acc / max(norm, 1e-6)


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-8), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def height_to_normal(height_map, strength=2.0):
    dx = (np.roll(height_map, -1, axis=1) - np.roll(height_map, 1, axis=1)) * 0.5 * strength
    dy = np.zeros_like(height_map)
    dy[1:-1, :] = (height_map[2:, :] - height_map[:-2, :]) * 0.5 * strength
    dy[0, :] = (height_map[1, :] - height_map[0, :]) * strength
    dy[-1, :] = (height_map[-1, :] - height_map[-2, :]) * strength
    nx, ny, nz = -dx, -dy, np.ones_like(height_map)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack([nx * inv_len * 0.5 + 0.5, ny * inv_len * 0.5 + 0.5, nz * inv_len * 0.5 + 0.5], axis=-1)
    return np.clip(rgb, 0.0, 1.0).astype(np.float32)


def write_png_rgb(filepath, rgb_float):
    arr = np.clip(np.round(rgb_float * 255.0), 0, 255).astype(np.uint8)
    arr = np.ascontiguousarray(arr[::-1, :, :])
    h, w, _ = arr.shape
    raw = np.empty((h, w * 3 + 1), dtype=np.uint8)
    raw[:, 0] = 0
    raw[:, 1:] = arr.reshape(h, w * 3)
    compressed = zlib.compress(raw.tobytes(), level=6)

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    png_bytes = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")
    with open(filepath, "wb") as f:
        f.write(png_bytes)
    return len(png_bytes)


def pack_image(name, rgb_array, colorspace="sRGB"):
    fd, tmp_path = tempfile.mkstemp(prefix=f"{name}_", suffix=".png")
    os.close(fd)
    try:
        byte_len = write_png_rgb(tmp_path, rgb_array)
        img = bpy.data.images.load(tmp_path, check_existing=False)
        img.name = name
        img.colorspace_settings.name = colorspace
        img.pack()
        print(f"  Packed {name} ({rgb_array.shape[1]}x{rgb_array.shape[0]}, {byte_len // 1024} KB)")
        return img
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def get_gltf_ao_group():
    name = "glTF Settings"
    if name in bpy.data.node_groups:
        return bpy.data.node_groups[name]
    ng = bpy.data.node_groups.new(name, "ShaderNodeTree")
    ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    return ng


def set_bsdf(bsdf, name, value):
    if name not in bsdf.inputs:
        return
    inp = bsdf.inputs[name]
    if inp.type == "RGBA" and isinstance(value, (int, float)):
        inp.default_value = (value, value, value, 1.0)
    else:
        inp.default_value = value


def hex_to_rgb_np(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)


def build_cloth_pbr_material(
    name,
    base_rgb,
    normal_rgb,
    orm_rgb,
    base_hex="#202024",
    normal_strength=1.05,
    sheen_weight=0.30,
    sheen_roughness=0.68,
    double_sided=True,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    nodes, links = nt.nodes, nt.links

    img_col = pack_image(f"{name}_BaseColor", base_rgb, "sRGB")
    img_nrm = pack_image(f"{name}_Normal", normal_rgb, "Non-Color")
    img_orm = pack_image(f"{name}_ORM", orm_rgb, "Non-Color")

    n_col = nodes.new("ShaderNodeTexImage")
    n_col.image = img_col
    n_col.location = (-600, 300)
    links.new(n_col.outputs["Color"], bsdf.inputs["Base Color"])

    n_orm = nodes.new("ShaderNodeTexImage")
    n_orm.image = img_orm
    n_orm.location = (-600, 0)

    n_sep = nodes.new("ShaderNodeSeparateColor")
    n_sep.mode = "RGB"
    n_sep.location = (-300, 0)
    links.new(n_orm.outputs["Color"], n_sep.inputs["Color"])
    links.new(n_sep.outputs["Green"], bsdf.inputs["Roughness"])
    links.new(n_sep.outputs["Blue"], bsdf.inputs["Metallic"])

    n_ao = nodes.new("ShaderNodeGroup")
    n_ao.node_tree = get_gltf_ao_group()
    n_ao.location = (0, -260)
    links.new(n_sep.outputs["Red"], n_ao.inputs["Occlusion"])

    n_nrm_tex = nodes.new("ShaderNodeTexImage")
    n_nrm_tex.image = img_nrm
    n_nrm_tex.location = (-600, -320)

    n_nrm = nodes.new("ShaderNodeNormalMap")
    n_nrm.inputs["Strength"].default_value = normal_strength
    n_nrm.location = (-280, -320)
    links.new(n_nrm_tex.outputs["Color"], n_nrm.inputs["Color"])
    links.new(n_nrm.outputs["Normal"], bsdf.inputs["Normal"])

    # Color-matched cotton fuzz sheen (prevents black tees from looking dusty/grey!)
    bc = hex_to_rgb_np(base_hex)
    tint = np.clip(bc * 0.72 + 0.14, 0.06, 0.92)
    set_bsdf(bsdf, "Sheen Weight", sheen_weight)
    set_bsdf(bsdf, "Sheen Roughness", sheen_roughness)
    set_bsdf(bsdf, "Sheen Tint", (float(tint[0]), float(tint[1]), float(tint[2]), 1.0))
    set_bsdf(bsdf, "Specular IOR Level", 0.18)
    return mat


def build_solid_pbr_material(name, color_rgba, roughness=0.35, metallic=0.0, coat_weight=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    set_bsdf(bsdf, "Base Color", color_rgba)
    set_bsdf(bsdf, "Roughness", roughness)
    set_bsdf(bsdf, "Metallic", metallic)
    set_bsdf(bsdf, "Coat Weight", coat_weight)
    set_bsdf(bsdf, "Coat Roughness", 0.12)
    return mat


def paint_cloth_weight_attribute(mesh, z_top, z_bottom, half_width):
    """
    Stores GPU cloth-shader weights into active color attribute (exported as COLOR_0):
      R = vertical hang flexibility (0 at hanger shoulders -> 1 at bottom hem)
      G = lateral edge flexibility (0 at center spine -> 1 at side seams/sleeves)
    """
    if "ClothWeight" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["ClothWeight"])
    attr = mesh.color_attributes.new(name="ClothWeight", type="BYTE_COLOR", domain="POINT")
    mesh.color_attributes.active_color = attr
    span_z = max(0.05, z_top - z_bottom)
    for idx, vert in enumerate(mesh.vertices):
        t_y = max(0.0, min(1.0, (z_top - vert.co.z) / span_z))
        hang_w = t_y * t_y * (3.0 - 2.0 * t_y)
        edge_w = max(0.0, min(1.0, abs(vert.co.x) / max(0.05, half_width)))
        attr.data[idx].color = (hang_w, edge_w, 1.0, 1.0)


def sd_star5(x, y, cx, cy, r_outer, r_inner=None):
    if r_inner is None:
        r_inner = r_outer * 0.40
    dx = x - cx
    dy = y - cy
    ang = np.arctan2(dy, dx) - math.pi * 0.5
    rad = np.sqrt(dx * dx + dy * dy + 1e-12)
    sector = math.tau / 5.0
    a = np.abs(((ang + sector * 0.5) % sector) - sector * 0.5)
    t = np.clip(a / (sector * 0.5), 0.0, 1.0)
    r_edge = r_outer * (1.0 - t) + r_inner * t
    return rad - r_edge


def sd_box(x, y, cx, cy, hx, hy):
    dx = np.abs(x - cx) - hx
    dy = np.abs(y - cy) - hy
    out = np.sqrt(np.maximum(dx, 0.0) ** 2 + np.maximum(dy, 0.0) ** 2 + 1e-12)
    inside = np.minimum(np.maximum(dx, dy), 0.0)
    return out + inside


def sd_ring(x, y, cx, cy, r, thickness):
    d = np.sqrt((x - cx) ** 2 + (y - cy) ** 2 + 1e-12)
    return np.abs(d - r) - thickness


def stamp_artwork_cm(col, height, print_mask, art_cfg, side, H, W):
    """
    Composites a real PNG/JPG graphic onto the 1:1 physical UV atlas in exact centimeters!
      art_cfg = {
        "path": "C:/Projects/naiyetu/public/artwork/my-graphic.png",
        "x_cm": 0.0,            # 0 = chest center, +10 = wearer's left chest
        "y_from_hps_cm": 24.0,  # vertical center distance below High Point Shoulder
        "width_cm": 26.0,       # exact printed width in cm (height preserves image aspect ratio)
      }
    """
    if not art_cfg:
        return col, height, print_mask
    image_path = art_cfg.get("path")
    if not image_path or not os.path.exists(image_path):
        return col, height, print_mask

    img = bpy.data.images.load(image_path, check_existing=False)
    iw, ih = img.size[0], img.size[1]
    pix = np.array(img.pixels[:], dtype=np.float32).reshape((ih, iw, 4))
    bpy.data.images.remove(img)

    w_m = art_cfg.get("width_cm", 26.0) / 100.0
    h_m = w_m * (ih / max(1, iw))
    x_m = art_cfg.get("x_cm", 0.0) / 100.0
    y_hps_m = art_cfg.get("y_from_hps_cm", 25.0) / 100.0

    u_base = ATLAS_FRONT_U if side == "front" else ATLAS_BACK_U
    u_c = u_base + x_m * ATLAS_U_PER_M
    v_c = ATLAS_HPS_V - y_hps_m * ATLAS_V_PER_M
    u_half = (w_m * 0.5) * ATLAS_U_PER_M
    v_half = (h_m * 0.5) * ATLAS_V_PER_M

    u0 = max(0, int((u_c - u_half) * W))
    u1 = min(W, int((u_c + u_half) * W))
    v0 = max(0, int((v_c - v_half) * H))
    v1 = min(H, int((v_c + v_half) * H))
    if u1 <= u0 or v1 <= v0:
        return col, height, print_mask

    ys = np.clip(np.linspace(0, ih - 1, v1 - v0).astype(np.int32), 0, ih - 1)
    xs = np.clip(np.linspace(0, iw - 1, u1 - u0).astype(np.int32), 0, iw - 1)
    patch = pix[np.ix_(ys, xs)]
    alpha = patch[:, :, 3]
    col[v0:v1, u0:u1] = col[v0:v1, u0:u1] * (1.0 - alpha[:, :, None]) + patch[:, :, :3] * alpha[:, :, None]
    print_mask[v0:v1, u0:u1] = np.maximum(print_mask[v0:v1, u0:u1], alpha)
    height[v0:v1, u0:u1] += alpha * 0.22
    return col, height, print_mask


def generate_jersey_maps(
    base_hex,
    ink_hex,
    accent_hex,
    seed=10,
    wash_strength=0.12,
    emblem_style="tri_star",
    camo=False,
    custom_front_art=None,
    custom_back_art=None,
    length_m=0.72,
    size=1024,
):
    """
    1024x1024 1:1 physical-scale cotton jersey PBR generator:
      - Exact square-pixel front (u 0.02..0.48, v 0.40..0.96) & back (u 0.52..0.98, v 0.40..0.96)
      - Two-scale fabric surface: macro soft cloth ripples + micro combed-cotton knit wales
      - Fold-coupled roughness & AO + crisp double-needle hem stitching
    """
    base_c = hex_to_rgb_np(base_hex)
    ink_c = hex_to_rgb_np(ink_hex)
    acc_c = hex_to_rgb_np(accent_hex)

    H = W = size
    vv = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    uu = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]

    # Real physical meter coordinates on front & back panels (1:1 aspect ratio!)
    fx_m = (uu - ATLAS_FRONT_U) / ATLAS_U_PER_M
    bx_m = (uu - ATLAS_BACK_U) / ATLAS_U_PER_M
    z_below_hps = (ATLAS_HPS_V - vv) / ATLAS_V_PER_M  # 0 at shoulder, +0.72 at bottom hem

    in_front = (uu >= 0.01) & (uu <= 0.49) & (vv >= 0.39)
    in_back = (uu >= 0.51) & (uu <= 0.99) & (vv >= 0.39)

    # --- 1. Two-Scale Fabric Surface (Macro organic cloth ripples + Micro knit grain) ---
    warp_a = fbm_2d(H, W, 5, 5, octaves=3, seed=seed + 5)
    warp_b = fbm_2d(H, W, 7, 4, octaves=3, seed=seed + 13)
    macro_h = (
        0.50 * np.sin((vv * 11.0 + uu * 1.6 + warp_a * 1.9) * math.tau)
        + 0.30 * np.sin((vv * 18.0 - uu * 2.4 + warp_b * 1.6) * math.tau)
        + 0.20 * (fbm_2d(H, W, 12, 10, octaves=3, seed=seed + 29) * 2.0 - 1.0)
    )
    macro_ripples = 0.5 + 0.5 * np.clip(macro_h, -1.0, 1.0)
    drape_fine = fbm_2d(H, W, 6, 16, octaves=3, seed=seed + 41)
    macro_field = 0.68 * macro_ripples + 0.32 * drape_fine

    # Fine combed-cotton jersey knit wales
    n_wash = fbm_2d(H, W, 6, 6, octaves=4, seed=seed)
    n_slub = fbm_2d(H, W, 36, 36, octaves=3, seed=seed + 19)
    knit_v = 0.5 + 0.5 * np.sin(uu * math.tau * 280.0 + n_slub * 1.0)
    knit_h = 0.5 + 0.5 * np.sin(vv * math.tau * 320.0 + np.sin(uu * math.tau * 280.0) * 0.5)
    weave = 0.56 * knit_v + 0.44 * knit_h

    # --- 2. Base Fabric Color (Deep Enzyme-Washed Cotton or Urban Streetwear Camo) ---
    if camo:
        c_warp = fbm_2d(H, W, 5, 5, octaves=3, seed=seed + 71)
        c1 = fbm_2d(H, W, 12, 8, octaves=4, seed=seed + 83) + (c_warp - 0.5) * 0.26
        c2 = fbm_2d(H, W, 18, 11, octaves=3, seed=seed + 97) - (c_warp - 0.5) * 0.20
        m_dark = smoothstep(0.43, 0.48, c1)
        m_stone = smoothstep(0.59, 0.64, c2)
        c_deep = hex_to_rgb_np("#20261E")
        c_moss = base_c
        c_stone = hex_to_rgb_np("#737770")
        col = c_deep[None, None, :] * (1.0 - m_dark[:, :, None]) + c_moss[None, None, :] * m_dark[:, :, None]
        col = col * (1.0 - m_stone[:, :, None] * 0.82) + c_stone[None, None, :] * (m_stone[:, :, None] * 0.82)
        col = np.clip(col * (0.94 + 0.12 * n_slub[:, :, None]), 0.02, 0.94)
    else:
        wash_mod = 1.0 + (n_wash - 0.5) * wash_strength * 1.8 + (n_slub - 0.5) * 0.04
        crest_fade = 1.0 + (macro_field - 0.5) * (wash_strength * 0.35)
        col = np.clip(base_c[None, None, :] * wash_mod[:, :, None] * crest_fade[:, :, None], 0.015, 0.94)

    # Double-needle bottom hem & sleeve cuff stitch lines (at 2.0 cm & 2.6 cm from bottom edge)
    stitch_dash = 0.45 + 0.55 * np.sin(uu * math.tau * 220.0)
    v_hem = ATLAS_HPS_V - length_m * ATLAS_V_PER_M
    hem_stitch = (
        (1.0 - smoothstep(0.0012, 0.0028, np.abs(vv - (v_hem + 0.015))))
        + (1.0 - smoothstep(0.0012, 0.0028, np.abs(vv - (v_hem + 0.021))))
        + (1.0 - smoothstep(0.0012, 0.0028, np.abs(vv - 0.048)))
        + (1.0 - smoothstep(0.0012, 0.0028, np.abs(vv - 0.055)))
    ) * stitch_dash
    hem_stitch = np.clip(hem_stitch, 0.0, 1.0)

    # --- 3. True-Scale Streetwear Chest & Back Prints (measured in real meters!) ---
    # Chest graphic center: 24.5 cm below HPS (cleanly centered on chest below crewneck)
    fy_m = 0.245 - z_below_hps  # +up, -down around chest print center
    by_m = 0.265 - z_below_hps  # +up, -down around back print center

    front_mask = np.zeros((H, W), dtype=np.float32)
    front_acc = np.zeros((H, W), dtype=np.float32)
    back_mask = np.zeros((H, W), dtype=np.float32)
    back_acc = np.zeros((H, W), dtype=np.float32)

    # Only draw procedural emblems if no custom external artwork replaces them
    if not custom_front_art:
        # Three Nairobi Yetu arched stars (exact 1:1 circular stars in meters!)
        s_mid = sd_star5(fx_m, fy_m, 0.0, 0.068, 0.029)
        s_l = sd_star5(fx_m, fy_m, -0.066, 0.048, 0.020)
        s_r = sd_star5(fx_m, fy_m, 0.066, 0.048, 0.020)
        stars_sdf = np.minimum(s_mid, np.minimum(s_l, s_r))

        if emblem_style == "tri_star":
            bar = sd_box(fx_m, fy_m, 0.0, -0.006, 0.112, 0.016)
            sub = sd_box(fx_m, fy_m, 0.0, -0.040, 0.058, 0.007)
            frame = np.abs(sd_box(fx_m, fy_m, 0.0, 0.012, 0.136, 0.098)) - 0.003
            front_mask = (1.0 - smoothstep(-0.0014, 0.0014, np.minimum(stars_sdf, np.minimum(bar, sub)))) * in_front
            front_acc = (1.0 - smoothstep(-0.0014, 0.0014, frame)) * in_front
        elif emblem_style == "crest_ring":
            ring_o = sd_ring(fx_m, fy_m, 0.0, 0.008, 0.098, 0.0045)
            ring_i = sd_ring(fx_m, fy_m, 0.0, 0.008, 0.084, 0.002)
            bar = sd_box(fx_m, fy_m, 0.0, -0.020, 0.072, 0.012)
            front_mask = (1.0 - smoothstep(-0.0014, 0.0014, np.minimum(stars_sdf, np.minimum(ring_o, bar)))) * in_front
            front_acc = (1.0 - smoothstep(-0.0014, 0.0014, ring_i)) * in_front
        elif emblem_style == "minimal_chest":
            # Crisp 8.5 cm wearer's left-chest pocket crest (x = +10.2 cm, y = 21.5 cm below HPS)
            lx_m = fx_m - 0.102
            ly_m = (0.215 - z_below_hps)
            ms = np.minimum(
                sd_star5(lx_m, ly_m, 0.0, 0.022, 0.014),
                np.minimum(sd_star5(lx_m, ly_m, -0.030, 0.012, 0.010), sd_star5(lx_m, ly_m, 0.030, 0.012, 0.010)),
            )
            mbar = sd_box(lx_m, ly_m, 0.0, -0.012, 0.042, 0.0065)
            front_mask = (1.0 - smoothstep(-0.0012, 0.0012, np.minimum(ms, mbar))) * in_front
        else:
            pill = sd_box(fx_m, fy_m, 0.0, 0.002, 0.118, 0.032)
            cut = sd_box(fx_m, fy_m, 0.0, 0.002, 0.104, 0.019)
            outline_box = np.maximum(pill, -cut)
            accent_bar = sd_box(fx_m, fy_m, 0.0, -0.052, 0.082, 0.009)
            front_mask = (1.0 - smoothstep(-0.0014, 0.0014, np.minimum(stars_sdf, outline_box))) * in_front
            front_acc = (1.0 - smoothstep(-0.0014, 0.0014, accent_bar)) * in_front

    if not custom_back_art:
        if emblem_style == "minimal_chest":
            bs = np.minimum(
                sd_star5(bx_m, by_m, 0.0, 0.068, 0.036),
                np.minimum(sd_star5(bx_m, by_m, -0.082, 0.042, 0.024), sd_star5(bx_m, by_m, 0.082, 0.042, 0.024)),
            )
            bbar = sd_box(bx_m, by_m, 0.0, -0.024, 0.125, 0.018)
            bframe = np.abs(sd_box(bx_m, by_m, 0.0, 0.010, 0.148, 0.105)) - 0.0032
            back_mask = (1.0 - smoothstep(-0.0014, 0.0014, np.minimum(bs, bbar))) * in_back
            back_acc = (1.0 - smoothstep(-0.0014, 0.0014, bframe)) * in_back
        else:
            # Subtle 3 cm star hit centered 9.5 cm below back collar
            b_small = sd_star5(bx_m, 0.095 - z_below_hps, 0.0, 0.0, 0.016)
            back_mask = (1.0 - smoothstep(-0.0012, 0.0012, b_small)) * in_back

    ink_grain = 0.89 + 0.11 * weave
    print_total = np.clip((front_mask + back_mask) * ink_grain, 0.0, 1.0)
    acc_total = np.clip((front_acc + back_acc) * ink_grain, 0.0, 1.0)

    col = col * (1.0 - print_total[:, :, None]) + ink_c[None, None, :] * print_total[:, :, None]
    col = col * (1.0 - acc_total[:, :, None]) + acc_c[None, None, :] * acc_total[:, :, None]
    col = col * (1.0 - hem_stitch[:, :, None] * 0.14)

    ink_any = np.clip(print_total + acc_total, 0.0, 1.0)
    height = (
        macro_field * 0.72
        + weave * 0.24
        + n_slub * 0.10
        + hem_stitch * 0.22
        + ink_any * 0.28
    )

    # Stamp any custom PNG/JPG artwork in real centimeters with 1:1 accuracy
    col, height, ink_any = stamp_artwork_cm(col, height, ink_any, custom_front_art, "front", H, W)
    col, height, ink_any = stamp_artwork_cm(col, height, ink_any, custom_back_art, "back", H, W)

    normal_rgb = height_to_normal(height, strength=2.9)

    ao = np.clip(0.80 + 0.16 * macro_field + 0.06 * weave - hem_stitch * 0.14, 0.62, 1.0)
    rough = np.clip(0.93 - 0.12 * macro_field + (n_wash - 0.5) * 0.05 - ink_any * 0.30, 0.46, 0.97)
    metal = np.zeros((H, W), dtype=np.float32)
    orm_rgb = np.stack([ao, rough, metal], axis=-1)

    return col, normal_rgb, orm_rgb


def export_glb(filepath):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    kwargs = dict(
        filepath=filepath,
        export_format="GLB",
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_tangents=True,
        export_extras=True,
        export_image_format="AUTO",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    rna_props = bpy.ops.export_scene.gltf.get_rna_type().properties
    if "export_vertex_color" in rna_props:
        kwargs["export_vertex_color"] = "ACTIVE"
    if "export_all_vertex_colors" in rna_props:
        kwargs["export_all_vertex_colors"] = True

    bpy.ops.export_scene.gltf(**kwargs)
    print(f"Exported GLB -> {filepath}")