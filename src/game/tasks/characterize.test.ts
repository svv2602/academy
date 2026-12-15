// @vitest-environment happy-dom
/**
 * Characterisation of the panel tasks (ARCH-09, R20): while the generators move out of `tasks.ts`, one seed must keep
 * building the very same task. Each task is reduced to a hash of what the child is asked and of the whole stage and
 * options as built (`prompt + stage.outerHTML + opts.innerHTML`), for every type, level and ten seeds.
 * The hashes were taken from `runTask` before the split (commit c3808cf). A changed hash is a changed task:
 * fix the code, do not rewrite the table.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import { SKILL, runTask } from '../taskviews/panel';
import type { TaskHooks } from '../taskviews/panel';
import type { TaskType } from './types';
import type { Spoken } from '../../core/audio';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
const SEEDS = Array.from({ length: 10 }, (_, i) => `char-${i + 1}`);
/**
 * The funny word problems (LEARN-41) are left out: their prints follow the list of stories (src/s3/riddle-tales.ts), and
 * the customer strikes a story out by deleting its entry - nothing else to write down again. Their own tests hold every
 * story and that a seed gives the same task again (./riddle.test.ts).
 */
const UNPRINTED = ['riddle'] as const;
type Printed = Exclude<TaskType, typeof UNPRINTED[number]>;
const TYPES = (Object.keys(SKILL) as TaskType[]).filter((t): t is Printed => !(UNPRINTED as readonly string[]).includes(t));

/** FNV-1a over the UTF-16 code units, as 8 hex digits (no node:crypto in the browser-typed sources). */
function fnv(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

const realTimeout = setTimeout;   // taken before the fake clock is installed, which would never fire it
const breathe = () => new Promise<void>((resolve) => { realTimeout(resolve, 0); });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; });

function shot(type: TaskType, level: number, seed: string) {
  document.body.innerHTML = MARKUP;
  const prompts: string[] = [];
  const spoken = () => Promise.resolve() as Spoken;
  const hooks: TaskHooks = { prompt: (k) => { prompts.push(k); }, number: () => {}, good: () => {}, wrong: spoken, hint: spoken };
  void runTask(type, level, hooks, createRng(seed));
  const text = `${prompts.join(' ')}\n${document.getElementById('taskStage')!.outerHTML}\n${document.getElementById('taskOpts')!.innerHTML}`;
  vi.clearAllTimers();
  return fnv(text);
}

