# Build the Christmas diorama and render a turntable.
# blender -b --factory-startup --python scene.py -- <mode> <out_dir>
#   mode: preview (frame 0 and 3 angles, fast) | full (FRAMES frames)
#         | bake (textures and a GLB for the real-time page)
import bpy, os, sys, math, json, random
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MODE = argv[0] if argv else "preview"
OUT = argv[1] if len(argv) > 1 else r"C:\dev\xmas\out"
os.makedirs(OUT, exist_ok=True)
D = r"C:\dev\xmas\glb"
FRAMES = int(os.environ.get("FRAMES", "720"))
RES = 1200
FIELD_FROM = float(os.environ.get("FIELD_FROM", "7.5"))
FIELD_TO = float(os.environ.get("FIELD_TO", "16"))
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


# Ground: a wide field of snow that fades out with distance from the tree,
# and again toward the edge of the picture, so no border ever shows.
# Distance from the axis does not change as the field turns.
bpy.ops.mesh.primitive_circle_add(vertices=96, radius=60, fill_type="NGON", location=(0, 0, 0))
ground = bpy.context.object
ground.parent = root
gm = mat("snow", (0.86, 0.9, 0.97), 0.8)
nt = gm.node_tree
out = nt.nodes["Material Output"]
bsdf = nt.nodes["Principled BSDF"]
tc = nt.nodes.new("ShaderNodeTexCoord")


