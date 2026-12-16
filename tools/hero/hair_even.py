"""New heroine (?hero=new), after parts.py (free, local): her hairdos sit evenly and are one colour all round.

The customer 2026-12-16: «прически - не все сидят ровно, прическа с двумя косичками спереди светлая сзади - темный клин».
Tripo painted each hairdo from a few views, so the texture holds light and dark sectors with straight borders (a light
band on one side, a dark wedge behind; a yellow sector in the red curls). And the hairdos were set on her head about
2 cm toward her left. This script, on the finished models-src/hero-new/child.glb (the raw Tripo parts are not needed):
1. COLOUR. Of each hairdo (part 30+; her own hair, part 1, is even as it is and is left alone) every texel gets a
   point of the head in 3D (through its triangle). The hair's colour is smoothed over the head (a Gauss of SIGMA metres
   over the neighbouring points, in linear light), and a texel becomes ONE colour of the hairdo times its own light
   against the smoothed one: the large tone is the same everywhere, strands and small shadows stay, and no strange hue
   is left (a channel by channel division left an olive band). The ONE colour is the mean sRGB of the texels of the
   hairdo's front (what its shop tile shows; TARGET_FROM: of the lighter ones, so a blonde stays blonde). A greenish
   texel (GREEN) does not count in the smoothing. Decorations (a bow, the ties, the daisies, the band) are found by colour
   (DECOR) and grown by DECOR_GROW metres in 3D, the band (SLAB) is what lies between the two planes that hold it; they
   are left as they are. The gutter of the islands (GUTTER texels, only where no triangle of the model lies) follows,
   so mips show no seam. Every other texel a triangle of the model covers is the same pixel as before.
2. FIT. Each hairdo is moved along x so that it is as near its own mirror (x -> -x) as it can be (a search over the
   chamfer distance of its points to their mirror gave FIT; a turn gave only noise). The one-sided ponytail is set by
   the depth of her ears instead.
3. EARS AND LOCKS. The ponytail is dented in about each ear (EAR), the buns' lock behind each ear is drawn in (TUCK).
Run from the repository root (Blender 4.x):
  blender -b --factory-startup --python tools/hero/hair_even.py -- <in.glb> <out.glb> <atlas.png>
  node tools/hero/set_texture.mjs <out.glb> <atlas.png> models-src/hero-new/child.glb T_HeroNew_BaseColor && npm run assets
- <atlas.png>: the new atlas, lossless; the glb holds the old one and set_texture.mjs puts this in its place.
"""
import bpy, colorsys, json, math, sys
import numpy as np
from pathlib import Path

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if len(ARGS) < 3:
    sys.exit(__doc__)
SRC, OUT, ATLAS = (Path(a).resolve() for a in ARGS[:3])
DEBUG = 'decor' in ARGS[3:]          # paint the decorations green: to look at what is left alone
SIGMA = 0.012          # metres: the smoothing of the large tone
CELL = 0.004           # metres: the grid of the smoothing
GAIN = (0.35, 2.6)     # the least and the most a texel's light may be against the smoothed one
GUTTER = 4             # texels around an island that follow it
DECOR_GROW = {33: 0.002}   # metres: the decorations are grown by this in 3D (7 mm unless named)
DECOR_GROW_DEFAULT = 0.007
SLAB = {33: 0.012}         # a flat hoop (the curls' band): everything between the two parallel planes that hold it, within this many metres of it, is left as it is
FRONT = 40.0           # degrees: the hairdo's front is within this of her face's direction
TARGET_FROM = {32: 0.5}   # the share of the front's texels, by lightness, under which they do not count for the hairdo's colour
GREEN = (0.075, 0.45)  # hue over main + this up to this: a greenish stripe, not a hair
HAIRDOS = (30, 31, 32, 33, 34, 35)
# 2. the fit: metres along x (her left is +x) added to each hairdo
FIT = {30: -0.007, 31: -0.019, 32: -0.020, 33: -0.017, 34: -0.018, 35: -0.022}
# a decoration is found by colour; per hairdo, which side of the hair's own hue it is on (pink, red, purple, blue, white)
DECOR = {
    30: dict(red=(-0.04, 0.6)),                  # the red bow: a hue further toward red than the hair, and saturated
    31: dict(red=(-0.12, 0.2)),                  # the purple ties
    32: dict(white=(0.86, 0.5)),                 # the daisies (white with a yellow heart)
    33: dict(blue=True, white=(0.82, 0.5)),      # the blue band
    34: dict(),
    35: dict(),
}

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SRC))
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
me = mesh.data
me.calc_loop_triangles()
img = next(i for i in bpy.data.images if i.size[0] >= 1024)
W, H = img.size
px = np.empty(W * H * 4, np.float32)
img.pixels.foreach_get(px)
flat = px.reshape(-1, 4).copy()
nv = len(me.vertices)
part = np.empty(nv, np.float32)
me.attributes['_PART'].data.foreach_get('value', part)
part = np.rint(part).astype(int)
co = np.empty(nv * 3, np.float32)
me.vertices.foreach_get('co', co)
co = co.reshape(nv, 3)
uv = np.empty(len(me.loops) * 2, np.float32)
me.uv_layers.active.data.foreach_get('uv', uv)
uv = uv.reshape(-1, 2)
tris = np.array([t.vertices[:] for t in me.loop_triangles])
tl = np.array([t.loops[:] for t in me.loop_triangles])
tp = part[tris[:, 0]]
chin = arm.matrix_world @ arm.data.bones['Head'].head_local
HEAD = np.array([0.0, chin[1], chin[2] + 0.12])


