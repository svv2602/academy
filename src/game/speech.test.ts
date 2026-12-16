/**
 * The question of a task asked in English (Season 2, part D1): its text in the bubble, its English clips said; it never
 * reaches the cat's voice or the device's synthesizer - it has no clip of its own (the lead's decision 2026-11-27).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const said: string[] = [];
const bubbles: (string | null)[] = [];
/** The text each bubble was given in the place of its line's own (undefined: the line's own text). */
const texts: (string | undefined)[] = [];
const voice = { voice: 1 };
/** Whether a line sounds now, and how often the voice was stopped (the mocked `speaking` and `stopVoice`). */
const sound = { on: false, stops: 0 };
/** The lines handed to the queue of the words of events (src/core/voice.ts `sayLater`), as they came. */
const later: { id: string; life?: number; still?: () => boolean; start: () => void; then?: (said: boolean) => void }[] = [];
vi.mock('../core/audio', () => ({
  say: (key: string) => { said.push(key); return Promise.resolve(); },
  sayLater: (l: (typeof later)[number]) => { later.push(l); },
  speaking: () => sound.on, stopVoice: () => { sound.stops++; sound.on = false; }, willSay: () => true, volume: voice,
}));
vi.mock('../core/voice', () => ({ ownVoice: () => false }));
const english: [string, string][] = [];
vi.mock('../ui/ui', () => ({ bubble: (key: string | null, _hold?: number, _speaker?: string, text?: string) => { bubbles.push(key); texts.push(text); }, bubbleEnglish: (text: string, sub: string) => { english.push([text, sub]); } }));

const { createSpeech, SKIP_CALM_MS } = await import('./speech');
const { setEnVoice } = await import('../s2/types');
const { invited } = await import('./invited');
const { strings } = await import('../s2/strings-tasks');

afterEach(() => { said.length = 0; bubbles.length = 0; texts.length = 0; english.length = 0; later.length = 0; voice.voice = 1; sound.on = false; sound.stops = 0; setEnVoice(null); });

describe('a question on the screen only (ScreenAsk)', () => {
  it('shows its text, says its English clips, and gives the cat\'s voice nothing', async () => {
    const english: (string | readonly string[])[] = [];
    setEnVoice({ say: (id) => { english.push(id); return Promise.resolve(); }, has: () => true });
    const sp = createSpeech();
    await sp.screen({ key: 'q_en_tap', en: ['wb_find', 'wb_w_owl'] });
    expect(bubbles).toEqual(['q_en_tap']);
    expect(english).toEqual([['wb_find', 'wb_w_owl']]);
    expect(said).toEqual([]);
    // a tap on the bubble then says nothing: the question has no voice of the cat to repeat
    sp.repeat();
    expect(said).toEqual([]);
  });

  it('its line is no spoken line: no clip is asked for it, the synthesizer never gets it', () => {
    expect(Object.keys(strings.table.uk)).toContain('q_en_tap');
    expect(Object.keys(strings.spoken)).not.toContain('q_en_tap');
  });
});

// The customer's «Esc + касание» of 2026-12-15: a tap on the bubble or Esc cuts a sounding line short.
describe('skip: cutting a sounding line short', () => {
  it('stops the voice while a line sounds and says so; says nothing when none sounds', () => {
    const sp = createSpeech();
    expect(sp.skip()).toBe(false);
    expect(sound.stops).toBe(0);
    sound.on = true;
    expect(sp.skip()).toBe(true);
    expect(sound.stops).toBe(1);
    expect(sp.skip()).toBe(false);
  });

  it('keeps the bubble to be read, and a second tap of a quick double tap does not say the line again', () => {
    const now = vi.spyOn(performance, 'now');
    now.mockReturnValue(10_000);
    const sp = createSpeech();
    void sp.line('npc_next', 'task', 0, '🦊');
    expect(said).toEqual(['npc_next']);
    sound.on = true;
    now.mockReturnValue(20_000);
    expect(sp.skip()).toBe(true);
    expect(sp.shown?.key).toBe('npc_next');
    now.mockReturnValue(20_000 + SKIP_CALM_MS - 1);
    sp.repeat();
    expect(said).toEqual(['npc_next']);
    now.mockReturnValue(20_000 + SKIP_CALM_MS);
    sp.repeat();
    expect(said).toEqual(['npc_next', 'npc_next']);
    now.mockRestore();
  });
});

describe('a line of Pip (speech.english, Season 2 part G)', () => {
  it('the English and its translation in the bubble, his clip said by the voice of English, nothing to the cat', async () => {
    const heard: (string | readonly string[])[] = [];
    setEnVoice({ say: (id) => { heard.push(id); return Promise.resolve(); }, has: () => true });
    const sp = createSpeech();
    await sp.english('pip_arrive');
    expect(english).toEqual([["Hello! Hello! I'm Pip!", 'Привіт! Привіт! Я Піп!']]);
    expect(heard).toEqual(['pip_arrive']);
    expect(said).toEqual([]);
    sp.repeat();
    expect(said).toEqual([]);
  });

  it('a set of variants: one recorded line of it, its own text in the bubble, never the same twice in a row', async () => {
    const heard: string[] = [];
    setEnVoice({ say: (id) => { heard.push(String(id)); return Promise.resolve(); }, has: () => true });
    const sp = createSpeech();
    for (let i = 0; i < 12; i++) await sp.english('pip_yes');
    expect(heard.every((id) => /^pip_yes_[123]$/.test(id))).toBe(true);
    heard.forEach((id, i) => { if (i) expect(id).not.toBe(heard[i - 1]); });
    const texts: Record<string, string> = { pip_yes_1: 'Yes! Well done!', pip_yes_2: 'Great!', pip_yes_3: "You're so clever!" };
    expect(english.map(([t]) => t)).toEqual(heard.map((id) => texts[id]));
  });
});

