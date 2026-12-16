"""New heroine (?hero=new): her season things (winter, autumn) as one lazy skinned mesh on her skeleton, hero-season.

The game glues this mesh to hers when the pack loads (src/game/hero-season.ts): its vertices go at the end of her
geometry, so she is still drawn in one call; the parts are swapped by her index like the dresses (`_part`); the things
are coloured from this file's own atlas by a second sampler of her material.

Parts (`_part`):
- 50 + i the things of season.json: the hat, the scarf, the mittens, the boots, the jacket, the raincoat, the wellies,
  the umbrella (their texture: this file's atlas);
- 70 a smooth cap of hair shown under the hat in place of her hair, any hairdo and the scalp (season.json
  under_hat.common; cut copies of her hairdos came out ragged - the lead, 2026-12-11); its texture is HER atlas (the
  texels of her own hair, taken from the nearest of them), the shader picks it by the part.

Run from the repository root (Blender 4.x or later):
  blender -b --factory-startup --python tools/hero/season.py -- models-src/hero-new/child.glb <out.glb>
  node tools/hero/name_texture.mjs <out.glb> models-src/hero-season/season.glb T_HeroSeason_BaseColor && npm run assets
- the raw Tripo things: season.json `src` (NOT in the repository); her clips: models-src/hero/anims.glb (Idle);
- <out>.season.json next to it: the report.
Fitting, all in her rest pose (T; UAL looks along -Y, her left is +X), each thing turned to face -Y first:
- head (a hat; none now - the hat is our own helmet, `helmet`): its width to `width`, its lower edge at `bottom`, on Head;
- neck (the scarf): its width to `width`, its top at `top`, the body's weights under it;
- hands (the mittens): the cord under `cord` of the height cut off, the pair split, each turned along its arm, its
  length `length` from the wrist (`wrist`), on hand_l / hand_r;
- feet (the boots, the wellies): the pair split, each scaled to her foot (its length × k), its sole on her sole, the
  body's weights under it (foot, calf), of its own side only;
- neck (the scarf): the weights of her body but its arms (its ends hang over her belly);
- coat (the jacket, the raincoat): scaled to her own dress × k; its sleeves hang, her arms are straight out - so her arms
  are posed down as the sleeves hang (`arm_down`, else measured), the coat takes the weights there (the sleeves from her
  arms alone, the rest from her body but its arms, parted by the angle under her shoulder: `sleeve_spread`), and is
  carried back to her rest pose by them (inverse skinning); the skirt by the dress's rule. In the rest pose its sleeves
  are webbed to its sides; posed (Idle, walking) the web folds as the coat was made. The game hides her dress under it;
- hand (the umbrella): its canopy `width` wide, upright in her LEFT hand as Idle holds it (the arm down): placed there
  and moved back by the hand's turn from the rest pose to Idle, so the skin brings it upright again.
"""
import random
import tempfile
import bpy, bmesh, json, math, sys
import numpy as np
import mathutils.kdtree
from pathlib import Path
from mathutils import Matrix, Quaternion, Vector

ROOT = Path(__file__).resolve().parents[2]
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(ARGS) != 2:
    sys.exit(__doc__)
HER, OUT = Path(ARGS[0]).resolve(), Path(ARGS[1]).resolve()
CONF = json.loads((ROOT / 'tools' / 'hero' / 'season.json').read_text())
SRC = Path(CONF['src']).expanduser()
GUTTER = 4
report = {'parts': []}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(HER))
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
her = next(o for o in bpy.data.objects if o.type == 'MESH')
PART = next(a.name for a in her.data.attributes if a.name.lower() == '_part')
mw = her.matrix_world


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def joint(name):
    return arm.matrix_world @ arm.data.bones[name].head_local


def part_of(o):
    a = o.data.attributes[PART].data
    return [round(a[v.index].value) for v in o.data.vertices]


def points(o, keep):
    p = part_of(o)
    return [o.matrix_world @ v.co for v in o.data.vertices if keep(p[v.index], o.matrix_world @ v.co)]


def bounds(ps):
    return (Vector([min(p[k] for p in ps) for k in range(3)]), Vector([max(p[k] for p in ps) for k in range(3)]))


def load(path, turn=-90):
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


def vbounds(o):
    return bounds([v.co for v in o.data.vertices])


def move(o, m):
    o.data.transform(m)


def texture(o):
    return next(n.image for n in o.active_material.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image)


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
    # outward, every face: the generated models turn some inward, and the game draws front faces only
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


def delete_faces(o, gone):
    """Deletes the faces for which gone(centre, face) holds; returns how many went."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    out = [f for f in bm.faces if gone(f.calc_center_median(), f)]
    bmesh.ops.delete(bm, geom=out, context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    return len(out)


def split(o):
    """The pair split by the side: the object keeps the one of greater x (her left), a copy the other. The faces go in
    two by their centres on the ground plan (two means): a pair may stand one ahead of the other and overlap across,
    where no plane x = const parts it."""
    # a pair that is two whole shells (the wellies: each boot closed, one standing ahead of the other) is parted by its
    # shells, not by the means of the faces' places - those cut a piece of the toe off one boot and gave it to the other
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    seen, shells = set(), []
    for f in bm.faces:
        if f in seen:
            continue
        stack, shell = [f], []
        seen.add(f)
        while stack:
            g = stack.pop()
            shell.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen:
                        seen.add(h)
                        stack.append(h)
        shells.append(shell)
    shells = [sh for sh in shells if len(sh) > 50]   # specks of the model are not a boot
    if len(shells) == 2:
        mx = [sum(f.calc_center_median().x for f in sh) / len(sh) for sh in shells]
        left = shells[0] if mx[0] > mx[1] else shells[1]
        keep = {f.index for f in left}
        bm.to_mesh(o.data)   # the welded mesh, its faces in the order the shells were found in
        bm.free()
        o.data.calc_loop_triangles()
        r = o.copy()
        r.data = o.data.copy()
        bpy.context.scene.collection.objects.link(r)
        delete_faces(o, lambda c, f: f.index not in keep)
        delete_faces(r, lambda c, f: f.index in keep)
        return o, r
    bm.free()
    o.data.calc_loop_triangles()
    cs = np.array([(f.center.x, f.center.y) for f in o.data.polygons])
    m = np.array([cs[cs[:, 0] > np.median(cs[:, 0])].mean(0), cs[cs[:, 0] <= np.median(cs[:, 0])].mean(0)])
    for _ in range(20):
        lab = np.argmin(((cs[:, None, :] - m[None]) ** 2).sum(-1), 1)
        m = np.array([cs[lab == k].mean(0) for k in (0, 1)])
    left = 0 if m[0][0] > m[1][0] else 1
    mine = set(np.nonzero(lab == left)[0].tolist())
    r = o.copy()
    r.data = o.data.copy()
    bpy.context.scene.collection.objects.link(r)
    delete_faces(o, lambda c, f: f.index not in mine)
    delete_faces(r, lambda c, f: f.index in mine)
    return o, r


def groups(o):
    for b in arm.data.bones:
        if o.vertex_groups.get(b.name) is None:
            o.vertex_groups.new(name=b.name)


def put(o, v, w):
    vg = o.vertex_groups
    for gi in [g.group for g in v.groups]:   # the indices first: removing one shifts the vertex's list
        vg[gi].remove([v.index])
    t = sum(w.values()) or 1
    for n, x in w.items():
        if x > 1e-4:
            vg[n].add([v.index], x / t, 'REPLACE')


def rigid(o, bone):
    groups(o)
    for v in o.data.vertices:
        put(o, v, {bone: 1.0})


def transfer(o, src=None):
    groups(o)
    bpy.context.view_layer.objects.active = o
    dt = o.modifiers.new('Weights', 'DATA_TRANSFER')
    dt.object = src or body_only
    dt.use_vert_data = True
    dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'
    dt.layers_vgroup_select_src = 'ALL'
    dt.layers_vgroup_select_dst = 'NAME'
    bpy.ops.object.modifier_apply(modifier=dt.name)


def one_side(o, side):
    """A thing of one side (a boot): its weights on the other side's bones moved to the same bones of its own side - its
    inner faces lie as near her other leg, and with her legs apart they would stretch across to it."""
    own, other = ('_l', '_r') if side > 0 else ('_r', '_l')
    names = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        w = {names[g.group]: g.weight for g in v.groups if g.weight > 0}
        keep = {}
        for n, x in w.items():   # the other side's bone becomes the same bone of its own side
            n = n[:-2] + own if n.endswith(other) and o.vertex_groups.get(n[:-2] + own) is not None else n
            keep[n] = keep.get(n, 0) + x
        if keep != w:
            put(o, v, keep)


def weigh_skirt(o):
    """The skirt of a coat as a dress's (parts.py weigh_dress): from the pelvis, a share of both thighs to the hem."""
    hip, leg_x = joint('thigh_l').z, joint('thigh_l').x
    low = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices:
        p = v.co
        if p.z >= hip + 0.02:
            continue
        share = 0.6 * max(0.0, min(1.0, (hip - p.z) / max(hip - low, 1e-3)))
        t = smooth(0.5 + p.x / (4 * leg_x))
        put(o, v, {'pelvis': 1 - share, 'thigh_l': share * t, 'thigh_r': share * (1 - t)})


