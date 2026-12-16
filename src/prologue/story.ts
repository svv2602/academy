import type { StoryDef } from '../game/story';

/**
 * The prologue «Ліра» (the customer's word of 2026-12-12): ten frames of the way from home into the Fairy Kingdom, in the
 * scene player of the worlds (WORLD-13, src/game/story.ts). Its pictures are the pack's own files (worlds-data/prologue/story/prologue/,
 * in the build story/prologue/), its lines the pack's (./strings-prologue.ts). Two frames side by side never move the
 * same way; the scene ends pulling out. Where she and the cat stand low in the frame, the subtitle goes to the top.
 * Accepted by the customer on 2026-12-12 («1-ок», «пролог ок»; CREDITS.md).
 */
const S = 4.5;   // seconds of a pass at least; a longer line makes it longer: its length at the voice's speed + a second (src/game/story.ts passSeconds). 2026-12-16: was 7, a short line (prologue_7, _9) left the picture standing silent
const F = 'story/prologue/prologue_';
/** The storyteller (src/worlds/fairy/voices.ts): the speaker of a line the cat does not say. */
export const TELLER = '📜';

export const PROLOGUE: StoryDef = {
  id: 'story_prologue', icon: '🏡', title: 'prologue_title' as StoryDef['title'],
  shots: [
    // the family at the porch of their house by the wood: in towards them
    { image: `${F}1`, line: 'prologue_1' as never, speaker: TELLER, aim: [0.5, 0.42], zoom: 'in', pan: [0, -0.015], depth: 0.06, seconds: S },
    // the parents go off to work, she waves: sideways along the path
    { image: `${F}2`, line: 'prologue_2' as never, speaker: TELLER, aim: [0.45, 0.45], zoom: 'in', pan: [0.025, 0], depth: 0.05, seconds: S },
    // the cat after the glowing butterfly: pulling out with them
    { image: `${F}3`, line: 'prologue_3' as never, speaker: TELLER, aim: [0.4, 0.55], zoom: 'out', pan: [-0.02, 0], depth: 0.06, seconds: S },
    // the huge old tree, the butterfly on its bark: in and up towards it
    { image: `${F}4`, line: 'prologue_4' as never, speaker: TELLER, aim: [0.75, 0.42], zoom: 'in', pan: [0, 0.02], depth: 0.08, seconds: S },
    // her palm on the bark, the patterns light: sideways towards the light
    { image: `${F}5`, line: 'prologue_5' as never, speaker: TELLER, aim: [0.45, 0.5], zoom: 'in', pan: [-0.025, 0], depth: 0.05, seconds: S },
    // the arches round the tree: pulling out (she stands low)
    { image: `${F}6`, line: 'prologue_6' as never, speaker: TELLER, aim: [0.5, 0.5], zoom: 'out', pan: [0, 0.015], depth: 0.06, seconds: S, subtitleTop: true },
    // the cat talks: in towards the two of them (they sit low)
    { image: `${F}7`, line: 'prologue_7' as never, aim: [0.4, 0.6], zoom: 'in', pan: [0.02, 0], depth: 0.07, seconds: S, subtitleTop: true },
    // carried by the warm wind towards the pink arch: sideways with them
    { image: `${F}8`, line: 'prologue_8' as never, speaker: TELLER, aim: [0.6, 0.5], zoom: 'in', pan: [-0.03, 0], depth: 0.05, seconds: S },
    // the meadow of the Fairy Kingdom, she by the arch low left: pulling out over the kingdom
    { image: `${F}9`, line: 'prologue_9' as never, aim: [0.45, 0.5], zoom: 'out', pan: [0.02, 0], depth: 0.05, seconds: S, subtitleTop: true },
    // she and the cat in the flowers, the cat's comfort: pulling out and down, the end of the scene
    { image: `${F}10`, line: 'prologue_10' as never, aim: [0.45, 0.6], zoom: 'out', pan: [0, -0.015], depth: 0.04, seconds: S, subtitleTop: true },
  ],
};
