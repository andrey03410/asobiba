import { actionError, defineGame, seriesSchema, type GameContext, type GameControlContext, type PlayerActionForm, type RoundResult } from "@asobiba/sdk";
import { z } from "zod";
import { emptyChoice, isComplete, isEmpty, LINE_NAMES, LINES, put, taken, type Choice } from "./choices";
import { buildFinale, type Finale, type PlayedRound, type PublicItem } from "./finale";
import { SORTING_GUIDE } from "./guide";
import { SORTING_INFO, SORTING_PROMPT_EXAMPLES, SORTING_TUNING, summarizeSortingConfig } from "./information";
import { SORTING_PRESETS } from "./presets";
import { cardsOf, checkRules, rulesSchema, sortSteps, TONES, ICONS, visualSchema, type Block, type Category, type Item, type SortBlock, type SortingRules, type SortingVisual } from "./rules";
import { ABSENT_MS, COUNTDOWN_MS, FINALE_OPEN_MS, NEXT_GUARD_MS, revealMs, UNDO_MS, type RevealShape } from "./timing";

const key = z.string().min(1).max(60);
const round = z.int().positive();
export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("place"), round, item: key, category: key.nullable() }),
  // The whole choice every time: fast taps cannot overtake each other.
  z.strictObject({ type: z.literal("pick"), round, order: z.array(key.nullable()).min(1).max(5), ready: z.boolean().default(false) }),
  z.strictObject({ type: z.literal("line"), round, line: z.int().min(0).max(LINES.length - 1).nullable(), ready: z.boolean().default(false) }),
  z.strictObject({ type: z.literal("ready"), round, ready: z.boolean() }),
  z.strictObject({ type: z.literal("sort"), round, placements: z.array(z.strictObject({ item: key, category: key })).min(1).max(6) }),
]);
export type SortingAction = z.input<typeof actionSchema>;
type ParsedAction = z.output<typeof actionSchema>;

const seatField = z.int().min(0), step = z.int().min(0);
/** What the host may do. Each command names the step it was given on: a late or a double one is refused. */
export const HOST_COMMANDS = ["close", "reopen", "next", "replay", "back", "again", "skip", "undo", "finish"] as const;
export type HostCommand = (typeof HOST_COMMANDS)[number];
export const controlSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("presence"), seat: seatField, online: z.boolean() }),
  z.strictObject({ type: z.literal("screen"), shared: z.boolean(), online: z.boolean() }),
  ...HOST_COMMANDS.map((type) => z.strictObject({ type: z.literal(type), step })),
  z.strictObject({ type: z.literal("goto"), step, round }),
]);
export type SortingControl = { type: "presence"; seat: number; online: boolean } | { type: "screen"; shared: boolean; online: boolean }
  | { type: HostCommand; step: number } | { type: "goto"; step: number; round: number };

export type SortingPhase = "choose" | "countdown" | "reveal" | "review" | "finale";
export type RoundState = "open" | "done" | "skipped";
export type PublicBlock = { id: string; title: string } & (
  | { mode: "sort"; categories: Category[]; reveal: SortBlock["reveal"] }
  | { mode: "pick"; pick: number; ordered: boolean }
  | { mode: "line" });

export interface SortingView {
  phase: SortingPhase;
  /** Grows with every change of the screen. Host commands name it. */
  step: number;
  /** 1-based, across all blocks. */
  round: number;
  totalRounds: number;
  /** What became of every round; nothing about their cards. */
  rounds: RoundState[];
  /** The question of this round or the title of its block. */
  title: string;
  block: PublicBlock;
  /** Cards of this round only. Future sets never leave the server. */
  items: PublicItem[];
  seat: number | null;
  players: { seat: number; ready: boolean; online: boolean }[];
  /** The viewer's own choice; null for spectators. */
  mine: Choice | null;
  /** Everybody's choice by seat; null while it must stay hidden from this viewer. */
  table: Choice[] | null;
  /** The reveal is running on the shared screen, this viewer waits for the table. */
  watchScreen: boolean;
  /** The host watches from outside the seats: there is one screen for everybody. */
  sharedScreen: boolean;
  screenOnline: boolean;
  /** The last skip or restart, while it can be taken back. */
  undo: { text: string; until: number } | null;
  startedAt: number;
  choiceEndsAt: number | null;
  countdownEndsAt: number | null;
  revealStartedAt: number | null;
  reviewStartedAt: number | null;
  finale: Finale | null;
}