def sleeve_angle(o, c):
    """How far the coat's sleeves hang under her straight arms (T), in degrees: from the shoulder to the middle of the
    sleeve - its vertices out of `sleeve_x` from the middle, above `sleeve_low` under the shoulder."""
    sh, hand = joint('upperarm_l'), joint('hand_l')
    arm_down = math.atan2(sh.z - hand.z, hand.x - sh.x)
    sleeve = [v.co for v in o.data.vertices if abs(v.co.x) > c['sleeve_x'] and v.co.z > sh.z - c['sleeve_low']]
    if not sleeve:
        return 0.0
    m = sum((Vector((abs(p.x), 0, p.z)) for p in sleeve), Vector()) / len(sleeve)
    return math.degrees(math.atan2(sh.z - m.z, m.x - sh.x) - arm_down)


def deform(o_arm):
    """Each bone's deformation in world space for the armature's current pose: {name: 4x4}."""
    mw, inv = o_arm.matrix_world, o_arm.matrix_world.inverted()
    return {pb.name: mw @ pb.matrix @ pb.bone.matrix_local.inverted() @ inv for pb in o_arm.pose.bones}


def pose_arms(deg):
    """Her upper arms turned down by `deg` about her forward axis at the shoulders (0: the rest pose)."""
    mw, inv = arm.matrix_world, arm.matrix_world.inverted()
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    for name, side in (('upperarm_l', 1), ('upperarm_r', -1)):
        pb = arm.pose.bones[name]
        sh = joint(name)
        turn = Matrix.Translation(sh) @ Matrix.Rotation(math.radians(deg) * side, 4, 'Y') @ Matrix.Translation(-sh)
        pb.matrix = inv @ turn @ mw @ pb.matrix
        bpy.context.view_layer.update()


ARM_BONES = ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky')
is_arm = lambda name: name.lower().startswith(ARM_BONES)


def posed_body(arms):
    """Her body as the armature stands now, an object with her vertex groups (the weights under a posed thing): its arms
    alone (`arms`) or all of it but its arms - each vertex by the bone it hangs on most."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(body_only.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o = bpy.data.objects.new('BodyPosed', me)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = body_only.matrix_world.copy()
    for g in body_only.vertex_groups:
        o.vertex_groups.new(name=g.name)
    names = {g.index: g.name for g in o.vertex_groups}
    gone = [v for v in me.vertices if (is_arm(names[max(v.groups, key=lambda g: g.weight).group]) if len(v.groups) else False) != arms]
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[v.index] for v in gone], context='VERTS')
    bm.to_mesh(me)
    bm.free()
    return o


def weights_of(o):
    names = {g.index: g.name for g in o.vertex_groups}
    return [{names[g.group]: g.weight for g in v.groups if g.weight > 0} for v in o.data.vertices]


def coat_weights(o, c):
    """The coat's weights in the posed arms: its sleeves - out of `sleeve_x` from the middle, above `sleeve_low` under
    the shoulder, blended over a few cm - from her arms alone, the rest from her body but its arms (the coat's sides lie
    near her lowered arms, and its hood near her shoulders: never theirs)."""
    torso, arms = posed_body(False), posed_body(True)
    transfer(o, torso)
    wt = weights_of(o)
    transfer(o, arms)
    wa = weights_of(o)
    for b in (torso, arms):
        bpy.data.objects.remove(b)
    sh = joint('upperarm_l')
    cut = c['_deg'] + c.get('sleeve_spread', 10)
    for v, t, a in zip(o.data.vertices, wt, wa):
        p = v.co   # the rest-pose coat, as it hangs: a sleeve's vertex lies within `cut` degrees under her shoulder's level
        dx, dz = abs(p.x) - sh.x, sh.z - p.z
        down = math.degrees(math.atan2(dz, dx)) if dx > 0 else 90.0
        k = smooth((cut - down) / 6) * smooth(dx / 0.03)
        w = {n: x * (1 - k) for n, x in t.items()}
        for n, x in a.items():
            w[n] = w.get(n, 0) + x * k
        put(o, v, w)


def unskin(o, d):
    """The thing's vertices, weighted on the posed body, carried back to the rest pose: each by the inverse of its
    blend of the bones' deformations `d` (deform() in that pose)."""
    names = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        m = Matrix(((0, 0, 0, 0),) * 4)
        t = 0.0
        for g in v.groups:
            if g.weight > 0:
                m = m + d[names[g.group]] * g.weight
                t += g.weight
        if t > 0:
            v.co = (m * (1 / t)).inverted_safe() @ v.co


def lift_sleeves(o, c):
    """As parts.py: the sleeves hang, her arms are straight out (T): each sleeve - out of `sleeve_x` from the middle,
    above `sleeve_low` under the shoulder - turned up about the shoulder."""
    sh, hand = joint('upperarm_l'), joint('hand_l')
    arm_down = math.atan2(sh.z - hand.z, hand.x - sh.x)
    sx, low = c['sleeve_x'], c['sleeve_low']
    sleeve = [v.co for v in o.data.vertices if abs(v.co.x) > sx and v.co.z > sh.z - low]
    if not sleeve:
        return 0.0
    c = sum((Vector((abs(p.x), 0, p.z)) for p in sleeve), Vector()) / len(sleeve)
    theta = math.atan2(sh.z - c.z, c.x - sh.x) - arm_down
    for v in o.data.vertices:
        p = v.co
        side = 1 if p.x > 0 else -1
        w = smooth((abs(p.x) - sx + 0.02) / 0.04) * smooth((p.z - sh.z + low) / 0.05)
        if w <= 0:
            continue
        a, dx, dz = w * theta, abs(p.x) - sh.x, p.z - sh.z
        v.co = Vector((side * (sh.x + dx * math.cos(a) - dz * math.sin(a)), p.y, sh.z + dx * math.sin(a) + dz * math.cos(a)))
    return math.degrees(theta)


