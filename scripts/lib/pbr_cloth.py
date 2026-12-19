import math
import os
import struct
import tempfile
import zlib
import bpy  # type: ignore
import numpy as np  # type: ignore

# Physically calibrated 1:1 UV Atlas Contract for Torso Panels:
#   Front torso: u in [0.02..0.48] (center 0.25), v in [0.40..0.96] (HPS at 0.96)
#   Back torso:  u in [0.52..0.98] (center 0.75), v in [0.40..0.96] (HPS at 0.96)
#   Sleeves/Hem: packed in v in [0.02..0.36] (kept isolated from chest/back print zones)
# At 2048x2048 BaseColor -> ~1,520 px/m (~15.2 px/cm -> ~395 px for a 26 cm chest graphic).
ATLAS_U_PER_M = 0.46 / 0.62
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


def bilinear_resize(arr, out_h, out_w):
    """Pure-NumPy bilinear resampler for anti-aliased artwork stamping and fast low-freq upsampling."""
    in_h, in_w = arr.shape[:2]
    if in_h == out_h and in_w == out_w:
        return arr.astype(np.float32, copy=False)

    ys = np.linspace(0.0, max(0, in_h - 1), out_h, dtype=np.float32)
    xs = np.linspace(0.0, max(0, in_w - 1), out_w, dtype=np.float32)
    y0 = np.floor(ys).astype(np.int32)
    x0 = np.floor(xs).astype(np.int32)
    y1 = np.minimum(y0 + 1, in_h - 1)
    x1 = np.minimum(x0 + 1, in_w - 1)
    wy = ys - y0
    wx = xs - x0

    if arr.ndim == 2:
        top = arr[np.ix_(y0, x0)] * (1.0 - wx[None, :]) + arr[np.ix_(y0, x1)] * wx[None, :]
        bot = arr[np.ix_(y1, x0)] * (1.0 - wx[None, :]) + arr[np.ix_(y1, x1)] * wx[None, :]
        return (top * (1.0 - wy[:, None]) + bot * wy[:, None]).astype(np.float32)

    top = arr[np.ix_(y0, x0)] * (1.0 - wx[None, :, None]) + arr[np.ix_(y0, x1)] * wx[None, :, None]
    bot = arr[np.ix_(y1, x0)] * (1.0 - wx[None, :, None]) + arr[np.ix_(y1, x1)] * wx[None, :, None]
    return (top * (1.0 - wy[:, None, None]) + bot * wy[:, None, None]).astype(np.float32)


