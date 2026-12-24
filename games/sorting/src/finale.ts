import { commonTop, isEmpty, taken, type Choice, votesOf, winnersOf } from "./choices";
import type { Block, IconId, Item, Tone } from "./rules";

export type PublicItem = Pick<Item, "id" | "kind" | "name" | "title" | "image">;

export interface PlayedRound {
  block: number;
  /** The question of the round or the title of its block. */
  title: string;
  asked: boolean;
  blockRound: number;
  items: PublicItem[];
  choices: Choice[];
}
/** A favourite: of a category, of a round, or the most and the least saved cards. */
export interface Leader { id: string; label: string; tone: Tone; icon: IconId; image?: { asset: string }; items: PublicItem[]; note: string }
export interface FinaleBlock {
  id: string;
  title: string;
  mode: Block["mode"];
  leaders: Leader[];
  /** Ordered categories only: the shared tier list, best first inside a tier. */
  tiers?: { id: string; label: string; tone: Tone; items: PublicItem[] }[];
  /** What split the table the most. Absent when everybody agreed. */
  contested?: { title: string; text: string; item?: PublicItem };
}
export interface Finale {
  blocks: FinaleBlock[];
  /** Pairs with the most equal choices. Absent with one player or no common choices. */
  matches?: { pairs: [number, number][]; same: number; total: number };
}