# her body alone (part 0), for the weights under a thing: not her dress or hair
body_only = her.copy()
body_only.data = her.data.copy()
bpy.context.scene.collection.objects.link(body_only)
pa = body_only.data.attributes[PART].data
bm = bmesh.new()
bm.from_mesh(body_only.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if round(pa[v.index].value) != 0], context='VERTS')
bm.to_mesh(body_only.data)
bm.free()

own_dress = bounds(points(her, lambda p, c: p == 2))
own_hair = bounds(points(her, lambda p, c: p == 1))

# her hand's turn from the rest pose to the first frame of Idle (for the umbrella). anims.glb has no armature (its
# bones import as empties), so the pose is walked here from the glTF itself, as the game plays it: her nodes'
# translations, the clip's rotations (the pelvis's translation is the game's to scale and is not needed for a hand)
def glb(path):
    b = Path(path).read_bytes()
    n = int.from_bytes(b[12:16], 'little')
    return json.loads(b[20:20 + n]), b[20 + n + 8:]


def accessor(j, bin_, i):
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
    return np.frombuffer(bin_, dt, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], k)


def world_of(j, name, rot):
    """The glTF world matrix of node `name`: each node's translation and scale, its rotation from `rot` by name
    (else its own)."""
    parent = {c: i for i, nd in enumerate(j['nodes']) for c in nd.get('children', [])}
    i = next(i for i, nd in enumerate(j['nodes']) if nd.get('name') == name)
    m = Matrix.Identity(4)
    while i is not None:
        nd = j['nodes'][i]
        q = rot.get(nd.get('name'), nd.get('rotation', [0, 0, 0, 1]))
        local = Matrix.Translation(Vector(nd.get('translation', [0, 0, 0]))) @ \
            Quaternion((q[3], q[0], q[1], q[2])).to_matrix().to_4x4() @ \
            Matrix.Diagonal(Vector(nd.get('scale', [1, 1, 1]) + [1]))
        m = local @ m
        i = parent.get(i)
    return m


hj, _ = glb(HER)
aj, ab = glb(ROOT / 'models-src' / 'hero' / 'anims.glb')
clip = next(a for a in aj['animations'] if a['name'].lower().startswith('idle'))
idle_rot = {}
for ch in clip['channels']:
    if ch['target']['path'] == 'rotation':
        out = accessor(aj, ab, clip['samplers'][ch['sampler']]['output'])
        idle_rot[aj['nodes'][ch['target']['node']]['name']] = [float(x) for x in out[0]]
Y_UP = Matrix.Rotation(math.radians(90), 4, 'X')   # glTF (Y up) to Blender (Z up), as the importer turns her
hand_rest = Y_UP @ world_of(hj, 'hand_l', {}) @ Y_UP.inverted()
hand_idle = Y_UP @ world_of(hj, 'hand_l', idle_rot) @ Y_UP.inverted()
report['idle_hand_turn_deg'] = round(math.degrees((hand_rest.inverted() @ hand_idle).to_quaternion().angle), 1)


def hexc(h):
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def lin(c):
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def tube(bm, path, r, segs=8, closed=False):
    rings = []
    n = len(path)
    for i, p in enumerate(path):
        a = path[(i + 1) % n] if closed or i + 1 < n else p
        b = path[i - 1] if closed or i > 0 else p
        t = (a - b).normalized()
        side = t.cross(Vector((0, 0, 1)))
        if side.length < 1e-6:
            side = t.cross(Vector((0, 1, 0)))
        side.normalize()
        up = side.cross(t).normalized()
        rings.append([bm.verts.new(p + (side * math.cos(2 * math.pi * k / segs) + up * math.sin(2 * math.pi * k / segs)) * r) for k in range(segs)])
    for i in range(n if closed else n - 1):
        r0, r1 = rings[i], rings[(i + 1) % n]
        for k in range(segs):
            bm.faces.new((r0[k], r0[(k + 1) % segs], r1[(k + 1) % segs], r1[k]))
    if not closed:
        for ring, rev in ((rings[0], True), (rings[-1], False)):
            c = bm.verts.new(sum((v.co for v in ring), Vector()) / segs)
            for k in range(segs):
                f = (ring[k], ring[(k + 1) % segs], c) if not rev else (ring[(k + 1) % segs], ring[k], c)
                bm.faces.new(f)


# The winter helmet (the customer 2026-12-11: «зимню шапку-шлем з бумбонами» in place of the hat): a knitted hood of our
# own shapes - over her head, ears, nape and neck down to her shoulders, her face open in an oval (the fringe of the cap
# of hair below its brow), a knitted roll round the face and round the foot, two pompoms (`poms`: `top` - on the crown,
# like ears; `ties` - one at the end of each tie from below the ears). Its shape is the hull of what it covers, seen
# from the middle of her head: her face and ears, her neck and the tops of her shoulders, the cap of hair under it (the
# ellipsoid of the hat's box, as under_hat builds it: her body has no back of the head), smoothed and stood off by
# `thick`. Its knit is a picture of its own (stripes of the scarf's colours, the stitches drawn), its rolls ribbed.
HAT_BOX = None


def knit_image(c):
    n = 512
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    px = np.ones((n, n, 4), np.float32)
    cols = [hexc(h) for h in c['stripes']]   # the picture is read as sRGB: the colours as they are
    # the body of the knit (v 0.25..1 of the picture): bands of the stripes, the stitches as rows of V-shaped loops
    band = np.clip(((y - n / 4) / (3 * n / 4) * c['bands']).astype(int), 0, c['bands'] - 1) % len(cols)   # the last row too: no ring of the next stripe at the crown
    base = np.array(cols, np.float32)[band]
    cx, cy = (x % 16) / 16 - 0.5, (y % 12) / 12
    loop = np.exp(-((np.abs(cx) - 0.22 - (cy - 0.5) * 0.18) ** 2) / 0.012)
    shade = 0.78 + 0.26 * loop
    # towards the crown, where the rows meet in one point, the stitches fade into the plain knit by degrees (a plain
    # disc there showed as a patch, the stitches pinched into a star)
    fade = np.clip((y - n * 0.8) / (n * 0.17), 0, 1)
    shade = shade * (1 - fade) + 0.9 * fade
    # the rolls (v 0..0.25, u 0..0.5): ribs of the first stripe's colour; the pompoms (u 0.5..1): fluff of their own
    rib = 0.8 + 0.25 * np.exp(-(((x % 10) / 10 - 0.5) ** 2) / 0.03)
    rng = np.random.default_rng(7)
    fluff = 0.82 + 0.22 * rng.random((n, n)).astype(np.float32)
    low = y < n / 4
    shade = np.where(low, np.where(x < n / 2, rib, fluff), shade)
    base = np.where(low[..., None], np.where((x < n / 2)[..., None], np.array(hexc(c['roll']), np.float32),
                                                np.array(hexc(c['pompom']), np.float32)), base)
    px[..., :3] = np.clip(base * shade[..., None], 0, 1)
    img = bpy.data.images.new('helmet_knit', n, n)
    img.pixels.foreach_set(px.ravel())
    path = str(Path(tempfile.gettempdir()) / 'helmet_knit.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    return bpy.data.images.load(path)


def tubeobj(name, path, r, uv, closed=True):
    bm = bmesh.new()
    tube(bm, path, r, 10, closed=closed)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m = bpy.data.meshes.new(name)
    bm.to_mesh(m)
    bm.free()
    ob = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(ob)
    m.uv_layers.new(name='UVMap')
    n = len(m.uv_layers.active.data)
    for k, d in enumerate(m.uv_layers.active.data):
        d.uv = uv(k, n)
    m.shade_smooth()
    return ob


# the pompoms: lumpy spheres of the fluff
def pompom(at, r):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation(at))
    rng = random.Random(int(at.x * 1000) + 3)
    for v in bm.verts:
        v.co = at + (v.co - at) * (1 + 0.12 * (rng.random() - 0.5))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m = bpy.data.meshes.new('pompom')
    bm.to_mesh(m)
    bm.free()
    ob = bpy.data.objects.new('pompom', m)
    bpy.context.scene.collection.objects.link(ob)
    m.uv_layers.new(name='UVMap')
    rng2 = random.Random(5)
    for d in m.uv_layers.active.data:
        d.uv = (0.55 + 0.4 * rng2.random(), 0.02 + 0.2 * rng2.random())
    m.shade_smooth()
    return ob


