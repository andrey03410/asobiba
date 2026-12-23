import type { BoardProps, MatchView } from "@asobiba/sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HostCommand, SortingView } from "../game";
import { NEXT_GUARD_MS } from "../timing";
import { gameNow } from "./clock";

export interface HostAction { id: HostCommand | "pause" | "playAgain"; text: string; key?: string; /** A slip of the finger must not cost a round. */ hold?: boolean }
export interface HostState { paused: boolean; canPause: boolean; finished: boolean; canPlayAgain: boolean }

export const firstOpen = (view: SortingView) => view.rounds.indexOf("open") + 1;
/** The round «Дальше» leads to; 0 — the results. */
export const nextRound = (view: SortingView) => view.rounds.findIndex((r, i) => r === "open" && i !== view.round - 1) + 1;

/** What the host is offered depends on the moment. The first action is the main one. */
export function hostActions(view: SortingView, { paused, canPause, finished, canPlayAgain }: HostState): HostAction[] {
  if (finished) return canPlayAgain ? [{ id: "playAgain", text: "Сыграть ещё вечер" }] : [];
  const pause: HostAction[] = canPause ? [{ id: "pause", text: paused ? "Продолжить" : "Пауза", key: "P" }] : [];
  if (paused) return pause;
  const back = (round: number): HostAction => ({ id: "back", text: `Назад к раунду ${round}`, key: "←" });
  const again: HostAction = { id: "again", text: "Переиграть раунд", hold: true }, skip: HostAction = { id: "skip", text: "Пропустить раунд", hold: true };
  if (view.phase === "finale") return [back(view.totalRounds), { id: "playAgain", text: "Сыграть ещё вечер", hold: true }, { id: "finish", text: "Закончить вечер", hold: true }];
  if (view.phase === "countdown") return [{ id: "reopen", text: "Вернуть выбор", key: "←" }, ...pause];
  if (view.phase === "choose") return [{ id: "close", text: "Закрыть выбор" }, ...(view.round > 1 ? [back(view.round - 1)] : []), ...pause, skip];
  if (view.phase === "reveal") return [{ id: "next", text: "Сразу к итогу", key: "Пробел" }, ...pause, again, skip];
  const to = nextRound(view);
  return [{ id: "next", text: to ? `Дальше: раунд ${to}` : "Дальше: итоги вечера", key: "Пробел" }, { id: "replay", text: "Раскрытие ещё раз" }, ...pause, again, skip];
}
/** The arrow undoes the freshest thing first. */
export function backCommand(view: SortingView, now: number): HostCommand | null {
  if (view.phase === "countdown") return "reopen";
  if (view.undo && now < view.undo.until) return "undo";
  return view.phase === "finale" || (view.phase === "choose" && view.round > 1) ? "back" : null;
}

type Props = Pick<BoardProps, "onControl" | "controlRole" | "connected" | "clockOffset" | "stageMenu"> & { match: MatchView };
/** One command per screen: a double press sends nothing twice. */
export function useHost({ match, onControl, controlRole, connected = true, clockOffset = 0, stageMenu }: Props) {
  const view = match.game as SortingView, isHost = controlRole === "host", { step } = view, sent = useRef(-1);
  const [pending, setPending] = useState(false), [again, setAgain] = useState(false);
  useEffect(() => { sent.current = -1; setPending(false); }, [step, connected]);
  const command = useCallback((type: HostCommand | "goto", extra: object = {}) => {
    if (!isHost || !connected || !onControl || sent.current === step) return;
    // The second half of a double press: the table has only just appeared.
    if (type === "next" && view.phase === "review" && gameNow(match, clockOffset) < (view.reviewStartedAt ?? 0) + NEXT_GUARD_MS + 100) return;
    sent.current = step; setPending(true); onControl({ type, step, ...extra });
    // The server may refuse a press that came too early: allow another one.
    window.setTimeout(() => { if (sent.current === step) { sent.current = -1; setPending(false); } }, 900);
  }, [isHost, connected, onControl, step, view.phase, view.reviewStartedAt, match, clockOffset]);
  const finished = match.phase === "finished", playAgain = stageMenu?.playAgain, busy = stageMenu?.busy ?? false;
  // A new evening from the results: the match closes first, then the lobby starts the next one.
  useEffect(() => {
    if (!again || !finished || !playAgain || busy) return;
    setAgain(false); playAgain();
  }, [again, finished, playAgain, busy]);
  // A press that led nowhere must not start an evening much later.
  useEffect(() => { if (!again) return; if (!connected) { setAgain(false); return; } const timer = window.setTimeout(() => setAgain(false), 5000); return () => window.clearTimeout(timer); }, [again, connected]);
  const paused = Boolean(match.pause), togglePause = stageMenu?.togglePause;
  const run = useCallback((id: HostAction["id"]) => {
    if (id === "pause") { if (!busy) togglePause?.(); }
    else if (id !== "playAgain") command(id);
    else if (finished) { if (!busy) playAgain?.(); }
    else { setAgain(true); command("finish"); }
  }, [busy, togglePause, command, finished, playAgain]);
  const actions = isHost ? hostActions(view, { paused, canPause: Boolean(togglePause) && (paused || view.phase !== "finale"), finished, canPlayAgain: Boolean(playAgain) }) : [];
  return { isHost, actions, run, command, pending: pending || busy || !connected, paused, finished };
}
export type Host = ReturnType<typeof useHost>;