export function plural(n: number, one: string, few: string, many: string) {
  const d = n % 10, h = n % 100;
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`;
}
export const votesText = (n: number) => plural(n, "голос", "голоса", "голосов");
export const pointsText = (n: number) => plural(n, "очко", "очка", "очков");

/** Share of voter pairs that disagree, 0…1. */
function dispute(counts: number[]): number {
  const n = counts.reduce((a, b) => a + b, 0);
  if (n < 2) return 0;
  return 1 - counts.reduce((sum, c) => sum + c * (c - 1), 0) / (n * (n - 1));
}
/** A long evening keeps the rounds with the clearest result, in their own order. */
const SHOWN_ROUNDS = 10;
const once = (rounds: PlayedRound[]) => [...new Map(rounds.flatMap((r) => r.items.map((i) => [i.id, i] as const))).values()];
const TONE_RING: Tone[] = ["gold", "sky", "love", "fresh", "fire", "magic", "calm", "danger", "neutral", "dark"];

type Shown = Pick<FinaleBlock, "leaders" | "tiers" | "contested">;

function sortFinale(block: Extract<Block, { mode: "sort" }>, rounds: PlayedRound[]): Shown {
  const placed = (c: Choice, id: string) => c.mode === "sort" ? c.placement[id] : null;
  // A card may come back in a later round: its votes add up.
  const tally = once(rounds).map((item) => {
    const counts = block.categories.map((c) => rounds.reduce((sum, round) => sum + round.choices.filter((p) => placed(p, item.id) === c.id).length, 0));
    return { item, counts, votes: counts.reduce((a, b) => a + b, 0) };
  });
  const leaders = block.categories.map((c, i): Leader => {
    const count = Math.max(0, ...tally.map((t) => t.counts[i]!));
    return { id: c.id, label: c.label, tone: c.tone, icon: c.icon, ...(c.image ? { image: c.image } : {}), note: votesText(count), items: count > 0 ? tally.filter((t) => t.counts[i] === count).map((t) => t.item) : [] };
  });
  const split = tally.map((t) => ({ t, value: dispute(t.counts) })).sort((a, b) => b.value - a.value || b.t.votes - a.t.votes)[0];
  const ranked = block.ordered ? tally.filter((t) => t.votes > 0).map((t) => ({ t, mean: t.counts.reduce((sum, c, i) => sum + c * i, 0) / t.votes })) : [];
  return {
    leaders,
    ...(block.ordered ? { tiers: block.categories.map((c, i) => ({ id: c.id, label: c.label, tone: c.tone,
      items: ranked.filter(({ mean }) => Math.round(mean) === i).sort((a, b) => a.mean - b.mean).map(({ t }) => t.item) })) } : {}),
    ...(split && split.value > 0 ? { contested: { title: split.t.item.name, item: split.t.item,
      text: block.categories.flatMap((c, i) => split.t.counts[i] ? [`${c.label}: ${split.t.counts[i]}`] : []).join(" · ") } } : {}),
  };
}

/** A question names its round only while no other round asks the same. */
const roundLabel = (round: PlayedRound, rounds: PlayedRound[]) => round.asked && rounds.filter((r) => r.title === round.title).length === 1 ? round.title : `Раунд ${round.blockRound}`;

function pickFinale(block: Extract<Block, { mode: "pick" }>, rounds: PlayedRound[], seats: number): Shown {
  const results = rounds.map((round, index) => {
    const ids = round.items.map((i) => i.id), find = (id: string) => round.items.find((i) => i.id === id)!;
    if (block.ordered) {
      const top = commonTop(ids, round.choices, block.pick), best = top[0];
      const first = round.choices.flatMap((c) => c.mode === "pick" && c.order[0] ? [c.order[0]] : []);
      return { index, round, strength: best?.points ?? 0, note: best ? pointsText(best.points) : "", items: top.filter((t) => t.rank === 1).map((t) => find(t.item)),
        split: dispute(ids.map((id) => first.filter((x) => x === id).length)), answers: new Set(first).size };
    }
    const votes = votesOf(ids, round.choices), most = Math.max(0, ...votes.map((v) => v.seats.length)), won = winnersOf(votes, round.choices.filter((c) => !isEmpty(c)).length);
    return { index, round, strength: most, note: won.length ? votesText(most) : "", items: won.map(find), split: dispute(votes.map((v) => v.seats.length)), answers: votes.filter((v) => v.seats.length).length };
  });
  const shown = results.length > SHOWN_ROUNDS ? [...results].sort((a, b) => b.strength - a.strength || a.index - b.index).slice(0, SHOWN_ROUNDS).sort((a, b) => a.index - b.index) : results;
  const split = seats > 1 ? [...results].sort((a, b) => b.split - a.split)[0] : undefined;
  return {
    leaders: shown.map((r, i) => ({ id: `r${r.index}`, label: roundLabel(r.round, rounds), tone: TONE_RING[i % TONE_RING.length]!, icon: "crown", items: r.items, note: r.note })),
    ...(split && split.split > 0 ? { contested: { title: roundLabel(split.round, rounds), text: block.ordered ? `Разных первых мест: ${split.answers}` : `Разных ответов: ${split.answers}` } } : {}),
  };
}

function lineFinale(rounds: PlayedRound[], seats: number): Shown {
  const all = rounds.flatMap((round) => votesOf(round.items.map((i) => i.id), round.choices).map((v) => ({ item: round.items.find((i) => i.id === v.item)!, n: v.seats.length })));
  const most = Math.max(0, ...all.map((x) => x.n));
  const group = (id: string, label: string, tone: Tone, icon: IconId, n: number, note: string): Leader => ({ id, label, tone, icon, note, items: [...new Map(all.filter((x) => x.n === n).map((x) => [x.item.id, x.item])).values()] });
  const split = seats > 1 ? rounds.map((round) => { const lines = round.choices.flatMap((c) => c.mode === "line" && c.line !== null ? [c.line] : []); return { round, lines: new Set(lines).size, value: dispute([...new Set(lines)].map((l) => lines.filter((x) => x === l).length)) }; }).sort((a, b) => b.value - a.value)[0] : undefined;
  return {
    leaders: [
      ...(most > 0 ? [group("saved", most === seats && seats > 1 ? "Спасли все" : "Спасали чаще", "gold", "crown", most, most === seats && seats > 1 ? "" : `спасли ${most} из ${seats}`)] : []),
      ...(most > 1 && all.some((x) => x.n === 1) ? [group("thread", "На волоске", "sky", "shield", 1, "спас только один")] : []),
      ...(all.some((x) => x.n === 0) ? [group("lost", "Потеряли все", "dark", "moon", 0, "не спас никто")] : []),
    ],
    ...(split && split.value > 0 ? { contested: { title: roundLabel(split.round, rounds), text: `Разных линий: ${split.lines}` } } : {}),
  };
}

/** How many answers of two players could match in a round and how many did. */
function alike(a: Choice, b: Choice, items: string[]): [same: number, total: number] {
  if (a.mode === "sort" && b.mode === "sort") {
    const both = items.filter((id) => a.placement[id] && b.placement[id]);
    return [both.filter((id) => a.placement[id] === b.placement[id]).length, both.length];
  }
  if (a.mode === "line" && b.mode === "line") return a.line === null || b.line === null ? [0, 0] : [a.line === b.line ? 1 : 0, 1];
  const x = taken(a, items), y = taken(b, items);
  // Two rankings of the whole set always hold the same cards: only the places can match.
  if (x.length === items.length && y.length === items.length) return [x.filter((id, i) => y[i] === id).length, items.length];
  return [x.filter((id) => y.includes(id)).length, Math.min(x.length, y.length)];
}

export function buildFinale(blocks: Block[], rounds: PlayedRound[], seats: number): Finale {
  const out = blocks.flatMap((block, index): FinaleBlock[] => {
    const played = rounds.filter((r) => r.block === index);
    if (!played.length) return [];
    return [{ id: block.id, title: block.title, mode: block.mode,
      ...(block.mode === "sort" ? sortFinale(block, played) : block.mode === "pick" ? pickFinale(block, played, seats) : lineFinale(played, seats)) }];
  });
  const pairs: { pair: [number, number]; same: number; total: number }[] = [];
  for (let a = 0; a < seats; a++) for (let b = a + 1; b < seats; b++) {
    let same = 0, total = 0;
    for (const round of rounds) {
      const [s, t] = alike(round.choices[a]!, round.choices[b]!, round.items.map((i) => i.id));
      same += s; total += t;
    }
    if (total) pairs.push({ pair: [a, b], same, total });
  }
  const best = Math.max(0, ...pairs.map((p) => p.same / p.total));
  const top = best > 0 ? pairs.filter((p) => p.same / p.total === best) : [];
  return { blocks: out, ...(top.length ? { matches: { pairs: top.map((p) => p.pair), same: top[0]!.same, total: top[0]!.total } } : {}) };
}