interface RoundRecord { block: number; blockRound: number; title: string; asked: boolean; items: string[]; choices: Choice[]; ready: boolean[]; state: RoundState }
export interface SortingState {
  rules: SortingRules;
  rounds: RoundRecord[];
  /** 1-based index of the round on the screen. */
  round: number;
  phase: SortingPhase;
  step: number;
  /** When the current phase began. */
  since: number;
  /** The choice timer counts from here. */
  startedAt: number;
  online: boolean[];
  offlineSince: (number | null)[];
  absent: boolean[];
  /** null — no server host (simulation): tables then turn by themselves. */
  screen: { shared: boolean; online: boolean; offlineSince: number | null; away: boolean } | null;
  /** The round as it was before a skip or a restart. Choices made elsewhere since then stay. */
  undo: { text: string; until: number; record: RoundRecord; round: number; phase: SortingPhase } | null;
  over: boolean;
}
type Ctx = GameContext<SortingRules>;

export function publicItem(c: Item): PublicItem {
  return { id: c.id, kind: c.kind, name: c.name, title: c.title, image: { ...c.image } };
}
function publicBlock(b: Block): PublicBlock {
  const base = { id: b.id, title: b.title };
  return b.mode === "sort" ? { ...base, mode: "sort", categories: b.categories.map((c) => ({ ...c })), reveal: b.reveal }
    : b.mode === "pick" ? { ...base, mode: "pick", pick: b.pick, ordered: b.ordered } : { ...base, mode: "line" };
}
const record = (s: SortingState) => s.rounds[s.round - 1]!;
const block = (s: SortingState) => s.rules.blocks[record(s).block]!;
const cards = (s: SortingState, r: RoundRecord): PublicItem[] => r.items.map((id) => publicItem(s.rules.blocks[r.block]!.items.find((c) => c.id === id)!));
const validSeat = (s: SortingState, seat: number) => Number.isInteger(seat) && seat >= 0 && seat < s.online.length;
const patch = (s: SortingState, change: Partial<RoundRecord>, round = s.round): SortingState => ({ ...s, rounds: s.rounds.map((r, i) => i === round - 1 ? { ...r, ...change } : r) });

/** Every change of the screen goes through here: a new step makes older commands stale. */
function show(s: SortingState, phase: SortingPhase, now: number, round = s.round): SortingState {
  return { ...s, round, phase, step: s.step + 1, since: now, undo: null };
}
/** Opens a round for choosing. Earlier choices stay. Ready marks survive only while somebody at the table is still
 * awaited: a round that lacks nobody but a dropped phone must not close by itself. */
function open(s: SortingState, round: number, now: number): SortingState {
  const next = show(patch(s, { state: "open" }, round), "choose", now, round);
  const waiting = record(next).ready.some((ready, seat) => !ready && next.online[seat]);
  return { ...(waiting ? next : patch(next, { ready: next.online.map(() => false) })), startedAt: now };
}
/** Leaves the current round for the first one still open. */
function leave(s: SortingState, now: number): SortingState {
  const next = s.rounds.findIndex((r) => r.state === "open");
  if (next >= 0) return open(s, next + 1, now);
  const finale = show(s, "finale", now);
  return s.screen ? finale : { ...finale, over: true };
}
const table = (s: SortingState, now: number) => show(patch(s, { state: "done" }), "review", now);
/** Turns to a round of the list: a played one shows its table, any other is chosen again. */
const visit = (s: SortingState, round: number, now: number) => s.rounds[round - 1]!.state === "done" ? show(s, "review", now, round) : open(s, round, now);

/** Everybody present is ready. Without a single ready player online the round waits: the network may be down for all. */
function settle(s: SortingState, now: number): SortingState {
  if (s.phase !== "choose") return s;
  const { ready } = record(s);
  return ready.every((r, seat) => r || s.absent[seat]) && ready.some((r, seat) => r && s.online[seat]) ? show(s, "countdown", now) : s;
}

