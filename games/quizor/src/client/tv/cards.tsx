import type { StagePresenter } from "@asobiba/sdk";
import type { LookId } from "@asobiba/looks";
import type { CSSProperties } from "react";
import type { QuizorView } from "../../game";
import { Cost, Face, Head, HostBar, MarkIcon, Players, seatStyle } from "./parts";
import { plural, points, promptSize, standings } from "./words";

interface Card { view: QuizorView; look: LookId; names: string[]; bar: Parameters<typeof HostBar>[0] }
const TIME = { none: ["Без спешки", "времени хватит всем"], some: ["Время", "есть не у каждого вопроса"], all: ["Время", "у каждого вопроса своё"] } as const;
const titleSize = (text: string) => ({ fontSize: `calc(${text.length < 13 ? 124 : text.length < 20 ? 96 : text.length < 34 ? 70 : 52}px*var(--size))` });

export function Intro({ view, look, names, bar, title }: Card & { title: string }) {
  const o = view.overview, count = view.overall?.count ?? 0, words = view.blocks.filter((b) => b.type === "text").at(-1)?.text, main = `${count} ${plural(count, "вопрос", "вопроса", "вопросов")}`;
  return <div className="qt-tv qt-page q-v-intro"><div className="q-title"><p>{title === view.title ? main : title}</p><h1 style={titleSize(view.title)}>{title === view.title ? title : view.title}</h1>{words && <p className="q-intro">{words}</p>}</div>
    {o && <ul className="q-facts">{title !== view.title && <li><b>{main}</b>в этом вечере</li>}<li><b>{o.values[0] === o.values[1] ? o.values[0] : `${o.values[0]}–${o.values[1]}`}</b>{plural(o.values[1], "очко", "очка", "очков")} за ответ</li><li><b>{o.penalty ? `до −${o.penalty}` : "Без штрафов"}</b>{o.penalty ? "за ошибку" : "ошибаться можно"}</li><li><b>{TIME[o.time][0]}</b>{TIME[o.time][1]}</li></ul>}
    <div className="q-pl" data-many={view.players.length > 5 || undefined}>{view.players.map((p) => <div key={p.seat} className={`q-pp${p.online ? " is-in" : " is-gone"}`} style={seatStyle(look, p.seat)}><span>{names[p.seat]}</span>{p.online ? <MarkIcon mark="ok" /> : <small>нет связи</small>}</div>)}</div><HostBar {...bar} /></div>;
}

export function Scores({ view, look, names, bar, next }: Card & { next: string | null }) {
  const rows = standings(view), top = Math.max(1, rows[0]?.score ?? 1), played = view.phase === "intro" ? view.history.length : view.overall?.number ?? view.history.length, count = view.overall?.count ?? played;
  return <div className="qt-tv qt-page q-v-score"><div className="q-head"><div className="q-qn"><b>Счёт</b><span>после {played} {plural(played, "вопроса", "вопросов", "вопросов")} из {count}</span></div>{next && <div className="q-upnext"><small>Дальше раунд {view.round}</small><b>{next}</b></div>}</div>
    <div className="q-table" data-n={rows.length > 6 ? "crowd" : rows.length > 4 ? "many" : undefined}>{rows.map((r, i) => <div key={r.seat} className="q-lead" style={seatStyle(look, r.seat, { "--w": `${Math.max(0, r.score / top * 100).toFixed(0)}%`, "--i": i })}><b className="q-place">{r.place}</b><span className="q-nm">{names[r.seat]}</span><div className="q-bar"><i /></div><b className="q-sum">{r.score}</b><small>{view.totals ? `верно ${view.totals[r.seat]?.correct ?? 0}` : ""}</small></div>)}</div><HostBar {...bar} /></div>;
}

export function Final({ view, look, names, bar }: Card) {
  const rows = standings(view), winners = rows.filter((r) => r.place === 1), podium = [1, 0, 2].filter((i) => rows[i]), rest = rows.slice(3), best = (key: "correct" | "fastest") => { const top = Math.max(0, ...(view.totals ?? []).map((t) => t[key])); return top ? { names: view.players.filter((p) => view.totals![p.seat]![key] === top).map((p) => names[p.seat]).slice(0, 2).join(" и "), top } : null; };
  const correct = best("correct"), fastest = best("fastest"), solo = rows.length === 1, title = solo ? points(rows[0]!.score) : winners.length > 1 ? "Ничья" : names[winners[0]!.seat]!;
  return <div className={`qt-tv qt-page q-v-final${solo ? " is-solo" : ""}`}><div className="q-title"><p>{solo ? "Ваш результат" : winners.length > 1 ? winners.map((w) => names[w.seat]).join(", ") : "Победа"}</p><h1 style={titleSize(title)}>{title}</h1></div>
    {!solo && <div className="q-pod">{podium.map((i) => { const r = rows[i]!; return <div key={r.seat} className={`q-step q-s${r.place}`} style={seatStyle(look, r.seat, { "--i": i })}><span>{names[r.seat]}</span><div><b>{r.place}</b><em>{r.score}</em></div></div>; })}</div>}
    <ul className="q-facts">{correct && (solo ? <li><b>{correct.top} из {view.overall?.count ?? view.history.length}</b>верных ответов</li> : <li><b>{correct.names}</b>больше всех верных: {correct.top}</li>)}{fastest && !solo && <li><b>{fastest.names}</b>чаще всех отвечает верно первым</li>}{rest.slice(0, 5).map((r) => <li key={r.seat} className="q-rest"><b>{r.place}. {names[r.seat]}</b>{r.score}</li>)}</ul><HostBar {...bar} /></div>;
}

export function Judging({ view, look, names, ai }: { view: QuizorView; look: LookId; names: string[]; ai: boolean }) {
  const pending = new Set(view.judging.map((j) => j.seat)).size;
  return <div className="qt-tv qt-page q-v-judge"><Head view={view}><Cost view={view} /></Head><div className="q-qq"><h1 style={{ "--fs": `${Math.min(36, promptSize(view.prompt))}px` } as CSSProperties}>{view.prompt}</h1></div>
    <div className="q-think"><Face look={look} /><div><h2>{ai ? "ИИ решает" : "Ведущий решает"}</h2><p>{view.settled ? `Точных совпадений: ${view.settled}. ` : ""}{pending ? `Спорных ответов: ${pending}` : ""}</p><div className="q-dotsb"><i /><i /><i /></div></div></div><Players view={view} look={look} names={names} all /></div>;
}

/** The AI is gone: the evening waits for a word of the host. */
export const Lost = ({ look, presenter }: { look: LookId; presenter?: StagePresenter }) => <div className="q-lost" role="alertdialog" aria-label="ИИ-ведущий не отвечает"><div className="q-box"><Face look={look} off /><h2>ИИ-ведущий не отвечает</h2>
  <p>{presenter?.waiting ? "Ждём ИИ. Игра продолжится сама, как только он вернётся." : "Игра на паузе. Ответы и счёт сохранены."}</p>
  {(presenter?.wait || presenter?.algorithm) && <div>{presenter.wait && <button type="button" className="qt-main" disabled={presenter.waiting} onClick={presenter.wait}>{presenter.waiting ? "Ждём…" : "Подождать ИИ"}</button>}{presenter.algorithm && <button type="button" className="q-alt" onClick={presenter.algorithm}>Продолжить с алгоритмом</button>}</div>}</div></div>;
