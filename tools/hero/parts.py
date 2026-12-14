"""New heroine (?hero=new), stage C (free, local): her dresses and hairstyles as parts of ONE skinned mesh.

The game draws the heroine in one call (and one in the shadow pass); a part as a mesh of its own would add two calls
each, and the sky with Pip has no room for them (138 of 140, 2026-12-11). So every part is vertices of the same mesh
with one material and one texture (an atlas); a vertex attribute `_part` names the part, and the game draws the parts
worn by the index it builds from it (stage D).

Parts (the number in `_part`):
- 0 the body: skin, face, arms, legs, socks and shoes - always drawn;
- 1 her own hair and bow, 2 her own dress (Tripo's, as she is now): drawn unless another hairstyle or dress is worn;
- 3 the scalp: drawn with another hairstyle (Tripo's head has no skin under her hair);
- 10 + i the dresses of parts.json, 30 + i its hairstyles.
The game shows 0, 1 and 2 until the wardrobe swaps them (src/game/hero.ts OWN_PARTS, showParts).

Run from the repository root (Blender 4.x):
  git show d505a38d:models-src/hero-new/child.glb > <body.glb>
  blender -b --factory-startup --python tools/hero/parts.py -- <body.glb> <src_dir> <out.glb>
  node tools/hero/name_texture.mjs <out.glb> models-src/hero-new/child.glb T_HeroNew_BaseColor && npm run assets
- <body.glb>: the heroine alone (fit.py, hair_tone.py; UAL looks along -Y, her left is +X), as models-src/hero-new/
  child.glb was before this script (the commit above); a model that already has `_part` is refused;
- <src_dir>: the folder of the raw Tripo parts named in tools/hero/parts.json (NOT in the repository);
- <out.glb>: the armature and one mesh; <out>.parts.json next to it: the report.
Steps:
1. the body's own hair and own dress are marked by shape, not colour (her skin and the peach dress are one colour):
   - hair: above the chin, every piece that is not the skin of her face and ears (the face by place: skin-coloured
     and in front, below the brows; the eyes and brows are islands in the face and stay with it);
   - dress: between the hem and the collar, and along each arm to the end of the puffed sleeve (where the arm
     suddenly gets thin); the neck above the collar, the arms and the legs stay the body;
   the seams between parts are split, so a vertex belongs to one part only.
2. each dress and hairstyle of parts.json: turned, scaled to her own dress or hair, the grey lining in front of the
   face cut, the sleeves lifted to her T-pose, decimated; a dress takes the body's weights (its skirt by fit.py's
   rule), a hairstyle goes on Head; the scalp is her own hair pulled inside every hairstyle, decimated, on Head.
3. one atlas: the body at 1024² in a quarter, the dresses in cells of 512², the hairstyles in the last quarter.
4. one mesh, one material, `_part` per vertex, the table of parts in the mesh's extras; exported.
"""
import bpy, bmesh, colorsys, json, math, sys
import numpy as np
from pathlib import Path
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(ARGS) != 3:
    sys.exit(__doc__)