def helmet(c):
    global HAT_BOX
    # the box of the hat it replaced (the cap of hair under it is built on that box, as it was): its numbers, the
    # generated hat itself is gone (the customer 2026-12-11: «шапка нет»)
    HAT_BOX = (Vector(c['box'][0]), Vector(c['box'][1]))
    U = CONF['under_hat']
    hl, hh = HAT_BOX
    uc = Vector(((hl.x + hh.x) / 2, (hl.y + hh.y) / 2 + U.get('dy', 0.0), hl.z))
    urx, ury, urz = (hh.x - hl.x) / 2 * U['kx'], (hh.y - hl.y) / 2 * U['ky'], (hh.z - hl.z) * U['ky']
    neck = joint('neck_01')
    foot = neck.z - c['foot']
    cover = points(her, lambda q, p: q == 0 and p.z > foot and (p.z > neck.z + 0.04 or abs(p.x) < c['shoulders']))
    for i in range(48):   # the cap of hair: its ellipsoid above the hat's edge and down to the nape behind
        t = 2 * math.pi * i / 48
        for j in range(13):
            e = math.pi / 2 * j / 12
            cover.append(Vector((uc.x + urx * math.cos(e) * math.sin(t), uc.y - ury * math.cos(e) * math.cos(t), uc.z + min(urz, c['crown'] - uc.z) * math.sin(e))))
        if math.cos(t) < 0.3:   # the back and the sides go down to the nape
            for j in range(1, 6):
                cover.append(Vector((uc.x + urx * (1 - 0.06 * j) * math.sin(t), uc.y - ury * (1 - 0.06 * j) * math.cos(t), uc.z - U['back'] * j / 5)))
    C = Vector((0, uc.y + c.get('cy', 0), c['centre']))
    SEG, RU, RL = c['segments'], c['rows'][0], c['rows'][1]
    # the hull: above her middle, rays from it (elevation from the crown down to level); below it, level rays from
    # her axis at each height down to the foot (her neck, the nape) - for each the farthest point near the ray
    P = np.array([tuple(p) for p in cover])
    rows = []   # (origin, [directions])
    for j in range(RU + 1):
        e = math.radians(90 * (1 - j / RU))
        rows.append((C.copy(), [Vector((math.cos(e) * math.sin(2 * math.pi * i / SEG), -math.cos(e) * math.cos(2 * math.pi * i / SEG), math.sin(e))) for i in range(SEG)]))
    for k in range(1, RL + 1):
        z = C.z - (C.z - foot) * k / RL
        rows.append((Vector((0, C.y, z)), [Vector((math.sin(2 * math.pi * i / SEG), -math.cos(2 * math.pi * i / SEG), 0)) for i in range(SEG)]))
    cone = math.cos(math.radians(c['cone']))
    dz = (C.z - foot) / RL
    R = np.zeros((len(rows), SEG))
    for j, (O, ds) in enumerate(rows):
        Q = P - np.array(tuple(O))
        if j > RU:
            Q = Q[np.abs(Q[:, 2]) < dz]
            Q = Q * np.array([1, 1, 0])
        n = np.linalg.norm(Q, axis=1)
        ok = n > 1e-6
        Q, n = Q[ok], n[ok]
        for i, d in enumerate(ds):
            dd = np.array(tuple(d))
            near = (Q @ dd) / n > cone
            R[j, i] = (Q[near] @ dd).max() if near.any() else 0
    R[0, :] = 0
    for _ in range(60):
        if (R[1:] > 0).all():
            break
        m = R == 0
        nb = np.stack([np.roll(R, 1, 1), np.roll(R, -1, 1), np.vstack([R[:1], R[:-1]]), np.vstack([R[1:], R[-1:]])])
        cnt = (nb > 0).sum(0)
        R = np.where(m & (cnt > 0), np.where(nb > 0, nb, 0).sum(0) / np.maximum(cnt, 1), R)
    R[0, :] = R[1, :].mean() * 0.25
    def sm(A):
        return (np.roll(A, 1, 1) + np.roll(A, -1, 1) + np.vstack([A[:1], A[:-1]]) + np.vstack([A[1:], A[-1:]]) + 4 * A) / 8
    for _ in range(c['smooth']):
        R = np.maximum(R, sm(R))
        R = sm(R)
    # under the ears the hood narrows to her neck in a slope, not a shelf: the lower rows smoothed down their columns
    t0 = RU + max(1, round((C.z - c['taper_from']) / dz))   # from below her ears down
    for _ in range(c['taper']):
        L = R.copy()
        L[t0:-1] = (R[t0 - 1:-2] + 2 * R[t0:-1] + R[t0 + 1:]) / 4
        L[-1] = (R[-2] + R[-1]) / 2
        R = L
    # and from there to the foot it closes in on her neck: the neck's own hull (+ `neck_room`) at the foot
    ring = [p for p in points(her, lambda q, p: q == 0 and abs(p.z - neck.z) < 0.015 and abs(p.x) < 0.08)]
    ny = sum(p.y for p in ring) / len(ring)
    neck_r = max(math.hypot(p.x, p.y - ny) for p in ring) + c['neck_room']
    n_low = len(R) - t0
    for k in range(n_low):
        f = smooth(k / max(1, n_low - 1))
        O, ds = rows[t0 + k]
        # the ring's middle moves to her neck's: where a ray of the old middle reached, the new one reaches too
        old = [O + d * R[t0 + k, i] for i, d in enumerate(ds)]
        O2 = Vector((0, C.y + (ny - C.y) * f, O.z))
        rows[t0 + k] = (O2, ds)
        for i, d in enumerate(ds):
            R[t0 + k, i] = max(0.0, (old[i] - O2).dot(d)) * (1 - f) + neck_r * f
    # the crown: one point, the rows round it evened out towards it (their unevenness made a dimple at the point)
    for j in range(1, c['crown_rows'] + 1):
        w = 1 - (j - 1) / c['crown_rows']
        R[j] = R[j] * (1 - w) + R[j].mean() * w
    R[0, :] = R[1, :].mean()
    # the foot flares a little over her shoulders
    for k in range(c['flare_rows']):
        R[-1 - k] += c['flare'] * (1 - k / c['flare_rows']) ** 2
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    ROWS = len(rows) - 1
    grid = []
    for j in range(ROWS + 1):
        O, ds = rows[j]
        row = []
        for i in range(SEG + 1):
            row.append(bm.verts.new(O + ds[i % SEG] * (R[j, i % SEG] + c['thick'])))
        grid.append(row)
    bm.verts.ensure_lookup_table()
    # the face's oval (in front): faces whose middle is inside it are not made
    fc, fa, fb = Vector((0, 0, c['face'][0])), c['face'][1], c['face'][2]
    def in_face(p):
        return p.y < C.y - 0.02 and (p.x / fa) ** 2 + ((p.z - fc.z) / (fb if p.z < fc.z else c['face'][3])) ** 2 < 1
    faces, kept = [], []
    for j in range(ROWS):
        for i in range(SEG):
            q = (grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
            mid = sum((v.co for v in q), Vector()) / 4
            if in_face(mid) or len({v.co.to_tuple(5) for v in q}) < 3:
                continue
            f = bm.faces.new(q[::-1])
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))[::-1]):
                l[uvl].uv = (a / SEG, min(0.97, 1 - 0.75 * b / ROWS))   # off the cell's edge at the crown
            faces.append(f)
            kept.append((j, i))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    # the rolls: round the face's edge and round the foot - tubes along the boundary loops of the hood
    nbr = {}
    for e in bm.edges:
        if e.is_boundary:
            a_, b_ = e.verts
            nbr.setdefault(a_, []).append(b_)
            nbr.setdefault(b_, []).append(a_)
    loops = []
    seen = set()
    for v0 in nbr:
        if v0 in seen:
            continue
        chain, prev, v = [v0], None, v0
        seen.add(v0)
        while True:
            nxt = [u for u in nbr[v] if u is not prev and u not in seen]
            if not nxt:
                break
            prev, v = v, nxt[0]
            seen.add(v)
            chain.append(v)
        if len(chain) > 8:
            loops.append([u.co.copy() for u in chain])
    # its wrong side: the same faces turned inward a little inside it (`inner` out from her, under `thick`) - seen
    # through the face's opening and from below the foot, where the outside alone left the hood see-through (the
    # customer 2026-12-12); vertices of the same mesh, no call more; made after the rolls found the edges
    inner = [[bm.verts.new(rows[j][0] + rows[j][1][i % SEG] * (R[j, i % SEG] + c['inner'])) for i in range(SEG + 1)]
             for j in range(ROWS + 1)]
    for j, i in kept:
        q = (inner[j][i], inner[j][i + 1], inner[j + 1][i + 1], inner[j + 1][i])
        if len({v.co.to_tuple(5) for v in q}) < 3:
            continue
        f = bm.faces.new(q)
        for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
            l[uvl].uv = (a / SEG, min(0.97, 1 - 0.75 * b / ROWS))
    bmesh.ops.remove_doubles(bm, verts=[v for row in inner for v in row if v.is_valid], dist=1e-6)
    bmesh.ops.delete(bm, geom=[v for row in inner for v in row if v.is_valid and not v.link_faces], context='VERTS')
    me = bpy.data.meshes.new('Helmet')
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()   # a soft knit, not facets
    hood = bpy.data.objects.new('Helmet', me)
    bpy.context.scene.collection.objects.link(hood)
    out = [hood]
    for li, lp in enumerate(loops):
        # a smoothed copy of the loop, the roll a little out from the edge
        for _ in range(4):
            lp = [(lp[k - 1] + lp[k] * 2 + lp[(k + 1) % len(lp)]) / 4 for k in range(len(lp))]
        lp = [C + (p - C) * (1 + c['roll_r'] * 0.3 / (p - C).length) for p in lp]
        out.append(tubeobj(f'helmet-roll{li}', lp, c['roll_r'], lambda k, n: ((k % 40) / 40 * 0.5, 0.02 + 0.2 * ((k // 4) % 2))))
    def on_hood(t_deg, e_deg):
        # a point of the hood's outside: on a ray from her middle (e >= 0) or a level ray at a lower row (e < 0: -row)
        i = round(t_deg / 360 * SEG) % SEG
        j = round((90 - e_deg) / 90 * RU) if e_deg >= 0 else RU - round(e_deg)
        O, ds = rows[j]
        return O + ds[i] * (R[j, i] + c['thick'])
    poms = []
    if c['poms'] == 'top':
        for side in (1, -1):
            a = on_hood(side * c['top_at'][0], c['top_at'][1])
            poms.append(pompom(a + (a - C).normalized() * c['pom_r'] * 0.7, c['pom_r']))
    else:
        for side in (1, -1):
            a = on_hood(side * c['tie_at'][0], c['tie_at'][1])
            a = a + Vector((side, 0, 0)) * c['roll_r']
            b = a + Vector((side * c['tie'][0], c['tie'][1], -c['tie'][2]))
            mid = (a + b) / 2 + Vector((side * 0.012, -0.012, 0))   # a soft bow out
            path = [a.lerp(mid, k / 6) if k <= 6 else mid.lerp(b, (k - 6) / 6) for k in range(13)]
            out.append(tubeobj(f'helmet-tie{side}', path, c['tie_r'], lambda k, n: (0.1 + 0.3 * k / n, 0.1), closed=False))
            poms.append(pompom(b + Vector((0, 0, -c['tie_pom'] * 0.8)), c['tie_pom']))
    out += poms
    # weights: the head above the jaw, her neck below it, a blend between (her body's weights there pulled the foot
    # into her back in Idle)
    for ob in out:
        groups(ob)
        z0, z1 = c['blend']
        for v in ob.data.vertices:
            a = 1.0 if (ob in poms and c['poms'] == 'top') else smooth((v.co.z - z0) / (z1 - z0))
            put(ob, v, {'neck_01': 1 - a, 'Head': a})
    return out, knit_image(c), {'part': c['part'], 'id': c['id'], 'poms': c['poms'], 'loops': len(loops)}


things = []   # (objects, item)
for c in CONF['items']:
    if c['kind'] == 'helmet':
        objs, image, r = helmet(c)
        for x in objs:
            x.data.materials.clear()
        things.append((objs, c, image))
        report['parts'].append(r)
        continue
    o = load(SRC / c['file'], c.get('turn', -90))
    image = texture(o)
    r = {'part': c['part'], 'id': c['id']}
    lo, hi = vbounds(o)
    k = c['kind']
    if k == 'head':
        s = c['width'] / (hi.x - lo.x)
        cen = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
        hc = (own_hair[0] + own_hair[1]) / 2
        move(o, Matrix.Translation(Vector((0, hc.y + c.get('dy', 0), c['bottom']))) @ Matrix.Scale(s, 4) @ Matrix.Translation(-cen))
        decimate(o, c['tris'])
        rigid(o, 'Head')
        objs = [o]
    elif k == 'neck':
        s = c['width'] / (hi.x - lo.x)
        top = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z))
        neck = joint('neck_01')
        move(o, Matrix.Translation(Vector((0, neck.y + c.get('dy', 0), c['top']))) @ Matrix.Scale(s, 4) @ Matrix.Translation(-top))
        decimate(o, c['tris'])
        # from her body but its arms: its ends hang over her belly, where her arms lie as near (and would pull them)
        torso = posed_body(False)
        transfer(o, torso)
        bpy.data.objects.remove(torso)
        objs = [o]
    elif k == 'hands':
        r['cord_faces'] = delete_faces(o, lambda m, f: m.z < lo.z + c['cord'] * (hi.z - lo.z))
        objs = []
        for side, o2 in zip((1, -1), split(o)):
            a, b = vbounds(o2)
            base = Vector(((a.x + b.x) / 2, (a.y + b.y) / 2, a.z))   # the cuff's middle
            s = c['length'] / (b.z - a.z)
            hand = joint('hand_l' if side > 0 else 'hand_r')
            at = Vector((side * c['wrist'], hand.y, hand.z))
            move(o2, Matrix.Translation(at) @ Matrix.Rotation(math.radians(90 * side), 4, 'Y') @ Matrix.Scale(s, 4) @ Matrix.Translation(-base))
            decimate(o2, c['tris'] // 2)
            rigid(o2, 'hand_l' if side > 0 else 'hand_r')
            objs.append(o2)
    elif k == 'feet':
        objs = []
        pair = split(o)
        if c.get('mirror'):
            # one boot of the pair, the whole one, and its mirror image for the other foot: in some models the pair
            # stands one ahead of the other, touching, and no cut parts it without taking a piece of one
            keep = pair[0] if c['mirror'] == 'left' else pair[1] if c['mirror'] == 'right' else max(pair, key=lambda x: len(x.data.polygons))
            gone = pair[1] if keep is pair[0] else pair[0]
            bpy.data.objects.remove(gone)
            twin = keep.copy()
            twin.data = keep.data.copy()
            bpy.context.scene.collection.objects.link(twin)
            twin.data.transform(Matrix.Diagonal(Vector((-1, 1, 1, 1))))
            twin.data.flip_normals()
            pair = (keep, twin) if keep is pair[0] else (twin, keep)
        if c.get('boot_turn'):
            # each boot of such a pair looks aslant: turned about its own middle to look ahead, the twin the other way
            for side, o2 in zip((1, -1), pair):
                a, b = vbounds(o2)
                m = Vector(((a.x + b.x) / 2, (a.y + b.y) / 2, 0))
                o2.data.transform(Matrix.Translation(m) @ Matrix.Rotation(math.radians(c['boot_turn'] * side), 4, 'Z') @ Matrix.Translation(-m))
        for side, o2 in zip((1, -1), pair):
            foot = bounds(points(her, lambda p, q, sd=side: p == 0 and q.z < 0.12 and q.x * sd > 0.01))
            a, b = vbounds(o2)
            # its length to her foot's × k, its width to her foot's × kw (at least as wide as its length allows):
            # her shoes are part of her body, never hidden - a boot must hold them whole
            s = (foot[1].y - foot[0].y) / (b.y - a.y) * c['k']
            sx = max(s, (foot[1].x - foot[0].x) / (b.x - a.x) * c.get('kw', 0))
            base = Vector(((a.x + b.x) / 2, (a.y + b.y) / 2, a.z))
            at = Vector(((foot[0].x + foot[1].x) / 2, (foot[0].y + foot[1].y) / 2 + c.get('dy', 0), foot[0].z - 0.004))
            move(o2, Matrix.Translation(at) @ Matrix.Diagonal(Vector((sx, s, s, 1))) @ Matrix.Translation(-base))
            decimate(o2, c['tris'] // 2)
            transfer(o2)
            one_side(o2, side)
            objs.append(o2)
    elif k == 'coat':
        tl, th = own_dress
        s = (th.z - tl.z) / (hi.z - lo.z) * c['k']
        at = Vector(((tl.x + th.x) / 2, (tl.y + th.y) / 2, th.z + c.get('dz', 0)))
        top = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z))
        move(o, Matrix.Translation(at) @ Matrix.Scale(s, 4) @ Matrix.Translation(-top))
        # The sleeves hang, her arms are straight out: her arms are posed down as the sleeves hang, the coat takes the
        # posed body's weights there and is carried back to the rest pose by them (inverse skinning) - its sleeves
        # come up along her arms whole, not bent at the armpit.
        deg = c.get('arm_down', sleeve_angle(o, c))
        r['sleeves_deg'] = round(deg, 1)
        decimate(o, c['tris'])
        c['_deg'] = deg
        pose_arms(deg)
        coat_weights(o, c)
        unskin(o, deform(arm))
        pose_arms(0)
        weigh_skirt(o)
        objs = [o]
    elif k == 'hand':
        s = c['width'] / (hi.x - lo.x)
        grip = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + c['grip'] * (hi.z - lo.z)))
        # its shaft made longer by `lift` (metres, in her size): everything over the grip goes up, the canopy whole -
        # over her head with room to spare, not through it
        top = lo.z + c.get('canopy', 0.55) * (hi.z - lo.z)
        for v in o.data.vertices:
            if v.co.z > grip.z:
                v.co.z += c.get('lift', 0) / s * min(1.0, (v.co.z - grip.z) / (top - grip.z))
        at = hand_idle.translation
        upright = Matrix.Translation(at) @ Matrix.Scale(s, 4) @ Matrix.Translation(-grip)
        move(o, hand_rest @ hand_idle.inverted() @ upright)
        decimate(o, c['tris'])
        rigid(o, 'hand_l')
        objs = [o]
    for x in objs:
        x.data.materials.clear()
    things.append((objs, c, image))
    report['parts'].append(r)

def chest_front(pts, cell):
    """The front of `pts` near each (x, z): min y within `cell` of it; None where nothing is there."""
    def at(x, z):
        ys = [p.y for p in pts if abs(p.x - x) < cell and abs(p.z - z) < cell]
        return min(ys) if ys else None
    return at


# the medallion of the Wheel of the Year (WORLD-31, the seasons' stream; the lead 2026-12-11: no solar or religious signs -
# a plain round gold rim, a smooth middle and four little stones of the seasons' colours in a ring, nothing between them).
# Our own shapes, flat colours from a little swatch image of its own cell. Two of it: `near` on her dress (part
# `part`, its lit stones `part`+1..+4) and `over` a scarf or a coat (the next five parts), each in front of everything it
# may hang over at that height (`gap`), its cord round her neck - or round the scarf - and down to the rim, kept off her
# chest by the same surface. All on spine_03, whole (weight 1): it does not bend.
M = CONF['amulet']
SEASONS = ['winter', 'spring', 'summer', 'autumn']
TOP = max(p.z for p in points(her, lambda q, c: q == 0))
K = TOP / 1.53 * 1.12   # game metres (her crown, src/game/hero.ts HERO_TOP; the head made bigger there) to hers
SW = M['swatches']   # the swatch image: one colour per cell of a 4 x 4 grid
sw_img = bpy.data.images.new('amulet_swatches', 64, 64)
sw_px = np.ones((64, 64, 4), np.float32)


SW_UV = {}
for i, (name, col) in enumerate(SW.items()):
    gx, gy = i % 4, i // 4
    sw_px[gy * 16:(gy + 1) * 16, gx * 16:(gx + 1) * 16, :3] = hexc(col)   # the picture is read as sRGB: as they are
    SW_UV[name] = ((gx * 16 + 8) / 64, (gy * 16 + 8) / 64)
sw_img.pixels.foreach_set(sw_px.ravel())
# a generated image loses its pixels when copied (the atlas copies every thing's image): through a file
sw_path = str(Path(tempfile.gettempdir()) / 'amulet_swatches.png')
sw_img.filepath_raw = sw_path
sw_img.file_format = 'PNG'
sw_img.save()
sw_img = bpy.data.images.load(sw_path)


def piece(bm, name, uv_name):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)   # outward: the game draws front faces only
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.uv_layers.new(name='UVMap')
    u = SW_UV[uv_name]
    for d in me.uv_layers.active.data:
        d.uv = u
    me.shade_smooth()
    return o



