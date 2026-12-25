import type { MatchView } from "@asobiba/sdk";
import { useEffect, useState } from "react";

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
