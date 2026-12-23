import type { StageFullscreen, StageMenu } from "@asobiba/sdk";
import { useEffect, useRef, useState } from "react";
import type { RoundState, SortingView } from "../game";
import { firstOpen, type Host, type HostAction } from "./host";

const HOLD_MS = 1000;
/** A button that needs a second of holding, by a finger, a mouse or a key. */
export function ActionButton({ action, main, disabled, onRun }: { action: HostAction; main: boolean; disabled: boolean; onRun: () => void }) {
  const timer = useRef(0), [pressing, setPressing] = useState(false), [hint, setHint] = useState("удерживайте секунду");
  const release = () => { window.clearTimeout(timer.current); timer.current = 0; setPressing(false); };
  useEffect(() => release, []);
  useEffect(() => { if (disabled) release(); }, [disabled]);
  const className = `g-act${main ? " is-main" : ""}${pressing ? " is-pressing" : ""}`;
  if (!action.hold) return <button type="button" className={className} disabled={disabled} onClick={onRun}><span>{action.text}</span>{action.key && <kbd>{action.key}</kbd>}</button>;
  const press = () => { if (disabled || timer.current) return; setPressing(true); timer.current = window.setTimeout(() => { release(); onRun(); }, HOLD_MS); };
  const early = () => { if (timer.current) setHint("не отпускайте целую секунду"); release(); };
  return <button type="button" className={className} data-hold="" disabled={disabled} onPointerDown={(e) => { if (e.button === 0) press(); }} onPointerUp={early} onPointerLeave={early} onPointerCancel={release} onBlur={release} onContextMenu={(e) => e.preventDefault()}
    onKeyDown={(e) => { if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); if (!e.repeat) press(); } }} onKeyUp={early}><span>{action.text}</span><small>{hint}</small></button>;
}

const STATE: Record<RoundState, string> = { done: "сыгран, открыть таблицу", skipped: "пропущен, вернуть", open: "впереди" };
export function RoundList({ view, disabled, onOpen }: { view: SortingView; disabled: boolean; onOpen: (round: number) => void }) {
  const first = firstOpen(view), many = view.rounds.length > 12;
  return <section className="g-list"><h3>Раунды</h3><div className={`g-rounds${many ? " is-many" : ""}`}>{view.rounds.map((state, i) => {
    const n = i + 1, now = view.phase !== "finale" && n === view.round;
    return <button key={n} type="button" className={now ? "is-now" : `is-${state}`} disabled={disabled || now || (state === "open" && n !== first)} aria-label={`Раунд ${n}: ${now ? "сейчас" : STATE[state]}`} aria-current={now ? "step" : undefined} onClick={() => onOpen(n)}>{n}</button>;
  })}</div><p>{view.rounds.includes("skipped") ? "Зачёркнутый пропущен, нажмите, чтобы вернуть" : view.rounds.includes("done") ? "Сыгранный откроет свою таблицу" : "Сыгранные раунды можно будет открыть снова"}</p></section>;
}

