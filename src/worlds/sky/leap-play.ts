/**
 * The leap «Хто далі» in the scene (./leap.ts holds the rules, layout.ts LEAP the place): a cloud deck out from the windmill
 * island's edge with a line across it, open clouds, and a long field of clouds with marks of the distance on it. She runs,
 * jumps at the line, and is led over the clouds by an arc; a flag stands where she came down. Five calls in all: the deck
 * (with its bumper and edge stripes), the field (one texture with the marks), the flags (instanced), the line, the
 * distance over the last flag. Drawn only when near. Nothing is timed, lost or counted against her.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import { camDistance } from '../../core/tuning';
import type { Game } from '../../game/context';
import { createDailyCard } from '../../game/daily-play';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import type { WorldScope } from '../../game/scope';
import { el } from '../../ui/ui';
import { t } from '../../ui/strings';
import { LEAP, leapAt, leapFrame } from './layout';
import { APEX, BACK_S, REACH, FLAG_GAP, FLIGHT_S, arcY, bestOf, inWindow, isRecord, landingU, leapState, leapReward, leapSide, metres } from './leap';
import { leapPath } from './terrain';
import { dayPlay } from '../../game/potion-anywhere';

/** The seconds of a calm screen before the cat's card, and how near the deck she is for it (m). */
export const ASK_WAIT_S = 6, ASK_NEAR = 30;
const CARD = { id: 'leapCard', who: '🐱', cls: 'leap-card', closeId: 'leapNo' } as const;
/** m: the place is drawn this near. */
const SHOW = 90;
/** The most flags standing (the oldest of a long visit are taken down). */
const MAX_FLAGS = 12;
/** s: how long the distance stays over the last flag. */
const LABEL_S = 5;
/**
 * The camera of a play: from the side and a little behind, low, looking at a point `ahead` m before her along the line so
 * that the line, the arc and the flags are all in the frame.
 */
const CAM = { dist: 11.5, pitch: 0.2, mid: 1.8, ahead: 4.5, from: 5, to: 27, side: 1.0, behind: 0.55 } as const;
const GOLD = new THREE.Color('#ffa800'), RED = new THREE.Color('#d8102c');

type SayKey = 'sky_leap_ask' | 'sky_leap_how' | 'sky_leap_land' | 'sky_leap_record' | 'sky_leap_end';
type Phase = 'off' | 'run' | 'flight' | 'field' | 'back';

/** A box in the leap's own frame: `u0`…`u1` along the line, `w0`…`w1` to its right, `y0`…`y1` up; painted one colour. */
function box(u0: number, u1: number, w0: number, w1: number, y0: number, y1: number, color: string): THREE.BufferGeometry {
  const gm = new THREE.BoxGeometry(u1 - u0, y1 - y0, w1 - w0).toNonIndexed();
  const c = new THREE.Color(color), n = gm.getAttribute('position').count, cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  gm.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  gm.rotateY(-Math.atan2(LEAP.dz, LEAP.dx));
  const m = leapAt((u0 + u1) / 2, (w0 + w1) / 2);
  gm.translate(m.x, LEAP.top + (y0 + y1) / 2, m.z);
  return gm;
}

/** A ball of cloud, flattened, at (u, w) with its top `top` m under the deck's: one colour; `strip` - its uv on a field's texture. */
function cloudBall(u: number, w: number, r: number, topUnder: number, color: string, strip: boolean): THREE.BufferGeometry {
  const gm = new THREE.IcosahedronGeometry(r, 1).scale(1, 0.75, 1);
  const c = new THREE.Color(color), n = gm.getAttribute('position').count, cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  gm.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  if (strip) { const uv = gm.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.01); }
  gm.rotateY(-Math.atan2(LEAP.dz, LEAP.dx));
  const m = leapAt(u, w);
  gm.translate(m.x, LEAP.top - topUnder - r * 0.75, m.z);
  return gm;
}