BODY, SRC, OUT = Path(ARGS[0]).resolve(), Path(ARGS[1]).expanduser().resolve(), Path(ARGS[2]).resolve()
CONF = json.loads((ROOT / 'tools' / 'hero' / 'parts.json').read_text())
BODY_PART, OWN_HAIR, OWN_DRESS, SCALP = 0, 1, 2, 3
SCALP_GAP = 0.003    # metres between the scalp and the inside of a hairstyle
NAPE_KEEP = 0.07     # metres above the chin under which the scalp keeps her hair's place (the nape)
SKIN_AT = 0.12       # metres above the chin: the texel of her skin the smoothed forehead takes (the bridge of the nose, lit as the brows' line)
FOREHEAD_AT = 0.15   # metres above the chin: over it her forehead is one texel of skin (the eye shadows' top edge, feathered, goes)
SCALP_FRONT = -0.05   # metres (UAL looks along -Y): the scalp in front of this is skin
SCALP_SHRINK = 0.93  # the scalp's ellipsoid, of parts.json's: its front is behind her forehead's skin
NECK = 0.05          # metres from the neck's axis: the neck above the collar is the body, the collar is the dress
NAPE = 0.04          # metres above the chin: skin all round is the neck (the nape under the hair too)
FACE_TOP = 0.2       # metres above the chin: the top of the face (the bow is higher)
BROW_IN = 0.03      # metres from the middle: the brows begin further out
BROW_TOP = 0.185     # metres above the chin: the brows' top, on the forehead's surface (on_brow)
BROW_SURFACE = 1.07  # the forehead's surface: under this, of the scalp's ellipsoid
FEATURE_TOP = 0.16   # metres above the chin: an island of the face is wholly under it (the brows are)
FACE_BACK = 0.04     # metres: the face and the ears are in front of this (the bow's tails hang behind, as low)
FACE = (0.105, -0.1)  # the face's oval: |x| under this, y under this (UAL looks along -Y)
LEG = 0.05           # metres from a leg's axis: a leg under the hem is the body
SKIN = ((0.95, 0.08), (0.45, 0.9), 0.3)   # her skin in HLS, blush and lips too: hue (through red), lightness, least
#                                          saturation; the bow is as pink, but no skin touches it
TRIS = 3500          # triangles of a part unless parts.json says otherwise (ведущая: dresses 3-4k)
PLATE_S = 0.25       # HLS saturation under which a wig's triangle in front of the face is Tripo's grey sheet
SLEEVE_LOW = 0.17    # metres under the shoulder joint where turning a sleeve up has faded out (the skirt stays)
GUTTER = 4           # texels inside each atlas cell's edge
report = {}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(BODY))
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith('Icosphere'):   # the importer's bone shape
        bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = next(o for o in bpy.data.objects if o.type == 'MESH')
if any(a.name.lower() == '_part' for a in body.data.attributes):
    sys.exit(f'{BODY}: already made of parts (it has _part): give the heroine alone, see the docstring')
img = next(i for i in bpy.data.images if i.size[0] >= 1024)
W, H = img.size
PX = list(img.pixels)


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def joint(name):
    return arm.matrix_world @ arm.data.bones[name].head_local


chin = joint('Head').z
pelvis = joint('pelvis').z


def skin(bm_face, uv):
    """Her skin's colour, by the mean of the texels at the triangle's corners."""
    rgb = [0.0, 0.0, 0.0]
    for lp in bm_face.loops:
        c = lp[uv].uv
        i = ((int(c.y * H) % H) * W + int(c.x * W) % W) * 4
        for k in range(3):
            rgb[k] += PX[i + k] / len(bm_face.loops)
    h, l, s = colorsys.rgb_to_hls(*rgb)
    return (h >= SKIN[0][0] or h <= SKIN[0][1]) and SKIN[1][0] <= l <= SKIN[1][1] and s >= SKIN[2]


# 1. the body's own hair and dress
bm = bmesh.new()
bm.from_mesh(body.data)
# the layer first: adding a layer, like any bmesh operator, replaces the faces' Python wrappers, so a dict of faces
# made before it does not survive it
layer = bm.faces.layers.int.new('part')
bm.faces.ensure_lookup_table()
uv = bm.loops.layers.uv.active
mw = body.matrix_world
centre = {f: mw @ f.calc_center_median() for f in bm.faces}
part = {f: BODY_PART for f in bm.faces}


def flood(seeds, ok):
    seen, todo = set(seeds), list(seeds)
    while todo:
        f = todo.pop()
        for e in f.edges:
            for g in e.link_faces:
                if g not in seen and ok(g):
                    seen.add(g)
                    todo.append(g)
    return seen


head = [f for f in bm.faces if centre[f].z >= chin]
light = {f: skin(f, uv) for f in head}


