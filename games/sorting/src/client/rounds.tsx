import type { CSSProperties } from "react";
import { commonTop, LINE_NAMES, LINES, sharedOf, taken, votesOf, winnersOf, type Choice, type Placement } from "../choices";
import { pointsText, votesText, type PublicItem } from "../finale";
import type { PublicBlock, SortingView } from "../game";
import { heroes, type LookId } from "../rules";
import type { Stage } from "./clock";
import { categoryVerdict, verdict } from "./layout";
import { LOOK } from "./looks";
import { buildTitle, CategoryIcon, Chip, fitSize, Glyph, itemNoun, PortraitCard, seatStyle, shortName, Thumb, Tile, toneOf } from "./parts";
import { BuildTable, ResultTable, type Common } from "./Results";

/** Everything a round shows to a whole room: choice, reveal and talk. A phone gets the same parts in its own proportions. */
export interface RoundProps extends Common { view: SortingView }
type SortPublic = Extract<PublicBlock, { mode: "sort" }>;
type PickPublic = Extract<PublicBlock, { mode: "pick" }>;
const css = (vars: Record<string, string | number>) => vars as CSSProperties;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const idsOf = (view: SortingView) => view.items.map((i) => i.id);
const find = (view: SortingView, id: string) => view.items.find((i) => i.id === id)!;
/** More than three people share the room a name used to have. */
const crowd = (names: string[]) => names.length > 5 ? " is-crowd" : names.length > 3 ? " is-many" : "";
const Seats = ({ seats, names, look }: { seats: number[]; names: string[]; look: LookId }) => <span className="k-votes">{seats.map((s) => <Chip key={s} seat={s} names={names} look={look} />)}</span>;
const list = (items: PublicItem[], max = 3) => items.length <= max ? items.map(shortName).join(", ") : `${items.slice(0, max).map(shortName).join(", ")} и ещё ${items.length - max}`;

