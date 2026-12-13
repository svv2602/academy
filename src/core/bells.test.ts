// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BELL_RATE, LOUDNESS, SCORES, bell, loudness, pluck, renderNote, renderSfx, type BellSfx } from './bells';

/**
 * The bells and the harp of the effects (./bells.ts): never louder than the sine tones of before, the same on every
 * device, at their pitch, and rendered once into a buffer that src/core/audio.ts plays.
 */

const SR = BELL_RATE;
/** The tone of src/core/audio.ts before 2026-12-13: 15 ms up, exponential down to 0.0005 at `dur`. */
function tone(b: Float32Array, f: number, t0: number, dur: number, type: 'sine' | 'triangle', peak: number) {
  const i0 = Math.round(t0 * SR), n = Math.round((dur + 0.05) * SR);
  for (let j = 0; j < n && i0 + j < b.length; j++) {
    const t = j / SR, ph = f * t;
    const g = t < 0.015 ? (peak * t) / 0.015 : t <= dur ? peak * (0.0005 / peak) ** ((t - 0.015) / (dur - 0.015)) : 0.0005;
    b[i0 + j] += (type === 'sine' ? Math.sin(2 * Math.PI * ph) : 1 - 4 * Math.abs(Math.round(ph - 0.25) - (ph - 0.25))) * g;
  }
}
const BEFORE: Record<BellSfx, [number, number, number][]> = {
  chime: [[1047, 0, 0.5], [1319, 0.08, 0.5], [1568, 0.16, 0.7]],
  good: [[784, 0, 0.25], [988, 0.1, 0.25], [1175, 0.2, 0.5]],
  fanfare: [[523, 0, 0.4], [659, 0.15, 0.4], [784, 0.3, 0.4], [1047, 0.45, 0.9], [1319, 0.75, 1.2], [1568, 0.9, 1.6]],
};
function before(kind: BellSfx) {
  const b = new Float32Array(3 * SR);
  for (const [f, at, dur] of BEFORE[kind]) { tone(b, f, at, dur, 'sine', 0.5); tone(b, f * 2, at, dur * 0.6, 'triangle', 0.12); }
  return b;
}
function noteBefore(f: number) {
  const b = new Float32Array(Math.round(1.3 * SR));
  tone(b, f, 0, 1.1, 'sine', 0.45); tone(b, f * 2, 0, 0.5, 'triangle', 0.1); tone(b, f * 3, 0, 0.25, 'sine', 0.05);
  return b;
}
/** The energy of `b` at `f` Hz over its first `s` seconds (Goertzel). */
function at(b: Float32Array, f: number, s = 0.3) {
  const n = Math.min(b.length, Math.round(s * SR)), c = 2 * Math.cos((2 * Math.PI * f) / SR);
  let p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) { const p = b[i] + c * p1 - p2; p2 = p1; p1 = p; }
  return p1 * p1 + p2 * p2 - c * p1 * p2;
}
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

