import type { BoardProps } from "@asobiba/sdk";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { SortingView } from "../game";
import type { SortingRules } from "../rules";
import { itemMs, NEXT_GUARD_MS } from "../timing";
import { LOOK } from "./looks";
import { Backdrop, CategoryIcon, itemNoun, parseVisual, PortraitCard, Root, toneOf, useNow, useReducedMotion } from "./parts";
import { FinaleView, ResultTable } from "./Results";
import { FrameBox, preloadEngine, RevealPlayer } from "./RevealPlayer";

const MUTE_KEY = "asobiba:sorting-muted";
/** One host command per screen: a double press sends nothing twice. */
export function useHostControl(view: SortingView, connected: boolean, onControl: BoardProps["onControl"], isHost: boolean, clockOffset: number) {
  const stamp = `${view.round}:${view.phase}`, sent = useRef("");
  const [pending, setPending] = useState(false);
  useEffect(() => { sent.current = ""; setPending(false); }, [stamp, connected]);
  const send = useCallback((action: unknown) => {
    if (!isHost || !connected || !onControl || sent.current === stamp) return;
    sent.current = stamp; setPending(true); onControl(action);
    // The server may refuse a press that came too early: allow another one.
    window.setTimeout(() => { if (sent.current === stamp) { sent.current = ""; setPending(false); } }, 900);
  }, [stamp, connected, onControl, isHost]);
  const next = useCallback(() => {
    // The second half of a double press: the table has only just appeared.
    if (view.phase === "review" && Date.now() + clockOffset < (view.reviewStartedAt ?? 0) + NEXT_GUARD_MS + 100) return;
    if (view.phase === "reveal" || view.phase === "review") send({ type: "next", round: view.round, phase: view.phase });
  }, [send, view.phase, view.round, view.reviewStartedAt, clockOffset]);
  const close = useCallback(() => { if (view.phase === "choose") send({ type: "close", round: view.round }); }, [send, view.phase, view.round]);
  return { next, close, pending };
}
/** One phase of one match: a rematch on the same board starts clean. */
export const stampOf = (view: SortingView) => `${view.startedAt}:${view.round}:${view.phase}`;
export const seconds = (until: number, now: number) => Math.max(0, Math.ceil((until - now) / 1000));
export const clock = (left: number) => `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

export function Screen({ match, config, assetUrl, onControl, controlRole, playerNames, clockOffset = 0, connected = true }: BoardProps) {
  const view = match.game as SortingView, visual = parseVisual(config.visual), look = LOOK[visual.look], { tempo } = config.rules as SortingRules;
  const names = view.players.map((p) => playerNames?.[p.seat] ?? `Игрок ${p.seat + 1}`);
  const reduced = useReducedMotion(), isHost = controlRole === "host";
  const [muted, setMuted] = useState(() => { try { return window.localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } });
  const [failed, setFailed] = useState("");
  const [finaleMs, setFinaleMs] = useState<number | null>(null);
  const ticking = view.phase === "countdown" || view.phase === "reveal" || view.choiceEndsAt !== null || view.phase === "finished";
  const now = useNow(clockOffset, ticking);
  const { next, close, pending } = useHostControl(view, connected, onControl, isHost, clockOffset);
  useEffect(preloadEngine, []);
  useEffect(() => {
    if (!isHost) return;
    const press = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, a, input, textarea, select, [contenteditable], [role=dialog]") || document.querySelector("dialog[open], .stage-drawer")) return;
      event.preventDefault(); next();
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [isHost, next]);
  // A clicked button keeps the focus, and Space would press it again instead of turning the table.
  useEffect(() => {
    if (!isHost) return;
    const release = (event: MouseEvent) => {
      const button = event.detail > 0 ? (event.target as Element | null)?.closest<HTMLElement>("button") : null;
      if (button && button === document.activeElement && !button.closest("dialog, [role=dialog], .stage-drawer")) button.blur();
    };
    document.addEventListener("click", release);
    return () => document.removeEventListener("click", release);
  }, [isHost]);
  const stamp = stampOf(view), paused = Boolean(match.pause);
  const onFail = useCallback(() => setFailed(stamp), [stamp]);
  const broken = failed === stamp;
  const toggleSound = () => { const value = !muted; setMuted(value); try { window.localStorage.setItem(MUTE_KEY, value ? "1" : "0"); } catch { /* A private window forgets it. */ } };

  const revealing = view.phase === "reveal" && view.table !== null && !broken;
  // An old finale is not replayed: whoever opens the lobby later reads the results at once.
  const opening = view.phase === "finished" && view.finale !== null && !broken && !reduced && view.finishedAt !== null && now - view.finishedAt < (finaleMs ?? 6000);
  const index = view.revealStartedAt === null ? 0 : Math.min(view.items.length - 1, Math.max(0, Math.floor((now - view.revealStartedAt) / itemMs(tempo, names.length))));
  const spelled = view.block.categories.every((c) => view.block.title.toLowerCase().includes(c.label.toLowerCase()));
  const title = view.phase === "reveal" && !broken ? "Кто куда положил" : view.phase === "review" || broken ? "Обсуждаем" : view.phase === "finished" ? "Итоги вечера" : view.block.title;
  const counter = view.phase === "reveal" && !broken ? `${itemNoun(view.items)} ${index + 1} из ${view.items.length}` : view.phase === "finished" ? "" : `Раунд ${view.round} из ${view.totalRounds}`;

  return <Root look={visual.look} className="srt-screen" label="Общий экран игры">
    <Backdrop look={visual.look} visual={visual} burst={view.phase === "reveal" || view.phase === "countdown"} assetUrl={assetUrl} />
    {revealing && view.revealStartedAt !== null && <div className="srt-plan" aria-hidden="true"><RevealPlayer key={stamp} visual={visual} tempo={tempo} frame="wide" reduced={reduced} names={names} assetUrl={assetUrl} startedAt={view.revealStartedAt} clockOffset={clockOffset} muted={muted} paused={paused}
      content={{ kind: "reveal", block: view.block, items: view.items, table: view.table! }} onFail={onFail} /></div>}
    {opening && <div className="srt-plan" aria-hidden="true"><RevealPlayer key={stamp} visual={visual} tempo={tempo} frame="wide" reduced={reduced} names={names} assetUrl={assetUrl} startedAt={view.finishedAt!} clockOffset={clockOffset} muted={muted} paused={paused}
      content={{ kind: "finale", blocks: view.finale!.blocks }} onDuration={setFinaleMs} onFail={onFail} /></div>}
    <FrameBox width={1280} height={720}>
      <div className={`srt-tv srt-phase-${view.phase}`} key={view.phase === "choose" || view.phase === "countdown" ? `${view.round}:choose` : stamp}>
        {!opening && <header className="srt-head"><h1>{title}</h1>{view.phase === "choose" && !spelled && <ul className="srt-legend">{view.block.categories.map((c) => <li key={c.id} style={toneOf(look, c)}><CategoryIcon category={c} size={20} assetUrl={assetUrl} />{c.label}</li>)}</ul>}
          <div className="srt-count">{view.choiceEndsAt !== null && <span className="srt-clock" role="timer">{clock(seconds(view.choiceEndsAt, now))}</span>}<span>{counter}</span></div></header>}
        {(view.phase === "choose" || view.phase === "countdown") && <>
          <div className="srt-cards" data-count={view.items.length}>{view.items.map((item, i) => <article key={item.id} className={`srt-card${item.title ? "" : " is-bare"}`} style={{ "--i": i } as CSSProperties}>
            <PortraitCard item={item} look={visual.look} assetUrl={assetUrl} index={i} /><h2>{item.name}</h2>{item.title && <p>{item.title}</p>}</article>)}</div>
          <div className="srt-bottom"><ul className={`srt-ready${names.length > 5 ? " srt-many" : ""}`} aria-label="Кто готов">{view.players.map((p) => <li key={p.seat} className={p.ready ? "is-ready" : p.online ? undefined : "is-away"}>
            {p.ready ? <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12.5l4.500 4.500L19 7.500" /></svg> : p.online ? <svg aria-hidden="true" viewBox="0 0 24 24" className="srt-dots"><circle cx="5" cy="12" r="2.400" /><circle cx="12" cy="12" r="2.400" /><circle cx="19" cy="12" r="2.400" /></svg> : null}
            <span>{names[p.seat]}</span><small>{p.ready ? "готов" : p.online ? "думает" : "не в сети"}</small></li>)}</ul></div>
          {view.phase === "countdown" && view.countdownEndsAt !== null && <div className="srt-countdown" role="status"><b key={seconds(view.countdownEndsAt, now)}>{Math.max(1, seconds(view.countdownEndsAt, now))}</b></div>}
        </>}
        {(view.phase === "review" || (view.phase === "reveal" && broken)) && view.table && <div className="srt-area"><ResultTable block={view.block} items={view.items} table={view.table} names={names} look={visual.look} assetUrl={assetUrl} /></div>}
        {view.phase === "finished" && !opening && view.finale && <div className="srt-area srt-area-tall"><FinaleView finale={view.finale} look={visual.look} assetUrl={assetUrl} names={names} /></div>}
        {view.phase !== "finished" && <div className="srt-controls">
          {visual.sound && (view.phase === "reveal" || view.phase === "review") && <button type="button" className="srt-quiet" onClick={toggleSound} aria-pressed={muted}>{muted ? "Включить звук" : "Без звука"}</button>}
          {isHost && view.phase === "choose" && <button type="button" className="srt-quiet" disabled={!connected || pending} onClick={close}>Закрыть выбор</button>}
          {isHost && view.phase === "reveal" && <button type="button" className="srt-quiet" disabled={!connected || pending} onClick={next}>Сразу к таблице</button>}
          {isHost && view.phase === "review" && <><span className="srt-hint">или пробел</span><button type="button" className="srt-main" disabled={!connected || pending} onClick={next}>{view.round === view.totalRounds ? "К итогам" : "Дальше"}</button></>}
        </div>}
      </div>
    </FrameBox>
  </Root>;
}
