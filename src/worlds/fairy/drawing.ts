/**
 * The drawing of the fairies (PLAY-50; the episodes of the worlds, the customer's word of 2026-12-03 «по рекомендации»;
 * the lead's «да» of 2026-12-04 with her answers): on the glade behind the waterfall one mushroom before the old tree
 * glows and answers a tap - a butterfly of the glade flies from it to a crack in the rocks, and a drawing shows there: a
 * tree of two trunks with two mushrooms at its roots on one side (src/ui/drawing-view.ts). A tap on it opens it large
 * and puts it in the book (the page of what changed, src/game/changes.ts, opens it again on the way); the cat says once
 * to look for that tree in the valley. The tree stands by the path (./drawing-place.ts, ./scenery.ts): a tap on it - before
 * the drawing too, on every visit - lets two fireflies out of its roots, to circle her for a while.
 *
 * A free thing: no skill, no stars, nothing wrong. The world's mark `drawing` (src/game/marks.ts): 'found' once the
 * drawing is taken, 'tree' once its tree is tapped after it; told - the cat's word said.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import type { Game } from '../../game/context';
import { markOf, markTold, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { drawingCanvas, drawingView, showDrawing } from '../../ui/drawing-view';
import { ANSWER_MUSHROOM, CRACK, DRAWING_TREE, GLADE_TREE, treeMushrooms, treeView } from './drawing-place';
import { GLADE } from './layout';
import { GLADE_LOOK_R } from './secret-look';

/** The world's mark of the drawing (src/game/marks.ts; the page of what changed reads it by this key). */
export const DRAWING_MARK = 'drawing';
/** m: how near she stands for a tap on the mushroom, the drawing or the tree to be hers. */
export const DRAWING_REACH = 7, TREE_REACH = 8;
/** s of game time: the butterfly's way from the mushroom to the crack; the drawing showing under it; the fireflies' while. */
export const FLY_S = 3, SHOW_S = 1.2, FIREFLY_S = 9;
/** m: the drawing on the rock, 4 by 3. */
const PLAQUE_W = 0.84, PLAQUE_H = 0.63;

/** A mushroom of the style: a pale stem, a cap of `cap`; 0.5 m high at scale 1. */
function mushroomGeo(cap: string, s: number, x = 0, z = 0): THREE.BufferGeometry {
  const paint = (geo: THREE.BufferGeometry, color: string) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    g.deleteAttribute('uv');
    return g;
  };
  const stem = paint(new THREE.CylinderGeometry(0.07 * s, 0.1 * s, 0.32 * s, 7).translate(x, 0.16 * s, z), '#fff1dc');
  const top = paint(new THREE.SphereGeometry(0.22 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(x, 0.3 * s, z), cap);
  const g = mergeGeometries([stem, top], false)!;
  stem.dispose(); top.dispose();
  return g;
}

/** The fireflies' dot: soft, warm, the glade's own (./secret-look.ts draws its swarm alike). */
function fireflyTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d');
  if (x) {
    const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.35, 'rgba(255,240,150,0.75)'); gr.addColorStop(1, 'rgba(255,230,120,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  }
  return new THREE.CanvasTexture(c);
}

export interface FairyDrawing {
  /** A tap on the world: the mushroom, the drawing or the tree, near her; true when it was taken. */
  tap(screenDist: (p: THREE.Vector3) => number): boolean;
  update(dt: number, time: number): void;
  /** For the walkthrough (?debug). */
  readonly debug: {
    state(): {
      mark: string | null; told: boolean; flying: boolean; shown: number; open: boolean; opened: number; fireflies: number; treeTaps: number; mushroomTaps: number;
      /** The taps the game saw on the glade, and the last: how far from the drawing (px), near enough, shown, busy, open. */
      heard: number; lastTap: { px: number; near: boolean; shown: number; busy: boolean; open: boolean } | null;
    };
    /** Where to tap: the mushroom's cap, the drawing's middle, the tree's trunks (world points). */
    readonly spots: { mushroom: [number, number, number]; drawing: [number, number, number]; tree: [number, number, number] };
    /** Where the walkthrough stands to tap each (x, z): before it, the thing in sight past her. */
    readonly stands: { mushroom: [number, number]; drawing: [number, number]; tree: [number, number] };
  };
}

