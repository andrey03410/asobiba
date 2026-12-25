import type { StageFullscreen, StageMenu } from "@asobiba/sdk";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** One command of the host. `hold`: a slip of the finger must not cost a round. */
export interface MenuAction { id: string; text: string; key?: string; hold?: boolean }

const HOLD_MS = 1000;
/** A button that needs a second of holding, by a finger, a mouse or a key. */
export function ActionButton({ action, main, disabled, onRun }: { action: MenuAction; main: boolean; disabled: boolean; onRun: () => void }) {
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

export const GLYPH = {
  full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5", shrink: "M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5", more: "M5 12h.01M12 12h.01M19 12h.01",
  about: "M12 11v6M12 7h.01M21.500 12a9.500 9.500 0 1 1-19 0a9.500 9.500 0 1 1 19 0",
  people: "M12.500 8a3.500 3.500 0 1 1-7 0a3.500 3.500 0 1 1 7 0M2.500 20c0-4 3-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14c2.200.8 3.500 3 3.500 6",
};
export const Pic = ({ id }: { id: keyof typeof GLYPH }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={GLYPH[id]} /></svg>;

/** The side menu of a shared screen: the game puts its commands and lists inside. */
export function MenuShell({ open, title, label, onClose, muted, onMute, fullscreen, stageMenu, children }: { open: boolean; title: string; label: string; onClose: () => void; muted: boolean | null; onMute: () => void; fullscreen?: StageFullscreen; stageMenu?: StageMenu; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  // The panel takes the focus, not its first button: a space pressed next must not run a command.
  useEffect(() => { if (open) ref.current?.focus({ preventScroll: true }); }, [open]);
  const then = (act: () => void) => () => { act(); onClose(); };
  return <aside className="g-menu" ref={ref} tabIndex={-1} inert={!open} aria-label={label}>
    <header><h2>{title}</h2><button type="button" className="g-x" aria-label="Закрыть меню" onClick={onClose}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button></header>
    {children}
    <footer>{muted !== null && <button type="button" aria-pressed={!muted} onClick={onMute}>Звук {muted ? "выключен" : "включён"}</button>}
      {fullscreen?.available && <button type="button" onClick={then(fullscreen.toggle)}>{fullscreen.active ? "Свернуть" : "Во весь экран"}</button>}
      {stageMenu && <><button type="button" onClick={then(stageMenu.openInformation)}>Об игре</button><button type="button" onClick={then(stageMenu.openLobby)}>Лобби</button></>}</footer>
  </aside>;
}
/** No bar of its own: two quiet icons beside the title. In full screen only the faint dots stay. */
export function PhoneSheet({ title, open, onOpen, fullscreen, stageMenu, children }: { title: string; open: boolean; onOpen: (open: boolean) => void; fullscreen?: StageFullscreen; stageMenu: StageMenu; children?: ReactNode }) {
  const then = (act: () => void) => () => { act(); onOpen(false); };
  return <><div className="k-top">{fullscreen?.available && !fullscreen.active && <button type="button" aria-label="Во весь экран" onClick={fullscreen.toggle}><Pic id="full" /></button>}
      <button type="button" className="k-more" aria-label="Меню игры" aria-expanded={open} onClick={() => onOpen(!open)}><Pic id="more" /></button></div>
    <button type="button" className="k-shade" tabIndex={-1} aria-hidden="true" onClick={() => onOpen(false)} />
    <aside className="k-sheet" inert={!open} aria-label="Меню игры"><h2>{title}</h2>
      {children}
      <button type="button" onClick={then(stageMenu.openInformation)}><Pic id="about" />Об игре</button><button type="button" onClick={then(stageMenu.openLobby)}><Pic id="people" />Игроки и лобби</button>
      {fullscreen?.available && <button type="button" onClick={then(fullscreen.toggle)}><Pic id={fullscreen.active ? "shrink" : "full"} />{fullscreen.active ? "Выйти из полного экрана" : "Во весь экран"}</button>}</aside></>;
}