def to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 0), 1 / 2.4) - 0.055)


def texels(sel):
    """Flat indices of the texels whose centres lie in the triangles `sel`, and their points in 3D."""
    idx, pts = [], []
    for t in sel:
        u = uv[tl[t]] * [W, H]
        p = co[tris[t]]
        x0, x1 = int(math.floor(u[:, 0].min())), int(math.ceil(u[:, 0].max()))
        y0, y1 = int(math.floor(u[:, 1].min())), int(math.ceil(u[:, 1].max()))
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        xs, ys = xs.ravel(), ys.ravel()
        qx, qy = xs + 0.5, ys + 0.5
        d = (u[1, 0] - u[0, 0]) * (u[2, 1] - u[0, 1]) - (u[1, 1] - u[0, 1]) * (u[2, 0] - u[0, 0])
        if abs(d) < 1e-9:
            continue
        l1 = ((qx - u[0, 0]) * (u[2, 1] - u[0, 1]) - (qy - u[0, 1]) * (u[2, 0] - u[0, 0])) / d
        l2 = ((u[1, 0] - u[0, 0]) * (qy - u[0, 1]) - (u[1, 1] - u[0, 1]) * (qx - u[0, 0])) / d
        l0 = 1 - l1 - l2
        ok = (l0 >= 0) & (l1 >= 0) & (l2 >= 0) & (xs >= 0) & (xs < W) & (ys >= 0) & (ys < H)
        if not ok.any():
            continue
        idx.append(ys[ok] * W + xs[ok])
        pts.append(l0[ok, None] * p[0] + l1[ok, None] * p[1] + l2[ok, None] * p[2])
    return np.concatenate(idx), np.concatenate(pts)


def gauss3(vol, sig):
    r = int(math.ceil(3 * sig))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sig) ** 2)
    k /= k.sum()
    for ax in range(3):
        vol = np.apply_along_axis(lambda v: np.convolve(v, k, mode='same'), ax, vol)
    return vol


def grid(pts, margin):
    lo = pts.min(0) - margin
    n = np.ceil((pts.max(0) + margin - lo) / CELL).astype(int) + 1
    return lo, n, np.clip(((pts - lo) / CELL).astype(int), 0, n - 1)


