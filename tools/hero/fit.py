"""New heroine (?hero=new), step A (free, local): put a Tripo model on the game's UAL skeleton with our own weights.

Tripo's biped auto-rig of the v3 heroine (2026-12-11) has no legs: one stub bone on the left, the right leg is weighted to
the root. Its weights cannot walk, so unlike build.py (which keeps the auto-rig's weights) this script keeps only Tripo's
joints of the spine and the arms, finds the legs from the shape of the mesh, and lets Blender weigh the mesh anew.

Run from the repository root (Blender 4.x):
  blender -b --factory-startup --python tools/hero/fit.py -- <tripo_rigged.glb> <out.glb> [<triangles> [<base.glb>]]
- <tripo_rigged.glb>: Tripo's rigged output (bones tripo::Root, tripo::Spine_0, tripo::Head_0..3,
  tripo::0_Left_Limb_0..6, ...); a raw output, NOT in the repository. Tripo's model looks along +X, Z up;
- <out.glb>: armature + one mesh, no animation, like build.py; <out>.report.json next to it (merge.py reads it);
- <triangles>: decimate the mesh to about this many (default 20638, the heroine of 2026-11-15); 0 keeps all;
- <base.glb>: the game's UAL armature, default public/models/hero/base.glb.
Steps:
1. drop every mesh but the largest (Tripo leaves a 2x2x2 Icosphere), turn the model to look along -Y like UAL;
2. joints: pelvis, spine, neck, head, clavicles, shoulders, elbows, wrists from Tripo's bones; hips, knees, ankles and
   balls from horizontal slices of the legs under the skirt; the left side mirrored to the right (one symmetric
   skeleton); each UAL bone moves to its joint keeping its rest orientation (the clips' rotations stay valid); the
   fingers are scaled about the wrist to the length of the hand;
3. decimate, then automatic (heat) weights; then three fixes:
   - everything above the chin is the head only (the ponytail and the bow must not follow the neck or a shoulder);
   - the skirt (above the hem, away from the legs) hangs from the pelvis and takes a share of BOTH thighs, smoothly
     across the body: heat weights hang the hem on the nearest leg, and a step would tear it;
   - the legs (under the hips, not the skirt) are weighed along their own chain by height, with smooth bands at the
     hip, the knee and the ankle, and the ball in front of the ball joint: heat weights mixed the two legs, which
     nearly touch, and tore the inside of the shoes up to the knee in the sitting pose.
"""
import bpy, bmesh, json, sys
from pathlib import Path
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parents[2]
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not 2 <= len(ARGS) <= 4:
    sys.exit(__doc__)
SRC = Path(ARGS[0]).resolve()
OUT = Path(ARGS[1]).resolve()
TRIS = int(ARGS[2]) if len(ARGS) > 2 else 20638
BASE = Path(ARGS[3]).resolve() if len(ARGS) > 3 else ROOT / 'public' / 'models' / 'hero' / 'base.glb'
REPORT = OUT.with_suffix('.report.json')


def imp(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in bpy.data.objects if o not in before]


bpy.ops.wm.read_factory_settings(use_empty=True)

