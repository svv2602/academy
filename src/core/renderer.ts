import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { autoMayRaise, autoRaise, autoSecond, autoStart, res, sceneHold, startTier, type Tier } from './quality';
import { crashTier, loadingGuard } from './crash-guard';
import { storeSave, type Save } from './save';
import { setDrawRange } from './instancing';
import { uTier } from './materials';
import { voiceText } from './voice';
import { el } from '../ui/ui';
import { transition } from '../game/transition';


/**
 * The renderer, the scene and the camera. A factory, not module code: main.ts imports this before its WebGL2 check
 * (TECH-07), and a renderer made at import would throw on a browser without WebGL2.
 */
/**
 * The camera's vertical field of view, degrees, for the screen's aspect: wider upright (a phone held so), as the game
 * plays it - one rule for the game and the measures of a task's frame (src/game/worldtasks/frames.test.ts).
 */
export const fovFor = (aspect: number): number => (aspect < 1 ? 70 : 55);

export function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  // soft PCF: since three 0.182 PCFShadowMap is the soft one (PCFSoftShadowMap is deprecated, with a warning)
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 600);
  return { renderer, scene, camera };
}

export interface Quality {
  readonly tier: Tier;
  /** Sizes the canvas and the camera, and sets up the shadows and the bloom of the current tier. */
  apply(): void;
  /** The parent pinned a tier (or went back to automatic): it applies at once, unless ?q= holds this page. */
  applyPin(): void;
  render(dt: number): void;
  /** The frame counter and the game's own tier; call once a frame after `render`, with `meterTime` (src/core/quality.ts). */
  meter(dt: number, persist: () => void): void;
  /**
   * TECH-15: the sun of the world played from now on (a change of world; the sun of the world left is gone with its
   * scope). It casts the shadows of the current tier, and every later `apply()` sets up this one.
   */
  setSun(sun: THREE.DirectionalLight): void;
}

/**
 * The quality tiers. 2: bloom+shadows, 1: shadows, 0: plain. TECH-04: ?q= > the parent's pin > the tier the last session
 * ended on (every tenth launch, and a launch after a break of half an hour, one higher). A launch is a page load: the
 * counter and the tier are stored at once. TECH-16: while it is played the game lowers and raises its own tier by the
 * frames of each second (src/core/quality.ts), and stores every change at once.
 */
