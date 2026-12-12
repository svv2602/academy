// The voice of a pack brought apart from the installation (LEARN-33): its clips lie in `voice/<id>/` and come with the
// pack, the list of them is the pack's own (src/logic/clips.json) and is handed to src/core/voice.ts once its code is
// here (`packClips`). Here: where a pack's clip stands in the order a clip is looked for, whose voice says it, the
// address it is asked by, and a line of the pack with no clip. The stand-ins are the ones of ./voice-world.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CLIPS from './clips.json';
import type { SpokenKey } from '../ui/strings';

const [CORE_A] = CLIPS as SpokenKey[];
const ASKED = 'lq_made_up' as SpokenKey, HINTED = 'lh1_made_up' as SpokenKey, NOWHERE = 'lq_none' as SpokenKey;
const PACK = 'logic', WORLD = 'meadow';
const FOX = '🦊', VOICE = 'Leda';   // the fox of the first world's table speaks with Leda

class FakeAudio {
  static made: FakeAudio[] = [];
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  volume = 1;
  error: { code: number } | null = null;
  constructor(public src: string) { FakeAudio.made.push(this); }
  play(): Promise<void> { return Promise.resolve(); }
  pause() {}
  addEventListener() {}
}
class FakeUtterance {
  voice: unknown = null; lang = ''; rate = 1; pitch = 1; volume = 1;
  onend: (() => void) | null = null; onerror: (() => void) | null = null;
  constructor(public text: string) {}
}
function fakeSynth() {
  const synth = {
    spoken: [] as FakeUtterance[],
    getVoices: () => [{ name: 'Ukrainian', lang: 'uk-UA' }],
    speak: (u: FakeUtterance) => { synth.spoken.push(u); },
    pause: () => {}, resume: () => {}, cancel: () => {},
    addEventListener: () => {}, removeEventListener: () => {},
  };
  return synth;
}
/** A fresh module (the lists live in module state) with the first world's voices on. */
async function load() {
  const synth = fakeSynth();
  vi.stubGlobal('window', { speechSynthesis: synth });
  vi.stubGlobal('speechSynthesis', synth);
  const voice = await import('./voice');
  voice.setCast((await import('../worlds/fairy/voices')).voices);
  return { ...voice, synth };
}
const file = (a: FakeAudio) => a.src.slice(a.src.indexOf('voice/'));

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  FakeAudio.made = [];
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the clip of a line of a pack (LEARN-33)', () => {
  it('the made-up lines are no clips of the core', () => {
    for (const k of [ASKED, HINTED, NOWHERE]) expect(CLIPS.filter((c) => c === k || c.startsWith(`${k}@`))).toEqual([]);
  });

  it('before the pack hands its list in there is no clip; after - its clip, named with its folder', async () => {
    const { clipFor, packClips } = await load();
    expect(clipFor(ASKED)).toBeNull();
    packClips(PACK, [ASKED, HINTED]);
    expect(clipFor(ASKED)).toBe(`${PACK}/${ASKED}`);
    expect(clipFor(HINTED)).toBe(`${PACK}/${HINTED}`);
    expect(clipFor(NOWHERE)).toBeNull();
  });

  it('a character who gives the task says the pack\'s line with the narrator\'s clip, and nothing is noted as borrowed', async () => {
    const { clipFor, packClips, borrowed } = await load();
    packClips(PACK, [ASKED]);
    expect(clipFor(ASKED, FOX)).toBe(`${PACK}/${ASKED}`);
    expect(clipFor(ASKED, '🐱')).toBe(`${PACK}/${ASKED}`);
    expect(borrowed).toEqual([]);
  });

  it('a resident\'s line of a pack (the seasons\' `cast`, WORLD-31) is said with its clip in the resident\'s voice', async () => {
    const { clipFor, packClips, borrowed } = await load();
    // the list of a pack has a name with a voice only for a line of its `cast` (src/ui/strings.ts recordingList)
    packClips('seasons', [`${ASKED}@${VOICE}`]);
    expect(clipFor(ASKED, FOX)).toBe(`seasons/${ASKED}@${VOICE}`);
    expect(clipFor(ASKED, '🐱')).toBe(null);      // the narrator's clip of it is not recorded
    expect(borrowed).toEqual([]);
  });

  it('a pack\'s line of a speaker the world that plays does not know (the prologue\'s storyteller) takes the clip in its one voice', async () => {
    const { clipFor, packClips } = await load();
    packClips('prologue', [`${ASKED}@Gacrux`]);
    expect(clipFor(ASKED, '📜')).toBe(`prologue/${ASKED}@Gacrux`);   // the first world's table knows its storyteller
    expect(clipFor(ASKED, '🎭')).toBe(`prologue/${ASKED}@Gacrux`);   // a speaker no table of the world that plays knows
    expect(clipFor(ASKED)).toBe(null);            // no speaker: the narrator's, not recorded
  });

  it('the world that plays and the core are asked first; the pack\'s list stays when a world is left', async () => {
    const { clipFor, packClips, worldClips } = await load();
    packClips(PACK, [ASKED, CORE_A]);
    expect(clipFor(CORE_A)).toBe(CORE_A);                      // the core's clip of the same name
    const leave = worldClips(WORLD, [ASKED]);
    expect(clipFor(ASKED)).toBe(`${WORLD}/${ASKED}`);          // the world's
    leave();
    expect(clipFor(ASKED)).toBe(`${PACK}/${ASKED}`);
  });

  it('the clip is asked from voice/<pack>/; a line of the pack with no clip goes to the device\'s voice and is noted', async () => {
    const { say, stopVoice, packClips, voiceLog, synth } = await load();
    packClips(PACK, [ASKED]);
    void say(ASKED, 'Що далі?', 'story', FOX);
    stopVoice();
    expect(FakeAudio.made.map(file)).toEqual([`voice/${PACK}/${ASKED}.mp3`]);
    expect(voiceLog.synth).toEqual([]);
    void say(NOWHERE, 'Що далі?', 'story');
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeAudio.made).toHaveLength(1);
    expect(synth.spoken.map((u) => u.text)).toEqual(['Що далі?']);
    expect(voiceLog.synth).toEqual([NOWHERE]);
  });
});
