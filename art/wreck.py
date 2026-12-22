"""Builds the kit for crashed ships and volcanic shores (art/Wreck.blend) and its set pieces (art/Setpieces.blend).

blender -b --python-exit-code 1 -P art/wreck.py
blender -b art/Wreck.blend --python-exit-code 1 -P art/export.py
blender -b art/Setpieces.blend --python-exit-code 1 -P art/export.py

Wall parts stand on the floor with their back on the wall plane. Their front faces -Y, which is +Z in
the game. One tile is 2 m wide.
"""
from math import cos, sin, pi, radians
from pathlib import Path
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, color, metal, rough, glow=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    node = mat.node_tree.nodes["Principled BSDF"]
    rgb = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    linear = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb]
    node.inputs["Base Color"].default_value = (*linear, 1)
    node.inputs["Metallic"].default_value = metal
    node.inputs["Roughness"].default_value = rough
    if glow:
        node.inputs["Emission Color"].default_value = (*linear, 1)
        node.inputs["Emission Strength"].default_value = glow
    return mat


HULL = material("Hull", "#5b3478", .82, .3)
HULL_DARK = material("Hull dark", "#2a1b3d", .75, .38)
HULL_LIGHT = material("Hull edge", "#8f62ad", .9, .22)
STEEL = material("Steel", "#4b4a63", .85, .34)
RUBBER = material("Rubber", "#16131d", .1, .7)
BRASS = material("Brass", "#a67a3e", .9, .3)
ORANGE = material("Alarm paint", "#c25a26", .35, .42)
BURNT = material("Burnt", "#1d1820", .4, .75)
TEAL = material("Teal light", "#2fffd0", 0, .4, 2.2)
WHITE = material("Lamp", "#ffffff", 0, .4, 1)
ROCK = material("Rock", "#ffffff", 0, .92)
MOSS = material("Moss", "#8aa35a", 0, .95)
BARK = material("Bark", "#8a7059", 0, .9)
LEAF = material("Leaf", "#4d8a3c", 0, .7)
LEAF_LIGHT = material("Leaf tip", "#86b04a", 0, .7)

shelf = 0


def root(name):
    global shelf
    empty = bpy.data.objects.new(name, None)
    empty.location = (shelf, 0, 0)
    shelf += 6
    scene.collection.objects.link(empty)
    return empty


def solid(parent, mesh, mat, bevel=0, smooth=35, name="Part"):
    obj = bpy.data.objects.new(name, mesh)
    obj.parent = parent
    obj.data.materials.append(mat)
    scene.collection.objects.link(obj)
    if bevel:
        mod = obj.modifiers.new("Edge", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = "ANGLE"
        mod.angle_limit = radians(40)
        mod.harden_normals = True
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    if smooth:
        mesh.set_sharp_from_angle(angle=radians(smooth))
    return obj


def from_bm(bm, name="Mesh"):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    return mesh


def box(parent, at, size, mat, bevel=.02, turn=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    obj = solid(parent, from_bm(bm), mat, bevel)
    obj.location = at
    obj.rotation_euler = turn
    return obj


def tube(parent, a, b, radius, mat, sides=12, end=None):
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=radius,
                          radius2=radius if end is None else end, depth=(b - a).length)
    obj = solid(parent, from_bm(bm), mat)
    obj.location = (a + b) / 2
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (b - a).to_track_quat("Z", "Y")
    return obj


def extrude(parent, profile, width, mat, bevel=0, center=0):
    """Pulls a side view, given as (towards the room, up), along the wall."""
    bm = bmesh.new()
    ends = [[bm.verts.new((center + side * width / 2, -out, up)) for out, up in profile]
            for side in (-1, 1)]
    count = len(profile)
    for i in range(count):
        j = (i + 1) % count
        bm.faces.new((ends[0][i], ends[0][j], ends[1][j], ends[1][i]))
    bm.faces.new(ends[0])
    bm.faces.new(reversed(ends[1]))
    return solid(parent, from_bm(bm), mat, bevel, 28)


def curve(a, b, c, steps=8):
    """Points on a bend from a to c that leans towards b."""
    a, b, c = Vector(a), Vector(b), Vector(c)
    return [tuple(a * (1 - t) ** 2 + b * 2 * t * (1 - t) + c * t * t)
            for t in (i / steps for i in range(steps + 1))]


def rail(parent, points, width, depth, mat, bevel=.03):
    """A bar of the given width that follows (out, up) points, thick towards the room."""
    bm = bmesh.new()
    rings = []
    for i, (out, up) in enumerate(points):
        before, after = points[max(0, i - 1)], points[min(len(points) - 1, i + 1)]
        along = Vector((after[0] - before[0], after[1] - before[1])).normalized()
        side = Vector((along.y, -along.x))
        w = width(i / (len(points) - 1)) if callable(width) else width
        d = depth(i / (len(points) - 1)) if callable(depth) else depth
        front = Vector((out, up)) + side * d
        rings.append([bm.verts.new((sx * w / 2, -p[0], p[1]))
                      for sx, p in ((-1, (out, up)), (-.72, front), (.72, front), (1, (out, up)))])
    for a, b in zip(rings, rings[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rings[0])
    bm.faces.new(reversed(rings[-1]))
    return solid(parent, from_bm(bm), mat, bevel, 30)


# Walls. A heavy foot, a swollen panel and a lamp channel under a lip, 3.2 m tall.
wall = root("WreckWall")
foot = [(0, 0), (.44, 0), *curve((.5, .1), (.5, .42), (.2, .56), 6), (0, .6)]
extrude(wall, foot, 2, HULL_DARK)
belly = [(0, .56), (.12, .58), *curve((.14, .66), (.46, 1.5), (.2, 2.26), 10), (0, 2.3)]
extrude(wall, belly, 1.9, HULL)
extrude(wall, [(0, 2.24), (.07, 2.24), (.07, 2.62), (0, 2.62)], 2, RUBBER)
lip = [(0, 2.58), (.16, 2.58), *curve((.3, 2.62), (.4, 2.86), (.16, 3.12), 7), (0, 3.2)]
extrude(wall, lip, 2, HULL_LIGHT)
for x in (-.97, .97):
    extrude(wall, [(0, .5), (.16, .52), *curve((.18, .66), (.52, 1.5), (.24, 2.24), 8), (0, 2.3)],
            .07, HULL_DARK, center=x)
tube(wall, (-1, -.36, .68), (1, -.36, .68), .05, STEEL, 8)
tube(wall, (-1, -.29, .8), (1, -.29, .8), .03, BRASS, 6)
box(wall, (.42, -.345, 1.46), (.5, .06, .34), HULL_DARK, .02, (.02, 0, 0))
box(wall, (.42, -.38, 1.46), (.34, .03, .05), TEAL, 0, (.02, 0, 0))

# The strip sits in the channel. It is a part of its own, because every room dims its lamps.
lamp = root("WreckLamp")
box(lamp, (0, -.1, 2.44), (1.72, .05, .09), WHITE, 0)
box(lamp, (0, -.505, .3), (1.5, .02, .035), WHITE, 0)

# Stretches between the wall and the ceiling. One metre tall.
fill = root("WreckFill")
extrude(fill, [(0, 0), (.1, 0), (.1, 1), (0, 1)], 2, HULL_DARK)
extrude(fill, [(.08, .06), (.17, .1), (.17, .9), (.08, .94)], 1.7, HULL, .02)
for x in (-.55, .55):
    tube(fill, (x, -.2, 0), (x, -.2, 1), .035, STEEL, 8)

# Rolls the wall over into the ceiling. The origin is on the wall, at ceiling height.
cove = root("WreckCove")
inner = curve((.12, -1.35), (.16, -.12), (1.5, -.06), 10)
extrude(cove, [(0, -1.4), *inner, (1.5, 0), (0, 0)], 2, HULL)
rail(cove, curve((.2, -1.1), (.26, -.2), (1.36, -.14), 9), .5, .05, HULL_LIGHT, .02)
tube(cove, (-1, -.52, -.42), (1, -.52, -.42), .07, STEEL, 10)

# A buttress over every other seam, 4.2 m tall. It is stretched to the roof.
rib = root("WreckRib")
spine = [*curve((.42, 0), (.36, 1.2), (.24, 2), 6), *curve((.24, 2.2), (.2, 3.9), (1.7, 4.1), 10)[1:]]
rail(rib, spine, lambda t: .62 - .2 * t, lambda t: .38 - .18 * t, HULL_LIGHT, .04)
rail(rib, [(o + .3 - .13 * i / len(spine), u) for i, (o, u) in enumerate(spine[1:-1])], .16,
     .14, HULL_DARK, .02)
box(rib, (0, -.6, .26), (.78, .66, .52), HULL_DARK, .08)
box(rib, (0, -.95, .28), (.34, .03, .1), TEAL, 0)

# Ceilings. A ridge with a pipe on either side, 2 m long.
beam = root("WreckBeam")
extrude(beam, [(-.42, 0), *curve((-.36, -.1), (0, -.62), (.36, -.1), 8), (.42, 0)], 2, HULL_LIGHT)
for y in (-.62, .62):
    tube(beam, (-1, y, -.14), (1, y, -.14), .08, STEEL, 10)
    tube(beam, (-.06, y, -.14), (.06, y, -.14), .11, BRASS, 10)

# A free-standing column, 4.2 m tall.
pillar = root("WreckPillar")
bm = bmesh.new()
rings = []
for up, r in ((0, .98), (.3, .98), (.5, .72), (1.4, .56), (2.4, .56), (3.4, .7), (3.9, .96), (4.2, 1)):
    rings.append([bm.verts.new((cos(i / 24 * 2 * pi) * r, sin(i / 24 * 2 * pi) * r, up))
                  for i in range(24)])
for a, b in zip(rings, rings[1:]):
    for i in range(24):
        j = (i + 1) % 24
        bm.faces.new((a[i], a[j], b[j], b[i]))
bm.faces.new(reversed(rings[0]))
bm.faces.new(rings[-1])
solid(pillar, from_bm(bm), HULL, 0, 40)
for i in range(4):
    a = i / 4 * 2 * pi + pi / 4
    slat = box(pillar, (cos(a) * .6, sin(a) * .6, 1.9), (.13, .24, 2.5), HULL_DARK, .03, (0, 0, a))
    box(pillar, (cos(a) * .675, sin(a) * .675, 1.9), (.03, .06, 1.7), TEAL, 0, (0, 0, a))
for up in (.42, 3.55):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=.86, radius2=.86, depth=.12)
    solid(pillar, from_bm(bm), BRASS, .02).location = (0, 0, up)

# Cover. Crates are 1.4 m, pods 2.9 m and barriers 1 m, one tile each.
crate = root("WreckCrate")
box(crate, (0, 0, .7), (1.66, 1.66, 1.2), HULL, .16)
for z in (.12, 1.28):
    box(crate, (0, 0, z), (1.78, 1.78, .22), HULL_DARK, .06)
for i in range(4):
    a = i * pi / 2
    turn = Matrix.Rotation(a, 3, "Z")
    for x in (-.74, .74):
        box(crate, turn @ Vector((x, -.8, .7)), (.2, .14, 1.06), STEEL, .04, (0, 0, a))
    box(crate, turn @ Vector((0, -.84, .78)), (.86, .05, .46), HULL_DARK, .03, (0, 0, a))
    box(crate, turn @ Vector((0, -.87, .88)), (.66, .03, .05), TEAL, 0, (0, 0, a))
    box(crate, turn @ Vector((.22, -.87, .68)), (.2, .03, .1), BRASS, .01, (0, 0, a))
box(crate, (0, 0, 1.39), (1.2, 1.2, .05), HULL_LIGHT, .02)

pod = root("WreckPod")
shell = [(-.9, 0), (.9, 0), (.94, .3), *curve((.92, .5), (.98, 2.7), (.3, 2.86), 9),
         *reversed([(-o, u) for o, u in curve((.92, .5), (.98, 2.7), (.3, 2.86), 9)]), (-.94, .3)]
extrude(pod, shell, 1.8, HULL, .05)
for x in (-.82, .82):
    extrude(pod, [(o * 1.05, u * 1.012) for o, u in shell], .2, HULL_DARK, .03, x)
for y, a in ((-.95, 0), (.95, pi)):
    box(pod, (0, y, 1.25), (1.12, .1, 1.5), HULL_DARK, .05, (.03 if y < 0 else -.03, 0, a))
    box(pod, (0, y * 1.05, 1.25), (.5, .05, 1.1), STEEL, .04, (0, 0, a))
    for x in (-.4, .4):
        box(pod, (x, y * 1.05, 1.25), (.05, .04, 1.2), TEAL, 0, (0, 0, a))

for x, a in ((-.92, -pi / 2), (.92, pi / 2)):
    box(pod, (x, 0, 1.2), (1.1, .08, 1.7), HULL_LIGHT, .05, (0, 0, a))
    box(pod, (x * 1.05, 0, 1.2), (.82, .06, 1.42), HULL_DARK, .04, (0, 0, a))
    for z in (.72, 1.2, 1.68):
        box(pod, (x * 1.09, 0, z), (.6, .05, .12), STEEL, .03, (0, 0, a))
    box(pod, (x * 1.09, 0, 2.02), (.34, .04, .05), TEAL, 0, (0, 0, a))

barrier = root("WreckBarrier")
guard = [(-.62, 0), (.62, 0), *curve((.6, .14), (.2, .5), (.24, .92), 6), (.14, 1), (-.14, 1),
         *reversed([(-o, u) for o, u in curve((.6, .14), (.2, .5), (.24, .92), 6)])]
extrude(barrier, guard, 1.96, HULL)
extrude(barrier, [(-.2, .9), (.2, .9), (.16, 1.02), (-.16, 1.02)], 1.98, HULL_LIGHT, .02)
for y in (-.3, .3):
    box(barrier, (0, y, .62), (1.3, .04, .06), TEAL, 0, (-.55 if y < 0 else .55, 0, 0))
for x in (-.9, .9):
    extrude(barrier, [(o * 1.08, u * 1.01) for o, u in guard], .16, HULL_DARK, .02, x)

vent = root("WreckVent")
for i in range(4):
    a = i * pi / 2
    box(vent, Matrix.Rotation(a, 3, "Z") @ Vector((0, -.82, 0)), (1.84, .22, .16), STEEL, .04, (0, 0, a))
box(vent, (0, 0, .03), (1.5, 1.5, .02), RUBBER, 0)
for i in range(6):
    box(vent, (-.6 + i * .24, 0, -.02), (.05, 1.5, .12), HULL_LIGHT, .01, (0, .5, 0))

frame = root("WreckDoorway")
arch = [(-1, 0), (-1, 2.4), *curve((-1, 2.5), (-.9, 3.2), (0, 3.25), 7)]
for side in (1, -1):
    bm = bmesh.new()
    path = [(x * side, z) for x, z in arch]
    rings = []
    for x, z in path:
        inner_x = x * .8
        inner_z = z if z < 2.4 else z - .2
        rings.append([bm.verts.new(p) for p in
                      ((x * 1.12, 0, z * 1.03), (x * 1.12, -.4, z * 1.03), (inner_x, -.5, inner_z),
                       (inner_x, 0, inner_z))])
    for a, b in zip(rings, rings[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
    solid(frame, from_bm(bm), HULL_LIGHT, .03, 35)
    box(frame, (side * .93, -.49, 1.3), (.06, .04, 1.9), ORANGE, .01)
box(frame, (0, -.03, 1.6), (1.7, .06, 3.1), BURNT, 0)

leaf = root("WreckShutter")
for i in range(4):
    box(leaf, (0, -.12, .4 + i * .74), (1.56, .14, .7), ORANGE if i % 2 else HULL_DARK, .05)
    box(leaf, (0, -.2, .4 + i * .74), (1.2, .05, .08), STEEL, .02)

# Blast doors. One tile wide and one metre tall, stretched to the opening.
gate = root("WreckGate")
box(gate, (0, 0, .5), (1.98, .5, 1), HULL_DARK, 0)
for y in (-1, 1):
    box(gate, (0, y * .3, .5), (1.6, .16, .84), HULL, .06)
    for x in (-.88, .88):
        box(gate, (x, y * .3, .5), (.16, .26, 1), HULL_LIGHT, .03)

# The wreck from outside. A swollen back of overlapping plates, one unit in every direction.
hull = root("WreckHull")
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.02], context="VERTS")
for v in bm.verts:
    ridge = .05 * max(0, cos(v.co.x * 9)) * max(0, v.co.z)
    v.co.z += ridge
solid(hull, from_bm(bm), HULL, 0, 50)
random.seed(4)
for row in range(5):
    for i in range(14 - row * 2):
        a = (i + .5 * (row % 2)) / (14 - row * 2) * 2 * pi
        lift = row * .3 + .12
        n = Vector((cos(a) * cos(lift), sin(a) * cos(lift), sin(lift)))
        size = .27 - row * .025
        plate = box(hull, n * 1.012, (size * 1.5, size * 1.15, .045),
                    random.choice((HULL_DARK, HULL_DARK, HULL_LIGHT, HULL, BURNT)), .014)
        plate.rotation_mode = "QUATERNION"
        plate.rotation_quaternion = n.to_track_quat("Z", "Y") @ Matrix.Rotation(
            random.uniform(-.12, .12), 4, "Z").to_quaternion()
fin = root("WreckFin")
bm = bmesh.new()
shape = [(-2.6, 0), (2.4, 0), (1.5, 2.6), (.2, 5.6), (-1.5, 8.4), (-2.3, 8.8), (-2.2, 6), (-1.9, 3)]
sides = [[bm.verts.new((x, y * (.42 - z * .035), z)) for x, z in shape] for y in (-1, 1)]
for i in range(len(shape)):
    j = (i + 1) % len(shape)
    bm.faces.new((sides[0][i], sides[0][j], sides[1][j], sides[1][i]))
bm.faces.new(sides[0])
bm.faces.new(reversed(sides[1]))
solid(fin, from_bm(bm), HULL_DARK, .08, 30)
for y in (-1, 1):
    box(fin, (-.3, y * .36, 2.2), (2.2, .16, 2.6), HULL, .05, (y * .03, -.12, 0))
    box(fin, (-1.2, y * .24, 5.4), (.1, .1, 4.4), TEAL, 0, (y * .02, -.17, 0))


# Rock. Noise pushes a block apart in layers, then flat cuts give it broken faces.
def boulder(name, size, seed, layers, cuts, detail=5, moss=True):
    parent = root(name)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    shift = Vector((seed * 7.3, seed * 3.1, seed * 5.7))
    rng = random.Random(seed)
    ledges = [rng.uniform(-.13, .13) for _ in range(24)]
    for v in bm.verts:
        p = v.co.copy()
        cube = p / max(abs(p.x), abs(p.y), abs(p.z))
        p = p.lerp(cube, .7)
        p = Vector((p.x * size[0], p.y * size[1], p.z * size[2]))
        # Beds of harder and softer stone. The edges between them are what catches the light.
        tilt = p.z + p.x * .16 + noise.noise(p * .5 + shift) * .5
        bed = ledges[int((tilt + 12) * layers) % 24]
        crack = abs(noise.noise(Vector((p.x * 1.1, p.y * 1.1, p.z * .22)) + shift))
        split = -.2 * max(0, 1 - crack * 9)
        rough = noise.fractal(p * .6 + shift, 1, 2, 4)
        fine = noise.fractal(p * 2.6 + shift, .9, 2, 3)
        push = 1 + bed + split + rough * .22 + fine * .055
        v.co = Vector((p.x * push, p.y * push, p.z * (1 + rough * .1)))
    for _ in range(cuts):
        n = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-.25, .5))).normalized()
        reach = max(v.co.dot(n) for v in bm.verts) * rng.uniform(.74, .9)
        for v in bm.verts:
            over = v.co.dot(n) - reach
            if over > 0:
                v.co -= n * over * .75
    low = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= low + size[2] * .08
    mesh = from_bm(bm)
    obj = solid(parent, mesh, ROCK, 0, 26)
    if moss:
        mesh.materials.append(MOSS)
        for polygon in mesh.polygons:
            c = polygon.center
            soft = noise.noise(c * .8 + shift) * .35
            if polygon.normal.z > .62 + soft and c.z > size[2] * .9:
                polygon.material_index = 1
    mod = obj.modifiers.new("Reduce", "DECIMATE")
    mod.ratio = .13 if detail == 5 else .1
    return obj