def stone(bm, at, r, flat):
    m = Matrix.Translation(at) @ Matrix.Diagonal(Vector((1, flat, 1, 1)))
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=r, matrix=m)


neck = joint('neck_01')
zc = neck.z - M['below_neck'] * K   # the medallion's middle, below her collarbones
R = M['diameter'] / 2 * K
near_pts = points(her, lambda q, c: (q in (0, 2) or 10 <= q < 30) and abs(c.x) < 0.16 and zc - 0.2 < c.z < neck.z + 0.05)
neck_pts = points(her, lambda q, c: q == 0 and abs(c.x) < 0.1 and abs(c.z - neck.z) < 0.08)
over_objs = [objs[0] for objs, c, im in things if c['id'] in ('scarf', 'jacket', 'raincoat')]
over_pts = near_pts + [o.matrix_world @ v.co for o in over_objs for v in o.data.vertices
                       if abs((o.matrix_world @ v.co).x) < 0.16 and zc - 0.2 < (o.matrix_world @ v.co).z < neck.z + 0.05]
over_ring = [o.matrix_world @ v.co for o in over_objs for v in o.data.vertices]
amulet_rows = []
for vi, (kind, pts) in enumerate((('near', near_pts), ('over', over_pts))):
    front = chest_front(pts, M['cell_m'] * K)
    gap = M['gap'] * K
    ys = [front(x * R, zc + z * R) for x in (-1, -0.5, 0, 0.5, 1) for z in (-1, -0.5, 0, 0.5, 1)]
    back = min(y for y in ys if y is not None) - gap   # the back of the medallion
    T = M['thick'] * K
    c0 = Vector((0, back - T / 2, zc))
    base = M['part'] + vi * 5
    # the rim and the smooth middle
    bm = bmesh.new()
    rim = [c0 + Vector((math.sin(2 * math.pi * i / 32) * R, 0, math.cos(2 * math.pi * i / 32) * R)) for i in range(32)]
    tube(bm, rim, M['rim'] * K, 8, closed=True)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=R, radius2=R, depth=T,
                          matrix=Matrix.Translation(c0) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    o_rim = piece(bm, f'amulet-{kind}', 'gold')
    # the middle: a lighter disc just in front of the rim's own
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=R * 0.78, radius2=R * 0.78, depth=T * 0.3,
                          matrix=Matrix.Translation(c0 + Vector((0, -T * 0.55, 0))) @ Matrix.Rotation(math.radians(90), 4, 'X'))
    o_mid = piece(bm, f'amulet-{kind}-middle', 'middle')
    # the cord: round her neck (or the scarf) at its foot, then down to the top of the rim, off her chest
    def cord(zn, name, neck_only):
        # round her neck (not the shoulders, not a collar) - or, over a scarf or a coat, round them at the same height
        wide = M['neck_x'] if neck_only else M['over_x']
        ring = [p for p in (neck_pts if neck_only else neck_pts + over_ring) if abs(p.z - zn) < 0.025 and abs(p.x) < wide * K]
        rx = max(abs(p.x) for p in ring) + gap
        yb = max(p.y for p in ring) + gap
        yf = min(p.y for p in ring if abs(p.x) < rx * 0.5) - gap
        yc, ry = (yb + yf) / 2, (yb - yf) / 2
        path = []
        top = c0 + Vector((0, 0, R))
        N = 40
        for i in range(N + 1):
            a = math.pi * (0.3 + 1.4 * i / N)   # from her right shoulder round the back to the left (0 = front)
            path.append(Vector((math.sin(a) * rx, yc - math.cos(a) * ry, zn)))
        left, right = path[-1], path[0]
        def down(fr, n=14):
            out = []
            for i in range(1, n + 1):
                t = i / n
                p = fr.lerp(top + Vector((math.copysign(R * 0.25, fr.x), 0, 0)), t)
                f = front(p.x, p.z)
                if f is not None:
                    p.y = min(p.y, f - gap)
                out.append(p)
            return out
        path = list(reversed(down(right))) + path + down(left)
        # pushed off her chest point by point the cord zigzags over a scarf's folds: smooth it, then keep it off again
        for _ in range(12):
            path = [path[0]] + [(path[i - 1] + path[i] * 2 + path[i + 1]) / 4 for i in range(1, len(path) - 1)] + [path[-1]]
            for p in path:
                f = front(p.x, p.z) if p.z < zn - 0.002 else None
                if f is not None:
                    p.y = min(p.y, f - gap)
        bm = bmesh.new()
        tube(bm, path, M['cord'] * K, 6)
        return piece(bm, name, 'cord')
    if kind == 'near':
        o_cord = [cord(neck.z - M['cord_down'] * K, 'amulet-near-cord', True)]
    else:
        # over a scarf or a coat: its cord round them at her neck's height, or - while the helmet is on - round her neck
        # alone, inside the helmet, and down from under its foot over the coat (round a coat's collar the cord showed
        # out of the helmet's neck); each its own part, the game hangs one
        for ci, cid in enumerate(('amulet-over-cord', 'amulet-over-cord-helmet')):
            oc = cord(neck.z - M['cord_down'] * K, cid, ci == 1)
            rigid(oc, 'spine_03')
            things.append(([oc], {'id': cid, 'part': M['over_cord_parts'][ci], 'cell': M['cell']}, sw_img))
        o_cord = []
    # four stones in a ring, dim; their lit copies a little bigger, each its own part
    dims = []
    for si, sn in enumerate(SEASONS):
        a = math.radians(M['stone_at'][si])
        at = c0 + Vector((math.sin(a) * R * M['ring'], -T * 0.75, math.cos(a) * R * M['ring']))
        bm = bmesh.new(); stone(bm, at, M['stone'] * K, 0.55)
        dims.append(piece(bm, f'amulet-{kind}-{sn}-dim', f'{sn}-dim'))
        bm = bmesh.new(); stone(bm, at + Vector((0, -T * 0.08, 0)), M['stone'] * K * 1.12, 0.6)
        lit = piece(bm, f'amulet-{kind}-{sn}', sn)
        rigid(lit, 'spine_03')
        lc = {'id': f'amulet{"-over" if kind == "over" else ""}-{sn}', 'part': base + 1 + si, 'cell': M['cell']}
        things.append(([lit], lc, sw_img))
    whole = [o_rim, o_mid] + o_cord + dims
    for x in whole:
        rigid(x, 'spine_03')
    things.append((whole, {'id': f'amulet{"-over" if kind == "over" else ""}', 'part': base, 'cell': M['cell']}, sw_img))
    report['parts'].append({'part': base, 'id': f'amulet-{kind}', 'back_y': round(back, 4), 'centre_z': round(zc, 4), 'R': round(R, 4)})