# the face and the ears: skin-coloured triangles under the forehead and in front of the nape (the bow is as pink, but
# higher or behind), and the skin of the neck just above the chin all round; Tripo's face is
# in pieces with no edge between some of them, so this goes by place, not by connection
face = {f for f in head if light[f] and (centre[f].z < chin + FACE_TOP and centre[f].y < FACE_BACK
                                          or centre[f].z < chin + NAPE)}
# a texel of her forehead's skin: the face triangle in the middle at its top (the cap is lit from above more) (the scalp's front takes it, below)
brow_skin = min((f for f in face if abs(centre[f].x) < 0.02), key=lambda f: abs(centre[f].z - chin - SKIN_AT))
FOREHEAD_UV = sum((lp[uv].uv.copy() for lp in brow_skin.loops), Vector((0, 0))) / len(brow_skin.loops)
# the hair: every other piece above the chin but the islands of the face - a piece inside its oval and wholly under
# the forehead (the eyes, the brows, the mouth; the fringe goes up)


def in_face(c):
    return abs(c.x) < FACE[0] and c.y < FACE[1] and c.z < chin + FACE_TOP


def on_brow(c):
    """On her forehead's surface, not the fringe hanging in front of it: by the ellipsoid of the scalp."""
    d = c - Vector(CONF['scalp']['centre'])
    r = CONF['scalp']['radii']
    return Vector((d.x / r[0], d.y / r[1], d.z / r[2])).length < BROW_SURFACE


rest = set(f for f in head if f not in face)
hair_n = 0
while rest:
    piece = flood([rest.pop()], lambda g: g in light and g not in face)
    rest -= piece
    mid = sum((centre[f] for f in piece), Vector()) / len(piece)
    low = max(centre[f].z for f in piece) < chin + FEATURE_TOP    # the fringe, closed round by the face too, goes up
    if low and in_face(mid):
        continue
    for f in piece:
        c = centre[f]
        # the brows are painted on the forehead, the surface that turns into the fringe: everything of it in the face's
        # oval under the forehead's line stays the face, the brows and the few tips of the fringe there (a brow left to
        # the hair was a hole in her face under every other hairstyle, 2026-12-14)
        if not (in_face(c) and (c.z < chin + FEATURE_TOP or c.z < chin + BROW_TOP and on_brow(c))):
            part[f] = OWN_HAIR
    hair_n += 1

# the forehead's edge, where her fringe was cut off it: a white ragged rim under any other hairstyle (the texels round
# the fringe's island) - one texel of her forehead's skin; the brows (dark) keep theirs
rim = 0
for f in head:
    c = centre[f]
    if part[f] != BODY_PART or not in_face(c) or c.z < chin + FEATURE_TOP - 0.02:
        continue
    if not any(part[g] == OWN_HAIR for e in f.edges for g in e.link_faces):
        continue
    if sum(PX[((int(lp[uv].uv.y * H) % H) * W + int(lp[uv].uv.x * W) % W) * 4] for lp in f.loops) / len(f.loops) < 0.5:
        continue
    for lp in f.loops:
        lp[uv].uv = FOREHEAD_UV
    rim += 1
report['forehead_rim_tris'] = rim
# over the brows her forehead is the steps her fringe was cut from: under another hairdo they read as a ragged band
# on a close look (the lead 2026-12-14). One texel of her forehead and the cap's front normal there: a smooth skin
# that runs on into the cap's front
brow_up = set()
for f in head:
    c = centre[f]
    if part[f] != BODY_PART or not in_face(c) or c.z < chin + FOREHEAD_AT:
        continue
    # the brows (dark, under their line, off the middle) keep their texels; dark slivers elsewhere are strands painted on
    # the cut fringe (a dark crease over the nose's bridge on a close look)
    dark = sum(PX[((int(lp[uv].uv.y * H) % H) * W + int(lp[uv].uv.x * W) % W) * 4] for lp in f.loops) / len(f.loops) < 0.5
    if not dark or c.z > chin + BROW_TOP or abs(c.x) < BROW_IN:
        brow_up.add(f)
        for lp in f.loops:
            lp[uv].uv = FOREHEAD_UV