boulder("CliffA", (1.9, 1.25, 4.3), 1, 1.5, 6)
boulder("CliffB", (2.3, 1.2, 4.7), 2, 1.9, 7)
boulder("CliffC", (1.5, 1.3, 3.8), 3, 1.3, 6)
boulder("BoulderA", (.62, .52, .42), 5, 2, 7, 4, False)
boulder("BoulderB", (.95, .7, .7), 6, 1.6, 8, 4, False)

palm = root("Palm")
bend = [Vector((.012 * i * i, .003 * i * i, i * .52)) for i in range(12)]
for i, (a, b) in enumerate(zip(bend, bend[1:])):
    tube(palm, a, b + (b - a) * .08, .2 - i * .009, BARK, 9, .165 - i * .009)
top = bend[-1]
for f in range(13):
    a = f * 2.4
    droop = .55 + (f % 4) * .28
    long = 2.7 + (f % 3) * .35
    out = Vector((cos(a), sin(a), 0))
    side = Vector((-sin(a), cos(a), 0))
    spine = [top + out * long * t + Vector((0, 0, .75 * sin(t * 1.9) - droop * 1.5 * t * t))
             for t in (i / 9 for i in range(10))]
    bm = bmesh.new()
    for i in range(1, 10):
        p = spine[i]
        along = (spine[i] - spine[i - 1]).normalized()
        reach = .78 * sin(pi * (.16 + .8 * i / 9)) + .1
        for s in (-1, 1):
            tip = p + side * s * reach + along * reach * .55 + Vector((0, 0, -.3 * reach))
            mid = p.lerp(tip, .5) + Vector((0, 0, .1 * reach))
            base = along * .11
            quad = [bm.verts.new(q) for q in (p - base, p + base, mid + base * .9, mid - base * .9)]
            bm.faces.new(quad)
            bm.faces.new((quad[3], quad[2], bm.verts.new(tip)))
    for i in range(9):
        w = .035
        bm.faces.new([bm.verts.new(q) for q in (spine[i] - side * w, spine[i] + side * w,
                                               spine[i + 1] + side * w, spine[i + 1] - side * w)])
    mesh = bpy.data.meshes.new("Frond")
    bm.to_mesh(mesh)
    bm.free()
    solid(palm, mesh, LEAF_LIGHT if f % 3 == 0 else LEAF, 0, 0)
for i in range(4):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.15)
    solid(palm, from_bm(bm), BARK).location = top + Vector((cos(i * 1.6) * .2, sin(i * 1.6) * .2, -.12))


def save(name):
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).resolve().parent / (name + ".blend")))


# Everything above is one download. The set pieces below are another, for the missions that place them.
save("Wreck")
for obj in list(scene.objects):
    bpy.data.objects.remove(obj)
for mesh in list(bpy.data.meshes):
    bpy.data.meshes.remove(mesh)
shelf = 0

PAINT = material("Boat paint", "#dbe4e6", .05, .34)
NAVY = material("Boat trim", "#1f3a50", .35, .4)
COLLAR = material("Boat collar", "#d8662a", 0, .58)
GLASS = material("Boat glass", "#0b1822", .5, .08)
CUSHION = material("Boat seat", "#2b3036", 0, .8)


