import { assetRef, type ConfigIssue } from "@asobiba/sdk";
import { z } from "zod";

const id = z.string().trim().min(1).max(60).regex(/^[a-zA-Z0-9_-]+$/, { error: "Латинские буквы, цифры, _ и -" });

/** Meaning of a category. The look picks the exact colour, so colours never clash. */
export const TONES = ["love", "gold", "danger", "fire", "fresh", "calm", "sky", "magic", "neutral", "dark"] as const;
export const ICONS = ["heart", "ring", "blade", "star", "crown", "bolt", "flame", "leaf", "up", "down", "question", "moon", "shield", "flag", "home", "dot"] as const;
export type Tone = (typeof TONES)[number];
export type IconId = (typeof ICONS)[number];

export const DEMO_PORTRAITS = [
  "akari", "ren", "yuzuru", "mio", "sora", "haru", "nana", "kai", "toma", "rin", "leo", "shin",
] as const;
export type DemoPortrait = (typeof DEMO_PORTRAITS)[number];
export const DEMO_POSTERS = ["tide", "beacon", "midnight", "orbit", "teahouse", "clockbirds", "lanterns", "glacier", "octopus", "northline"] as const;
export type DemoPoster = (typeof DEMO_POSTERS)[number];

export const portraitSchema = z.union([
  z.strictObject({ asset: assetRef() }),
  z.strictObject({ demo: z.enum([...DEMO_PORTRAITS, ...DEMO_POSTERS]).meta({ description: "Учебная картинка, только для примеров" }) }),
]);
export type Portrait = z.output<typeof portraitSchema>;

export const categorySchema = z.strictObject({
  id,
  label: z.string().trim().min(1).max(24).meta({ description: "Короткое название: Kiss, S, Берём" }),
  tone: z.enum(TONES).default("neutral").meta({ description: "Тон по смыслу; точный цвет подбирает облик" }),
  icon: z.enum(ICONS).default("dot").meta({ description: "Значок из набора" }),
  image: z.strictObject({ asset: assetRef() }).optional().meta({ description: "Своя картинка вместо значка. Видна всем до начала игры" }),
  capacity: z.enum(["one", "any"]).default("any").meta({ description: "one — ровно одна карточка, any — сколько угодно" }),
});
export type Category = z.output<typeof categorySchema>;

/** What lies on the table. A poster is shown whole, a portrait fills its card. */
export const ITEM_KINDS = ["character", "poster"] as const;
export const itemSchema = z.strictObject({
  id,
  kind: z.enum(ITEM_KINDS).default("character").meta({ description: "character — персонаж, портрет заполняет карточку. poster — аниме, игра, фильм или вещь: картинка видна целиком, без обрезки" }),
  name: z.string().trim().min(1).max(100).meta({ description: "Имя персонажа или название произведения" }),
  title: z.string().trim().max(120).default("").meta({ description: "Подпись под именем: у персонажа — его аниме, у постера — год, студия или ничего" }),
  image: portraitSchema,
  adult: z.boolean().default(false).meta({ description: "Персонажу по сюжету есть 18 лет. Обязательно true у персонажей в блоках с тоном love; постерам не нужно" }),
  shikimoriId: z.int().positive().optional(),
});
export type Item = z.output<typeof itemSchema>;

/** Safe to publish: tells the format of the pool, not what is in it. */
export function contentsOf(items: readonly { kind: Item["kind"] }[]): "characters" | "posters" | "mixed" | null {
  if (!items.length) return null;
  const posters = items.filter((item) => item.kind === "poster").length;
  return posters === 0 ? "characters" : posters === items.length ? "posters" : "mixed";
}

/** A round of its own: what is asked and, if it matters, exactly which cards lie on the table. */
export const questionSchema = z.strictObject({
  title: z.string().trim().min(1).max(60).meta({ description: "Вопрос раунда: Кого взять капитаном?" }),
  items: z.array(id).max(10).optional().meta({ description: "Точный набор карточек из пула блока. Без него набор случайный. В line порядок — это клетки сетки слева направо, сверху вниз" }),
});
export type Question = z.output<typeof questionSchema>;