report['forehead_smooth_tris'] = len(brow_up)

# the cuff: along the left arm, the first slice past the widest that is under 70 % of its depth
verts = [mw @ v.co for v in bm.verts]
sh = joint('upperarm_l')


def depth(x):
    s = [p for p in verts if abs(p.x - x) < 0.004 and abs(p.z - sh.z) < 0.08]
    return (max(p.y for p in s) - min(p.y for p in s)) if s else 0.0


xs = [sh.x + 0.005 * i for i in range(int((joint('hand_l').x - sh.x) / 0.005))]
ds = [depth(x) for x in xs]
widest = max(range(len(ds)), key=ds.__getitem__)
cuff = next((xs[i] for i in range(widest, len(ds)) if ds[i] < 0.7 * ds[widest]), xs[-1])
hem = CONF['body']['hem']
collar = joint('neck_01').z
armpit = sh.z - 0.05
neck = Vector((0, joint('neck_01').y, 0))
leg = [Vector((s * joint('thigh_l').x, joint('thigh_l').y, 0)) for s in (1, -1)]
for f in bm.faces:
    c = centre[f]
    if part[f] != BODY_PART or c.z < hem - 0.02 or c.z > chin:
        continue
    if c.z > armpit and abs(c.x) > cuff:                     # an arm out of the sleeve
        continue
    if c.z > collar and (Vector((c.x, c.y, 0)) - neck).length < NECK:   # the neck above the collar
        continue
    if c.z < hem + 0.03 and min((Vector((c.x, c.y, 0)) - a).length for a in leg) < LEG:   # a leg out of the hem
        continue
    part[f] = OWN_DRESS
report['body'] = {'hair_pieces': hair_n, 'chin_m': round(chin, 3), 'cuff_m': round(cuff, 3), 'collar_m': round(collar, 3), 'hem_m': hem,
                  'hair_triangles': sum(1 for f in bm.faces if part[f] == OWN_HAIR),
                  'dress_triangles': sum(1 for f in bm.faces if part[f] == OWN_DRESS),
                  'body_triangles': sum(1 for f in bm.faces if part[f] == BODY_PART)}
# split the seams: a vertex of one part only (the layer is written first: split_edges replaces the wrappers too)
for f in bm.faces:
    f[layer] = part[f]
bm.faces.index_update()
up = [f in brow_up for f in bm.faces]
fh = bm.faces.layers.int.new('fh')   # a new layer makes new wrappers: by index
bm.faces.ensure_lookup_table()
for i, f in enumerate(bm.faces):
    f[fh] = up[i]
seams = [e for e in bm.edges if len({f[layer] for f in e.link_faces}) > 1]
bmesh.ops.split_edges(bm, edges=seams)

bm.to_mesh(body.data)
bm.free()
FOREHEAD_N = Vector((0, -1, 0.25)).normalized()   # the front of her forehead and of the cap under a hairdo, lit alike
# lit alike over the brows: the steps of the cut fringe are not drawn by their normals; eased in at the line
fn = (mw.inverted().to_3x3() @ FOREHEAD_N).normalized()
bp, ns = body.data.attributes['part'].data, []
for p in body.data.polygons:
    face_skin = bp[p.index].value == BODY_PART and in_face(mw @ p.center)
    for li in p.loop_indices:
        n = Vector(body.data.corner_normals[li].vector)
        if face_skin:
            w = smooth((((mw @ body.data.vertices[body.data.loops[li].vertex_index].co).z - chin - FOREHEAD_AT) + 0.015) / 0.03)
            n = (n * (1 - w) + fn * w).normalized()
        ns.append(tuple(n))
body.data.normals_split_custom_set(ns)
body.data.attributes.remove(body.data.attributes['fh'])