def loft(parent, rings, mat, bevel=0, smooth=40):
    """Skins closed rings of equal length and caps both ends."""
    bm = bmesh.new()
    skin = [[bm.verts.new(p) for p in ring] for ring in rings]
    for a, b in zip(skin, skin[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(skin[0])
    bm.faces.new(reversed(skin[-1]))
    return solid(parent, from_bm(bm), mat, bevel, smooth)


def pipe(parent, points, radius, mat, sides=8):
    """A bent tube through the points."""
    points = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(points):
        along = (points[min(len(points) - 1, i + 1)] - points[max(0, i - 1)]).normalized()
        side = along.cross(Vector((0, 0, 1)) if abs(along.z) < .9 else Vector((0, 1, 0))).normalized()
        up = side.cross(along)
        r = radius(i / (len(points) - 1)) if callable(radius) else radius
        rings.append([p + side * cos(2 * pi * k / sides) * r + up * sin(2 * pi * k / sides) * r
                      for k in range(sides)])
    return loft(parent, rings, mat, 0, 50)


# The bow points to +Y, away from the player in the game. Zero is the waterline.
boat = root("Boat")


def beam(t):
    return 1.22 * (1 - max(0, (t - .5) / .5) ** 2.3 * .93)


def sheer(t):
    return .62 + .42 * max(0, t - .35) ** 1.6


hull = []
for i in range(17):
    t = i / 16
    y, b, top = -3.2 + 6.8 * t, beam(t), sheer(t)
    keel = -.42 + .95 * max(0, (t - .62) / .38) ** 2.2
    chine = keel + (top - keel) * .42
    hull.append([(0, y, keel), (b * .82, y, chine), (b, y, top), (b * .8, y, top + .02), (b * .74, y, .3 + top * .12),
                 (-b * .74, y, .3 + top * .12), (-b * .8, y, top + .02), (-b, y, top), (-b * .82, y, chine)])
loft(boat, hull, PAINT, 0, 30)
for s in (-1, 1):
    # A stripe under the collar, then the collar itself with its seams and rope.
    pipe(boat, [(s * (beam(t) * .96 + .012), -3.15 + 6.7 * t, sheer(t) - .2) for t in (i / 14 for i in range(15))],
         .045, NAVY, 6)
    line = [Vector((s * (beam(t) + .06), -3.45 + 7.2 * t, sheer(t) + .1)) for t in (i / 20 for i in range(21))]
    pipe(boat, line, lambda t: .27 * (1 - .2 * max(0, .08 - t) / .08), COLLAR, 14)
    for i in (2, 6, 10, 14, 17):
        a, b = line[i], line[i] + (line[i + 1] - line[i]) * .22
        pipe(boat, [a, b], .283, NAVY, 14)
    rope = [line[i] + Vector((s * .27, 0, .06 - (.1 if i % 2 else 0))) for i in range(2, 18)]
    pipe(boat, rope, .018, PAINT, 5)
    # Outboards.
    x = s * .52
    box(boat, (x, -3.42, .5), (.2, .3, .7), NAVY, .04)
    loft(boat, [[(x + cx * w, -3.62 + cy * d, z) for cx, cy in ((-1, -.7), (-.7, -1), (.7, -1), (1, -.7),
                (1, .7), (.7, 1), (-.7, 1), (-1, .7))]
                for z, w, d in ((.78, .17, .26), (.9, .23, .34), (1.25, .23, .36), (1.42, .19, .3), (1.47, .12, .2))],
         HULL_DARK, .015)
    box(boat, (x, -3.62, 1.02), (.475, .6, .05), COLLAR, .01)
    box(boat, (x, -3.62, .3), (.13, .3, 1.05), STEEL, .03)
    tube(boat, (x, -3.95, -.2), (x, -3.4, -.2), .1, STEEL, 10, .04)

box(boat, (0, -.3, .42), (1.7, 5.2, .06), NAVY, .01)
for y in (-2.4, -1.75, -1.1, 1.7, 2.2):
    box(boat, (0, y, .455), (1.5, .05, .03), STEEL, .008)

# Console: a side view pulled across, with a raked windscreen.
extrude(boat, [(-.35, .42), (-.62, .95), (-.42, 1.3), (.1, 1.42), (.2, 1.3), (.34, .42)], 1.15, PAINT, .04)
screen = [(-.4, 1.3), (-.02, 1.98), (.03, 1.96), (-.33, 1.29)]
extrude(boat, screen, 1.02, GLASS, .008)
for x in (-.53, .53):
    extrude(boat, [(-.44, 1.28), (-.03, 2.03), (.05, 2.0), (-.3, 1.27)], .05, NAVY, .012, x)
box(boat, (0, 0, 2.0), (1.1, .07, .06), NAVY, .015)
box(boat, (0, .0, 1.41), (.8, .16, .1), HULL_DARK, .02, (.5, 0, 0))
box(boat, (.2, -.03, 1.468), (.3, .1, .012), TEAL, 0, (.5, 0, 0))
box(boat, (-.22, -.03, 1.468), (.2, .1, .012), TEAL, 0, (.5, 0, 0))
wheel = [(cos(a) * .19, -.3 - sin(a) * .06, 1.2 + sin(a) * .18) for a in (2 * pi * i / 14 for i in range(15))]
pipe(boat, wheel, .02, RUBBER, 6)
tube(boat, (0, -.18, 1.2), (0, -.31, 1.2), .035, STEEL, 8)
for s in (-1, 1):
    box(boat, (s * .32, -.95, .68), (.46, .5, .46), NAVY, .04)
    box(boat, (s * .32, -.95, .95), (.5, .52, .13), CUSHION, .05)
    box(boat, (s * .32, -1.2, 1.25), (.48, .12, .55), CUSHION, .05, (.14, 0, 0))
    box(boat, (s * .42, 2.0, .62), (.42, 1.0, .34), NAVY, .04)
    box(boat, (s * .42, 2.0, .82), (.44, 1.02, .1), CUSHION, .04)

# Roll bar with the radar, the lamps and the mast.
arch = [(-1.02, -2.05, .7), (-.98, -2.15, 1.5), (-.86, -2.25, 2.12), (-.6, -2.3, 2.36), (0, -2.32, 2.42),
        (.6, -2.3, 2.36), (.86, -2.25, 2.12), (.98, -2.15, 1.5), (1.02, -2.05, .7)]
pipe(boat, arch, .06, STEEL, 10)
for s in (-1, 1):
    pipe(boat, [(s * .97, -2.16, 1.6), (s * .99, -1.6, 1.15), (s * 1.02, -1.25, .72)], .04, STEEL, 8)
    tube(boat, (s * .5, -2.2, 2.44), (s * .5, -2.02, 2.44), .1, NAVY, 12, .12)
    tube(boat, (s * .5, -2.02, 2.44), (s * .5, -2.0, 2.44), .1, TEAL, 12)
    pipe(boat, [(s * .82, 1.2, .82), (s * .82, 1.3, 1.12), (s * .72, 2.1, 1.18), (s * .5, 2.7, 1.2),
                (s * .46, 2.78, .95)], .025, STEEL, 7)
tube(boat, (0, -2.32, 2.4), (0, -2.32, 2.56), .09, STEEL, 10)
tube(boat, (0, -2.32, 2.56), (0, -2.32, 2.76), .3, PAINT, 20, .26)
pipe(boat, [(.72, -2.3, 2.3), (.74, -2.36, 3.1), (.78, -2.52, 3.9)], lambda t: .022 - .012 * t, RUBBER, 6)
tube(boat, (-.72, -2.3, 2.3), (-.72, -2.3, 2.85), .025, STEEL, 8)
tube(boat, (-.72, -2.3, 2.85), (-.72, -2.3, 3.0), .06, TEAL, 10)

# Supplies lashed down at the stern and a coil of rope.
box(boat, (0, -2.72, .68), (.9, .5, .46), ORANGE, .04)
for x in (-.25, .25):
    box(boat, (x, -2.72, .69), (.07, .53, .49), RUBBER, .01)
for i in range(3):
    ring = [(cos(a) * (.24 - i * .02), 1.05 + sin(a) * (.24 - i * .02), .49 + i * .045)
            for a in (2 * pi * k / 16 for k in range(17))]
    pipe(boat, ring, .026, BRASS, 5)

# Set pieces. Stories place these one by one, so each may be larger and richer than the kit above.
VIOLET = material("Violet light", "#a46bff", 0, .4, 1.9)
SCREEN = material("Screen", "#0c4a52", .2, .25, .55)
EMBER = material("Ember", "#ff7a2c", 0, .5, 2)
FLESH = material("Growth", "#7c2348", .05, .3)
FLESH_DARK = material("Growth root", "#3d1230", .05, .42)
SPORE = material("Spore light", "#ff5fa8", 0, .4, 1.3)
SKIN = material("Specimen", "#c06a8c", 0, .45)


def oval(y, w, h, z, x=0, sides=16, flat=.72):
    """A rounded box across the Y axis."""
    ring = []
    for i in range(sides):
        a = 2 * pi * i / sides
        c, s = cos(a), sin(a)
        ring.append((x + w * abs(c) ** flat * (1 if c > 0 else -1), y, z + h * abs(s) ** flat * (1 if s > 0 else -1)))
    return ring


def spin(parent, outline, mat, sides=24, at=(0, 0, 0), bevel=0, smooth=35, turn=None):
    """Turns (radius, height) points around the vertical axis."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * cos(2 * pi * i / sides), r * sin(2 * pi * i / sides), z)) for i in range(sides)]
             for r, z in outline]
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(reversed(rings[0]))
    bm.faces.new(rings[-1])
    obj = solid(parent, from_bm(bm), mat, bevel, smooth)
    obj.location = at
    if turn:
        obj.rotation_euler = turn
    return obj


def blade(parent, points, chord, thick, mat, up=(0, 0, 1)):
    """A wing or a claw: a flat, pointed section swept along a path."""
    points = [Vector(p) for p in points]
    up = Vector(up)
    rings = []
    for i, p in enumerate(points):
        t = i / (len(points) - 1)
        along = (points[min(len(points) - 1, i + 1)] - points[max(0, i - 1)]).normalized()
        side = along.cross(up).normalized()
        lift = side.cross(along)
        c, h = chord(t), thick(t)
        rings.append([p + side * u * c + lift * v * h for u, v in
                      ((-1, 0), (-.55, .75), (.1, 1), (.7, .6), (1, 0), (.7, -.6), (.1, -1), (-.55, -.75))])
    return loft(parent, rings, mat, 0, 38)


def blob(parent, at, size, mat, seed=0, rough=.25, detail=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
    for v in bm.verts:
        n = noise.noise(v.co * 1.7 + Vector((seed * 3.7, seed * 1.3, seed)))
        v.co *= 1 + n * rough
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    obj = solid(parent, from_bm(bm), mat, 0, 0)
    obj.location = at
    return obj


# A two-pronged fighter, 8 m across. The nose points to -Y and the belly rests at zero.
skiff = root("Skiff")
loft(skiff, [oval(y, w, h, z) for y, w, h, z in (
    (-3.7, .07, .05, .82), (-3.2, .32, .2, .84), (-2.4, .6, .38, .9), (-1.3, .9, .6, 1), (0, 1.1, .78, 1.06),
    (1.2, 1.05, .74, 1.08), (2.2, .78, .54, 1.1), (3, .5, .34, 1.12), (3.25, .4, .26, 1.12))], HULL, 0, 45)
loft(skiff, [oval(y, w, h, z, 0, 14, .85) for y, w, h, z in (
    (-2.5, .1, .06, 1.2), (-2, .36, .26, 1.3), (-1.2, .52, .42, 1.44), (-.3, .52, .42, 1.56), (.4, .34, .26, 1.66),
    (.8, .12, .1, 1.68))], GLASS, 0, 50)
for y, w in ((-1.55, .53), (-.65, .57)):
    pipe(skiff, [(cos(a) * w, y, 1.42 + (y + 1.55) * .12 + sin(a) * .45) for a in (pi * i / 10 for i in range(11))],
         .035, HULL_LIGHT, 6)
blade(skiff, [(0, .6, 1.7), (0, 1.5, 2.1), (0, 2.6, 2.75), (0, 3.5, 3.3)], lambda t: .75 - .55 * t,
      lambda t: .1 - .06 * t, HULL_DARK, (1, 0, 0))
for s in (-1, 1):
    # The wing sweeps out and then bends forward into a claw.
    path = [Vector((s * x, y, z)) for x, y, z in (
        (.7, .7, 1.1), (1.5, .95, 1.16), (2.4, .9, 1.14), (3.2, .45, 1.02), (3.75, -.45, .84), (3.95, -1.6, .66),
        (3.8, -2.8, .52), (3.45, -3.7, .46))]
    wide = lambda t: 1.3 * (1 - t) ** .7 * (1 - .12 * sin(t * 9)) + .06
    blade(skiff, path, wide, lambda t: .3 * (1 - t) + .035, HULL)
    blade(skiff, [p + Vector((0, .1, .13 * (1 - i / 8))) for i, p in enumerate(path[1:6])],
          lambda t: .72 * (1 - t) + .12, lambda t: .2 * (1 - t) + .04, HULL_DARK)
    front = [p + Vector((s * -.02, -wide(i / 7) * (.98 if i < 4 else .5), .01)) for i, p in enumerate(path)][1:4]
    pipe(skiff, front, .035, TEAL, 6)
    # Engines grow out of the wing roots.
    x = s * 1.28
    loft(skiff, [oval(y, r, r * .86, 1.14, x, 16, 1) for y, r in (
        (-.75, .24), (-.6, .36), (.1, .48), (1.3, .5), (2.2, .42), (2.5, .36))], HULL_DARK, 0, 45)
    for y in (.15, .75, 1.35):
        spin(skiff, [(.5, -.06), (.54, -.04), (.54, .04), (.5, .06)], HULL_LIGHT, 18, (x, y, 1.14), 0, 30, (pi / 2, 0, 0))
    tube(skiff, (x, 2.46, 1.14), (x, 2.62, 1.14), .4, HULL_LIGHT, 18, .36)
    tube(skiff, (x, 2.6, 1.14), (x, 2.63, 1.14), .3, BURNT, 18)
    tube(skiff, (x, 2.62, 1.14), (x, 2.82, 1.14), .13, STEEL, 12, .03)
    pipe(skiff, [(x + cos(2 * pi * i / 20) * .23, 2.64, 1.14 + sin(2 * pi * i / 20) * .23) for i in range(21)], .035, TEAL, 5)
    tube(skiff, (x, -.77, 1.14), (x, -.73, 1.14), .22, RUBBER, 14)
    # Guns below the claws, a landing strut and a hatch.
    tube(skiff, (s * 2.7, .4, .82), (s * 2.7, -1.5, .74), .1, STEEL, 10, .07)
    tube(skiff, (s * 2.7, -1.5, .74), (s * 2.7, -1.72, .73), .11, BRASS, 10)
    box(skiff, (s * 2.7, .3, .92), (.3, .8, .26), HULL_DARK, .06)
    tube(skiff, (s * .7, .9, .7), (s * .95, 1.05, .08), .07, STEEL, 8)
    box(skiff, (s * .97, 1.05, .05), (.34, .62, .1), STEEL, .03)
    box(skiff, (s * .62, -2.05, 1.05), (.04, .5, .1), TEAL, 0, (0, .1, s * -.32))
    for y in (1.75, 2.0, 2.25):
        box(skiff, (s * .42, y, 1.6 - (y - 1.7) * .22), (.42, .1, .05), RUBBER, .01, (.2, s * .4, 0))
tube(skiff, (0, -1.7, .5), (0, -1.75, .08), .07, STEEL, 8)
box(skiff, (0, -1.8, .05), (.3, .6, .1), STEEL, .03)

# Holds a fighter under the roof. The origin is on the ceiling and the claws end 1.7 m below it.
clamp = root("SkiffClamp")
box(clamp, (0, 0, -.12), (1.5, 3.4, .24), HULL_DARK, .05)
for y in (-1.2, 1.2):
    tube(clamp, (0, y, -.2), (0, y, -.86), .16, STEEL, 12)
    tube(clamp, (0, y, -.42), (0, y, -.6), .22, BRASS, 12)
    for s in (-1, 1):
        pipe(clamp, [(s * .1, y, -.7), (s * .75, y, -.74), (s * 1.12, y, -1.1), (s * 1.08, y, -1.62)],
             lambda t: .12 - .05 * t, HULL_LIGHT, 8)
for s in (-1, 1):
    pipe(clamp, [(s * .5, -1.5, -.2), (s * .62, -.4, -.62), (s * .6, .5, -.66), (s * .4, 1.5, -.2)], .045, RUBBER, 7)
    box(clamp, (s * .76, 0, -.14), (.04, 2.4, .07), VIOLET, 0)

# An engine as long as a bus, torn off with a piece of its pylon. It lies along the Y axis.
nacelle = root("Nacelle")
body = [(1.05, -3.3), (1.34, -3.25), (1.5, -2.9), (1.62, -1.6), (1.66, -.2), (1.52, 1.3), (1.26, 2.4), (1.1, 2.8)]
spin(nacelle, body, HULL, 32, (0, 0, 1.25), 0, 32, (-pi / 2, 0, 0))
spin(nacelle, [(1.02, -.12), (1.4, -.2), (1.5, 0), (1.38, .24), (1.02, .16)], HULL_LIGHT, 32, (0, -3.2, 1.25), 0, 40,
     (-pi / 2, 0, 0))
tube(nacelle, (0, -3.34, 1.25), (0, -3.3, 1.25), 1.04, RUBBER, 28)
spin(nacelle, [(.36, 0), (.3, .2), (.05, .5)], BRASS, 16, (0, -3.3, 1.25), 0, 40, (pi / 2, 0, 0))
for i in range(11):
    a = 2 * pi * i / 11
    box(nacelle, (cos(a) * .66, -3.4, 1.25 + sin(a) * .66), (.7, .05, .2), STEEL, .01, (.6, -a, 0))
for y, r in ((-2.3, 1.6), (-1, 1.68), (.3, 1.66), (1.4, 1.53)):
    spin(nacelle, [(r - .03, -.09), (r + .045, -.06), (r + .045, .06), (r - .03, .09)], HULL_DARK, 32, (0, y, 1.25), 0, 30,
         (-pi / 2, 0, 0))
for i in range(14):
    a = 2 * pi * i / 14
    d = Vector((cos(a), 0, sin(a)))
    if i % 7 != 2:
        box(nacelle, d * 1.7 + Vector((0, -.35, 1.25)), (.09, .9, .42), HULL_DARK if i % 3 else BURNT, .02, (0, -a, 0))
    petal = d * 1.05 + Vector((0, 3.05, 1.25))
    box(nacelle, petal, (.07, .8, .42), STEEL, .02, (0, -a, 0))
    if i % 2:
        box(nacelle, d * 1.69 + Vector((0, .85, 1.25)), (.05, .55, .06), TEAL, 0, (0, -a, 0))
tube(nacelle, (0, 2.72, 1.25), (0, 2.82, 1.25), .98, EMBER, 28)
tube(nacelle, (0, 2.8, 1.25), (0, 3.1, 1.25), .5, BURNT, 20, .2)
blade(nacelle, [(.7, -.4, 2.5), (1.1, -.2, 3.1), (1.7, .1, 3.7), (2.1, .3, 4.1)], lambda t: 1.4 - .5 * t,
      lambda t: .26 - .08 * t, HULL_DARK, (0, .2, 1))
for i, (y, bend) in enumerate(((-.9, .5), (-.4, .9), (.2, .3), (.7, .8))):
    pipe(nacelle, [(1.8, y, 3.6), (2.2, y + .1, 4 + bend * .3), (2.7, y + .2, 3.7 + bend * .2), (2.9, y + .15, 3.1 + bend * .3)],
         .05, BRASS if i % 2 else RUBBER, 6)


def shard(name, seed, arc, tall):
    """A torn piece of hull plating that still hangs on its ribs, stuck upright in the sand."""
    parent = root(name)
    rng = random.Random(seed)
    radius = 4.6
    cols, rows = 14, 12
    torn = [tall * (.62 + .38 * noise.noise(Vector((i * .45, seed, 0))) + rng.uniform(-.1, .1)) for i in range(cols + 1)]
    place = lambda u, v, out=0: Vector(((u - .5) * arc, -(radius + out) * cos(v / radius) + radius, (radius + out) * sin(v / radius) - .5))
    bm = bmesh.new()
    grid = [[bm.verts.new(place(i / cols, (torn[i] + .5) * j / rows)) for j in range(rows + 1)] for i in range(cols + 1)]
    for i in range(cols):
        for j in range(rows):
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
    skin = solid(parent, from_bm(bm), HULL, 0, 40)
    mod = skin.modifiers.new("Thick", "SOLIDIFY")
    mod.thickness = .16
    mod.offset = 0
    for i in range(1, cols, 3):
        high = max(torn[i], torn[i + 1]) + rng.uniform(.1, .8)
        for out, mat, size in ((-.24, STEEL, .11), (.1, HULL_LIGHT, .06)):
            pipe(parent, [place(i / cols, (high if out < 0 else torn[i] * .92) * k / 8, out) for k in range(9)], size, mat, 6)
    for v in (.9, 1.9, 2.9):
        if v < tall * .7:
            pipe(parent, [place(u / 6 * .9 + .05, v, -.2) for u in range(7)], .06, STEEL, 6)
    for k in range(9):
        u, v = rng.uniform(.1, .85), rng.uniform(.3, tall * .5)
        plate = box(parent, place(u, v, .1), (rng.uniform(.5, 1), .06, rng.uniform(.35, .7)),
                    rng.choice((HULL_DARK, HULL_DARK, BURNT, HULL_LIGHT)), .015, (-v / radius, 0, rng.uniform(-.05, .05)))
    for k in range(3):
        box(parent, place(.2 + k * .28, 1.25, .14), (.42, .05, .06), TEAL if k != 1 else BURNT, 0, (-1.25 / radius, 0, 0))
    for k in range(5):
        i = rng.randrange(1, cols)
        start = place(i / cols, torn[i] * .95, -.1)
        pipe(parent, [start, start + Vector((.1, .35, .25)), start + Vector((.2, .7, -.2)), start + Vector((.16, .8, -.9))],
             .03, RUBBER if k % 2 else BRASS, 5)
    return parent


shard("HullShardA", 3, 5.2, 4.6)
shard("HullShardB", 8, 3.4, 3.2)

# Small wreckage, half buried. Low enough to walk through.
scrap = root("Scrap")
rng = random.Random(12)
for i in range(13):
    a, r = rng.uniform(0, 6.28), rng.uniform(.2, 1.7)
    at = (cos(a) * r, sin(a) * r, rng.uniform(.0, .1))
    turn = (rng.uniform(-.5, .5), rng.uniform(-.5, .5), rng.uniform(0, 6))
    if i % 3 == 0:
        pipe(scrap, [Vector(at) + Vector((cos(turn[2]) * t, sin(turn[2]) * t, .12 * sin(t * 3))) for t in (-.6, -.2, .2, .6)],
             .045, STEEL if i % 2 else BRASS, 6)
    else:
        box(scrap, at, (rng.uniform(.3, .95), rng.uniform(.25, .6), .06), rng.choice((HULL, HULL_DARK, BURNT, HULL_LIGHT)),
            .015, turn)
box(scrap, (.5, -.3, .12), (.3, .05, .05), TEAL, 0, (.2, .3, .6))

# Shelter of an away team: ribs that fold up like a bud around a warm lamp. 3.4 m across.
shelter = root("Shelter")
spin(shelter, [(1.75, 0), (1.8, .1), (1.6, .26), (1.5, .28)], HULL_DARK, 28)
for i in range(7):
    a = 2 * pi * (i + .5) / 7 - pi / 2
    if i == 6:
        continue
    bm = bmesh.new()
    rings = []
    for k in range(10):
        t = k / 9
        r = 1.62 * cos(t * 1.36) ** .62
        z = .2 + 2.35 * sin(t * 1.42)
        half = .47 * (1 - t * .55)
        rings.append([bm.verts.new((r * cos(a + o * half) * (1 + b), r * sin(a + o * half) * (1 + b), z))
                      for o, b in ((-1, 0), (-.5, .05), (0, .07), (.5, .05), (1, 0), (0, -.05))])
    for p, q in zip(rings, rings[1:]):
        for n in range(6):
            m = (n + 1) % 6
            bm.faces.new((p[n], p[m], q[m], q[n]))
    bm.faces.new(rings[0])
    bm.faces.new(reversed(rings[-1]))
    solid(shelter, from_bm(bm), HULL if i % 2 else HULL_DARK, 0, 40)
for i in range(7):
    a = 2 * pi * i / 7 - pi / 2 + pi / 7 * (0 if i else 0)
    pipe(shelter, [(cos(a) * r, sin(a) * r, z) for r, z in ((1.78, .1), (1.74, .7), (1.52, 1.45), (1.05, 2.15), (.42, 2.66))],
         lambda t: .085 - .035 * t, HULL_LIGHT, 8)
spin(shelter, [(.46, 2.5), (.5, 2.62), (.3, 2.8), (.06, 3.2)], BRASS, 14)
spin(shelter, [(1.35, .27), (1.3, .33), (.2, .35)], VIOLET, 24)
spin(shelter, [(.3, .3), (.34, .8), (.22, 1), (.1, 1.05)], STEEL, 12)
spin(shelter, [(.2, 1), (.26, 1.2), (.16, 1.42), (.03, 1.5)], EMBER, 12)

# A transmitter that watches over a camp. 6.6 m tall on a foot of 1.2 m.
beacon = root("Beacon")
for i in range(3):
    a = 2 * pi * i / 3 + .5
    d = Vector((cos(a), sin(a), 0))
    pipe(beacon, [d * .72 + Vector((0, 0, .04)), d * .62 + Vector((0, 0, .7)), d * .22 + Vector((0, 0, 1.5)), Vector((0, 0, 2.1))],
         lambda t: .13 - .05 * t, HULL_LIGHT, 8)
    box(beacon, d * .72 + Vector((0, 0, .05)), (.4, .3, .1), HULL_DARK, .03, (0, 0, a))
    # Three sails that lean out from the mast.
    blade(beacon, [d * .16 + Vector((0, 0, 2.9)), d * .52 + Vector((0, 0, 3.7)), d * .66 + Vector((0, 0, 4.7)), d * .42 + Vector((0, 0, 5.9))],
          lambda t: .34 * sin(pi * (t * .85 + .1)) + .03, lambda t: .05, HULL, tuple(d))
spin(beacon, [(.3, .9), (.36, 1.1), (.24, 1.8), (.17, 2.6), (.24, 2.8), (.12, 3.1), (.07, 5.2), (.02, 6.6)], HULL_DARK, 16)
for z, r in ((1.2, .37), (2.72, .28)):
    spin(beacon, [(r, z - .05), (r + .03, z), (r, z + .05)], TEAL, 18)
for z, r in ((3.6, .42), (4.4, .52), (5.2, .4)):
    pipe(beacon, [(cos(2 * pi * i / 18) * r, sin(2 * pi * i / 18) * r, z) for i in range(19)], .028, BRASS, 5)
blob(beacon, (0, 0, 5.45), (.17, .17, .26), TEAL, 0, 0)

# The bridge. A table with room for a hologram, 3 m across and 1 m tall.
table = root("HoloTable")
spin(table, [(1.25, 0), (1.3, .1), (.9, .22), (.62, .45), (.7, .66), (1.36, .86), (1.5, .92), (1.5, 1), (1.36, 1.04), (1.3, 1)],
     HULL_DARK, 32)
spin(table, [(1.28, .985), (1.26, 1.01), (.1, 1.015)], GLASS, 32)
for r in (.42, .78, 1.14):
    pipe(table, [(cos(2 * pi * i / 32) * r, sin(2 * pi * i / 32) * r, 1.02) for i in range(33)], .014, TEAL, 4)
for i in range(8):
    a = 2 * pi * i / 8 + pi / 8
    d = Vector((cos(a), sin(a), 0))
    blade(table, [d * 1.3 + Vector((0, 0, .02)), d * .98 + Vector((0, 0, .3)), d * .98 + Vector((0, 0, .62)), d * 1.46 + Vector((0, 0, .94))],
          lambda t: .1, lambda t: .07, HULL_LIGHT, tuple(d))
    box(table, d * 1.43 + Vector((0, 0, 1.03)), (.09, .42, .025), TEAL if i % 2 else VIOLET, 0, (0, 0, a))

# Drawn with light only: a planet, two orbits and the ship that fell out of one.
holo = root("HoloMap")
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.52)
globe = solid(holo, from_bm(bm), WHITE, 0, 0)
globe.modifiers.new("Lines", "WIREFRAME").thickness = .014
blob(holo, (0, 0, 0), (.4, .4, .4), WHITE, 4, .3)
for r, lean in ((.86, .35), (1.12, -.22)):
    pipe(holo, [(cos(a) * r, sin(a) * r * cos(lean), sin(a) * r * sin(lean)) for a in (2 * pi * i / 40 for i in range(41))],
         .009, WHITE, 4)
blob(holo, (.86, 0, 0), (.06, .06, .06), WHITE)
blade(holo, [(-1.12, -.12, .02), (-1.12, 0, .03), (-1.12, .16, .02)], lambda t: .1 * t + .01, lambda t: .03, WHITE)

# Reducing a mesh of fine lines only tears it, so the distant hologram is built by hand.
far = root("HoloMapFar")
blob(far, (0, 0, 0), (.5, .5, .5), WHITE, 4, .1, 1)
for r, lean in ((.86, .35), (1.12, -.22)):
    pipe(far, [(cos(a) * r, sin(a) * r * cos(lean), sin(a) * r * sin(lean)) for a in (2 * pi * i / 16 for i in range(17))],
         .012, WHITE, 3)

# A bank of controls, 4 m wide. The operator stands on the +Y side.
console = root("Console")
extrude(console, [(-.62, 0), (.5, 0), *curve((.62, .1), (.28, .5), (.52, .96), 6), (.36, 1.06), (-.5, .82), (-.42, .5)], 3.8,
        HULL_DARK, .03)
for x in (-1.9, 1.9):
    extrude(console, [(-.7, 0), (.6, 0), *curve((.72, .1), (.36, .5), (.64, 1.02), 6), (.4, 1.16), (-.58, .92), (-.5, .5)], .16,
            HULL_LIGHT, .03, x)
extrude(console, [(.5, .3), (.42, .5), (.45, .52), (.53, .3)], 3.4, TEAL)
for i in range(5):
    x = -1.42 + i * .71
    box(console, (x, .08, .975), (.62, .66, .03), SCREEN if i % 2 == 0 else RUBBER, .01, (-.27, 0, 0))
    for k in range(4):
        w = .5 - (k * 7 + i * 5) % 4 * .1
        mat = TEAL if i % 2 == 0 else (VIOLET, ORANGE, BRASS, VIOLET)[k]
        box(console, (x - (.5 - w) / 2, -.12 + k * .14, 1.045 - k * .038), (w, .035 if i % 2 == 0 else .07, .02), mat, 0, (-.27, 0, 0))
for x in (-1.05, 1.05):
    blade(console, [(x, -.42, .98), (x, -.5, 1.24), (x, -.44, 1.5)], lambda t: .5 - .1 * t, lambda t: .02, GLASS, (0, 1, 0))

# The seat of an Alpha on a round dais. It looks towards -Y.
chair = root("CommandChair")
spin(chair, [(1.5, 0), (1.46, .12), (1.2, .16), (1.16, .26), (.4, .28)], HULL_DARK, 32)
pipe(chair, [(cos(2 * pi * i / 32) * 1.34, sin(2 * pi * i / 32) * 1.34, .15) for i in range(33)], .025, TEAL, 5)
spin(chair, [(.42, .26), (.3, .4), (.26, .62), (.5, .8)], STEEL, 16)
blob(chair, (0, -.05, .88), (.66, .66, .17), CUSHION, 0, .05)
for x, tall, lean in ((0, 2.95, 0), (-.42, 2.5, .3), (.42, 2.5, -.3), (-.74, 1.95, .62), (.74, 1.95, -.62)):
    blade(chair, [(x * .7, .5, .75), (x * .95, .66, 1.3), (x * 1.1, .72, 1.3 + (tall - 1.3) * .55), (x * 1.32, .56, tall)],
          lambda t: .27 * (1 - t ** 2.4) + .02, lambda t: .09 - .04 * t, HULL if x else HULL_LIGHT, (0, 1, 0))
blob(chair, (0, .56, 1.45), (.42, .13, .6), CUSHION, 2, .05)
for s in (-1, 1):
    blade(chair, [(s * .78, .5, .95), (s * .92, .1, 1.16), (s * .9, -.4, 1.2), (s * .78, -.8, 1.1)], lambda t: .16, lambda t: .07,
          HULL_LIGHT)
    box(chair, (s * .88, -.34, 1.285), (.2, .42, .03), TEAL if s < 0 else VIOLET, 0, (.05, 0, 0))

# The main screen, 9 m wide. It hangs on a wall like the panels around it.
screen = root("BridgeScreen")
for i in range(5):
    a = (i - 2) * .16
    x = (i - 2) * 1.74
    out = -.52 - .22 * (abs(i - 2) / 2) ** 2
    lean = lambda dx, dy, dz: Vector((x + dx * cos(a) - dy * sin(a), out + dx * sin(a) + dy * cos(a), 2.42 + dz))
    box(screen, lean(0, .06, 0), (1.76, .16, 2.36 - abs(i - 2) * .22), HULL_DARK, .06, (0, 0, a))
    box(screen, lean(0, -.035, 0), (1.56, .04, 2.06 - abs(i - 2) * .22), SCREEN, .01, (0, 0, a))
    rows = 9 - abs(i - 2)
    for k in range(rows):
        w = .3 + ((k * 13 + i * 7) % 9) / 9 * 1
        if i == 2:
            continue
        box(screen, lean((w - 1.3) / 2 * (1 if i < 2 else -1), -.065, -.8 + abs(i - 2) * .1 + k * .19), (w, .015, .05 if k % 3 else .1),
            VIOLET if (k + i) % 4 == 0 else TEAL, 0, (0, 0, a))
for r, mat in ((.86, TEAL), (.6, TEAL), (.3, VIOLET)):
    pipe(screen, [(cos(2 * pi * i / 32) * r * .84, -.6, 2.42 + sin(2 * pi * i / 32) * r) for i in range(33)], .018, mat, 5)
for i in range(6):
    a = 2 * pi * i / 6 + .3
    blob(screen, (cos(a) * .5, -.6, 2.42 + sin(a) * .6), (.05, .02, .05), EMBER if i == 2 else TEAL, 0, 0, 1)
for z, out in ((1.1, .34), (3.74, .36)):
    pipe(screen, [(x * 1.12, -out - .3 * (abs(x) / 4) ** 2, z) for x in (-4, -3, -2, -1, 0, 1, 2, 3, 4)], .11, HULL_LIGHT, 8)
for s in (-1, 1):
    blade(screen, [(s * 4.35, -.5, .7), (s * 4.6, -.62, 1.7), (s * 4.6, -.62, 3.1), (s * 4.3, -.5, 4.1)], lambda t: .26, lambda t: .14,
          HULL_LIGHT, (0, 1, 0))

# Four fingers that come down from the roof around the flight core. The origin is on the ceiling.
cradle = root("CoreCradle")
spin(cradle, [(.7, -.66), (1.1, -.5), (1.3, -.2), (1.36, 0)], HULL_DARK, 28)
spin(cradle, [(.05, -1.3), (.24, -1.12), (.4, -.8), (.52, -.6)], BRASS, 20)
spin(cradle, [(.74, -.67), (.8, -.7), (.86, -.62)], EMBER, 28)
for i in range(4):
    a = 2 * pi * i / 4 + pi / 4
    d = Vector((cos(a), sin(a), 0))
    blade(cradle, [d * r + Vector((0, 0, z)) for r, z in ((.95, -.3), (1.35, -.9), (1.42, -1.6), (1.16, -2.3), (.74, -2.75))],
          lambda t: .24 * (1 - t) + .03, lambda t: .11 * (1 - t) + .02, HULL_LIGHT, tuple(d))
    pipe(cradle, [d * r + Vector((0, 0, z)) for r, z in ((1.24, -.95), (1.3, -1.6), (1.06, -2.2))], .025, EMBER, 5)
    side = Vector((-d.y, d.x, 0))
    pipe(cradle, [side * .9 + Vector((0, 0, -.4)), side * 1.2 + Vector((0, 0, -1)), side * .7 + Vector((0, 0, -1.25)), side * .3 + Vector((0, 0, -1))],
         .04, RUBBER, 6)


def stasis(name, broken):
    """A tube for something that should have stayed asleep. 1.5 m wide and 3.3 m tall."""
    parent = root(name)
    spin(parent, [(.76, 0), (.8, .12), (.74, .4), (.62, .52), (.6, .6)], HULL_DARK, 24)
    spin(parent, [(.6, 2.62), (.64, 2.7), (.78, 2.86), (.74, 3.2), (.4, 3.34)], HULL_DARK, 24)
    for z in (.56, 2.66):
        pipe(parent, [(cos(2 * pi * i / 24) * .63, sin(2 * pi * i / 24) * .63, z) for i in range(25)], .03,
             BURNT if broken else TEAL, 5)
    for i in range(3):
        a = 2 * pi * i / 3 + pi / 2
        d = Vector((cos(a), sin(a), 0))
        blade(parent, [d * .74 + Vector((0, 0, .3)), d * .7 + Vector((0, 0, 1)), d * .7 + Vector((0, 0, 2.2)), d * .76 + Vector((0, 0, 3))],
              lambda t: .11, lambda t: .06, HULL_LIGHT, tuple(d))
    box(parent, (0, -.79, .28), (.5, .06, .2), SCREEN if not broken else BURNT, .02)
    box(parent, (0, -.825, .28), (.34, .02, .04), TEAL if not broken else ORANGE, 0)
    for s in (-1, 1):
        pipe(parent, [(s * .5, .5, 3.2), (s * .62, .66, 3.5), (s * .5, .8, 3.9)], .07, RUBBER, 7)
    if broken:
        for i in range(17):
            a = 2 * pi * i / 17
            if i in (12, 13, 14):
                continue
            high = .16 + .5 * abs(noise.noise(Vector((i * 1.7, 3, 0))))
            for z, way in ((.58, 1), (2.64, -1)):
                bm = bmesh.new()
                p = [Vector((cos(a + o) * .56, sin(a + o) * .56, z + way * h)) for o, h in ((-.18, 0), (.18, 0), (.05, high * (1 if way > 0 else .6)))]
                bm.faces.new([bm.verts.new(v) for v in p])
                bm.faces.new([bm.verts.new(v * 1 + Vector((cos(a), sin(a), 0)) * .02) for v in reversed(p)])
                mesh = bpy.data.meshes.new("Glass")
                bm.to_mesh(mesh)
                bm.free()
                solid(parent, mesh, GLASS, 0, 0)
        for i in range(6):
            a = -pi / 2 + (i - 2.5) * .3
            pipe(parent, [(cos(a) * .3, sin(a) * .3, .62), (cos(a) * .7, sin(a) * .74, .5), (cos(a) * .86, sin(a) * .92, .12), (cos(a) * 1.2, sin(a) * 1.25, .02)],
                 lambda t: .06 - .04 * t, FLESH, 6)
        return parent
    # A bell with too many eyes, and everything it holds on with trailing below.
    blob(parent, (0, 0, 2), (.36, .34, .27), SKIN, 1, .22, 3)
    blob(parent, (0, 0, 1.76), (.26, .25, .17), FLESH, 5, .3)
    for i in range(6):
        a = -pi / 2 + (i - 2.5) * .34
        blob(parent, (cos(a) * .33, sin(a) * .32, 1.93 + .07 * (i % 2)), (.05, .04, .05), SPORE, 0, 0, 1)
    for i in range(9):
        a = 2 * pi * i / 9
        low = .72 + .3 * ((i * 4) % 5) / 5
        pipe(parent, [(cos(a + .35 * sin(t * 6 + i)) * (.2 + .16 * sin(t * 3)), sin(a + .35 * sin(t * 6 + i)) * (.2 + .16 * sin(t * 3)),
                       1.72 + (low - 1.72) * t) for t in (k / 7 for k in range(8))],
             lambda t: .06 * (1 - t) + .008, SKIN if i % 2 else FLESH, 6)
    pipe(parent, [(0, .1, 2.6), (.05, .2, 2.4), (0, .2, 2.2)], .025, RUBBER, 6)
    return parent


stasis("StasisTube", False)
stasis("StasisBroken", True)
# The glow around the sleeper, drawn with light only.
fluid = root("StasisFluid")
spin(fluid, [(.56, .56), (.57, 1.6), (.56, 2.68)], WHITE, 20)
rng = random.Random(6)
for i in range(9):
    blob(fluid, (rng.uniform(-.38, .38), rng.uniform(-.38, .38), rng.uniform(.8, 2.5)), (.03, .03, .035), WHITE, 0, 0, 1)

# Cables that came loose, 4 m along the ceiling. The origin is on the ceiling.
cables = root("Cables")
for i, (y, sag, r) in enumerate(((-.3, .5, .06), (-.1, .9, .045), (.12, .35, .07), (.3, 1.15, .035))):
    pipe(cables, [(x, y + .1 * sin(x * 2 + i), -.12 - sag * (1 - (x / 2) ** 2)) for x in (-2, -1.6, -1.1, -.5, 0, .5, 1.1, 1.6, 2)],
         r, (RUBBER, BRASS, RUBBER, STEEL)[i], 7)
for x in (-2, 2):
    box(cables, (x, 0, -.09), (.26, 1, .18), HULL_DARK, .03)
pipe(cables, [(.6, .3, -.1), (.66, .34, -.7), (.78, .3, -1.25), (.7, .26, -1.6)], .035, RUBBER, 6)
blob(cables, (.7, .26, -1.64), (.045, .045, .06), EMBER, 0, 0, 1)


def vein(parent, points, thick, mat=FLESH_DARK):
    pipe(parent, points, lambda t: thick * (1 - t) ** .8 + .012, mat, 6)


# What spreads through the ship once the lights are out.
wallgrow = root("GrowthWall")
rng = random.Random(21)
for i in range(11):
    a = rng.uniform(0, 6.28)
    r = rng.uniform(0, .75)
    blob(wallgrow, (cos(a) * r, -.34, 1.5 + sin(a) * r * 1.2), (rng.uniform(.22, .46), rng.uniform(.14, .26), rng.uniform(.24, .5)),
         FLESH if i % 3 else FLESH_DARK, i, .5)
for i in range(13):
    a = 2 * pi * i / 13 + rng.uniform(-.2, .2)
    long = rng.uniform(1.1, 1.9)
    vein(wallgrow, [(cos(a + .22 * sin(t * 5 + i)) * long * t * .95, -.42 + .1 * t + .05 * sin(t * 9 + i), max(.05, 1.5 + sin(a + .22 * sin(t * 5 + i)) * long * t * 1.1))
                    for t in (k / 7 for k in range(8))], .1)
for i in range(8):
    a, r = rng.uniform(0, 6.28), rng.uniform(.15, .85)
    blob(wallgrow, (cos(a) * r, -.56, 1.5 + sin(a) * r), (.09, .07, .09), SPORE, i, .1, 1)

nest = root("GrowthNest")
for i in range(7):
    a = 2 * pi * i / 7
    r = 0 if i == 6 else .56 + .12 * (i % 2)
    tall = .62 if i == 6 else .34 + .1 * (i % 3)
    blob(nest, (cos(a) * r, sin(a) * r, tall * .8), (.27, .27, tall), FLESH, i, .18, 3)
    blob(nest, (cos(a) * r, sin(a) * r, tall * 1.68), (.13, .13, .09), SPORE, i, .1, 1)
    for k in range(4):
        b = a + pi / 2 * k
        vein(nest, [(cos(a) * r + cos(b) * .24 * (1 - t * .7), sin(a) * r + sin(b) * .24 * (1 - t * .7), .05 + tall * 1.6 * t) for t in (0, .3, .6, .9)], .05)
for i in range(11):
    a = 2 * pi * i / 11
    vein(nest, [(cos(a + .3 * sin(t * 4 + i)) * (.5 + 1.1 * t), sin(a + .3 * sin(t * 4 + i)) * (.5 + 1.1 * t), .07 * (1 - t) + .01) for t in (k / 6 for k in range(7))], .12)

hanging = root("GrowthHang")
for i in range(9):
    a, r = rng.uniform(0, 6.28), rng.uniform(.1, .9)
    x, y, long = cos(a) * r, sin(a) * r, rng.uniform(.5, 1.7)
    blob(hanging, (x, y, -.08), (.4, .4, .2), FLESH if i % 2 else FLESH_DARK, i, .4)
    vein(hanging, [(x + .05 * sin(t * 6 + i), y + .05 * cos(t * 5 + i), -.1 - long * t) for t in (k / 5 for k in range(6))], .085, FLESH)
    if i % 2:
        blob(hanging, (x + .05 * sin(6 + i), y + .05 * cos(5 + i), -.12 - long), (.045, .045, .1), SPORE, i, .05, 2)

# Things to carry away. Both turn around their middle.
cell = root("Cell")
for s in (-1, 1):
    spin(cell, [(.2, s * .3), (.32, s * .36), (.34, s * .46), (.26, s * .56), (.1, s * .6)] [::s], HULL_LIGHT, 16)
    spin(cell, [(.335, s * .4 - .02), (.35, s * .4), (.335, s * .4 + .02)], BRASS, 16)
spin(cell, [(.17, -.34), (.22, -.15), (.22, .15), (.17, .34)], TEAL, 14)
for i in range(3):
    a = 2 * pi * i / 3
    d = Vector((cos(a), sin(a), 0))
    blade(cell, [d * .28 + Vector((0, 0, -.42)), d * .36 + Vector((0, 0, 0)), d * .28 + Vector((0, 0, .42))], lambda t: .06, lambda t: .035,
          HULL_DARK, tuple(d))
core = root("Core")
blob(core, (0, 0, 0), (.32, .32, .32), EMBER, 2, .12, 2)
for lean in (0, pi / 3, 2 * pi / 3):
    ring = [Vector((cos(a) * .56, sin(a) * .56, 0)) for a in (2 * pi * i / 28 for i in range(29))]
    turn = Matrix.Rotation(lean, 3, "Z") @ Matrix.Rotation(pi / 2 - .3, 3, "X")
    pipe(core, [turn @ p for p in ring], .05, HULL_LIGHT, 7)
    for i in (0, 14):
        blob(core, turn @ ring[i], (.1, .1, .1), BRASS, 0, 0)
dock = root("CellDock")
spin(dock, [(.85, 0), (.82, .1), (.5, .2), (.36, .34), (.42, .5), (.3, .54)], HULL_DARK, 20)
pipe(dock, [(cos(2 * pi * i / 20) * .66, sin(2 * pi * i / 20) * .66, .16) for i in range(21)], .025, TEAL, 5)
for i in range(3):
    a = 2 * pi * i / 3 + pi / 6
    d = Vector((cos(a), sin(a), 0))
    blade(dock, [d * .5 + Vector((0, 0, .15)), d * .78 + Vector((0, 0, .5)), d * .72 + Vector((0, 0, .95)), d * .5 + Vector((0, 0, 1.25))],
          lambda t: .11 * (1 - t) + .02, lambda t: .05, HULL_LIGHT, tuple(d))

# A gate the sea has cut through a headland, 20 m wide.
arch = root("SeaArch")
bm = bmesh.new()
path = [Vector((x, 0, z)) for x, z in ((-7.4, -2), (-7.1, 2), (-6.3, 6), (-4.4, 9.2), (-1.2, 10.9), (2.2, 10.7), (5, 9), (6.7, 6.2), (7.5, 2.4), (8, -2))]
fine = []
for a, b in zip(path, path[1:]):
    fine += [a.lerp(b, t / 5) for t in range(5)]
fine.append(path[-1])
rings = []
for i, p in enumerate(fine):
    along = (fine[min(len(fine) - 1, i + 1)] - fine[max(0, i - 1)]).normalized()
    out = Vector((-along.z, 0, along.x))
    t = i / (len(fine) - 1)
    r = 2 + 1.5 * abs(t * 2 - 1) ** 2
    ring = []
    for k in range(26):
        a = 2 * pi * k / 26
        v = p + out * cos(a) * r * (1.15 if cos(a) > 0 else .8) + Vector((0, 1, 0)) * sin(a) * r * 1.1
        bed = .24 * sin(v.z * 2.1 + noise.noise(v * .3) * 4)
        push = noise.fractal(v * .32 + Vector((9, 2, 5)), 1, 2, 4) * 1.5 + bed
        ring.append(bm.verts.new(v + (v - p).normalized() * push))
    rings.append(ring)
for a, b in zip(rings, rings[1:]):
    for k in range(26):
        m = (k + 1) % 26
        bm.faces.new((a[k], a[m], b[m], b[k]))
mesh = from_bm(bm)
stone = solid(arch, mesh, ROCK, 0, 30)
mesh.materials.append(MOSS)
for polygon in mesh.polygons:
    if polygon.normal.z > .66 and polygon.center.z > 9:
        polygon.material_index = 1

# The island before the ship came down, and what its crew brought ashore.
WOOD = material("Old wood", "#6b5038", 0, .85)
WOOD_DARK = material("Wet wood", "#3a2b21", 0, .7)
BONE = material("Bone", "#d9cdb2", 0, .7)
PLASTER = material("Plaster", "#e6e0d2", 0, .8)
BRICK = material("Red paint", "#a83a2c", 0, .7)
SLATE = material("Slate", "#6f6a66", 0, .9)
CLOTH = material("War cloth", "#5a1f63", 0, .85)
CLOTH_LIGHT = material("War cloth trim", "#d49a3a", .3, .5)
CORAL = material("Starfish", "#e0683c", 0, .7)
POOL = material("Pool", "#1d6f78", .1, .06)
CRYSTAL = material("Crystal", "#6fe8ff", .1, .12, .75)
CRYSTAL_DEEP = material("Crystal root", "#7a55e0", .1, .15, .5)

# A trading ship that was here a century earlier. 15 m long, broken behind the mast, bow to -Y.
old = root("OldShip")
rng = random.Random(31)


def frame_at(t):
    """Half width, keel and rail height of the hull, from bow to break."""
    return 2.5 * sin(min(1, t * 1.7 + .06) * pi / 2) ** .8, .1 + 1.5 * (1 - t) ** 5, 3.5 + 1.5 * (1 - t) ** 3


def rib_point(t, a):
    w, keel, rail = frame_at(t)
    return Vector((w * sin(a * pi / 2) ** .6 if a else 0, -7.5 + 12 * t, keel + (rail - keel) * (1 - cos(a * pi / 2)) ** .85))


pipe(old, [rib_point(t, 0) + Vector((0, 0, -.1)) for t in (i / 12 for i in range(13))], .2, WOOD_DARK, 7)
pipe(old, [rib_point(0, 0), Vector((0, -8.2, 2.8)), Vector((0, -8.7, 4.6)), Vector((0, -9.1, 5.6))], .2, WOOD_DARK, 7)
pipe(old, [Vector((0, -8.4, 4.9)), Vector((0, -11.6, 6.3))], lambda t: .16 - .08 * t, WOOD, 7)
for s in (-1, 1):
    flip = lambda p: Vector((p.x * s, p.y, p.z))
    for i in range(13):
        t = i / 12
        high = 1 if i < 7 else rng.uniform(.6, 1.05)
        pipe(old, [flip(rib_point(t, a * high)) for a in (k / 6 for k in range(7))], .1, WOOD_DARK, 5)
    for row in range(10):
        a = .12 + row * .092
        start, stop = 0, (1 if row < 3 else rng.uniform(.5, .95))
        if row in (5, 6) and s > 0:
            start = .42
        steps = max(3, int((stop - start) * 11))
        for k in range(steps):
            if rng.random() < .1 + row * .015:
                continue
            t0, t1 = start + (stop - start) * k / steps, start + (stop - start) * (k + .97) / steps
            p = [flip(rib_point(t0, a - .04)), flip(rib_point(t1, a - .04)), flip(rib_point(t1, a + .043)), flip(rib_point(t0, a + .043))]
            n = (p[1] - p[0]).cross(p[3] - p[0]).normalized() * .05
            bm = bmesh.new()
            v = [bm.verts.new(q + n) for q in p] + [bm.verts.new(q - n) for q in p]
            for f in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
                bm.faces.new([v[j] for j in f])
            solid(old, from_bm(bm), WOOD if (row + k) % 3 else WOOD_DARK, 0, 20)
    pipe(old, [flip(rib_point(t, 1)) + Vector((0, 0, .1)) for t in (i / 9 * .6 for i in range(10))], .1, WOOD, 6)
for i in range(9):
    y = -5.6 + i * .62
    w = frame_at((y + 7.5) / 12)[0]
    if i not in (4, 7):
        box(old, (0, y, 2.9 - .02 * i), (w * 1.9, .56, .09), WOOD, 0, (0, rng.uniform(-.03, .03), rng.uniform(-.02, .02)))
pipe(old, [(0, -2.4, .4), (.12, -2.3, 4), (.4, -2.1, 8.4)], lambda t: .24 - .08 * t, WOOD, 9)
pipe(old, [(-3, -2.5, 6.1), (.3, -2.25, 6.7), (3.1, -2.3, 7.5)], .1, WOOD_DARK, 7)
for x in (-2.6, -1.5, 1.3, 2.7):
    pipe(old, [(x, -2.4, 6.7 + x * .2), (x + .1, -2.2, 5.6 + x * .1), (x * .9, -2.5, 4.9)], .02, BONE, 4)
bm = bmesh.new()
sail = [[bm.verts.new((-2.7 + 4.6 * u, -2.5 + .5 * sin(v * 3) * (1 - v * .3) + .1 * sin(u * 9), 6.15 + 1.1 * u - v * (2.2 + 1.1 * sin(u * 7) ** 2)))
         for v in (0, .33, .66, 1)] for u in (i / 9 for i in range(10))]
for a, b in zip(sail, sail[1:]):
    for k in range(3):
        bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
cloth = solid(old, from_bm(bm), BONE, 0, 0)
cloth.modifiers.new("Thick", "SOLIDIFY").thickness = .03

# Ribs of something that was too big for this bay. Wide enough to drive through, 9 m along Y.
ribs = root("LeviathanRibs")
spine = [Vector((.25 * sin(i * .7), -4.5 + i * .75, 5 + .5 * sin(i / 12 * pi))) for i in range(13)]
for i, p in enumerate(spine):
    blob(ribs, p, (.36, .33, .3), BONE, i, .2, 2)
    blade(ribs, [p + Vector((0, 0, .1)), p + Vector((0, .12, .55)), p + Vector((0, .3, .95))], lambda t: .2 * (1 - t) + .04, lambda t: .07, BONE, (1, 0, 0))
    if i % 2 == 0:
        wide = 3.3 + .3 * sin(i / 12 * pi)
        for s in (-1, 1):
            if (i, s) == (8, 1):
                pipe(ribs, [p, p + Vector((s * 1.4, .1, .1)), p + Vector((s * 2.3, .15, -.5))], lambda t: .2 - .05 * t, BONE, 8)
                continue
            pipe(ribs, [p + Vector((s * x * wide, .3 * x, z)) for x, z in ((.05, 0), (.4, .16), (.75, -.5), (.97, -1.8), (1.05, -3.4), (1, -5.6))],
                 lambda t: .21 - .09 * t, BONE, 8)

skull = root("LeviathanSkull")
loft(skull, [oval(y, w, h, z, 0, 18, .8) for y, w, h, z in (
    (-3.4, .3, .16, .62), (-2.9, .52, .26, .7), (-1.9, .7, .36, .86), (-.8, .98, .56, 1.08), (.2, 1.3, .8, 1.26), (1, 1.28, .84, 1.3), (1.6, .8, .56, 1.24), (1.8, .4, .3, 1.2))],
     BONE, 0, 50)
for s in (-1, 1):
    blob(skull, (s * 1.05, -.1, 1.42), (.34, .44, .34), BURNT, 1, .1)
    pipe(skull, [(s * (1.12 + .1 * cos(a)), -.1 + .52 * sin(a), 1.44 + .44 * cos(a)) for a in (2 * pi * i / 14 for i in range(15))], .1, BONE, 6)
    blob(skull, (s * .24, -2.5, .98), (.1, .22, .08), BURNT, 0, 0, 1)
    pipe(skull, [(s * 1.25, 1, .7), (s * 1.12, -.4, .22), (s * .75, -2, .14), (s * .28, -3.2, .2)], lambda t: .2 - .08 * t, BONE, 8)
    for i in range(8):
        y = -3.1 + i * .36
        x = .3 + .085 * i
        tube(skull, (s * x, y, .66 + i * .03), (s * (x + .05), y - .05, .2), .075, PLASTER, 6, .012)
    pipe(skull, [(s * .7, 1.2, 1.9), (s * 1.2, 1.8, 2.4), (s * 1.3, 2.6, 2.5)], lambda t: .2 * (1 - t) + .03, BONE, 7)

# 17 m on a rock of its own. Meant for the horizon.
light = root("Lighthouse")
for i in range(7):
    a = 2 * pi * i / 7
    blob(light, (cos(a) * 2.6, sin(a) * 2.6, .4), (2.2, 2, 2 + .6 * (i % 3)), SLATE, i, .5)
blob(light, (0, 0, 1), (3, 3, 1.9), SLATE, 9, .3)
levels = [(1.9 - .085 * z, 2.4 + z) for z in range(12)]
for i, (a, b) in enumerate(zip(levels, levels[1:])):
    spin(light, [a, b], BRICK if (i // 2) % 2 else PLASTER, 20)
spin(light, [(1.02, 13.3), (1.5, 13.6), (1.5, 13.75), (.9, 13.8)], SLATE, 20)
pipe(light, [(cos(2 * pi * i / 20) * 1.42, sin(2 * pi * i / 20) * 1.42, 14.5) for i in range(21)], .035, RUBBER, 5)
for i in range(10):
    a = 2 * pi * i / 10
    tube(light, (cos(a) * 1.42, sin(a) * 1.42, 13.7), (cos(a) * 1.42, sin(a) * 1.42, 14.5), .03, RUBBER, 5)
    if i % 2:
        tube(light, (cos(a) * .8, sin(a) * .8, 13.75), (cos(a) * .8, sin(a) * .8, 15.3), .05, RUBBER, 5)
spin(light, [(.4, 13.8), (.46, 14.5), (.4, 15.2)], EMBER, 14)
spin(light, [(1.02, 15.3), (.9, 15.5), (.5, 16.1), (.1, 16.5), (.03, 17.2)], BRICK, 20)
for z, a in ((5.5, -1.2), (8.5, -.4), (11, -1.8)):
    r = 1.9 - .085 * (z - 2.4)
    box(light, (cos(a) * r, sin(a) * r, z), (.12, .5, .8), RUBBER, .03, (0, 0, a))

# A landing stage. It starts on the beach at +Y zero and runs 8 m out along -Y.
jetty = root("Jetty")
rng = random.Random(5)
for i in range(20):
    if i in (13, 17):
        continue
    box(jetty, (rng.uniform(-.05, .05), -.2 - i * .4, .52 + rng.uniform(-.015, .015)), (1.9, .34, .07), WOOD if i % 4 else WOOD_DARK, .012,
        (rng.uniform(-.02, .02), rng.uniform(-.02, .02), rng.uniform(-.03, .03)))
for x in (-.75, .75):
    box(jetty, (x, -4, .41), (.14, 8, .15), WOOD_DARK, .02)
    for i in range(4):
        y = -.6 - i * 2.4
        high = 1.15 if i % 2 else .8
        tube(jetty, (x * 1.36, y, -1.4), (x * 1.33 + rng.uniform(-.05, .05), y, high), .11, WOOD, 8, .095)
        pipe(jetty, [(x * 1.36 + cos(a) * .125, y + sin(a) * .125, .62 + .025 * a / 6) for a in (2 * pi * k / 10 for k in range(21))], .02, BONE, 4)
pipe(jetty, [(1, -3, 1.05), (1.03, -4.2, .72), (1.03, -5.4, 1.05)] , .025, BONE, 5)
tube(jetty, (-.55, -1.3, .56), (-.55, -1.3, 1.25), .28, WOOD, 14)
for z in (.68, .9, 1.12):
    tube(jetty, (-.55, -1.3, z - .03), (-.55, -1.3, z + .03), .292, STEEL, 14)

buoy = root("Buoy")
spin(buoy, [(.2, -.7), (.75, -.35), (.85, 0), (.75, .26), (.4, .34)], BRICK, 18)
spin(buoy, [(.86, -.06), (.88, 0), (.86, .06)], PLASTER, 18)
for i in range(4):
    a = 2 * pi * i / 4
    pipe(buoy, [(cos(a) * .5, sin(a) * .5, .3), (cos(a) * .2, sin(a) * .2, 1.7)], .04, STEEL, 6)
spin(buoy, [(.27, 1.65), (.3, 1.75), (.12, 1.8)], STEEL, 12)
spin(buoy, [(.1, 1.78), (.13, 1.92), (.05, 2.05)], EMBER, 10)

drift = root("Driftwood")
for i, (a, long, r) in enumerate(((.2, 3.4, .19), (1.3, 2.2, .12), (-.5, 1.7, .1))):
    d, n = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
    at = Vector((.2 * i, .5 * i - .3, r * .7))
    line = [at + d * (t - .5) * long + n * .16 * sin(t * 5 + i) + Vector((0, 0, .2 * t * (i % 2) + .05 * sin(t * 8))) for t in (k / 8 for k in range(9))]
    pipe(drift, line, lambda t: r * (1.1 - .55 * t), WOOD if i % 2 else BONE, 8)
    for k in (3, 5, 6):
        way = n * (1 if k % 2 else -1)
        pipe(drift, [line[k], line[k] + way * .3 + d * .15 + Vector((0, 0, .16)), line[k] + way * .5 + d * .4 + Vector((0, 0, .36))],
             lambda t: r * .45 * (1 - t) + .012, WOOD if i % 2 else BONE, 6)

crystals = root("Crystals")
rng = random.Random(17)
for i in range(13):
    a, r = 2 * pi * i / 13 * 2.3, .1 + .055 * i
    lean = Vector((cos(a) * r, sin(a) * r, 1.15)).normalized()
    tall = (1.9 - .11 * i) * rng.uniform(.8, 1.15)
    w = .1 + .1 * tall
    base = Vector((cos(a) * r * .8, sin(a) * r * .8, -.1))
    obj = spin(crystals, [(w * .8, 0), (w, tall * .25), (w * .82, tall * .74), (.01, tall)], CRYSTAL if i % 3 else CRYSTAL_DEEP, 6, base, 0, 5)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = lean.to_track_quat("Z", "Y")
for i in range(6):
    a = 2 * pi * i / 6
    blob(crystals, (cos(a) * .75, sin(a) * .75, .02), (.36, .3, .2), SLATE, i, .5)

fern = root("Fern")
for i in range(11):
    a = 2.4 * i
    d, long = Vector((cos(a), sin(a), 0)), .95 + .12 * (i % 4)
    rise = .9 - .05 * i
    line = [d * long * t + Vector((0, 0, rise * sin(t * 2.4) - .1 * t)) for t in (k / 6 for k in range(7))]
    blade(fern, line, lambda t: .17 * sin(pi * min(1, t * .9 + .1)) + .012, lambda t: .012, LEAF_LIGHT if i % 3 == 0 else LEAF)
for i in range(3):
    pipe(fern, [(0, 0, 0), (.08 * i - .08, .05, .5), (.12 * i - .1, .12, .72), (.12 * i - .04, .1, .8), (.12 * i, .04, .74)], lambda t: .025 - .012 * t, LEAF_LIGHT, 5)

# A pool the tide left behind, ankle deep.
pool = root("TidePool")
spin(pool, [(1.22, -.05), (1.2, .025), (.1, .03)], POOL, 22)
rng = random.Random(8)
for i in range(15):
    a = 2 * pi * i / 15
    r = 1.24 + rng.uniform(-.06, .12)
    blob(pool, (cos(a) * r, sin(a) * r, .02), (rng.uniform(.16, .34), rng.uniform(.14, .28), rng.uniform(.1, .22)), SLATE, i, .5, 2)
for x, y, turn, mat in ((.3, -.35, .2, CORAL), (-.5, .3, 1, SPORE), (1.32, .5, 2, CORAL)):
    for k in range(5):
        a = turn + 2 * pi * k / 5
        blade(pool, [(x, y, .07), (x + cos(a) * .13, y + sin(a) * .13, .075), (x + cos(a) * .25, y + sin(a) * .25, .05)], lambda t: .055 * (1 - t) + .01, lambda t: .025, mat)
for x, y in ((-.2, -.6), (.6, .35)):
    for k in range(9):
        a = 2 * pi * k / 9
        pipe(pool, [(x, y, .02), (x + cos(a) * .07, y + sin(a) * .07, .13), (x + cos(a) * .15, y + sin(a) * .15, .15)], lambda t: .022 - .012 * t, FLESH if k % 2 else CORAL, 5)
for i in range(3):
    spin(pool, [(.1, 0), (.075, .06), (.03, .13), (.004, .17)], BONE, 8, (-1.5 + i * .3, -.9 - .2 * i, .02), 0, 35, (.5, i, 0))

# Five birds on one circle. The whole part turns, so nothing has to flap.
gulls = root("Gulls")
for i in range(5):
    a, r = 2 * pi * i / 5 + .3 * (i % 2), 9 + 2.4 * ((i * 2) % 3)
    at = Vector((cos(a) * r, sin(a) * r, 1.8 * sin(i * 2.1)))
    ahead, out = Vector((-sin(a), cos(a), 0)), Vector((cos(a), sin(a), 0))
    pipe(gulls, [at - ahead * .42, at - ahead * .2, at + ahead * .12, at + ahead * .34, at + ahead * .46], lambda t: .03 + .09 * sin(pi * min(1, t * .85 + .05)), PLASTER, 7)
    pipe(gulls, [at + ahead * .45, at + ahead * .58], lambda t: .025 - .015 * t, CLOTH_LIGHT, 5)
    for s in (-1, 1):
        bank = lambda x, y, z: at + out * s * x + ahead * y + Vector((0, 0, z + s * x * .3))
        blade(gulls, [bank(.05, .08, .03), bank(.45, .16, .2), bank(.85, .02, .16), bank(1.2, -.2, .06)], lambda t: .15 * (1 - t) + .02, lambda t: .018, PLASTER)
        blade(gulls, [bank(.98, -.06, .125), bank(1.12, -.15, .085), bank(1.28, -.27, .03)], lambda t: .06 * (1 - t) + .012, lambda t: .02, RUBBER)

# Guns. The turret sits on the hull, the other one was carried ashore.
turret = root("Turret")
spin(turret, [(1.5, 0), (1.55, .2), (1.2, .5), (1.05, .8)], HULL_DARK, 28)
pipe(turret, [(cos(2 * pi * i / 28) * 1.36, sin(2 * pi * i / 28) * 1.36, .38) for i in range(29)], .04, TEAL, 5)
loft(turret, [oval(y, w, h, z, 0, 16) for y, w, h, z in ((-1.3, .4, .3, 1.35), (-.8, .8, .55, 1.35), (.1, 1.05, .75, 1.35), (.9, .9, .6, 1.4), (1.3, .5, .35, 1.4))], HULL, 0, 45)
for s in (-1, 1):
    tube(turret, (s * .5, -.6, 1.35), (s * .5, -3.3, 1.62), .19, STEEL, 12, .13)
    tube(turret, (s * .5, -3.1, 1.6), (s * .5, -3.5, 1.64), .2, HULL_LIGHT, 12)
    tube(turret, (s * .5, -1.7, 1.46), (s * .5, -1.95, 1.485), .24, BRASS, 12)
    blade(turret, [(s * .95, .5, 1.3), (s * 1.35, .3, 1.7), (s * 1.4, -.3, 2.2)], lambda t: .5 - .35 * t, lambda t: .08, HULL_LIGHT, (0, 0, 1))
box(turret, (0, -1.22, 1.5), (.4, .1, .1), EMBER, .02)
gun = root("SkyGun")
for i in range(3):
    a = 2 * pi * i / 3 + pi / 2
    d = Vector((cos(a), sin(a), 0))
    blade(gun, [d * .2 + Vector((0, 0, .75)), d * .75 + Vector((0, 0, .5)), d * 1.2 + Vector((0, 0, .04))], lambda t: .16, lambda t: .09, HULL_LIGHT)
    spin(gun, [(.26, 0), (.24, .09), (.1, .12)], STEEL, 10, tuple(d * 1.2))
spin(gun, [(.3, .5), (.36, .75), (.24, 1.05), (.3, 1.25)], HULL_DARK, 16)
aim = Vector((0, -.62, .78))
pivot = Vector((0, 0, 1.45))
pipe(gun, [pivot - aim * .9, pivot - aim * .4, pivot + aim * .3, pivot + aim * .9], lambda t: .3 - .1 * t, HULL, 12)
for s in (-1, 1):
    for k in (0, 1):
        o = Vector((s * .13, 0, k * .2 - .04))
        pipe(gun, [pivot + aim * .6 + o, pivot + aim * 2.4 + o], .055, STEEL, 8)
        pipe(gun, [pivot + aim * 2.25 + o, pivot + aim * 2.5 + o], .08, BRASS, 8)
    box(gun, (s * .42, .1, 1.45), (.12, .5, .5), HULL_DARK, .04)
    box(gun, (s * .49, .1, 1.5), (.02, .3, .06), TEAL, 0)
    pipe(gun, [pivot - aim * .5 + Vector((s * .2, 0, 0)), Vector((s * .5, .9, .7)), Vector((s * .4, .9, .1))], .045, RUBBER, 6)
box(gun, (0, .7, .62), (.5, .3, .14), CUSHION, .04)

# A walker for heavy loads, parked with its claws down. 2.9 m tall.
loader = root("Loader")
for s in (-1, 1):
    box(loader, (s * .62, -.12, .12), (.5, 1.1, .22), HULL_DARK, .06)
    box(loader, (s * .62, -.6, .1), (.4, .3, .14), BRASS, .04)
    pipe(loader, [(s * .62, .05, .2), (s * .7, .32, .75), (s * .55, -.05, 1.25)], .15, HULL, 10)
    pipe(loader, [(s * .75, -.12, .3), (s * .8, .2, .8), (s * .68, -.1, 1.15)], .05, STEEL, 7)
    blob(loader, (s * .7, .3, .75), (.21, .21, .21), BRASS, 0, 0)
    blob(loader, (s * 1, 0, 2.2), (.36, .36, .36), HULL_LIGHT, 0, .03)
    pipe(loader, [(s * 1.05, 0, 2.1), (s * 1.35, -.1, 1.5), (s * 1.2, -.7, 1.05)], .14, HULL, 10)
    blob(loader, (s * 1.35, -.1, 1.5), (.2, .2, .2), BRASS, 0, 0)
    for k in (-1, 0, 1):
        blade(loader, [(s * 1.2 + k * .12, -.72, 1.02), (s * 1.2 + k * .22, -1.02, .86), (s * 1.2 + k * .1, -1.2, .56)], lambda t: .08 * (1 - t) + .02, lambda t: .05, STEEL, (1, 0, 0))
    pipe(loader, [(s * .4, .5, 2.3), (s * .7, .7, 1.7), (s * .4, .4, 1.3)], .06, RUBBER, 7)
    box(loader, (s * .3, -.72, 2.42), (.16, .06, .1), EMBER, .02)
loft(loader, [oval(y, w, h, z, 0, 16) for y, w, h, z in ((-.75, .4, .4, 1.85), (-.4, .72, .75, 1.85), (.2, .8, .8, 1.9), (.6, .5, .5, 1.95))], HULL, 0, 45)
blob(loader, (0, -.55, 1.98), (.46, .3, .4), GLASS, 0, 0, 3)
box(loader, (0, .02, 1.28), (.9, .5, .24), HULL_DARK, .06)
for x in (-.3, .3):
    tube(loader, (x, .62, 2.1), (x, .72, 2.95), .11, STEEL, 10, .08)

tank = root("EnergyTank")
box(tank, (0, 0, .1), (2.9, 1.2, .2), HULL_DARK, .05)
for i in range(3):
    x = -.92 + i * .92
    spin(tank, [(.34, .2), (.42, .3), (.42, .5), (.3, .56)], HULL_LIGHT, 16, (x, 0, 0))
    spin(tank, [(.29, .5), (.31, 1.1), (.29, 1.7)], VIOLET if i == 1 else TEAL, 16, (x, 0, 0))
    spin(tank, [(.3, 1.66), (.42, 1.74), (.4, 1.96), (.18, 2.1)], HULL_LIGHT, 16, (x, 0, 0))
    for k in range(4):
        a = pi / 2 * k + pi / 4
        tube(tank, (x + cos(a) * .37, sin(a) * .37, .5), (x + cos(a) * .37, sin(a) * .37, 1.74), .035, STEEL, 6)
    pipe(tank, [(x, 0, 2.05), (x, .2, 2.4), (x + .3, .42, 2.3), (x + .46, .5, 1.6)], .055, RUBBER, 7)
pipe(tank, [(-1.4, -.52, .25), (-1.4, -.52, 1.05), (1.4, -.52, 1.05), (1.4, -.52, .25)], .045, BRASS, 7)

# Wall parts. Their back is on the wall like the plates of the kit.
rack = root("WeaponRack")
box(rack, (0, -.55, 1.45), (2.3, .14, 1.9), HULL_DARK, .05)
for z in (.62, 2.3):
    box(rack, (0, -.68, z), (2.4, .22, .1), HULL_LIGHT, .03)
box(rack, (0, -.63, 2.16), (2, .03, .04), VIOLET, 0)
for i in range(4):
    x = -.82 + i * .55
    pipe(rack, [(x, -.76, .72), (x + .02, -.78, 1.15), (x, -.76, 1.62), (x - .03, -.78, 2.12)], lambda t: .09 - .05 * t, HULL if i % 2 else STEEL, 8)
    box(rack, (x, -.76, 1.2), (.12, .2, .44), HULL_LIGHT if i % 2 else HULL_DARK, .03)
    box(rack, (x, -.87, 1.28), (.04, .02, .22), TEAL if i % 2 else EMBER, 0)
    blade(rack, [(x, -.8, 1.02), (x, -.96, .9), (x, -.98, .72)], lambda t: .07, lambda t: .035, STEEL, (1, 0, 0))
run = root("PipeRun")
for i, (z, r, mat) in enumerate(((2.86, .1, STEEL), (3.08, .07, BRASS), (3.26, .12, HULL_DARK))):
    pipe(run, [(-1.95, -.5, z), (-.8, -.5, z), (-.6, -.5, z), (.6, -.5, z), (1.95, -.5, z)], r, mat, 9)
    for x in (-1.5, 0, 1.5):
        tube(run, (x - .06, -.5, z), (x + .06, -.5, z), r + .035, HULL_LIGHT, 10)
pipe(run, [(-.7, -.5, 2.86), (-.7, -.62, 2.4), (-.7, -.6, 1.6)], .055, STEEL, 8)
pipe(run, [(-.7 + cos(a) * .17, -.7, 2 + sin(a) * .17) for a in (2 * pi * i / 14 for i in range(15))], .025, ORANGE, 6)
box(run, (.75, -.52, 2.35), (.6, .16, .5), HULL_DARK, .04)
for i in range(3):
    box(run, (.58 + i * .17, -.61, 2.42), (.08, .02, .2), (TEAL, EMBER, TEAL)[i], 0)

banner = root("Banner")
pipe(banner, [(-.95, -.62, 3.95), (0, -.66, 4.02), (.95, -.62, 3.95)], .06, CLOTH_LIGHT, 8)
bm = bmesh.new()
sheet = [[bm.verts.new((-.8 + 1.6 * u, -.6 - .05 * sin(u * 11 + v * 3) - .05 * v, 3.95 - v * (2.5 + .55 * (1 - abs(u * 2 - 1))))) for v in (k / 7 for k in range(8))] for u in (i / 12 for i in range(13))]
for a, b in zip(sheet, sheet[1:]):
    for k in range(7):
        bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
mesh = from_bm(bm)
flag = solid(banner, mesh, CLOTH, 0, 0)
mesh.materials.append(CLOTH_LIGHT)
for i, polygon in enumerate(mesh.polygons):
    if i // 7 in (0, 11) or i % 7 == 6:
        polygon.material_index = 1
flag.modifiers.new("Thick", "SOLIDIFY").thickness = .03
for s in (-1, 1):
    blade(banner, [(0, -.75, 2), (s * .34, -.75, 2.3), (s * .44, -.75, 2.75), (s * .2, -.75, 3.2)], lambda t: .1 * (1 - t) + .02, lambda t: .03, CLOTH_LIGHT, (0, 1, 0))
blob(banner, (0, -.75, 2.62), (.13, .05, .17), EMBER, 0, 0)

# Camp life.
spit = root("Spit")
for i in range(9):
    a = 2 * pi * i / 9
    blob(spit, (cos(a) * .52, sin(a) * .52, .06), (.17, .14, .13), SLATE, i, .4)
for i in range(5):
    a = 2 * pi * i / 5
    pipe(spit, [(cos(a) * .4, sin(a) * .4, .06), (cos(a + 2.9) * .15, sin(a + 2.9) * .15, .3)], .055, WOOD_DARK, 6)
for i in range(4):
    a = 2 * pi * i / 4 + .4
    r = .13 if i else 0
    spin(spit, [(.09, .1), (.13, .24), (.07, .48), (.005, .76 - .1 * i)], EMBER, 7, (cos(a) * r, sin(a) * r, 0))
for s in (-1, 1):
    pipe(spit, [(s * .85, 0, 0), (s * .82, 0, .95), (s * .9, .1, 1.12)], .045, STEEL, 6)
pipe(spit, [(-1.05, 0, .98), (1.05, 0, .98)], .025, STEEL, 6)
loft(spit, [[(x, c * r * .55, .98 + s_ * r) for c, s_ in ((cos(2 * pi * k / 10), sin(2 * pi * k / 10)) for k in range(10))]
            for x, r in ((-.5, .05), (-.36, .17), (-.1, .23), (.18, .18), (.38, .06), (.46, .05))], BRASS, 0, 50)
blade(spit, [(.42, 0, .98), (.56, 0, 1.06), (.68, 0, 1.18)], lambda t: .04 + .1 * t, lambda t: .015, CORAL, (0, 1, 0))
blade(spit, [(.42, 0, .98), (.56, 0, .9), (.68, 0, .78)], lambda t: .04 + .1 * t, lambda t: .015, CORAL, (0, 1, 0))
blob(spit, (-.38, -.075, 1.03), (.03, .02, .03), RUBBER, 0, 0, 1)

sled = root("Sled")
loft(sled, [oval(y, w, .13, .5, 0, 14, .6) for y, w in ((-1.6, .4), (-1.2, .62), (0, .72), (1.2, .7), (1.5, .55))], HULL, 0, 45)
for s in (-1, 1):
    blade(sled, [(s * .8, -1.5, .5), (s * .92, -.5, .42), (s * .92, .8, .42), (s * .8, 1.6, .55)], lambda t: .14, lambda t: .07, HULL_LIGHT)
    for y in (-.9, .9):
        spin(sled, [(.22, .2), (.28, .28), (.2, .4)], HULL_DARK, 14, (s * .62, y, 0))
        spin(sled, [(.16, .17), (.17, .2)], TEAL, 14, (s * .62, y, 0))
    pipe(sled, [(s * .4, 1.45, .6), (s * .42, 1.8, 1.1), (s * .1, 1.85, 1.2)], .04, STEEL, 6)
box(sled, (-.2, -.55, .92), (.85, .8, .6), HULL_DARK, .07)
box(sled, (-.2, -.965, .98), (.5, .03, .06), TEAL, 0)
box(sled, (.12, .5, .85), (.9, .75, .46), STEEL, .06, (0, 0, .2))
box(sled, (.05, .5, 1.22), (.5, .5, .3), BRASS, .05, (0, 0, -.2))
for y in (-.55, .5):
    pipe(sled, [(-.72, y, .55), (-.66, y, 1.1), (-.1, y, 1.42 if y > 0 else 1.27), (.5, y, 1.12), (.74, y, .55)], .025, ORANGE, 5)

# Whatever sat in here bent the bars from the inside.
cage = root("Cage")
spin(cage, [(1.05, 0), (1.1, .1), (1, .24)], HULL_DARK, 24)
spin(cage, [(1, 2.3), (1.1, 2.4), (.7, 2.6), (.2, 2.7)], HULL_DARK, 24)
for i in range(14):
    a = 2 * pi * i / 14 - pi / 2
    d = Vector((cos(a), sin(a), 0))
    if i in (0, 1, 13):
        bend = Vector((-sin(a), cos(a), 0)) * (.5 if i == 1 else -.5 if i == 13 else 0)
        pipe(cage, [d * .95 + Vector((0, 0, .2)), d * 1.15 + bend * .5 + Vector((0, 0, .7)), d * 1.6 + bend + Vector((0, 0, 1.05))], .045, STEEL, 7)
        pipe(cage, [d * .95 + Vector((0, 0, 2.35)), d * 1.05 + bend * .4 + Vector((0, 0, 1.95)), d * 1.35 + bend * .8 + Vector((0, 0, 1.75))], .045, STEEL, 7)
    else:
        tube(cage, tuple(d * .95 + Vector((0, 0, .2))), tuple(d * .95 + Vector((0, 0, 2.35))), .045, STEEL, 7)
pipe(cage, [(cos(-pi / 2 + .6 + t * 5.1) * .95, sin(-pi / 2 + .6 + t * 5.1) * .95, 1.3) for t in (i / 18 for i in range(19))], .035, BRASS, 6)
box(cage, (.7, -.95, .5), (.3, .1, .3), BURNT, .02, (.3, .2, .7))
box(cage, (.72, -1, .52), (.12, .02, .05), EMBER, 0, (.3, .2, .7))
for i in range(5):
    vein(cage, [(cos(i * 1.3) * r, sin(i * 1.3) * r, .27 + .02 * i) for r in (0, .3, .6, .85)], .07, FLESH)

# More of what grows in the dark.
cocoon = root("Cocoon")
blob(cocoon, (0, 0, -1.5), (.42, .38, .85), FLESH, 3, .16, 3)
pipe(cocoon, [(0, 0, .05), (.05, 0, -.4), (0, 0, -.8)], lambda t: .1 + .1 * t, FLESH_DARK, 8)
for i in range(6):
    a = 2 * pi * i / 6
    vein(cocoon, [(cos(a + t * 2.4) * .43 * sin(pi * (.12 + .8 * t)) * 1.03, sin(a + t * 2.4) * .39 * sin(pi * (.12 + .8 * t)) * 1.03, -.72 - 1.55 * t) for t in (k / 9 for k in range(10))], .05)
    vein(cocoon, [(0, 0, -.1), (cos(a) * .4, sin(a) * .4, -.12), (cos(a) * .8, sin(a) * .8, -.02)], .08)
# A boot and a glove that did not fit.
box(cocoon, (.12, -.2, -2.32), (.2, .34, .16), HULL_LIGHT, .05, (.5, .1, .2))
pipe(cocoon, [(.3, -.2, -1.5), (.5, -.35, -1.75), (.52, -.4, -2)], .07, LEAF, 7)
for z in (-1.2, -1.75):
    blob(cocoon, (-.2, -.33, z), (.08, .05, .1), SPORE, 1, .1)

heart = root("GrowthHeart")
blob(heart, (0, 0, -1.25), (.95, .85, 1), FLESH, 7, .3, 4)
for i in range(4):
    a = 2 * pi * i / 4 + .5
    blob(heart, (cos(a) * .62, sin(a) * .58, -.95 - .18 * i), (.5, .46, .54), FLESH if i % 2 else FLESH_DARK, i, .35, 3)
    blob(heart, (cos(a + .7) * .86, sin(a + .7) * .8, -1.3), (.15, .15, .19), SPORE, i, .1)
for i in range(16):
    a = 2 * pi * i / 16
    vein(heart, [(cos(a + .5 * sin(t * 4 + i)) * (.5 + 2.6 * t), sin(a + .5 * sin(t * 4 + i)) * (.5 + 2.6 * t), -1 * (1 - t) ** 2 - .06) for t in (k / 8 for k in range(9))], .17, FLESH if i % 3 == 0 else FLESH_DARK)
for i in range(7):
    a = 2 * pi * i / 7
    vein(heart, [(cos(a) * .5, sin(a) * .5, -1.9), (cos(a + .3) * .55, sin(a + .3) * .5, -2.3), (cos(a + .7) * .3, sin(a + .7) * .3, -2.75 - .12 * (i % 3))], .09, FLESH)

# Creeps around a doorway 4 m wide. It stands on the floor in the middle of the opening.
door = root("GrowthArch")
rng = random.Random(9)
for i in range(9):
    push = rng.uniform(-.2, .25)
    s = -1 if i % 2 else 1
    path = [(s * (2.05 + push * .5), 0), (s * (2.15 + push), 1.3), (s * (1.95 + push), 2.7), (s * (1.2 + push), 3.5 + push * .4), (s * -.2, 3.75 + push * .6), (s * -1.1, 3.6 + push)]
    vein(door, [(x + .1 * sin(k * 2 + i), rng.uniform(-.3, .12), z) for k, (x, z) in enumerate(path)], .2, FLESH if i % 3 == 0 else FLESH_DARK)
for i in range(12):
    s = -1 if i % 2 else 1
    t = i / 11
    x, z = (s * 2.1, .4 + 2.6 * t) if t < .7 else (s * (2 - 2.4 * (t - .7) * 2), 3.55)
    blob(door, (x, -.12, z), (.3, .25, .34), FLESH, i, .5)
    if i % 2:
        blob(door, (x * .9, -.36, z), (.09, .08, .1), SPORE, i, .1, 2)
for i in range(6):
    x = -1.3 + i * .52
    vein(door, [(x, -.1, 3.6), (x + .06, -.12, 3.2), (x, -.1, 2.95 - .3 * (i % 3) * .6)], .06, FLESH)

save("Setpieces")
