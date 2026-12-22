import type { AskKind } from '../../game/glade-plot';

/** What Вушко asks for, in order, and how many new ones (./ask-rules.ts); after the last - only the carrot, a day at a time. */
export const ASKS: readonly { readonly kind: AskKind; readonly n: number }[] = [
  { kind: 'carrot', n: 1 }, { kind: 'path', n: 3 }, { kind: 'beds', n: 2 }, { kind: 'flowers', n: 1 },
  { kind: 'lamp', n: 1 }, { kind: 'fence', n: 4 }, { kind: 'house', n: 1 },
];