# under the hat: a smooth cap of hair (part 70) in place of every hairdo of hers and the scalp (the lead, 2026-12-11:
# cut copies left ragged fringes - "возьми гладкую шапочку волос ... с короткой ровной чёлкой"). An ellipsoid on the
# hat's own (its centre at the hat's lower edge, its radii the hat's narrowed to her head: kx, ky), from inside the hat down to a smooth
# edge: a short fringe in front (over the hairline of her face), above the ears at the sides, down to the nape at the
# back (to the collar: her body has no nape - her own hair covered it), the ellipsoid narrowing below the hat to
# `low`, the last rows tucked in (`tuck`); her own hair's texels (her atlas), so the hair's colour paints it too; on the Head bone.
hl, hh = HAT_BOX or vbounds(next(objs[0] for objs, c, im in things if c['kind'] == 'head'))
U = CONF['under_hat']
hc = Vector(((hl.x + hh.x) / 2, (hl.y + hh.y) / 2 + U.get('dy', 0.0), hl.z))
rx, ry, rz = (hh.x - hl.x) / 2 * U['kx'], (hh.y - hl.y) / 2 * U['ky'], (hh.z - hl.z) * U['ky']


def edge(t):
    # how far below the hat's edge the cap reaches at the angle t about it (0: in front, -Y; pi: behind)
    a = abs(math.degrees(math.atan2(math.sin(t), math.cos(t))))   # 0 in front .. 180 behind
    if a <= 90:
        return U['front'] + (U['side'] - U['front']) * smooth(a / 90)
    # behind the ears the hair comes down to the nape at once: one level across the back, a round bob
    return U['side'] + (U['back'] - U['side']) * smooth((a - 90) / U['ear'])


