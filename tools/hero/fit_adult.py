"""Mom and dad on the glade (the plan of 2026-12-14, step A; free, local): put a Tripo model in a T-pose on the game's UAL
skeleton with our own weights, as tools/hero/fit.py does for the heroine - but with no Tripo auto-rig at all: every
joint is found from the shape of the mesh.

Run from the repository root (Blender 4.x or 5.x):
  blender -b --factory-startup --python tools/hero/fit_adult.py -- <tripo.glb> <out.glb> <height_m> [<triangles> [<texture_px>]]
- <tripo.glb>: Tripo's model in a T-pose (raw, NOT in the repository; ~/Developer/academy-art-src/2026-12-10/parents10/);
  it looks along +X, Z up;
- <out.glb>: armature + one mesh, no animation (the clips are the shared public/models/hero/anims.glb); <out>.report.json
  next to it;
- <height_m>: the top of the head over the soles, metres (src/worlds/glade/parents.ts MOM_HEIGHT, DAD_HEIGHT);
- <triangles>: decimate to about this many (default 10000); <texture_px>: the texture's side (default 1024).
Steps:
1. the largest mesh, turned to look along -Y like UAL, soles on 0, the middle on x = 0, scaled to <height_m>;
2. joints from the mesh (left side x > 0, then mirrored): the arm by slices across x (the armpit where the torso ends,
   the wrist where the arm is thinnest before the hand), the neck where the body is narrowest over the shoulders, the
   legs by their centre under the hem, the spine between the pelvis and the neck by the UAL skeleton's own fractions;
3. each UAL bone moves to its joint keeping its rest orientation (the clips' rotations stay valid); the fingers are
   scaled about the wrist to the length of the hand;
4. merge the seams' split vertices, decimate, automatic (heat) weights, then: the head over the neck is the head only; a skirt hangs from the pelvis with
   a share of both thighs, its front wholly theirs from just under the hips (the lap when she sits); the legs under it are weighed along their own chain by height (fit.py's rules);
5. the texture down to <texture_px>, export.
"""
import bpy, bmesh, json, sys
from pathlib import Path
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parents[2]
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not 3 <= len(ARGS) <= 5:
    sys.exit(__doc__)
SRC, OUT = Path(ARGS[0]).resolve(), Path(ARGS[1]).resolve()
HEIGHT = float(ARGS[2])
TRIS = int(ARGS[3]) if len(ARGS) > 3 else 10000
TEX = int(ARGS[4]) if len(ARGS) > 4 else 1024
BASE = ROOT / 'public' / 'models' / 'hero' / 'base.glb'
REPORT = OUT.with_suffix('.report.json')
SKIRT_THIGHS = 0.9   # the thighs' share at the hem: sitting, a skirt hung more from the pelvis tore between the knees


def imp(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in bpy.data.objects if o not in before]


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


bpy.ops.wm.read_factory_settings(use_empty=True)

