import type { SortingRules } from "./rules";

export const COUNTDOWN_MS = 3000;
/** A seat counts as gone only after this long without a connection. */
export const ABSENT_MS = 8000;
/** A quick second press of «Дальше» must not skip the table. */
export const NEXT_GUARD_MS = 600;

/** One rhythm for the server deadline and the douga plan, ms. */
export function rhythm(tempo: SortingRules["tempo"]) {
  return tempo === "calm" ? { intro: 1600, step: 1000, hold: 2400 } : { intro: 1100, step: 650, hold: 1700 };
}
export function characterMs(tempo: SortingRules["tempo"], seats: number): number {
  const r = rhythm(tempo);
  return r.intro + r.step * Math.max(1, seats) + r.hold;
}
export function revealMs(tempo: SortingRules["tempo"], characters: number, seats: number): number {
  return characterMs(tempo, seats) * characters;
}