# 2. the parts
def points_of(pid):
    a = body.data.attributes['part'].data
    vs = {v for i, p in enumerate(body.data.polygons) if a[i].value == pid for v in p.vertices}
    return [mw @ body.data.vertices[v].co for v in vs]


def bounds(ps):
    return (Vector([min(p[k] for p in ps) for k in range(3)]), Vector([max(p[k] for p in ps) for k in range(3)]))


def load(path, turn):
    """The largest mesh of a raw Tripo part, its transforms applied, turned by `turn` degrees about Z."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in before]
    keep = max((o for o in new if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    m = keep.matrix_world.copy()
    keep.parent = None
    keep.matrix_world = Matrix.Identity(4)
    keep.data.transform(Matrix.Rotation(math.radians(turn), 4, 'Z') @ m)
    for o in new:
        if o is not keep:
            bpy.data.objects.remove(o)
    return keep


def fit(o, target, c):
    """Scale `o` so its height is the target's times k, its top's middle on the target's (moved by dy, dz)."""
    lo, hi = bounds([v.co for v in o.data.vertices])
    tl, th = target
    s = (th.z - tl.z) / (hi.z - lo.z) * c.get('k', 1.0)
    at = Vector(((tl.x + th.x) / 2, (tl.y + th.y) / 2 + c.get('dy', 0.0), th.z + c.get('dz', 0.0)))
    top = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z))
    o.data.transform(Matrix.Translation(at) @ Matrix.Scale(s, 4) @ Matrix.Translation(-top))
    return s


def texture(o):
    im = next(n.image for n in o.active_material.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)
    px = np.empty(im.size[0] * im.size[1] * 4, np.float32)
    im.pixels.foreach_get(px)
    return im, px.reshape(im.size[1], im.size[0], 4)


def cut_plate(o):
    """Tripo closes a wig's face opening with a grey sheet (and lines it with a grey cap): grey triangles in front
    of the face and under the brows go."""
    im, px = texture(o)
    h, w = px.shape[:2]
    bm = bmesh.new()
    bm.from_mesh(o.data)
    uvl = bm.loops.layers.uv.active
    gone = []
    for f in bm.faces:
        c = f.calc_center_median()
        if not (abs(c.x) < FACE[0] + 0.02 and c.y < 0 and c.z < chin + FACE_TOP):
            continue
        rgb = np.mean([px[int(lp[uvl].uv.y * h) % h, int(lp[uvl].uv.x * w) % w, :3] for lp in f.loops], 0)
        if colorsys.rgb_to_hls(*rgb)[2] < PLATE_S:
            gone.append(f)
    bmesh.ops.delete(bm, geom=gone, context='FACES')
    bm.to_mesh(o.data)
    bm.free()
    return len(gone)


def lift_sleeves(o):
    """Tripo drew the dresses with the sleeves hanging, her arms are straight out (T): turn each sleeve up about the
    shoulder by the angle between them, fading out towards the body and down the side."""
    sh, hand = joint('upperarm_l'), joint('hand_l')
    arm_down = math.atan2(sh.z - hand.z, hand.x - sh.x)
    sleeve = [v.co for v in o.data.vertices if abs(v.co.x) > sh.x + 0.03 and v.co.z > sh.z - 0.15]
    if not sleeve:
        return 0.0
    c = sum((Vector((abs(p.x), 0, p.z)) for p in sleeve), Vector()) / len(sleeve)
    theta = math.atan2(sh.z - c.z, c.x - sh.x) - arm_down
    for v in o.data.vertices:
        p = v.co
        side = 1 if p.x > 0 else -1
        w = smooth((abs(p.x) - sh.x + 0.01) / 0.04) * smooth((p.z - sh.z + SLEEVE_LOW) / 0.05)
        if w <= 0:
            continue
        a, dx, dz = w * theta, abs(p.x) - sh.x, p.z - sh.z
        v.co = Vector((side * (sh.x + dx * math.cos(a) - dz * math.sin(a)), p.y, sh.z + dx * math.sin(a) + dz * math.cos(a)))
    return math.degrees(theta)