def downsample_2x(arr):
    """Box-filter 2x downsampling for anti-aliased 2048 -> 1024 Normal/ORM generation."""
    h = (arr.shape[0] // 2) * 2
    w = (arr.shape[1] // 2) * 2
    if arr.ndim == 2:
        return arr[:h, :w].reshape(h // 2, 2, w // 2, 2).mean(axis=(1, 3)).astype(np.float32)
    c = arr.shape[2]
    return arr[:h, :w, :].reshape(h // 2, 2, w // 2, 2, c).mean(axis=(1, 3)).astype(np.float32)


def height_to_normal(height_map_m, texel_size_m=0.0013):
    """
    Boundary-clamped finite-difference OpenGL/glTF tangent-space normal map from physical height (meters).
    Eliminates horizontal atlas wrap-around artifacts from np.roll.
    """
    dx = np.zeros_like(height_map_m, dtype=np.float32)
    dy = np.zeros_like(height_map_m, dtype=np.float32)

    inv_2d = 0.5 / max(texel_size_m, 1e-6)
    inv_1d = 1.0 / max(texel_size_m, 1e-6)

    dx[:, 1:-1] = (height_map_m[:, 2:] - height_map_m[:, :-2]) * inv_2d
    dx[:, 0] = (height_map_m[:, 1] - height_map_m[:, 0]) * inv_1d
    dx[:, -1] = (height_map_m[:, -1] - height_map_m[:, -2]) * inv_1d

    dy[1:-1, :] = (height_map_m[2:, :] - height_map_m[:-2, :]) * inv_2d
    dy[0, :] = (height_map_m[1, :] - height_map_m[0, :]) * inv_1d
    dy[-1, :] = (height_map_m[-1, :] - height_map_m[-2, :]) * inv_1d

    nx, ny, nz = -dx, -dy, np.ones_like(height_map_m, dtype=np.float32)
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
    """Blender 4.0+/5.x standard glTF Material Output node group for ORM Occlusion export."""
    name = "glTF Material Output"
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
    normal_strength=1.0,
    sheen_weight=0.28,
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


def build_brushed_metal_material(name, base_hex="#AEB1B6", roughness_base=0.26, metallic=0.94, seed=11):
    """Procedural brushed-steel PBR material with directional lathe marks & subtle roughness grain."""
    H = W = 512
    bc = hex_to_rgb_np(base_hex)
    streaks = fbm_2d(H, W, 6, 96, octaves=3, seed=seed)
    fine = fbm_2d(H, W, 32, 32, octaves=2, seed=seed + 7)

    col = np.clip(bc[None, None, :] * (0.94 + 0.12 * streaks[:, :, None]), 0.02, 0.98)
    height_m = (streaks * 0.00018 + fine * 0.00005).astype(np.float32)
    nrm = height_to_normal(height_m, texel_size_m=0.0012)

    ao = np.clip(0.92 + 0.08 * streaks, 0.80, 1.0)
    rough = np.clip(roughness_base + (streaks - 0.5) * 0.14 + (fine - 0.5) * 0.04, 0.08, 0.65)
    metal = np.full((H, W), metallic, dtype=np.float32)
    orm = np.stack([ao, rough, metal], axis=-1)

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    nodes, links = nt.nodes, nt.links

    img_col = pack_image(f"{name}_BaseColor", col, "sRGB")
    img_nrm = pack_image(f"{name}_Normal", nrm, "Non-Color")
    img_orm = pack_image(f"{name}_ORM", orm, "Non-Color")

    n_col = nodes.new("ShaderNodeTexImage")
    n_col.image = img_col
    links.new(n_col.outputs["Color"], bsdf.inputs["Base Color"])

    n_orm = nodes.new("ShaderNodeTexImage")
    n_orm.image = img_orm
    n_sep = nodes.new("ShaderNodeSeparateColor")
    n_sep.mode = "RGB"
    links.new(n_orm.outputs["Color"], n_sep.inputs["Color"])
    links.new(n_sep.outputs["Green"], bsdf.inputs["Roughness"])
    links.new(n_sep.outputs["Blue"], bsdf.inputs["Metallic"])

    n_ao = nodes.new("ShaderNodeGroup")
    n_ao.node_tree = get_gltf_ao_group()
    links.new(n_sep.outputs["Red"], n_ao.inputs["Occlusion"])

    n_nrm_t = nodes.new("ShaderNodeTexImage")
    n_nrm_t.image = img_nrm
    n_nrm = nodes.new("ShaderNodeNormalMap")
    n_nrm.inputs["Strength"].default_value = 0.45
    links.new(n_nrm_t.outputs["Color"], n_nrm.inputs["Color"])
    links.new(n_nrm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def build_woven_label_material(name="WovenNeckLabel", bg_hex="#101012", ink_hex="#EAE6DD"):
    """Generates a woven satin inner neck label with triple-star mark, bar, and corner tack stitches."""
    H, W = 128, 256
    vv = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    uu = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]

    bg = hex_to_rgb_np(bg_hex)
    ink = hex_to_rgb_np(ink_hex)

    twill = 0.5 + 0.5 * np.sin((uu * 90.0 + vv * 45.0) * math.tau)
    col = bg[None, None, :] * (0.88 + 0.24 * twill[:, :, None])

    x = (uu - 0.5) * 2.0
    y = vv - 0.5
    stars = np.minimum(
        sd_star5(x, y, 0.0, 0.16, 0.11),
        np.minimum(sd_star5(x, y, -0.24, 0.11, 0.075), sd_star5(x, y, 0.24, 0.11, 0.075)),
    )
    bar_main = sd_box(x, y, 0.0, -0.05, 0.42, 0.045)
    bar_sub = sd_box(x, y, 0.0, -0.20, 0.18, 0.025)
    tack_l = sd_box(x, y, -0.82, 0.36, 0.08, 0.022)
    tack_r = sd_box(x, y, 0.82, 0.36, 0.08, 0.022)

    emblem = 1.0 - smoothstep(
        -0.015,
        0.015,
        np.minimum(np.minimum(stars, bar_main), np.minimum(bar_sub, np.minimum(tack_l, tack_r))),
    )
    col = np.clip(col * (1.0 - emblem[:, :, None]) + ink[None, None, :] * emblem[:, :, None], 0.02, 0.96)

    height_m = (twill * 0.00012 + emblem * 0.00018).astype(np.float32)
    nrm = height_to_normal(height_m, texel_size_m=0.0003)
    ao = np.clip(0.88 + 0.12 * twill, 0.75, 1.0)
    rough = np.clip(0.52 - 0.10 * emblem + 0.08 * twill, 0.32, 0.72)
    orm = np.stack([ao, rough, np.zeros((H, W), dtype=np.float32)], axis=-1)

    return build_cloth_pbr_material(name, col, nrm, orm, base_hex=bg_hex, normal_strength=0.65, sheen_weight=0.20)


def paint_cloth_weight_attribute(mesh, z_top, z_bottom, half_width, sleeve_vert_indices=None):
    """
    Encodes spatial deformation weights into active COLOR_0 (mapped to aClothWeight in Three.js):
      R (aClothWeight.x) = vertical hang flexibility (0 at hanger shoulders -> 1 at bottom hem)
      G (aClothWeight.y) = lateral edge flexibility (0 at spine center -> 1 at side seams/cuffs)
      B (aClothWeight.z) = region mask (0.0 = torso/collar, 1.0 = sleeve for independent flutter)
    """
    if "ClothWeight" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["ClothWeight"])
    attr = mesh.color_attributes.new(name="ClothWeight", type="BYTE_COLOR", domain="POINT")
    mesh.color_attributes.active_color = attr

    sleeve_set = sleeve_vert_indices or set()
    span_z = max(0.05, z_top - z_bottom)
    for idx, vert in enumerate(mesh.vertices):
        t_y = max(0.0, min(1.0, (z_top - vert.co.z) / span_z))
        hang_w = t_y * t_y * (3.0 - 2.0 * t_y)
        edge_w = max(0.0, min(1.0, abs(vert.co.x) / max(0.05, half_width)))
        is_sleeve = 1.0 if (idx in sleeve_set or abs(vert.co.x) > half_width * 0.96) else 0.0
        attr.data[idx].color = (hang_w, edge_w, is_sleeve, 1.0)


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


def stamp_artwork_cm(col, height_m, print_mask, art_cfg, side, H, W):
    """
    Composites a real PNG/JPG graphic onto the physically calibrated 1:1 torso UV atlas using
    bilinear resampling for crisp, un-aliased typography and fine linework.
    Positive x_cm always means wearer's left (viewer's right on front, viewer's left on back).
    """
    if not art_cfg:
        return col, height_m, print_mask
    image_path = art_cfg.get("path")
    if not image_path:
        raise ValueError(f"Custom {side} artwork config missing 'path' key.")
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Custom {side} artwork not found: {image_path}")

    img = bpy.data.images.load(image_path, check_existing=False)
    iw, ih = img.size[0], img.size[1]
    pix = np.array(img.pixels[:], dtype=np.float32).reshape((ih, iw, 4))
    bpy.data.images.remove(img)

    w_m = art_cfg.get("width_cm", 26.0) / 100.0
    h_m = w_m * (ih / max(1, iw))
    x_m = art_cfg.get("x_cm", 0.0) / 100.0
    y_hps_m = art_cfg.get("y_from_hps_cm", 25.0) / 100.0

    if side == "front":
        u_c = ATLAS_FRONT_U + x_m * ATLAS_U_PER_M
    else:
        u_c = ATLAS_BACK_U - x_m * ATLAS_U_PER_M

    v_c = ATLAS_HPS_V - y_hps_m * ATLAS_V_PER_M
    u_half = (w_m * 0.5) * ATLAS_U_PER_M
    v_half = (h_m * 0.5) * ATLAS_V_PER_M

    u0 = max(0, int(round((u_c - u_half) * W)))
    u1 = min(W, int(round((u_c + u_half) * W)))
    v0 = max(0, int(round((v_c - v_half) * H)))
    v1 = min(H, int(round((v_c + v_half) * H)))
    if u1 <= u0 or v1 <= v0:
        raise ValueError(f"Custom {side} artwork placement out of UV bounds: {art_cfg}")

    patch = bilinear_resize(pix, v1 - v0, u1 - u0)
    alpha = np.clip(patch[:, :, 3], 0.0, 1.0)
    rgb = np.clip(patch[:, :, :3], 0.0, 1.0)
    col[v0:v1, u0:u1] = col[v0:v1, u0:u1] * (1.0 - alpha[:, :, None]) + rgb * alpha[:, :, None]
    print_mask[v0:v1, u0:u1] = np.maximum(print_mask[v0:v1, u0:u1], alpha)
    height_m[v0:v1, u0:u1] += alpha * 0.00035  # 0.35 mm puff-print ink relief
    return col, height_m, print_mask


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
    half_w_m=0.272,
    color_size=2048,
):
    """
    Hybrid-resolution PBR jersey generator:
      - 2048x2048 BaseColor (~15.2 px/cm) for razor-sharp logos & prints
      - 1024x1024 physically calibrated Normal + ORM (anti-aliased 2x downsample)
      - Smooth low-frequency macro cloth fields computed at 512px & bilinearly upsampled (~3x faster)
      - High-frequency knit V-loops, stitching, and prints computed at full native resolution
    """
    base_c = hex_to_rgb_np(base_hex)
    ink_c = hex_to_rgb_np(ink_hex)
    acc_c = hex_to_rgb_np(accent_hex)

    H = W = color_size
    lo = min(512, H)
    vv = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    uu = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]

    fx_m = (uu - ATLAS_FRONT_U) / ATLAS_U_PER_M
    bx_m = (uu - ATLAS_BACK_U) / ATLAS_U_PER_M
    z_below_hps = (ATLAS_HPS_V - vv) / ATLAS_V_PER_M

    in_front = (uu >= 0.01) & (uu <= 0.49) & (vv >= 0.39)
    in_back = (uu >= 0.51) & (uu <= 0.99) & (vv >= 0.39)

    # --- 1. Low-Frequency Cloth Ripples & Wash (computed at 512px -> upsampled smoothly) ---
    vv_lo = np.linspace(0.0, 1.0, lo, dtype=np.float32)[:, None]
    uu_lo = np.linspace(0.0, 1.0, lo, dtype=np.float32)[None, :]
    warp_a = fbm_2d(lo, lo, 5, 5, octaves=3, seed=seed + 5)
    warp_b = fbm_2d(lo, lo, 7, 4, octaves=3, seed=seed + 13)
    macro_h = (
        0.48 * np.sin((vv_lo * 10.5 + uu_lo * 1.5 + warp_a * 1.8) * math.tau)
        + 0.30 * np.sin((vv_lo * 17.0 - uu_lo * 2.1 + warp_b * 1.5) * math.tau)
        + 0.22 * (fbm_2d(lo, lo, 12, 10, octaves=3, seed=seed + 29) * 2.0 - 1.0)
    )
    macro_ripples_lo = 0.5 + 0.5 * np.clip(macro_h, -1.0, 1.0)
    drape_fine_lo = fbm_2d(lo, lo, 6, 16, octaves=3, seed=seed + 41)
    macro_field = bilinear_resize(0.68 * macro_ripples_lo + 0.32 * drape_fine_lo, H, W)
    n_wash = bilinear_resize(fbm_2d(lo, lo, 6, 6, octaves=4, seed=seed), H, W)

    # High-frequency yarn slub & staggered cotton jersey V-loop wales at full resolution
    slub_res = min(1024, H)
    n_slub = bilinear_resize(fbm_2d(slub_res, slub_res, 44, 44, octaves=3, seed=seed + 19), H, W)
    wale_phase = uu * 320.0 + n_slub * 0.25
    course_phase = vv * 400.0 + np.abs(((wale_phase % 1.0) - 0.5)) * 1.15
    knit_loop = (
        0.52 * (0.5 + 0.5 * np.cos(wale_phase * math.tau))
        + 0.48 * (0.5 + 0.5 * np.sin(course_phase * math.tau))
    )
    weave = np.clip(knit_loop * (0.85 + 0.30 * n_slub), 0.0, 1.0)

    # --- 2. Garment-Dyed Cotton Base Color or Urban Streetwear Camo ---
    if camo:
        camo_res = min(1024, H)
        c_warp = fbm_2d(camo_res, camo_res, 5, 5, octaves=3, seed=seed + 71)
        c1 = fbm_2d(camo_res, camo_res, 12, 8, octaves=4, seed=seed + 83) + (c_warp - 0.5) * 0.26
        c2 = fbm_2d(camo_res, camo_res, 18, 11, octaves=3, seed=seed + 97) - (c_warp - 0.5) * 0.20
        m_dark = bilinear_resize(smoothstep(0.43, 0.48, c1), H, W)
        m_stone = bilinear_resize(smoothstep(0.59, 0.64, c2), H, W)
        c_deep = hex_to_rgb_np("#20261E")
        c_moss = base_c
        c_stone = hex_to_rgb_np("#737770")
        col = c_deep[None, None, :] * (1.0 - m_dark[:, :, None]) + c_moss[None, None, :] * m_dark[:, :, None]
        col = col * (1.0 - m_stone[:, :, None] * 0.82) + c_stone[None, None, :] * (m_stone[:, :, None] * 0.82)
        col = np.clip(col * (0.94 + 0.12 * n_slub[:, :, None]), 0.02, 0.94)
    else:
        wash_mod = 1.0 + (n_wash - 0.5) * wash_strength * 1.7 + (n_slub - 0.5) * 0.04
        crest_fade = 1.0 + (macro_field - 0.5) * (wash_strength * 0.28)
        col = np.clip(base_c[None, None, :] * wash_mod[:, :, None] * crest_fade[:, :, None], 0.015, 0.94)

    # Double-needle bottom hem & sleeve cuff stitch lines
    stitch_dash = 0.45 + 0.55 * np.sin(uu * math.tau * 260.0)
    v_hem = ATLAS_HPS_V - length_m * ATLAS_V_PER_M
    hem_stitch = (
        (1.0 - smoothstep(0.0010, 0.0022, np.abs(vv - (v_hem + 0.015))))
        + (1.0 - smoothstep(0.0010, 0.0022, np.abs(vv - (v_hem + 0.021))))
        + (1.0 - smoothstep(0.0010, 0.0022, np.abs(vv - 0.048)))
        + (1.0 - smoothstep(0.0010, 0.0022, np.abs(vv - 0.055)))
    ) * stitch_dash
    hem_stitch = np.clip(hem_stitch, 0.0, 1.0)

    # --- 3. True-Scale Streetwear Chest & Back Prints ---
    fy_m = 0.245 - z_below_hps
    by_m = 0.265 - z_below_hps

    front_mask = np.zeros((H, W), dtype=np.float32)
    front_acc = np.zeros((H, W), dtype=np.float32)
    back_mask = np.zeros((H, W), dtype=np.float32)
    back_acc = np.zeros((H, W), dtype=np.float32)

    if not custom_front_art:
        s_mid = sd_star5(fx_m, fy_m, 0.0, 0.068, 0.029)
        s_l = sd_star5(fx_m, fy_m, -0.066, 0.048, 0.020)
        s_r = sd_star5(fx_m, fy_m, 0.066, 0.048, 0.020)
        stars_sdf = np.minimum(s_mid, np.minimum(s_l, s_r))

        if emblem_style == "tri_star":
            bar = sd_box(fx_m, fy_m, 0.0, -0.006, 0.112, 0.016)
            sub = sd_box(fx_m, fy_m, 0.0, -0.040, 0.058, 0.007)
            frame = np.abs(sd_box(fx_m, fy_m, 0.0, 0.012, 0.136, 0.098)) - 0.003
            front_mask = (1.0 - smoothstep(-0.0010, 0.0010, np.minimum(stars_sdf, np.minimum(bar, sub)))) * in_front
            front_acc = (1.0 - smoothstep(-0.0010, 0.0010, frame)) * in_front
        elif emblem_style == "crest_ring":
            ring_o = sd_ring(fx_m, fy_m, 0.0, 0.008, 0.098, 0.0045)
            ring_i = sd_ring(fx_m, fy_m, 0.0, 0.008, 0.084, 0.002)
            bar = sd_box(fx_m, fy_m, 0.0, -0.020, 0.072, 0.012)
            front_mask = (1.0 - smoothstep(-0.0010, 0.0010, np.minimum(stars_sdf, np.minimum(ring_o, bar)))) * in_front
            front_acc = (1.0 - smoothstep(-0.0010, 0.0010, ring_i)) * in_front
        elif emblem_style == "minimal_chest":
            lx_m = fx_m - 0.102
            ly_m = 0.215 - z_below_hps
            ms = np.minimum(
                sd_star5(lx_m, ly_m, 0.0, 0.022, 0.014),
                np.minimum(sd_star5(lx_m, ly_m, -0.030, 0.012, 0.010), sd_star5(lx_m, ly_m, 0.030, 0.012, 0.010)),
            )
            mbar = sd_box(lx_m, ly_m, 0.0, -0.012, 0.042, 0.0065)
            front_mask = (1.0 - smoothstep(-0.0009, 0.0009, np.minimum(ms, mbar))) * in_front
        else:
            pill = sd_box(fx_m, fy_m, 0.0, 0.002, 0.118, 0.032)
            cut = sd_box(fx_m, fy_m, 0.0, 0.002, 0.104, 0.019)
            outline_box = np.maximum(pill, -cut)
            accent_bar = sd_box(fx_m, fy_m, 0.0, -0.052, 0.082, 0.009)
            front_mask = (1.0 - smoothstep(-0.0010, 0.0010, np.minimum(stars_sdf, outline_box))) * in_front
            front_acc = (1.0 - smoothstep(-0.0010, 0.0010, accent_bar)) * in_front

    if not custom_back_art:
        if emblem_style == "minimal_chest":
            bs = np.minimum(
                sd_star5(bx_m, by_m, 0.0, 0.068, 0.036),
                np.minimum(sd_star5(bx_m, by_m, -0.082, 0.042, 0.024), sd_star5(bx_m, by_m, 0.082, 0.042, 0.024)),
            )
            bbar = sd_box(bx_m, by_m, 0.0, -0.024, 0.125, 0.018)
            bframe = np.abs(sd_box(bx_m, by_m, 0.0, 0.010, 0.148, 0.105)) - 0.0032
            back_mask = (1.0 - smoothstep(-0.0010, 0.0010, np.minimum(bs, bbar))) * in_back
            back_acc = (1.0 - smoothstep(-0.0010, 0.0010, bframe)) * in_back
        else:
            b_small = sd_star5(bx_m, 0.095 - z_below_hps, 0.0, 0.0, 0.016)
            back_mask = (1.0 - smoothstep(-0.0009, 0.0009, b_small)) * in_back

    ink_grain = 0.90 + 0.10 * weave
    print_total = np.clip((front_mask + back_mask) * ink_grain, 0.0, 1.0)
    acc_total = np.clip((front_acc + back_acc) * ink_grain, 0.0, 1.0)

    col = col * (1.0 - print_total[:, :, None]) + ink_c[None, None, :] * print_total[:, :, None]
    col = col * (1.0 - acc_total[:, :, None]) + acc_c[None, None, :] * acc_total[:, :, None]
    col = col * (1.0 - hem_stitch[:, :, None] * 0.14)

    # Physical height map in meters (~1.75 mm ripples, ~0.26 mm jersey loops, ~0.35 mm puff ink)
    ink_any = np.clip(print_total + acc_total, 0.0, 1.0)
    height_m = (
        macro_field * 0.00175
        + weave * 0.00026
        + n_slub * 0.00010
        + hem_stitch * 0.00024
        + ink_any * 0.00032
    ).astype(np.float32)

    col, height_m, ink_any = stamp_artwork_cm(col, height_m, ink_any, custom_front_art, "front", H, W)
    col, height_m, ink_any = stamp_artwork_cm(col, height_m, ink_any, custom_back_art, "back", H, W)

    # --- 4. Geometric Contact AO (collar seam, underarm crease, side seams, hem fold) ---
    neck_r_f = np.sqrt((fx_m / 0.105) ** 2 + (z_below_hps / 0.102) ** 2 + 1e-8)
    neck_r_b = np.sqrt((bx_m / 0.105) ** 2 + (z_below_hps / 0.042) ** 2 + 1e-8)
    collar_ao = 1.0 - 0.24 * (
        (1.0 - smoothstep(0.88, 1.22, neck_r_f)) * in_front
        + (1.0 - smoothstep(0.88, 1.32, neck_r_b)) * in_back
    )
    armpit_l = np.exp(-(((np.abs(fx_m) - half_w_m) / 0.055) ** 2 + ((z_below_hps - 0.28) / 0.09) ** 2)) * in_front
    armpit_b = np.exp(-(((np.abs(bx_m) - half_w_m) / 0.055) ** 2 + ((z_below_hps - 0.28) / 0.09) ** 2)) * in_back
    armpit_ao = 1.0 - 0.22 * np.clip(armpit_l + armpit_b, 0.0, 1.0)
    hem_ao = 1.0 - 0.14 * (1.0 - smoothstep(0.0, 0.028, np.abs(vv - v_hem)))
    sleeve_pit_ao = 1.0 - 0.16 * (1.0 - smoothstep(0.24, 0.36, vv)) * (vv < 0.37)

    ao_hi = np.clip(
        collar_ao * armpit_ao * hem_ao * sleeve_pit_ao * (0.90 + 0.08 * macro_field + 0.04 * weave) - hem_stitch * 0.10,
        0.52,
        1.0,
    )
    rough_hi = np.clip(0.93 - 0.10 * macro_field + (n_wash - 0.5) * 0.05 - ink_any * 0.30, 0.46, 0.97)

    if H >= 2048:
        height_1k = downsample_2x(height_m)
        ao_1k = downsample_2x(ao_hi)
        rough_1k = downsample_2x(rough_hi)
        texel_m = 1.0 / (1024.0 * ATLAS_U_PER_M)
    else:
        height_1k = height_m
        ao_1k = ao_hi
        rough_1k = rough_hi
        texel_m = 1.0 / (H * ATLAS_U_PER_M)

    normal_rgb = height_to_normal(height_1k, texel_size_m=texel_m)
    metal_1k = np.zeros_like(rough_1k, dtype=np.float32)
    orm_rgb = np.stack([ao_1k, rough_1k, metal_1k], axis=-1)

    return col, normal_rgb, orm_rgb


def export_glb(filepath, image_format="WEBP", image_quality=92):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    rna_props = bpy.ops.export_scene.gltf.get_rna_type().properties

    # Use WebP texture packing when supported (cuts GLB payload ~60-70% with zero resolution loss)
    fmt = image_format
    if "export_image_format" in rna_props:
        valid_fmts = {item.identifier for item in rna_props["export_image_format"].enum_items}
        if fmt not in valid_fmts:
            fmt = "AUTO"

    kwargs = dict(
        filepath=filepath,
        export_format="GLB",
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_tangents=True,
        export_extras=True,
        export_image_format=fmt,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    if "export_image_quality" in rna_props:
        kwargs["export_image_quality"] = int(image_quality)
    if "export_vertex_color" in rna_props:
        kwargs["export_vertex_color"] = "ACTIVE"
    if "export_all_vertex_colors" in rna_props:
        kwargs["export_all_vertex_colors"] = True

    bpy.ops.export_scene.gltf(**kwargs)
    size_kb = os.path.getsize(filepath) // 1024 if os.path.exists(filepath) else 0
    print(f"Exported GLB ({fmt}, {size_kb} KB) -> {filepath}")