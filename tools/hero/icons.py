"""New heroine (?hero=new), stage E: the pictures of the shop's tiles of her dresses and hairdos, from her model itself.

Run from the repository root (Blender 4.x):
  blender -b --factory-startup --python tools/hero/icons.py -- models-src/hero-new/child.glb models-src/hero-new/icons
then `npm run assets` ships them next to her model (tools/assets.mjs: a model folder's icons/).
- a dress: the dress alone, from the front, a little turned;
- a hairdo: her head with the hairdo and the scalp under it, from the front, a little turned;
- her own: `cut-own` her own dress, `hair-own` her head as she is.
Each picture is SIZE² WebP with a transparent background, named as the wardrobe names the thing (src/game/wardrobe.ts
DRESSES, HAIRDOS): cut-<id>.webp, hair-<id>.webp. The same model gives the same pictures.
Her season wear (models-src/hero-season/season.glb, its parts 50-69) gives season-<id>.webp, each thing alone:
  blender -b --factory-startup --python tools/hero/icons.py -- models-src/hero-season/season.glb models-src/hero-season/icons
"""
import bpy, bmesh, json, math, sys
from pathlib import Path
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(ARGS) != 2:
    sys.exit(__doc__)
SRC, OUT = Path(ARGS[0]).resolve(), Path(ARGS[1]).resolve()
SIZE = 128
TURN = -25          # degrees: the camera a little to her right
MARGIN = 1.08       # the frame round the thing shown

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SRC))
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith('Icosphere'):   # the importer's shape of the bones
        bpy.data.objects.remove(o)
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
attr = mesh.data.attributes.get('_PART') or mesh.data.attributes.get('_part')
if attr is None:
    sys.exit(f'{SRC}: no _part (tools/hero/parts.py makes it)')
part = [round(a.value) for a in attr.data]
table = json.loads(mesh.data.get('parts') or mesh.get('parts') or '[]')
if not table:
    sys.exit(f'{SRC}: no table of parts in the mesh extras')

sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'
sc.display.shading.color_type = 'TEXTURE'
sc.display.shading.show_backface_culling = True
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.display.render_aa = '32'
sc.render.image_settings.file_format = 'WEBP'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.image_settings.quality = 90
sc.view_settings.view_transform = 'Standard'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.type = 'ORTHO'

mw = mesh.matrix_world.copy()
base = mesh.data.copy()


def show(parts, head_only=False, one_side=False):
    """The mesh holding the faces of `parts` only (a head: the body above the neck); its world box."""
    me = base.copy()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    keep = set(parts)
    z_of = lambda v: (mw @ v.co).z
    gone = [v for v in bm.verts if part[v.index] not in keep]
    if one_side:   # a pair worn apart (the mittens): the one on her left only, big in the frame
        gone += [v for v in bm.verts if (mw @ v.co).x < 0]
    if head_only:
        neck = head_only
        gone += [v for v in bm.verts if part[v.index] == 0 and z_of(v) < neck]
    bmesh.ops.delete(bm, geom=list(set(gone)), context='VERTS')
    bm.to_mesh(me)
    bm.free()
    mesh.data = me
    pts = [mw @ v.co for v in me.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def shoot(lo, hi, path, turn=TURN):
    mid = (lo + hi) / 2
    r = math.radians(turn)
    cam.data.ortho_scale = max(hi.x - lo.x, hi.z - lo.z) * MARGIN
    cam.location = (mid.x + 3 * math.sin(r), mid.y - 3 * math.cos(r), mid.z)
    cam.rotation_euler = (math.radians(90), 0, r)
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


OUT.mkdir(parents=True, exist_ok=True)
made = []
if any(50 <= row['part'] < 70 for row in table):
    # her season wear (tools/hero/season.py): each thing alone, season-<id>.webp (src/game/wardrobe.ts SEASON_WEAR);
    # both sides of a face drawn - a thing made to sit on her is open where she is (a mitten at the wrist); flat light:
    # the colours of the model as they are, pastel, with no dark shade (the lead 2026-12-11: the studio light made them
    # brown); the mitten turned to show its broad side, thumb and cuff
    sc.display.shading.show_backface_culling = False
    sc.display.shading.light = 'FLAT'
    for row in table:
        if 50 <= row['part'] < 70:
            mitten = row['id'] == 'mittens'
            shoot(*show([row['part']], one_side=mitten), OUT / f"season-{row['id']}.webp", 65 if mitten else TURN); made.append(f"season-{row['id']}")
    print('ICONS', json.dumps(made))
    sys.exit(0)
# the neck: NECK below the top of her own hair (her head and hair from there up, the chin whole)
NECK = 0.36
own_hair = [mw @ base.vertices[i].co for i in range(len(base.vertices)) if part[i] == 1]
neck = max(p.z for p in own_hair) - NECK
# the dresses in flat light, as the season wear (the lead 2026-12-15: the studio light made a peach dress grey-brown on its tile)
sc.display.shading.light = 'FLAT'
shoot(*show([2]), OUT / 'cut-own.webp'); made.append('cut-own')
sc.display.shading.light = 'STUDIO'
shoot(*show([0, 1], head_only=neck), OUT / 'hair-own.webp'); made.append('hair-own')
for row in table:
    if 10 <= row['part'] < 30:
        sc.display.shading.light = 'FLAT'
        shoot(*show([row['part']]), OUT / f"cut-{row['id']}.webp"); made.append(f"cut-{row['id']}")
        sc.display.shading.light = 'STUDIO'
    elif row['part'] >= 30:
        shoot(*show([0, 3, row['part']], head_only=neck), OUT / f"hair-{row['id']}.webp"); made.append(f"hair-{row['id']}")
print('ICONS', json.dumps(made))
