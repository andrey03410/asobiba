import { useState, type CSSProperties } from "react";
import type { Choice } from "../choices";
import type { Finale, FinaleBlock, PublicItem } from "../finale";
import type { PublicBlock } from "../game";
import type { Category, LookId } from "../rules";
import { LOOK } from "./looks";
import { CategoryIcon, Chip, fitSize, itemNoun, PortraitCard, shortName, Thumb, toneOf } from "./parts";

export interface Common { look: LookId; assetUrl: (id: string) => string; names: string[] }

function Pill({ category, look, assetUrl }: { category: Category | undefined; look: LookId; assetUrl: (id: string) => string }) {
  if (!category) return <span className="srt-late">без выбора</span>;
  return <span className="srt-pill" style={toneOf(LOOK[look], category)}><CategoryIcon category={category} size={20} assetUrl={assetUrl} /><span>{category.label}</span></span>;
}

/** One-seat categories read best by player, tier lists read best by card. */
export function ResultTable({ block, items, table, names, look, assetUrl }: Common & { block: Extract<PublicBlock, { mode: "sort" }>; items: PublicItem[]; table: Choice[] }) {
  const placements = table.map((c) => c.mode === "sort" ? c.placement : {});
  const byPlayer = block.categories.length <= 4 && block.categories.every((c) => c.capacity === "one") && table.length <= 5;
  const longest = block.categories.map((c) => c.label).join(" ");
  if (byPlayer) return <table className={`srt-table srt-by-player${items.some((i) => i.kind === "poster") ? " has-posters" : ""}`}>
    <thead><tr><th scope="col" className="srt-corner">Игрок</th>{block.categories.map((c) => <th scope="col" key={c.id} style={{ ...toneOf(LOOK[look], c), "--fit": `${fitSize(longest, 911 / block.categories.length - 94, look)}px`, "--fit-phone": `${fitSize(longest, 286 / block.categories.length - 20, look)}px` } as CSSProperties}><span className="srt-cat"><CategoryIcon category={c} size={32} assetUrl={assetUrl} />{c.label}</span></th>)}</tr></thead>
    <tbody>{placements.map((placement, seat) => <tr key={seat} style={{ "--i": seat } as CSSProperties}><th scope="row">{names[seat]}</th>{block.categories.map((c) => {
      const item = items.find((i) => placement[i.id] === c.id);
      return <td key={c.id}>{item ? <span className="srt-who"><Thumb item={item} look={look} assetUrl={assetUrl} /><span>{shortName(item)}</span></span> : <span className="srt-late">—</span>}</td>;
    })}</tr>)}</tbody>
  </table>;
  return <table className={`srt-table srt-by-item${table.length > 4 ? " srt-dense" : ""}`} style={{ "--rows": items.length } as CSSProperties}>
    <thead><tr><th scope="col" className="srt-corner">{itemNoun(items)}</th>{table.map((_, seat) => <th scope="col" key={seat} className="srt-player-col">{names[seat]}</th>)}</tr></thead>
    <tbody>{items.map((item, i) => <tr key={item.id} style={{ "--i": i } as CSSProperties}><th scope="row"><span className="srt-who"><Thumb item={item} look={look} assetUrl={assetUrl} /><span>{item.name}</span></span></th>
      {placements.map((placement, seat) => <td key={seat} data-name={names[seat]}><Pill category={block.categories.find((c) => c.id === placement[item.id])} look={look} assetUrl={assetUrl} /></td>)}</tr>)}</tbody>
  </table>;
}

/** By category: a column is what one player has put together, a row is one category. */
export function BuildTable({ block, items, table, names, look, assetUrl }: Common & { block: Extract<PublicBlock, { mode: "sort" }>; items: PublicItem[]; table: Choice[] }) {
  const longest = block.categories.flatMap((c) => c.label.split(/\s+/)).reduce((a, b) => b.length > a.length ? b : a);
  const inside = (choice: Choice, category: string) => choice.mode === "sort" ? items.filter((i) => choice.placement[i.id] === category) : [];
  return <table className={`k-built${names.length > 5 ? " is-crowd" : names.length > 3 ? " is-many" : ""}`} style={{ "--fit": `${Math.min(28, fitSize(longest, 142, look))}px`, "--fit-phone": `${Math.min(13, fitSize(longest, 66, look))}px` } as CSSProperties}>
    <thead><tr><th aria-label="Категория" />{names.map((_, s) => <th key={s} scope="col"><Chip seat={s} names={names} look={look} /></th>)}</tr></thead>
    <tbody>{block.categories.map((c, row) => {
      const cells = table.map((choice) => inside(choice, c.id)), one = c.capacity === "one", same = one && cells.length > 1 && cells.every((x) => x[0] && x[0].id === cells[0]![0]?.id);
      return <tr key={c.id} className={`${one ? "" : "is-rest"}${same ? " is-common" : ""}`} style={{ ...toneOf(LOOK[look], c), "--i": row } as CSSProperties}><th scope="row"><span className="srt-cat"><CategoryIcon category={c} size={30} assetUrl={assetUrl} />{c.label}</span></th>
        {cells.map((list, s) => <td key={s}>{list.length ? <span className="k-pair">{list.map((item) => <Thumb key={item.id} item={item} look={look} assetUrl={assetUrl} />)}{list.length === 1 && <span>{shortName(list[0]!)}</span>}</span> : <span className="srt-late">—</span>}</td>)}</tr>;
    })}</tbody></table>;
}