report = {'colour': {}, 'fit': {}}
new = flat.copy()
touched = np.zeros(W * H, bool)    # the texels a hairdo's triangle covers (the gutter is added below)
for p in HAIRDOS:
    idx, pts = texels(np.nonzero(tp == p)[0])
    idx, ui = np.unique(idx, return_index=True)
    pts = pts[ui]
    c = flat[idx, :3]
    hls = np.array([colorsys.rgb_to_hls(*x) for x in c])
    sat = hls[:, 2] > 0.12
    bins = np.histogram(hls[sat, 0], bins=36, range=(0, 1))[0]
    main = (int(np.argmax(bins)) + 0.5) / 36
    dh = (hls[:, 0] - main + 0.5) % 1 - 0.5       # signed: + toward yellow-green-blue, - toward red-purple
    rule = DECOR[p]
    decor = np.zeros(len(idx), bool)
    if 'red' in rule:
        decor |= (dh < rule['red'][0]) & (hls[:, 2] > rule['red'][1])
    if rule.get('blue'):
        decor |= (dh > GREEN[1]) & (dh < 0.65) & (hls[:, 2] > 0.1)
    if 'white' in rule:
        decor |= (hls[:, 1] > rule['white'][0]) & (hls[:, 2] < rule['white'][1])
    # the decorations' neighbourhood in 3D is left as it is too
    lo, n, cell = grid(pts, 2 * SIGMA)
    dvol = np.zeros(tuple(n))
    np.add.at(dvol, (cell[decor, 0], cell[decor, 1], cell[decor, 2]), 1.0)
    r = max(1, int(round(DECOR_GROW.get(p, DECOR_GROW_DEFAULT) / CELL)))
    k = np.ones(2 * r + 1)
    for ax in range(3):
        dvol = np.apply_along_axis(lambda v: np.convolve(v, k, mode='same'), ax, dvol)
    core = decor.copy()
    decor = dvol[cell[:, 0], cell[:, 1], cell[:, 2]] > 0
    if p in SLAB and core.any():
        # the hoop between two parallel planes: the plane of its points (the least spread), its thickness the points' own
        B = pts[core]
        mid = np.median(pts[:, 0])       # the hoop is alike on both sides of the hairdo's middle: one side shades to grey
        B = np.concatenate([B, B * [-1, 1, 1] + [2 * mid, 0, 0]])
        mu = B.mean(0)
        nrm = np.linalg.svd(B - mu, full_matrices=False)[2][-1]
        dist = np.abs((pts - mu) @ nrm)
        half = np.percentile(np.abs((B - mu) @ nrm), 97) + 0.0015
        near = np.zeros(tuple(n))
        bc = np.clip(((B - lo) / CELL).astype(int), 0, n - 1)
        np.add.at(near, (bc[:, 0], bc[:, 1], bc[:, 2]), 1.0)
        rr = max(1, int(round(SLAB[p] / CELL)))
        kk = np.ones(2 * rr + 1)
        for ax in range(3):
            near = np.apply_along_axis(lambda v: np.convolve(v, kk, mode='same'), ax, near)
        decor |= (dist <= half) & (near[cell[:, 0], cell[:, 1], cell[:, 2]] > 0)
        report['colour'].setdefault(p, {})['slab_mm'] = round(float(half) * 2000, 1)
    green = ~decor & (dh > GREEN[0]) & (dh < GREEN[1]) & (hls[:, 2] > 0.1)
    hair = ~decor
    good = hair & ~green
    lin = to_lin(c)
    num = np.zeros((*n, 3))
    den = np.zeros(tuple(n))
    np.add.at(num, (cell[good, 0], cell[good, 1], cell[good, 2]), lin[good])
    np.add.at(den, (cell[good, 0], cell[good, 1], cell[good, 2]), 1.0)
    num = np.stack([gauss3(num[..., q], SIGMA / CELL) for q in range(3)], -1)
    den = gauss3(den, SIGMA / CELL)
    S = num[cell[:, 0], cell[:, 1], cell[:, 2]] / np.maximum(den[cell[:, 0], cell[:, 1], cell[:, 2]], 1e-9)[:, None]
    az = np.degrees(np.arctan2(pts[:, 0] - HEAD[0], -(pts[:, 1] - HEAD[1])))
    front = good & (np.abs(az) < FRONT) & (pts[:, 2] > HEAD[2] - 0.02)
    # the front's colour as it looks: the mean of the sRGB values (a mean in linear light is darker than it looks)
    if p in TARGET_FROM:   # a blonde stays blonde: the target is of the lighter part of the front
        front &= hls[:, 1] >= np.quantile(hls[front, 1], TARGET_FROM[p])
    T = to_lin(c[front].mean(0))
    # one colour for the hairdo times the texel's own light against the smoothed one (its strands and shadows): the hue
    # has nowhere to come from, so no band of a strange tone is left (the olive on one side of braids and chestnut-bob)
    lum = np.array([0.2126, 0.7152, 0.0722])
    ratio = np.clip((lin @ lum) / np.maximum(S @ lum, 1e-4), *GAIN)
    out = lin.copy()
    hairy = good | green
    out[hairy] = np.clip(T * ratio[hairy, None], 0, 1)
    if DEBUG:
        out[decor] = to_lin(np.array([0.0, 1.0, 0.0]))
    new[idx, :3] = to_srgb(out)
    touched[idx] = True
    report['colour'][p] = {'texels': int(len(idx)), 'decor': int(decor.sum()), 'green': int(green.sum()),
                           'main_hue': round(main, 3), 'target_srgb': [round(float(x), 3) for x in to_srgb(T)]}
    print(p, report['colour'][p])

