import type { StoryDef } from '../../game/story';

/**
 * The cut-scenes of «Заповідник» (WORLD-13, docs/worlds/world-6.md «Раскадровка заставок»): the way in (three frames, at
 * the first entry, before its tour) and the Feather of the stork back (three frames, after the finale). Each frame: its
 * picture (the world's own files, worlds-data/reserve/story/reserve/ - in the build story/reserve/), the cat's line
 * (./strings.ts) and its move of the camera. Two frames side by side never move the same way; each scene ends pulling out.
 * She and the cat stand at the bottom of the third frame of each scene, the young animals at the bottom of the second of
 * the return: their subtitle goes to the top. The third frame of the way in and that one are moved up in their files, so
 * that a phone held sideways does not cut them.
 * The five feathers are the player's golden lights (Shot.glows), never painted. The customer's word of 2026-12-14:
 * «Делать заставки», the storyboard and the six lines «Годится».
 */
const S = 7;   // seconds of a pass at least; a longer line makes it longer (src/game/story.ts passSeconds)
const F = 'story/reserve/';

export const RESERVE_STORIES: readonly StoryDef[] = [
  {
    id: 'story_intro', icon: '📜', title: 'reserve_story_title_intro',
    shots: [
      // the keeper's house from high above, the five lands round it like petals: in, up
      { image: `${F}w6_intro_1`, line: 'reserve_story_intro_1', aim: [0.5, 0.5], zoom: 'in', pan: [0, 0.02], depth: 0.08, seconds: S },
      // the gust over the roof, leaves, sand and snow flying: in, sideways; the feathers fly off as lights
      {
        image: `${F}w6_intro_2`, line: 'reserve_story_intro_2', aim: [0.5, 0.4], zoom: 'in', pan: [-0.03, 0], depth: 0.05, seconds: S,
        glows: [[0.3, 0.27], [0.42, 0.19], [0.55, 0.23], [0.67, 0.17], [0.78, 0.29]], glowTint: 'gold',
      },
      // she and the cat from behind at the open gate, the path to the house: pulling out, sideways
      { image: `${F}w6_intro_3`, line: 'reserve_story_intro_3', aim: [0.5, 0.45], zoom: 'out', pan: [0.015, 0], depth: 0.04, seconds: S, subtitleTop: true },
    ],
  },
  {
    id: 'story_feather', icon: '🪶', title: 'reserve_story_title_feather',
    shots: [
      // the roof in the evening light, the feathers come down onto its pole and open into a fan: in, sideways
      {
        image: `${F}w6_back_1`, line: 'reserve_story_back_1', aim: [0.5, 0.4], zoom: 'in', pan: [0.025, 0], depth: 0.06, seconds: S,
        glows: [[0.4, 0.36], [0.444, 0.287], [0.5, 0.26], [0.556, 0.287], [0.6, 0.36]], glowTint: 'gold',
      },
      // the young of the five lands come to the lit house under the northern lights: in, up
      { image: `${F}w6_back_2`, line: 'reserve_story_back_2', aim: [0.5, 0.45], zoom: 'in', pan: [0, 0.02], depth: 0.08, seconds: S, subtitleTop: true },
      // the pen on her glade with the five young, she and the cat by the fence: pulling out
      { image: `${F}w6_back_3`, line: 'reserve_story_back_3', aim: [0.55, 0.45], zoom: 'out', pan: [0, -0.01], depth: 0.05, seconds: S, subtitleTop: true },
    ],
  },
];
