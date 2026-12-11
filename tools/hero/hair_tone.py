"""New heroine (?hero=new), after fit.py (free, local): give the hair of one side of the head the tone of the other.

Tripo textured the v3 heroine's hair dark chestnut at the back and on the left, but nearly fair on the right and over
the front fringe (there was no right view on its input). This script makes the light side as dark as the dark one:
1. head triangles (centre above the chin) are hair or not by their MIRROR on the dark side: the nearest triangle of the
   dark side to the mirrored centre is hair when it is dark (the face, the ears and the bow there are light), so the
   face and the ears of the light side, which are as light as its hair, stay as they are;
   a triangle the mirror missed is hair when two thirds of its edge neighbours are;
2. a light-side hair texel at a quantile of its side's lightness takes the dark side's hair colour at the same
   quantile; a texel of the light side's hair takes the new colour fully, and
   across the middle of the head the share fades from the light side to none on the dark side (no seam on the crown);
3. the gutter of those islands (texels of no triangle, up to GUTTER texels away) follows (bilinear filtering and mips);
4. the crown: Tripo baked a light from above into the top of the head and of the ponytail - a fair, sandy patch and
   pale strands on both sides, so the mirror of step 1 sees no dark hair there. Above CROWN of the head's height a
   texel lighter than the dark hair takes the dark hair's colour too when it is pale (the bow is as light but far more
   saturated, and stays) or as warm as that sand, with soft edges in lightness, saturation and hue.
Nothing else of the texture changes.

Run from the repository root (Blender 4.x):
  blender -b --factory-startup --python tools/hero/hair_tone.py -- <in.glb> <out.glb> [left|right]
- <in.glb>: fit.py's output (UAL looks along -Y, her left is +X); <out.glb>: the same model, texture toned;
- left|right: the DARK side to copy (default left). A report goes next to <out> as <out>.hair.json.
"""
import bpy, colorsys, json, sys
import numpy as np
from pathlib import Path
from mathutils import kdtree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(ARGS) not in (2, 3):
    sys.exit(__doc__)
SRC, OUT = Path(ARGS[0]).resolve(), Path(ARGS[1]).resolve()
DARK = 1.0 if (ARGS[2] if len(ARGS) > 2 else 'left') == 'left' else -1.0
GUTTER = 4
HAIR_DARK_L = 0.42   # a dark-side triangle at most this light (mean HLS lightness) is hair
FADE = 0.03          # metres either side of the middle of the head over which the share fades
CROWN = 0.55         # the crown: above this share of the height from the chin to the top of the head
LIT_L = (0.36, 0.44)       # lightness over which a crown texel turns from dark hair to baked light
PALE_S = (0.5, 0.6)        # saturation over which a light crown texel turns from pale hair to the bow's pink
SAND_HUE = (0.025, 0.04)   # hue (0-1) over which a light crown texel turns from pink to the sandy patch
SAND_S = (0.6, 0.7)        # saturation over which a sandy texel turns back to the bow's pink
ORANGE = (0.042, 0.05)     # hue over which a light crown texel is sand however saturated (the bow's coral is below)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SRC))
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
img = mesh.active_material.node_tree.nodes['Image Texture'].image if mesh.active_material.node_tree.nodes.get(
    'Image Texture') else next(i for i in bpy.data.images if i.size[0] >= 1024)
W, H = img.size
px = np.empty(W * H * 4, np.float32)
img.pixels.foreach_get(px)
px = px.reshape(H, W, 4)
chin = (arm.matrix_world @ arm.data.bones['Head'].head_local).z
top = max((mesh.matrix_world @ v.co).z for v in mesh.data.vertices)

me = mesh.data
me.calc_loop_triangles()
uv = me.uv_layers.active.data


def texels(t):
    P = np.array([uv[l].uv[:] for l in t.loops]) * [W, H]
    x0, y0 = np.floor(P.min(0)).astype(int)
    x1, y1 = np.ceil(P.max(0)).astype(int)
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    a, b, c = P
    v0, v1 = b - a, c - a
    d = v0[0] * v1[1] - v1[0] * v0[1]
    if abs(d) < 1e-12:
        return np.zeros(0, int), np.zeros(0, int)
    wx, wy = xs - a[0], ys - a[1]
    s = (wx * v1[1] - v1[0] * wy) / d
    u = (v0[0] * wy - wx * v0[1]) / d
    ins = (s >= -1e-6) & (u >= -1e-6) & (s + u <= 1 + 1e-6)
    return np.clip(ys[ins].astype(int), 0, H - 1), np.clip(xs[ins].astype(int), 0, W - 1)