/**
 * The puffy edge of a cloud slab `u0`…`u1` by `hw` m half width: two layers of round puffs all round (a thick lower one, a
 * lighter upper one), their tops just under the floor, so that the slab reads as a cloud and not as a plate. `strip` - the
 * field's texture (every puff reads one white strip of it).
 */
function cloudRim(u0: number, u1: number, hw: number, strip: boolean, tints: readonly [string, string]): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const ring = (r: number, step: number, topUnder: number, grow: number, tint: string) => {
    for (let u = u0 - 0.1; u <= u1 + 0.1; u += step) for (const side of [-1, 1]) out.push(cloudBall(u, side * (hw + grow - r * 0.35), r, topUnder, tint, strip));
    for (let w = -hw + step * 0.5; w <= hw - step * 0.4; w += step) for (const end of [u0, u1]) out.push(cloudBall(end + (end === u0 ? -1 : 1) * (grow - r * 0.35), w, r, topUnder, tint, strip));
  };
  ring(1.35, 1.5, 0.55, 0.55, tints[0]);      // the thick lower puffs
  ring(0.95, 1.05, 0.05, 0.3, tints[1]);      // the rim at the floor's edge, its top just under the floor
  return out;
}

function paintAll(gm: THREE.BufferGeometry, color: string) {
  const c = new THREE.Color(color), n = gm.getAttribute('position').count, cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  gm.setAttribute('color', new THREE.BufferAttribute(cols, 3));
}

/** The deck: a floor, stripes on its edges, a soft mint window before the line, a puffy edge all round (the bumper is its end). */
function deckGeometry(): THREE.BufferGeometry {
  const hw = LEAP.deckW / 2, parts: THREE.BufferGeometry[] = [
    box(LEAP.deckFrom, LEAP.deckTo, -hw, hw, -0.04, 0, '#ffe9b8'),
    box(LEAP.windowFrom, LEAP.windowTo, -hw + 0.35, hw - 0.35, 0, 0.02, '#a8f5d0'),
  ];
  for (let u = Math.ceil(LEAP.deckFrom); u + 1 <= LEAP.deckTo; u++) for (const side of [-1, 1]) {
    parts.push(box(u, u + 1, side > 0 ? hw - 0.35 : -hw, side > 0 ? hw : -hw + 0.35, 0, 0.03, (u + (side > 0 ? 1 : 0)) % 2 ? '#ff7fae' : '#ffd23f'));
  }
  parts.push(...cloudRim(LEAP.deckFrom, LEAP.deckTo, hw, false, ['#d9cff0', '#efe9fb']));
  // the bumper at the end: higher puffs across the deck that stop her (the keep-on does the stopping)
  for (let i = -2; i <= 2; i++) parts.push(cloudBall(LEAP.deckTo + 0.2, i * 0.8, 0.75 - Math.abs(i) * 0.06, -0.5, i % 2 ? '#ffffff' : '#ffe0ee', false));
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/** The texture of the field: bands of 5 m of the distance from the line, their marks written on them (the marks read along the run). */
function fieldTexture(): THREE.Texture | null {
  const len = LEAP.fieldTo - LEAP.fieldFrom, PX = 16, W = len * PX, H = LEAP.fieldW * PX;
  return labelTexture(W, H + 8, canvasFont(900, 28), '10 м', (c) => {
    for (let b = 0; b * 5 < len + 5; b++) {
      // the bands are 5 m of the distance from the line (u = line + 5 k), so the marks stand on their edges
      const u0 = LEAP.line + 5 * Math.ceil((LEAP.fieldFrom - LEAP.line) / 5) + (b - 1) * 5;
      c.fillStyle = b % 2 ? '#2aa5f2' : '#5cc2ff';
      c.fillRect((u0 - LEAP.fieldFrom) * PX, 0, 5 * PX, H);
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let m = 10; LEAP.line + m < LEAP.fieldTo; m += 5) {
      const x = (LEAP.line + m - LEAP.fieldFrom) * PX;
      c.fillStyle = '#e6f4ff'; c.fillRect(x - 2, 14, 4, H - 28);
      c.fillText(`${m} м`, x - 34, H / 2);
    }
    c.fillStyle = '#dce9f9'; c.fillRect(0, H, W, 8);       // the strip the puffs of the rim read from: cloud
  });
}

/** The field: a floor that reads the texture and a puffy cloud edge all round it. */
function fieldGeometry(): THREE.BufferGeometry {
  const len = LEAP.fieldTo - LEAP.fieldFrom, gm = new THREE.PlaneGeometry(len, LEAP.fieldW).rotateX(-Math.PI / 2).toNonIndexed();
  const pos = gm.getAttribute('position'), uv = gm.getAttribute('uv');
  const H = LEAP.fieldW * 16 / (LEAP.fieldW * 16 + 8);
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + len / 2) / len, 1 - (pos.getZ(i) + LEAP.fieldW / 2) / LEAP.fieldW * H);
  paintAll(gm, '#ffffff');
  gm.rotateY(-Math.atan2(LEAP.dz, LEAP.dx));
  const m = leapAt((LEAP.fieldFrom + LEAP.fieldTo) / 2);
  gm.translate(m.x, LEAP.top - 0.01, m.z);
  const parts = [gm, ...cloudRim(LEAP.fieldFrom, LEAP.fieldTo, LEAP.fieldW / 2, true, ['#c9dcf4', '#e2edfb'])];
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