const common = {
  id,
  title: z.string().trim().min(1).max(40).meta({ description: "Крупный заголовок на экране: Kiss / Marry / Kill. Виден до игры" }),
  rounds: z.int().min(1).max(40).default(5),
  questions: z.array(questionSchema).max(40).default([]).meta({ description: "Свои вопросы первых раундов по порядку, остальные спрашивают title блока. До раунда скрыты, как и карточки" }),
  items: z.array(itemSchema).max(400).default([]).meta({ description: "Пул блока. Случайные наборы собираются при старте, без повторов" }),
  poolSize: z.int().min(0).max(400).optional().meta({ description: "Размер пула; вычисляется сам" }),
  contents: z.enum(["characters", "posters", "mixed"]).optional().meta({ description: "Что в пуле; вычисляется само" }),
};
const sortSchema = z.strictObject({
  mode: z.literal("sort").meta({ description: "Разложить каждую карточку по категориям" }),
  ...common,
  categories: z.array(categorySchema).min(2).max(10),
  ordered: z.boolean().default(false).meta({ description: "Категории идут от лучшей к худшей: в финале строится общий тир-лист" }),
  perRound: z.int().min(1).max(6).default(3).meta({ description: "Сколько карточек в раунде" }),
  reveal: z.enum(["card", "category"]).default("card").meta({ description: "Раскрытие: card — по карточкам, куда положил каждый. category — по категориям на одно место: что туда поставил каждый, потом таблица «кто что собрал». Каждая такая категория обязана быть заполнена, в any уходит только лишнее" }),
});
const pickSchema = z.strictObject({
  mode: z.literal("pick").meta({ description: "Выбрать несколько карточек из показанных: лучшего, топ, кого спасти" }),
  ...common,
  perRound: z.int().min(2).max(10).default(6).meta({ description: "Сколько карточек показать" }),
  pick: z.int().min(1).max(5).default(1).meta({ description: "Сколько выбрать: 1 — лучший, 5 — топ-5" }),
  ordered: z.boolean().default(false).meta({ description: "true — места по порядку с очками, false — просто выбранные" }),
});
const lineSchema = z.strictObject({
  mode: z.literal("line").meta({ description: "Забрать ряд, столбец или диагональ сетки 3×3, остальные шесть теряются" }),
  ...common,
});

export const blockSchema = z.discriminatedUnion("mode", [sortSchema, pickSchema, lineSchema])
  .transform((block) => ({ ...block, poolSize: block.poolSize ?? block.items.length, contents: contentsOf(block.items) ?? block.contents ?? "characters" as const }));
export type Block = z.output<typeof blockSchema>;
export type Mode = Block["mode"];
export type SortBlock = Extract<Block, { mode: "sort" }>;
/** Categories the reveal goes through one by one when it runs by category: each holds one card of a player. */
export const heroes = (categories: Category[]) => categories.filter((c) => c.capacity === "one");
/** How many steps the reveal of a sorted round takes. */
export const sortSteps = (block: Pick<SortBlock, "reveal" | "categories">, cards: number) => block.reveal === "category" ? heroes(block.categories).length : cards;
/** Cards that stay for the open categories once every single-seat one is filled. */
export const spareSeats = (block: Pick<SortBlock, "categories">, cards: number) => cards - heroes(block.categories).length;
export const GRID = 9;
/** Cards on the table in one round. */
export const cardsOf = (block: Block) => block.mode === "line" ? GRID : block.perRound;

/** Cards the pool must hold: every exact set names its own, random rounds never repeat a card. */
export function neededCards(block: Block): number {
  const exact = block.questions.slice(0, block.rounds).filter((q) => q.items);
  return new Set(exact.flatMap((q) => q.items!)).size + (block.rounds - exact.length) * cardsOf(block);
}