def hls(rgb):
    return np.array([colorsys.rgb_to_hls(*c) for c in rgb]) if len(rgb) else np.zeros((0, 3))


# every triangle: its texels, its own (no triangle's) texels are the gutter
owned = np.zeros((H, W), bool)
crown = np.zeros((H, W), bool)
tris = []
for t in me.loop_triangles:
    ys, xs = texels(t)
    owned[ys, xs] = True
    c = mesh.matrix_world @ t.center
    if c.z >= chin + CROWN * (top - chin):
        crown[ys, xs] = True
    if c.z >= chin:
        tris.append((c, ys, xs, px[ys, xs, :3].mean(0) if len(ys) else np.zeros(3), tuple(t.vertices)))

# 1. hair by the mirror on the dark side
dark = [(c, col) for c, _, _, col, _ in tris if c.x * DARK > 0.005]
kd = kdtree.KDTree(len(dark))
for i, (c, _) in enumerate(dark):
    kd.insert(c, i)
kd.balance()
dark_l = [colorsys.rgb_to_hls(*col)[1] for _, col in dark]
hair = []
for c, ys, xs, col, vs in tris:
    m = c.copy()
    m.x = abs(m.x) * DARK
    _, i, _ = kd.find(m)
    hair.append(dark_l[i] <= HAIR_DARK_L)
# a lone triangle the mirror missed (the mirror of the ponytail falls on the bow): hair when most of its edge neighbours
# are hair; the face meets the hair only along the hairline, so it stays
edges = {}
for i, (_, _, _, _, vs) in enumerate(tris):
    for e in ((vs[0], vs[1]), (vs[1], vs[2]), (vs[2], vs[0])):
        edges.setdefault(tuple(sorted(e)), []).append(i)
nbr = [set() for _ in tris]
for ts in edges.values():
    for i in ts:
        nbr[i].update(j for j in ts if j != i)
filled = 0
was = list(hair)
for _ in range(3):
    add = [i for i, h in enumerate(hair) if not h and nbr[i] and sum(hair[j] for j in nbr[i]) * 3 >= 2 * len(nbr[i])]
    for i in add:
        hair[i] = True
    filled += len(add)
hair_dark, hair_light = [], []
for (c, ys, xs, _, _), h, h0 in zip(tris, hair, was):
    if h:
        # a filled triangle is toned on either side (a light patch on the dark side's crown too)
        (hair_dark if c.x * DARK > FADE and h0 else hair_light).append((c, ys, xs, h0))


def cat(group):
    if not group:
        return np.zeros(0, int), np.zeros(0, int)
    return np.concatenate([g[1] for g in group]), np.concatenate([g[2] for g in group])


dy, dx = cat(hair_dark)
ly, lx = cat(hair_light)
ref = hls(px[dy, dx, :3])
src = hls(px[ly, lx, :3])
q = np.linspace(0, 100, 101)
ref_q, src_q = np.percentile(ref[:, 1], q), np.percentile(src[:, 1], q)
# the dark side's hair colour at each quantile of its lightness (HLS saturation of a dark brown is high, so moving
# hue and saturation apart turned the brightest light strands red)
ref_rgb = px[dy, dx, :3]
order = np.argsort(ref[:, 1])
bins = np.array_split(order, 100)
ref_col = np.array([ref_rgb[b_].mean(0) for b_ in bins])
ref_at = np.linspace(0.5, 99.5, 100)

# 2. per texel: the share (1 on the light side, fading across the middle) and the new colour
share = np.zeros((H, W), np.float32)
for c, ys, xs, h0 in hair_light:
    w = min(1.0, max(0.0, (FADE - c.x * DARK) / (2 * FADE))) if h0 else 1.0
    share[ys, xs] = np.maximum(share[ys, xs], w)
