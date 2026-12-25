import { describeConfig, type ConfigSummary } from "./info";
import type { ConfigDocument } from "./config";
import type { AnyGame, PlayerActionForm } from "./game";

/**
 * What a developer explains to a model about its seat. It is built from the public
 * rules only, so a secret of the config cannot get into it.
 */
export interface PlayerGuide {
  /** Meaning of every field of `playerState`. A field without a line fails the contract test. */
  state: Record<string, string>;
  /** How to read `playerState().board`: axes, origin and symbols. */
  board?: string;
  /** What each action type does, costs and leads to. */
  actions: Record<string, string>;
  /** Meaning of every field of `playerOutcome`. */
  outcome: Record<string, string>;
  /** What the seat cannot know and has to guess. */
  hidden: string[];
  /** Basics of a strong game. Only the high and maximum levels receive them. */
  strategy: string[];
}

/** The seat's view of the moment in a form convenient for a model. */
export interface PlayerState {
  /** A drawn board. It travels as separate plain text. */
  board?: string;
  /** Game clock deadline of the current decision; the server turns it into seconds. */
  deadline?: number | null;
  [field: string]: unknown;
}

/** Consequences that follow from the open rules. Never an opinion about the move. */
export type PlayerOutcome = Record<string, string | number | boolean>;

export interface PlayerBriefing {
  game: { id: string; title: string; overview: string; goal: string; turn: string };
  rules: Pick<ConfigSummary, "objective" | "turn" | "victory" | "highlights" | "sections">;
  board?: string;
  state: Record<string, string>;
  actions: Record<string, string>;
  outcome: Record<string, string>;
  hidden: string[];
  strategy?: string[];
}

/** Everything that stays the same for the whole match, told once. The guide sees public rules only. */
export function playerBriefing(game: AnyGame, config: ConfigDocument, options: { strategy: boolean }): PlayerBriefing {
  const { board, strategy, ...guide } = game.playerGuide(game.presentRules?.(config.rules) ?? config.rules) as PlayerGuide;
  const { game: info, summary: { objective, turn, victory, highlights, sections } } = describeConfig(game, config);
  return {
    game: { id: game.id, title: game.title, overview: info.overview, goal: info.goal, turn: info.turn },
    rules: { objective, turn, victory, highlights, sections },
    ...(board ? { board } : {}), ...guide, ...(options.strategy ? { strategy } : {}),
  };
}

/** A grid with both axes labelled. Cells are separated while the board is narrow enough to stay readable. */
export function textBoard(width: number, height: number, cell: (x: number, y: number) => string): string {
  const gap = width <= 40 ? " " : "";
  const label = String(height - 1).length;
  const xs = Array.from({ length: width }, (_, x) => x);
  const header = Array.from({ length: String(width - 1).length }, (_, line, digits = String(width - 1).length) =>
    `${" ".repeat(label)} ${xs.map((x) => String(x).padStart(digits)[line]).join(gap)}`);
  const rows = Array.from({ length: height }, (_, y) => `${String(y).padStart(label)} ${xs.map((x) => cell(x, y)).join(gap)}`);
  return [...header, ...rows].join("\n");
}

/** Board letter of a seat: A is seat 0. */
export const seatMark = (seat: number): string => String.fromCharCode(65 + seat);

export interface MovePage {
  /** Ready moves and input forms available now, over all pages. */
  total: number;
  page: number;
  pages: number;
  list: MoveEntry[];
}
export type MoveEntry =
  | (PlayerActionForm & { outcome?: PlayerOutcome })
  | { type: string; fields: string[]; outcome: string[]; rows: (string | number | boolean | null)[][] };

export const MOVES_PER_PAGE = 60;
const scalar = (value: unknown) => value === null || typeof value !== "object";

/**
 * One page of the moves with their consequences. Pages interleave the full list, so the first
 * one already covers the whole board instead of its top. Ready moves of one kind become a table.
 */
export function movePage(game: AnyGame, view: unknown, seat: number, forms: readonly PlayerActionForm[], page = 0): MovePage {
  const size = Math.max(1, Math.min(MOVES_PER_PAGE, game.movesPerPage?.(view) ?? MOVES_PER_PAGE));
  const open = forms.filter((form) => !Object.values(form.fields ?? {}).every(scalar));
  const ready = forms.filter((form) => Object.values(form.fields ?? {}).every(scalar));
  const pages = Math.max(1, Math.ceil(ready.length / size));
  const at = Math.min(Math.max(0, page), pages - 1);
  const describe = (form: PlayerActionForm) => {
    const outcome = game.playerOutcome(view, seat, form);
    return { ...form, ...(outcome ? { outcome } : {}) };
  };
  const groups = new Map<string, (PlayerActionForm & { outcome?: PlayerOutcome })[]>();
  for (const move of ready.filter((_, i) => i % pages === at).map(describe)) {
    const key = JSON.stringify([move.type, move.description, Object.keys(move.fields ?? {}), Object.keys(move.outcome ?? {})]);
    groups.set(key, [...(groups.get(key) ?? []), move]);
  }
  const list = [...groups.values()].flatMap((moves): MoveEntry[] => {
    if (moves.length < 3) return moves;
    const [{ type, description, fields = {}, outcome = {} }] = moves as [(typeof moves)[number]];
    const names = Object.keys(fields), results = Object.keys(outcome);
    return [{ type, ...(description ? { description } : {}), fields: names, outcome: results,
      rows: moves.map((move) => [...names.map((name) => move.fields![name] as string), ...results.map((name) => move.outcome![name]!)]) }];
  });
  return { total: forms.length, page: at, pages, list: [...list, ...(at === 0 ? open.map(describe) : [])] };
}

/** Drops what says nothing: null, undefined, empty text and empty lists. */
export function told<T extends Record<string, unknown>>(state: T): Partial<T> {
  return Object.fromEntries(Object.entries(state).filter(([, value]) =>
    value !== null && value !== undefined && value !== "" && !(Array.isArray(value) && value.length === 0))) as Partial<T>;
}
