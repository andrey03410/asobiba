import type { Placement } from "../finale";
import type { Category } from "../rules";

export type Frame = "wide" | "tall";
/** Units of the plan; douga renders 1.5 px per unit. The stage layout uses the same units. */
export const FRAME = { wide: { width: 1280, height: 720 }, tall: { width: 720, height: 1280 } } as const;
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

/** What the table says about one character once every chip has landed. */
export function verdict(item: string, table: Placement[], categories: Category[]): { text: string; category: Category | null } | null {
  const votes = table.map((p) => p[item]).filter((v): v is string => Boolean(v));
  if (votes.length < 2) return null;
  const counts = categories.map((c) => ({ c, n: votes.filter((v) => v === c.id).length })).sort((a, b) => b.n - a.n);
  if (counts[0]!.n === votes.length) return { text: "Единогласно!", category: counts[0]!.c };
  if (counts[0]!.n === 1) return { text: "Все против всех!", category: null };
  return counts[0]!.n > (counts[1]?.n ?? 0) ? { text: `${counts[0]!.c.label}!`, category: counts[0]!.c } : { text: "Раскол!", category: null };
}

/** One column of labels for all lanes: as wide as the longest label needs, never more than half. */
export function labelWidth(labels: string[], lane: Box, glyph: number, icon: number): number {
  const longest = Math.max(...labels.map((l) => l.length));
  return Math.min(lane.w * .5, Math.max(lane.w < 500 ? 128 : 172, icon + 12 + longest * glyph));
}
