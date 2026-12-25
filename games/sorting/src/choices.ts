import { spareSeats, type Block, type SortBlock } from "./rules";

/** categoryId by card id; null — not placed. */
export type Placement = Record<string, string | null>;
/** One player's answer to one round. */
export type Choice =
  | { mode: "sort"; placement: Placement }
  /** Card ids by place, the best first; null — an empty place. Without places the order means nothing. */
  | { mode: "pick"; order: (string | null)[] }
  /** Index in LINES. */
  | { mode: "line"; line: number | null };

/** Rows, columns, then the diagonals down and up. Cells of a 3×3 grid, left to right, top to bottom. */
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [6, 4, 2]] as const;
export const LINE_NAMES = ["верхний ряд", "средний ряд", "нижний ряд", "левый столбец", "средний столбец", "правый столбец", "диагональ вниз", "диагональ вверх"] as const;

export function emptyChoice(block: Block, items: string[]): Choice {
  if (block.mode === "sort") return { mode: "sort", placement: Object.fromEntries(items.map((id) => [id, null])) };
  if (block.mode === "pick") return { mode: "pick", order: Array.from({ length: block.pick }, () => null) };
  return { mode: "line", line: null };
}
export function isComplete(choice: Choice): boolean {
  if (choice.mode === "sort") return Object.values(choice.placement).every((v) => v !== null);
  if (choice.mode === "pick") return choice.order.every((v) => v !== null);
  return choice.line !== null;
}
export const isEmpty = (choice: Choice) => choice.mode === "sort" ? Object.values(choice.placement).every((v) => v === null)
  : choice.mode === "pick" ? choice.order.every((v) => v === null) : choice.line === null;

/** A full category keeps the newest card. When the reveal runs by category, the open ones take only what is left over:
 * with every card placed no single-seat category can stay empty. */
export function put(placement: Placement, item: string, category: string | null, block: Pick<SortBlock, "categories" | "reveal">): Placement {
  const next = { ...placement, [item]: category }, { categories } = block, others = Object.keys(next).filter((id) => id !== item);
  if (category === null) return next;
  if (categories.find((c) => c.id === category)?.capacity === "one") { for (const other of others) if (next[other] === category) next[other] = null; }
  else if (block.reveal === "category") {
    const open = others.filter((id) => categories.some((c) => c.id === next[id] && c.capacity === "any"));
    for (const id of open.slice(0, Math.max(0, open.length + 1 - spareSeats(block, others.length + 1)))) next[id] = null;
  }
  return next;
}

/** Cards a player took: the picked ones or the three of the line. */
export function taken(choice: Choice, items: string[]): string[] {
  if (choice.mode === "pick") return choice.order.filter((id): id is string => id !== null);
  if (choice.mode === "line") return choice.line === null ? [] : LINES[choice.line]!.map((i) => items[i]!);
  return Object.keys(choice.placement).filter((id) => choice.placement[id] !== null);
}

/** What a finished ordered round has in common: cards in every top, or cards on the same place when everybody ranked the whole set. */
export function sharedOf(items: string[], table: Choice[], pick: number): string[] {
  const orders = table.map((c) => c.mode === "pick" ? c.order : []);
  if (orders.length < 2) return [];
  return items.filter((id) => orders.every((o) => o.includes(id) && (pick < items.length || o.indexOf(id) === orders[0]!.indexOf(id))));
}

export interface Votes { item: string; seats: number[] }
/** Who took each card, in table order. */
export const votesOf = (items: string[], table: Choice[]): Votes[] => {
  const all = table.map((choice) => taken(choice, items));
  return items.map((item) => ({ item, seats: all.flatMap((list, seat) => list.includes(item) ? [seat] : []) }));
};
/** Cards with the most votes. One vote each is no agreement, unless somebody played alone. */
export function winnersOf(votes: Votes[], voters: number): string[] {
  const most = Math.max(0, ...votes.map((v) => v.seats.length));
  return most > 1 || (most === 1 && voters === 1) ? votes.filter((v) => v.seats.length === most).map((v) => v.item) : [];
}
/** `rank` starts at 1 and is shared by cards that nothing tells apart. */
export interface Scored { item: string; points: number; places: (number | null)[]; rank: number }
/** The common top: first place is worth `pick` points, the last one a single point. A tie goes to the better best place. */
export function commonTop(items: string[], table: Choice[], pick: number): Scored[] {
  const best = (r: { places: (number | null)[] }) => Math.min(...r.places.map((p) => p ?? 99));
  const rows = items.map((item) => {
    const places = table.map((choice) => { const p = choice.mode === "pick" ? choice.order.indexOf(item) : -1; return p < 0 ? null : p; });
    return { item, places, points: places.reduce<number>((sum, p) => sum + (p === null ? 0 : pick - p), 0) };
  }).filter((r) => r.points > 0).sort((a, b) => b.points - a.points || best(a) - best(b));
  return rows.map((r) => ({ ...r, rank: rows.findIndex((x) => x.points === r.points && best(x) === best(r)) + 1 }));
}