function applyAction(s: SortingState, seat: number, action: ParsedAction, ctx: Ctx) {
  if (!validSeat(s, seat)) return actionError("bad_seat", "Нет такого места");
  if (action.round !== s.round) return actionError("stale_round", "Этот раунд уже сменился");
  if (s.phase !== "choose") return actionError("closed", "Выбор уже закрыт");
  const b = block(s), { choices, ready: marks, items } = record(s), own = choices[seat]!;
  const wrong = () => actionError("wrong_mode", "В этом раунде выбирают иначе");
  const incomplete = (text: string) => actionError("incomplete", text);
  let choice: Choice = own, ready = false;
  if (action.type === "ready") {
    if (action.ready && !isComplete(own)) return incomplete("Сначала закончите выбор");
    ready = action.ready;
  } else if (action.type === "pick") {
    if (b.mode !== "pick") return wrong();
    if (action.order.length !== b.pick) return actionError("bad_order", `Мест должно быть ${b.pick}`);
    const chosen = action.order.filter((id) => id !== null);
    if (chosen.some((id) => !items.includes(id))) return actionError("unknown_item", "Такой карточки нет в раунде");
    if (new Set(chosen).size !== chosen.length) return actionError("bad_order", "Карточка может занять только одно место");
    choice = { mode: "pick", order: [...action.order] };
    if (action.ready && !isComplete(choice)) return incomplete(`Выберите карточек: ${b.pick}`);
    ready = action.ready;
  } else if (action.type === "line") {
    if (b.mode !== "line") return wrong();
    choice = { mode: "line", line: action.line };
    if (action.ready && !isComplete(choice)) return incomplete("Сначала выберите линию");
    ready = action.ready;
  } else {
    if (b.mode !== "sort" || own.mode !== "sort") return wrong();
    const known = (id: string) => b.categories.some((c) => c.id === id);
    if (action.type === "place") {
      if (!Object.hasOwn(own.placement, action.item)) return actionError("unknown_item", "Такой карточки нет в раунде");
      if (action.category !== null && !known(action.category)) return actionError("unknown_category", "Нет такой категории");
      choice = { mode: "sort", placement: put(own.placement, action.item, action.category, b) };
    } else {
      const fresh = emptyChoice(b, items) as Extract<Choice, { mode: "sort" }>;
      for (const { item, category } of action.placements) {
        if (!Object.hasOwn(fresh.placement, item)) return actionError("unknown_item", "Такой карточки нет в раунде");
        if (!known(category)) return actionError("unknown_category", "Нет такой категории");
        fresh.placement = put(fresh.placement, item, category, b);
      }
      if (!isComplete(fresh)) return incomplete(b.reveal === "category" ? "Разложите каждую карточку: в категории capacity one ровно по одной, в остальные только лишние" : "Разложите каждую карточку; в категорию capacity one помещается только одна");
      choice = fresh; ready = true;
    }
  }
  return settle(patch(s, { choices: choices.map((c, i) => i === seat ? choice : c), ready: marks.map((r, i) => i === seat ? ready : r) }), ctx.now);
}

function systemControl(s: SortingState, c: Extract<SortingControl, { type: "presence" | "screen" }>, now: number) {
  if (c.type === "screen") return { ...s, screen: { shared: c.shared, online: c.online, away: !c.online && (s.screen?.away ?? false),
    offlineSince: c.online || s.screen?.away ? null : s.screen?.offlineSince ?? now } };
  if (!validSeat(s, c.seat)) return actionError("bad_seat", "Нет такого места");
  const set = <T,>(list: T[], value: T) => list.map((v, i) => i === c.seat ? value : v);
  return settle({ ...s, online: set(s.online, c.online), absent: c.online ? set(s.absent, false) : s.absent,
    offlineSince: set(s.offlineSince, c.online || s.absent[c.seat] ? null : s.offlineSince[c.seat] ?? now) }, now);
}

