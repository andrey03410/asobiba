import type { BoardProps } from "@asobiba/sdk";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { SortingView } from "../game";
import type { SortingRules } from "../rules";
import { clock, gameNow, seconds, useNow, useReveal } from "./clock";
import { backCommand, useHost } from "./host";
import { LOOK } from "./looks";
import { SideMenu, UndoToast } from "./Menu";
import { Backdrop, CategoryIcon, parseVisual, Root, toneOf, useAwake, useReducedMotion } from "./parts";
import { FinaleView } from "./Results";
import { RevealBody, revealTitle, reviewTitle, TvChoose, TvReview } from "./rounds";
import { playBeats } from "./sound";

const MUTE_KEY = "asobiba:sorting-muted", IDLE_MS = 2500;
/** One phase of one match: a rematch or a second look on the same board starts clean. */
export const stampOf = (view: SortingView) => `${view.startedAt}:${view.step}`;
/** A headline is one line: a long question gets smaller letters. */
const headline = (text: string, look: keyof typeof LOOK, width: number) => Math.min(40 * LOOK[look].size, width / (text.length * (LOOK[look].em + .02)));

export function Screen(props: BoardProps) {
  const { match, config, assetUrl, playerNames, clockOffset = 0, connected = true, fullscreen, stageMenu } = props;
  const view = match.game as SortingView, visual = parseVisual(config.visual), look = LOOK[visual.look], { tempo } = config.rules as SortingRules;
  const names = view.players.map((p) => playerNames?.[p.seat] ?? `Игрок ${p.seat + 1}`), host = useHost(props), { isHost, command, run, paused } = host;
  const reduced = useReducedMotion(), root = useRef<HTMLElement>(null);
  const [muted, setMuted] = useState(() => { try { return window.localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } });
  const [menu, setMenu] = useState(false), [awake, setAwake] = useState(false), [tab, setTab] = useState(0), [scale, setScale] = useState(1);
  const now = useNow(match, clockOffset, view.phase === "countdown" || view.choiceEndsAt !== null || view.undo !== null);
  const { stage, beats } = useReveal(match, tempo, clockOffset), blocks = view.finale?.blocks.length ?? 0;
  useAwake(match.phase !== "finished");
  const openMenu = useCallback((open: boolean) => { if (stageMenu) setMenu(open); }, [stageMenu]);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open], .stage-drawer")) return;
      if (event.code === "KeyM") openMenu(!menu);
      else if (event.code === "Escape" && menu) setMenu(false);
      else if (event.code === "KeyP" && isHost && (paused || view.phase !== "finale")) run("pause");
      else if (event.code === "ArrowLeft" && isHost && !paused) { const back = backCommand(view, gameNow(match, clockOffset)); if (back) command(back); }
      else if (event.code === "Space" && !target?.closest("button, a")) {
        // Space turns what is over; it never closes a choice.
        if (view.phase === "finale" && blocks > 1) setTab((i) => (i + 1) % blocks);
        else if (isHost && !paused && (view.phase === "reveal" || view.phase === "review")) command("next");
        else return;
        event.preventDefault(); setMenu(false);
      }
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [menu, openMenu, isHost, paused, run, command, view, blocks, match, clockOffset]);
  // A clicked button keeps the focus, and Space would press it again instead of turning the table.
  useEffect(() => {
    const release = (event: MouseEvent) => {
      const button = event.detail > 0 ? (event.target as Element | null)?.closest<HTMLElement>("button") : null;
      if (button && button === document.activeElement && root.current?.contains(button)) button.blur();
    };
    document.addEventListener("click", release);
    return () => document.removeEventListener("click", release);
  }, []);
  // The handle and the pointer show up only while the mouse moves.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let timer = 0;
    const move = () => { setAwake(true); window.clearTimeout(timer); timer = window.setTimeout(() => setAwake(false), IDLE_MS); };
    const size = new ResizeObserver(([entry]) => { const { width, height } = entry!.contentRect; if (width && height) setScale(Math.min(width / 1280, height / 720)); });
    el.addEventListener("pointermove", move); el.addEventListener("pointerdown", move); size.observe(el);
    return () => { window.clearTimeout(timer); el.removeEventListener("pointermove", move); el.removeEventListener("pointerdown", move); size.disconnect(); };
  }, []);
  const { step, revealStartedAt } = view, audible = visual.sound && !muted && !paused && view.phase === "reveal" && view.table !== null;
  useEffect(() => {
    if (audible && revealStartedAt !== null) return playBeats(look, beats, gameNow(match, clockOffset) - revealStartedAt);
    // Starts once per reveal and once after each pause; the clock is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audible, step, look, beats]);
  const toggleSound = () => { const value = !muted; setMuted(value); try { window.localStorage.setItem(MUTE_KEY, value ? "1" : "0"); } catch { /* A private window forgets it. */ } };

  const round = { view, names, look: visual.look, assetUrl }, counter = `Раунд ${view.round} из ${view.totalRounds}`, choosing = view.phase === "choose" || view.phase === "countdown";
  const categories = view.block.mode === "sort" ? view.block.categories : [], legend = choosing && categories.length > 0 && !categories.every((c) => view.title.toLowerCase().includes(c.label.toLowerCase()));
  const [title, right] = view.phase === "reveal" ? revealTitle(view, stage) : view.phase === "finale" ? ["Итоги вечера", ""] : [choosing ? view.title : reviewTitle(view), counter];
  // Controls keep a readable size in a small window; there the menu covers the picture instead of moving it.
  const unit = Math.max(scale, .8), narrow = scale < .55;
  return <Root ref={root} look={visual.look} label="Общий экран игры" className={["srt-screen", menu ? "has-menu" : "", awake ? "is-awake" : "", paused ? "is-paused" : "", narrow ? "is-narrow" : "", fullscreen?.active ? "is-full" : "", config && view.items.some((i) => i.kind === "poster") ? "has-posters" : ""].filter(Boolean).join(" ")}>
    <Backdrop look={visual.look} background={visual.background?.asset} burst={view.phase === "reveal" || view.phase === "countdown"} assetUrl={assetUrl} />
    <div className="srt-fit"><div className="srt-canvas" style={{ width: 1280, height: 720, transform: `translate(-50%, -50%) scale(${scale})` }}>
      <div className={`srt-tv srt-phase-${view.phase}${reduced ? " is-still" : ""}`} key={choosing ? `${view.startedAt}:${view.round}:choose` : stampOf(view)}>
        <header className="srt-head"><h1 style={{ fontSize: headline(title!, visual.look, legend ? 560 : right ? 760 : 1100) }}>{title}</h1>{legend && <ul className="srt-legend">{categories.map((c) => <li key={c.id} style={toneOf(look, c)}><CategoryIcon category={c} size={20} assetUrl={assetUrl} />{c.label}</li>)}</ul>}
          <div className="srt-count">{view.choiceEndsAt !== null && <span className="srt-clock" role="timer">{clock(seconds(view.choiceEndsAt, now))}</span>}<span>{right}</span></div></header>
        {choosing && <TvChoose {...round} />}
        {view.phase === "countdown" && view.countdownEndsAt !== null && <div className="srt-countdown" role="status"><b key={seconds(view.countdownEndsAt, now)}>{Math.min(3, Math.max(1, seconds(view.countdownEndsAt, now)))}</b></div>}
        {view.phase === "reveal" && view.table && <RevealBody {...round} stage={stage} />}
        {view.phase === "review" && view.table && <TvReview {...round} />}
        {view.phase === "finale" && view.finale && <div className="srt-area srt-area-tall"><FinaleView finale={view.finale} look={visual.look} assetUrl={assetUrl} names={names} index={Math.min(tab, Math.max(0, blocks - 1))} onIndex={setTab} /></div>}
        {isHost && !paused && (view.phase === "review" || (view.phase === "finale" && blocks > 1)) && <div className="srt-controls"><span className="srt-hint g-next"><kbd>Пробел</kbd> дальше</span></div>}
      </div>
    </div></div>
    <div className="g-over" style={{ "--u": unit } as CSSProperties}>
      {paused && <div className="g-pause" role="status"><b>Пауза</b>{host.actions.some((a) => a.id === "pause") && <span><kbd>P</kbd> продолжить</span>}</div>}
      <UndoToast view={view} host={host} now={now} />
      {!connected && <p className="g-offline" role="status">Связь прервана, переподключаемся…</p>}
      {stageMenu && <><button type="button" className="g-tab" onClick={() => setMenu(true)}>Меню <kbd>M</kbd></button>
        <SideMenu open={menu} view={view} host={host} muted={visual.sound ? muted : null} onMute={toggleSound} fullscreen={fullscreen} stageMenu={stageMenu} onClose={() => setMenu(false)} /></>}
    </div>
  </Root>;
}