// LEARN-33 (the customer's word of 2026-12-01): a question or a hint of the pack of the logic tasks is read off the
// bubble - the voice says one short line of the pack, the bubble shows the text of the task (src/game/context.ts
// `hooksFor` hands the text in).
describe('a line read off the bubble (the text of another line under the voice of this one)', () => {
  it('the voice says the line, the bubble shows the text given; a tap on the bubble says the same line under the same text', () => {
    const sp = createSpeech();
    void sp.line('npc_next', 'task', 0, '🦊', 'Яка картинка має стояти в порожній клітинці?');
    expect(said).toEqual(['npc_next']);
    expect([bubbles, texts]).toEqual([['npc_next'], ['Яка картинка має стояти в порожній клітинці?']]);
    expect(sp.shown).toMatchObject({ key: 'npc_next', text: 'Яка картинка має стояти в порожній клітинці?', speaker: '🦊' });
    sp.repeat();
    expect(said).toEqual(['npc_next', 'npc_next']);
    expect(texts).toEqual(['Яка картинка має стояти в порожній клітинці?', 'Яка картинка має стояти в порожній клітинці?']);
  });

  it('a hint with the voice on: said, its text in the bubble; a hint with no text given shows its own', () => {
    const sp = createSpeech();
    void sp.hintLine('h3_show', 'Подивись, на скільки змінюється число.');
    void sp.hintLine('h3_show');
    expect(said).toEqual(['h3_show', 'h3_show']);
    expect([bubbles, texts]).toEqual([['h3_show', 'h3_show'], ['Подивись, на скільки змінюється число.', undefined]]);
  });

  it('with the voice turned off a hint leaves the bubble to the question, whatever text it has (VOICE-09)', () => {
    voice.voice = 0;
    const sp = createSpeech();
    void sp.hintLine('h3_show', 'Подивись, на скільки змінюється число.');
    expect(said).toEqual(['h3_show']);
    expect(bubbles).toEqual([]);
  });
});

describe('a word of an event (VOICE-17): `later`', () => {
  it('is handed to the queue with its life and its end; nothing is said or shown until the queue starts it', () => {
    const sp = createSpeech(), then = vi.fn();
    sp.later('collect_first', 4000);
    sp.later('forest_maze_glow' as never, 4000, { life: 6, then });
    expect(later.map((l) => [l.id, l.life, l.then])).toEqual([['collect_first', undefined, undefined], ['forest_maze_glow', 6, then]]);
    // a word of a place: its life and its "still about something" go to the queue as given
    const still = () => true;
    sp.later('potion_place', 5000, { life: Infinity, still });
    expect([later[0].still, later[2].life, later[2].still]).toEqual([undefined, Infinity, still]);
    expect([said, bubbles]).toEqual([[], []]);
  });

  it('started by the queue it is the cat\'s hint with its subtitle: the voice and the bubble together', () => {
    const sp = createSpeech();
    sp.later('collect_first', 4000);
    later[0].start();
    expect([said, bubbles]).toEqual([['collect_first'], ['collect_first']]);
    expect(sp.shown).toMatchObject({ key: 'collect_first', pri: 'hint', hold: 4000 });
  });
});

describe('a task given after the resident has invited her (2026-12-16)', () => {
  it('says its general line when nobody has invited her; once the resident has, says none and shows the condition silently', async () => {
    const sp = createSpeech();
    await sp.task('Скільки?', 'task', '🦊', true);
    expect(said).toEqual(['task_go_2']);
    said.length = 0; bubbles.length = 0; texts.length = 0;
    invited.said = true;
    try {
      await sp.task('Скільки?', 'task', '🦊', true);
      expect(said).toEqual([]);
      expect(texts).toEqual(['Скільки?']);           // on the panel too: the bubble shows the condition, not the greeting before it
      await sp.task('Скільки?', 'task', '🦊', false);
      expect(said).toEqual([]);
      expect(texts).toEqual(['Скільки?', 'Скільки?']);
      // the panel rewrites its condition (watch → repeat): the silent bubble follows it
      sp.reword('Повтори!');
      expect(texts.at(-1)).toBe('Повтори!');
      // a tap on that bubble says no line: the condition is read, there is nothing to say again
      sp.repeat();
      expect(said).toEqual([]);
      // a funny word problem: its story stays on the panel, the bubble keeps its «Прочитай задачку…» (read, not said)
      texts.length = 0;
      await sp.task('Довга історія…', 'task', '🦊', true, true);
      expect(said).toEqual([]);
      expect(bubbles.at(-1)).toBe('t_riddle');
      expect(texts).toEqual([undefined]);
    } finally { invited.said = false; }
  });
});
