// The page of tools/build-icons.mjs (served by vite's development server, never built): draws one kind of piece of the
// building at a time with the game's own shapes, tints, material and light (the meadow's sky light and sun, the renderer's
// tone mapping), three quarters from above, on a transparent ground, and hands the frame back as a PNG data URL.
import * as THREE from 'three';
import { propMaterial } from '../src/core/materials';
import { mat } from '../src/core/style';
import { SKY } from '../src/game/meadow/meadow';
import { ICON_KINDS } from '../src/game/build/icons';
import { gateLeafGeometry, shapeGeometry, shapeOf, tintOf } from '../src/game/build/pieces';
import { isModelShape, layYard, modelTexture } from '../src/game/build/yard';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const SIDE = 512;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(SIDE, SIDE);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// the light of «Моя галявина» with no magic (src/worlds/glade/index.ts GLADE_SKY: hemi 1.25, sun 2.6; its colours the meadow's)
scene.add(new THREE.HemisphereLight(SKY.hemiSky, SKY.hemiGround, 1.25));
const sun = new THREE.DirectionalLight(SKY.sunColor, 2.6);
sun.position.set(-3, 6, 4);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
const body = propMaterial(0, { roughness: 0.9, flatShading: true });
const glow = mat.glow('goldGlow', 0.8);

/** One kind drawn: its shape, its glow, a gate's leaf shut; its tint the copy's colour, as on the plot (./render.ts). */
function draw(kind: string): string {
  const shape = shapeOf(kind);
  if (!shape) throw new Error(`no shape for the kind "${kind}"`);
  const group = new THREE.Group();
  const geo = shapeGeometry(shape);
  const parts = [geo.body, ...(shape === 'gate' ? [gateLeafGeometry()] : [])];
  // a piece of the model of the yard (src/game/build/yard.ts): its atlas, smooth, as the plot's batch draws it
  if (isModelShape(shape)) group.add(new THREE.Mesh(geo.body, new THREE.MeshStandardMaterial({ map: modelTexture(), roughness: 0.9, metalness: 0 })));
  else for (const g of parts) {
    const m = new THREE.InstancedMesh(g, body, 1);
    m.setMatrixAt(0, new THREE.Matrix4());
    m.setColorAt(0, tintOf(kind));
    group.add(m);
  }
  if (geo.glow) group.add(new THREE.Mesh(geo.glow, glow));
  scene.add(group);
  // framed whole: the camera three quarters from above (45° round, 35° down), at the distance its bounding sphere needs
  const sphere = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere());
  const dist = sphere.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.04;
  const dir = new THREE.Vector3(Math.sin(Math.PI / 4) * Math.cos(0.61), Math.sin(0.61), Math.cos(Math.PI / 4) * Math.cos(0.61));
  camera.position.copy(sphere.center).addScaledVector(dir, dist);
  camera.lookAt(sphere.center);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(group);
  for (const o of group.children) (o as THREE.Mesh).geometry.dispose();
  return url;
}

// the model of the yard as tools/assets.mjs wrote it for the glade (the development server serves worlds-data/ as it lies)
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/worlds-data/glade/models/glade/yard-decor.glb').then((g) => {
  layYard(g.scene);
  Object.assign(window, { iconKinds: () => [...ICON_KINDS], drawIcon: draw, iconsReady: true });
}, (e: unknown) => { throw e; });
