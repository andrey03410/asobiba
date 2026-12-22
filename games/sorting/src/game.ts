import { actionError, defineGame, seriesSchema, type GameContext, type GameControlContext, type RoundResult } from "@asobiba/sdk";
import { z } from "zod";
import { buildFinale, type Finale, type PlayedRound, type Placement, type PublicItem } from "./finale";
import { SORTING_GUIDE } from "./guide";
import { SORTING_INFO, SORTING_PROMPT_EXAMPLES, SORTING_TUNING, summarizeSortingConfig } from "./information";
import { SORTING_PRESETS } from "./presets";
import { checkRules, rulesSchema, TONES, ICONS, visualSchema, type Block, type Category, type Item, type SortingRules, type SortingVisual } from "./rules";
import { ABSENT_MS, COUNTDOWN_MS, NEXT_GUARD_MS, revealMs } from "./timing";

const key = z.string().min(1).max(60);
export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("place"), round: z.int().positive(), item: key, category: key.nullable() }),
  z.strictObject({ type: z.literal("ready"), round: z.int().positive(), ready: z.boolean() }),
  z.strictObject({ type: z.literal("sort"), round: z.int().positive(), placements: z.array(z.strictObject({ item: key, category: key })).min(1).max(6) }),
]);
export type SortingAction = z.output<typeof actionSchema>;

const seatField = z.int().min(0);
export const controlSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("presence"), seat: seatField, online: z.boolean() }),
  z.strictObject({ type: z.literal("host-seat"), seat: seatField.nullable() }),
  z.strictObject({ type: z.literal("close"), round: z.int().positive() }),
  z.strictObject({ type: z.literal("next"), round: z.int().positive(), phase: z.enum(["reveal", "review"]) }),
]);
export type SortingControl = z.output<typeof controlSchema>;

export type SortingPhase = "choose" | "countdown" | "reveal" | "review" | "finished";
export interface PublicBlock { id: string; title: string; ordered: boolean; categories: Category[] }

export interface SortingView {
  phase: SortingPhase;
  /** 1-based, across all blocks. */
  round: number;
  totalRounds: number;
  block: PublicBlock;
  blockRound: number;
  blockRounds: number;
  /** Characters of this round only. Future sets never leave the server. */
  items: PublicItem[];
  seat: number | null;
  players: { seat: number; ready: boolean; online: boolean }[];
  /** The viewer's own choice; null for spectators. */
  mine: Placement | null;
  /** Everybody's choice by seat; null while it must stay hidden from this viewer. */
  table: Placement[] | null;
  /** The reveal is running on the shared screen, this viewer waits for the table. */
  watchScreen: boolean;
  /** The host watches from outside the seats: there is one screen for everybody. */
  sharedScreen: boolean;
  startedAt: number;
  choiceEndsAt: number | null;
  countdownEndsAt: number | null;
  revealStartedAt: number | null;
  revealEndsAt: number | null;
  reviewStartedAt: number | null;
  finishedAt: number | null;
  finale: Finale | null;
}

interface PlannedRound { block: number; blockRound: number; items: string[] }
export interface SortingState {
  rules: SortingRules;
  plan: PlannedRound[];
  round: number;
  phase: SortingPhase;
  placements: Placement[];
  ready: boolean[];
  online: boolean[];
  offlineSince: (number | null)[];
  absent: boolean[];
  /** undefined — no server host (simulation): the table then turns by itself. */
  hostSeat?: number | null;
  history: PlayedRound[];
  startedAt: number;
  countdownEndsAt: number | null;
  revealStartedAt: number | null;
  revealEndsAt: number | null;
  reviewStartedAt: number | null;
  finishedAt: number | null;
}
type Ctx = GameContext<SortingRules>;