export function ReadyList({ view, names }: Pick<RoundProps, "view" | "names">) {
  return <ul className={`srt-ready${names.length > 5 ? " srt-many" : ""}`} aria-label="Кто готов">{view.players.map((p) => <li key={p.seat} className={p.ready ? "is-ready" : p.online ? undefined : "is-away"}>
    {p.ready ? <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12.5l4.500 4.500L19 7.500" /></svg> : p.online ? <svg aria-hidden="true" viewBox="0 0 24 24" className="srt-dots"><circle cx="5" cy="12" r="2.400" /><circle cx="12" cy="12" r="2.400" /><circle cx="19" cy="12" r="2.400" /></svg> : null}
    <span>{names[p.seat]}</span><small>{p.ready ? "готов" : p.online ? "думает" : "не в сети"}</small></li>)}</ul>;
}

// ---------- The grid of nine ----------
const W = 716, H = 586;
/** Lines over the grid. Equal choices run side by side. */
export function LineArt({ lines, only, draw, dim, names, look, phone = false, plain = false }: { lines: (number | null)[]; only: number[]; draw?: number | null; dim?: boolean; names: string[]; look: LookId; phone?: boolean; /** Inside the static preview: no stylesheet, no box of its own. */ plain?: boolean }) {
  const w = phone ? 358 : W, h = phone ? 392 : H, l = LOOK[look];
  const at = (i: number) => [(i % 3 + .5) * w / 3, (Math.floor(i / 3) + .58) * h / 3] as const;
  const art = only.map((s) => {
    const line = lines[s];
    if (line == null) return null;
    const same = lines.flatMap((x, k) => x === line ? [k] : []), r = (phone ? 10 : 17) * Math.min(1, 3.4 / same.length), shift = (same.indexOf(s) - (same.length - 1) / 2) * r * 1.5;
    const [a, , c] = LINES[line]!, [x1, y1] = at(a), [x2, y2] = at(c), len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, over = (phone ? 10 : 17) * 2.6;
    const px = x1 - ux * over - uy * shift, py = y1 - uy * over + ux * shift, d = `M${px} ${py}L${x2 + ux * over - uy * shift} ${y2 + uy * over + ux * shift}`, color = l.seats[s % l.seats.length]!;
    return <g key={s} className={`${dim && draw !== s ? "is-dim" : ""}${draw === s ? " k-draw" : ""}`}><path className="k-halo" pathLength="1" d={d} {...(plain ? { stroke: l.bg, strokeWidth: 15 } : {})} /><path pathLength="1" d={d} stroke={color} /><circle cx={px} cy={py} r={r} fill={color} stroke={l.bg} strokeWidth="3" /><text x={px} y={py} fill={l.onTone} style={plain ? undefined : { fontSize: r * 1.2 }} {...(plain ? { fontSize: r * 1.2, textAnchor: "middle", dy: r * .42, fontFamily: "Manrope", fontWeight: 700 } : {})}>{plain ? s + 1 : [...names[s]!][0]}</text></g>;
  });
  return plain ? <>{art}</> : <svg className="k-lines" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">{art}</svg>;
}
const linesOf = (table: Choice[]) => table.map((c) => c.mode === "line" ? c.line : null);
export function Field({ view, names, look, assetUrl, stage, phone = false }: RoundProps & { stage: Stage | "choose" | "over"; phone?: boolean }) {
  const table = view.table ?? [], lines = linesOf(table), votes = votesOf(idsOf(view), table), voters = lines.filter((l) => l !== null).length;
  const running = stage === "choose" || stage === "over" ? null : stage, over = stage === "over" || running?.verdict === true, seat = running?.seat ?? null, on = seat === null || lines[seat] == null ? [] : LINES[lines[seat]!] as readonly number[];
  return <div className={`k-field${stage !== "choose" ? " is-run" : ""}${over ? " is-over" : ""}`}>
    <div className="k-grid">{view.items.map((item, i) => <Tile key={item.id} item={item} look={look} assetUrl={assetUrl} index={i} className={over && voters ? votes[i]!.seats.length ? "" : "is-lost" : on.includes(i) ? "is-on" : ""} />)}</div>
    {stage !== "choose" && <LineArt lines={lines} only={over ? range(table.length) : running?.open ?? []} draw={over ? null : seat} dim={!over} names={names} look={look} phone={phone} />}
    {over && voters > 1 && votes.map((v, i) => v.seats.length === table.length ? <span key={v.item} className="k-mark" style={css({ "--x": `${(i % 3 + .5) * 33.33}%`, "--y": `${Math.floor(i / 3) * 33.33 + 2}%` })}>Спасли все</span> : null)}
  </div>;
}
export function Took({ view, seat, names, look, assetUrl, open }: RoundProps & { seat: number; open: boolean }) {
  const choice = view.table?.[seat], line = choice?.mode === "line" ? choice.line : null, items = choice ? taken(choice, idsOf(view)).map((id) => find(view, id)) : [];
  return <div className={`k-took k-panel${open ? " is-open" : ""}`}><header><Chip seat={seat} names={names} look={look} /><span>{open ? line === null ? "не успел" : LINE_NAMES[line] : ""}</span></header>
    <div className="k-three">{items.map((item, n) => <figure key={item.id} style={css({ "--i": n })}><Thumb item={item} look={look} assetUrl={assetUrl} /><figcaption>{shortName(item)}</figcaption></figure>)}</div></div>;
}
export function LineSum({ view }: Pick<RoundProps, "view">) {
  const votes = votesOf(idsOf(view), view.table!), n = view.table!.length, all = votes.filter((v) => v.seats.length === n).map((v) => find(view, v.item)), lost = votes.filter((v) => !v.seats.length).map((v) => find(view, v.item));
  if (lost.length === votes.length) return <p className="k-sum">Никто не успел выбрать линию</p>;
  return <p className="k-sum">{all.length > 0 && n > 1 && <>Спасли все: <b>{list(all)}</b><br /></>}{lost.length ? `Не спас никто: ${list(lost)}` : "Спасли каждого!"}</p>;
}
const EIGHT = LINES.map((line, i) => { const c = (n: number) => `${10 + (n % 3) * 15} ${10 + Math.floor(n / 3) * 15}`; return <svg key={i} viewBox="0 0 50 50" aria-hidden="true">{range(9).map((n) => <circle key={n} cx={10 + (n % 3) * 15} cy={10 + Math.floor(n / 3) * 15} r="4" />)}<path d={`M${c(line[0])}L${c(line[2])}`} /></svg>; });

// ---------- Choice ----------
export function TvChoose(props: RoundProps) {
  const { view, names, look, assetUrl } = props, { items, block } = view;
  if (block.mode === "line") return <><Field {...props} stage="choose" /><aside className="k-side"><h2>Трое ваши, шестеро теряются</h2><p>Ряд, столбец или диагональ — восемь вариантов:</p><div className="k-eight">{EIGHT}</div><ReadyList view={view} names={names} /></aside></>;
  return <>{items.length > 6 ? <div className="k-ten">{items.map((item, i) => <article key={item.id} style={css({ "--i": i })}><PortraitCard item={item} look={look} assetUrl={assetUrl} index={i} /><h2>{item.name}</h2></article>)}</div>
    : <div className="srt-cards" data-count={items.length}>{items.map((item, i) => <article key={item.id} className={`srt-card${item.title ? "" : " is-bare"}`} style={css({ "--i": i })}><PortraitCard item={item} look={look} assetUrl={assetUrl} index={i} /><h2>{item.name}</h2>{item.title && <p>{item.title}</p>}</article>)}</div>}
    <div className="srt-bottom"><ReadyList view={view} names={names} /></div></>;
}

// ---------- Reveal ----------
/** The words when the last beat has landed. */
export function pickVerdict(view: SortingView): { text: string; crown: boolean } {
  const table = view.table!, votes = votesOf(idsOf(view), table), voters = table.filter((c) => taken(c, []).length).length, won = winnersOf(votes, voters).map((id) => find(view, id));
  if (!voters) return { text: "Никто не успел", crown: false };
  if (!won.length) return { text: "Все против всех!", crown: false };
  const unanimous = voters > 1 && votes.find((v) => v.item === won[0]!.id)!.seats.length === voters, single = (view.block as PickPublic).pick === 1;
  if (single && unanimous) return { text: "Единогласно!", crown: true };
  if (won.length === 1) return { text: single ? won[0]!.kind === "poster" ? `Победа: «${won[0]!.name}»` : `Побеждает ${shortName(won[0]!)}` : `Чаще всех: ${shortName(won[0]!)}`, crown: true };
  return single ? { text: "Ничья!", crown: false } : { text: won.length === 2 ? `Сошлись: ${list(won)}` : `Сошлись на ${won.length} карточках`, crown: false };
}
const beamAt = (target: number, left: number, n: number) => (((target - left) % n) + n) % n;

function PickReveal({ view, names, look, assetUrl, stage, phone = false }: RoundProps & { stage: Stage; phone?: boolean }) {
  const table = view.table!, ids = idsOf(view), picks = table.map((c) => taken(c, ids).map((id) => ids.indexOf(id))), { seat } = stage;
  const lit = seat === null ? [] : stage.beam === null ? picks[seat]! : [beamAt(picks[seat]![0] ?? seat, stage.beam, ids.length)];
  const won = stage.verdict ? winnersOf(votesOf(ids, table), picks.filter((p) => p.length).length) : [], late = stage.open.filter((s) => !picks[s]!.length), end = pickVerdict(view);
  return <><div className={`k-best${ids.length > 6 ? " is-two" : ""}${won.length ? " is-over" : ""}${crowd(names)}`} data-count={ids.length}>{view.items.map((item, i) => <article key={item.id} className={`k-cand${lit.includes(i) ? " is-lit" : ""}${won.includes(item.id) ? " is-win" : ""}`} style={seat === null ? undefined : seatStyle(look, seat)}>
      <PortraitCard item={item} look={look} assetUrl={assetUrl} index={i} /><h2>{phone ? shortName(item) : item.name}</h2><Seats seats={stage.open.filter((s) => picks[s]!.includes(i))} names={names} look={look} /></article>)}</div>
    {late.length > 0 && !stage.verdict && <p className="k-late-seats">Без выбора: {late.map((s) => names[s]).join(", ")}</p>}
    {stage.verdict && <div className={`k-verdict k-head${end.text.length > 26 ? " is-long" : ""}`}>{end.crown && <Glyph icon="crown" size={phone ? 26 : 48} />}<span>{end.text}</span></div>}</>;
}
function TopReveal({ view, names, look, assetUrl, stage }: RoundProps & { stage: Stage }) {
  const { pick } = view.block as PickPublic, orders = view.table!.map((c) => c.mode === "pick" ? c.order : []);
  const shared = stage.verdict ? sharedOf(idsOf(view), view.table!, pick) : [];
  return <div className={`k-cols${crowd(names)}`} style={css({ "--n": names.length })}>{orders.map((order, s) => <section key={s} style={seatStyle(look, s)}><header><Chip seat={s} names={names} look={look} /></header>{range(pick).map((p) => { const item = order[p] ? find(view, order[p]!) : null;
    return <div key={p} className={`k-slot k-panel${p ? "" : " is-first"}${stage.places.has(`${s}:${p}`) ? " is-open" : ""}${item && shared.includes(item.id) ? " is-common" : ""}`}><b>{p + 1}</b><span className="k-in">{item ? <><Thumb item={item} look={look} assetUrl={assetUrl} /><strong>{item.name}</strong></> : <em>не успел</em>}</span></div>; })}</section>)}</div>;
}
function SortReveal({ view, names, look, assetUrl, stage, phone = false }: RoundProps & { stage: Stage; phone?: boolean }) {
  const { categories } = view.block as SortPublic, item = view.items[stage.item]!, l = LOOK[look], placements = view.table!.map((c): Placement => c.mode === "sort" ? c.placement : {});
  const said = stage.verdict ? verdict(item.id, placements, categories) : null, two = categories.length > 5, longest = categories.map((c) => c.label).reduce((a, b) => b.length > a.length ? b : a);
  // One column of labels for all lanes: as wide as the longest label needs.
  const room = phone ? two ? 64 : 104 : two ? 130 : 232, fit = Math.min(phone ? 22 : two ? 30 : 38, fitSize(longest, room, look, false) / l.size), label = Math.min(room, longest.length * (l.em + .05) * fit * l.size + 4) + (phone ? 30 : two ? 44 : 58);
  return <><div className="k-one-card"><div className="k-late" key={item.id}><PortraitCard item={item} look={look} assetUrl={assetUrl} index={0} /><h2>{item.name}</h2></div>
      {said && <span className="k-stamp k-head" key={`${item.id}!`} style={said.category ? toneOf(l, said.category) : undefined}>{said.text}</span>}</div>
    <div className={`k-lanes${two ? " is-two" : ""}${crowd(names)}`} style={css({ "--label": `${Math.ceil(label)}px`, "--rows": Math.ceil(categories.length / (two ? 2 : 1)) })}>{categories.map((c) => <div key={c.id} className="k-lane k-panel" style={{ ...toneOf(l, c), "--fit": `calc(${fit.toFixed(1)}px * var(--size))` } as CSSProperties}><span className="srt-cat"><CategoryIcon category={c} size={phone ? 22 : two ? 30 : 44} assetUrl={assetUrl} />{c.label}</span><Seats key={item.id} seats={stage.open.filter((s) => placements[s]![item.id] === c.id)} names={names} look={look} /></div>)}</div></>;
}
const placementsOf = (view: SortingView) => view.table!.map((c): Placement => c.mode === "sort" ? c.placement : {});
/** By category: everybody turns over the card they put into the category on the screen. */
function CategoryReveal({ view, names, look, assetUrl, stage }: RoundProps & { stage: Stage }) {
  const category = heroes((view.block as SortPublic).categories)[stage.item]!, placements = placementsOf(view), said = stage.verdict ? categoryVerdict(category.id, placements) : null, count = names.length;
  return <div className={`k-own${count > 4 ? " is-crowd" : ""}`} style={{ ...toneOf(LOOK[look], category), "--n": count, "--cols": count > 4 ? Math.ceil(count / 2) : count } as CSSProperties} key={category.id}>{placements.map((placement, s) => {
      const item = view.items.find((i) => placement[i.id] === category.id), open = stage.open.includes(s);
      return <article key={s} className={`${open ? "is-open" : ""}${item && said?.agreed.includes(item.id) ? " is-agreed" : ""}`} style={css({ "--i": s })}><Chip seat={s} names={names} look={look} />
        <div className="k-turn">{open && item ? <PortraitCard item={item} look={look} assetUrl={assetUrl} index={s} /> : <span className="k-shut k-panel"><CategoryIcon category={category} size={96} assetUrl={assetUrl} /></span>}</div>
        <h2>{open ? item ? item.name : "не успел" : ""}</h2></article>; })}
    {said && <span className="k-stamp k-head">{said.text}</span>}</div>;
}
export function revealTitle(view: SortingView, stage: Stage): [title: string, counter: string] {
  const { block } = view;
  if (block.mode === "sort" && block.reveal === "category") { const all = heroes(block.categories); return [all[stage.item]!.label, `${stage.item + 1} из ${all.length}`]; }
  if (block.mode === "sort") return ["Кто куда положил", `${itemNoun(view.items)} ${stage.item + 1} из ${view.items.length}`];
  if (block.mode === "line") return ["Кто кого забрал", view.title];
  if (!block.ordered || block.pick === 1) return ["Кого выбрали", view.title];
  const ids = idsOf(view), common = sharedOf(ids, view.table!, block.pick).length;
  return ["У кого какой топ", !stage.verdict || !common ? view.title : block.pick < ids.length ? `В топе у всех: ${common}` : common === ids.length ? "Топы совпали!" : `Совпало мест: ${common}`];
}
export function RevealBody(props: RoundProps & { stage: Stage; phone?: boolean }) {
  const { view, stage, phone, names } = props, { block } = view;
  if (block.mode === "sort") return block.reveal === "category" ? <CategoryReveal {...props} /> : <SortReveal {...props} />;
  if (block.mode === "pick") return block.ordered && block.pick > 1 ? <TopReveal {...props} /> : <PickReveal {...props} />;
  const field = <Field {...props} />;
  return <>{phone ? <div className="k-mini">{field}</div> : field}<aside className={`k-side${crowd(names)}`}>{names.map((_, s) => <Took key={s} {...props} seat={s} open={stage.open.includes(s)} />)}{stage.verdict && names.length > 3 && !phone && <LineSum view={view} />}</aside></>;
}

// ---------- Talk ----------
function PickReview({ view, names, look, assetUrl }: RoundProps) {
  const ids = idsOf(view), table = view.table!, votes = votesOf(ids, table).map((v) => ({ ...v, item: find(view, v.item) })), voters = table.filter((c) => taken(c, ids).length).length;
  const won = winnersOf(votesOf(ids, table), voters), shown = votes.filter((v) => v.seats.length).sort((a, b) => b.seats.length - a.seats.length), none = votes.filter((v) => !v.seats.length);
  const hero = (won.length ? shown.filter((v) => won.includes(v.item.id)) : shown).slice(0, 4), single = won.length === 1, late = table.flatMap((c, s) => taken(c, ids).length ? [] : [s]);
  if (!shown.length) return <div className="k-duo k-late"><p className="srt-nothing k-head">Никто не успел</p></div>;
  return <div className="k-duo k-late"><div className={`k-hero${hero.length > 1 ? " is-many" : ""}`}>{hero.map((v, i) => <div key={v.item.id}><PortraitCard item={v.item} look={look} assetUrl={assetUrl} index={i} /></div>)}
      {single ? <><h2>{hero[0]!.item.name}</h2><p><Glyph icon="crown" size={28} />{votesText(hero[0]!.seats.length)} из {table.length}</p></> : <h2>{voters === 1 ? "Выбор сделан" : won.length ? (view.block as PickPublic).pick === 1 ? "Ничья" : "Чаще всех" : "Все против всех"}</h2>}{won.length > hero.length && <p>и ещё {won.length - hero.length}</p>}</div>
    <div className={crowd(names).trim()}><ul className={`k-rows${shown.length > 4 ? " is-dense" : ""}`}>{shown.map((v) => <li key={v.item.id} className="k-panel"><Thumb item={v.item} look={look} assetUrl={assetUrl} /><strong>{v.item.name}</strong><Seats seats={v.seats} names={names} look={look} /></li>)}</ul>
      {none.length > 0 && <p className="k-none">Без голосов {none.map((v) => <Thumb key={v.item.id} item={v.item} look={look} assetUrl={assetUrl} />)}</p>}{late.length > 0 && <p className="k-none">Не успели: {late.map((s) => names[s]).join(", ")}</p>}</div></div>;
}
function WhoTable({ view, names, look, assetUrl }: RoundProps) {
  const { pick } = view.block as PickPublic;
  return <table className={`k-who k-panel k-late${crowd(names)}`} data-rows={pick}><thead><tr><th aria-label="Место" />{names.map((_, s) => <th key={s} scope="col"><Chip seat={s} names={names} look={look} /></th>)}</tr></thead>
    <tbody>{range(pick).map((p) => <tr key={p}><th scope="row">{p + 1}</th>{view.table!.map((c, s) => { const id = c.mode === "pick" ? c.order[p] : null, item = id ? find(view, id) : null; return <td key={s} title={item?.name}>{item ? <><Thumb item={item} look={look} assetUrl={assetUrl} /><span>{shortName(item)}</span></> : "—"}</td>; })}</tr>)}</tbody></table>;
}
const topRows = (view: SortingView) => { const { pick } = view.block as PickPublic; return commonTop(idsOf(view), view.table!, pick).slice(0, pick).map((r) => ({ ...r, item: find(view, r.item) })); };
function TopReview(props: RoundProps) {
  const { view, look, assetUrl } = props, rows = topRows(view);
  if (!rows.length) return <p className="srt-nothing">Никто не успел составить топ</p>;
  return <><div className="k-podium"><div className="k-steps" data-count={Math.min(3, rows.length)}>{[1, 0, 2].flatMap((p) => { const r = rows[p]; return r ? [<article key={p} className={r.rank > 1 ? "" : "is-gold"} style={css({ "--i": 2 - p })}><PortraitCard item={r.item} look={look} assetUrl={assetUrl} index={p} /><h2>{r.item.name}</h2><div className="k-base" style={{ height: [92, 66, 50][r.rank - 1] }}><b>{r.rank}</b>{pointsText(r.points)}</div></article>] : []; })}</div>
      {rows.length > 3 && <ul className="k-rest">{rows.slice(3).map((r) => <li key={r.item.id} className="k-panel"><span>{r.rank}</span><Thumb item={r.item} look={look} assetUrl={assetUrl} /><strong>{shortName(r.item)}</strong><span>{r.points}</span></li>)}</ul>}</div>
    <WhoTable {...props} /></>;
}
const SortReview = (props: RoundProps & { block: SortPublic }) => <div className={`srt-area${props.block.reveal === "category" ? " is-built" : ""}`}>{props.block.reveal === "category" ? <BuildTable {...props} items={props.view.items} table={props.view.table!} /> : <ResultTable {...props} items={props.view.items} table={props.view.table!} />}</div>;
export const reviewTitle = (view: SortingView) => view.block.mode === "sort" && view.block.reveal === "category" ? buildTitle(view.items) : view.block.mode === "pick" ? view.block.ordered && view.block.pick > 1 ? view.title.length > 22 ? view.title : `${view.title}: итог` : view.title : view.title === view.block.title ? "Обсуждаем" : view.title;
export function TvReview(props: RoundProps) {
  const { view, names } = props, { block } = view;
  if (block.mode === "sort") return <SortReview {...props} block={block} />;
  if (block.mode === "pick") return block.ordered && block.pick > 1 ? <TopReview {...props} /> : <PickReview {...props} />;
  return <><Field {...props} stage="over" /><aside className={`k-side has-next${crowd(names)}`}>{names.map((_, s) => <Took key={s} {...props} seat={s} open />)}<LineSum view={view} /></aside></>;
}

export function PhoneReview(props: RoundProps & { seat: number }) {
  const { view, names, look, assetUrl, seat } = props, { block } = view;
  if (block.mode === "sort") return <SortReview {...props} block={block} />;
  if (block.mode === "line") return <><div className="k-mini"><Field {...props} stage="over" phone /></div>{names.map((_, s) => <Took key={s} {...props} seat={s} open />)}<LineSum view={view} /></>;
  if (block.ordered && block.pick > 1) {
    const rows = topRows(view), place = (p: number | null | undefined) => p == null ? "у вас не в топе" : `у вас ${p + 1}-е место`;
    return rows.length ? <><ol className="k-rows">{rows.map((r) => <li key={r.item.id} className="k-panel"><b>{r.rank}</b><Thumb item={r.item} look={look} assetUrl={assetUrl} /><strong>{r.item.name}<br /><em>{place(r.places[seat])}</em></strong><em>{pointsText(r.points)}</em></li>)}</ol>{names.length > 1 && <WhoTable {...props} />}</> : <p className="srt-nothing">Никто не успел составить топ</p>;
  }
  const ids = idsOf(view), votes = votesOf(ids, view.table!), won = winnersOf(votes, view.table!.filter((c) => taken(c, ids).length).length), shown = votes.filter((v) => v.seats.length).sort((a, b) => b.seats.length - a.seats.length);
  return <>{won.length > 0 && <div className={`k-ph-hero${won.length > 1 ? " is-many" : ""}`}>{won.slice(0, 3).map((id, i) => <div key={id}><PortraitCard item={find(view, id)} look={look} assetUrl={assetUrl} index={i} /></div>)}</div>}
    <p className="k-win k-head">{won.length === 1 ? `Победа: ${votesText(shown[0]!.seats.length)} из ${names.length}` : pickVerdict(view).text}</p>
    <ul className="k-rows">{shown.map((v) => <li key={v.item} className="k-panel"><Thumb item={find(view, v.item)} look={look} assetUrl={assetUrl} /><strong>{find(view, v.item).name}</strong><Seats seats={v.seats} names={names} look={look} /></li>)}</ul></>;
}
