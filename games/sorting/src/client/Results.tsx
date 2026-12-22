import { useState, type CSSProperties } from "react";
import type { Finale, FinaleBlock, Placement, PublicItem } from "../finale";
import type { PublicBlock } from "../game";
import type { Category, LookId } from "../rules";
import { LOOK } from "./looks";
import { CategoryIcon, itemNoun, PortraitCard, shortName, Thumb, toneOf } from "./parts";

interface Common { look: LookId; assetUrl: (id: string) => string; names: string[] }

function Pill({ category, look, assetUrl }: { category: Category | undefined; look: LookId; assetUrl: (id: string) => string }) {
  if (!category) return <span className="srt-late">без выбора</span>;
  return <span className="srt-pill" style={toneOf(LOOK[look], category)}><CategoryIcon category={category} size={20} assetUrl={assetUrl} /><span>{category.label}</span></span>;
}

/** Shrinks a caption until its longest unbreakable part fits; a word is never torn apart. */
export const fitSize = (text: string, width: number, look: LookId, words = true) => Math.max(11, Math.floor(width / (Math.max(...(words ? text.split(/\s+/) : [text]).map((w) => w.length)) * (LOOK[look].em + .05))));

/** One-seat categories read best by player, tier lists read best by card. */
export function ResultTable({ block, items, table, names, look, assetUrl }: Common & { block: PublicBlock; items: PublicItem[]; table: Placement[] }) {
  const byPlayer = block.categories.length <= 4 && block.categories.every((c) => c.capacity === "one") && table.length <= 5;
  const longest = block.categories.map((c) => c.label).join(" ");
  if (byPlayer) return <table className={`srt-table srt-by-player${items.some((i) => i.kind === "poster") ? " has-posters" : ""}`}>
    <thead><tr><th scope="col" className="srt-corner">Игрок</th>{block.categories.map((c) => <th scope="col" key={c.id} style={{ ...toneOf(LOOK[look], c), "--fit": `${fitSize(longest, 911 / block.categories.length - 94, look)}px`, "--fit-phone": `${fitSize(longest, 286 / block.categories.length - 20, look)}px` } as CSSProperties}><span className="srt-cat"><CategoryIcon category={c} size={32} assetUrl={assetUrl} />{c.label}</span></th>)}</tr></thead>
    <tbody>{table.map((placement, seat) => <tr key={seat} style={{ "--i": seat } as CSSProperties}><th scope="row">{names[seat]}</th>{block.categories.map((c) => {
      const item = items.find((i) => placement[i.id] === c.id);
      return <td key={c.id}>{item ? <span className="srt-who"><Thumb item={item} look={look} assetUrl={assetUrl} /><span>{shortName(item)}</span></span> : <span className="srt-late">—</span>}</td>;
    })}</tr>)}</tbody>
  </table>;
  return <table className={`srt-table srt-by-item${table.length > 4 ? " srt-dense" : ""}`} style={{ "--rows": items.length } as CSSProperties}>
    <thead><tr><th scope="col" className="srt-corner">{itemNoun(items)}</th>{table.map((_, seat) => <th scope="col" key={seat} className="srt-player-col">{names[seat]}</th>)}</tr></thead>
    <tbody>{items.map((item, i) => <tr key={item.id} style={{ "--i": i } as CSSProperties}><th scope="row"><span className="srt-who"><Thumb item={item} look={look} assetUrl={assetUrl} /><span>{item.name}</span></span></th>
      {table.map((placement, seat) => <td key={seat} data-name={names[seat]}><Pill category={block.categories.find((c) => c.id === placement[item.id])} look={look} assetUrl={assetUrl} /></td>)}</tr>)}</tbody>
  </table>;
}

function Leaders({ block, look, assetUrl }: Common & { block: FinaleBlock }) {
  const longest = block.categories.map((c) => c.label).reduce((a, b) => b.length > a.length ? b : a);
  return <div className="srt-leaders" data-count={block.categories.length}>{block.leaders.map((leader, i) => {
    const category = block.categories.find((c) => c.id === leader.categoryId)!, item = leader.items[0];
    return <article key={leader.categoryId} className="srt-leader" style={{ ...toneOf(LOOK[look], category), "--i": i, "--fit": `${fitSize(longest, block.categories.length > 4 ? 104 : 142, look, false)}px` } as CSSProperties}>
      <h3><CategoryIcon category={category} size={26} assetUrl={assetUrl} />{category.label}</h3>
      {item ? <><PortraitCard item={item} look={look} assetUrl={assetUrl} index={i} alt={false} /><strong>{item.name}</strong><span>{plural(leader.count, "голос", "голоса", "голосов")}{leader.items.length > 1 ? ` · и ещё ${leader.items.length - 1}` : ""}</span></> : <span className="srt-late">Пусто</span>}
    </article>;
  })}</div>;
}
function Tiers({ block, look, assetUrl }: Common & { block: FinaleBlock }) {
  const widest = Math.max(1, ...block.tiers!.map((t) => t.items.length));
  return <div className="srt-tiers" style={{ "--rows": block.tiers!.length, "--widest": widest } as CSSProperties}>{block.tiers!.map((tier, i) => {
    const category = block.categories.find((c) => c.id === tier.categoryId)!;
    return <div key={tier.categoryId} className="srt-tier" style={{ ...toneOf(LOOK[look], category), "--i": i } as CSSProperties}><b>{category.label}</b>
      <div>{tier.items.map((item) => <figure key={item.id} title={item.name}><Thumb item={item} look={look} assetUrl={assetUrl} /><figcaption>{shortName(item)}</figcaption></figure>)}{!tier.items.length && <span className="srt-late">пусто</span>}</div></div>;
  })}</div>;
}
export function plural(n: number, one: string, few: string, many: string) {
  const d = n % 10, h = n % 100;
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`;
}

export function FinaleView({ finale, look, assetUrl, names }: Common & { finale: Finale }) {
  const [index, setIndex] = useState(0);
  const block = finale.blocks[Math.min(index, finale.blocks.length - 1)];
  if (!block) return null;
  const common = { look, assetUrl, names }, { matches } = finale;
  return <div className="srt-finale">
    {finale.blocks.length > 1 && <nav className="srt-tabs" aria-label="Блоки игры">{finale.blocks.map((b, i) => <button key={b.id} type="button" aria-pressed={b === block} onClick={() => setIndex(i)}>{b.title}</button>)}</nav>}
    <div className="srt-finale-grid">
      {block.tiers ? <Tiers block={block} {...common} /> : <Leaders block={block} {...common} />}
      <aside className="srt-facts">
        {block.contested && <section><h3>Самый спорный выбор</h3><div className="srt-who"><Thumb item={block.contested.item} look={look} assetUrl={assetUrl} /><strong>{block.contested.item.name}</strong></div>
          <p>{block.contested.votes.map((v) => `${block.categories.find((c) => c.id === v.categoryId)!.label}: ${v.count}`).join(" · ")}</p></section>}
        {!block.contested && names.length > 1 && <section><h3>Самый спорный выбор</h3><p>Споров не было: все выбирали одинаково.</p></section>}
        {names.length > 1 && <section><h3>Вкусы совпали</h3>{matches ? <><strong className="srt-pairs">{matches.pairs.slice(0, 2).map(([a, b]) => `${names[a]} и ${names[b]}`).join("; ")}</strong><p>{matches.same} из {matches.total} одинаково</p></> : <p>Ни одного совпадения за вечер.</p>}</section>}
      </aside>
    </div>
  </div>;
}