def decimate(o, tris):
    o.data.calc_loop_triangles()
    n = len(o.data.loop_triangles)
    if tris and n > tris:
        bpy.context.view_layer.objects.active = o
        d = o.modifiers.new('Decimate', 'DECIMATE')
        d.ratio = tris / n
        d.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=d.name)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


def groups(o):
    for b in arm.data.bones:
        if o.vertex_groups.get(b.name) is None:
            o.vertex_groups.new(name=b.name)


def put(o, v, w):
    vg = o.vertex_groups
    for g in list(v.groups):
        vg[g.group].remove([v.index])
    t = sum(w.values()) or 1
    for n, x in w.items():
        if x > 1e-4:
            vg[n].add([v.index], x / t, 'REPLACE')


def weigh_dress(o):
    """Above the hips the body's weights under each vertex (its torso and arms), the skirt as fit.py hangs hers:
    from the pelvis with a share of both thighs growing to the hem, split smoothly across."""
    groups(o)
    bpy.context.view_layer.objects.active = o
    dt = o.modifiers.new('Weights', 'DATA_TRANSFER')
    dt.object = body
    dt.use_vert_data = True
    dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'
    dt.layers_vgroup_select_src = 'ALL'
    dt.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.modifier_apply(modifier=dt.name)
    hip = joint('thigh_l').z
    leg_x = joint('thigh_l').x
    low = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices:
        p = v.co
        if p.z >= hip + 0.02:
            continue
        d = max(0.0, min(1.0, (hip - p.z) / max(hip - low, 1e-3)))
        share = 0.6 * d
        t = smooth(0.5 + p.x / (4 * leg_x))
        put(o, v, {'pelvis': 1 - share, 'thigh_l': share * t, 'thigh_r': share * (1 - t)})
    return round(low, 3)


def weigh_head(o):
    groups(o)
    for v in o.data.vertices:
        put(o, v, {'Head': 1.0})


own_hair = bounds(points_of(OWN_HAIR))
own_dress = bounds(points_of(OWN_DRESS))
parts = []   # (object, part number, its texture's pixels, cell)
report['parts'] = []
for i, c in enumerate(CONF['dresses']):
    o = load(SRC / c['file'], c.get('turn', 0))
    r = {'part': 10 + i, 'id': c['id'], 'scale': round(fit(o, own_dress, c), 4)}
    r['sleeves_deg'] = round(lift_sleeves(o), 1)
    decimate(o, c.get('tris', TRIS))
    r['hem_m'] = weigh_dress(o)
    parts.append((o, 10 + i, c))
    report['parts'].append(r)
for i, c in enumerate(CONF['hair']):
    o = load(SRC / c['file'], c.get('turn', 0))
    r = {'part': 30 + i, 'id': c['id'], 'scale': round(fit(o, own_hair, c), 4)}
    r['plate_triangles'] = cut_plate(o) if c.get('plate', True) else 0
    decimate(o, c.get('tris', TRIS))
    weigh_head(o)
    parts.append((o, 30 + i, c))
    report['parts'].append(r)

# the scalp: Tripo's head has no skin under her hair, so a hairstyle hiding her own hair leaves the head open where it
# does not reach (the face opening, between the fringe and the brows); a copy of her own hair closes it, in the
# hairstyle's colour, drawn with any other hairstyle: a smooth cap - each vertex of it comes onto the ellipsoid of
# parts.json shrunk by SCALP_SHRINK (but the nape's), and no farther from the middle of the head than the inside of the
# nearest hairstyle along that line, less SCALP_GAP; then it is decimated. Her own fringe kept its shape over her
# forehead before (only the vertices outside the ellipsoid came onto it), and under a hairstyle with another fringe it
# showed at the brow (the customer 2026-12-14: «проступает другая прическа под новой»); the shrunk cap is behind her
# forehead's skin.
scalp = body.copy()
scalp.data = body.data.copy()
bpy.context.scene.collection.objects.link(scalp)
scalp.modifiers.clear()
bm = bmesh.new()
bm.from_mesh(scalp.data)
pl = bm.faces.layers.int['part']
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[pl] != OWN_HAIR], context='FACES')
for f in bm.faces:
    f[pl] = SCALP
