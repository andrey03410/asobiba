import type { MenuAction } from "@asobiba/looks/client";
import type { BoardProps, MatchView } from "@asobiba/sdk";
import { useCallback, useEffect, useRef, useState } from "react";
import type { QuizorView } from "../../game";

export type HostCommand = "next" | "close" | "skip" | "pause" | "more-time" | "playAgain" | "undo";
export interface HostAction extends MenuAction { id: HostCommand }
export interface HostState { paused: boolean; canPause: boolean; finished: boolean; canPlayAgain: boolean }

/** The words of the main button: where «Дальше» leads. */
export function nextText(view: QuizorView): string {
  if (view.phase === "intro") return view.round > 1 ? "Поехали" : "Начать";
  return (view.overall?.number ?? 0) >= (view.overall?.count ?? 0) ? "Итоги" : "Дальше";
}
/** What the host may do now. The first action is the main one. */
export function hostActions(view: QuizorView, { paused, canPause, finished, canPlayAgain }: HostState): HostAction[] {
  if (finished || view.phase === "done") return canPlayAgain ? [{ id: "playAgain", text: "Сыграть ещё раз" }] : [];
  const pause: HostAction[] = canPause ? [{ id: "pause", text: paused ? "Продолжить" : "Пауза", key: "P" }] : [];
  if (paused) return pause;
  const skip: HostAction = { id: "skip", text: "Пропустить вопрос", hold: true };
  if (view.phase === "judging") return [{ id: "next", text: "Решить без ИИ", hold: true }, ...pause, skip];
  if (["preload", "show", "answer"].includes(view.phase)) return [{ id: "close", text: "Закрыть приём", hold: true }, ...(view.deadline !== null ? [{ id: "more-time", text: "Ещё 30 секунд" } as HostAction] : []), ...pause, skip];
  return [{ id: "next", text: nextText(view), key: "Пробел" }, ...pause];
}
export const turnsPage = (view: QuizorView) => ["intro", "reveal", "round-reveal"].includes(view.phase);

type Props = Pick<BoardProps, "onControl" | "controlRole" | "connected" | "stageMenu"> & { match: MatchView };
export function useHost({ match, onControl, controlRole, connected = true, stageMenu }: Props) {
  const view = match.game as QuizorView, isHost = controlRole === "host", step = view.step ?? "", sent = useRef<string | null>(null), [pending, setPending] = useState(false);
  const paused = Boolean(match.pause) || view.paused, finished = match.phase === "finished", { togglePause, playAgain, busy = false } = stageMenu ?? {};
  useEffect(() => { sent.current = null; setPending(false); }, [step, connected]);
  /** A command about this very page: a second press of the same button turns nothing twice. */
  const turn = useCallback((type: "next" | "close" | "skip") => {
    if (!isHost || !connected || !onControl || sent.current === step) return;
    sent.current = step; setPending(true); onControl({ type, step });
    window.setTimeout(() => { if (sent.current === step) { sent.current = null; setPending(false); } }, 1200);
  }, [isHost, connected, onControl, step]);
  /** Points and other corrections may repeat. */
  const fix = useCallback((action: object) => { if (isHost && connected) onControl?.(action); }, [isHost, connected, onControl]);
  const run = useCallback((id: HostCommand) => {
    if (id === "pause") { if (!busy) togglePause?.(); }
    else if (id === "playAgain") { if (!busy) playAgain?.(); }
    else if (id === "more-time") fix({ type: "extend-timer", seconds: 30 });
    else if (id === "undo") fix({ type: "undo" });
    else turn(id);
  }, [busy, togglePause, playAgain, fix, turn]);
  const actions = isHost ? hostActions(view, { paused, canPause: Boolean(togglePause), finished, canPlayAgain: Boolean(playAgain) }) : [];
  return { isHost, actions, run, fix, pending: pending || busy || !connected, paused, finished };
}
export type Host = ReturnType<typeof useHost>;

const TOAST_MS = 9000;
/** The way back from the last correction stays in sight for a while. */
export function useToast(view: QuizorView): QuizorView["undo"] {
  const id = view.undo?.id ?? null, first = useRef(id), [hidden, setHidden] = useState<number | null>(id);
  useEffect(() => {
    if (id === null || id === first.current) return;
    const timer = window.setTimeout(() => setHidden(id), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [id]);
  return view.undo && view.undo.id !== hidden ? view.undo : null;
}