interface MenuProps { open: boolean; view: SortingView; host: Host; muted: boolean | null; onMute: () => void; fullscreen?: StageFullscreen; stageMenu?: StageMenu; onClose: () => void }
export function SideMenu({ open, view, host, muted, onMute, fullscreen, stageMenu, onClose }: MenuProps) {
  const ref = useRef<HTMLElement>(null);
  // The panel takes the focus, not its first button: a space pressed next must not close the choice.
  useEffect(() => { if (open) ref.current?.focus({ preventScroll: true }); }, [open]);
  const then = (act: () => void) => () => { act(); onClose(); };
  return <aside className="g-menu" ref={ref} tabIndex={-1} inert={!open} aria-label={host.isHost ? "Управление партией" : "Меню"}>
    <header><h2>{host.isHost ? "Управление" : "Меню"}</h2><button type="button" className="g-x" aria-label="Закрыть меню" onClick={onClose}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></header>
    {host.actions.length > 0 && <div className="g-acts">{host.actions.map((a, i) => <ActionButton key={a.id} action={a} main={!i} disabled={host.pending} onRun={then(() => host.run(a.id))} />)}</div>}
    {host.isHost && !host.finished && <RoundList view={view} disabled={host.pending || host.paused} onOpen={(round) => then(() => host.command("goto", { round }))()} />}
    <footer>{muted !== null && <button type="button" aria-pressed={!muted} onClick={onMute}>Звук {muted ? "выключен" : "включён"}</button>}
      {fullscreen?.available && <button type="button" onClick={then(fullscreen.toggle)}>{fullscreen.active ? "Свернуть" : "Во весь экран"}</button>}
      {stageMenu && <><button type="button" onClick={then(stageMenu.openInformation)}>Об игре</button><button type="button" onClick={then(stageMenu.openLobby)}>Лобби</button></>}</footer>
  </aside>;
}

const GLYPH = {
  full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", shrink: "M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5", more: "M5 12h.01M12 12h.01M19 12h.01",
  about: "M12 11v6M12 7h.01M21.500 12a9.500 9.500 0 1 1-19 0a9.500 9.500 0 1 1 19 0",
  people: "M12.500 8a3.500 3.500 0 1 1-7 0a3.500 3.500 0 1 1 7 0M2.500 20c0-4 3-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14c2.200.8 3.500 3 3.500 6",
};
const Pic = ({ id }: { id: keyof typeof GLYPH }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={GLYPH[id]} /></svg>;
/** No bar of its own: two quiet icons beside the round title. In full screen only the faint dots stay. */
export function PhoneMenu({ title, view, host, open, onOpen, fullscreen, stageMenu }: { title: string; view: SortingView; host: Host; open: boolean; onOpen: (open: boolean) => void; fullscreen?: StageFullscreen; stageMenu: StageMenu }) {
  const then = (act: () => void) => () => { act(); onOpen(false); };
  return <><div className="k-top">{fullscreen?.available && !fullscreen.active && <button type="button" aria-label="Во весь экран" onClick={fullscreen.toggle}><Pic id="full" /></button>}
      <button type="button" className="k-more" aria-label="Меню игры" aria-expanded={open} onClick={() => onOpen(!open)}><Pic id="more" /></button></div>
    <button type="button" className="k-shade" tabIndex={-1} aria-hidden="true" onClick={() => onOpen(false)} />
    <aside className="k-sheet" inert={!open} aria-label="Меню игры"><h2>{title}</h2>
      {host.actions.length > 0 && <div className="g-acts">{host.actions.map((a, i) => <ActionButton key={a.id} action={{ ...a, key: undefined }} main={!i} disabled={host.pending} onRun={then(() => host.run(a.id))} />)}</div>}
      {host.isHost && !host.finished && <RoundList view={view} disabled={host.pending || host.paused} onOpen={(round) => then(() => host.command("goto", { round }))()} />}
      <button type="button" onClick={then(stageMenu.openInformation)}><Pic id="about" />Об игре</button><button type="button" onClick={then(stageMenu.openLobby)}><Pic id="people" />Игроки и лобби</button>
      {fullscreen?.available && <button type="button" onClick={then(fullscreen.toggle)}><Pic id={fullscreen.active ? "shrink" : "full"} />{fullscreen.active ? "Выйти из полного экрана" : "Во весь экран"}</button>}</aside></>;
}
/** What just happened and the way back. */
export function UndoToast({ view, host, now, phone = false }: { view: SortingView; host: Host; now: number; phone?: boolean }) {
  if (!host.isHost || !view.undo || now >= view.undo.until) return null;
  return <div className="g-toast" role="status"><span>{view.undo.text}</span><button type="button" disabled={host.pending} onClick={() => host.command("undo")}>Вернуть{!phone && <> <kbd>←</kbd></>}</button></div>;
}