/** type → level 1..3 → the hashes of SEEDS in order. */
const EXPECTED: Record<Printed, [string, string, string]> = {
  count: [
    'c3bc149d c16838fd 1d55013f f713fe56 9d2025a9 e3abd662 d692a3fe f940c952 9a8be378 a1e8ac68',
    '0272d039 8c853922 dcbef96a 7164709b 9957898e 348ab945 dc2f74cc d53caa75 329608a0 c2116f7d',
    '5af90663 59812676 662c426c cb586b7b 7d94d8a6 0481168c fa951b19 ae9ae30f 0ac9709a 76536512',
  ],
  add: [
    'aa276da0 8742553b b463751c e223c74b d987029d 21e41547 9905ea2e 58e234a5 76bf3ff1 d6639939',
    'bfa11f9b 9e879e23 99c688dd 2735a601 0b0909d3 fd213f2c dbc48d24 03c58274 73b80c28 e1076d85',
    '67bbfe6e 511cd502 4a8a12a3 011af1ea a6a9eccf 5b3b1938 7810ff79 7e6833ae f8cf561f 780ae64e',
  ],
  // sub: re-recorded 2026-12-15 on purpose - the generator is the same, the picture is not: no greyed things before the answer,
  // "− k" by a basket at every step (the customer's word, see src/game/taskviews/sub.ts)
  sub: [
    'f4d024a0 669b6956 910f3235 9dab8207 1a9b18c3 8b66d535 8a50a543 c0785329 523e9d14 b2b542ea',
    'f4d024a0 41f7ac95 d146919a 9dab8207 79c333c1 e1794f89 fcb621da a3311bfc 902d7075 b2b542ea',
    'f4d024a0 c21632f7 591be896 1cec6feb 11296ed5 697fcae8 fcb621da c00ee521 b77177b1 9d08d1f5',
  ],
  compare: [
    'abfd7e7d cb9f3857 ca509479 b8037c30 3002df10 31db5737 b2f66ec8 d9c8033e cde3231e fc302266',
    'e387514a 217bc720 f53c8c73 a30e866e b3dc9ee4 7a24c5e8 5c528cb9 e4730176 9ad5276e c21c1d5b',
    '6dfdc776 4e6d6c79 87bd6e2f 3dc37713 3c227764 ce25ec41 b272751c b0168fc8 a0628abb a62be3cb',
  ],
  pattern: [
    '1fb919c1 2d41d27b ff0574a6 beeda8ef 82867a67 7b142375 b9af15e0 303aab35 cb02f070 8fabface',
    'bb43f84d c968bca3 b07f06fc f7e4dee7 b825a97f 0718d203 ff81ea78 1025c48f 8369b6b4 d4677d0e',
    'c964bff9 9ec22047 941cba8d bedbe523 d2e3e1d4 fe81e59e 37f3d8dc d9f04041 7476ce5c 227f736a',
  ],
  odd: [
    '65c5b153 934804b0 179a406f 0a596451 366362c2 33637b12 86f52d46 387a1587 bf792cb7 c8b73e04',
    'af542e96 1aa5da5a 6f33b08e 42b55d69 413e7f59 8b5c23d5 e48d12bb ae604392 26f21af7 74c1b2f0',
    '2e80011a ad6e0617 2b46515a 45d7da05 69dd504d 1be07d4a b8bfbe51 439689f3 4e491aaf 4a0cc9c5',
  ],
  pairs: [
    'dfca967a 44b70386 20e2fabe 483bbb16 fe218926 47518a36 2270e06e d821c4a6 79cee9ee 26453f26',
    '12cbf5db eb980273 78080f5b 6e4c2093 174d1cbb 8d348e6b 8b897dd3 4f2bbbe3 eff6bd43 7cf409cb',
    'b9077fcf 2fa00acb ff205b93 bd1cd893 56c943cf 1608e66b ac1b675f 5abe126b 7faa7e83 8a862bef',
  ],
  order: [
    '3e96fffd 778dc691 869c6d39 3877c709 43abf645 70284dd9 70284dd9 43abf645 ea0d82c5 be750171',
    '327f3c81 c53bc242 3bbbf4b4 7ef860c1 e6d2d822 8e94a0e0 cc111928 bea1e0d3 06f8bf85 cde7681d',
    '617798e5 0f52d0be 014b9b43 7abcfb73 aee84191 b692abbb 5a9a3c54 36e20ec1 614bf0a9 31ea7601',
  ],
  sort: [
    'c26bd3a1 48cbcc5b 88d45334 5be2e39a 558409b2 facc131d de738d0b 959f1874 6f71555f c26bd3a1',
    '092a8530 da547918 5ad97a04 565c6a39 80207385 f08f751a 565c6a39 ea35f784 97dd3583 092a8530',
    '2ea2941b de1536d8 82f327c4 2c9c89f6 de1536d8 a0a8cb67 df40eef6 133c77c4 97dd3583 092a8530',
  ],
  simon: [
    '7a976a54 96e8d247 d13e1552 872856e5 43a918c9 88bb941a 281669b9 d0c47740 347f7986 fc101a62',
    '70233ce5 3ec8d238 faf6dd0b 3094877f e1e57026 fcc7d7cb d9d8fc13 f30c275a 57f9120c a33cc5db',
    '0673ce2b ba1ac4ed 5a5250a1 756bc84d aaab1b3f 1d9cfde1 8b836369 a916ea8b cc482f73 b4573141',
  ],
  // The composition of a number came after the split (LEARN-06, LEARN-07): recorded when it was made. It has no levels
  // 1-2 of its own and plays levels 1-3 alike (the missing addend up to 10; the house is the same on every level).
  missing: ['c2f2488c a2dd18e2 44052225 a60f6c9a 60dee478 84c7dcbd 922919d1 0df8fcff 12d8c1d1 88d9b4bf', 'c2f2488c a2dd18e2 44052225 a60f6c9a 60dee478 84c7dcbd 922919d1 0df8fcff 12d8c1d1 88d9b4bf', 'c2f2488c a2dd18e2 44052225 a60f6c9a 60dee478 84c7dcbd 922919d1 0df8fcff 12d8c1d1 88d9b4bf'],
  house: ['20334d86 5fdc32ce 8a854d79 90fbb39c c230d66e 3b82f54d cac385fb f0af8ec2 196f804e f1ed93a3', '20334d86 5fdc32ce 8a854d79 90fbb39c c230d66e 3b82f54d cac385fb f0af8ec2 196f804e f1ed93a3', '20334d86 5fdc32ce 8a854d79 90fbb39c c230d66e 3b82f54d cac385fb f0af8ec2 196f804e f1ed93a3'],
  // The neighbours of a number and the signs came after the split (LEARN-08, LEARN-09): recorded when they were made.
  // Each is one kind on every level (the skill plays them on its 4 and 5, tasks/index.ts BY_LEVEL).
  neighbors: ['30369aec 727b44ca f3920ca3 0ef45512 2c5c994b 3c92a61b ae338323 d9f17adf 2acb9980 fc0b66f6', '30369aec 727b44ca f3920ca3 0ef45512 2c5c994b 3c92a61b ae338323 d9f17adf 2acb9980 fc0b66f6', '30369aec 727b44ca f3920ca3 0ef45512 2c5c994b 3c92a61b ae338323 d9f17adf 2acb9980 fc0b66f6'],
  signs: ['48bfa99e 9a3217c8 e28f4344 e29e7b44 8f952c4d 3ded5b3d 40fc8468 d91ec698 68fa82d7 6966ac39', '48bfa99e 9a3217c8 e28f4344 e29e7b44 8f952c4d 3ded5b3d 40fc8468 d91ec698 68fa82d7 6966ac39', '48bfa99e 9a3217c8 e28f4344 e29e7b44 8f952c4d 3ded5b3d 40fc8468 d91ec698 68fa82d7 6966ac39'],
  // Find the differences (LEARN-18) came after the split: recorded when it was made.
  diff: ['c085b1d1 171cedef 5216e01d 90091ab0 4a94762a 0efba182 05d5e445 936d9513 1defa07e afa01384', '8cef02ef 8be74a98 8cfde50b 0439dfbc 492b0c25 abedf56b 4587394c 6319e8ec a1eaf0fb 40b4b825', '695e7300 f4959c00 d83c1146 5db1dc04 2382482c 5b80873c 1e17f0e0 ef07394e e26d6520 26438270'],
  // The puzzle (LEARN-19) came after the split: recorded when it was made.
  // The tasks in breadth (LEARN-27) came after the split: recorded when they were made. Their numbers do not follow
  // the level (src/game/tasks/sum3.ts, gap.ts), so the three levels are one row.
  sum3: ['efa5ef47 22ea383a d36eabaf 2cea7295 1bb3adb8 78b7b4ed 954f0325 98cbe9cf f083e52d 8d597dc2', 'efa5ef47 22ea383a d36eabaf 2cea7295 1bb3adb8 78b7b4ed 954f0325 98cbe9cf f083e52d 8d597dc2', 'efa5ef47 22ea383a d36eabaf 2cea7295 1bb3adb8 78b7b4ed 954f0325 98cbe9cf f083e52d 8d597dc2'],
  // gap: re-recorded 2026-12-15 on purpose, as sub above: no grey things before the answer
  gap: ['bc81cac5 b0045552 b60904b4 930d713b 59197661 ea7491b2 f76600f2 212f3db9 a44de3ee b1b121d4', 'bc81cac5 b0045552 b60904b4 930d713b 59197661 ea7491b2 f76600f2 212f3db9 a44de3ee b1b121d4', 'bc81cac5 b0045552 b60904b4 930d713b 59197661 ea7491b2 f76600f2 212f3db9 a44de3ee b1b121d4'],
  chain: ['3d40c30c cfd3c034 a6dcb15e 5021584a ae16d684 3a93675a 2c073b40 da760a33 724944ff 84ea57e9', '3d40c30c cfd3c034 a6dcb15e 5021584a ae16d684 3a93675a 2c073b40 da760a33 724944ff 84ea57e9', '3d40c30c cfd3c034 a6dcb15e 5021584a ae16d684 3a93675a 2c073b40 da760a33 724944ff 84ea57e9'],
  exprs: ['ad897a67 31fcabd9 daa3f8c0 7bc599ff b3da4a83 e998af7d 919fd7db fd329db5 94374910 22296b5c', 'ad897a67 31fcabd9 daa3f8c0 7bc599ff b3da4a83 e998af7d 919fd7db fd329db5 94374910 22296b5c', 'ad897a67 31fcabd9 daa3f8c0 7bc599ff b3da4a83 e998af7d 919fd7db fd329db5 94374910 22296b5c'],
  story: ['36c598a7 5960fb63 233f6921 a725e68e 5ee49bf0 0fb148a7 ef5c07bd 3a5dc487 29240b3c cae2cc29', '36c598a7 5960fb63 233f6921 a725e68e 5ee49bf0 0fb148a7 ef5c07bd 3a5dc487 29240b3c cae2cc29', '36c598a7 5960fb63 233f6921 a725e68e 5ee49bf0 0fb148a7 ef5c07bd 3a5dc487 29240b3c cae2cc29'],
  puzzle: ['9cf7312d 829f6a59 f9b1a967 7bfd990d 27b869fd 44db2f59 383850c9 d9ad0361 e1efe62f bfc920b9', '59cb0c6c a3f41d19 362ffb79 663deea6 33ce96e1 ce9dd92f 0b6e6a3b ce530c44 4b5b20a0 cc2259f0', 'd0697bf6 519e030b e3c0ef1d 92b9bf30 901c3dc9 743cec5b 39a05fd1 5b975010 517ebf86 532739b4'],
  // "listen and touch" and "how many" in English (Season 2, part D1) came after the split: recorded when they were made;
  // "listen and touch" again with the five special finds among its things (PLAY-41).
  en_tap: [
    'ddb9118a eff8e61f d58a09f8 3ed2a19e f083f20d 8180d222 0e241b02 d799e631 7981a4f4 03de3b20',
    '9cbab620 7e62a711 e036230c 335445d8 211226b2 952ff68f 80f7af8c 85e045d7 13072e2e 5b624532',
    '63de9089 92a85c37 2a0b954b 7159436f e08a5441 2a2a3eaf be313d44 6f65ec8b c46f8aa1 617d76c6',
  ],
  en_count: [
    'e531e8e5 528d9806 f8037091 0d1da2d5 c3612ce0 8ff5245a fa3dec61 e68217cd 2a47940d 833fbf5d',
    'f46a37c1 6a921f91 3375d4f3 2711eda4 703745ef d1b94a5d 59cde7d5 37544058 0b0353c1 4795a402',
    '3d7aeb99 ce702c69 e38d3fa8 24553c80 0d0d18f0 d3ea9f6a 2c239d38 f430580f 1b362124 8e468602',
  ],
  en_give: [
    'ef22985e 4ddb7c7e 76ba0db2 37dd3c56 4f057646 3505475e 5d7d26ae ff7e9d94 f98f1f7e 227007da',
    'ef22985e 4ddb7c7e 76ba0db2 37dd3c56 4f057646 3505475e 5d7d26ae ff7e9d94 f98f1f7e 227007da',
    '9e4eca7b 1cc7d2c6 d0f68991 1bf6a78e 088d8162 d4cfcbdb 47c577a8 2c6935bd d8899428 7d80613e',
  ],
  tell: [
    '8c1168b0 b4f4f514 4bd831af 2e9e80d0 79bc987f 06cd577e 869f8a4d c9ff042f 8b2d7c63 06c10e17',
    '4cf99aa8 2445bdc6 273805a6 65375e29 20a75f92 9de95b6a c51881b8 9280c11c c1e19988 f80f264b',
    '4cf99aa8 9b252f71 cd32e7d8 fdd96435 0f46d6d2 42b8e93c 81a643ca e88877b3 9408bd1c 937759c7',
  ],
  en_letter: [
    'cf6dbade 7e3ad0da 3d1cffbc 35c6847e 4789b00e d5709265 f730d568 e87db400 e8cd1525 509d5acc',
    '8090c00b 33003f9e 90c8208a 1a795f60 036cc374 0e656384 29290d20 92fb2017 bb91d661 cfffac3e',
    '8090c00b 33003f9e 90c8208a 1a795f60 036cc374 0e656384 29290d20 92fb2017 bb91d661 cfffac3e',
  ],
  en_word: [
    'c475e3f8 091234ce fac19490 8dbe958c 2b508ca5 e14188d4 b23689e2 cad02847 4faf1608 3fb344e2',
    'c475e3f8 091234ce fac19490 8dbe958c 2b508ca5 e14188d4 b23689e2 cad02847 4faf1608 3fb344e2',
    'c475e3f8 091234ce fac19490 8dbe958c 2b508ca5 e14188d4 b23689e2 cad02847 4faf1608 3fb344e2',
  ],
  en_talk: [
    '49c615e7 49c615e7 8c185be3 968de4f6 49c615e7 49c615e7 8c185be3 49c615e7 885c5080 49c615e7',
    '49c615e7 fc4f8e27 49c615e7 968de4f6 fc4f8e27 8c185be3 8c185be3 fc4f8e27 f2ecdd36 49c615e7',
    '49c615e7 26bb5b34 49c615e7 968de4f6 47368b5e 8c185be3 49c615e7 47368b5e 6b15dd30 49c615e7',
  ],
  recipe: [
    'a7204eed c68fefb5 69923e47 147bc9ad c4815c5b 5f195084 0c329a1e d50c767f b1f0a0fe eacc18cc',
    'a7204eed c68fefb5 69923e47 147bc9ad c4815c5b 5f195084 0c329a1e d50c767f b1f0a0fe eacc18cc',
    'a7204eed c68fefb5 69923e47 147bc9ad c4815c5b 5f195084 0c329a1e d50c767f b1f0a0fe eacc18cc',
  ],
  note: [
    'b44e6214 67b359a5 de311027 8d49eb96 bfb6a875 aed643d6 0b2d5598 d26d3816 a95b00b8 b44e6214',
    'b11e5363 e6436251 cb318b79 e6321958 264f77d1 e6321958 586e9c0a d70eef2c 5702586a 2a0ceb85',
    '2ce4a82f bfcd5aae 826196dc a6220afb ebe72d1d d8f64fe2 ab57104d fb418e3c 51e132c7 d074e091',
  ],
  // «Міри», the school of the sea (./measure.ts): recorded as the kind came, 2026-12-11
  measure: [
    '3f91edcf 523d057e e741a28d 152b2a5d 65478075 3f91edcf 278dd994 65478075 88e73346 e741a28d',
    'e902001d 79d06f82 3b7ddd56 3cc3ae95 d0c3f98d 8795e58f e392c3ed 9704f18e 85d55c50 7cf649e6',
    '97a017ba c4283720 3029969f 6a7a7538 ddfc8646 f0e09f7e 15de502c 8ea93ffe 85d55c50 ee8c051f',
  ],  // «Час» of the reserve (./time.ts): recorded as it was written, 2026-12-11
  time: [
    'babe6ca0 b2398248 2b0cd18d 42e39c62 b2398248 310ff4b4 42e39c62 c245d9c5 18ec9f0a babe6ca0',
    '9bddea51 f02e5b6a 9791ec1c 9f92e703 bf3cca62 f44e6457 4aa6e5d6 bf3cca62 b0c7fd22 51014131',
    'ef932691 9908d7cd 82d61e9f 5cb70051 c6e8a1b3 82d61e9f c156ca83 c6e8a1b3 f57b381a 5cb70051',
  ],
};

describe('one seed builds the same task as before the split (ARCH-09, R20)', () => {
  it('the table covers every task type', () => {
    expect(Object.keys(EXPECTED).sort()).toEqual([...TYPES].sort());
  });

  describe.each(TYPES)('%s', (type) => {
    it.each([1, 2, 3])('level %i: ten seeds give the recorded tasks', async (level) => {
      const got = SEEDS.map((seed) => shot(type, level, seed)).join(' ');
      expect(got).toBe(EXPECTED[type][level - 1]);
      await breathe();
    });
  });
});
