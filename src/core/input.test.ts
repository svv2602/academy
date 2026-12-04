// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { TAP_MS, initInput, input, joyRingSize } from './input';
import { resetTuning, setTuning, tuning } from './tuning';

// initInput puts its key listeners on the window, so it runs once; every test presses the same canvas.
const canvas = document.createElement('div'), joy = document.createElement('div'), knob = document.createElement('div');
let pointer = 1;

beforeAll(() => {
  (window as unknown as { ontouchstart: null }).ontouchstart = null;   // a touch screen: the left side steers
  canvas.setPointerCapture = () => {};
  document.body.append(canvas, joy, knob);
  initInput(canvas, joy, knob, document.createElement('button'), document.createElement('button'));
});
afterEach(() => { canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: pointer })); resetTuning(); });

/** A finger lands at x inside the joystick zone (the left share `tuning.joyZone` of the window). */
const touch = (x: number) => {
  pointer++;
  canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: pointer, clientX: x, clientY: 300 }));
};

describe('the joystick ring fits the knob travel set in the debug panel', () => {
  it('the default radius keeps the ring of style.css: 132 px, centred', () => {
    expect(tuning.joyRadius).toBe(56);
    expect(joyRingSize(56)).toBe(132);
    touch(innerWidth * tuning.joyZone / 2);
    expect([joy.style.width, joy.style.height]).toEqual(['132px', '132px']);
    expect([joy.style.marginLeft, joy.style.marginTop]).toEqual(['-66px', '-66px']);
  });

  it('a radius of 100 makes the ring 220 px, centred', () => {
    setTuning('joyRadius', 100);
    touch(innerWidth * tuning.joyZone / 2);
    expect([joy.style.width, joy.style.height]).toEqual(['220px', '220px']);
    expect([joy.style.marginLeft, joy.style.marginTop]).toEqual(['-110px', '-110px']);
  });

  it('the size is taken when the touch starts: the next touch after a change fits the new radius', () => {
    setTuning('joyRadius', 100);
    touch(10);
    expect(joy.style.width).toBe('220px');
    canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: pointer }));
    setTuning('joyRadius', 30);
    touch(10);
    expect([joy.style.width, joy.style.marginLeft]).toEqual(['80px', '-40px']);
  });

  it('a touch outside the joystick zone does not show or resize the ring', () => {
    joy.removeAttribute('style'); joy.classList.remove('on');
    setTuning('joyRadius', 100);
    touch(innerWidth - 5);
    expect(joy.classList.contains('on')).toBe(false);
    expect(joy.style.width).toBe('');
  });
});

describe('the joystick ring shows only once the finger steers, not on a tap to walk', () => {
  const x = () => innerWidth * tuning.joyZone / 2;
  const move = (dx: number) => canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId: pointer, clientX: x() + dx, clientY: 300 }));
  const up = () => canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: pointer, clientX: x(), clientY: 300 }));
  afterEach(() => { vi.useRealTimers(); input.tap = null; });

  it('a tap shorter than joyHoldMs without a move: no ring at all, and it is a tap to walk', () => {
    vi.useFakeTimers();
    joy.classList.remove('on');
    touch(x());
    expect(joy.classList.contains('on')).toBe(false);
    vi.advanceTimersByTime(tuning.joyHoldMs - 50);
    expect(joy.classList.contains('on')).toBe(false);
    up();
    vi.advanceTimersByTime(1000);   // a timer left behind would show it now
    expect(joy.classList.contains('on')).toBe(false);
    expect(input.tap).toEqual({ x: x(), y: 300 });
  });

  it('a move past 12 px shows the ring at once, centred where the finger landed', () => {
    vi.useFakeTimers();
    touch(x());
    move(8);
    expect(joy.classList.contains('on')).toBe(false);
    move(20);
    expect(joy.classList.contains('on')).toBe(true);
    expect(joy.style.left).toBe(`${x()}px`);
    up();
    expect(joy.classList.contains('on')).toBe(false);
    expect(input.tap).toBe(null);
  });

  it('a finger held still shows the ring after joyHoldMs (the panel may change it)', () => {
    vi.useFakeTimers();
    setTuning('joyHoldMs', 400);
    touch(x());
    vi.advanceTimersByTime(399);
    expect(joy.classList.contains('on')).toBe(false);
    vi.advanceTimersByTime(1);
    expect(joy.classList.contains('on')).toBe(true);
    up();
    expect(joy.classList.contains('on')).toBe(false);
  });
});

