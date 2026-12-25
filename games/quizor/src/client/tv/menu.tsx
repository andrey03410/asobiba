import type { LookId } from "@asobiba/looks";
import { ActionButton, MenuShell, PhoneSheet } from "@asobiba/looks/client";
import type { StageFullscreen, StageMenu } from "@asobiba/sdk";
import { useEffect, useState } from "react";
import type { HistoryEntry, QuizorView } from "../../game";
import type { Host } from "./host";
import { Chip } from "./parts";
import { signed } from "./words";

const GRADES = [["correct", "Верно"], ["partial", "Частично"], ["miss", "Мимо"]] as const;
interface Props { view: QuizorView; look: LookId; names: string[]; host: Host }

/** The decisions of one question: any of them can be changed long after. */
function Decisions({ entry, number, look, names, host }: Omit<Props, "view"> & { entry: HistoryEntry; number: number }) {
  return <section className="q-fix"><h3>Решения по вопросу {number}</h3>{entry.answers.map((a) => {
    const now = a.correct ? "correct" : a.points > 0 ? "partial" : "miss";
    return <div key={a.seat} className="q-fx"><div><Chip look={look} seat={a.seat} name={names[a.seat]!} /><em title={a.text}>{a.text || "нет ответа"}</em><b>{signed(a.points)}</b></div>
      <div className="q-seg" role="group" aria-label={`Оценка: ${names[a.seat]}`}>{GRADES.map(([grade, text]) => <button key={grade} type="button" aria-pressed={now === grade} className={now === grade ? "is-on" : undefined} disabled={host.pending || host.paused || host.finished} onClick={() => host.fix({ type: "regrade", questionId: entry.questionId, seat: a.seat, grade })}>{text}</button>)}</div></div>;
  })}</section>;
}
const Scores = ({ view, look, names, host }: Props) => <section className="q-fix"><h3>Очки</h3>{view.players.map((p) => <div key={p.seat} className="q-fx q-pt"><div><Chip look={look} seat={p.seat} name={names[p.seat]!} /><b>{p.score ?? "—"}</b></div>
  <div className="q-seg">{[-100, 100].map((delta) => <button key={delta} type="button" aria-label={`${names[p.seat]}: ${signed(delta)}`} disabled={host.pending || host.paused || host.finished} onClick={() => host.fix({ type: "adjust-score", seat: p.seat, delta })}>{signed(delta)}</button>)}</div></div>)}</section>;

export function HostTools({ view, look, names, host, onDone }: Props & { onDone: () => void }) {
  const last = view.history.at(-1), [past, setPast] = useState<string | null>(null), entry = view.history.find((h) => h.questionId === past) ?? (view.phase === "reveal" || view.phase === "done" ? last : undefined);
  useEffect(() => setPast(null), [view.step]);
  if (!host.isHost) return null;
  return <><div className="g-acts">{host.actions.map((a, i) => <ActionButton key={a.id} action={a} main={!i} disabled={host.pending} onRun={() => { host.run(a.id); if (a.id !== "more-time") onDone(); }} />)}
      {view.undo && !host.paused && <button type="button" className="g-act" disabled={host.pending} onClick={() => host.run("undo")}><span>Вернуть: {view.undo.text}</span><kbd>←</kbd></button>}</div>
    {!host.paused && <>{entry && <Decisions entry={entry} number={view.history.indexOf(entry) + 1} look={look} names={names} host={host} />}
      <Scores view={view} look={look} names={names} host={host} />
      {view.history.length > 0 && <section className="g-list"><h3>Прошлые вопросы</h3><div className={`g-rounds${view.history.length > 12 ? " is-many" : ""}`}>{view.history.map((h, i) => <button key={h.questionId} type="button" className={h === entry ? "is-now" : undefined} aria-pressed={h === entry} aria-label={`Вопрос ${i + 1}: решения`} onClick={() => setPast(h.questionId)}>{i + 1}</button>)}</div></section>}</>}</>;
}

export const SideMenu = ({ open, muted, onMute, fullscreen, stageMenu, onClose, ...tools }: Props & { open: boolean; muted: boolean; onMute: () => void; fullscreen?: StageFullscreen; stageMenu?: StageMenu; onClose: () => void }) =>
  <MenuShell open={open} title={tools.host.isHost ? "Управление" : "Меню"} label={tools.host.isHost ? "Управление партией" : "Меню"} muted={muted} onMute={onMute} fullscreen={fullscreen} stageMenu={stageMenu} onClose={onClose}><HostTools {...tools} onDone={onClose} /></MenuShell>;
export const PhoneMenu = ({ title, open, onOpen, fullscreen, stageMenu, ...tools }: Props & { title: string; open: boolean; onOpen: (open: boolean) => void; fullscreen?: StageFullscreen; stageMenu: StageMenu }) =>
  <PhoneSheet title={title} open={open} onOpen={onOpen} fullscreen={fullscreen} stageMenu={stageMenu}><HostTools {...tools} onDone={() => onOpen(false)} /></PhoneSheet>;

export function Toast({ undo, names, host, phone = false }: { undo: QuizorView["undo"]; names: string[]; host: Host; phone?: boolean }) {
  if (!undo || !host.isHost || host.paused) return null;
  return <div className="g-toast" role="status"><span>{names[undo.seat]}: {undo.text}</span><button type="button" disabled={host.pending} onClick={() => host.run("undo")}>Вернуть{!phone && <> <kbd>←</kbd></>}</button></div>;
}