export function publicItem(c: Item): PublicItem {
  return { id: c.id, kind: c.kind, name: c.name, title: c.title, image: { ...c.image } };
}
function publicBlock(b: Block): PublicBlock {
  return { id: b.id, title: b.title, ordered: b.ordered, categories: b.categories.map((c) => ({ ...c })) };
}
const planned = (s: SortingState) => s.plan[s.round - 1]!;
const block = (s: SortingState) => s.rules.blocks[planned(s).block]!;
function items(s: SortingState): Item[] {
  const b = block(s);
  return planned(s).items.map((id) => b.items.find((c) => c.id === id)!);
}
const emptyPlacement = (ids: string[]): Placement => Object.fromEntries(ids.map((id) => [id, null]));
const complete = (p: Placement) => Object.values(p).every((v) => v !== null);
const validSeat = (s: SortingState, seat: number) => Number.isInteger(seat) && seat >= 0 && seat < s.placements.length;

function openRound(s: SortingState, round: number, now: number): SortingState {
  const ids = s.plan[round - 1]!.items;
  return { ...s, round, phase: "choose", placements: s.placements.map(() => emptyPlacement(ids)), ready: s.ready.map(() => false),
    startedAt: now, countdownEndsAt: null, revealStartedAt: null, revealEndsAt: null, reviewStartedAt: null };
}
function lock(s: SortingState, now: number): SortingState {
  return { ...s, phase: "countdown", countdownEndsAt: now + COUNTDOWN_MS };
}
/** Everybody present is ready. Without a single ready player online the round waits: the network may be down for all. */
function settle(s: SortingState, now: number): SortingState {
  if (s.phase !== "choose") return s;
  const present = s.ready.flatMap((ready, seat) => s.absent[seat] ? [] : [ready]);
  return present.every(Boolean) && s.ready.some((ready, seat) => ready && s.online[seat]) ? lock(s, now) : s;
}
function put(p: Placement, item: string, category: string | null, categories: Category[]): Placement {
  const next = { ...p, [item]: category };
  if (category !== null && categories.find((c) => c.id === category)?.capacity === "one")
    for (const other of Object.keys(next)) if (other !== item && next[other] === category) next[other] = null;
  return next;
}
function advance(s: SortingState, now: number): SortingState {
  const history = [...s.history, { blockId: block(s).id, items: items(s).map(publicItem), bySeat: s.placements }];
  if (s.round < s.plan.length) return openRound({ ...s, history }, s.round + 1, now);
  return { ...s, history, phase: "finished", finishedAt: now };
}

function applyAction(s: SortingState, seat: number, action: SortingAction, ctx: Ctx) {
  if (!validSeat(s, seat)) return actionError("bad_seat", "Нет такого места");
  if (action.round !== s.round) return actionError("stale_round", "Этот раунд уже сменился");
  if (s.phase !== "choose") return actionError("closed", "Выбор уже закрыт");
  const { categories } = block(s);
  const own = s.placements[seat]!;
  const known = (id: string) => categories.some((c) => c.id === id);
  let placement = own;
  let ready = false;
  if (action.type === "ready") {
    if (action.ready && !complete(own)) return actionError("incomplete", "Сначала разложите все карточки");
    ready = action.ready;
  } else if (action.type === "place") {
    if (!Object.hasOwn(own, action.item)) return actionError("unknown_item", "Такой карточки нет в раунде");
    if (action.category !== null && !known(action.category)) return actionError("unknown_category", "Нет такой категории");
    placement = put(own, action.item, action.category, categories);
  } else {
    placement = emptyPlacement(Object.keys(own));
    for (const { item, category } of action.placements) {
      if (!Object.hasOwn(own, item)) return actionError("unknown_item", "Такой карточки нет в раунде");
      if (!known(category)) return actionError("unknown_category", "Нет такой категории");
      placement = put(placement, item, category, categories);
    }
    if (!complete(placement)) return actionError("incomplete", "Разложите каждую карточку; в категорию capacity one помещается только одна");
    ready = true;
  }
  return settle({ ...s, placements: s.placements.map((p, i) => i === seat ? placement : p), ready: s.ready.map((r, i) => i === seat ? ready : r) }, ctx.now);
}