SEG, ROWS = U.get('segments', 48), U.get('rows', 12)
bm = bmesh.new()
grid = []
for i in range(SEG):
    t = 2 * math.pi * i / SEG
    lo, hi = hc.z - edge(t), hc.z + U['top']
    row = []
    for j in range(ROWS + 1):
        z = lo + (hi - lo) * j / ROWS
        k = math.sqrt(max(0.0, 1 - ((z - hc.z) / (rz if z > hc.z else U['low'])) ** 2))   # below: the nape
        k *= 1 - U.get('tuck', 0.0) * smooth(1 - j / 3)   # the last rows turned in a little: a soft rounded end
        row.append(bm.verts.new((hc.x + rx * k * math.sin(t), hc.y - ry * k * math.cos(t), z)))
    grid.append(row)
for i in range(SEG):
    r0, r1 = grid[i], grid[(i + 1) % SEG]
    for j in range(ROWS):
        bm.faces.new((r0[j], r1[j], r1[j + 1], r0[j + 1]))
me = bpy.data.meshes.new('HairCap')
bm.to_mesh(me)
me.shade_smooth()
bm.free()
cap = bpy.data.objects.new('HairCap', me)
bpy.context.scene.collection.objects.link(cap)
decimate(cap, 0)   # triangles, normals outward
# its texture from her own hair (her atlas): each vertex takes the middle of the UVs of the nearest face of her own
# hair - inside an island, never its edge's texels - so the cap shows her hair's shades, lighter on top and darker to
# the edge; smoothed along the cap (`flow` rounds) among neighbours of the same island (`span`), then a face whose UVs
# would still span two islands takes those of one corner
pa = her.data.attributes[PART].data
uvs = her.data.uv_layers.active.data
own = [f for f in her.data.polygons if round(pa[f.vertices[0]].value) == 1]
tree = mathutils.kdtree.KDTree(len(own))
for i, f in enumerate(own):
    tree.insert(her.matrix_world @ f.center, i)