function Leaders({ block, look, assetUrl }: Common & { block: FinaleBlock }) {
  const { leaders } = block, longest = leaders.map((l) => l.label).reduce((a, b) => b.length > a.length ? b : a, "");
  // Categories are single words, questions are sentences: those wrap instead of shrinking.
  const words = longest.length > 16, fit = fitSize(longest, leaders.length > 4 ? 104 : 142, look, words);
  return <div className={`srt-leaders${words ? " has-questions" : ""}`} data-count={leaders.length}>{leaders.map((leader, i) => {
    const item = leader.items[0], more = leader.items.length - 1;
    return <article key={leader.id} className="srt-leader" style={{ ...toneOf(LOOK[look], leader), "--i": i, "--fit": `${words ? Math.min(fit, leaders.length > 4 ? 15 : 21) : fit}px` } as CSSProperties}>
      <h3>{!words && <CategoryIcon category={leader} size={26} assetUrl={assetUrl} />}<span>{leader.label}</span></h3>
      {item ? <><PortraitCard item={item} look={look} assetUrl={assetUrl} index={i} alt={false} /><strong>{item.name}</strong><span>{[leader.note, more ? `и\u00a0ещё\u00a0${more}` : ""].filter(Boolean).join(" · ")}</span></> : <span className="srt-late">{block.mode === "sort" ? "Пусто" : "Мнения разошлись"}</span>}
    </article>;
  })}</div>;
}
function Tiers({ block, look, assetUrl }: Common & { block: FinaleBlock }) {
  const tiers = block.tiers!, widest = Math.max(1, ...tiers.map((t) => t.items.length));
  return <div className="srt-tiers" style={{ "--rows": tiers.length, "--widest": widest } as CSSProperties}>{tiers.map((tier, i) =>
    <div key={tier.id} className="srt-tier" style={{ ...toneOf(LOOK[look], tier), "--i": i } as CSSProperties}><b>{tier.label}</b>
      <div>{tier.items.map((item) => <figure key={item.id} title={item.name}><Thumb item={item} look={look} assetUrl={assetUrl} /><figcaption>{shortName(item)}</figcaption></figure>)}{!tier.items.length && <span className="srt-late">пусто</span>}</div></div>)}</div>;
}

/** Results by block. The TV turns the tabs with the space bar, so the index may live outside. */
export function FinaleView({ finale, look, assetUrl, names, index: outer, onIndex }: Common & { finale: Finale; index?: number; onIndex?: (index: number) => void }) {
  const [inner, setInner] = useState(0), index = outer ?? inner, setIndex = onIndex ?? setInner;
  const block = finale.blocks[Math.min(index, finale.blocks.length - 1)], { matches } = finale, common = { look, assetUrl, names };
  if (!block) return <p className="srt-nothing">За вечер не сыграно ни одного раунда</p>;
  const { contested } = block;
  return <div className="srt-finale">
    {finale.blocks.length > 1 && <nav className="srt-tabs" aria-label="Блоки игры">{finale.blocks.map((b, i) => <button key={b.id} type="button" aria-pressed={b === block} onClick={() => setIndex(i)}>{b.title}</button>)}</nav>}
    <div className="srt-finale-grid" key={block.id}>
      {block.tiers ? <Tiers block={block} {...common} /> : <Leaders block={block} {...common} />}
      {names.length > 1 && <aside className="srt-facts">
        <section><h3>{!contested || contested.item ? "Самый спорный выбор" : "Самый спорный раунд"}</h3>{contested ? <><div className="srt-who">{contested.item && <Thumb item={contested.item} look={look} assetUrl={assetUrl} />}<strong>{contested.title}</strong></div><p>{contested.text}</p></> : <p>Споров не было: все выбирали одинаково.</p>}</section>
        <section><h3>Вкусы совпали</h3>{matches ? <><strong className="srt-pairs">{matches.pairs.slice(0, 2).map(([a, b]) => `${names[a]} и ${names[b]}`).join("; ")}</strong><p>{matches.same} из {matches.total} одинаково</p></> : <p>Ни одного совпадения за вечер.</p>}</section>
      </aside>}
    </div>
  </div>;
}
