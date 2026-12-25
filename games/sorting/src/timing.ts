import type { SortingRules } from "./rules";

export const COUNTDOWN_MS = 3000;
/** A seat or the shared screen counts as gone only after this long without a connection. */
export const ABSENT_MS = 8000;
/** A quick second press of «Дальше» must not skip the table. */
export const NEXT_GUARD_MS = 600;
/** How long a skipped or restarted round can be taken back. */
export const UNDO_MS = 10_000;
/** The results stay open for corrections, then the match closes by itself. */
export const FINALE_OPEN_MS = 10 * 60_000;

/** What happens during a reveal, in ms from its start. The server takes the deadline from the same list the screens play. */
export type Beat =
  /** sort: step `item` begins — a card comes forward or, by category, the next category is asked. */
  | { at: number; kind: "card"; item: number }
  /** The choice of this seat opens. In `sort` — for the card in front. */
  | { at: number; kind: "seat"; seat: number; item?: number }
  /** pick: the beam runs over the cards before it stops on the choice of a seat. */
  | { at: number; kind: "beam"; seat: number; hop: number; left: number }
  /** ordered pick: a place of one seat opens. */
  | { at: number; kind: "place"; seat: number; place: number }
  | { at: number; kind: "verdict"; item?: number };
export interface Schedule { beats: Beat[]; total: number }
/** `items` — cards on the table; in `sort` — steps of the reveal, see `sortSteps`. */
export interface RevealShape { mode: "sort" | "pick" | "line"; ordered: boolean; pick: number; items: number; seats: number }

const HOPS = 9;
export function schedule(tempo: SortingRules["tempo"], shape: RevealShape): Schedule {
  // Eight players must not take a minute: a crowd goes faster.
  const pace = (tempo === "calm" ? 1.4 : 1) * (shape.seats > 5 ? .62 : shape.seats > 3 ? .8 : 1), beats: Beat[] = [];
  let at = 0;
  const wait = (ms: number) => { at += Math.round(ms * pace); };
  const push = (beat: Record<string, unknown>) => { beats.push({ at, ...beat } as Beat); };
  const seats = Array.from({ length: Math.max(1, shape.seats) }, (_, i) => i);
  if (shape.mode === "sort") {
    for (let item = 0; item < shape.items; item++) {
      push({ kind: "card", item }); wait(1100);
      for (const seat of seats) { push({ kind: "seat", seat, item }); wait(620); }
      push({ kind: "verdict", item }); at += tempo === "calm" ? 2400 : 1800;
    }
    return { beats, total: at };
  }
  wait(700);
  if (shape.mode === "line") {
    for (const seat of seats) { push({ kind: "seat", seat }); wait(2050); }
  } else if (shape.ordered) {
    for (let place = shape.pick - 1; place >= 0; place--) {
      if (!place) wait(700);
      for (const seat of seats) { push({ kind: "place", seat, place }); wait(place ? 330 : 750); }
      wait(450);
    }
  } else {
    for (const seat of seats) {
      for (let left = HOPS; left > 0; left--) { push({ kind: "beam", seat, hop: HOPS - left, left }); wait(left > 4 ? 90 : 90 + (5 - left) * 55); }
      push({ kind: "seat", seat }); wait(1050);
    }
  }
  push({ kind: "verdict" }); at += tempo === "calm" ? 3600 : 2800;
  return { beats, total: at };
}
export const revealMs = (tempo: SortingRules["tempo"], shape: RevealShape) => schedule(tempo, shape).total;
