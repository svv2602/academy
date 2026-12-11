/**
 * The pieces of the yard of «Моя галявина» from the stash of decor (the customer 2026-12-11: «да, делай задел декора»,
 * «Все 13 + поднять стройку до 13 предметов»; 2026-12-10: «принимай решение по моделям самостоятельно - у нас уже
 * согласован основной стиль»): thirteen models made by Tripo (CREDITS.md), joined by tools/yard-atlas.mjs into one model
 * of the place, models/glade/yard-decor.glb - a node a piece, one material over one atlas. Not shapes of our own: their
 * geometry comes with the place (it is downloaded with the glade, worlds-data/glade/), so it is laid here when the place
 * loads (`loadYard`), and until then a piece is drawn as a plain box of its size (a test, the icons' page before the load).
 *
 * - The yard's eight (`YARD_SHAPES`, one family «Подвір'я» on the bar, the scarecrow its own in the garden): rewards of the
 *   orders of the place (the customer 2026-12-11: «второй»), one a card, the simple ones first (`YARD_ORDER`).
 * - The worlds' five (`WORLD_DECOR`): the ninth gift of each world (src/game/gifts.ts GIFTS), in the family of their role.
 *
 * All of them are drawn by one `BatchedMesh` of their own (./render.ts `build-yard`, textured and smooth, its shadow): +2
 * draw calls on a plot while one of them stands there. Their ids have no «_» (a colour after it would be read).
 */
import * as THREE from 'three';
import { gltf } from '../../core/assets';

/** The yard's eight, in the order the orders give them (the lead's plan, the customer's «второй» 2026-12-11). */
export const YARD_SHAPES = ['wheelbarrow', 'waterbarrel', 'haystack', 'scarecrow', 'well', 'beehive', 'coop', 'windmill'] as const;
export type YardShape = (typeof YARD_SHAPES)[number];
/** The worlds' five: the ninth gift of each world. */
export const WORLD_DECOR = { fairy: 'bridge', forest: 'stumphouse', sea: 'pier', sweet: 'eclairbench', sky: 'cloudswing' } as const;
export const DECOR_SHAPES = ['bridge', 'stumphouse', 'pier', 'eclairbench', 'cloudswing'] as const;
export type DecorShape = (typeof DECOR_SHAPES)[number];
/** Every piece of the model: the yard's and the worlds'. */
export const MODEL_SHAPES = [...YARD_SHAPES, ...DECOR_SHAPES] as const;
export type ModelShape = (typeof MODEL_SHAPES)[number];
/** The model of the place (under models/): its nodes named by the pieces. */
export const YARD_MODEL = 'glade/yard-decor';

/** The size of each piece as tools/yard-atlas.mjs lays it (m: width x height x depth), its stand-in box before the load. */
export const SIZE: Readonly<Record<ModelShape, readonly [number, number, number]>> = {
  wheelbarrow: [0.46, 0.6, 0.93], waterbarrel: [0.9, 0.89, 0.79], haystack: [1, 0.78, 1], scarecrow: [0.92, 1.29, 1],
  well: [0.94, 1.2, 0.9], beehive: [0.63, 0.8, 0.69], coop: [1, 0.87, 0.77], windmill: [1.38, 1.62, 1.4],
  bridge: [1, 0.39, 0.52], stumphouse: [0.99, 0.76, 1], pier: [0.99, 0.4, 0.6], eclairbench: [0.39, 0.6, 0.92], cloudswing: [0.8, 0.96, 1],
};

let geometries: Map<string, THREE.BufferGeometry> | null = null;
let texture: THREE.Texture | null = null;

/** Whether a kind's shape is one of the model's. */
export const isModelShape = (s: string): s is ModelShape => (MODEL_SHAPES as readonly string[]).includes(s);

/** The geometry of a piece of the model: the loaded one (`loadYard`), else a box of its size standing on 0. */
export function modelGeometry(s: ModelShape): THREE.BufferGeometry {
  const g = geometries?.get(s);
  if (g) return g.clone();
  const [w, h, d] = SIZE[s];
  const box = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
  box.deleteAttribute('uv');
  return box;
}
/** The atlas of the model, once loaded (null before: the plot draws the boxes plain). */
export const modelTexture = (): THREE.Texture | null => texture;
/** Whether the model is laid (the plot's batch takes its geometries then). */
export const yardLoaded = (): boolean => geometries !== null;

/**
 * Loads the model of the place and lays its pieces (the place's load, before its plots are made). A piece's node
 * is its geometry in the model's own metres (tools/yard-atlas.mjs: its footprint centred, its base at 0).
 */
export async function loadYard(): Promise<void> {
  if (geometries) return;
  layYard((await gltf(YARD_MODEL)).scene);
}
/** Lays the pieces of the loaded model (its scene): `loadYard`, or tools/build-icons-page.ts with the file of the source. */
export function layYard(scene: THREE.Object3D): void {
  scene.updateMatrixWorld(true);
  const out = new Map<string, THREE.BufferGeometry>();
  let map: THREE.Texture | null = null;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !isModelShape(m.name)) return;
    const geo = new THREE.BufferGeometry();
    for (const a of ['position', 'normal', 'uv']) if (m.geometry.getAttribute(a)) geo.setAttribute(a, m.geometry.getAttribute(a).clone());
    if (m.geometry.index) geo.setIndex(m.geometry.index.clone());
    geo.applyMatrix4(m.matrixWorld);
    out.set(m.name, geo);
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat.map) { map = mat.map; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
  });
  const missing = MODEL_SHAPES.filter((s) => !out.has(s));
  if (missing.length) throw new Error(`${YARD_MODEL}: no piece ${missing.join(', ')}`);
  geometries = out; texture = map;
}