export function createQuality(o: {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; sun: THREE.DirectionalLight;
  save: Save; param: string | null; touch: boolean; debug: boolean;
  /** The game moves the resolution by itself (`res` of src/core/quality.ts); by default - without ?debug (main.ts adds `&res=auto`). */
  resAuto?: boolean;
}): Quality {
  const { renderer, scene, camera, save, touch, debug } = o;
  let sun = o.sun;
  // the time since the last frame of play (the session's own clock, src/game/session.ts): a cooled phone tries higher
  const last = save.session?.last;
  const start = startTier({ param: o.param, pinned: save.pinTier, saved: save.tier, launches: save.launches,
    gapMs: typeof last === 'number' && Number.isFinite(last) ? Date.now() - last : null });
  // the launch before fell while it built a world (src/core/crash-guard.ts): one tier lower, kept as the game's own
  const crash = crashTier(start, save.tier, loadingGuard.read(), Date.now());
  if (crash.fell && debug) console.log(`crash guard: the launch before fell while a world was built; the tier ${start.tier} -> ${crash.tier}`);
  let tier: Tier = crash.tier;
  const byParam = start.by === 'param';         // ?q= fixes the tier for this page and leaves the remembered one alone
  save.launches = start.launches;
  if (!byParam) save.tier = tier;
  storeSave(save);
  let composer: EffectComposer | null = null;
  let fpsT = 0, fpsN = 0;
  /** What the game keeps of its own tier (src/core/quality.ts); a raise at the launch starts on trial. */
  let auto = autoStart(tier, start.raised && tier === start.tier);
  /** The frame of a change of world was closed in the second being counted. */
  let closedInSecond = false;
  res.on = o.resAuto ?? false; res.held = null; res.s = 100; res.changes = [];

  function apply() {
    uTier.value = tier;
    renderer.setPixelRatio(ratio());
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = fovFor(camera.aspect);
    camera.updateProjectionMatrix();
    setDrawRange(tier === 2 ? 1 : tier === 1 ? 0.8 : 0.62);
    renderer.shadowMap.enabled = tier > 0;
    sun.castShadow = tier > 0;
    sun.shadow.mapSize.setScalar(tier === 2 ? 2048 : 1024);
    sun.shadow.map?.dispose(); sun.shadow.map = null;
    composer?.dispose(); composer = null;
    if (tier === 2) {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: touch ? 2 : 4 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.32, 0.7, 0.9));
      composer.addPass(new OutputPass());
    }
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m)) m.needsUpdate = true; });
  }

  /** The pixel ratio drawn: the tier's, times the share of the resolution (`res`, src/core/quality.ts). */
  function ratio() {
    return Math.min(devicePixelRatio, tier === 2 ? 2 : tier === 1 ? 1.5 : 1) * res.s / 100;
  }

  /** The share of the resolution changed: the canvas and the bloom's targets resized, nothing else built again. */
  function applyRes() {
    renderer.setPixelRatio(ratio());
    renderer.setSize(innerWidth, innerHeight, false);
    if (composer) { composer.setPixelRatio(ratio()); composer.setSize(innerWidth, innerHeight); }
  }

  /** The share the game draws now: the lever's, the game's own (only while it keeps its tier itself), else 100. */
  function share(free: boolean) {
    return res.held ?? (free && res.on ? auto.res : 100);
  }

  function setShare(s: number) {
    if (s === res.s) return;
    res.s = s; applyRes();
    res.changes.push({ s, tier }); if (res.changes.length > 50) res.changes.shift();
  }
  res.apply = () => setShare(share(!byParam && save.pinTier === null));

  function applyPin() {
    if (byParam || save.pinTier === null || save.pinTier === tier) return;
    tier = save.pinTier; save.tier = tier; res.s = res.held ?? 100; apply();
  }

  function render(dt: number) {
    renderer.info.reset();
    // behind the fully closed frame a world is taken out and another built: only the layer is drawn (transition.hideWorld)
    if (!transition.hidesWorld) { if (composer) composer.render(dt); else renderer.render(scene, camera); }
    // The transition between worlds (TECH-15), over the finished frame of either path: straight into the canvas, after
    // the bloom and the tone curve. Outside a transition it draws nothing - the count of calls stays as it was.
    transition.render(renderer, dt);
  }

  /** A tier the game chose by itself: applied, and stored at once - the next launch starts from it (TECH-04). */
  function setTier(next: Tier, persist: () => void) {
    tier = next; res.s = res.held ?? 100; apply(); save.tier = tier; persist();
    res.changes.push({ s: res.s, tier }); if (res.changes.length > 50) res.changes.shift();
  }

  // fps meter + the game's own tier (TECH-16). The frames are measured with or without ?debug: the tier needs them.
  function meter(dt: number, persist: () => void) {
    fpsT += dt; fpsN++;
    // ?q= and the parent's pin fix the tier; back to automatic, the game keeps on from the tier it is at
    const free = !byParam && save.pinTier === null;
    if (free && auto.tier !== tier) auto = autoStart(tier);
    // TECH-15: while the frame is closed for a change of world, a world is loaded and built behind it - slow frames that
    // say nothing of the tier (autoSecond starts over after it). A try up is made there, unseen: the frame is closed.
    // a scene that holds the meter (`sceneHold`, the final chapter at the Tree): its seconds as a closed frame, no try up
    if (sceneHold.on) closedInSecond = true;
    if (transition.active) {
      closedInSecond = true;
      if (free && transition.closed && autoMayRaise(auto)) { auto = autoRaise(auto); setTier(auto.tier, persist); }
    }
    if (fpsT >= 1) {
      const fps = fpsN / fpsT; fpsT = 0; fpsN = 0;
      if (debug) el.fps.textContent = `${fps.toFixed(0)} fps · q${tier}${res.s < 100 ? ` ×${(res.s / 100).toFixed(2)}` : ''} · ${(renderer.info.render.triangles / 1000).toFixed(0)}k tris · ${renderer.info.render.calls} calls · ${voiceText()}`;
      if (free) {
        auto = autoSecond(auto, fps, { closed: closedInSecond, hidden: document.hidden, res: res.on && res.held === null });
        if (auto.tier !== tier) setTier(auto.tier, persist);
      }
      setShare(share(free));
      closedInSecond = false;
    }
  }

  function setSun(next: THREE.DirectionalLight) {
    sun = next;
    sun.castShadow = tier > 0;
    sun.shadow.mapSize.setScalar(tier === 2 ? 2048 : 1024);
  }

  return { get tier() { return tier; }, apply, applyPin, render, meter, setSun };
}
