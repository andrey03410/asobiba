import { LOOK } from "@asobiba/looks";
import type { CSSProperties } from "react";
import type { PublicAnswer, PublicField } from "../../game";
import { Media, Shot, type Shown } from "./media";
import { Chip, Cost, density, Dots, Head, HostBar, hasPictures, Points, seatStyle, Tile, type OptionItem } from "./parts";
import type { Stage } from "./question";
import { longestWord, promptSize, verdictOf } from "./words";

const items = (list: unknown): OptionItem[] => (list ?? []) as OptionItem[];
const value = (a: PublicAnswer, field: PublicField) => a.answers[field.id];

/** Marks on a line: neighbours that would overlap step up. */
export function liftMarks(marks: { at: number; width: number }[], levels = 3): number[] {
  const ends = Array<number>(levels).fill(-Infinity);
  return marks.map(({ at, width }) => { const free = ends.findIndex((end) => end <= at), level = free < 0 ? ends.indexOf(Math.min(...ends)) : free; ends[level] = at + width; return level; });
}
function NumberLine({ field, view, look, names }: Stage & { field: PublicField }) {
  const target = view.solution?.[field.id]?.target, right = typeof target === "number" ? [target, target] : target ? [target.min, target.max] : null;
  const given = view.answers.flatMap((a) => { const n = Number(String(value(a, field) ?? "").replace(",", ".")); return a.text && Number.isFinite(n) ? [{ seat: a.seat, n }] : []; }).sort((a, b) => a.n - b.n);
  const all = [...given.map((g) => g.n), ...(right ?? [])], low = field.min ?? Math.min(...all), high = field.max ?? Math.max(...all), pad = field.min === undefined ? (high - low || 2) * .12 : 0;
  const from = low - pad, to = high + (field.max === undefined ? (high - low || 2) * .12 : 0), at = (n: number) => Math.min(100, Math.max(0, (n - from) / (to - from || 1) * 100));
  const label = (g: { seat: number; n: number }) => given.length > 6 ? String(g.n) : `${names[g.seat]} · ${g.n}`, wide = (g: { seat: number; n: number }) => label(g).length * 2.3, left = (g: { seat: number; n: number }) => at(g.n) + wide(g) > 100, lifts = liftMarks(given.map((g) => ({ at: left(g) ? at(g.n) - wide(g) : at(g.n), width: wide(g) })));
  return <div className="q-res q-a-num"><div className="q-big" data-long={(view.solution?.[field.id]?.text.length ?? 0) > 9 || undefined}>{right ? (right[0] === right[1] ? right[0] : `${right[0]}–${right[1]}`) : "—"}{field.unit && <small>{field.unit}</small>}</div>
    <div className="q-scale is-res"><i />{right && <em style={{ left: `${at(right[0]!)}%`, ...(right[0] !== right[1] ? { width: `${at(right[1]!) - at(right[0]!)}%`, marginLeft: 0 } : {}) }} />}{given.map((g, i) => <u key={g.seat} className={left(g) ? "is-left" : undefined} style={seatStyle(look, g.seat, { left: `${at(g.n)}%`, "--lift": lifts[i] })}>{label(g)}</u>)}{field.min !== undefined && <span>{field.min}</span>}{field.max !== undefined && <span>{field.max}</span>}</div></div>;
}

