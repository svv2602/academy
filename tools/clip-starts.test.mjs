/** The count of the lines said (./clip-starts.mjs): a clip the game asks for again is the same line, a line said again is one more. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { countStarts } from './clip-starts.mjs';

const before = { window: globalThis.window, HTMLMediaElement: globalThis.HTMLMediaElement };
let trouble;
beforeEach(() => {
  trouble = [];
  globalThis.HTMLMediaElement = class { constructor(src) { this.src = src; this.volume = 1; this.muted = false; } play() { return 'played'; } };
  globalThis.window = { __game: { voice: { trouble } } };
  countStarts();
});
afterEach(() => { Object.assign(globalThis, before); });
const say = (clip) => new globalThis.HTMLMediaElement(`https://game/voice/${encodeURIComponent(clip)}.mp3?v=1`).play();
const starts = () => globalThis.window.__starts;

describe('the count of the lines said', () => {
  it('a clip that did not begin and is asked for again is one start; every start has its number', () => {
    expect(say('flight_party@Zephyr')).toBe('played');
    trouble.push({ clip: 'flight_party@Zephyr', why: 'silent', then: 'retry' });
    say('flight_party@Zephyr');
    expect(starts()).toEqual({ flight_party: 1 });
    expect(globalThis.window.__plays).toBe(2);
    say('flight_party@Zephyr');                      // said anew: the trouble before it is spent
    expect(starts()).toEqual({ flight_party: 2 });
  });
  it('the trouble of another clip, or one the synthesizer took, hides no start', () => {
    say('forest/owl_ask'); trouble.push({ clip: 'forest/owl_ask', why: 'silent', then: 'retry' });
    say('hello_1');
    trouble.push({ clip: 'hello_1', why: 'error 4', then: 'synth' }); say('hello_1');
    expect(starts()).toEqual({ 'forest/owl_ask': 1, hello_1: 2 });
  });
  it('before the game is there: counted as ever', () => {
    delete globalThis.window.__game;
    say('hello_1'); say('hello_1');
    expect(starts()).toEqual({ hello_1: 2 });
  });
});