function applyControl(s: SortingState, raw: unknown, ctx: GameControlContext<SortingRules>) {
  const parsed = controlSchema.safeParse(raw);
  if (!parsed.success) return actionError("bad_control", "Неизвестная команда");
  const c = parsed.data as SortingControl, { now } = ctx;
  if (c.type === "presence" || c.type === "screen")
    return ctx.role === "system" ? systemControl(s, c, now) : actionError("forbidden_control", "Команда доступна только серверу");
  if (ctx.role !== "host") return actionError("forbidden_control", "Управляет хозяин лобби");
  if (c.step !== s.step) return actionError("stale_step", "Экран уже сменился");
  const no = () => actionError("bad_moment", "Сейчас это действие недоступно");
  const current = record(s), playing = s.phase === "choose" || s.phase === "countdown" || s.phase === "reveal" || s.phase === "review";
  /** Keeps the state before a step that throws something away. */
  const risky = (text: string, next: SortingState): SortingState =>
    ({ ...next, undo: { text, until: now + UNDO_MS, record: current, round: s.round, phase: s.phase } });
  switch (c.type) {
    case "close": return s.phase === "choose" ? show(s, "countdown", now) : no();
    case "reopen": return s.phase === "countdown" ? { ...show(patch(s, { ready: current.ready.map(() => false) }), "choose", now), startedAt: now } : no();
    case "next":
      if (s.phase === "reveal") return table(s, now);
      if (s.phase !== "review") return no();
      return now - s.since < NEXT_GUARD_MS ? actionError("too_fast", "Таблица только что появилась") : leave(s, now);
    case "replay": return s.phase === "review" ? show(s, "reveal", now) : no();
    case "back":
      if (s.phase === "finale") return visit(s, s.rounds.length, now);
      return s.phase === "choose" && s.round > 1 ? visit(s, s.round - 1, now) : no();
    case "goto": {
      const to = s.rounds[c.round - 1];
      if (!to || (c.round === s.round && s.phase !== "finale")) return no();
      // A future round opens only in its turn.
      const first = s.rounds.findIndex((r) => r.state === "open") + 1;
      return to.state === "open" && c.round !== first ? no() : visit(s, c.round, now);
    }
    case "again": {
      if (s.phase !== "reveal" && s.phase !== "review") return no();
      const b = block(s);
      return risky(`Раунд ${s.round} начат заново`, open(patch(s, { choices: current.choices.map(() => emptyChoice(b, current.items)), ready: current.ready.map(() => false) }), s.round, now));
    }
    case "skip": return playing ? risky(`Раунд ${s.round} пропущен`, leave(patch(s, { state: "skipped" }), now)) : no();
    case "undo": {
      if (!s.undo || now > s.undo.until) return actionError("undo_expired", "Вернуть уже нельзя, откройте раунд из списка");
      const old: SortingState = { ...patch(s, s.undo.record, s.undo.round), round: s.undo.round };
      return s.undo.phase === "reveal" || s.undo.phase === "review" ? show(old, s.undo.phase, now) : open(old, s.undo.round, now);
    }
    case "finish": return s.phase === "finale" ? { ...s, over: true, step: s.step + 1, undo: null } : no();
  }
}

const shapeOf = (s: SortingState): RevealShape => {
  const b = block(s);
  return { mode: b.mode, ordered: b.mode === "pick" && b.ordered && b.pick > 1, pick: b.mode === "pick" ? b.pick : 1, items: b.mode === "sort" ? sortSteps(b, record(s).items.length) : record(s).items.length, seats: s.online.length };
};
function phaseEnds(s: SortingState): number | null {
  if (s.phase === "countdown") return s.since + COUNTDOWN_MS;
  if (s.phase === "reveal") return s.since + revealMs(s.rules.tempo, shapeOf(s));
  if (s.phase === "review") return s.screen ? null : s.since;
  if (s.phase === "finale") return s.over ? null : s.since + FINALE_OPEN_MS;
  return s.rules.choiceSeconds > 0 ? s.startedAt + s.rules.choiceSeconds * 1000 : null;
}
function nextWakeAt(s: SortingState): number | null {
  if (s.over) return null;
  const times = [phaseEnds(s), s.screen?.offlineSince == null ? null : s.screen.offlineSince + ABSENT_MS,
    ...(s.phase === "choose" ? s.offlineSince.map((at) => at === null ? null : at + ABSENT_MS) : [])].filter((t): t is number => t !== null);
  return times.length ? Math.min(...times) : null;
}
function wake(s: SortingState, ctx: Ctx): SortingState {
  const { now } = ctx;
  if (s.screen?.offlineSince != null && now >= s.screen.offlineSince + ABSENT_MS) return { ...s, screen: { ...s.screen, offlineSince: null, away: true } };
  const ends = phaseEnds(s);
  if (ends !== null && now >= ends) {
    if (s.phase === "choose") return show(s, "countdown", now);
    if (s.phase === "countdown") return show(s, "reveal", now);
    if (s.phase === "reveal") return table(s, now);
    if (s.phase === "review") return leave(s, now);
    return { ...s, over: true, step: s.step + 1, undo: null };
  }
  if (s.phase !== "choose") return s;
  const gone = s.offlineSince.map((at) => at !== null && now >= at + ABSENT_MS);
  return settle({ ...s, absent: s.absent.map((a, i) => a || gone[i]!), offlineSince: s.offlineSince.map((at, i) => gone[i] ? null : at) }, now);
}

