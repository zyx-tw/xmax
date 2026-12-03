# Build the Christmas diorama and render a turntable.
# blender -b --factory-startup --python scene.py -- <mode> <out_dir>
#   mode: preview (frame 0 and 3 angles, fast) | full (FRAMES frames)
import bpy, os, sys, math, json, random
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MODE = argv[0] if argv else "preview"
OUT = argv[1] if len(argv) > 1 else r"C:\dev\xmas\out"
os.makedirs(OUT, exist_ok=True)
D = r"C:\dev\xmas\glb"
FRAMES = int(os.environ.get("FRAMES", "120"))
RES = 1200
random.seed(7)

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)

root = bpy.data.objects.new("Root", None)
bpy.context.scene.collection.objects.link(root)


def place(name, loc, rot=0.0, s=1.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(D, name + ".glb"))
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.parent is None:
            o.parent = root
            o.rotation_mode = "XYZ"
            o.location = Vector(loc)
            o.rotation_euler = (0, 0, rot)
            o.scale = (s, s, s)
    return new


def mat(name, color, rough=0.9, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit[0], 1)
        b.inputs["Emission Strength"].default_value = emit[1]
    return m


# Island: snow top, earth sides
R_ISLAND = 7.2
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=R_ISLAND, depth=0.25, location=(0, 0, -0.125))
snow = bpy.context.object
snow.parent = root
snow.data.materials.append(mat("snow", (0.86, 0.9, 0.97), 0.8))
bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=R_ISLAND * 0.86, radius2=R_ISLAND - 0.03, depth=1.3, location=(0, 0, -0.88))
earth = bpy.context.object
earth.parent = root
earth.data.materials.append(mat("earth", (0.55, 0.34, 0.2), 1.0))
for o in (snow,):
    bev = o.modifiers.new("bev", "BEVEL")
    bev.width = 0.06
    bev.segments = 2

# The tree
TREE_S = 3.5
tree = place("tree-decorated-snow", (0, 0, 0), 0, TREE_S)[0]
# Split the flat star off the tree so it can face the camera in every frame.
bpy.context.view_layer.objects.active = tree
for o in bpy.context.selected_objects:
    o.select_set(False)
tree.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="DESELECT")
bpy.ops.object.mode_set(mode="OBJECT")
zs = [v.co.z for v in tree.data.vertices]
ztop = max(zs)
import bmesh
seen = [v for v in tree.data.vertices if v.co.z >= 1.945]
for v in tree.data.vertices:
    v.select = v.co.z >= 1.945
print("STARVERTS", len(seen), "of", len(tree.data.vertices))
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.separate(type="SELECTED")
bpy.ops.object.mode_set(mode="OBJECT")
star = [o for o in bpy.context.selected_objects if o != tree][0]

# Train track loop and train
R_TRACK = 3.45
n_rail = 42
for i in range(n_rail):
    a = 2 * math.pi * i / n_rail
    place("trainset-rail-straight", (R_TRACK * math.cos(a), R_TRACK * math.sin(a), 0), a + math.pi / 2, 1.04)
cars = ["train-locomotive", "train-tender", "train-wagon", "train-wagon-logs", "train-wagon-short"]
a = math.radians(-70)
for c in cars:
    place(c, (R_TRACK * math.cos(a), R_TRACK * math.sin(a), 0.015), a + math.pi / 2, 1.0)
    a -= 0.27

# Presents under the tree
presents = ["present-a-cube", "present-b-cube", "present-a-rectangle", "present-b-round", "present-a-round", "present-b-rectangle"]
for i, p in enumerate(presents * 2):
    a = 2 * math.pi * i / 12 + random.uniform(-0.15, 0.15)
    r = random.uniform(2.35, 2.85)
    place(p, (r * math.cos(a), r * math.sin(a), 0), random.uniform(0, 6.28), random.uniform(0.9, 1.25))

