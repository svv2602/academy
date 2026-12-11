import { describe, expect, it } from 'vitest';
import { AHEAD, BALL_R } from '../../game/worldtasks/snowman';
import { QUESTS } from './quests';
import { SNOWMAN_AT, clearOfSnowman } from './winter-pack';

describe('the ground of the fox\'s snowman in the winter (WORLD-31)', () => {
  const fox = QUESTS.find((q) => q.id === 'fox')!;
  const before = (d: number, side = 0) => {
    const h = fox.heading;
    return [fox.x + Math.sin(h) * d + Math.cos(h) * side, fox.z + Math.cos(h) * d - Math.sin(h) * side] as const;
  };
  it('nothing of chance grows on the balls (two rows of up to three, a ball\'s reach round each) nor on the snowman\'s foot', () => {
    // the rows: at SNOWMAN_AT and 0.95 m farther from the fox, the balls 0.95 m apart (src/game/worldtasks/snowman.ts)
    for (const d of [SNOWMAN_AT, SNOWMAN_AT + 0.95]) for (const side of [-0.95, 0, 0.95]) {
      for (const [dx, dz] of [[0, 0], [BALL_R, 0], [-BALL_R, 0], [0, BALL_R], [0, -BALL_R]]) expect(clearOfSnowman(...before(d + dz, side + dx))).toBe(false);
    }
    expect(clearOfSnowman(...before(SNOWMAN_AT - AHEAD))).toBe(false);
  });
  it('the fox herself and the meadow farther off keep their plants', () => {
    expect(clearOfSnowman(...before(9))).toBe(true);
    expect(clearOfSnowman(...before(4.2, 4))).toBe(true);
  });
});