function applyControl(s: SortingState, raw: unknown, ctx: GameControlContext<SortingRules>) {
  const parsed = controlSchema.safeParse(raw);
  if (!parsed.success) return actionError("bad_control", "Неизвестная команда");
  const c = parsed.data;
  if (c.type === "presence" || c.type === "host-seat") {
    if (ctx.role !== "system") return actionError("forbidden_control", "Команда доступна только серверу");
    if (c.type === "host-seat") return c.seat === null || validSeat(s, c.seat) ? { ...s, hostSeat: c.seat } : actionError("bad_seat", "Нет такого места");
    if (!validSeat(s, c.seat)) return actionError("bad_seat", "Нет такого места");
    const set = <T,>(list: T[], value: T) => list.map((v, i) => i === c.seat ? value : v);
    return settle({ ...s, online: set(s.online, c.online), absent: c.online ? set(s.absent, false) : s.absent,
      offlineSince: set(s.offlineSince, c.online || s.absent[c.seat] ? null : s.offlineSince[c.seat] ?? ctx.now) }, ctx.now);
  }
  if (ctx.role !== "host") return actionError("forbidden_control", "Управляет хозяин лобби");
  if (c.round !== s.round) return actionError("stale_round", "Этот раунд уже сменился");
  if (c.type === "close") return s.phase === "choose" ? lock(s, ctx.now) : actionError("closed", "Выбор уже закрыт");
  if (c.phase !== s.phase) return actionError("stale_phase", "Экран уже сменился");
  if (s.phase === "reveal") return { ...s, phase: "review" as const, revealEndsAt: ctx.now, reviewStartedAt: ctx.now };
  if (ctx.now - (s.reviewStartedAt ?? 0) < NEXT_GUARD_MS) return actionError("too_fast", "Таблица только что появилась");
  return advance(s, ctx.now);
}

function nextWakeAt(s: SortingState): number | null {
  if (s.phase === "countdown") return s.countdownEndsAt;
  if (s.phase === "reveal") return s.revealEndsAt;
  if (s.phase === "review") return s.hostSeat === undefined ? s.reviewStartedAt : null;
  if (s.phase !== "choose") return null;
  const times = s.offlineSince.flatMap((at) => at === null ? [] : [at + ABSENT_MS]);
  if (s.rules.choiceSeconds > 0) times.push(s.startedAt + s.rules.choiceSeconds * 1000);
  return times.length ? Math.min(...times) : null;
}
function wake(s: SortingState, ctx: Ctx): SortingState {
  const { now } = ctx;
  if (s.phase === "countdown") return { ...s, phase: "reveal", revealStartedAt: now, revealEndsAt: now + revealMs(s.rules.tempo, planned(s).items.length, s.placements.length) };
  if (s.phase === "reveal") return { ...s, phase: "review", reviewStartedAt: now };
  if (s.phase === "review") return s.hostSeat === undefined ? advance(s, now) : s;
  if (s.phase !== "choose") return s;
  if (s.rules.choiceSeconds > 0 && now >= s.startedAt + s.rules.choiceSeconds * 1000) return lock(s, now);
  const gone = s.offlineSince.map((at) => at !== null && now >= at + ABSENT_MS);
  return settle({ ...s, absent: s.absent.map((a, i) => a || gone[i]!), offlineSince: s.offlineSince.map((at, i) => gone[i] ? null : at) }, now);
}

function view(s: SortingState, seat: number | null): SortingView {
  const own = seat !== null && validSeat(s, seat) ? seat : null;
  const p = planned(s), b = block(s);
  // With a shared screen the players' own devices must not run ahead of it.
  const screen = s.hostSeat === null;
  const open = s.phase === "review" || s.phase === "finished" || (s.phase === "reveal" && (own === null || !screen));
  return {
    phase: s.phase, round: s.round, totalRounds: s.plan.length, block: publicBlock(b), blockRound: p.blockRound, blockRounds: b.rounds,
    items: items(s).map(publicItem), seat: own,
    players: s.ready.map((ready, i) => ({ seat: i, ready, online: s.online[i]! })),
    mine: own === null ? null : { ...s.placements[own]! },
    table: open ? s.placements.map((x) => ({ ...x })) : null,
    watchScreen: s.phase === "reveal" && !open, sharedScreen: screen,
    startedAt: s.startedAt, choiceEndsAt: s.phase === "choose" && s.rules.choiceSeconds > 0 ? s.startedAt + s.rules.choiceSeconds * 1000 : null,
    countdownEndsAt: s.phase === "countdown" ? s.countdownEndsAt : null,
    revealStartedAt: s.revealStartedAt, revealEndsAt: s.revealEndsAt, reviewStartedAt: s.reviewStartedAt, finishedAt: s.finishedAt,
    finale: s.phase === "finished" ? buildFinale(s.rules.blocks.map(publicBlock), s.history, s.placements.length) : null,
  };
}

