import { ActionButton, MenuShell, PhoneSheet } from "@asobiba/looks/client";
import type { StageFullscreen, StageMenu } from "@asobiba/sdk";
import type { RoundState, SortingView } from "../game";
import { firstOpen, type Host } from "./host";

const STATE: Record<RoundState, string> = { done: "сыгран, открыть таблицу", skipped: "пропущен, вернуть", open: "впереди" };
export function RoundList({ view, disabled, onOpen }: { view: SortingView; disabled: boolean; onOpen: (round: number) => void }) {
  const first = firstOpen(view), many = view.rounds.length > 12;
  return <section className="g-list"><h3>Раунды</h3><div className={`g-rounds${many ? " is-many" : ""}`}>{view.rounds.map((state, i) => {
    const n = i + 1, now = view.phase !== "finale" && n === view.round;
    return <button key={n} type="button" className={now ? "is-now" : `is-${state}`} disabled={disabled || now || (state === "open" && n !== first)} aria-label={`Раунд ${n}: ${now ? "сейчас" : STATE[state]}`} aria-current={now ? "step" : undefined} onClick={() => onOpen(n)}>{n}</button>;
  })}</div><p>{view.rounds.includes("skipped") ? "Зачёркнутый пропущен, нажмите, чтобы вернуть" : view.rounds.includes("done") ? "Сыгранный откроет свою таблицу" : "Сыгранные раунды можно будет открыть снова"}</p></section>;
}

interface MenuProps { open: boolean; view: SortingView; host: Host; muted: boolean | null; onMute: () => void; fullscreen?: StageFullscreen; stageMenu?: StageMenu; onClose: () => void }
export function SideMenu({ view, host, ...shell }: MenuProps) {
  const then = (act: () => void) => () => { act(); shell.onClose(); };
  return <MenuShell {...shell} title={host.isHost ? "Управление" : "Меню"} label={host.isHost ? "Управление партией" : "Меню"}>
    {host.actions.length > 0 && <div className="g-acts">{host.actions.map((a, i) => <ActionButton key={a.id} action={a} main={!i} disabled={host.pending} onRun={then(() => host.run(a.id))} />)}</div>}
    {host.isHost && !host.finished && <RoundList view={view} disabled={host.pending || host.paused} onOpen={(round) => then(() => host.command("goto", { round }))()} />}
  </MenuShell>;
}

export function PhoneMenu({ view, host, ...sheet }: { title: string; view: SortingView; host: Host; open: boolean; onOpen: (open: boolean) => void; fullscreen?: StageFullscreen; stageMenu: StageMenu }) {
  const then = (act: () => void) => () => { act(); sheet.onOpen(false); };
  return <PhoneSheet {...sheet}>
    {host.actions.length > 0 && <div className="g-acts">{host.actions.map((a, i) => <ActionButton key={a.id} action={{ ...a, key: undefined }} main={!i} disabled={host.pending} onRun={then(() => host.run(a.id))} />)}</div>}
    {host.isHost && !host.finished && <RoundList view={view} disabled={host.pending || host.paused} onOpen={(round) => then(() => host.command("goto", { round }))()} />}
  </PhoneSheet>;
}
/** What just happened and the way back. */
export function UndoToast({ view, host, now, phone = false }: { view: SortingView; host: Host; now: number; phone?: boolean }) {
  if (!host.isHost || !view.undo || now >= view.undo.until) return null;
  return <div className="g-toast" role="status"><span>{view.undo.text}</span><button type="button" disabled={host.pending} onClick={() => host.command("undo")}>Вернуть{!phone && <> <kbd>←</kbd></>}</button></div>;
}
