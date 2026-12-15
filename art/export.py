"""Run from the project root using blender -b art/Ranger.blend --python-exit-code 1 -P art/export.py."""
from math import cos, sin, sqrt
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

source = Path(bpy.data.filepath)
destination = source.parent.parent / "src/assets" / (source.stem.lower() + ".glb")
scene = bpy.context.scene
view = bpy.context.view_layer


def contact_shading(mesh):
    """Bake soft contact shadows in linear vertex colour, before glTF splits normals."""
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices],
                               [p.vertices[:] for p in mesh.polygons])
    rays = []
    for i in range(32):
        z = (i + .5) / 16 - 1
        radius = sqrt(1 - z * z)
        rays.append(Vector((radius * cos(2.4 * i), radius * sin(2.4 * i), z)))
    color = mesh.color_attributes.new(name="Contact", type="BYTE_COLOR", domain="POINT")
    for v in mesh.vertices:
        normal = v.normal
        start = v.co + normal * .001
        shadow = 0
        for direction in rays:
            weight = normal.dot(direction)
            if weight <= .1:
                continue
            distance = tree.ray_cast(start, direction, .14)[3]
            if distance is not None:
                shadow += weight * (1 - distance / .14)
        light = max(.27, 1 - .105 * shadow)
        color.data[v.index].color = (light, light, light, 1)


# Work only in this temporary Blender session. Keep the editable objects,
# live bevels and exploded layout in the saved .blend untouched.
bpy.ops.object.select_all(action="DESELECT")
for root in [obj for obj in scene.objects if obj.type == "EMPTY" and obj.parent is None]:
    name = root.name
    root.location.zero()
    parts = [obj for obj in root.children_recursive if obj.type == "MESH"]
    if not parts:
        raise ValueError(f"No meshes under {name}")
    for part in parts:
        part.select_set(True)
    view.objects.active = parts[0]
    bpy.ops.object.convert(target="MESH")
    if len(parts) > 1:
        bpy.ops.object.join()
    part = view.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    part.name = name + "Shell"
    contact_shading(part.data)
    part.select_set(False)
    # First-person gloves are always close. All other moving parts get a
    # reduced mesh in the same local coordinates, including baked colors.
    # Artists can supply a hand-built far root for important silhouettes.
    if name in ("Grip", "Support") or name.endswith("Far") or name + "Far" in scene.objects:
        continue
    distant = part.copy()
    distant.data = part.data.copy()
    distant.parent = None
    distant.name = name + "Far"
    scene.collection.objects.link(distant)
    reduction = distant.modifiers.new("Distance", "DECIMATE")
    reduction.ratio = .18
    reduction.use_collapse_triangulate = True
    distant.select_set(True)
    view.objects.active = distant
    bpy.ops.object.modifier_apply(modifier=reduction.name)
    # Edge collapse can leave duplicate faces on thin double-sided trim.
    distant.data.validate()
    distant.data.update()
    distant.select_set(False)

bpy.ops.export_scene.gltf(
    filepath=str(destination), export_format="GLB", export_yup=True,
    export_animations=False, export_vertex_color="ACTIVE",
    export_cameras=False, export_lights=False, export_texcoords=False,
)
