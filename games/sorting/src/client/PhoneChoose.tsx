import { Fragment, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { LINE_NAMES, LINES, put, type Choice } from "../choices";
import type { PublicItem } from "../finale";
import type { PublicBlock, SortingAction, SortingView } from "../game";
import type { LookId } from "../rules";
import { LOOK } from "./looks";
import { CategoryIcon, fitSize, Glyph, PortraitCard, portraitSrc, shortName, Thumb, Tile, toneOf } from "./parts";

export interface ChooseProps<Mode extends Choice["mode"] = Choice["mode"]> {
  view: SortingView;
  block: Extract<PublicBlock, { mode: Mode }>;
  mine: Extract<Choice, { mode: Mode }>;
  enabled: boolean;
  look: LookId;
  assetUrl: (id: string) => string;
  /** Shows the new choice at once and sends it. */
  onChange: (choice: Choice, action: SortingAction) => void;
  /** A line under the title: what to do next. */
  say: (hint: string) => React.ReactNode;
}
const quoted = (item: PublicItem) => item.kind === "poster" ? `«${item.name}»` : shortName(item);
const names = (list: PublicItem[]) => list.map(shortName).join(", ");

export function SortChoose({ view, block, mine, enabled, look, assetUrl, onChange, say }: ChooseProps<"sort">) {
  const [picked, setPicked] = useState<string | null>(null), { placement } = mine, { items } = view, { categories } = block, l = LOOK[look];
  // One size for all categories while the longest stays readable, otherwise each its own.
  const room = categories.length > 4 ? 84 : 150, even = Math.min(...categories.map((c) => fitSize(c.label, room, look)));
  // Nothing picked by hand: the next free card is ready for a category.
  const current = picked ?? items.find((item) => !placement[item.id])?.id ?? null;
  const drop = (category: string) => {
    if (!current) return;
    setPicked(null);
    onChange({ mode: "sort", placement: put(placement, current, category, block) }, { type: "place", round: view.round, item: current, category });
  };
  return <><div className="srt-picks" data-count={items.length}>{items.map((item, i) => <button type="button" key={item.id} className={`srt-pick${current === item.id ? " is-current" : placement[item.id] ? " is-placed" : ""}`} aria-pressed={current === item.id} disabled={!enabled} onClick={() => setPicked(item.id)}>
      <PortraitCard item={item} look={look} assetUrl={assetUrl} index={i} alt={false} /><i className="srt-cap"><b>{item.name}</b>{item.title && <span>{item.title}</span>}</i></button>)}</div>
    {say(current ? `${quoted(items.find((i) => i.id === current)!)}: выберите категорию` : "Всё разложено, нажмите «Готово»")}
    <div className="srt-slots" data-count={categories.length}>{categories.map((c) => {
      const inside = items.filter((item) => placement[item.id] === c.id);
      return <button type="button" key={c.id} className={`srt-slot${inside.length ? " is-full" : ""}`} style={{ ...toneOf(l, c), "--fit": `${even >= 14 ? even : fitSize(c.label, categories.length > 4 ? 58 : 150, look)}px` } as CSSProperties} disabled={!enabled || !current} onClick={() => drop(c.id)} aria-label={`${c.label}${inside.length ? `: ${inside.map((i) => i.name).join(", ")}` : ""}`}>
        <CategoryIcon category={c} size={30} assetUrl={assetUrl} /><strong>{c.label}</strong>{inside.length > 0 && <span className="srt-inside">{inside.length === 1 && <em>{shortName(inside[0]!)}</em>}{inside.map((item) => <Thumb key={item.id} item={item} look={look} assetUrl={assetUrl} />)}</span>}</button>;
    })}</div></>;
}

const COUNT = ["", "одного", "двоих", "троих", "четверых", "пятерых"];
export function PickChoose({ view, block, mine, enabled, look, assetUrl, onChange, say }: ChooseProps<"pick">) {
  const [target, setTarget] = useState<number | null>(null), [full, setFull] = useState(false), { items } = view, { order } = mine, ordered = block.ordered && block.pick > 1, single = block.pick === 1;
  const free = order.indexOf(null), next = target ?? (free < 0 ? null : free), chosen = order.filter((x) => x !== null).length, works = items.every((i) => i.kind === "poster");
  const change = (value: (string | null)[]) => { setTarget(null); setFull(false); onChange({ mode: "pick", order: value }, { type: "pick", round: view.round, order: value }); };
  const tap = (id: string) => {
    const at = order.indexOf(id);
    if (single) { if (at < 0) change([id]); }
    else if (at >= 0) change(order.map((x) => x === id ? null : x));
    else if (next === null) setFull(true);
    else change(order.map((x, i) => i === next ? id : x));
  };
  const place = (at: number) => {
    if (target === null || target === at) { setTarget(target === at ? null : at); return; }
    change(order.map((x, i) => i === at ? order[target]! : i === target ? order[at]! : x));
  };
  const find = (id: string) => items.find((i) => i.id === id)!, held = target === null ? null : order[target];
  const hint = ordered ? held ? `${quoted(find(held))}: с кем поменять?` : next !== null ? `${works ? "Что" : "Кто"} на ${next + 1}-м месте?` : full ? "Все места заняты. Уберите карточку или поменяйте места" : "Топ готов. Нажмите место, чтобы поменять"
    : single ? order[0] ? `Ваш выбор: ${quoted(find(order[0]))}` : works ? "Выберите одну карточку" : "Выберите одного"
    : free < 0 ? full ? "Сначала уберите одну карточку" : "Выбрано, нажмите «Готово»" : `Выберите ${works ? `карточек: ${block.pick}` : COUNT[block.pick]}${chosen ? `, осталось ${block.pick - chosen}` : ""}`;
  const large = !ordered && items.length <= 6, cols = large ? 2 : items.length <= 6 ? 3 : 4;
  return <>{ordered && <div className="k-places" style={{ "--n": block.pick } as CSSProperties}>{order.map((id, p) => { const item = id ? find(id) : null;
      return <button type="button" key={p} className={`k-place${item ? " is-full" : ""}${p === next ? " is-target" : ""}`} disabled={!enabled} onClick={() => place(p)} aria-label={`${p + 1}-е место${item ? `: ${item.name}` : ", свободно"}`}>{item ? <><img className={item.kind === "poster" ? "is-poster" : undefined} src={portraitSrc(item.image, look, assetUrl)} alt="" /><i>{p + 1}</i></> : p + 1}</button>; })}</div>}
    {ordered && say(hint)}
    <div className={`${large ? "k-one" : "k-ten-ph"}${chosen === block.pick && !ordered ? " has-mine" : ""}`} data-count={items.length} style={{ "--cols": cols, "--rows": Math.ceil(items.length / cols) } as CSSProperties}>{items.map((item, i) => { const at = order.indexOf(item.id), on = at >= 0;
      return <button type="button" key={item.id} className={on ? large ? "is-mine" : "is-in" : undefined} aria-pressed={on} disabled={!enabled} onClick={() => tap(item.id)}><PortraitCard item={item} look={look} assetUrl={assetUrl} index={i} alt={false} /><b>{large ? item.name : shortName(item)}</b><span className="k-badge">{on && (ordered ? at + 1 : <Glyph icon={single ? "crown" : "star"} size={26} />)}</span></button>; })}</div>
    {!ordered && say(hint)}</>;
}

const ARROW = ["M5 12h14M13 6l6 6-6 6", "M12 5v14M6 13l6 6 6-6", "M6 6l12 12M18 9v9H9", "M6 18L18 6M9 6h9v9"];
export function LineChoose({ view, mine, enabled, look, assetUrl, onChange }: ChooseProps<"line">) {
  const { items } = view, { line } = mine, on = line === null ? [] : LINES[line]! as readonly number[], from = useRef<number | null>(null), swiped = useRef(false), last = useRef(line);
  useEffect(() => { last.current = line; }, [line]);
  const take = (value: number) => { if (!enabled || value === last.current) return; last.current = value; onChange({ mode: "line", line: value }, { type: "line", round: view.round, line: value }); };
  const cellAt = (e: PointerEvent) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-cell]"); return el ? Number(el.dataset.cell) : null; };
  // Two different cards already name the line, so a swipe answers before the finger is up.
  const move = (e: PointerEvent) => {
    const to = from.current === null ? null : cellAt(e);
    if (to === null || to === from.current) return;
    const found = LINES.findIndex((l) => (l as readonly number[]).includes(from.current!) && (l as readonly number[]).includes(to));
    if (found >= 0) { swiped.current = true; take(found); }
  };
  const down = (e: PointerEvent) => { swiped.current = false; from.current = cellAt(e); const el = e.target as Element; if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId); };
  const tap = (cell: number) => {
    if (swiped.current) { swiped.current = false; return; }
    const own = LINES.flatMap((l, i) => (l as readonly number[]).includes(cell) ? [i] : []);
    take(own[(own.indexOf(line ?? -1) + 1) % own.length]!);
  };
  const arrow = (index: number, kind: number) => <button type="button" className={`k-arrow${index === line ? " is-on" : ""}`} aria-pressed={index === line} aria-label={LINE_NAMES[index]} disabled={!enabled} onClick={() => take(index)}><svg viewBox="0 0 24 24"><path d={ARROW[kind]} /></svg></button>;
  return <><div className={`k-pad${line !== null ? " has-mine" : ""}`} onPointerDown={down} onPointerMove={move} onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}>
      {arrow(6, 2)}{arrow(3, 1)}{arrow(4, 1)}{arrow(5, 1)}
      {[0, 1, 2].map((r) => [<Fragment key={`a${r}`}>{arrow(r, 0)}</Fragment>, ...[0, 1, 2].map((c) => { const i = r * 3 + c, item = items[i]!; return <button type="button" key={item.id} className="k-cell" data-cell={i} disabled={!enabled} aria-label={item.name} aria-pressed={on.includes(i)} onClick={() => tap(i)}><Tile item={item} look={look} assetUrl={assetUrl} index={i} className={on.includes(i) ? "is-on" : ""} /></button>; })])}
      {arrow(7, 3)}<span className="k-tip">Проведите через три карточки</span></div>
    <div className="k-get" role="status">{line === null ? <><strong>Какую линию заберёте?</strong><span>Остальные шесть карточек теряются</span></> : <><strong>Забираете: {names(on.map((i) => items[i]!))}</strong><span>Теряете: {names(items.filter((_, i) => !on.includes(i)))}</span></>}</div></>;
}