bm.to_mesh(scalp.data)
bm.free()
sc = CONF['scalp']
cen, rad = Vector(sc['centre']), Vector(sc['radii'])
trees = [BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()) for o, pid, c in parts if pid >= 30]
# and behind her face's skin: in front of it the cap hid a brow and the forehead under it
fb = bmesh.new()
fb.from_mesh(body.data)
fl = fb.faces.layers.int['part']
bmesh.ops.delete(fb, geom=[f for f in fb.faces if f[fl] != BODY_PART or (mw @ f.calc_center_median()).z < chin], context='FACES')
fb.transform(mw)
trees.append(BVHTree.FromBMesh(fb))
fb.free()
inv = mw.inverted()
for v in scalp.data.vertices:
    p = mw @ v.co
    d = p - cen
    # the nape stays where her hair hangs (the ellipsoid would lift it off the neck)
    nape = p.z < chin + NAPE_KEEP
    e = 1.0 if nape else Vector((d.x / rad.x, d.y / rad.y, d.z / rad.z)).length / SCALP_SHRINK
    r = d.length / e
    n = d.normalized()
    # the nape is not drawn in to a hairstyle along the line: that line meets the braids' lower edge, and the neck
    # between them and her collar was open (the customer 2026-12-14: «косички ... сзади»)
    for t in ([] if nape else trees):
        hit = t.ray_cast(cen, n, r + 1.0)
        if hit[0] is not None:
            r = min(r, hit[3] - SCALP_GAP)
    v.co = inv @ (cen + n * max(r, 0.0))
decimate(scalp, sc.get('tris', 1500))
# its front is skin: there it closes the head between a hairstyle's fringe and the brows, and the edge of her own
# fringe it was cut from must not show as another hairdo's (the customer 2026-12-14); the body's part, one texel of
# her forehead, so it takes the skin's tint
bm = bmesh.new()
bm.from_mesh(scalp.data)
pl, uvl = bm.faces.layers.int['part'], bm.loops.layers.uv.active
smw = scalp.matrix_world
front = 0
for f in bm.faces:
    c = smw @ f.calc_center_median()
    if c.y < SCALP_FRONT and c.z > chin + NAPE_KEEP:
        f[pl] = BODY_PART
        front += 1
        for lp in f.loops:
            lp[uvl].uv = FOREHEAD_UV
# a vertex of one part only (the game reads the part by vertex): the skin split off the cap, at a corner too
bmesh.ops.split(bm, geom=[f for f in bm.faces if f[pl] == BODY_PART], use_only_faces=False)
bm.to_mesh(scalp.data)
bm.free()
# lit as her forehead: the cap faces up there and took the sky's grey light
pa = scalp.data.attributes['part'].data
fwd = (smw.inverted().to_3x3() @ FOREHEAD_N).normalized()
scalp.data.normals_split_custom_set([tuple(fwd) if pa[p.index].value == BODY_PART else tuple(scalp.data.corner_normals[li].vector)
                                     for p in scalp.data.polygons for li in p.loop_indices])
report['scalp_front_tris'] = front
weigh_head(scalp)

