/**
 * The queen's own look (the review of the residents' looks; the customer's word of 2026-12-10 20:39 «если это улучшает
 * восприятие ребенком игры - однозначно да…», the look «Сиреневая» chosen by the lead the same day): the kit's outfit
 * in lilac with its leather in gold, a violet mantle with a gold hem, loose golden hair to its collar, the crown of her
 * story (five points, a pink jewel), lilac wings - as the pictures of the game draw her. Without it the model read as a
 * famous studio's fairy (an olive outfit, a bun, see-through wings). The Great Tree's final chapter shows her in the same
 * look (src/worlds/hub/final.ts, held equal by queen-look.test.ts).
 */
import type { Regalia } from '../../game/regalia';

export const QUEEN_LOOK = { dress: '#b58cff', trim: '#e0b040', hair: '#f5d16b' } as const;
export const QUEEN_REGALIA: Regalia = { mantle: '#6b46b8', hem: '#ffd24a', hair: '#f5d16b', crown: 0.8, gem: '#e0508a', crownLift: 0.17 };
/** Her wings: lilac, a little less see-through than the heroine's petals. */
export const QUEEN_WINGS = { color: '#f1d6ff', opacity: 0.85 } as const;
