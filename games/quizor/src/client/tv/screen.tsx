import { Backdrop, Root, useAwake, useNow, useReducedMotion } from "@asobiba/looks/client";
import type { LookId } from "@asobiba/looks";
import type { BoardProps } from "@asobiba/sdk";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { QuizorView } from "../../game";
import { visualSchema } from "../../visual";
import { Preloader } from "../Preloader";
import { Final, Intro, Judging, Lost, Scores } from "./cards";
import { nextText, turnsPage, useHost, useToast } from "./host";
import { shownMedia } from "./media";
import { SideMenu, Toast } from "./menu";
import { lookStyle } from "./palette";
import { useCountdown } from "./parts";
import { Ask } from "./question";
import { Reveal } from "./reveal";
import { playCue } from "./sound";

const MUTE_KEY = "asobiba:quizor-muted", IDLE_MS = 2500;
/** An accidental second press must not turn the page that has only just appeared. */
const GUARD_MS = 700;
export const seatNames = (view: QuizorView, playerNames?: string[]) => view.players.map((p) => playerNames?.[p.seat] || `Игрок ${p.seat + 1}`);
/** The page keeps its place while its own details change; a new page appears anew. */
const pageOf = (view: QuizorView) => `${view.phase === "intro" ? view.roundId : view.questionId}:${["preload", "show", "answer"].includes(view.phase) ? "ask" : view.phase}`;

export function Screen(props: BoardProps) {
  const { match, config, assetUrl, playerNames, clockOffset = 0, connected = true, fullscreen, stageMenu, lobbyId } = props;
  const view = match.game as QuizorView, visual = visualSchema.parse(config.visual), look = visual.look as LookId, names = seatNames(view, playerNames);
  const host = useHost(props), { isHost, run, paused } = host, undo = useToast(view), reduced = useReducedMotion(), root = useRef<HTMLElement>(null);
  const [muted, setMuted] = useState(() => { try { return window.localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } });
  const [menu, setMenu] = useState(false), [awake, setAwake] = useState(false), [scale, setScale] = useState(1);
  const asking = ["preload", "show", "answer"].includes(view.phase), now = useNow(match, clockOffset, asking || view.phase === "reveal", 200);
  const time = useCountdown(view.deadline, view.answering === null ? view.answerOpenedAt ?? null : null, now), page = pageOf(view), arrived = useRef({ page, at: 0 });
  if (arrived.current.page !== page) arrived.current = { page, at: Date.now() };
  useAwake(match.phase !== "finished");
  const openMenu = useCallback((open: boolean) => { if (stageMenu) setMenu(open); }, [stageMenu]);
  const next = useCallback(() => { if (Date.now() - arrived.current.at > GUARD_MS) run("next"); }, [run]);

  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open], .stage-drawer")) return;
      if (event.code === "KeyM") openMenu(!menu);
      else if (event.code === "Escape" && menu) setMenu(false);
      else if (event.code === "KeyP" && isHost && match.phase !== "finished") run("pause");
      else if (event.code === "ArrowLeft" && isHost && !paused && view.undo) run("undo");
      // Space turns what is over; it never closes a question.
      else if (event.code === "Space" && !target?.closest("button, a") && isHost && !paused && turnsPage(view)) { event.preventDefault(); setMenu(false); next(); }
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, [menu, openMenu, isHost, paused, run, next, view, match.phase]);
  // A clicked button keeps the focus, and Space would press it again instead of turning the page.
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
  const cue = view.phase === "reveal" ? (view.answers.some((a) => a.correct) ? "right" : "wrong") : view.phase === "done" ? "win" : view.answering !== null ? "buzz" : asking && view.answerOpenedAt !== null ? "open" : null, low = asking && !paused && time !== null && time.left <= 5 && time.left > 0 ? time.left : 0, first = useRef(true);
  useEffect(() => {
    // Reloading the page in the middle of a question makes no noise.
    if (first.current) { first.current = false; return; }
    if (cue && !muted && !paused) playCue(look, cue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cue, page, view.answering]);
  useEffect(() => { if (low && !muted) playCue(look, "low"); }, [low, muted, look]);
  const toggleSound = () => { const value = !muted; setMuted(value); try { window.localStorage.setItem(MUTE_KEY, value ? "1" : "0"); } catch { /* A private window forgets it. */ } };

  const presenter = stageMenu?.presenter, ai = Boolean(presenter), lost = match.pause?.reason === "presenter-disconnected", shown = shownMedia(view, now);
  const stage = { view, look, names, assetUrl }, player = { shown, now, muted, paused, lobbyId, clockOffset };
  const over = view.phase === "done", go = !isHost || paused ? null : over ? (stageMenu?.playAgain ? { text: "Ещё раз", disabled: host.pending, space: false, run: () => run("playAgain") } : null) : { text: nextText(view), disabled: host.pending, run: next };
  const bar = { look, title: ai ? "ИИ-ведущий" : view.presenterOnline ? "Ведущий" : null, remark: view.remark ?? "", next: go };
  let body;
  if (over) body = <Final {...stage} bar={bar} />;
  else if (view.phase === "intro") body = view.round > 1 && view.history.length ? <Scores {...stage} bar={bar} next={view.title} /> : <Intro {...stage} bar={bar} title={config.title} />;
  else if (view.phase === "judging") body = <Judging {...stage} ai={ai} />;
  else if (view.phase === "reveal") body = <Reveal {...stage} {...player} ai={ai} host={bar} />;
  else if (view.phase === "round-reveal") body = <Scores {...stage} bar={bar} next={null} />;
  else body = <Ask {...stage} {...player} time={time} />;

  // Controls keep a readable size in a small window; there the menu covers the picture instead of moving it.
  const unit = Math.max(scale, .8), narrow = scale < .55;
  return <Root ref={root} prefix="qt" look={look} style={lookStyle(look)} label="Общий экран игры" className={["qt-screen", menu ? "has-menu" : "", awake ? "is-awake" : "", paused ? "is-paused" : "", narrow ? "is-narrow" : "", fullscreen?.active ? "is-full" : ""].filter(Boolean).join(" ")}>
    <Backdrop prefix="qt" look={look} background={visual.background?.asset} burst={view.phase === "intro" || over} assetUrl={assetUrl} />
    <div className="qt-fit"><div className={`qt-canvas${reduced ? "" : " is-enter"}`} key={page} style={{ width: 1280, height: 720, transform: `translate(-50%, -50%) scale(${scale})` }}>{body}</div></div>
    {isHost && view.phase === "preload" && view.questionId && !paused && <Preloader key={view.questionId} files={view.preload ?? []} assetUrl={assetUrl} onReady={() => host.fix({ type: "screen-ready", questionId: view.questionId })} />}
    <div className="g-over" style={{ "--u": unit } as CSSProperties}>
      {lost ? <Lost look={look} presenter={isHost ? presenter : undefined} /> : paused && <div className="g-pause" role="status"><b>Пауза</b>{host.actions.some((a) => a.id === "pause") && <span><kbd>P</kbd> продолжить</span>}</div>}
      <Toast undo={undo} names={names} host={host} />
      {!connected && <p className="g-offline" role="status">Связь прервана, переподключаемся…</p>}
      {stageMenu && <><button type="button" className="g-tab" onClick={() => setMenu(true)}>Меню <kbd>M</kbd></button>
        <SideMenu open={menu} view={view} look={look} names={names} host={host} muted={muted} onMute={toggleSound} fullscreen={fullscreen} stageMenu={stageMenu} onClose={() => setMenu(false)} /></>}
    </div>
  </Root>;
}