/** A random complete choice that respects capacities. */
function randomSort(s: SortingState, ctx: Ctx): SortingAction {
  const { categories } = block(s);
  const free = ctx.rng.shuffle(categories.filter((c) => c.capacity === "one").map((c) => c.id));
  const any = categories.filter((c) => c.capacity === "any").map((c) => c.id);
  return { type: "sort", round: s.round, placements: planned(s).items.map((item) => ({ item,
    category: free.length && (!any.length || ctx.rng.next() < .5) ? free.shift()! : ctx.rng.pick(any) })) };
}

const RESULT: RoundResult = { winners: [], losers: [], draw: false, reason: "sorted", summary: "итоги на экране" };

export const sorting = defineGame<SortingRules, SortingVisual, SortingState, SortingAction, SortingView>({
  id: "sorting", version: 1, title: "Раскладка", kind: "turn",
  summary: "Разложите персонажей, аниме или что угодно по категориям с телефонов и смотрите раскрытие на общем экране",
  seriesSchema: seriesSchema.unwrap().extend({
    rounds: z.literal(1, { error: "Раунды задаются в rules.blocks[].rounds; series.rounds должно быть 1" }).default(1)
      .meta({ description: "Всегда 1: раунды игры задаются в блоках" }),
  }).prefault({}),
  rulesSchema, visualSchema, actionSchema, checkRules,
  secretRules: true, needsHostSeat: true,
  info: SORTING_INFO, tuning: SORTING_TUNING, promptExamples: SORTING_PROMPT_EXAMPLES, examplePresetId: "kiss-marry-kill",
  summarizeConfig: summarizeSortingConfig,
  seats: (rules) => ({ min: 1, max: rules.players }),
  setup: (ctx) => {
    const rules = structuredClone(ctx.rules);
    const plan = rules.blocks.flatMap((b, index): PlannedRound[] => {
      const ids = ctx.rng.shuffle(b.items.map((c) => c.id));
      return Array.from({ length: b.rounds }, (_, r) => ({ block: index, blockRound: r + 1, items: ids.slice(r * b.perRound, (r + 1) * b.perRound) }));
    });
    const seats = Array.from({ length: ctx.seats }, (_, i) => i);
    const base: SortingState = { rules, plan, round: 1, phase: "choose", placements: seats.map(() => ({})), ready: seats.map(() => false),
      online: seats.map(() => true), offlineSince: seats.map(() => null), absent: seats.map(() => false), history: [], startedAt: ctx.now,
      countdownEndsAt: null, revealStartedAt: null, revealEndsAt: null, reviewStartedAt: null, finishedAt: null };
    return openRound(base, 1, ctx.now);
  },
  // Ready seats stay listed: a choice can change until the round closes.
  currentSeats: (s) => s.phase === "choose" ? s.ready.map((_, seat) => seat) : [],
  turnId: (s) => `${s.round}:${s.phase}`,
  turnBudgetSeconds: () => 0,
  timeoutPolicy: "skip",
  hasLegalAction: (s, seat) => s.phase === "choose" && validSeat(s, seat) && !s.ready[seat],
  sampleAction: (s, seat, ctx) => s.phase === "choose" && validSeat(s, seat) && !s.ready[seat] ? randomSort(s, ctx) : null,
  legalActions: (s, seat, ctx) => s.phase === "choose" && validSeat(s, seat) && !s.ready[seat] ? [randomSort(s, ctx)] : [],
  playerActions: (v, seat) => v.seat === seat && v.phase === "choose" && !v.players[seat]?.ready ? [{
    type: "sort",
    description: "Разложите каждую карточку раунда ровно один раз: персонажа или произведение, см. items[].kind. В категорию capacity one помещается только одна.",
    fields: { round: v.round, placements: { type: "array", minItems: v.items.length, maxItems: v.items.length, items: { type: "object", additionalProperties: false,
      required: ["item", "category"], properties: { item: { enum: v.items.map((i) => i.id) }, category: { enum: v.block.categories.map((c) => c.id) } } } } },
  }] : [],
  applyAction, applyControl, nextWakeAt, wake,
  roundResult: (s) => s.phase === "finished" ? RESULT : null,
  view,
  presentRules: (r) => ({ players: r.players, choiceSeconds: r.choiceSeconds, tempo: r.tempo, blocks: r.blocks.map((b) => ({ id: b.id, title: b.title,
    categories: b.categories.map((c) => ({ ...c })), ordered: b.ordered, perRound: b.perRound, rounds: b.rounds, items: [], poolSize: b.poolSize, contents: b.contents })) }),
  guide: SORTING_GUIDE, presets: SORTING_PRESETS,
  ai: [
    { role: "observer", description: "Следит за общим экраном: кто готов и что получилось в таблице.", example: "Подведи итог раунда." },
    { role: "commentator", description: "Комментирует таблицу после раскрытия.", example: "Отмечай раунды, где все выбрали одно и то же." },
  ],
  observeForAgent: (v) => {
    const shown = v.phase === "review" || v.phase === "finished" ? v.table : null;
    const label = (id: string | null | undefined) => v.block.categories.find((c) => c.id === id)?.label ?? "не успел";
    const same = shown && shown.length > 1 ? v.items.filter((item) => shown.every((p) => p[item.id] && p[item.id] === shown[0]![item.id])) : [];
    return {
      state: { phase: v.phase, round: v.round, totalRounds: v.totalRounds, title: v.block.title, players: v.players,
        items: v.items.map((item) => ({ kind: item.kind, name: item.name, title: item.title, ...(shown ? { choices: shown.map((p) => label(p[item.id])) } : {}) })) },
      ...(shown ? { comment: { key: String(v.round), text: same.length
        ? `Раунд ${v.round}: единогласно ${same.map((item) => `${item.name} — ${label(shown[0]![item.id])}`).join(", ")}`
        : `Раунд ${v.round}: мнения разошлись` } } : {}),
    };
  },
  slots: [
    { path: "rules.blocks[].items[].image", title: "Портрет или постер", accepts: ["asset", "preset"], advice: "Персонаж: вертикальный портрет от 400×560, лицо в верхней половине. kind poster: официальный постер целиком от 400×560, название и края не обрезаются. demo — только учебные" },
    { path: "rules.blocks[].categories[].image", title: "Картинка категории", accepts: ["asset"], advice: "Квадрат от 256×256 на прозрачном фоне. Видна всем до игры" },
    { path: "visual.background", title: "Фон", accepts: ["asset"], advice: "16:9 от 1280×720, без персонажей игры: фон виден заранее" },
  ],
  themes: [
    { id: "holo", title: "Голограмма", description: "Тёмная сцена, светящиеся линии, луч сканирования. Общий случай, фантастика, экшен" },
    { id: "manga", title: "Манга", description: "Бумага, растр, тушь, печать с размаха. Тир-листы, комедия, Smash/Pass" },
    { id: "sakura", title: "Сакура", description: "Мягкий свет, лепестки, плавные развороты. Романтика, повседневность" },
  ],
  visualCatalog: {
    tones: { love: "романтика, сердце", gold: "ценность, лучшее", danger: "отказ, смерть", fire: "жарко, круто", fresh: "свежо, да", calm: "спокойно, норм", sky: "легко, дружба", magic: "загадка, редкость", neutral: "без оценки", dark: "дно, забыть" } satisfies Record<(typeof TONES)[number], string>,
    icons: { heart: "сердце", ring: "кольцо", blade: "клинок", star: "звезда", crown: "корона", bolt: "молния", flame: "огонь", leaf: "лист", up: "вверх", down: "вниз", question: "вопрос", moon: "луна", shield: "щит", flag: "флаг", home: "дом", dot: "точка" } satisfies Record<(typeof ICONS)[number], string>,
  },
});
