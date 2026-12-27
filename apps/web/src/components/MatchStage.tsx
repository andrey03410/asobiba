import type { LobbyAgentCommand, LobbyDto } from "@asobiba/api";
import { type ConfigDocument, INTERMISSION_MS, type MatchView, type RoundResult, type Seat, type StageFullscreen, type StageMenu } from "@asobiba/sdk";
import { type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { assetUrl } from "../api";
import type { WebGameClient } from "../games";
import { useNow } from "../util";
import { AgentParticipation, AgentRecovery } from "./AgentParticipation";
import { ErrorBoundary } from "./ErrorBoundary";

interface Props {
  lobby: LobbyDto;
  match: MatchView;
  config: ConfigDocument;
  client: WebGameClient;
  mySeat: Seat | null;
  seatName: (seat: Seat) => string;
  clockOffset: number;
  online: boolean;
  onAction?: (action: unknown) => void;
  onControl?: (action: unknown) => void;
  controlRole?: "host" | "presenter";
  onPauseChange?: (paused: boolean) => void;
  onAgentAction?: (action: LobbyAgentCommand) => void;
  /** Host only: start the next match from the result card. */
  onPlayAgain?: () => void;
  /** Leave the stage for the lobby page; offered once the match is over. */
  onLeave: () => void;
  busy: boolean;
  /** Lobby panel content: players, link, host actions, rules. */
  drawer: ReactNode;
  information?: ReactNode;
  /** The press that started the match also asked for the whole screen. */
  enterFullscreen?: boolean;
}

interface HudSnapshot {
  phase: MatchView["phase"];
  currentSeats: readonly Seat[];
}

function names(seats: readonly Seat[], seatName: (seat: Seat) => string): string {
  const list = seats.map(seatName);
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} и ${list.at(-1)}`;
}

function roundText(rr: RoundResult, seatName: (seat: Seat) => string): string {
  const reason = rr.summary ? ` — ${rr.summary}` : "";
  if (rr.draw) return `ничья${reason}`;
  if (rr.winners.length === 0) return `без победителя${reason}`;
  return `${names(rr.winners, seatName)}${reason}`;
}

function secondsLeft(deadline: number, now: number, max = Infinity): number {
  return Math.min(max, Math.max(0, Math.ceil((deadline - now) / 1000)));
}

/** Browser fullscreen of one element, with the state kept in sync with Esc and the browser UI. */
function useFullscreen(ref: RefObject<HTMLElement | null>): StageFullscreen {
  // A host may report fullscreen as enabled and still refuse it (an embedded
  // browser): after a refusal the button goes away instead of doing nothing.
  const [refused, setRefused] = useState(false);
  const available = typeof document !== "undefined" && Boolean(document.fullscreenEnabled) && !refused;
  const [active, setActive] = useState(false);
  useEffect(() => {
    const sync = () => setActive(document.fullscreenElement !== null && document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      if (document.fullscreenElement && document.fullscreenElement === ref.current) void document.exitFullscreen().catch(() => {});
    };
  }, [ref]);
  const toggle = useCallback(() => {
    if (!available) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void ref.current?.requestFullscreen?.().catch(() => setRefused(true));
  }, [available, ref]);
  return useMemo(() => ({ active, available, toggle }), [active, available, toggle]);
}

/** The ticking parts live in their own components: the board does not redraw on every tick. */
function StageTimer({ deadline, clockOffset, max }: { deadline: number; clockOffset: number; max: number }) {
  const left = secondsLeft(deadline, useNow(250, true) + clockOffset, max);
  return <span className={`stage-timer${left <= 5 ? " is-low" : ""}`}>{left} с</span>;
}

function IntermissionLeft({ until, clockOffset }: { until: number; clockOffset: number }) {
  return <span>Следующий через {secondsLeft(until, useNow(250, true) + clockOffset, INTERMISSION_MS / 1000)} с</span>;
}

function FullscreenIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {active ? <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" /> : <path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5" />}
    </svg>
  );
}

/**
 * The match stage: once a match is on, the lobby steps aside and the board takes
 * the whole window. A slim bar keeps the turn, the clock and the way back.
 */
export function MatchStage({ lobby, match, config, client, mySeat, seatName, clockOffset, online, onAction, onControl, controlRole, onPauseChange, onAgentAction, onPlayAgain, onLeave, busy, drawer, information, enterFullscreen = false }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(rootRef);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [informationOpen, setInformationOpen] = useState(false);
  const stageHud = typeof client.stageHud === "function" ? client.stageHud(config, controlRole) : client.stageHud;
  const boardHud = stageHud === "board";
  const ownHud = stageHud === "own";
  const boardResult = (typeof client.stageResult === "function" ? client.stageResult(config, controlRole) : client.stageResult) === "board";
  const [resultHidden, setResultHidden] = useState(false);
  // While the board holds (a wheel still spinning), the HUD shows the match as it
  // was before the update that started the animation. The board reports the hold
  // from an effect, after this component already rendered that update, so the
  // snapshot before it is kept here.
  const snapshot: HudSnapshot = { phase: match.phase, currentSeats: match.currentSeats };
  const hud = useRef({ match, before: snapshot, now: snapshot });
  if (hud.current.match !== match) hud.current = { match, before: hud.current.now, now: snapshot };
  const [heldHud, setHeldHud] = useState<HudSnapshot | null>(null);
  const onHold = useCallback((hold: boolean) => {
    // Read the snapshot now: by the time an updater runs, a newer match may have arrived.
    const before = hud.current.before;
    setHeldHud((current) => (hold ? (current ?? before) : null));
  }, []);
  const held = heldHud !== null;
  const shown = heldHud ?? snapshot;
  const myTurn = shown.phase === "playing" && mySeat !== null && shown.currentSeats.includes(mySeat);
  const others = shown.currentSeats.filter((seat) => seat !== mySeat);
  const result = match.phase === "finished" && !held ? match.result : null;
  const series = match.rounds > 1;
  const paused = Boolean(match.pause);
  const needsPresenter = lobby.agent?.role === "presenter" && lobby.agent.status !== "connected";
  const humanPresenter = needsPresenter && match.pause?.reason === "presenter-disconnected"
    ? lobby.members.find((member) => member.role === "presenter")
    : undefined;
  const gameClockOffset = clockOffset - (match.clockShiftMs ?? 0);
  const pauseTitleRef = useRef<HTMLHeadingElement>(null);
  // The host chose how to go on without the AI. The match resumes once the server lets it.
  const lostPresenter = match.pause?.reason === "presenter-disconnected";
  const [goingOn, setGoingOn] = useState<"wait" | "algorithm" | null>(null);
  useEffect(() => {
    // A shared screen waits by itself: nobody at the table has to notice that the AI is back.
    if (!lostPresenter) setGoingOn(null);
    else if (ownHud && needsPresenter) setGoingOn((now) => now ?? "wait");
  }, [lostPresenter, ownHud, needsPresenter]);
  useEffect(() => {
    if (lostPresenter && goingOn && !needsPresenter && !busy) onPauseChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lostPresenter, goingOn, needsPresenter, busy]);

  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    document.documentElement.classList.add("has-stage");
    return () => {
      document.body.style.overflow = overflow;
      document.documentElement.classList.remove("has-stage");
    };
  }, []);

  // The press is still fresh enough for the browser. A refusal leaves the button in place.
  useEffect(() => {
    if (enterFullscreen && !document.fullscreenElement) void rootRef.current?.requestFullscreen?.().catch(() => {});
  }, [enterFullscreen]);

  useEffect(() => {
    if (match.phase !== "finished") setResultHidden(false);
  }, [match.phase]);

  useEffect(() => {
    if (!paused) return;
    // A native modal escapes its inert board ancestor while it is open.
    for (const dialog of rootRef.current?.querySelectorAll<HTMLDialogElement>(".stage-board dialog[open]") ?? []) {
      if (dialog.requestClose) dialog.requestClose();
      else dialog.close();
    }
    pauseTitleRef.current?.focus();
  }, [paused]);

  // A board that forgets to release must not freeze the HUD for good.
  useEffect(() => {
    if (!held) return;
    const timer = window.setTimeout(() => setHeldHud(null), 15_000);
    return () => window.clearTimeout(timer);
  }, [held]);

  useEffect(() => {
    if (!drawerOpen && !informationOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setDrawerOpen(false); setInformationOpen(false); }
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [drawerOpen, informationOpen]);

  const playerNames = Array.from({ length: match.seats }, (_, seat) => seatName(seat));
  const { SeatIcon } = client;
  const finished = shown.phase === "finished";
  const canPause = !finished && (!needsPresenter || humanPresenter !== undefined);
  const stageMenu: StageMenu | undefined = ownHud ? {
    openLobby: () => (finished ? onLeave() : setDrawerOpen(true)),
    openInformation: () => setInformationOpen(true),
    togglePause: onPauseChange && canPause ? () => onPauseChange(!paused) : undefined,
    playAgain: match.phase === "finished" ? onPlayAgain : undefined,
    busy,
    ...(lobby.agent?.role === "presenter" || lostPresenter ? { presenter: {
      online: !needsPresenter,
      ...(lostPresenter && onAgentAction && onPauseChange ? {
        waiting: goingOn === "wait",
        wait: () => setGoingOn("wait"),
        ...(lobby.agent?.canUseAlgorithm ? { algorithm: () => { setGoingOn("algorithm"); onAgentAction({ action: "algorithm" }); } } : {}),
      } : {}),
    } } : {}),
  } : undefined;
  const resultSummary = result ? client.resultSummary?.(match, config) : undefined;

  return (
    <div className={`stage${fullscreen.active ? " is-fullscreen" : ""}${boardHud ? ' has-board-hud' : ''}${ownHud ? " has-own-hud" : ""}`} ref={rootRef} data-game={lobby.gameId}>
      {!ownHud && <header className="stage-bar">
        <button type="button" className="stage-btn stage-lobby" onClick={() => (shown.phase === "finished" ? onLeave() : setDrawerOpen(true))} title={shown.phase === "finished" ? "Вернуться в лобби" : "Игроки, ссылка и правила"}>
          <span aria-hidden="true">{shown.phase === "finished" ? "←" : "☰"}</span>
          <span className="stage-btn-text">Лобби</span>
        </button>
        {information && <button type="button" className="stage-btn" onClick={() => setInformationOpen(true)}>Об игре</button>}
        <div className="stage-title">
          <b>{lobby.name}</b>
          <span>{lobby.gameTitle}</span>
        </div>
        {!boardHud && <div className="stage-status" aria-live="polite">
          {series && (
            <span className="stage-chip">
              Раунд {match.round} из {match.rounds}
            </span>
          )}
          {!paused && shown.phase === "playing" && <span className={`stage-turn${myTurn ? " is-mine" : ""}`}>{myTurn ? "Ваш ход" : others.length > 0 ? `Ходит ${names(others, seatName)}` : "Игра идёт"}</span>}
          {!paused && shown.phase === "intermission" && <span className="stage-chip">Перерыв</span>}
          {shown.phase === "finished" && <span className="stage-chip">Партия окончена</span>}
          {!paused && shown.phase === "playing" && !held && match.turnDeadline !== null && <StageTimer deadline={match.turnDeadline} clockOffset={gameClockOffset} max={config.timer.turnSeconds || Infinity} />}
        </div>}
        {series && (
          <ol className="stage-score" aria-label="Счёт серии">
            {match.scores.map((score, seat) => (
              <li key={seat} className={seat === mySeat ? "is-me" : undefined} title={seatName(seat)}>
                <SeatIcon config={config} seat={seat} assetUrl={assetUrl} size={20} />
                <b>{score}</b>
              </li>
            ))}
          </ol>
        )}
        <div className="stage-tools">
          {!online && <span className="stage-chip is-warn">нет связи…</span>}
          {mySeat === null && <span className="stage-chip">{controlRole === "presenter" ? "ведущий" : "зритель"}</span>}
          {boardResult && match.phase === "finished" && onPlayAgain && (
            <button type="button" className="stage-btn" disabled={busy} onClick={onPlayAgain}>
              Сыграть ещё
            </button>
          )}
          {!paused && match.phase !== "finished" && onPauseChange && (
            <button type="button" className="stage-btn" aria-label="Поставить на паузу" disabled={busy} onClick={() => onPauseChange(true)}>
              Пауза
            </button>
          )}
          {fullscreen.available && (
            <button type="button" className="stage-btn" onClick={fullscreen.toggle} title={fullscreen.active ? "Выйти из полного экрана (Esc)" : "Во весь экран"} aria-label={fullscreen.active ? "Выйти из полного экрана" : "Во весь экран"}>
              <FullscreenIcon active={fullscreen.active} />
            </button>
          )}
        </div>
      </header>}
      {!(ownHud && lobby.agent?.role === "presenter") && <AgentParticipation lobby={lobby} compact />}

      <main className="stage-body">
        <ErrorBoundary resetKey={match}>
          <div className={`stage-board${mySeat === null ? " is-spectator" : ""}`} inert={paused && !ownHud}>
            <client.Board lobbyId={lobby.id} match={match} config={config} seat={mySeat} assetUrl={assetUrl} onAction={paused ? undefined : onAction} onControl={paused ? undefined : onControl} controlRole={controlRole} connected={online} playerNames={playerNames} clockOffset={gameClockOffset} stage fullscreen={fullscreen} onHold={onHold} stageMenu={stageMenu} />
          </div>
        </ErrorBoundary>

        {paused && !ownHud && (
          <div className="stage-pause">
            <section className="card stage-pause-card" aria-label="Пауза">
              <div role="status">
                <h2 tabIndex={-1} ref={pauseTitleRef}>Партия на паузе</h2>
                {humanPresenter
                  ? <p>Назначен ведущий · {humanPresenter.login}</p>
                  : needsPresenter && <p>ИИ отключился. Ждём ведущего.</p>}
              </div>
              {needsPresenter && onAgentAction && <AgentRecovery lobby={lobby} busy={busy} onAction={onAgentAction} />}
              {(!needsPresenter || humanPresenter) && onPauseChange && (
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onPauseChange(false)}>
                  Возобновить партию
                </button>
              )}
            </section>
          </div>
        )}

        {!paused && shown.phase === "intermission" && match.lastRound && (
          <div className="stage-toast" role="status">
            <b>
              Раунд {match.round} окончен: {roundText(match.lastRound, seatName)}
            </b>
            {match.intermissionUntil !== null && <IntermissionLeft until={match.intermissionUntil} clockOffset={gameClockOffset} />}
          </div>
        )}

        {result && !boardResult && !resultHidden && (
          <div className="stage-result" role="dialog" aria-label="Итог партии">
            <div className={`stage-result-card${mySeat !== null && result.winners.length === 1 && result.winners[0] === mySeat ? " is-win" : ""}`}>
              <p className="stage-result-kicker">Итог партии</p>
              <h2>
                {result.winners.length === 0
                  ? result.scores.every((score) => score === 0) && match.lastRound && !match.lastRound.draw
                    ? "Победителя нет"
                    : "Ничья"
                  : result.winners.length === 1
                    ? result.winners[0] === mySeat
                      ? "Вы победили!"
                      : `Победа: ${seatName(result.winners[0] as Seat)}`
                    : `Победу делят ${names(result.winners, seatName)}`}
              </h2>
              {match.lastRound?.summary && <p className="stage-result-why">{match.lastRound.summary}</p>}
              {resultSummary && <dl className="stage-result-scores">{resultSummary.map(row => <div key={row.seat}><dt>{seatName(row.seat)} · {row.label}</dt><dd>{row.detail}</dd></div>)}</dl>}
              {series && <p className="stage-result-why">Счёт серии {result.scores.join(" : ")}</p>}
              <div className="stage-result-actions">
                {onPlayAgain && (
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={onPlayAgain}>
                    Сыграть ещё
                  </button>
                )}
                <button type="button" className="btn" onClick={onLeave}>
                  В лобби
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setResultHidden(true)}>
                  Посмотреть доску
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {drawerOpen && (
        <div className="stage-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <aside className="stage-drawer" onClick={(event) => event.stopPropagation()} aria-label="Лобби">
            <div className="stage-drawer-head">
              <b>Лобби</b>
              <button type="button" className="stage-btn" onClick={() => setDrawerOpen(false)} aria-label="Закрыть">
                ✕
              </button>
            </div>
            {drawer}
          </aside>
        </div>
      )}
      {informationOpen && <div className="stage-drawer-backdrop" onClick={() => setInformationOpen(false)}><aside className="stage-drawer" role="dialog" aria-modal="true" aria-label="Об игре" onClick={event => event.stopPropagation()}><div className="stage-drawer-head"><b>Об игре</b><button type="button" className="stage-btn" onClick={() => setInformationOpen(false)} aria-label="Закрыть">✕</button></div>{information}</aside></div>}
    </div>
  );
}