# 3. the gutter: no triangle's texels next to a toned island take its share
for _ in range(GUTTER):
    grow = share.copy()
    grow[1:, :] = np.maximum(grow[1:, :], share[:-1, :])
    grow[:-1, :] = np.maximum(grow[:-1, :], share[1:, :])
    grow[:, 1:] = np.maximum(grow[:, 1:], share[:, :-1])
    grow[:, :-1] = np.maximum(grow[:, :-1], share[:, 1:])
    share = np.where(owned, share, grow)
ty, tx = np.nonzero(share > 0)
old = px[ty, tx, :3].copy()
h = hls(old)
at = np.interp(h[:, 1], src_q, q)
new = np.stack([np.interp(at, ref_at, ref_col[:, i]) for i in range(3)], 1)
# keep the texel's own detail: its lightness against the colour picked
new *= np.clip((h[:, 1] / np.maximum(np.interp(at, q, src_q), 1e-3)), 0.85, 1.15)[:, None]
k = share[ty, tx][:, None]
px[ty, tx, :3] = old * (1 - k) + new * k


# 4. the crown's baked light: the sandy patch and the pale strands
def ramp(v, lo, hi):
    return np.clip((v - lo) / (hi - lo), 0.0, 1.0)


cy, cx = np.nonzero(crown)
col = px[cy, cx, :3]
mx, mn = col.max(1), col.min(1)
lum = (mx + mn) / 2
sat = np.where(lum < 0.5, (mx - mn) / np.maximum(mx + mn, 1e-6), (mx - mn) / np.maximum(2 - mx - mn, 1e-6))
hue = np.where(mx == col[:, 0], ((col[:, 1] - col[:, 2]) / np.maximum(mx - mn, 1e-6)) % 6, 0) / 6
warm = (hue < 0.5) | (hue > 0.85)   # reds and oranges: the hair and the bow (no green or blue on her head)
pale = 1 - ramp(sat, *PALE_S)
sandy = (hue < 0.5) * np.maximum(ramp(hue, *SAND_HUE) * (1 - ramp(sat, *SAND_S)), ramp(hue, *ORANGE))
sand = warm * ramp(lum, *LIT_L) * np.maximum(pale, sandy)
cy, cx, col, lum, sand = cy[sand > 0], cx[sand > 0], col[sand > 0], lum[sand > 0], sand[sand > 0]
sand_share = np.zeros((H, W), np.float32)
sand_share[cy, cx] = sand
for _ in range(GUTTER):
    grow = sand_share.copy()
    grow[1:, :] = np.maximum(grow[1:, :], sand_share[:-1, :])
    grow[:-1, :] = np.maximum(grow[:-1, :], sand_share[1:, :])
    grow[:, 1:] = np.maximum(grow[:, 1:], sand_share[:, :-1])
    grow[:, :-1] = np.maximum(grow[:, :-1], sand_share[:, 1:])
    sand_share = np.where(owned, sand_share, grow)
sy, sx = np.nonzero(sand_share > 0)
sold = px[sy, sx, :3].copy()
sl = (sold.max(1) + sold.min(1)) / 2
sand_q = np.percentile(sl, q)
at_sand = np.interp(sl, sand_q, q)
# the patch's own spread of lightness onto the dark hair's upper half: it is lit hair, not shadow
snew = np.stack([np.interp(50 + at_sand / 2, ref_at, ref_col[:, i]) for i in range(3)], 1)
sk = sand_share[sy, sx][:, None]
px[sy, sx, :3] = sold * (1 - sk) + snew * sk
img.pixels.foreach_set(px.ravel())
img.update()
img.file_format = 'PNG'

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT), use_selection=True, export_animations=False, export_skins=True,
                          export_image_format='JPEG', export_jpeg_quality=92)
rep = {'filled_by_neighbours': filled, 'hair_triangles_dark_side': len(hair_dark), 'hair_triangles_toned': len(hair_light), 'texels_toned': int(len(ty)), 'crown_sand_texels': int(len(sy)),
       'dark_hair_lightness_p10_50_90': [round(float(np.percentile(ref[:, 1], p)), 3) for p in (10, 50, 90)],
       'light_hair_lightness_p10_50_90': [round(float(np.percentile(src[:, 1], p)), 3) for p in (10, 50, 90)],
       'file_kb': OUT.stat().st_size // 1024}
OUT.with_suffix('.hair.json').write_text(json.dumps(rep, indent=1) + '\n')
print('REPORT', json.dumps(rep))