tree.balance()
mid = [sum((uvs[li].uv for li in f.loop_indices), Vector((0.0, 0.0))) / len(f.loop_indices) for f in own]
cap.data.uv_layers.new(name=her.data.uv_layers.active.name)
cuv = cap.data.uv_layers.active.data
at = [mid[tree.find(cap.matrix_world @ v.co)[1]].copy() for v in cap.data.vertices]
nbr = [[] for _ in cap.data.vertices]
for e in cap.data.edges:
    a, b = e.vertices
    nbr[a].append(b)
    nbr[b].append(a)
SPAN = U.get('span', 0.03)
for _ in range(U.get('flow', 0)):
    near = [[n for n in nbr[i] if (at[n] - at[i]).length < SPAN] for i in range(len(at))]
    at = [sum((at[n] for n in near[i]), at[i].copy()) / (1 + len(near[i])) for i in range(len(at))]
for poly in cap.data.polygons:
    us = [at[vi] for vi in poly.vertices]
    span = max((a - b).length for a in us for b in us)
    for vi, li in zip(poly.vertices, poly.loop_indices):
        cuv[li].uv = at[vi] if span < SPAN else us[0]
rigid(cap, 'Head')
cap.data.attributes.new(PART, 'FLOAT', 'POINT').data.foreach_set('value', [70.0] * len(cap.data.vertices))
cuts = [cap]
cap.data.calc_loop_triangles()
report['parts'].append({'part': 70, 'of': U['common'], 'triangles': len(cap.data.loop_triangles)})

# the atlas of the things (their cells of season.json); the cut hairs keep her atlas's UVs
A = CONF['atlas']
atlas = np.zeros((A, A, 4), np.float32)
atlas[..., 3] = 1
for objs, c, im in things:
    x, y, w = c['cell']
    cp = im.copy()
    cp.scale(w, w)
    px = np.empty(w * w * 4, np.float32)
    cp.pixels.foreach_get(px)
    atlas[y:y + w, x:x + w] = px.reshape(w, w, 4)
    bpy.data.images.remove(cp)
    for o in objs:
        for d in o.data.uv_layers.active.data:
            u, v = d.uv
            d.uv = ((x + GUTTER + (u % 1.0) * (w - 2 * GUTTER)) / A, (y + GUTTER + (v % 1.0) * (w - 2 * GUTTER)) / A)
        o.data.uv_layers.active.name = her.data.uv_layers.active.name
        pa = o.data.attributes.new(PART, 'FLOAT', 'POINT')
        pa.data.foreach_set('value', [float(c['part'])] * len(o.data.vertices))
im = bpy.data.images.new('T_HeroSeason_BaseColor', A, A)
im.pixels.foreach_set(atlas.ravel())
mat = bpy.data.materials.new('HeroSeason')
mat.use_nodes = True
tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
tex.image = im
bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
mat.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])

# one mesh: the things and the cut hairs, skinned to her armature
allobj = [o for objs, c, im in things for o in objs] + cuts
for o in allobj:
    o.data.materials.clear()
    o.data.materials.append(mat)
    o.parent = arm
    mod = o.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm
bpy.ops.object.select_all(action='DESELECT')
for o in allobj:
    o.select_set(True)
bpy.context.view_layer.objects.active = allobj[0]
bpy.ops.object.join()
mesh = allobj[0]
mesh.name = mesh.data.name = 'HeroSeason'
vp = [round(x.value) for x in mesh.data.attributes[PART].data]
mesh.data.calc_loop_triangles()
tri = {}
for t in mesh.data.loop_triangles:
    tri[vp[t.vertices[0]]] = tri.get(vp[t.vertices[0]], 0) + 1
for r in report['parts']:
    r['triangles'] = tri.get(r['part'], 0)
report['triangles'] = {'things': sum(n for p, n in tri.items() if p < 70), 'cut_hairs': sum(n for p, n in tri.items() if p >= 70)}
table = [{'part': c['part'], 'id': c['id']} for objs, c, im in things] + \
        [{'part': r['part'], 'id': 'under-hat', 'of': r['of']} for r in report['parts'] if 'of' in r]
mesh.data['parts'] = json.dumps(table)
for o in [her, body_only]:
    bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
mesh.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT), use_selection=True, export_animations=False, export_skins=True,
                          export_attributes=True, export_extras=True, export_image_format='JPEG',
                          export_jpeg_quality=92)
report['file_kb'] = OUT.stat().st_size // 1024
OUT.with_suffix('.season.json').write_text(json.dumps(report, indent=1) + '\n')
print('REPORT', json.dumps(report))