# 1. Tripo's model: the largest mesh, Tripo's joints, then the mesh alone, turned to look along -Y
src = imp(SRC)
t_arm = next(o for o in src if o.type == 'ARMATURE')
meshes = sorted((o for o in src if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
mesh = meshes[-1]
dropped = [o.name for o in meshes[:-1]]
TURN = Matrix.Rotation(-1.5707963267948966, 4, 'Z')  # +X (Tripo's front) -> -Y (UAL's front); Tripo's left +Y -> +X


def tj(name):
    return TURN @ (t_arm.matrix_world @ t_arm.data.bones['tripo::' + name].head_local)


T = {n: tj(n) for n in ('Root', 'Spine_0', 'Head_0', 'Head_1', 'Head_2', 'Head_3')}
for i in range(4):
    T['L%d' % i] = tj('0_Left_Limb_%d' % i)
    T['R%d' % i] = tj('0_Right_Limb_%d' % i)
mw = mesh.matrix_world.copy()
mesh.parent = None
mesh.matrix_world = TURN @ mw
for mod in list(mesh.modifiers):
    mesh.modifiers.remove(mod)
mesh.vertex_groups.clear()
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in src:
    if o is not mesh:
        bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.data.objects):
    if o.type == 'ARMATURE' or (o.type == 'MESH' and o is not mesh):
        bpy.data.objects.remove(o, do_unlink=True)
mesh.name = 'Child'

# 2. Legs from the mesh: slices of the left leg (x > 0) between the shoe and the hem
V = [v.co.copy() for v in mesh.data.vertices]
pelvis_z = T['Root'].z


def slice_l(z0, z1):
    return [p for p in V if z0 <= p.z < z1 and p.x > 0]


def centre(ps):
    return sum(ps, Vector()) / len(ps)


# the hem: the lowest height where a slice of the left half is suddenly wide (the skirt)
hem = None
for i in range(5, 60):
    s = slice_l(i * 0.01, i * 0.01 + 0.01)
    if s and max(p.x for p in s) > 0.13:
        hem = i * 0.01
        break
if hem is None or hem > pelvis_z:
    sys.exit('fit: no skirt hem found under the pelvis')
leg = slice_l(hem * 0.45, hem * 0.9)
leg_x = centre(leg).x
leg_y = centre(leg).y
shoe = [p for p in V if p.z < 0.012 and p.x > 0]
toe_y = min(p.y for p in shoe)
heel_y = max(p.y for p in shoe)
ankle_z = hem * 0.3
knee_z = (pelvis_z + ankle_z) / 2
hip = Vector((leg_x, centre(slice_l(pelvis_z - 0.03, pelvis_z)).y if slice_l(pelvis_z - 0.03, pelvis_z) else leg_y,
              pelvis_z - 0.01))
hip.y = leg_y
J = {
    'pelvis': Vector((0, leg_y, pelvis_z)),
    'thigh_l': hip,
    'calf_l': Vector((leg_x, leg_y, knee_z)),
    'foot_l': Vector((leg_x, leg_y + 0.25 * (heel_y - leg_y), ankle_z)),
    'ball_l': Vector((leg_x, toe_y + 0.35 * (heel_y - toe_y), 0.012)),
    'ball_leaf_l': Vector((leg_x, toe_y, 0.012)),
}
# spine and head from Tripo: Spine_0 head ~ the waist, Head_0 ~ the chest, Head_1 ~ the shoulders' line, Head_2 ~ the chin
chin = T['Head_2'].z
J['spine_01'] = Vector((0, T['Spine_0'].y, T['Spine_0'].z))
J['spine_02'] = Vector((0, T['Head_0'].y, T['Head_0'].z))
J['spine_03'] = Vector((0, T['Head_0'].y, (T['Head_0'].z + T['Head_1'].z) / 2))
J['neck_01'] = Vector((0, T['Head_1'].y, (T['Head_1'].z + chin) / 2))
J['Head'] = Vector((0, T['Head_2'].y, chin))


def sym(a, b):
    """The mean of a left joint and the mirror of its right one."""
    return Vector(((a.x - b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2))


J['clavicle_l'] = Vector((0.03 * abs(T['L0'].x) / 0.057, T['L0'].y, T['L0'].z))
J['upperarm_l'] = sym(T['L1'], T['R1'])
J['lowerarm_l'] = sym(T['L2'], T['R2'])
J['hand_l'] = sym(T['L3'], T['R3'])
tip = max(p.x for p in V)
for k in list(J):
    if k.endswith('_l'):
        J[k[:-2] + '_r'] = Vector((-J[k].x, J[k].y, J[k].z))

# 3. The game's UAL armature, joints moved, orientations kept
ual = imp(BASE)
arm = next(o for o in ual if o.type == 'ARMATURE')
for o in ual:
    if o.type != 'ARMATURE':
        bpy.data.objects.remove(o, do_unlink=True)
adult_pelvis = (arm.matrix_world @ arm.data.bones['pelvis'].head_local).z
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
inv = arm.matrix_world.inverted()
eb = arm.data.edit_bones
hand_len = {}
for side in 'lr':
    h = eb['hand_' + side]
    far = max(abs(eb[n].tail.x) for n in (f'{f}_04_leaf_{side}' for f in ('index', 'middle', 'ring', 'pinky')))
    hand_len[side] = far - abs(h.head.x)
new_head = {}
for b in eb:
    if b.name in J:
        new_head[b.name] = inv @ J[b.name]
# fingers: scaled about the wrist so the longest finger ends at the tip of the mesh's hand
for b in eb:
    side = b.name[-1]
    if b.name in new_head or b.parent is None or side not in 'lr':
        continue
    a = b
    while a is not None and not a.name.startswith('hand_'):
        a = a.parent
    if a is None:
        continue
    k = (tip - abs(J['hand_' + side].x)) / hand_len[side]
    new_head[b.name] = new_head[a.name] + (b.head - a.head) * k
for b in eb:
    b.use_connect = False
for b in eb:
    if b.name in new_head:
        d = new_head[b.name] - b.head
        L = b.length
        b.head += d
        b.tail += d
        b.length = L * (0.5 if b.name not in J else 1.0)
bpy.ops.object.mode_set(mode='OBJECT')
child_pelvis = (arm.matrix_world @ arm.data.bones['pelvis'].head_local).z

# 4. Decimate, then weigh
before = len(mesh.data.polygons)
mesh.data.calc_loop_triangles()
tris_before = len(mesh.data.loop_triangles)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
if TRIS and tris_before > TRIS:
    dec = mesh.modifiers.new('Decimate', 'DECIMATE')
    dec.ratio = TRIS / tris_before
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)
bm = bmesh.new()
bm.from_mesh(mesh.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bm.to_mesh(mesh.data)
bm.free()
mesh.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
heat_empty = sum(1 for v in mesh.data.vertices if not v.groups)

vg = mesh.vertex_groups
names = {g.index: g.name for g in vg}
bones = [b.name for b in arm.data.bones]
for n in bones:
    if vg.get(n) is None:
        vg.new(name=n)
wpos = {n: arm.matrix_world @ arm.data.bones[n].head_local for n in bones}


def weights(v):
    return {names.get(g.group, vg[g.group].name): g.weight for g in v.groups if g.weight > 0}


def put(v, w):
    for g in list(v.groups):
        vg[g.group].remove([v.index])
    s = sum(w.values()) or 1
    for n, x in w.items():
        if x > 1e-4:
            vg[n].add([v.index], x / s, 'REPLACE')


hip_z = J['thigh_l'].z


def blend(z, at, band):
    """0 below the band around `at`, 1 above it, smooth between."""
    t = max(0.0, min(1.0, (z - at + band) / (2 * band)))
    return t * t * (3 - 2 * t)


def leg_weights(p, side):
    ball_y = J['ball_' + side].y
    up = blend(p.z, hip_z - 0.03, 0.03)           # thigh -> pelvis at the hip
    knee = blend(p.z, knee_z, 0.03)               # calf -> thigh at the knee
    ankle = blend(p.z, ankle_z, 0.02)             # foot -> calf at the ankle
    toe = max(0.0, min(1.0, (ball_y + 0.01 - p.y) / 0.03))  # ball in front of the ball joint (UAL looks along -Y)
    toe = toe * toe * (3 - 2 * toe) * (1 - ankle)
    w = {'pelvis': up, 'thigh_' + side: (1 - up) * knee, 'calf_' + side: (1 - knee) * ankle,
         'foot_' + side: (1 - ankle) - toe, 'ball_' + side: toe}
    return {n: x for n, x in w.items() if x > 1e-3}

leg_r = 0.0
for p in leg:
    leg_r = max(leg_r, ((p.x - leg_x) ** 2 + (p.y - leg_y) ** 2) ** 0.5)
fixed_head = fixed_skirt = fixed_leg = 0
for v in mesh.data.vertices:
    p = mesh.matrix_world @ v.co
    if p.z >= chin and abs(p.x) < J['upperarm_l'].x:
        put(v, {'Head': 1.0})
        fixed_head += 1
        continue
    near = min(((p.x - s * leg_x) ** 2 + (p.y - leg_y) ** 2) ** 0.5 for s in (1, -1))
    skirt = hem - 0.01 <= p.z < hip_z + 0.02 and (near > leg_r * 1.15 or p.z > hem + 0.02 and near > leg_r * 0.9)
    if skirt:
        # depth below the hips 0 .. 1 at the hem; the thighs' share grows with it, split smoothly across x
        d = max(0.0, min(1.0, (hip_z - p.z) / max(hip_z - hem, 1e-3)))
        share = 0.6 * d
        t = max(0.0, min(1.0, 0.5 + p.x / (4 * leg_x)))
        t = t * t * (3 - 2 * t)
        put(v, {'pelvis': 1 - share, 'thigh_l': share * t, 'thigh_r': share * (1 - t)})
        fixed_skirt += 1
    elif p.z < hip_z:
        # a leg: weights along its own chain by height (heat weights mixed the legs, which nearly touch, and tore
        # the inside of the shoes up to the knee)
        put(v, leg_weights(p, 'l' if p.x > 0 else 'r'))
        fixed_leg += 1

# 5. Export and measure
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
mesh.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT), use_selection=True, export_animations=False, export_skins=True)
mesh.data.calc_loop_triangles()
pts = [mesh.matrix_world @ Vector(c) for c in mesh.bound_box]
report = {
    'source_triangles': tris_before,
    'triangles': len(mesh.data.loop_triangles),
    'bones': len(arm.data.bones),
    'dropped_meshes': dropped,
    'heat_unweighted_vertices': heat_empty,
    'head_only_vertices': fixed_head,
    'skirt_vertices': fixed_skirt,
    'leg_vertices': fixed_leg,
    'hem_m': round(hem, 3), 'knee_m': round(knee_z, 3), 'ankle_m': round(ankle_z, 3), 'chin_m': round(chin, 3),
    'textures': [(i.name, list(i.size)) for i in bpy.data.images],
    'height_m': round(max(p.z for p in pts) - min(p.z for p in pts), 3),
    'pelvis_adult_m': round(adult_pelvis, 3), 'pelvis_child_m': round(child_pelvis, 3),
    'file_kb': OUT.stat().st_size // 1024,
}
REPORT.write_text(json.dumps(report, indent=1) + '\n')
print('REPORT', json.dumps(report))
