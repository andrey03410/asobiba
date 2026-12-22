import type { Category, Character } from "./rules";

export type PublicCharacter = Pick<Character, "id" | "name" | "title" | "image">;
/** categoryId by character id; null — did not make it. */
export type Placement = Record<string, string | null>;

export interface PlayedRound {
  blockId: string;
  items: PublicCharacter[];
  bySeat: Placement[];
}
export interface FinaleBlock {
  id: string;
  title: string;
  ordered: boolean;
  categories: Category[];
  /** Who was put into the category most often. Several on a tie. */
  leaders: { categoryId: string; items: PublicCharacter[]; count: number }[];
  /** Ordered blocks only: the shared tier list, best first inside a tier. */
  tiers?: { categoryId: string; items: PublicCharacter[] }[];
  /** The character that split the table the most. Absent when everybody agreed. */
  contested?: { item: PublicCharacter; votes: { categoryId: string; count: number }[] };
}
export interface Finale {
  blocks: FinaleBlock[];
  /** Pairs with the most equal choices. Absent with one player or no common choices. */
  matches?: { pairs: [number, number][]; same: number; total: number };
}

/** Share of voter pairs that disagree, 0…1. */
function dispute(counts: number[]): number {
  const n = counts.reduce((a, b) => a + b, 0);
  if (n < 2) return 0;
  return 1 - counts.reduce((sum, c) => sum + c * (c - 1), 0) / (n * (n - 1));
}

export function buildFinale(blocks: { id: string; title: string; ordered: boolean; categories: Category[] }[], rounds: PlayedRound[], seats: number): Finale {
  const out: FinaleBlock[] = [];
  for (const block of blocks) {
    const played = rounds.filter((r) => r.blockId === block.id);
    if (!played.length) continue;
    const tally = played.flatMap((round) => round.items.map((item) => {
      const counts = block.categories.map((c) => round.bySeat.filter((p) => p[item.id] === c.id).length);
      return { item, counts, votes: counts.reduce((a, b) => a + b, 0) };
    }));
    const leaders = block.categories.map((category, i) => {
      const count = Math.max(0, ...tally.map((t) => t.counts[i]!));
      return { categoryId: category.id, count, items: count > 0 ? tally.filter((t) => t.counts[i] === count).map((t) => t.item) : [] };
    });
    const split = tally.map((t) => ({ t, value: dispute(t.counts), categories: t.counts.filter(Boolean).length }))
      .sort((a, b) => b.value - a.value || b.t.votes - a.t.votes)[0];
    const ordered = block.ordered ? tally.filter((t) => t.votes > 0).map((t) => ({ t, mean: t.counts.reduce((sum, c, i) => sum + c * i, 0) / t.votes })) : [];
    out.push({
      id: block.id, title: block.title, ordered: block.ordered, categories: block.categories, leaders,
      ...(block.ordered ? { tiers: block.categories.map((category, i) => ({ categoryId: category.id,
        items: ordered.filter(({ mean }) => Math.round(mean) === i).sort((a, b) => a.mean - b.mean).map(({ t }) => t.item) })) } : {}),
      ...(split && split.value > 0 ? { contested: { item: split.t.item, votes: block.categories.flatMap((c, i) => split.t.counts[i] ? [{ categoryId: c.id, count: split.t.counts[i]! }] : []) } } : {}),
    });
  }
  const pairs: { pair: [number, number]; same: number; total: number }[] = [];
  for (let a = 0; a < seats; a++) for (let b = a + 1; b < seats; b++) {
    let same = 0, total = 0;
    for (const round of rounds) for (const item of round.items) {
      const x = round.bySeat[a]?.[item.id], y = round.bySeat[b]?.[item.id];
      if (!x || !y) continue;
      total++;
      if (x === y) same++;
    }
    if (total) pairs.push({ pair: [a, b], same, total });
  }
  const best = Math.max(0, ...pairs.map((p) => p.same / p.total));
  const top = best > 0 ? pairs.filter((p) => p.same / p.total === best) : [];
  return { blocks: out, ...(top.length ? { matches: { pairs: top.map((p) => p.pair), same: top[0]!.same, total: top[0]!.total } } : {}) };
}