export const MAX_ROUNDS = 60;
export const rulesSchema = z.strictObject({
  players: z.int().min(1).max(8).default(3).meta({ description: "Сколько мест за столом. Начать можно и неполным составом" }),
  blocks: z.array(blockSchema).min(1).max(6).meta({ description: "Блоки идут подряд: сначала KMK, потом топ-5, в конце линия" }),
  choiceSeconds: z.int().min(0).max(600).default(0)
    .refine((v) => v === 0 || v >= 10, { error: "Минимум 10 секунд, либо 0 без таймера" })
    .meta({ description: "Сколько секунд на выбор. 0 — ждём всех, кто на связи" }),
  tempo: z.enum(["calm", "lively"]).default("lively").meta({ description: "Темп раскрытия: calm — спокойный, lively — энергичный" }),
}).superRefine((rules, ctx) => {
  const fail = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
  if (new Set(rules.blocks.map((b) => b.id)).size !== rules.blocks.length) fail(["blocks"], "Идентификаторы блоков не должны повторяться");
  if (rules.blocks.reduce((sum, b) => sum + b.rounds, 0) > MAX_ROUNDS) fail(["blocks"], `Не больше ${MAX_ROUNDS} раундов на партию`);
  rules.blocks.forEach((block, i) => {
    const at = (...path: (string | number)[]) => ["blocks", i, ...path];
    if (block.mode === "sort") {
      if (new Set(block.categories.map((c) => c.id)).size !== block.categories.length) fail(at("categories"), "Идентификаторы категорий не должны повторяться");
      if (new Set(block.categories.map((c) => c.label.toLowerCase())).size !== block.categories.length) fail(at("categories"), "Названия категорий не должны повторяться");
      if (block.categories.every((c) => c.capacity === "one") && block.perRound > block.categories.length)
        fail(at("perRound"), "Карточек больше, чем мест: у всех категорий capacity one");
      if (block.reveal === "category" && heroes(block.categories).length < 2) fail(at("reveal"), "Для раскрытия по категориям нужны хотя бы две категории с capacity one");
      if (block.reveal === "category" && block.perRound < heroes(block.categories).length) fail(at("perRound"), "Карточек меньше, чем категорий capacity one: какая-то останется пустой");
    }
    // Places turn the whole set into a choice: a top three of three cards is a ranking.
    const ranking = block.mode === "pick" && block.ordered && block.pick > 1;
    if (block.mode === "pick" && (ranking ? block.pick > block.perRound : block.pick >= block.perRound))
      fail(at("pick"), ranking ? "Мест больше, чем карточек" : "Выбирать нужно меньше, чем показано: иначе выбора нет. Расставить все по местам можно с ordered: true");
    if (block.poolSize !== block.items.length) fail(at("poolSize"), "Размер пула должен совпадать с числом карточек");
    const names = new Set<string>(), ids = new Set<string>();
    block.items.forEach((c, j) => {
      const key = `${c.title.toLowerCase()}\u0000${c.name.toLowerCase()}`;
      if (ids.has(c.id)) fail(at("items", j, "id"), "Идентификаторы карточек не должны повторяться");
      if (names.has(key)) fail(at("items", j, "name"), "Эта карточка уже есть в блоке");
      ids.add(c.id); names.add(key);
    });
    if (block.questions.length > block.rounds) fail(at("questions"), `Вопросов ${block.questions.length}, а раундов ${block.rounds}`);
    // The number of the question is enough: its cards are part of the surprise.
    let broken = false;
    block.questions.forEach((q, j) => {
      if (!q.items) return;
      const bad = q.items.length !== cardsOf(block) ? `Нужно ровно ${cardsOf(block)} карточек, сейчас ${q.items.length}`
        : new Set(q.items).size !== q.items.length ? "Карточка не должна повторяться в одном раунде"
        : q.items.some((x) => !ids.has(x)) ? "Есть id, которого нет в items блока" : null;
      if (bad) { broken = true; fail(at("questions", j, "items"), bad); }
    });
    if (!broken && block.items.length < neededCards(block))
      fail(at("items"), `Нужно ${neededCards(block)} карточек: раунды × карточек в раунде, точные наборы считаются отдельно. Сейчас ${block.items.length}`);
  });
});
export type SortingRules = z.output<typeof rulesSchema>;

export const LOOKS = ["holo", "manga", "sakura", "arcade", "matsuri"] as const;
export const LOOK_TITLES = { holo: "Голограмма", manga: "Манга", sakura: "Сакура", arcade: "Аркада", matsuri: "Мацури" } as const;
export type LookId = (typeof LOOKS)[number];
export const visualSchema = z.strictObject({
  look: z.enum(LOOKS).default("holo").meta({ description: "Облик целиком: палитра, шрифты, фон, карточки, движение, телефон" }),
  sound: z.boolean().default(true).meta({ description: "Короткие сигналы раскрытия на экране. Зритель может выключить их кнопкой" }),
  background: z.strictObject({ asset: assetRef() }).optional().meta({ description: "Необязательный фон под затемнением. Виден всем до начала игры" }),
}).prefault({});
export type SortingVisual = z.output<typeof visualSchema>;

export function checkRules(rules: SortingRules): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  rules.blocks.forEach((block, i) => {
    if (block.mode === "sort") {
      if (block.categories.some((c) => c.tone === "love")) block.items.forEach((c, j) => {
        if (c.kind === "character" && !c.adult) issues.push({ path: `blocks[${i}].items[${j}].adult`, code: "adult_required",
          message: "В блоке есть романтическая категория (тон love): нужны только взрослые персонажи", hint: "Проверьте возраст по сюжету и поставьте adult: true или замените персонажа" });
      });
      const tones = block.categories.map((c) => c.tone);
      if (new Set(tones).size !== tones.length) issues.push({ path: `blocks[${i}].categories`, code: "same_tone", severity: "warning",
        message: "У нескольких категорий один тон: на экране они будут одного цвета", hint: `Тоны: ${TONES.join(", ")}` });
    }
    if (block.title.length > 28) issues.push({ path: `blocks[${i}].title`, code: "long_title", severity: "warning", message: "Длинный заголовок уменьшится на экране", hint: "До 28 символов" });
    block.questions.forEach((q, j) => {
      if (q.title.length > 36) issues.push({ path: `blocks[${i}].questions[${j}].title`, code: "long_title", severity: "warning", message: "Длинный вопрос займёт две строки", hint: "До 36 символов" });
    });
    // Up to three cards lie large, a grid of nine or ten has small captions.
    const room = cardsOf(block) > 6 ? { character: 22, poster: 28 } : { character: 26, poster: 45 };
    const long = block.items.filter((c) => c.name.length > room[c.kind]).length;
    if (long) issues.push({ path: `blocks[${i}].items`, code: "long_name", severity: "warning", message: `Длинных имён и названий: ${long}. С дивана их трудно прочитать`, hint: `Имя до ${room.character} символов, название до ${room.poster}` });
  });
  return issues;
}