# 1. the mesh, turned, on the ground, scaled
src = imp(SRC)
meshes = sorted((o for o in src if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
mesh = meshes[-1]
dropped = [o.name for o in meshes[:-1]]
TURN = Matrix.Rotation(-1.5707963267948966, 4, 'Z')  # +X (Tripo's front) -> -Y (UAL's front)
mw = mesh.matrix_world.copy()
mesh.parent = None
mesh.matrix_world = TURN @ mw
for mod in list(mesh.modifiers):
    mesh.modifiers.remove(mod)
mesh.vertex_groups.clear()
for o in list(bpy.data.objects):
    if o is not mesh:
        bpy.data.objects.remove(o, do_unlink=True)
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
P = [v.co.copy() for v in mesh.data.vertices]
lo = Vector([min(p[k] for p in P) for k in range(3)])
hi = Vector([max(p[k] for p in P) for k in range(3)])
k = HEIGHT / (hi.z - lo.z)
shift = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
for v in mesh.data.vertices:
    v.co = (v.co - shift) * k
mesh.data.update()
mesh.name = 'Parent'
V = [v.co.copy() for v in mesh.data.vertices]
H = HEIGHT


def centre(ps):
    return sum(ps, Vector()) / len(ps)


# 2. joints. The arm: bins across x on the left (x > 0) over the hips (the arms of a T-pose are far above them)
tip = max(p.x for p in V)
BIN = 0.01 * H
upper = [p for p in V if p.z > 0.58 * H and p.x > 0]
bins = {}
for p in upper:
    bins.setdefault(int(p.x / BIN), []).append(p)
# the armpit: the first bin out from the middle whose lowest point is over the torso's (the arm alone)
armpit = next(i for i in sorted(bins) if min(p.z for p in bins[i]) > 0.61 * H)
arm = {i: ps for i, ps in bins.items() if i >= armpit}


def arm_at(i):
    ps = arm[min(arm, key=lambda j: abs(j - i))]
    return Vector(((i + 0.5) * BIN, (min(p.y for p in ps) + max(p.y for p in ps)) / 2,
                   (min(p.z for p in ps) + max(p.z for p in ps)) / 2))


def thick(i):
    ps = arm[i]
    return (max(p.z for p in ps) - min(p.z for p in ps)) + (max(p.y for p in ps) - min(p.y for p in ps))


tip_i = max(arm)
wrist_i = min((i for i in arm if tip_i - 0.2 * H / BIN <= i <= tip_i - 0.05 * H / BIN), key=thick)
shoulder_i = armpit - int(0.025 * H / BIN)
J = {
    'upperarm_l': arm_at(armpit) + Vector((-(armpit - shoulder_i) * BIN, 0, 0)),
    'hand_l': arm_at(wrist_i),
}
J['lowerarm_l'] = arm_at((shoulder_i + wrist_i) // 2)
arm_top = max(p.z for p in arm[armpit])

# the neck: the narrowest slice across x between the top of the arms and the head's crown
def width(z0, z1):
    ps = [p for p in V if z0 <= p.z < z1 and abs(p.x) < (armpit - 1) * BIN]
    return (max(abs(p.x) for p in ps), centre(ps)) if ps else (1e9, None)


zs = [arm_top + i * BIN for i in range(int((0.95 * H - arm_top) / BIN))]
neck_z = min(zs, key=lambda z: width(z, z + BIN)[0])
neck_y = width(neck_z, neck_z + BIN)[1].y
chin = neck_z + 0.015 * H

# the legs: the centre of the left leg in a slice under any skirt's hem, then the hip over it
shin = [p for p in V if 0.1 * H <= p.z < 0.18 * H and p.x > 0]
leg_x, leg_y = centre(shin).x, centre(shin).y
leg_r = max(((p.x - leg_x) ** 2 + (p.y - leg_y) ** 2) ** 0.5 for p in shin)
shoe = [p for p in V if p.z < 0.012 * H and p.x > 0]
toe_y, heel_y = min(p.y for p in shoe), max(p.y for p in shoe)
# the hem: the lowest height over the shins where the left half suddenly widens (a skirt), else none
hem = None
for i in range(int(0.2 * H / BIN), int(0.5 * H / BIN)):
    s = [p for p in V if i * BIN <= p.z < (i + 1) * BIN and p.x > 0]
    if s and max(((p.x - leg_x) ** 2 + (p.y - leg_y) ** 2) ** 0.5 for p in s) > 2.2 * leg_r:
        hem = i * BIN
        break

ual = imp(BASE)
skel = next(o for o in ual if o.type == 'ARMATURE')
for o in ual:
    if o.type != 'ARMATURE':
        bpy.data.objects.remove(o, do_unlink=True)
B = {b.name: skel.matrix_world @ b.head_local for b in skel.data.bones}
# the spine and the hips by the skeleton's own fractions between its pelvis and its head
f = lambda n: (B[n].z - B['pelvis'].z) / (B['Head'].z - B['pelvis'].z)
pelvis_z = chin - (B['Head'].z - B['pelvis'].z) * (chin / B['Head'].z)


def torso_y(z):
    ps = [p for p in V if abs(z - p.z) < BIN and abs(p.x) < 0.04 * H]
    return (min(p.y for p in ps) + max(p.y for p in ps)) / 2 if ps else leg_y


J['pelvis'] = Vector((0, torso_y(pelvis_z), pelvis_z))
for n in ('spine_01', 'spine_02', 'spine_03', 'neck_01'):
    z = pelvis_z + f(n) * (chin - pelvis_z)
    J[n] = Vector((0, torso_y(z), z))
J['Head'] = Vector((0, neck_y, chin))
J['clavicle_l'] = Vector((B['clavicle_l'].x / B['upperarm_l'].x * J['upperarm_l'].x, J['upperarm_l'].y,
                          J['upperarm_l'].z))
hip_z = pelvis_z - (B['pelvis'].z - B['thigh_l'].z) * (chin / B['Head'].z)
ankle_z = 0.045 * H
knee_z = (hip_z + ankle_z) / 2
J['thigh_l'] = Vector((leg_x, leg_y, hip_z))
J['calf_l'] = Vector((leg_x, leg_y, knee_z))
J['foot_l'] = Vector((leg_x, leg_y + 0.25 * (heel_y - leg_y), ankle_z))
J['ball_l'] = Vector((leg_x, toe_y + 0.35 * (heel_y - toe_y), 0.012 * H))
J['ball_leaf_l'] = Vector((leg_x, toe_y, 0.012 * H))
for n in list(J):
    if n.endswith('_l'):
        J[n[:-2] + '_r'] = Vector((-J[n].x, J[n].y, J[n].z))

# 3. the UAL armature, joints moved, orientations kept
bpy.context.view_layer.objects.active = skel
bpy.ops.object.mode_set(mode='EDIT')
inv = skel.matrix_world.inverted()
eb = skel.data.edit_bones
hand_len = {}
for side in 'lr':
    far = max(abs(eb[n].tail.x) for n in (f'{g}_04_leaf_{side}' for g in ('index', 'middle', 'ring', 'pinky')))
    hand_len[side] = far - abs(eb['hand_' + side].head.x)
new_head = {b.name: inv @ J[b.name] for b in eb if b.name in J}
for b in eb:
    side = b.name[-1]
    if b.name in new_head or b.parent is None or side not in 'lr':
        continue
    a = b
    while a is not None and not a.name.startswith('hand_'):
        a = a.parent
    if a is None:
        continue
    s = (tip - abs(J['hand_' + side].x)) / hand_len[side]
    new_head[b.name] = new_head[a.name] + (b.head - a.head) * s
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

# 4. decimate, weigh
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = mesh
mesh.select_set(True)
# merged before the decimation: the model comes split along its texture's seams, and each side decimated on its own left
# cracks in the shirt and the skirt
bm = bmesh.new()
bm.from_mesh(mesh.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
bm.to_mesh(mesh.data)
bm.free()
mesh.data.calc_loop_triangles()
tris_before = len(mesh.data.loop_triangles)
if TRIS and tris_before > TRIS:
    dec = mesh.modifiers.new('Decimate', 'DECIMATE')
    dec.ratio = TRIS / tris_before
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)
mesh.select_set(True)
skel.select_set(True)
bpy.context.view_layer.objects.active = skel
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
heat_empty = sum(1 for v in mesh.data.vertices if not v.groups)
vg = mesh.vertex_groups
for n in (b.name for b in skel.data.bones):
    if vg.get(n) is None:
        vg.new(name=n)


def put(v, w):
    for g in list(v.groups):
        vg[g.group].remove([v.index])
    s = sum(w.values()) or 1
    for n, x in w.items():
        if x > 1e-4:
            vg[n].add([v.index], x / s, 'REPLACE')


def blend(z, at, band):
    return smooth((z - at + band) / (2 * band))


def leg_weights(p, side):
    up = blend(p.z, hip_z - 0.02 * H, 0.02 * H)
    knee = blend(p.z, knee_z, 0.02 * H)
    ankle = blend(p.z, ankle_z, 0.012 * H)
    toe = smooth((J['ball_' + side].y + 0.006 * H - p.y) / (0.02 * H)) * (1 - ankle)
    w = {'pelvis': up, 'thigh_' + side: (1 - up) * knee, 'calf_' + side: (1 - knee) * ankle,
         'foot_' + side: (1 - ankle) - toe, 'ball_' + side: toe}
    return {n: x for n, x in w.items() if x > 1e-3}


fixed_head = fixed_skirt = fixed_leg = 0
for v in mesh.data.vertices:
    p = mesh.matrix_world @ v.co
    if p.z >= chin and abs(p.x) < J['upperarm_l'].x:
        put(v, {'Head': 1.0})
        fixed_head += 1
        continue
    near = min(((p.x - s * leg_x) ** 2 + (p.y - leg_y) ** 2) ** 0.5 for s in (1, -1))
    if hem is not None and hem - 0.01 * H <= p.z < hip_z + 0.02 * H and near > leg_r * 1.15:
        d = max(0.0, min(1.0, (hip_z - p.z) / max(hip_z - hem, 1e-3)))
        # the front goes with the thighs from just under the hips - it is her lap when she sits: left to the pelvis it
        # hung straight down from the waist, an empty hollow over the knees; the back hangs on the pelvis as before
        lap = smooth((hip_z + 0.02 * H - p.z) / (0.06 * H))
        ahead = smooth(0.5 - (p.y - leg_y) / (0.07 * H))
        share = SKIRT_THIGHS * d + (lap - SKIRT_THIGHS * d) * ahead
        t = smooth(0.5 + p.x / (4 * leg_x))
        put(v, {'pelvis': 1 - share, 'thigh_l': share * t, 'thigh_r': share * (1 - t)})
        fixed_skirt += 1
    elif p.z < hip_z:
        put(v, leg_weights(p, 'l' if p.x > 0 else 'r'))
        fixed_leg += 1

# 5. the texture down, export
for img in bpy.data.images:
    if img.size[0] > TEX:
        img.scale(TEX, TEX)
bpy.ops.object.select_all(action='DESELECT')
skel.select_set(True)
mesh.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT), use_selection=True, export_animations=False, export_skins=True,
                          export_image_format='WEBP')
mesh.data.calc_loop_triangles()
report = {
    'source_triangles': tris_before, 'triangles': len(mesh.data.loop_triangles), 'bones': len(skel.data.bones),
    'dropped_meshes': dropped, 'heat_unweighted_vertices': heat_empty,
    'head_only_vertices': fixed_head, 'skirt_vertices': fixed_skirt, 'leg_vertices': fixed_leg,
    'height_m': HEIGHT, 'chin_m': round(chin, 3), 'neck_m': round(neck_z, 3), 'arm_top_m': round(arm_top, 3),
    'hem_m': None if hem is None else round(hem, 3), 'pelvis_m': round(pelvis_z, 3), 'hip_m': round(hip_z, 3),
    'knee_m': round(knee_z, 3), 'armpit_x': round(armpit * BIN, 3), 'wrist_x': round((wrist_i + 0.5) * BIN, 3),
    'tip_x': round(tip, 3), 'leg_x': round(leg_x, 3),
    'textures': [(i.name, list(i.size)) for i in bpy.data.images], 'file_kb': OUT.stat().st_size // 1024,
}
REPORT.write_text(json.dumps(report, indent=1) + '\n')
print('REPORT', json.dumps(report))