# Outer ring props: (model, angle deg, radius, scale, facing offset)
ring = [
    ("snowman-hat", -35, 4.3, 1.2, 0),
    ("reindeer", 20, 4.4, 1.2, 0.6),
    ("sled", 40, 4.9, 1.2, 0.3),
    ("bench", 150, 4.6, 1.2, 0),
    ("lantern", 0, 5.6, 1.1, 0), ("lantern", 90, 5.6, 1.1, 0),
    ("lantern", 180, 5.6, 1.1, 0), ("lantern", 270, 5.6, 1.1, 0),
    ("tree-snow-a", 115, 5.3, 1.15, 0), ("tree-snow-b", 128, 4.6, 0.9, 0),
    ("tree-snow-c", 205, 5.3, 1.25, 0), ("tree", 222, 4.7, 0.95, 0),
    ("tree-snow-a", 300, 5.4, 1.0, 0), ("tree-snow-b", 62, 5.5, 1.1, 0),
    ("nutcracker", 245, 4.3, 1.2, 0),
    ("gingerbread-man", -60, 4.0, 1.3, 0), ("gingerbread-woman", -52, 4.1, 1.3, 0),
    ("rocks-medium", 165, 5.6, 0.9, 0), ("rocks-small", 330, 5.5, 1.0, 0),
    ("snow-pile", 80, 4.0, 1.2, 0), ("snow-pile", 280, 4.2, 1.1, 0),
    ("snow-pile", 190, 4.0, 1.0, 0), ("candy-cane-red", -15, 3.6, 1.3, 0),
    ("candy-cane-green", 75, 3.6, 1.3, 0), ("candy-cane-red", 255, 3.6, 1.3, 0),
    ("lights-colored", 135, 3.7, 1.2, 0), ("snowman", 95, 4.4, 1.0, 0),
]
for m, deg, r, s, off in ring:
    r = r * 1.18
    a = math.radians(deg)
    # face the tree (models face -Y): rotate so -Y points to center
    place(m, (r * math.cos(a), r * math.sin(a), 0), a - math.pi / 2 + off, s)

# Lantern glow
for o in bpy.data.objects:
    if o.type == "MESH" and o.name.startswith("lantern"):
        light = bpy.data.lights.new("lamp", "POINT")
        light.energy = 180
        light.color = (1.0, 0.75, 0.45)
        lo = bpy.data.objects.new("lamp", light)
        bpy.context.scene.collection.objects.link(lo)
        lo.parent = o
        lo.location = (0, 0, 1.45)

# Camera: fixed on -Y, looking at the tree's middle
cam_d = bpy.data.cameras.new("cam")
cam_d.lens = 50
cam = bpy.data.objects.new("cam", cam_d)
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam
ELEV = math.radians(24)
DIST = 23.0
target = Vector((0, 0, 2.1))
cam.location = target + Vector((0, -DIST * math.cos(ELEV), DIST * math.sin(ELEV)))
cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()

# Lights: warm low sun fixed to camera side, cool sky
sun_d = bpy.data.lights.new("sun", "SUN")
sun_d.energy = 2.4
sun_d.color = (1.0, 0.9, 0.78)
sun_d.angle = math.radians(8)
sun = bpy.data.objects.new("sun", sun_d)
bpy.context.scene.collection.objects.link(sun)
sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
world = bpy.data.worlds.new("w")
bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.28, 0.36, 0.62, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.8

sc = bpy.context.scene
sc.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for dev in prefs.devices:
    dev.use = True
sc.cycles.device = "GPU"
sc.cycles.samples = 48 if MODE == "preview" else 128
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = RES
sc.render.resolution_y = RES
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"

# Tree surface table: radius of the tree at (theta, h) by raycast toward the axis.
bpy.context.view_layer.update()
depsgraph = bpy.context.evaluated_depsgraph_get()
H = 2.29 * TREE_S
thetas = list(range(0, 360, 10))
hs = [round(0.08 + 0.04 * i, 2) for i in range(21)]  # 0.08 .. 0.88 of height
radius = []
for h in hs:
    row = []
    z = h * H
    for t in thetas:
        a = math.radians(t)
        d = Vector((math.cos(a), math.sin(a), 0))
        origin = d * 4.0 + Vector((0, 0, z))
        hit, loc, nrm, idx, obj, mw = sc.ray_cast(depsgraph, origin, -d, distance=4.0)
        row.append(round((loc - Vector((0, 0, z))).length, 3) if hit and obj == tree else None)
    radius.append(row)
cam_info = {
    "res": RES, "frames": FRAMES, "lens": cam_d.lens, "sensor": cam_d.sensor_width,
    "location": list(cam.location), "matrix": [list(r) for r in cam.matrix_world],
    "treeHeight": H, "thetas": thetas, "hs": hs, "radius": radius,
}
with open(os.path.join(OUT, "scene.json"), "w") as f:
    json.dump(cam_info, f)

if MODE == "preview":
    for i in (0, 18, 36, 54):
        root.rotation_euler = (0, 0, -2 * math.pi * i / FRAMES)
        star.rotation_euler = (0, 0, 2 * math.pi * i / FRAMES)
        sc.render.filepath = os.path.join(OUT, f"p{i:02d}.png")
        bpy.ops.render.render(write_still=True)
else:
    for i in range(FRAMES):
        root.rotation_euler = (0, 0, -2 * math.pi * i / FRAMES)
        star.rotation_euler = (0, 0, 2 * math.pi * i / FRAMES)
        sc.render.filepath = os.path.join(OUT, f"f{i:02d}.png")
        bpy.ops.render.render(write_still=True)
print("DONE")