const played = (s: SortingState): PlayedRound[] => s.rounds.flatMap((r) => r.state === "done" ? [{ block: r.block, title: r.title, asked: r.asked || s.rules.blocks[r.block]!.rounds === 1, blockRound: r.blockRound, items: cards(s, r), choices: r.choices }] : []);

function view(s: SortingState, seat: number | null): SortingView {
  const own = seat !== null && validSeat(s, seat) ? seat : null, r = record(s), shared = s.screen?.shared ?? false;
  // The results carry their own summary: the last round may be skipped and still come back.
  // With a shared screen the players' own devices must not run ahead of it, unless it is gone.
  const visible = s.phase === "review" || (s.phase === "reveal" && (own === null || !shared || s.screen!.away));
  return {
    phase: s.phase, step: s.step, round: s.round, totalRounds: s.rounds.length, rounds: s.rounds.map((x) => x.state), title: r.title, block: publicBlock(block(s)),
    items: cards(s, r), seat: own,
    players: r.ready.map((ready, i) => ({ seat: i, ready, online: s.online[i]! })),
    mine: own === null ? null : r.choices[own]!, table: visible ? r.choices : null,
    watchScreen: s.phase === "reveal" && !visible, sharedScreen: shared, screenOnline: s.screen?.online ?? true,
    undo: s.undo ? { text: s.undo.text, until: s.undo.until } : null,
    startedAt: s.startedAt, choiceEndsAt: s.phase === "choose" ? phaseEnds(s) : null, countdownEndsAt: s.phase === "countdown" ? phaseEnds(s) : null,
    revealStartedAt: s.phase === "reveal" ? s.since : null, reviewStartedAt: s.phase === "review" ? s.since : null,
    finale: s.phase === "finale" ? buildFinale(s.rules.blocks, played(s), s.online.length) : null,
  };
}

/** A random complete choice that respects capacities. */
function randomChoice(s: SortingState, ctx: Ctx): SortingAction {
  const b = block(s), { items } = record(s);
  if (b.mode === "line") return { type: "line", round: s.round, line: ctx.rng.int(0, LINES.length - 1), ready: true };
  if (b.mode === "pick") return { type: "pick", round: s.round, order: ctx.rng.shuffle(items).slice(0, b.pick), ready: true };
  const free = ctx.rng.shuffle(b.categories.filter((c) => c.capacity === "one").map((c) => c.id));
  const any = b.categories.filter((c) => c.capacity === "any").map((c) => c.id);
  return { type: "sort", round: s.round, placements: items.map((item, i) => ({ item,
    category: free.length && (!any.length || (b.reveal === "category" && items.length - i <= free.length) || ctx.rng.next() < .5) ? free.shift()! : ctx.rng.pick(any) })) };
}

function plan(rules: SortingRules, seats: number, shuffle: (ids: string[]) => string[]): RoundRecord[] {
  return rules.blocks.flatMap((b, index) => {
    const exact = new Set(b.questions.slice(0, b.rounds).flatMap((q) => q.items ?? []));
    const pool = shuffle(b.items.map((c) => c.id).filter((id) => !exact.has(id)));
    return Array.from({ length: b.rounds }, (_, r): RoundRecord => {
      const question = b.questions[r], items = question?.items ?? pool.splice(0, cardsOf(b));
      return { block: index, blockRound: r + 1, title: question?.title ?? b.title, asked: question !== undefined, items, state: "open",
        choices: Array.from({ length: seats }, () => emptyChoice(b, items)), ready: Array.from({ length: seats }, () => false) };
    });
  });
}

