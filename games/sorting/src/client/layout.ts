import type { Placement } from "../choices";
import type { Category } from "../rules";

/** Geometry of the static preview and what a reveal says out loud. */
export interface Box { x: number; y: number; w: number; h: number }

/** Best grid for n chips inside a lane: the widest readable chip wins. */
export function chipGrid(count: number, width: number, height: number, zoom = 1) {
  const gap = 10;
  let best = { cols: 1, w: 0, h: 0, gap, score: -1 };
  for (let rows = 1; rows <= 4; rows++) {
    const cols = Math.ceil(Math.max(1, count) / rows);
    const w = Math.min(190 * zoom, (width - gap * (cols - 1)) / cols), h = Math.min(60 * zoom, (height - gap * (rows - 1)) / rows);
    if (h < 20) break;
    const score = Math.min(w / 140, 1) * Math.min(h / 44, 1);
    if (score > best.score) best = { cols, w, h, gap, score };
  }
  return best;
}
export function laneBoxes(count: number, area: Box): Box[] {
  const cols = count <= 5 ? 1 : 2, rows = Math.ceil(count / cols), gap = count <= 3 ? 22 : 12;
  const w = (area.w - gap * (cols - 1)) / cols, h = Math.min(150, (area.h - gap * (rows - 1)) / rows);
  const top = area.y + (area.h - h * rows - gap * (rows - 1)) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: area.x + Math.floor(i / rows) * (w + gap), y: top + (i % rows) * (h + gap), w, h }));
}
export const clip = (w: number, h: number, c: number) => `M${c} 0 L${w} 0 L${w} ${h - c} L${w - c} ${h} L0 ${h} L0 ${c} Z`;

/** What the table says about one card once every chip has landed. */
export function verdict(item: string, table: Placement[], categories: Category[]): { text: string; category: Category | null } | null {
  const votes = table.map((p) => p[item]).filter((v): v is string => Boolean(v));
  if (!votes.length) return { text: "Никто не успел", category: null };
  if (votes.length < 2) return null;
  const counts = categories.map((c) => ({ c, n: votes.filter((v) => v === c.id).length })).sort((a, b) => b.n - a.n);
  if (counts[0]!.n === votes.length) return { text: "Единогласно!", category: counts[0]!.c };
  if (counts[0]!.n === 1) return { text: "Все против всех!", category: null };
  return counts[0]!.n > (counts[1]?.n ?? 0) ? { text: `${counts[0]!.c.label}!`, category: counts[0]!.c } : { text: "Раскол!", category: null };
}

/** What the table says about one category once every card in it is open. `agreed` — the cards named more than once. */
export function categoryVerdict(category: string, table: Placement[]): { text: string; agreed: string[] } | null {
  const cards = table.flatMap((p) => Object.keys(p).filter((id) => p[id] === category));
  if (!cards.length) return { text: "Никто не успел", agreed: [] };
  if (cards.length < 2) return null;
  const agreed = [...new Set(cards)].filter((id) => cards.filter((x) => x === id).length > 1), most = Math.max(...agreed.map((id) => cards.filter((x) => x === id).length), 0);
  if (!agreed.length) return { text: "Все против всех!", agreed };
  if (agreed.length > 1) return { text: "Раскол!", agreed };
  return { text: most === cards.length ? "Единогласно!" : `${["", "", "Двое", "Трое", "Четверо", "Пятеро", "Шестеро", "Семеро"][most]} сошлись!`, agreed };
}

/** One column of labels for all lanes: as wide as the longest label needs, never more than half. */
export function labelWidth(labels: string[], lane: Box, glyph: number, icon: number): number {
  const longest = Math.max(...labels.map((l) => l.length));
  return Math.min(lane.w * .5, Math.max(lane.w < 500 ? 128 : 172, icon + 12 + longest * glyph));
}