# the gutter: texels no triangle of the model covers, GUTTER texels around a changed one, take its colour
every = np.zeros(W * H, bool)
for t0 in range(0, len(tris), 4000):
    every[texels(np.arange(t0, min(t0 + 4000, len(tris))))[0]] = True
img2 = new.reshape(H, W, 4)
filled = touched.reshape(H, W).copy()
free = ~every.reshape(H, W)
for _ in range(GUTTER):
    grow = np.zeros_like(filled)
    srcc = np.zeros_like(img2)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dx == 0 and dy == 0:
                continue
            f = np.roll(np.roll(filled, dy, 0), dx, 1)
            im = np.roll(np.roll(img2, dy, 0), dx, 1)
            m = f & ~filled & free & ~grow
            srcc[m] = im[m]
            grow |= m
    img2[grow] = srcc[grow]
    filled |= grow

# the ear: Tripo's ponytail covers her ear at one side (a flat oval of skin painted on the hair, her ear inside it) and
# has a hole too small at the other (the ear bulges). The hair about each ear is dented in toward the head, by the ear's
# own measure on her body: her ear comes out alike on both sides, and nothing is cut, so no light shows through behind.
EAR = dict(part=30, body_x=0.125, hair_x=0.085, z=(-0.01, 0.09), grow=0.008, depth=0.018)
tcen = co[tris].mean(1) - [0, chin[1], chin[2]]
for side in (1, -1):
    m = (tp == 0) & (tcen[:, 0] * side > EAR['body_x']) & (tcen[:, 2] > EAR['z'][0]) & (tcen[:, 2] < EAR['z'][1])
    yz = tcen[m][:, 1:]
    yc = np.median(yz, axis=0)
    r = np.percentile(np.hypot(*(yz - yc).T), 92) + EAR['grow']
    d = np.hypot(co[:, 1] - chin[1] - yc[0], co[:, 2] - chin[2] - yc[1])
    near = (part == EAR['part']) & (co[:, 0] * side > EAR['hair_x']) & (d < r * 1.3)
    w = np.clip((r * 1.3 - d) / (r * 0.45), 0, 1) * near
    co[:, 0] -= side * EAR['depth'] * w
    report.setdefault('ear', {})['left' if side > 0 else 'right'] = {'centre_yz_mm': [round(float(v) * 1000, 1) for v in yc], 'radius_mm': round(float(r) * 1000, 1), 'dented': int(near.sum())}
print('ear', report['ear'])

# the buns' lock behind each ear stands off the head with light through behind it: drawn in toward the head, most at
# its outer and lower edge, nothing above TUCK['top'] or in front of the ears
TUCK = dict(part=34, inner=0.095, pull=0.45, top=0.13, back=0.015)
ax_, ay_, az_ = co[:, 0] - np.median(co[part == 34, 0]), co[:, 1] - chin[1], co[:, 2] - chin[2]
w = np.clip((ay_ - TUCK['back']) / 0.03, 0, 1) * np.clip((TUCK['top'] - az_) / 0.05, 0, 1) * (part == TUCK['part'])
over = np.maximum(np.abs(ax_) - TUCK['inner'], 0)
co[:, 0] -= np.sign(ax_) * over * TUCK['pull'] * w
report['tuck'] = {'moved': int((w * over > 0.001).sum()), 'most_mm': round(float((over * w).max()) * TUCK['pull'] * 1000, 1)}
print('tuck', report['tuck'])

# the fit: each hairdo moved onto her middle
for p, dx in FIT.items():
    co[part == p, 0] += dx
    report['fit'][p] = {'dx_mm': round(dx * 1000, 1)}
me.vertices.foreach_set('co', co.ravel())
me.update()

# the new atlas, lossless, in a file of its own (the glb's JPEG is not touched by Blender: set_texture.mjs puts this in)
img.pixels.foreach_set(img2.ravel())
img.update()
img.filepath_raw = str(ATLAS)
img.file_format = 'PNG'
img.save()

bpy.ops.export_scene.gltf(filepath=str(OUT), use_selection=False, export_animations=False, export_skins=True,
                          export_attributes=True, export_extras=True, export_image_format='JPEG', export_jpeg_quality=95)
Path(str(OUT) + '.report.json').write_text(json.dumps(report, indent=1))
