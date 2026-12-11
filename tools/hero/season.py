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
- head (the hat): its width to `width`, its lower edge at `bottom`, on Head;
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

things = []   # (objects, item)
for c in CONF['items']:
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

# under the hat: a smooth cap of hair (part 70) in place of every hairdo of hers and the scalp (the lead, 2026-12-11:
# cut copies left ragged fringes - "возьми гладкую шапочку волос ... с короткой ровной чёлкой"). An ellipsoid on the
# hat's own (its centre at the hat's lower edge, its radii the hat's narrowed to her head: kx, ky), from inside the hat down to a smooth
# edge: a short fringe in front (over the hairline of her face), above the ears at the sides, down to the nape at the
# back (to the collar: her body has no nape - her own hair covered it), the ellipsoid narrowing below the hat to
# `low`, the last rows tucked in (`tuck`); her own hair's texels (her atlas), so the hair's colour paints it too; on the Head bone.
hat = next(objs[0] for objs, c, im in things if c['kind'] == 'head')
hl, hh = vbounds(hat)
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