def fade(vec, center, scale, lo, hi):
    sub = nt.nodes.new("ShaderNodeVectorMath")
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = center
    mul = nt.nodes.new("ShaderNodeVectorMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = scale
    ln = nt.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    rng = nt.nodes.new("ShaderNodeMapRange")
    rng.interpolation_type = "SMOOTHERSTEP"
    rng.inputs["From Min"].default_value = lo
    rng.inputs["From Max"].default_value = hi
    nt.links.new(vec, sub.inputs[0])
    nt.links.new(sub.outputs[0], mul.inputs[0])
    nt.links.new(mul.outputs[0], ln.inputs[0])
    nt.links.new(ln.outputs["Value"], rng.inputs["Value"])
    return rng.outputs["Result"]


world_fade = fade(tc.outputs["Object"], (0, 0, 0), (1, 1, 0), FIELD_FROM, FIELD_TO)
edge_fade = fade(tc.outputs["Window"], (0.5, 0.5, 0), (1, 1, 0), 0.36, 0.5)
mx = nt.nodes.new("ShaderNodeMath")
mx.operation = "MAXIMUM"
nt.links.new(world_fade, mx.inputs[0])
nt.links.new(edge_fade, mx.inputs[1])
tr = nt.nodes.new("ShaderNodeBsdfTransparent")
mix = nt.nodes.new("ShaderNodeMixShader")
nt.links.new(mx.outputs[0], mix.inputs["Fac"])
nt.links.new(bsdf.outputs[0], mix.inputs[1])
nt.links.new(tr.outputs[0], mix.inputs[2])
nt.links.new(mix.outputs[0], out.inputs["Surface"])
ground.data.materials.append(gm)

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

# A thick outline on the star says it can be pressed.
star_col = bpy.data.collections.new("Star")
bpy.context.scene.collection.children.link(star_col)
for c in star.users_collection:
    c.objects.unlink(star)
star_col.objects.link(star)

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

# Presents: a heap under the tree, and more scattered across the field.
presents = ["present-a-cube", "present-b-cube", "present-a-rectangle", "present-b-round", "present-a-round", "present-b-rectangle"]
for i in range(16):
    a = 2 * math.pi * i / 16 + random.uniform(-0.12, 0.12)
    r = random.uniform(2.3, 2.8)
    place(presents[i % 6], (r * math.cos(a), r * math.sin(a), 0), random.uniform(0, 6.28), random.uniform(1.3, 1.8))
for i in range(14):
    a = 2 * math.pi * (i + 0.5) / 14 + random.uniform(-0.1, 0.1)
    r = random.uniform(4.0, 4.4)
    place(presents[(i + 3) % 6], (r * math.cos(a), r * math.sin(a), 0), random.uniform(0, 6.28), random.uniform(1.5, 2.2))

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
sc.render.use_freestyle = True
sc.render.line_thickness_mode = "ABSOLUTE"
sc.render.line_thickness = 1.0
fs = bpy.context.view_layer.freestyle_settings
fs.crease_angle = math.radians(120)
for ls in list(fs.linesets):
    fs.linesets.remove(ls)
ls = fs.linesets.new("star")
ls.select_by_collection = True
ls.collection = star_col
ls.select_by_visibility = True
ls.visibility = "VISIBLE"
ls.select_by_edge_types = True
ls.select_silhouette = True
ls.select_border = True
ls.select_crease = False
ls.select_external_contour = True
lst = ls.linestyle
lst.color = (0.16, 0.1, 0.05)
lst.thickness = float(os.environ.get("STAR_LINE", "9"))
lst.thickness_position = "CENTER"
lst.chaining = "PLAIN"
lst.caps = "ROUND"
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
# Where the star sits in the picture, as fractions of the image, for its button.
bpy.context.view_layer.update()
pts = [world_to_camera_view(sc, cam, star.matrix_world @ Vector(c)) for c in star.bound_box]
xs = [p.x for p in pts]
ys = [1 - p.y for p in pts]
star_box = [min(xs), min(ys), max(xs), max(ys)]
cam_info = {
    "star": [round(v, 4) for v in star_box],
    # The ground fades out between these distances from the axis; the baked
    # ground disc reaches the third.
    "field": [FIELD_FROM, FIELD_TO, FIELD_TO + 2],
    "res": RES, "frames": FRAMES, "lens": cam_d.lens, "sensor": cam_d.sensor_width,
    "location": list(cam.location), "matrix": [list(r) for r in cam.matrix_world],
    "treeHeight": H, "thetas": thetas, "hs": hs, "radius": radius,
}
with open(os.path.join(OUT, "scene.json"), "w") as f:
    json.dump(cam_info, f)

if MODE == "bake":
    # Bake the lighting into textures for the real-time page: the props and
    # the star share one atlas, the ground has its own; the page fades the
    # ground into itself. The GLB carries only geometry and the
    # bake UVs; the page draws it unlit.
    ATLAS = int(os.environ.get("ATLAS", "4096"))
    sc.cycles.samples = int(os.environ.get("BAKE_SAMPLES", "512"))
    sc.render.bake.margin = 8
    bpy.context.view_layer.update()
    # Lamps hang off lantern meshes that the join below removes.
    for o in bpy.data.objects:
        if o.type == "LIGHT" and o.parent:
            mw = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = mw
    # A smaller opaque ground with planar UVs; the fade moves to alpha.
    bpy.data.objects.remove(ground)
    RG = FIELD_TO + 2
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=RG, fill_type="NGON", location=(0, 0, 0))
    ground = bpy.context.object
    ground.name = "ground"
    ground.data.materials.append(mat("snow_bake", (0.86, 0.9, 0.97), 0.8))
    uv = ground.data.uv_layers.new(name="bake")
    for loop in ground.data.loops:
        co = ground.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (co.x / (2 * RG) + 0.5, co.y / (2 * RG) + 0.5)

    def deselect():
        for o in bpy.context.selected_objects:
            o.select_set(False)

    # Join every prop into one mesh, keeping world transforms.
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o not in (ground, star)]
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
    deselect()
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    props = bpy.context.object
    props.name = "props"
    mw = star.matrix_world.copy()
    star.parent = None
    star.matrix_world = mw
    star.name = "star"

    # One UV layout for props and star together. The bake writes through the
    # active UV layer; the models' colors still read the original one.
    for o in (props, star):
        orig = o.data.uv_layers.active
        orig.active_render = True
        o.data.uv_layers.active = o.data.uv_layers.new(name="bake")
    deselect()
    props.select_set(True)
    star.select_set(True)
    bpy.context.view_layer.objects.active = props
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002)
    bpy.ops.object.mode_set(mode="OBJECT")

    def target(objs, name, size):
        img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=True)
        for o in objs:
            for m in o.data.materials:
                n = m.node_tree.nodes.new("ShaderNodeTexImage")
                n.image = img
                m.node_tree.nodes.active = n
        return img

    def bake(objs, img, path):
        deselect()
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.bake(type="COMBINED", margin=8, use_clear=True)
        img.save_render(path, scene=sc)
        print("BAKED", path)

    sc.render.image_settings.color_mode = "RGB"
    atlas = target((props, star), "atlas", ATLAS)
    bake([props, star], atlas, os.path.join(OUT, "atlas.png"))
    gimg = target((ground,), "groundimg", 2048)
    bake([ground], gimg, os.path.join(OUT, "ground.png"))

    # Geometry only: one material slot each, bake UVs, Y up.
    for o in (props, star, ground):
        for layer in [l for l in o.data.uv_layers if l.name != "bake"]:
            o.data.uv_layers.remove(layer)
        for poly in o.data.polygons:
            poly.material_index = 0
        o.data.materials.clear()
    deselect()
    for o in (props, star, ground):
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, "scene.glb"), export_format="GLB",
        use_selection=True, export_apply=True, export_normals=False,
        export_materials="NONE", export_texcoords=True, export_yup=True,
    )
    print("DONE")
    sys.exit(0)

if MODE == "preview":
    for i in (0, 18, 36, 54):
        root.rotation_euler = (0, 0, -2 * math.pi * i / FRAMES)
        star.rotation_euler = (0, 0, 2 * math.pi * i / FRAMES)
        sc.render.filepath = os.path.join(OUT, f"p{i:02d}.png")
        bpy.ops.render.render(write_still=True)
else:
    # START and COUNT render part of the turn, to check a short arc first.
    start = int(os.environ.get("START", "0"))
    count = int(os.environ.get("COUNT", str(FRAMES)))
    for k in range(count):
        i = (start + k) % FRAMES
        root.rotation_euler = (0, 0, -2 * math.pi * i / FRAMES)
        star.rotation_euler = (0, 0, 2 * math.pi * i / FRAMES)
        sc.render.filepath = os.path.join(OUT, f"f{i:03d}.png")
        bpy.ops.render.render(write_still=True)
print("DONE")