/** What an AI seat is asked to send. */
function playerForm(v: SortingView): PlayerActionForm {
  const ids = v.items.map((i) => i.id), b = v.block;
  if (b.mode === "line") return { type: "line", description: `${v.title}. Карточки стоят в сетке 3×3 по порядку items, слева направо, сверху вниз. Заберите одну линию из трёх, остальные шесть теряются. line: ${LINE_NAMES.map((name, i) => `${i} — ${name}`).join(", ")}.`,
    fields: { round: v.round, line: { type: "integer", minimum: 0, maximum: LINES.length - 1 }, ready: true } };
  if (b.mode === "pick") return { type: "pick", description: `${v.title}. Выберите карточек: ${b.pick}, без повторов.${b.ordered && b.pick > 1 ? " Порядок — это места, первая карточка на первом." : ""}`,
    fields: { round: v.round, order: { type: "array", minItems: b.pick, maxItems: b.pick, uniqueItems: true, items: { enum: ids } }, ready: true } };
  return { type: "sort", description: "Разложите каждую карточку раунда ровно один раз: персонажа или произведение, см. items[].kind. В категорию capacity one помещается только одна." + (b.reveal === "category" ? " Все категории capacity one должны быть заполнены, в остальные идут только лишние карточки." : ""),
    fields: { round: v.round, placements: { type: "array", minItems: ids.length, maxItems: ids.length, items: { type: "object", additionalProperties: false,
      required: ["item", "category"], properties: { item: { enum: ids }, category: { enum: b.categories.map((c) => c.id) } } } } } };
}

function observe(v: SortingView) {
  const shown = v.phase === "review" ? v.table : null, ids = v.items.map((i) => i.id), name = (id: string) => v.items.find((i) => i.id === id)!.name;
  const label = (choice: Choice): string => {
    if (choice.mode === "sort") return v.items.map((i) => `${i.name} — ${v.block.mode === "sort" ? v.block.categories.find((c) => c.id === choice.placement[i.id])?.label ?? "не успел" : ""}`).join(", ");
    const list = taken(choice, ids);
    return list.length ? `${choice.mode === "line" ? `${LINE_NAMES[choice.line!]}: ` : ""}${list.map(name).join(", ")}` : "не успел";
  };
  const answers = shown?.map(label), same = answers && answers.length > 1 && new Set(answers).size === 1 && !isEmpty(shown![0]!);
  return {
    state: { phase: v.phase, round: v.round, totalRounds: v.totalRounds, mode: v.block.mode, title: v.title, players: v.players,
      items: v.items.map((item) => ({ kind: item.kind, name: item.name, title: item.title })), ...(answers ? { answers } : {}),
      ...(v.finale ? { finale: v.finale.blocks.map((b) => ({ title: b.title, leaders: b.leaders.map((l) => ({ label: l.label, items: l.items.map((i) => i.name), note: l.note })) })) } : {}) },
    ...(answers ? { comment: { key: `${v.round}-${hash(answers.join("|"))}`, text: same ? `Раунд ${v.round}: единогласно ${answers[0]}` : `Раунд ${v.round}: мнения разошлись` } } : {}),
  };
}

/** A replayed round is a new thing to comment on, the same table shown twice is not. */
const hash = (text: string) => [...text].reduce((h, c) => (h * 31 + c.codePointAt(0)!) >>> 0, 7).toString(36);

const RESULT: RoundResult = { winners: [], losers: [], draw: false, reason: "sorted", summary: "итоги на экране" };

