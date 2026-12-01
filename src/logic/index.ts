/**
 * The pack of the logic tasks (LEARN-33): everything of its kinds in one piece of code that is no part of the
 * installation - the generators, the shows, the styles as text, the texts. The game brings it apart and hands it to
 * `joinPack` (src/game/pack.ts); nothing of the installation imports this module but by `import()`.
 */
import type { Pack } from '../game/pack';
import { seq } from './seq';
import { seqShow } from './seq.show';
import { rowfix } from './rowfix';
import { rowfixShow } from './rowfix.show';
import { figcount } from './figcount';
import { figcountShow } from './figcount.show';
import { matrix } from './matrix';
import { matrixShow } from './matrix.show';
import { latin } from './latin';
import { latinShow } from './latin.show';
import { sticks } from './sticks';
import { sticksShow } from './sticks.show';
import { READ, strings } from './strings-logic';
import css from './logic.css?inline';
import CLIPS from './clips.json';

export const pack: Pack = {
  kinds: {
    seq: { stages: seq.stages, generate: seq.generate, show: seqShow },
    rowfix: { stages: rowfix.stages, generate: rowfix.generate, show: rowfixShow },
    figcount: { stages: figcount.stages, generate: figcount.generate, show: figcountShow },
    matrix: { stages: matrix.stages, generate: matrix.generate, show: matrixShow },
    latin: { stages: latin.stages, generate: latin.generate, show: latinShow },
    sticks: { stages: sticks.stages, generate: sticks.generate, show: sticksShow },
  },
  css,
  strings,
  clips: CLIPS,
  read: READ,
};
