import math
import os
import sys
import bpy  # type: ignore
import bmesh  # type: ignore

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from lib.pbr_cloth import clear_scene, build_solid_pbr_material, export_glb

clear_scene()

RAIL_HALF = 2.25
RAIL_RADIUS = 0.019
DROP_X = 1.92
DROP_HEIGHT = 1.45

steel_mat = build_solid_pbr_material("BrushedSteel", (0.68, 0.69, 0.71, 1.0), roughness=0.26, metallic=0.92)
dark_iron_mat = build_solid_pbr_material("MatteIron", (0.09, 0.09, 0.10, 1.0), roughness=0.42, metallic=0.82)
chrome_mat = build_solid_pbr_material("PolishedChrome", (0.86, 0.87, 0.89, 1.0), roughness=0.10, metallic=0.98)


def make_cylinder(name, radius, length, axis, loc, mat, segs=40):
    mesh = bpy.data.meshes.new(f"{name}Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=length,
    )
    if axis == "X":
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=bpy.data.objects.new("_t", None).matrix_world.Rotation(math.pi * 0.5, 3, "Y"))
        bpy.data.objects.remove(bpy.data.objects["_t"])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj.location = loc
    obj.data.materials.append(mat)
    return obj


def make_torus_collar(name, major_r, minor_r, x_pos, mat):
    mesh = bpy.data.meshes.new(f"{name}Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    NU, NV = 32, 14
    rings = []
    for i in range(NU):
        u = (i / NU) * math.tau
        ring = []
        for j in range(NV):
            v = (j / NV) * math.tau
            r = major_r + minor_r * math.cos(v)
            x = x_pos + minor_r * math.sin(v)
            y = math.cos(u) * r
            z = math.sin(u) * r
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(NU):
        ni = (i + 1) % NU
        for j in range(NV):
            nj = (j + 1) % NV
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    obj.data.materials.append(mat)
    return obj


root = bpy.data.objects.new("RackRoot", None)
bpy.context.collection.objects.link(root)
root["rail_half_length"] = RAIL_HALF
root["rail_radius"] = RAIL_RADIUS

# Main horizontal hanging pole centered on Z = 0, Y = 0
pole = make_cylinder("RackPole", RAIL_RADIUS, RAIL_HALF * 2.0, "X", (0.0, 0.0, 0.0), steel_mat, segs=48)
pole.parent = root

# Machined chrome end caps + matte stop collars + ceiling suspension rods
for side, tag in ((-1.0, "L"), (1.0, "R")):
    cap = make_cylinder(f"EndCap_{tag}", RAIL_RADIUS * 1.24, 0.036, "X", (side * (RAIL_HALF + 0.012), 0.0, 0.0), chrome_mat, segs=32)
    cap.parent = root

    stop = make_torus_collar(f"StopCollar_{tag}", RAIL_RADIUS * 1.15, 0.008, side * (DROP_X - 0.14), dark_iron_mat)
    stop.parent = root

    clamp = make_cylinder(f"BracketClamp_{tag}", RAIL_RADIUS * 1.48, 0.065, "X", (side * DROP_X, 0.0, 0.0), dark_iron_mat, segs=32)
    clamp.parent = root

    rod = make_cylinder(f"SuspensionRod_{tag}", 0.0095, DROP_HEIGHT, "Z", (side * DROP_X, 0.0, DROP_HEIGHT * 0.5), dark_iron_mat, segs=24)
    rod.parent = root

    collar_top = make_cylinder(f"CeilingFlange_{tag}", 0.038, 0.022, "Z", (side * DROP_X, 0.0, DROP_HEIGHT), dark_iron_mat, segs=28)
    collar_top.parent = root

# Anchor marking rail center
anchor = bpy.data.objects.new("Anchor_RailCenter", None)
anchor.location = (0.0, 0.0, 0.0)
anchor.parent = root
bpy.context.collection.objects.link(anchor)

out_path = os.path.join(SCRIPT_DIR, "..", "public", "models", "rack.glb")
export_glb(os.path.abspath(out_path))