/** A flag: a pole and a cloth to the front, white (the instance's colour tints it). */
function flagGeometry(): THREE.BufferGeometry {
  const pole = new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6).translate(0, 1.2, 0).toNonIndexed();
  const cloth = new THREE.BoxGeometry(1.2, 0.75, 0.05).translate(0.65, 2.0, 0).toNonIndexed();
  const merged = mergeGeometries([pole, cloth], false)!;
  pole.dispose(); cloth.dispose();
  return merged;
}

/** The label over a flag: «12 м» dark on a yellow pill (the font's weight and size are the pill's). */
const labelFor = (m: number) => labelTexture(256, 128, canvasFont(900, 72), `${m} м`, (c) => {
  c.fillStyle = '#ffc93a'; c.beginPath(); c.roundRect(8, 10, 240, 108, 44); c.fill(); c.lineWidth = 10; c.strokeStyle = '#1d2f7a'; c.stroke();
  c.fillStyle = '#1d2f7a'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(`${m} м`, 128, 68);
});

export function createLeap(g: Game, scope: WorldScope) {
  const top = LEAP.top, hp = g.hero.root.position;
  const mid = leapAt((LEAP.fieldFrom + LEAP.deckFrom) / 2 + 8);
  const rot = -Math.atan2(LEAP.dz, LEAP.dx);

  const deckGeo = deckGeometry();
  const deckMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.name = 'leap-deck';
  const fieldTex = fieldTexture();
  const fieldGeo = fieldGeometry();
  // the haze of the sky washes far colours out: the field, the flags and the line are drawn without it, and the field glows a little by its own texture
  const fieldMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: fieldTex,  color: fieldTex ? '#ffffff' : '#2fa8f0', roughness: 0.95, fog: false });
  const field = new THREE.Mesh(fieldGeo, fieldMat);
  field.name = 'leap-field';
  const flagGeo = flagGeometry();
  const flagMat = new THREE.MeshBasicMaterial({ fog: false });
  const flags = new THREE.InstancedMesh(flagGeo, flagMat, MAX_FLAGS);
  flags.name = 'leap-flags'; flags.count = 0; flags.frustumCulled = false;
  const lineGeo = new THREE.BoxGeometry(0.5, 0.05, LEAP.deckW - 0.7).rotateY(rot);
  const lineMat = new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  const line = new THREE.Mesh(lineGeo, lineMat);
  line.name = 'leap-line';
  { const p = leapAt(LEAP.line); line.position.set(p.x, top + 0.05, p.z); }
  let labTex: THREE.Texture | null = null;
  const labMat = new THREE.SpriteMaterial({ map: null, transparent: true, depthWrite: false, depthTest: false, opacity: 0, fog: false, toneMapped: false });
  const label = new THREE.Sprite(labMat);
  label.name = 'leap-label'; label.scale.set(3.6, 1.8, 1);
  g.scene.add(deck, field, flags, line, label);
  deck.visible = field.visible = flags.visible = line.visible = label.visible = false;
  leapState.held = g.debug;

  // the play: where she is in it, the visit's leaps and flags, the last leap's script
  let phase: Phase = 'off', prevY = top, lastU = 0, w0 = 0, u0 = 0, landU = 0, t0 = 0, visit = 0, farthest = 0;
  let howSaid = false, endSaid = false, labelT = 0, flashT = 0, plays = 0, bumped = 0, lastM = 0, lastWasRecord = false;
  let camMine = false, camX = mid.x, camZ = mid.z;
  // the flags: the gold one stands on her best (from the save, from the start of the play, and moves to a new best), the red ones on the
  // other leaps of the visit
  type Flag = { u: number; w: number; m: number; saved?: boolean };
  let record: Flag | null = null, lastAt: { u: number; w: number } | null = null;
  const reds: Flag[] = [];
  const flagList = (): Flag[] => (record ? [record, ...reds] : [...reds]);
  let fromU = 0, fromW = 0;
  const say = (key: SayKey) => { void g.speech.line(key, 'hint', 2500); };
  const today = () => leapState.day ?? dayKey(new Date());
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), one = new THREE.Vector3(1, 1, 1);

  const placeFlags = () => {
    const all = flagList();
    all.forEach((f, i) => {
      const p = leapAt(f.u, f.w);
      flags.setMatrixAt(i, m4.compose(new THREE.Vector3(p.x, top, p.z), q, one));
      flags.setColorAt(i, record && i === 0 ? GOLD : RED);
    });
    flags.count = all.length;
    flags.instanceMatrix.needsUpdate = true;
    if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
  };
  const drawLabel = (m: number) => {
    labTex?.dispose(); labTex = labelFor(m);
    labMat.map = labTex; labMat.needsUpdate = true;
  };

  const camera = (on: boolean) => {
    if (on) {
      // standing (a narrow screen) the camera goes more behind her, so that she stays big
      const tall = g.camera.aspect < 1, side = tall ? 0.55 : CAM.side, behind = tall ? 1 : CAM.behind;
      const sx = -LEAP.dz * side - LEAP.dx * behind, sz = LEAP.dx * side - LEAP.dz * behind;
      camMine = true; g.camOverride = Math.max(CAM.dist * (tall ? 1.35 : 1), camDistance(g.camera.aspect) * 0.95);
      g.camLook = { pitch: CAM.pitch, y: top + CAM.mid, yaw: Math.atan2(sx, sz), x: camX, z: camZ };
    } else if (camMine) { camMine = false; g.camOverride = null; g.camLook = null; }
  };

  scope.own(() => { dayPlay('leap', false); });
  scope.own(() => {
    phase = 'off'; leapPath.leaping = false; camera(false);
    g.scene.remove(deck, field, flags, line, label); el.btnJump.classList.remove('play-cue');
    deckGeo.dispose(); deckMat.dispose(); fieldGeo.dispose(); fieldMat.dispose(); fieldTex?.dispose(); flagGeo.dispose(); flagMat.dispose(); flags.dispose();
    lineGeo.dispose(); lineMat.dispose(); labTex?.dispose(); labMat.dispose();
  });

  /** The cat and the pet that follows her wait by her side, on the deck or the field: never over the clouds between. */
  const bring = (u: number) => {
    const w = leapFrame(hp.x, hp.z).w;
    const c = leapAt(u - 1.6, w + 1.3);
    g.cat.root.position.set(c.x, top, c.z);
    const pet = g.pets.follower;
    if (pet) { const d = leapAt(u - 2.4, w - 1.3); pet.root.position.set(d.x, top, d.z); }
  };
  /** The play begins: on the deck (the run) or, when it was taken from her and given back, on the field; the gold flag stands on her best. */
  const begin = () => {
    const onField = leapSide(hp.x, hp.z) === 'field';
    phase = onField ? 'field' : 'run'; visit = 0; farthest = 0; endSaid = false; reds.length = 0; lastAt = null; bumped = 0; plays++;
    const best = g.save.leap?.best;
    record = best ? { u: Math.min(LEAP.fieldTo - 0.6, Math.max(LEAP.fieldFrom + 0.6, LEAP.line + best)), w: 0, m: best, saved: true } : null;
    placeFlags();
    if (onField) bring(leapFrame(hp.x, hp.z).u);
    if (!howSaid && !g.save.leap?.played) { howSaid = true; say('sky_leap_how'); }
  };
  /** The play ends: she walked off the deck, or something took the game (a task, a talk, a scene) - then without the word. */
  const finish = (word = true) => {
    const was = phase;
    phase = 'off'; leapPath.leaping = false; label.visible = false;
    if (word && was !== 'off' && visit > 0 && !endSaid) { endSaid = true; say('sky_leap_end'); }
  };

  const takeOff = (u: number) => {
    phase = 'flight'; t0 = 0; u0 = u; w0 = leapFrame(hp.x, hp.z).w; landU = landingU(u);
    leapPath.leaping = true; sfx('jump');
  };
  const land = () => {
    const m = metres(landU), first = visit === 0;
    visit++; lastM = m;
    phase = 'field'; leapPath.leaping = false;
    // a flag where she came down, kept apart from the others; the farthest of the visit is gold
    let w = w0;
    for (let tries = 0; tries < 6 && flagList().some((f) => Math.hypot(f.u - landU, f.w - w) < FLAG_GAP); tries++) w = w0 + (tries % 2 ? 1 : -1) * FLAG_GAP * Math.ceil((tries + 1) / 2);
    w = Math.max(-LEAP.fieldW / 2 + 0.6, Math.min(LEAP.fieldW / 2 - 0.6, w));
    const before = g.save.leap?.best;
    lastWasRecord = isRecord(before, m);
    // the farthest she has ever leapt is gold (the first leap of all is her best so far); any other is red
    const addRed = (f: Flag) => { if (reds.length >= MAX_FLAGS - 1) reds.shift(); reds.push(f); };
    if (before === undefined || m > before) {
      // the gold of this visit's own leap stays where it is, red, to show how much farther she went; the gold of the save just goes
      if (record && !record.saved) addRed({ u: record.u, w: record.w, m: record.m });
      record = { u: landU, w, m };
    } else addRed({ u: landU, w, m });
    lastAt = { u: landU, w };
    farthest = Math.max(farthest, m);
    placeFlags();
    drawLabel(m); labelT = LABEL_S;
    bring(landU);
    g.save.leap = { ...g.save.leap, best: bestOf(before, m) };
    g.sparks.burst(g.above(hp, 0.3), lastWasRecord ? '#ffd24a' : '#ff6b81', 18, 2.4); sfx(lastWasRecord ? 'good' : 'chime');
    if (lastWasRecord) say('sky_leap_record'); else if (first) say('sky_leap_land');
    // three stars for the first leap of a day that came down on the field, none for a record
    if (leapReward(g.save, today()) > 0) g.addStars(3, g.above(hp, 1.4));   // a number in the call (src/game/no-penalties.test.ts)
    g.persist();
  };
  /** «Назад»: she slides back on a little cloud to the start of the deck. */
  const back = () => {
    if (phase !== 'field') return;
    const f = leapFrame(hp.x, hp.z);
    phase = 'back'; t0 = 0; fromU = f.u; fromW = f.w; leapPath.leaping = true; sfx('pop');
  };

  const goOn = () => {
    if (g.busy) return;
    if (!howSaid && !g.save.leap?.played) { howSaid = true; say('sky_leap_how'); }
    const p = leapAt(LEAP.deckFrom + 1.5);
    g.auto = { x: p.x, z: p.z, stuck: 0, last: Infinity };
  };

  const card = createDailyCard(g, {
    key: 'leap', card: CARD, yesId: 'leapYes', icon: '🚩', yes: () => t('sky_leap_yes'), say: () => say('sky_leap_ask'), go: () => goOn(),
    today, wait: () => leapState.wait ?? ASK_WAIT_S,
  });

  const start = leapAt(-3);
  const spot: Spot = { pos: new THREE.Vector3(start.x, top, start.z), r: 4.2, label: 'sky_leap_button', on: () => phase === 'off' && !g.busy, run: goOn };
  const mid2 = leapAt((LEAP.fieldFrom + LEAP.fieldTo) / 2);
  const backSpot: Spot = { pos: new THREE.Vector3(mid2.x, top, mid2.z), r: 13, label: 'sky_leap_back', on: () => phase === 'field' && !g.busy, run: back };

  return {
    spots: [spot, backSpot],
    update(dt: number, time: number, canMove: boolean) {
      dayPlay('leap', phase !== 'off');   // no potion bends her jump in the leap (src/game/potion-anywhere.ts)
      const f = leapFrame(hp.x, hp.z), dist = Math.hypot(hp.x - mid.x, hp.z - mid.z);
      const near = dist < SHOW;
      deck.visible = field.visible = line.visible = near; flags.visible = near && flags.count > 0;
      const side = leapSide(hp.x, hp.z);
      const wasY = prevY; prevY = hp.y;
      if (phase === 'off') {
        // the play begins on the deck, or on the field when she is found there (it was taken from her there, or the game began there)
        if (((side === 'deck' && f.u >= 0) || side === 'field') && !g.busy && canMove) begin();
      } else if (g.busy && phase === 'run') finish(false);
      else if (phase === 'field') {
        // held there by a talk or a task: «Назад» is hers again as soon as the game is free; carried off the field (a teleport, a reload), the play ends
        if (!g.busy && side !== 'field') finish(false);
      }
      else if (phase === 'run') {
        if (side === 'field') phase = 'field';
        else if (side === null && f.u < LEAP.deckFrom - 0.5) finish();
        else if (hp.y > top + 0.04 && wasY <= top + 0.04 && inWindow(lastU) && side === 'deck') takeOff(lastU);
        else if (f.u > LEAP.deckTo - 0.9 && hp.y <= top + 0.04) { flashT = 1; if (bumped++ === 0) sfx('soft'); }
        else bumped = Math.min(bumped, 1);
        lastU = f.u;
      } else if (phase === 'flight') {
        t0 += dt;
        const s = Math.min(1, t0 / FLIGHT_S), e = s;      // an even pace along the line: the arc is the height
        const p = leapAt(u0 + (landU - u0) * e, w0);
        hp.x = p.x; hp.z = p.z; hp.y = top + arcY(s);
        g.hero.face(Math.atan2(LEAP.dx, LEAP.dz), dt);
        g.hero.play('Run', 0.1);      // the long jump: a stride in the air, arms swinging
        if (s >= 1) { hp.y = top; land(); }
      } else if (phase === 'back') {
        t0 += dt;
        const s = Math.min(1, t0 / BACK_S), e = s * s * (3 - 2 * s);
        const p = leapAt(fromU + (1.5 - fromU) * e, fromW * (1 - e));
        hp.x = p.x; hp.z = p.z; hp.y = top + 0.5 * Math.sin(Math.PI * s);
        if (s >= 1) {
          hp.y = top; phase = 'run'; leapPath.leaping = false; lastU = 1.5; bumped = 0; bring(1.5);
          if (visit > 0 && !endSaid) { endSaid = true; say('sky_leap_end'); }
        }
      }
      const live = phase !== 'off' && !(g.busy && (phase === 'field' || phase === 'run'));
      // the camera looks at a point ahead of her along the line, gliding
      if (live) {
        const tu = Math.max(CAM.from, Math.min(CAM.to, f.u + CAM.ahead)), p = leapAt(tu);
        const k = Math.min(1, dt * 4);
        camX += (p.x - camX) * k; camZ += (p.z - camZ) * k;
      } else { camX = hp.x; camZ = hp.z; }
      camera(live);
      // the boost button is not needed here and lay over her (the player shows it again the next frame)
      if (live) el.btnBoost?.classList.add('hidden');

      // the cue: the line pulses while she is on the deck before it, lit in the window; it flashes when she ran to the end
      flashT = Math.max(0, flashT - dt);
      const onDeck = phase === 'run' && side === 'deck';
      const inWin = onDeck && inWindow(f.u);
      const pulse = 0.5 + 0.5 * Math.sin(time * (inWin ? 9 : 4));
      lineMat.opacity = onDeck ? Math.min(1, 0.45 + 0.4 * pulse + (inWin ? 0.15 : 0) + flashT * 0.5) : phase === 'off' ? 0.45 : 0.3;
      line.scale.set(1 + (inWin ? 0.5 * pulse : 0) + flashT * 0.8, 1, 1);
      el.btnJump.classList.toggle('play-cue', inWin);
      // the distance over the last flag
      if (labelT > 0 && lastAt) {
        labelT -= dt;
        const p = leapAt(lastAt.u, lastAt.w);
        label.position.set(p.x, top + 3.7 + Math.min(1, LABEL_S - labelT) * 0.3, p.z);
        labMat.opacity = Math.min(1, labelT);
        label.visible = near;
      } else { labMat.opacity = 0; label.visible = false; }

      card.update(dt, canMove, phase === 'off' && !leapState.held && dist < ASK_NEAR);
    },
    debug: {
      state: () => ({ phase, u: +leapFrame(hp.x, hp.z).u.toFixed(2), flightT: t0, plays, visit, farthest, lastM, lastRecord: lastWasRecord, flags: flagList().map((x, i) => ({ ...x, gold: !!record && i === 0 })), mark: g.save.leap ?? null, shown: deck.visible, open: card.open, held: leapState.held, at: { x: LEAP.E.x, z: LEAP.E.z }, apex: APEX, camLook: g.camLook !== null, camOver: g.camOverride, cue: lineMat.opacity, lit: el.btnJump.classList.contains('play-cue') }),
      hold() { leapState.held = true; },
      /** Takes the game as a talk or a task would (the walkthrough's lever, ?debug only). */
      busy(on: boolean) { g.busy = on; },
      release() { leapState.held = false; },
      day(key: string | null) { leapState.day = key; },
      wait(s: number | null) { leapState.wait = s; },
    },
  };
}

/** The play as an episode of the world for the walkthrough (?debug, `__game.episodes`; the kind "leap", tools/world-pass.mjs). */
export function leapEpisode(play: ReturnType<typeof createLeap>) {
  return {
    id: 'leap',
    kind: 'leap',
    due: () => true,
    /** where she stands for the cat's card (near enough, no button yet), at the start of the deck, and away from it. */
    meet: leapAt(-9, 5), start: leapAt(-3), deck: leapAt(0.5), away: leapAt(-14),
    /** her u (m along the line) of a press: far from the window (early), at its start, in its middle and at the line. */
    press: { early: 2.5, near: LEAP.windowFrom + 0.4, mid: (LEAP.windowFrom + LEAP.line) / 2, far: LEAP.line },
    reach: REACH, line: LEAP.line, windowFrom: LEAP.windowFrom, windowTo: LEAP.windowTo, dir: { x: LEAP.dx, z: LEAP.dz },
    get lookLabel() { return t('sky_leap_button'); },
    get backLabel() { return t('sky_leap_back'); },
    state: () => play.debug.state(),
  };
}