# 3. the atlas: the body in one quarter at the game's size of her texture now, the dresses in cells of a quarter of
# that, the hairstyles in the last quarter; a gutter round each cell (mipmaps)
A = CONF['atlas']
Q = A // 2
cells = {BODY_PART: (0, Q, Q, Q)}
dress_cells = [(Q + x * Q // 2, Q + y * Q // 2) for y in (1, 0) for x in (0, 1)] + \
              [(x * Q // 2, y * Q // 2) for y in (1, 0) for x in (0, 1)]
hair_h = Q // 3
hair_cells = [(Q + x * Q // 2, Q - (y + 1) * hair_h) for y in range(3) for x in (0, 1)]
for o, pid, c in parts:
    x, y = (dress_cells if pid < 30 else hair_cells)[pid - (10 if pid < 30 else 30)]
    cells[pid] = (x, y, Q // 2, Q // 2 if pid < 30 else hair_h)
atlas = np.zeros((A, A, 4), np.float32)
atlas[..., 3] = 1


def paste(im, cell):
    x, y, w, h = cell
    cp = im.copy()
    cp.scale(w, h)
    px = np.empty(w * h * 4, np.float32)
    cp.pixels.foreach_get(px)
    atlas[y:y + h, x:x + w] = px.reshape(h, w, 4)
    bpy.data.images.remove(cp)


def remap(o, cell):
    x, y, w, h = cell
    for d in o.data.uv_layers.active.data:
        u, v = d.uv
        d.uv = ((x + GUTTER + (u % 1.0) * (w - 2 * GUTTER)) / A, (y + GUTTER + (v % 1.0) * (h - 2 * GUTTER)) / A)


paste(img, cells[BODY_PART])
for o, pid, c in parts:
    paste(texture(o)[0], cells[pid])
remap(body, cells[BODY_PART])
remap(scalp, cells[BODY_PART])
mat = body.active_material
for o, pid, c in parts:
    remap(o, cells[pid])
    o.data.uv_layers.active.name = body.data.uv_layers.active.name
    o.data.materials.clear()
    o.data.materials.append(mat)
    a = o.data.attributes.new('part', 'INT', 'FACE')
    for d in a.data:
        d.value = pid
im = bpy.data.images.new('T_HeroNew_BaseColor', A, A)
im.pixels.foreach_set(atlas.ravel())
im.file_format = 'JPEG'
next(n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE').image = im

# 4. one mesh: the parts joined to the body (one material, one UV map), `_part` on every vertex
bpy.ops.object.select_all(action='DESELECT')
for o, pid, c in parts:
    o.select_set(True)
scalp.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
fa = body.data.attributes['part'].data
vp = [0] * len(body.data.vertices)
for i, p in enumerate(body.data.polygons):
    for v in p.vertices:
        vp[v] = fa[i].value
pa = body.data.attributes.new('_part', 'FLOAT', 'POINT')
pa.data.foreach_set('value', [float(x) for x in vp])
body.data.attributes.remove(body.data.attributes['part'])
table = [{'part': BODY_PART, 'id': 'body'}, {'part': OWN_HAIR, 'id': 'own-hair'}, {'part': OWN_DRESS, 'id': 'own-dress'},
         {'part': SCALP, 'id': 'scalp'}]
table += [{'part': r['part'], 'id': r['id']} for r in report['parts']]
body.data['parts'] = json.dumps(table)
body.data.calc_loop_triangles()
tri = {}
for t in body.data.loop_triangles:
    k = vp[t.vertices[0]]
    tri[k] = tri.get(k, 0) + 1
for r in report['parts']:
    r['triangles'] = tri.get(r['part'], 0)
report['triangles'] = {'body': tri.get(BODY_PART, 0), 'own_hair': tri.get(OWN_HAIR, 0), 'own_dress': tri.get(OWN_DRESS, 0),
                       'scalp': tri.get(SCALP, 0),
                       'all': len(body.data.loop_triangles)}

# 5. export
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
body.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT), use_selection=True, export_animations=False, export_skins=True,
                          export_attributes=True, export_extras=True, export_image_format='JPEG',
                          export_jpeg_quality=92)
report['file_kb'] = OUT.stat().st_size // 1024
OUT.with_suffix('.parts.json').write_text(json.dumps(report, indent=1) + '\n')
print('REPORT', json.dumps(report))
