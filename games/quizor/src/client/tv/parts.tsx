import type { LookId } from "@asobiba/looks";
import { useRef, type CSSProperties, type ReactNode } from "react";
import type { QuizorView } from "../../game";
import { hostFace, seatColor } from "./palette";
import { letter, nameOf, signed, type Mark } from "./words";

const PATH: Record<Mark, string> = { ok: "M4.500 12.500l5 5 10-11", no: "M6 6l12 12M18 6L6 18", part: "M4 13.500c2.500-5 5.500-5 8-1.500s5.500 3.500 8-1.500", none: "M6 12h12" };
export const MarkIcon = ({ mark }: { mark: Mark }) => <svg className="q-mk" viewBox="0 0 24 24" aria-hidden="true"><path d={PATH[mark]} /></svg>;
export const seatStyle = (look: LookId, seat: number, more: object = {}) => ({ "--p": seatColor(look, seat), ...more }) as CSSProperties;
export const Chip = ({ look, seat, name }: { look: LookId; seat: number; name: string }) => <span className="q-chip" style={seatStyle(look, seat)}>{name}</span>;
export const Dot = ({ look, seat, name }: { look: LookId; seat: number; name: string }) => <i className="q-dot" style={seatStyle(look, seat)} title={name}>{[...name][0]?.toUpperCase()}</i>;
/** Who chose it. A crowd is shortened to a number. */
export function Dots({ look, seats, names, max = 5 }: { look: LookId; seats: number[]; names: string[]; max?: number }) {
  const shown = seats.length > max ? seats.slice(0, max - 1) : seats;
  return <span className="q-dots">{shown.map((s) => <Dot key={s} look={look} seat={s} name={names[s]!} />)}{seats.length > shown.length && <i className="q-dot q-dot-more">+{seats.length - shown.length}</i>}</span>;
}

/** The whole length of a countdown: nobody sends it, so the first look at a deadline remembers it. */
export function useCountdown(deadline: number | null, openedAt: number | null, now: number) {
  const seen = useRef<{ deadline: number; total: number } | null>(null);
  if (deadline === null) return null;
  if (seen.current?.deadline !== deadline) seen.current = { deadline, total: Math.max(1000, deadline - (openedAt ?? now)) };
  const left = Math.max(0, deadline - now);
  return { left: Math.ceil(left / 1000), share: Math.min(1, left / seen.current.total) };
}
export type Countdown = ReturnType<typeof useCountdown>;
export const Timer = ({ time }: { time: Countdown }) => time ? <div className={`q-tm${time.left <= 5 ? " is-low" : ""}`} role="timer" style={{ "--k": time.share.toFixed(3) } as CSSProperties}><i /><b>{time.left}</b></div> : <div className="q-tm-no">Без времени</div>;
export const Cost = ({ view }: { view: QuizorView }) => view.stakes ? <div className="q-cost"><b>+{view.stakes.value}</b><span>{view.stakes.penalty ? `−${view.stakes.penalty} за ошибку` : "без штрафа"}</span></div> : null;
export const Head = ({ view, children }: { view: QuizorView; children?: ReactNode }) => <div className="q-head"><div className="q-qn"><b>Вопрос {view.overall?.number ?? view.questionNumber}</b><span>из {view.overall?.count ?? view.questionCount}</span></div>{children}</div>;

export function Players({ view, look, names, all = false }: { view: QuizorView; look: LookId; names: string[]; all?: boolean }) {
  const buzz = view.mode === "buzz" && view.phase !== "judging", many = view.players.length > 5;
  return <div className="q-pl" data-many={many || undefined}>{view.players.map((p) => {
    const answered = view.submitted.includes(p.seat), holds = view.answering === p.seat, inside = all || (buzz ? holds : answered);
    const note = !p.online ? "нет связи" : inside && !buzz ? "" : all ? "" : buzz ? (holds ? "отвечает" : answered ? "мимо" : "") : view.answerOpenedAt === null ? "" : "думает";
    return <div key={p.seat} className={`q-pp${inside ? " is-in" : ""}${p.online ? "" : " is-gone"}`} style={seatStyle(look, p.seat)}><span>{names[p.seat]}</span>{note ? !many && <small>{note}</small> : inside && <MarkIcon mark="ok" />}{p.score !== null && <b>{p.score}</b>}</div>;
  })}</div>;
}

export const Face = ({ look, off = false }: { look: LookId; off?: boolean }) => <div className={`q-face${off ? " is-off" : ""}`}><img src={hostFace(look)} alt="" /></div>;
/** The words of the presenter and the only button of the screen. */
export function HostBar({ look, title, remark, next }: { look: LookId; title: string | null; remark: string; next?: { text: string; disabled: boolean; space?: boolean; run(): void } | null }) {
  const words = title && remark;
  return <div className={`q-host${words ? "" : " is-bare"}`}>{words && <><Face look={look} /><div className="q-bub" role="status"><small>{title}</small><p className={remark.length > 105 ? "is-long" : undefined}>{remark}</p></div></>}
    {next && <button type="button" className="qt-main" disabled={next.disabled} onClick={next.run}>{next.text}{next.space !== false && <kbd>Пробел</kbd>}</button>}</div>;
}

export interface OptionItem { id: string; text: string; asset?: string; media?: "image" | "audio" }
export const hasPictures = (items: OptionItem[] | undefined) => Boolean(items?.some((o) => o.asset && o.media !== "audio"));
export const Picture = ({ item, assetUrl }: { item: OptionItem; assetUrl(id: string): string }) => item.asset && item.media !== "audio" ? <div className="q-pic"><img src={assetUrl(item.asset)} alt="" /></div> : null;
/** A sound among the options plays by a press, never by itself. */
export function Listen({ item, assetUrl }: { item: OptionItem; assetUrl(id: string): string }) {
  const audio = useRef<HTMLAudioElement>(null);
  if (!item.asset || item.media !== "audio") return null;
  return <><span className="q-listen" role="button" tabIndex={0} aria-label="Послушать" onClick={(e) => { e.stopPropagation(); e.preventDefault(); const a = audio.current; if (!a) return; if (a.paused) { a.currentTime = 0; void a.play().catch(() => {}); } else a.pause(); }}>♫</span><audio ref={audio} src={assetUrl(item.asset)} preload="metadata" /></>;
}
/** A tile of the screen: a letter, a picture and words. */
export function Tile({ item, index, mark, className = "", tail, assetUrl }: { item: OptionItem; index: number; mark?: string; className?: string; tail?: ReactNode; assetUrl(id: string): string }) {
  return <div className={`q-op ${className}`} style={{ "--i": index } as CSSProperties}><b className="q-lt">{mark ?? letter(index)}</b><Picture item={item} assetUrl={assetUrl} /><Listen item={item} assetUrl={assetUrl} />{(item.text || !item.asset || item.media === "audio") && <span>{nameOf(item, index)}</span>}{tail}</div>;
}
/** Long options and crowds of them get smaller letters and more columns. */
export function density(items: OptionItem[]): "s" | "m" | "l" | "xl" {
  const longest = Math.max(0, ...items.map((i) => i.text.length)), n = items.length;
  return n > 12 || longest > 90 ? "xl" : n > 8 || longest > 55 ? "l" : n > 6 || longest > 30 ? "m" : "s";
}
export const Points = ({ mark, value }: { mark: Mark; value: number }) => <div className="q-pts"><MarkIcon mark={mark} /><b>{signed(value)}</b></div>;