export function createDrawing(g: Game, scope: WorldScope): FairyDrawing {
  const ws = g.ws, hero = g.hero.root.position;
  const day = () => dayKey(new Date());
  const mark = () => markOf(ws, DRAWING_MARK);
  const meshes: THREE.Object3D[] = [];
  const own = (o: THREE.Object3D) => { o.matrixAutoUpdate = false; o.updateMatrix(); g.scene.add(o); meshes.push(o); return o; };

  // ---------- the glade: the mushroom that answers and the drawing in the crack ----------
  const mushMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, emissive: '#9fe8ff', emissiveIntensity: 0.6 });
  const mushY = g.groundY(ANSWER_MUSHROOM.x, ANSWER_MUSHROOM.z);
  const mushroom = new THREE.Mesh(mushroomGeo('#8fdcff', 1.1), mushMat);
  mushroom.name = 'drawing-mushroom';
  mushroom.position.set(ANSWER_MUSHROOM.x, mushY, ANSWER_MUSHROOM.z);
  mushroom.castShadow = false;
  own(mushroom);
  const mushTop = new THREE.Vector3(ANSWER_MUSHROOM.x, mushY + 0.4, ANSWER_MUSHROOM.z);

  const tex = new THREE.CanvasTexture(drawingCanvas(256, 192));
  tex.colorSpace = THREE.SRGBColorSpace;
  const plaqueMat = new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35, roughness: 1, transparent: true, opacity: 0 });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(PLAQUE_W, PLAQUE_H), plaqueMat);
  plaque.name = 'drawing-plaque';
  const crackY = g.groundY(CRACK.x, CRACK.z) + CRACK.y;
  plaque.position.set(CRACK.x, crackY, CRACK.z);
  plaque.rotation.y = CRACK.facing;
  plaque.castShadow = false;
  own(plaque);
  const plaqueMid = new THREE.Vector3(CRACK.x, crackY, CRACK.z);
  // the butterfly sits on the top edge of the drawing, a little before the rock
  const perch = plaqueMid.clone().add(new THREE.Vector3(Math.sin(CRACK.facing) * 0.12, PLAQUE_H / 2 + 0.03, Math.cos(CRACK.facing) * 0.12));

  // the butterfly of the glade: one of the world's, built with it (never added while a task counts its own)
  const fly = g.flies.add(GLADE_TREE.x + (ANSWER_MUSHROOM.x - GLADE_TREE.x) * 0.5, GLADE_TREE.z + (ANSWER_MUSHROOM.z - GLADE_TREE.z) * 0.5, 0.8, '#7fd6ff', 1.15);
  const flyHome = g.flies.flies[fly].home.clone();

  // ---------- the tree in the valley: its two mushrooms at the roots (its trunks are the scenery's) ----------
  const treeMush = new THREE.Mesh(mergeGeometries(treeMushrooms().map((m) => mushroomGeo('#e8473c', m.s * 1.1, m.x - DRAWING_TREE.x, m.z - DRAWING_TREE.z)), false)!,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }));
  treeMush.name = 'drawing-tree-mushrooms';
  treeMush.position.set(DRAWING_TREE.x, g.groundY(DRAWING_TREE.x, DRAWING_TREE.z), DRAWING_TREE.z);
  own(treeMush);
  const trunk = new THREE.Vector3(DRAWING_TREE.x, g.groundY(DRAWING_TREE.x, DRAWING_TREE.z) + 1.4, DRAWING_TREE.z);

  // ---------- the two fireflies: drawn only while they fly ----------
  const ffPos = new Float32Array(6), ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffTex = fireflyTexture();
  const ffMat = new THREE.PointsMaterial({ map: ffTex, size: 0.42, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff3a8', opacity: 0 });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.name = 'drawing-fireflies';
  fireflies.frustumCulled = false; fireflies.visible = false;
  g.scene.add(fireflies);

  scope.own(() => {
    for (const o of [...meshes, fireflies]) g.scene.remove(o);
    for (const m of [mushroom, plaque, treeMush]) m.geometry.dispose();
    ffGeo.dispose(); mushMat.dispose(); plaqueMat.dispose(); tex.dispose(); ffMat.dispose(); ffTex.dispose();
    (treeMush.material as THREE.Material).dispose();
  });

  /** How shown the drawing is, 0..1: whole from the start once it was found; else it shows under the butterfly. */
  let shown = mark() ? 1 : 0;
  /** The butterfly's way: from where it was to the crack (t from 0), then sitting there; null - roaming at home. */
  let flight: { from: THREE.Vector3; t: number } | null = null;
  let ffLeft = 0, treeTaps = 0, mushroomTaps = 0;
  let heard = 0, lastTap: { px: number; near: boolean; shown: number; busy: boolean; open: boolean } | null = null;
  const ffFrom = new THREE.Vector3();
  const glade = () => Math.hypot(hero.x - GLADE.x, hero.z - GLADE.z) < GLADE_LOOK_R;

  function take() {
    if (!mark()) {
      setMark(ws, DRAWING_MARK, 'found', day());
      sfx('chime');
      g.sparks.burst(plaqueMid.clone(), '#ffe58a', 26, 2.5);
      g.persist();
    } else sfx('soft');
    showDrawing(() => {
      // the cat's word once: the tree to look for, its two signs
      if (mark() && !mark()!.told) { markTold(ws, DRAWING_MARK); g.persist(); void g.speech.line('drawing_find', 'hint', 6000); }
      // she has seen it: the butterfly may go home
      if (flight && flight.t >= FLY_S) { flight = null; const b = g.flies.flies[fly]; b.landed = false; b.home.copy(flyHome); b.r = 0.8; }
    });
  }

  function tree() {
    treeTaps++;
    sfx('soft');
    g.sparks.burst(trunk.clone().setY(trunk.y - 1.2), '#fff3a8', 18, 2);
    ffLeft = FIREFLY_S; ffFrom.copy(trunk).setY(trunk.y - 1.3);
    fireflies.visible = true;
    if (mark()?.v === 'found') { setMark(ws, DRAWING_MARK, 'tree', day()); g.persist(); sfx('chime'); }
  }

  const px = () => (g.touch ? 90 : 60);
  return {
    tap(screenDist) {
      const near = (p: THREE.Vector3, r: number) => Math.hypot(p.x - hero.x, p.z - hero.z) < r;
      // what the walkthrough reads of a tap the game saw on the glade: how far from the drawing and why it was refused
      if (glade()) {
        heard++;
        lastTap = { px: Math.round(screenDist(plaqueMid)), near: near(plaqueMid, DRAWING_REACH), shown, busy: g.busy, open: drawingView.open };
      }
      if (g.busy || !g.started() || drawingView.open) return false;
      if (glade()) {
        if (shown >= 1 && near(plaqueMid, DRAWING_REACH) && screenDist(plaqueMid) < px()) { take(); return true; }
        if (near(mushTop, DRAWING_REACH) && screenDist(mushTop) < px()) {
          mushroomTaps++;
          sfx('pop');
          g.sparks.burst(mushTop.clone(), '#9fe8ff', 16, 1.8);
          if (!flight) { flight = { from: g.flies.flies[fly].pos.clone(), t: 0 }; g.flies.flies[fly].r = 0.3; }
          return true;
        }
        return false;
      }
      if (near(trunk, TREE_REACH) && screenDist(trunk) < px() * 1.4) { tree(); return true; }
      return false;
    },
    update(dt, time) {
      const here = glade();
      mushroom.visible = plaque.visible = here;
      if (here) mushMat.emissiveIntensity = 0.55 + Math.sin(time * 2.6) * 0.35;
      if (flight) {
        const b = g.flies.flies[fly];
        flight.t += dt;
        const k = Math.min(1, flight.t / FLY_S), e = k * k * (3 - 2 * k);
        if (k < 1) { b.home.lerpVectors(flight.from, perch, e); b.home.y += Math.sin(e * Math.PI) * 0.8; b.r = 0.3 * (1 - e); }
        else { b.landed = true; b.pos.copy(perch); shown = Math.max(shown, Math.min(1, (flight.t - FLY_S) / SHOW_S)); }
      }
      plaqueMat.opacity = shown;
      if (ffLeft > 0) {
        ffLeft = Math.max(0, ffLeft - dt);
        const age = FIREFLY_S - ffLeft, rise = Math.min(1, age / 1.5);
        for (let i = 0; i < 2; i++) {
          const a = time * (1.1 + i * 0.3) + i * Math.PI, r = 0.9 + Math.sin(time * 0.8 + i) * 0.25;
          const tx = hero.x + Math.sin(a) * r, ty = hero.y + 1.2 + Math.sin(time * 1.7 + i * 2) * 0.3, tz = hero.z + Math.cos(a) * r;
          // out of the roots first, then round her
          ffPos[i * 3] = ffFrom.x + (tx - ffFrom.x) * rise; ffPos[i * 3 + 1] = ffFrom.y + (ty - ffFrom.y) * rise; ffPos[i * 3 + 2] = ffFrom.z + (tz - ffFrom.z) * rise;
        }
        ffGeo.attributes.position.needsUpdate = true;
        ffMat.opacity = Math.min(1, age / 0.6, ffLeft / 1.2) * (0.8 + Math.sin(time * 6) * 0.2);
        fireflies.visible = ffLeft > 0;
      }
    },
    debug: {
      state: () => ({
        mark: mark()?.v ?? null, told: mark()?.told === true, flying: !!flight && flight.t < FLY_S, shown, open: drawingView.open, opened: drawingView.opened,
        fireflies: ffLeft, treeTaps, mushroomTaps, heard, lastTap,
      }),
      spots: { mushroom: mushTop.toArray() as [number, number, number], drawing: plaqueMid.toArray() as [number, number, number], tree: trunk.toArray() as [number, number, number] },
      stands: (() => {
        // the mushroom: from the glade's middle toward the way out; the drawing: 2.4 m before it and a little aside;
        // the tree: on the path where it is seen from
        const out = { x: (GLADE.x - GLADE_TREE.x) / 2.7, z: (GLADE.z - GLADE_TREE.z) / 2.7 };
        const f = { x: Math.sin(CRACK.facing), z: Math.cos(CRACK.facing) };
        const { from, dir } = treeView();
        return {
          mushroom: [GLADE.x + out.x * 1.4, GLADE.z + out.z * 1.4] as [number, number],
          drawing: [CRACK.x + f.x * 2.4 - f.z * 0.8, CRACK.z + f.z * 2.4 + f.x * 0.8] as [number, number],
          tree: [from.x + dir.x * 0.5, from.z + dir.z * 0.5] as [number, number],
        };
      })(),
    },
  };
}
