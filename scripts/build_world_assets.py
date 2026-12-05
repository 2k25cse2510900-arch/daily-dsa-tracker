import os
import math
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLEND_OUT = os.path.join(ROOT, "assets", "3d", "dsa-world-props.blend")
GLB_OUT = os.path.join(ROOT, "public", "assets", "3d", "dsa-world-props.glb")
os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_material(name, color, roughness=0.75, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


mat_bark = make_pbr_material("Mat_Bark", (0.24, 0.15, 0.09), roughness=0.92)
mat_pine = make_pbr_material("Mat_PineNeedles", (0.11, 0.28, 0.14), roughness=0.78)
mat_oak = make_pbr_material("Mat_OakCanopy", (0.18, 0.38, 0.16), roughness=0.74)
mat_rock = make_pbr_material("Mat_GraniteRock", (0.36, 0.35, 0.33), roughness=0.88)
mat_stone = make_pbr_material("Mat_StonePlinth", (0.48, 0.45, 0.40), roughness=0.72)
mat_gold_rim = make_pbr_material("Mat_GoldRim", (0.88, 0.64, 0.20), roughness=0.28, metallic=0.85)
mat_cactus = make_pbr_material("Mat_DesertCactus", (0.20, 0.42, 0.19), roughness=0.76)


def join_objects(objs, name, location=(0, 0, 0)):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name
    joined.location = location
    return joined


# 1. Realistic Pine Tree
pine_parts = []
bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.24, depth=2.4, location=(0, 0, 1.2))
trunk = bpy.context.active_object
trunk.data.materials.append(mat_bark)
pine_parts.append(trunk)

for idx, (z, r, h) in enumerate([(2.2, 1.35, 1.9), (3.3, 1.05, 1.7), (4.3, 0.78, 1.5), (5.1, 0.48, 1.2)]):
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=r, radius2=0.08, depth=h, location=(0, 0, z))
    tier = bpy.context.active_object
    tier.rotation_euler[2] = idx * 0.45
    tier.data.materials.append(mat_pine)
    pine_parts.append(tier)

join_objects(pine_parts, "Prop_PineTree", location=(0, 0, 0))


# 2. Broadleaf Oak Tree
oak_parts = []
bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.30, depth=2.6, location=(0, 0, 1.3))
o_trunk = bpy.context.active_object
o_trunk.data.materials.append(mat_bark)
oak_parts.append(o_trunk)

for cx, cy, cz, cr in [(0.0, 0.0, 3.4, 1.35), (0.8, 0.4, 3.0, 0.95), (-0.75, -0.35, 3.1, 0.92), (0.2, -0.7, 3.2, 0.85)]:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=cr, location=(cx, cy, cz))
    leaf = bpy.context.active_object
    leaf.scale = (1.05, 1.05, 0.82)
    leaf.data.materials.append(mat_oak)
    oak_parts.append(leaf)

join_objects(oak_parts, "Prop_OakTree", location=(6, 0, 0))


# 3. Natural Granite Rock Cluster
rock_parts = []
for rx, ry, rz, rad, sx, sy, sz in [
    (0.0, 0.0, 0.45, 0.85, 1.2, 0.9, 0.72),
    (0.75, 0.35, 0.30, 0.55, 1.0, 1.15, 0.65),
    (-0.65, -0.25, 0.25, 0.48, 1.1, 0.85, 0.60),
]:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rad, location=(rx, ry, rz))
    rk = bpy.context.active_object
    rk.scale = (sx, sy, sz)
    rk.rotation_euler = (rx * 0.4, ry * 0.5, rz * 0.8)
    rk.data.materials.append(mat_rock)
    rock_parts.append(rk)

join_objects(rock_parts, "Prop_RockCluster", location=(12, 0, 0))


# 4. Grounded Stone Checkpoint Pedestal
ped_parts = []
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=1.55, depth=0.45, location=(0, 0, 0.225))
base = bpy.context.active_object
base.data.materials.append(mat_stone)
ped_parts.append(base)

bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=1.25, depth=0.35, location=(0, 0, 0.625))
mid = bpy.context.active_object
mid.data.materials.append(mat_stone)
ped_parts.append(mid)

bpy.ops.mesh.primitive_torus_add(major_radius=1.22, minor_radius=0.07, major_segments=24, minor_segments=8, location=(0, 0, 0.80))
rim = bpy.context.active_object
rim.data.materials.append(mat_gold_rim)
ped_parts.append(rim)

join_objects(ped_parts, "Prop_StonePedestal", location=(18, 0, 0))


# 5. Desert Saguaro Cactus
cac_parts = []
bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.26, depth=2.8, location=(0, 0, 1.4))
c_main = bpy.context.active_object
c_main.data.materials.append(mat_cactus)
cac_parts.append(c_main)

for side, z0 in [(1, 1.55), (-1, 1.25)]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.16, depth=0.75, location=(side * 0.48, 0, z0))
    arm_h = bpy.context.active_object
    arm_h.rotation_euler[1] = math.radians(90)
    arm_h.data.materials.append(mat_cactus)
    cac_parts.append(arm_h)

    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.16, depth=0.95, location=(side * 0.78, 0, z0 + 0.42))
    arm_v = bpy.context.active_object
    arm_v.data.materials.append(mat_cactus)
    cac_parts.append(arm_v)

join_objects(cac_parts, "Prop_DesertCactus", location=(24, 0, 0))


# Save editable .blend source and export optimized .glb
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    export_format="GLB",
    use_selection=False,
    export_apply=True,
    export_materials="EXPORT",
)
print("Exported:", BLEND_OUT, "and", GLB_OUT)