export const sorting = defineGame<SortingRules, SortingVisual, SortingState, ParsedAction, SortingView>({
  id: "sorting", version: 2, title: "Раскладка", kind: "turn",
  summary: "Раскладывайте по категориям, выбирайте лучших, составляйте топы и спасайте линии с телефонов, а общий экран раскроет, кто что выбрал",
  seriesSchema: seriesSchema.unwrap().extend({
    rounds: z.literal(1, { error: "Раунды задаются в rules.blocks[].rounds; series.rounds должно быть 1" }).default(1)
      .meta({ description: "Всегда 1: раунды игры задаются в блоках" }),
  }).prefault({}),
  rulesSchema, visualSchema, actionSchema, checkRules,
  secretRules: true, sharedScreen: true,
  info: SORTING_INFO, tuning: SORTING_TUNING, promptExamples: SORTING_PROMPT_EXAMPLES, examplePresetId: "kiss-marry-kill",
  summarizeConfig: summarizeSortingConfig,
  seats: (rules) => ({ min: 1, max: rules.players }),
  setup: (ctx) => {
    const rules = structuredClone(ctx.rules), all = <T,>(value: T) => Array.from({ length: ctx.seats }, () => value);
    return { rules, rounds: plan(rules, ctx.seats, (ids) => ctx.rng.shuffle(ids)), round: 1, phase: "choose", step: 1, since: ctx.now, startedAt: ctx.now,
      online: all(true), offlineSince: all(null), absent: all(false), screen: null, undo: null, over: false };
  },
  // Ready seats stay listed: a choice can change until the round closes.
  currentSeats: (s) => s.phase === "choose" ? s.online.map((_, seat) => seat) : [],
  turnId: (s) => s.step,
  turnBudgetSeconds: () => 0,
  timeoutPolicy: "skip",
  hasLegalAction: (s, seat) => s.phase === "choose" && validSeat(s, seat) && !record(s).ready[seat],
  sampleAction: (s, seat, ctx) => s.phase === "choose" && validSeat(s, seat) && !record(s).ready[seat] ? actionSchema.parse(randomChoice(s, ctx)) : null,
  legalActions: (s, seat, ctx) => s.phase === "choose" && validSeat(s, seat) && !record(s).ready[seat] ? [actionSchema.parse(randomChoice(s, ctx))] : [],
  playerActions: (v, seat) => v.seat === seat && v.phase === "choose" && !v.players[seat]?.ready ? [playerForm(v)] : [],
  applyAction, applyControl, nextWakeAt, wake,
  roundResult: (s) => s.over ? RESULT : null,
  view,
  // Questions are as much a surprise as the cards.
  presentRules: (r) => ({ ...r, blocks: r.blocks.map((b) => ({ ...b, items: [], questions: [] })) }),
  guide: SORTING_GUIDE, presets: SORTING_PRESETS,
  ai: [
    { role: "observer", description: "Следит за общим экраном: кто готов и что получилось в таблице.", example: "Подведи итог раунда." },
    { role: "commentator", description: "Комментирует таблицу после раскрытия.", example: "Отмечай раунды, где все выбрали одно и то же." },
  ],
  observeForAgent: observe,
  slots: [
    { path: "rules.blocks[].items[].image", title: "Портрет или постер", accepts: ["asset", "preset"], advice: "Персонаж: вертикальный портрет от 400×560, лицо в верхней половине. kind poster: официальный постер целиком от 400×560, название и края не обрезаются. demo — только учебные" },
    { path: "rules.blocks[].categories[].image", title: "Картинка категории", accepts: ["asset"], advice: "Квадрат от 256×256 на прозрачном фоне. Видна всем до игры" },
    { path: "visual.background", title: "Фон", accepts: ["asset"], advice: "16:9 от 1280×720, без персонажей игры: фон виден заранее" },
  ],
  themes: [
    { id: "holo", title: "Голограмма", description: "Тёмная сцена, светящиеся линии, луч сканирования. Общий случай, фантастика, экшен" },
    { id: "manga", title: "Манга", description: "Бумага, растр, тушь, печать с размаха. Тир-листы, комедия, Smash/Pass" },
    { id: "sakura", title: "Сакура", description: "Мягкий свет, лепестки, плавные развороты. Романтика, повседневность" },
    { id: "arcade", title: "Аркада", description: "Солнечный пиксельный уровень, выбор бойца, ступенчатые движения. Весёлые раунды, капитаны, игры" },
    { id: "matsuri", title: "Мацури", description: "Ночной фестиваль: бумажные фонари, таблички эма, фейерверк. Топы и финал вечера" },
  ],
  visualCatalog: {
    tones: { love: "романтика, сердце", gold: "ценность, лучшее", danger: "отказ, смерть", fire: "жарко, круто", fresh: "свежо, да", calm: "спокойно, норм", sky: "легко, дружба", magic: "загадка, редкость", neutral: "без оценки", dark: "дно, забыть" } satisfies Record<(typeof TONES)[number], string>,
    icons: { heart: "сердце", ring: "кольцо", blade: "клинок", star: "звезда", crown: "корона", bolt: "молния", flame: "огонь", leaf: "лист", up: "вверх", down: "вниз", question: "вопрос", moon: "луна", shield: "щит", flag: "флаг", home: "дом", dot: "точка" } satisfies Record<(typeof ICONS)[number], string>,
  },
});