describe('a short press is a tap by the times of its events, not by when their handlers run', () => {
  /** A pointer event that came at `at` ms (its timeStamp), whenever its handler runs. */
  const at = (type: string, id: number, x: number, ms: number) => {
    const e = new PointerEvent(type, { pointerId: id, clientX: x, clientY: 300 });
    Object.defineProperty(e, 'timeStamp', { value: ms });
    canvas.dispatchEvent(e);
  };
  afterEach(() => { input.tap = null; vi.restoreAllMocks(); });

  it.each([['the joystick side', () => innerWidth * tuning.joyZone / 2], ['the side that looks around', () => innerWidth * 0.8]])(
    'on %s: down at 0 and up at 80 ms is a tap even if the handler of the up runs 600 ms later (a long frame between)', (_, x) => {
      pointer++;
      const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
      at('pointerdown', pointer, x(), 0);
      now.mockReturnValue(1600);                          // the clock when the up's handler runs: a frame of 600 ms between
      at('pointerup', pointer, x(), 80);
      expect(input.tap).toEqual({ x: x(), y: 300 });
    });

  it.each([['the joystick side', () => innerWidth * tuning.joyZone / 2], ['the side that looks around', () => innerWidth * 0.8]])(
    'on %s: a press held from 0 to TAP_MS is no tap, however quick the handlers', (_, x) => {
      pointer++;
      at('pointerdown', pointer, x(), 0);
      at('pointerup', pointer, x(), TAP_MS);
      expect(input.tap).toBeNull();
    });
});

describe('the click of a tap on the world (PLAY-50: the drawing opened by a tap was closed by its own click)', () => {
  const base = { trusted: true, detail: 1, pressedOnCanvas: true, onCanvas: false, sinceUp: 120 };
  it('a real click of a press on the world, landing on what the tap opened a moment ago, is stray: stopped', async () => {
    const { strayClick } = await import('./input');
    expect(strayClick(base)).toBe(true);
  });
  it('never a click pressed on the thing itself, on the world, of the keyboard or of a script, nor one long after', async () => {
    const { strayClick, STRAY_CLICK_MS } = await import('./input');
    expect(strayClick({ ...base, pressedOnCanvas: false })).toBe(false);
    expect(strayClick({ ...base, onCanvas: true })).toBe(false);
    expect(strayClick({ ...base, detail: 0 })).toBe(false);
    expect(strayClick({ ...base, trusted: false })).toBe(false);
    expect(strayClick({ ...base, sinceUp: STRAY_CLICK_MS })).toBe(false);
  });
  it('is put on the whole document before anything else hears a click (the capture phase), for every view the world opens', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const src = readFileSync(join(__dirname, 'input.ts'), 'utf8');
    expect(src).toMatch(/document\.addEventListener\('pointerdown', [^\n]*, true\)/);
    expect(src).toMatch(/document\.addEventListener\('click', \(e\) => \{[\s\S]*?strayClick\([\s\S]*?stopImmediatePropagation\(\)[\s\S]*?\}, true\)/);
  });
  it('a finger that pressed the world, steered and lifted over a button: no button hears that click, as never before; a tap begun on the button is heard', async () => {
    const { strayClick } = await import('./input');
    // a drag is no tap on a touch screen (no click at all); a mouse held on the canvas has it captured, its click goes to
    // the canvas or to the common ancestor of the press and the lift - never to a button, before the guard or after it
    expect(strayClick({ ...base, onCanvas: true })).toBe(false);
    // the common ancestor is no button: stopped, and nothing of the game listens there
    expect(strayClick({ ...base, onCanvas: false })).toBe(true);
    // a real tap of a button: its own press on it, right after a tap on the world
    expect(strayClick({ ...base, pressedOnCanvas: false, sinceUp: 50 })).toBe(false);
    const b = document.createElement('button'), on = vi.fn();
    b.addEventListener('click', on);
    document.body.append(b);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: ++pointer, clientX: 600, clientY: 300, bubbles: true }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: pointer, clientX: 600, clientY: 300, bubbles: true }));
    b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: ++pointer, bubbles: true }));
    b.click();
    expect(on).toHaveBeenCalledTimes(1);
    b.remove();
  });
  it('lets a script\'s click through to a view (the walkthrough presses buttons so)', () => {
    const b = document.createElement('button'), on = vi.fn();
    b.addEventListener('click', on);
    document.body.append(b);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: ++pointer, clientX: 600, clientY: 300 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { pointerId: pointer, clientX: 600, clientY: 300 }));
    b.click();
    expect(on).toHaveBeenCalledTimes(1);
    b.remove();
  });
});
