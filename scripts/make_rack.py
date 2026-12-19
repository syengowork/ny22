import math
import os
import sys
import bpy  # type: ignore
import bmesh  # type: ignore
from mathutils import Matrix  # type: ignore

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from lib.pbr_cloth import (
    clear_scene,
    build_brushed_metal_material,
    build_solid_pbr_material,
    export_glb,
)


def make_beveled_cylinder(name, radius, length, axis, loc, mat, segs=40, bevel_w=0.0022):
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
    if bevel_w > 0.0:
        cap_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        bmesh.ops.bevel(bm, geom=cap_edges, offset=bevel_w, segments=2, affect="EDGES")
    if axis == "X":
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi * 0.5, 3, "Y"))
    elif axis == "Y":
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi * 0.5, 3, "X"))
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
    NU, NV = 36, 16
    rings = []
    for i in range(NU):
        u = (i / NU) * math.tau
        ring = []
        for j in range(NV):
            v = (j / NV) * math.tau
            r = major_r + minor_r * math.cos(v)
            ring.append(bm.verts.new((x_pos + minor_r * math.sin(v), math.cos(u) * r, math.sin(u) * r)))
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


def build_rack():
    clear_scene()

    RAIL_HALF = 2.25
    RAIL_RADIUS = 0.019
    DROP_X = 1.92
    DROP_HEIGHT = 1.45

    steel_mat = build_brushed_metal_material("BrushedSteel", "#B4B7BC", roughness_base=0.25, metallic=0.94, seed=11)
    dark_iron_mat = build_brushed_metal_material("MatteIron", "#1B1C20", roughness_base=0.40, metallic=0.84, seed=29)
    chrome_mat = build_solid_pbr_material("PolishedChrome", (0.86, 0.87, 0.89, 1.0), roughness=0.10, metallic=0.98)
    bolt_mat = build_solid_pbr_material("DarkSteelBolt", (0.14, 0.14, 0.16, 1.0), roughness=0.28, metallic=0.92)

    root = bpy.data.objects.new("RackRoot", None)
    bpy.context.collection.objects.link(root)
    root["rail_half_length"] = RAIL_HALF
    root["rail_radius"] = RAIL_RADIUS

    pole = make_beveled_cylinder("RackPole", RAIL_RADIUS, RAIL_HALF * 2.0, "X", (0.0, 0.0, 0.0), steel_mat, segs=48, bevel_w=0.0015)
    pole.parent = root

    for side, tag in ((-1.0, "L"), (1.0, "R")):
        cap = make_beveled_cylinder(
            f"EndCap_{tag}", RAIL_RADIUS * 1.24, 0.036, "X", (side * (RAIL_HALF + 0.012), 0.0, 0.0), chrome_mat, segs=36, bevel_w=0.0035
        )
        cap.parent = root

        stop = make_torus_collar(f"StopCollar_{tag}", RAIL_RADIUS * 1.15, 0.0075, side * (DROP_X - 0.14), dark_iron_mat)
        stop.parent = root

        clamp = make_beveled_cylinder(
            f"BracketClamp_{tag}", RAIL_RADIUS * 1.48, 0.068, "X", (side * DROP_X, 0.0, 0.0), dark_iron_mat, segs=32, bevel_w=0.0025
        )
        clamp.parent = root

        # Hex fastener socket bolts on front & back of each rail clamp
        for y_dir, btag in ((-1.0, "F"), (1.0, "B")):
            bolt = make_beveled_cylinder(
                f"ClampBolt_{tag}_{btag}", 0.0048, 0.012, "Y", (side * DROP_X, y_dir * (RAIL_RADIUS * 1.48), 0.0), bolt_mat, segs=6, bevel_w=0.0008
            )
            bolt.parent = root

        # Machined coupler collar joining suspension rod into bracket clamp
        coupler = make_beveled_cylinder(
            f"RodCoupler_{tag}", 0.0145, 0.036, "Z", (side * DROP_X, 0.0, RAIL_RADIUS * 1.48 + 0.016), dark_iron_mat, segs=24, bevel_w=0.0015
        )
        coupler.parent = root

        rod = make_beveled_cylinder(
            f"SuspensionRod_{tag}", 0.0095, DROP_HEIGHT, "Z", (side * DROP_X, 0.0, DROP_HEIGHT * 0.5), dark_iron_mat, segs=24, bevel_w=0.0
        )
        rod.parent = root

        flange = make_beveled_cylinder(
            f"CeilingFlange_{tag}", 0.042, 0.018, "Z", (side * DROP_X, 0.0, DROP_HEIGHT), dark_iron_mat, segs=32, bevel_w=0.002
        )
        flange.parent = root

        # 3 mounting screws around ceiling flange
        for k in range(3):
            ang = (k / 3.0) * math.tau
            sx = side * DROP_X + math.cos(ang) * 0.028
            sy = math.sin(ang) * 0.028
            screw = make_beveled_cylinder(
                f"FlangeScrew_{tag}_{k}", 0.0036, 0.008, "Z", (sx, sy, DROP_HEIGHT - 0.010), bolt_mat, segs=6, bevel_w=0.0005
            )
            screw.parent = root

    anchor = bpy.data.objects.new("Anchor_RailCenter", None)
    anchor.location = (0.0, 0.0, 0.0)
    anchor.parent = root
    bpy.context.collection.objects.link(anchor)

    out_path = os.path.join(SCRIPT_DIR, "..", "public", "models", "rack.glb")
    export_glb(os.path.abspath(out_path))


if __name__ == "__main__":
    build_rack()