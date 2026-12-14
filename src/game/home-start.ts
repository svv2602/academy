/**
 * Where a day begins at home: the point inside the door of her family's room on «Моя галявина» (x, z of the glade),
 * what the launch writes as her place (`worlds.glade.pos`, with `lastWorld` «glade») before the world is chosen. Here,
 * with no imports, so that the launch reads it without the glade's code; the room takes its door from it
 * (src/worlds/glade/family-room.ts, held by its test).
 */
export const HOME_START: readonly [number, number] = [0, -147.5];
