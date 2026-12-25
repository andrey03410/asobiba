import type { LookId } from "@asobiba/looks";
import type { CSSProperties } from "react";
import type { PublicField, QuizorView } from "../../game";
import { Media, Shot, type Shown } from "./media";
import { Chip, Cost, density, hasPictures, Head, Players, Tile, Timer, type Countdown, type OptionItem } from "./parts";
import { longestWord, promptSize } from "./words";

export interface Stage { view: QuizorView; look: LookId; names: string[]; assetUrl(id: string): string }
const items = (list: unknown): OptionItem[] => (list ?? []) as OptionItem[];

/** The options of one field as the screen shows them before the answers are in. */
export function Answers({ field, assetUrl }: { field: PublicField; assetUrl(id: string): string }) {
  if (field.type === "choice" || field.type === "multi") {
    const list = items(field.options), n = list.length, d = density(list);
    if (hasPictures(list)) return <div className="q-ans q-a-pics" data-d={d} style={{ "--cols": n < 5 ? n : n < 7 ? 3 : n < 9 ? 4 : n < 11 ? 5 : 6 } as CSSProperties}>{list.map((o, i) => <Tile key={o.id} item={o} index={i} assetUrl={assetUrl} />)}</div>;
    return <div className={`q-ans ${n > 4 || field.type === "multi" ? "q-a-multi" : "q-a-choice"}`} data-d={d} style={n > 8 ? { "--cols": n > 15 ? 4 : 3 } as CSSProperties : undefined}>{list.map((o, i) => <Tile key={o.id} item={o} index={i} assetUrl={assetUrl} />)}</div>;
  }
  if (field.type === "match") {
    const left = items(field.left), right = items(field.right), d = density([...left, ...right]);
    return <div className="q-ans q-a-match" data-d={d} data-n={Math.max(left.length, right.length) > 5 ? "many" : undefined}><div>{left.map((o, i) => <Tile key={o.id} item={o} index={i} mark={String(i + 1)} assetUrl={assetUrl} />)}</div><div>{right.map((o, i) => <Tile key={o.id} item={o} index={i} assetUrl={assetUrl} />)}</div></div>;
  }
  if (field.type === "order") {
    const list = items(field.items), n = list.length;
    return <div className="q-ans q-a-order" data-d={density(list)} data-rows={n > 5 ? 2 : 1} style={{ "--cols": n < 6 ? n : Math.ceil(n / 2) } as CSSProperties}>{list.map((o, i) => <Tile key={o.id} item={o} index={i} mark="?" assetUrl={assetUrl} />)}</div>;
  }
  if (field.type === "number") return <div className="q-ans q-a-number"><div className="q-big">?</div>{field.min !== undefined && field.max !== undefined ? <div className="q-scale"><i /><span>{field.min}</span><span>{field.max}</span></div> : field.unit && <p className="q-unit">{field.unit}</p>}</div>;
  return null;
}
const drawn = (field: PublicField) => ["choice", "multi", "match", "order", "number"].includes(field.type);

export function Ask({ view, look, names, assetUrl, shown, time, now, muted, paused, lobbyId, clockOffset }: Stage & { shown: Shown; time: Countdown; now: number; muted: boolean; paused: boolean; lobbyId?: string; clockOffset: number }) {
  const one = view.fields.length === 1 ? view.fields[0]! : null, options = items(one?.options), buzz = view.mode === "buzz";
  const point = one?.type === "point" && one.asset ? one.asset : null, media = point !== null || shown.visual;
  const beside = media && one?.type === "choice" && !hasPictures(options) && options.length <= 4 && density(options) !== "xl", press = buzz && !media && (!one || !drawn(one)) && view.fields.length > 0;
  const mode = beside ? "both" : media ? "media" : press || (one && drawn(one)) ? "ans" : "solo";
  // Before the options open, the words of the question stand alone or beside its media.
  const words = shown.texts.at(-1)?.block.text, title = view.prompt || words || (view.phase === "preload" ? "Готовим вопрос" : "Внимание на экран");
  const labels = !one && view.fields.length ? view.fields.map((f) => f.label || "Ответ").join(" · ") : "";
  const sub = view.prompt && words ? words : labels || (one && ["text", "list", "point"].includes(one.type) && one.label !== title && one.label !== "Ответ" ? one.label : "");
  const who = view.answering !== null && !press;
  return <div className={`qt-tv qt-page q-v-ask${sub || who ? "" : " is-plain"}`} data-m={mode} data-t={press ? "buzz" : point ? "point" : one?.type ?? "text"}>
    <Head view={view}><Cost view={view} />{view.answerOpenedAt !== null || view.phase === "show" ? <Timer time={time} /> : null}</Head>
    <div className="q-qq"><h1 style={{ "--fs": `${Math.round(promptSize(title) * (mode === "solo" ? 1.35 : 1))}px`, "--lw": longestWord(title) } as CSSProperties} data-long={title.length > 130 || undefined}>{title}</h1>
      {who ? <p className="q-now"><Chip look={look} seat={view.answering!} name={names[view.answering!]!} /> отвечает</p> : sub && <p>{sub}</p>}</div>
    {point ? <div className="q-med q-med-image"><div className="q-art"><Shot src={assetUrl(point)} /></div></div> : media && <Media shown={shown} view={view} now={now} muted={muted} paused={paused} assetUrl={assetUrl} lobbyId={lobbyId} clockOffset={clockOffset} />}
    {press ? <div className="q-ans q-a-buzz">{view.answering !== null ? <div className="q-who"><Chip look={look} seat={view.answering} name={names[view.answering]!} /><p>отвечает первым</p></div> : <div className="q-bz"><i /><i /><b>{view.answerOpenedAt === null ? "Готовьтесь" : "Жмите!"}</b></div>}</div>
      : one && (mode === "ans" || mode === "both") && <Answers field={one} assetUrl={assetUrl} />}
    <Players view={view} look={look} names={names} />
  </div>;
}