describe('the effects of bells and harp', () => {
  it('none is louder than its tones of before: the peak and the loudest 50 ms, each', () => {
    for (const kind of Object.keys(SCORES) as BellSfx[]) {
      const was = loudness(before(kind), SR), now = loudness(renderSfx(kind, SR), SR);
      expect(now.peak, `${kind}: the peak`).toBeLessThanOrEqual(was.peak);
      expect(now.rms, `${kind}: the loudest 50 ms`).toBeLessThanOrEqual(was.rms);
      expect(LOUDNESS[kind].peak, `${kind}: its limit`).toBeLessThanOrEqual(was.peak);
      expect(now.rms, `${kind}: still heard`).toBeGreaterThan(was.rms * 0.5);
    }
  });

  it('the music box\'s note is no louder than before at any pitch it is asked for', () => {
    for (const f of [...PENTATONIC, 329.63, 523.25, 659.25, 783.99, 1046.5]) {
      const was = loudness(noteBefore(f), SR), now = loudness(renderNote(f, SR), SR);
      expect(now.peak, `${f} Hz`).toBeLessThanOrEqual(was.peak);
      expect(now.rms, `${f} Hz`).toBeLessThanOrEqual(was.rms);
    }
  });

  it('sounds at its pitch: the fundamental stronger than a semitone either side', () => {
    for (const f of [261.63, 440, 880]) {
      const b = renderNote(f, SR);
      expect(at(b, f)).toBeGreaterThan(at(b, f * 2 ** (1 / 12)) * 20);
      expect(at(b, f)).toBeGreaterThan(at(b, f / 2 ** (1 / 12)) * 20);
    }
    const s = pluck(SR, 784, 1.4, 3);
    expect(at(s, 784)).toBeGreaterThan(at(s, 784 * 2 ** (1 / 12)) * 20);
  });

  it('the same on every device, finite, and ending in silence (no click)', () => {
    for (const kind of Object.keys(SCORES) as BellSfx[]) {
      const a = renderSfx(kind, SR), b = renderSfx(kind, SR);
      expect(a).toEqual(b);
      expect(a.every(Number.isFinite)).toBe(true);
      expect(Math.abs(a[a.length - 1])).toBeLessThan(1e-3);
      expect(a.length / SR, `${kind}: its length`).toBeLessThan(5);
    }
    expect(bell(SR, 1047, 'chime', 0.9, 4)).toEqual(bell(SR, 1047, 'chime', 0.9, 4));
  });
});

// ---- src/core/audio.ts plays them: a stand-in audio context that records what it is asked for
class Param { value = 1; setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} }
class Node { gain = new Param(); frequency = new Param(); type = ''; connect() {} disconnect() {} start() {} stop() {} onended: (() => void) | null = null; buffer: unknown = null }
class Ctx {
  static made: Ctx[] = [];
  static broken = false;
  currentTime = 0; destination = new Node(); sampleRate = 48000;
  buffers = 0; sources = 0; oscillators = 0;
  constructor() { Ctx.made.push(this); }
  resume = async () => {}; suspend = async () => {};
  createGain() { return new Node(); }
  createDelay() { return new Node(); }
  createOscillator() { this.oscillators++; return new Node(); }
  createBufferSource() { this.sources++; return new Node(); }
  createBuffer(_ch: number, n: number) {
    if (Ctx.broken) throw new Error('no buffers here');
    this.buffers++;
    const d = new Float32Array(n);
    return { getChannelData: () => d, length: n };
  }
}
async function load() {
  vi.resetModules();
  Ctx.made = [];
  vi.stubGlobal('window', { AudioContext: Ctx });
  vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
  return import('./audio');
}

describe('src/core/audio.ts plays the bells from buffers', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); Ctx.broken = false; });

  it('each effect is rendered once - after the first tap, a slice of time each - and every tap plays its buffer', async () => {
    vi.useFakeTimers();
    const a = await load();
    a.unlockAudio();
    const c = Ctx.made[0];
    expect(c.buffers).toBe(0);                      // nothing rendered in the tap itself
    await vi.advanceTimersByTimeAsync(2000);
    expect(c.buffers).toBe(3);
    for (let i = 0; i < 5; i++) { a.sfx('chime'); a.sfx('good'); a.sfx('fanfare'); }
    expect(c.buffers).toBe(3);
    expect(c.sources).toBe(15);
    expect(c.oscillators).toBe(0);
  });

  it('a note is rendered once for its pitch', async () => {
    const a = await load();
    a.unlockAudio();
    const c = Ctx.made[0];
    for (let i = 0; i < 4; i++) { a.note(440); a.note(523.25); }
    expect(c.buffers).toBe(2);
    expect(c.sources).toBe(8);
  });

  it('a device that makes no buffer plays the tones of before, with no error; no sound at all - nothing, with no error', async () => {
    Ctx.broken = true;
    const a = await load();
    a.unlockAudio();
    const c = Ctx.made[0];
    expect(() => { a.sfx('good'); a.note(440); }).not.toThrow();
    expect(c.oscillators).toBeGreaterThan(0);
    vi.unstubAllGlobals();
    vi.resetModules();
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', { hidden: false, addEventListener: () => {} });
    const none = await import('./audio');
    expect(() => { none.unlockAudio(); none.sfx('fanfare'); none.note(440); }).not.toThrow();
  });
});