/** Fields whose right answer is a drawing: words of the reveal have no plate there and go under the question. */
const drawn = (fields: PublicField[]) => fields.length === 1 && ["choice", "multi", "match", "order", "number", "point"].includes(fields[0]!.type);
/** The author's explanation, when the drawing itself has no place for it. */
export const noteOf = (view: Stage["view"], shown: Shown) => drawn(view.fields) && !shown.visual ? shown.texts.at(-1)?.block.text : undefined;
/** What was right, drawn the way it was asked. */
function Result(props: Stage & { shown: Shown; now: number; muted: boolean; paused: boolean; lobbyId?: string; clockOffset: number }) {
  const { view, look, names, assetUrl, shown } = props, one = view.fields.length === 1 ? view.fields[0]! : null, solution = one ? view.solution?.[one.id] : undefined;
  const who = (test: (given: unknown) => boolean, field: PublicField) => <Dots look={look} names={names} seats={view.answers.filter((a) => a.text && test(value(a, field))).map((a) => a.seat)} />;
  const words = shown.texts.at(-1)?.block.text;
  if (one && !shown.visual) {
    if (one.type === "choice" || one.type === "multi") {
      const list = items(one.options), pics = hasPictures(list), right = solution?.correct, d = density(list);
      return <div className={`q-res ${pics ? "q-a-pics" : list.length > 4 || one.type === "multi" ? "q-a-multi" : "q-a-choice"}`} data-d={d} style={{ "--lw": longestWord(list.map((o) => o.text).join(" ")), "--cols": pics ? (list.length > 4 ? 3 : 2) : list.length > 7 ? 2 : 1 } as CSSProperties}>
        {list.map((o, i) => <Tile key={o.id} item={o} index={i} className={right ? (right.includes(o.id) ? "is-ok" : "is-off") : ""} assetUrl={assetUrl} tail={who((v) => (Array.isArray(v) ? v.includes(o.id) : v === o.id), one)} />)}</div>;
    }
    if (one.type === "match" && solution?.pairs) {
      const right = items(one.right);
      return <div className="q-res q-a-pairs" data-d={density([...items(one.left), ...right])}>{items(one.left).map((l, i) => <div key={l.id} className="q-op is-ok" style={{ "--i": i } as CSSProperties}><span>{l.text || `№ ${i + 1}`}</span><i className="q-link" /><span>{right.find((r) => r.id === solution.pairs![l.id])?.text}</span>{who((v) => (v as Record<string, string> | null)?.[l.id] === solution.pairs![l.id], one)}</div>)}</div>;
    }
    if (one.type === "order" && solution?.order) {
      const list = items(one.items);
      return <div className="q-res q-a-rank" data-d={density(list)}>{solution.order.map((id, i) => { const item = list.find((x) => x.id === id) ?? { id, text: id }; return <Tile key={id} item={item} index={i} mark={String(i + 1)} className="is-ok" assetUrl={assetUrl} tail={who((v) => (v as string[] | null)?.[i] === id, one)} />; })}</div>;
    }
    if (one.type === "number") return <NumberLine {...props} field={one} />;
    if (one.type === "point" && one.asset) {
      const aim = solution?.point;
      return <div className="q-res q-a-pt"><div className="q-art"><Shot src={assetUrl(one.asset)}>{aim && <em style={{ left: `${aim.x * 100}%`, top: `${aim.y * 100}%`, width: `${aim.radius * 200}%`, height: `${aim.radius * 200}%` }} />}{view.answers.map((a) => { const p = value(a, one) as { x: number; y: number } | null; return a.text && p ? <u key={a.seat} style={seatStyle(look, a.seat, { left: `${p.x * 100}%`, top: `${p.y * 100}%` })}>{[...names[a.seat]!][0]?.toUpperCase()}</u> : null; })}</Shot></div></div>;
    }
  }
  const text = view.reference || (view.solution ? "" : "Верного ответа нет");
  return <div className={`q-res q-a-text${shown.visual ? "" : " is-alone"}`}>{shown.visual && <Media {...props} />}
    <div className="q-plate"><small>{view.solution && Object.keys(view.solution).length ? "Правильный ответ" : "Ответ"}</small>
      {!one && view.solution && !shown.visual ? <ul>{view.fields.map((f) => <li key={f.id}><span>{f.label}</span><b>{view.solution![f.id]?.text ?? "любое мнение"}</b></li>)}</ul> : <h2 style={{ "--fit": `${Math.round(410 / (longestWord(text) * LOOK[look].em * (LOOK[look].upper ? 1.18 : 1.05)))}px` } as CSSProperties} data-long={text.length > 60 ? "xl" : text.length > 22 ? "l" : text.length > 8 ? "m" : undefined}>{text}</h2>}{words && <p>{words}</p>}</div></div>;
}

export function Rows({ view, look, names, ai }: Pick<Stage, "view" | "look" | "names"> & { ai: boolean }) {
  const n = view.answers.length;
  return <div className="q-rows" data-n={n > 6 ? "crowd" : n > 4 ? "many" : undefined} style={{ "--who": `${Math.round(Math.min(200, Math.max(104, 26 + 24 * LOOK[look].size * LOOK[look].em * Math.max(...view.answers.map((a) => names[a.seat]!.length)))))}px` } as CSSProperties}>{view.answers.map((a, i) => { const v = verdictOf(a, view); return <div key={a.seat} className={`q-row is-${v.mark}`} style={{ "--i": i } as CSSProperties}><Chip look={look} seat={a.seat} name={names[a.seat]!} /><strong>{v.text}</strong><p>{v.by && <b className={`q-by${v.by === "host" ? " q-by-host" : ""}`}>{judgeName(v.by, ai)}</b>}{v.reason}</p><Points mark={v.mark} value={v.points} /></div>; })}</div>;
}
export const judgeName = (by: "ai" | "presenter" | "host", ai: boolean) => by === "host" ? "Хозяин" : by === "ai" || ai ? "ИИ" : "Ведущий";

export function Reveal(props: Stage & { shown: Shown; now: number; muted: boolean; paused: boolean; lobbyId?: string; clockOffset: number; ai: boolean; host: Parameters<typeof HostBar>[0] }) {
  const { view, look, names, ai, host } = props, prompt = view.history.at(-1)?.prompt || view.prompt, note = noteOf(view, props.shown);
  return <div className="qt-tv qt-page q-v-reveal" data-t={view.fields.length > 1 ? "two" : view.fields[0]?.type}>
    <Head view={view}><Cost view={view} /></Head>
    <div className="q-qq"><h1 style={{ "--fs": `${prompt.length > 130 ? 19 : prompt.length > 46 ? 31 : 36}px` } as CSSProperties}>{prompt}</h1>{note && <p className="q-why" data-long={note.length > 150 || undefined}>{note}</p>}</div>
    <Result {...props} /><Rows view={view} look={look} names={names} ai={ai} /><HostBar {...host} />
  </div>;
}
