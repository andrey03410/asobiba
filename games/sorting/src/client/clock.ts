import type { MatchView } from "@asobiba/sdk";
import { useEffect, useMemo, useState } from "react";
import type { SortingView } from "../game";
import { sortSteps, type SortingRules } from "../rules";
import { schedule, type Beat } from "../timing";

/** The game clock of the server. It stands still while the match is paused. */
export const gameNow = (match: Pick<MatchView, "pause" | "clockShiftMs">, clockOffset: number) =>
  match.pause ? match.pause.since - (match.clockShiftMs ?? 0) : Date.now() + clockOffset;

export function useNow(match: MatchView, clockOffset: number, active: boolean, every = 100): number {
  const [now, setNow] = useState(() => gameNow(match, clockOffset));
  const paused = match.pause?.since, shift = match.clockShiftMs;
  useEffect(() => {
    const tick = () => setNow(gameNow(match, clockOffset));
    tick();
    if (!active || paused !== undefined) return;
    const timer = window.setInterval(tick, every);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockOffset, active, every, paused, shift]);
  return now;
}
export const seconds = (until: number, now: number) => Math.max(0, Math.ceil((until - now) / 1000));
export const clock = (left: number) => `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

/** What a reveal shows after its first `passed` beats. */
export interface Stage {
  /** sort: the card in front or, by category, the category being opened. */
  item: number;
  /** Seats whose choice is open; in `sort` — for the card in front. */
  open: number[];
  /** The seat being opened right now. */
  seat: number | null;
  /** Steps left before the beam stops on the choice of `seat`; null — it has stopped. */
  beam: number | null;
  /** `seat:place` of an ordered top. */
  places: Set<string>;
  verdict: boolean;
}
export function stageAt(beats: Beat[], passed: number): Stage {
  const s: Stage = { item: 0, open: [], seat: null, beam: null, places: new Set(), verdict: false };
  for (const beat of beats.slice(0, passed)) {
    if (beat.kind === "card") Object.assign(s, { item: beat.item, open: [], seat: null, verdict: false });
    else if (beat.kind === "seat") { s.open = [...s.open, beat.seat]; s.seat = beat.seat; s.beam = null; }
    else if (beat.kind === "beam") { s.seat = beat.seat; s.beam = beat.left; }
    else if (beat.kind === "place") { s.places.add(`${beat.seat}:${beat.place}`); s.seat = beat.seat; }
    else { s.verdict = true; s.seat = null; s.beam = null; }
  }
  return s;
}
const passedAt = (beats: Beat[], elapsed: number) => { const next = beats.findIndex((b) => b.at > elapsed); return next < 0 ? beats.length : next; };

export function useReveal(match: MatchView, tempo: SortingRules["tempo"], clockOffset: number): { stage: Stage; beats: Beat[] } {
  const view = match.game as SortingView, { block, items, players, revealStartedAt } = view, start = revealStartedAt ?? 0;
  const ordered = block.mode === "pick" && block.ordered && block.pick > 1, pick = block.mode === "pick" ? block.pick : 1, steps = block.mode === "sort" ? sortSteps(block, items.length) : items.length;
  const { beats } = useMemo(() => schedule(tempo, { mode: block.mode, ordered, pick, items: steps, seats: players.length }), [tempo, block.mode, ordered, pick, steps, players.length]);
  const [passed, setPassed] = useState(() => passedAt(beats, gameNow(match, clockOffset) - start));
  const paused = match.pause?.since, shift = match.clockShiftMs;
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      const elapsed = gameNow(match, clockOffset) - start, count = passedAt(beats, elapsed);
      setPassed(count);
      if (paused === undefined && count < beats.length) timer = window.setTimeout(tick, Math.max(8, beats[count]!.at - elapsed + 1));
    };
    if (revealStartedAt !== null) tick();
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beats, clockOffset, start, paused, shift, revealStartedAt === null]);
  return { stage: useMemo(() => stageAt(beats, passed), [beats, passed]), beats };
}
