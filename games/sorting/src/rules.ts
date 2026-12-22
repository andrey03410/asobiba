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

export const portraitSchema = z.union([
  z.strictObject({ asset: assetRef() }),
  z.strictObject({ demo: z.enum(DEMO_PORTRAITS).meta({ description: "Учебный портрет, только для примеров" }) }),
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

export const characterSchema = z.strictObject({
  id,
  name: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(120).meta({ description: "Аниме или другой источник, показывается под именем" }),
  image: portraitSchema,
  adult: z.boolean().default(false).meta({ description: "Персонажу по сюжету есть 18 лет. Обязательно true в блоках с тоном love" }),
  shikimoriId: z.int().positive().optional(),
});
export type Character = z.output<typeof characterSchema>;

export const blockSchema = z.strictObject({
  id,
  title: z.string().trim().min(1).max(40).meta({ description: "Крупный заголовок на экране: Kiss / Marry / Kill" }),
  categories: z.array(categorySchema).min(2).max(10),
  ordered: z.boolean().default(false).meta({ description: "Категории идут от лучшей к худшей: в финале строится общий тир-лист" }),
  perRound: z.int().min(1).max(6).default(3).meta({ description: "Сколько персонажей в раунде" }),
  rounds: z.int().min(1).max(40).default(5),
  characters: z.array(characterSchema).max(400).default([]).meta({ description: "Пул блока. Наборы собираются случайно при старте, без повторов" }),
  poolSize: z.int().min(0).max(400).optional().meta({ description: "Размер пула; вычисляется сам" }),
}).transform((block) => ({ ...block, poolSize: block.poolSize ?? block.characters.length }));
export type Block = z.output<typeof blockSchema>;

export const MAX_ROUNDS = 60;
export const rulesSchema = z.strictObject({
  players: z.int().min(1).max(8).default(3).meta({ description: "Сколько мест за столом. Начать можно и неполным составом" }),
  blocks: z.array(blockSchema).min(1).max(6).meta({ description: "Блоки идут подряд: сначала KMK, потом Smash/Pass" }),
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
    if (new Set(block.categories.map((c) => c.id)).size !== block.categories.length) fail(at("categories"), "Идентификаторы категорий не должны повторяться");
    if (new Set(block.categories.map((c) => c.label.toLowerCase())).size !== block.categories.length) fail(at("categories"), "Названия категорий не должны повторяться");
    if (block.categories.every((c) => c.capacity === "one") && block.perRound > block.categories.length)
      fail(at("perRound"), "Персонажей больше, чем мест: у всех категорий capacity one");
    if (block.poolSize !== block.characters.length) fail(at("poolSize"), "Размер пула должен совпадать с числом персонажей");
    if (block.characters.length < block.rounds * block.perRound)
      fail(at("characters"), `Нужно ${block.rounds * block.perRound} персонажей: раунды × персонажей в раунде. Сейчас ${block.characters.length}`);
    const names = new Set<string>(), ids = new Set<string>();
    block.characters.forEach((c, j) => {
      const key = `${c.title.toLowerCase()}\u0000${c.name.toLowerCase()}`;
      if (ids.has(c.id)) fail(at("characters", j, "id"), "Идентификаторы персонажей не должны повторяться");
      if (names.has(key)) fail(at("characters", j, "name"), "Этот персонаж уже есть в блоке");
      ids.add(c.id); names.add(key);
    });
  });
});
export type SortingRules = z.output<typeof rulesSchema>;

export const LOOKS = ["holo", "manga", "sakura"] as const;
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
    if (block.categories.some((c) => c.tone === "love")) block.characters.forEach((c, j) => {
      if (!c.adult) issues.push({ path: `blocks[${i}].characters[${j}].adult`, code: "adult_required",
        message: "В блоке есть романтическая категория (тон love): нужны только взрослые персонажи", hint: "Проверьте возраст по сюжету и поставьте adult: true или замените персонажа" });
    });
    const tones = block.categories.map((c) => c.tone);
    if (new Set(tones).size !== tones.length) issues.push({ path: `blocks[${i}].categories`, code: "same_tone", severity: "warning",
      message: "У нескольких категорий один тон: на экране они будут одного цвета", hint: `Тоны: ${TONES.join(", ")}` });
    if (block.title.length > 28) issues.push({ path: `blocks[${i}].title`, code: "long_title", severity: "warning", message: "Длинный заголовок уменьшится на экране", hint: "До 28 символов" });
    const long = block.characters.filter((c) => c.name.length > 26).length;
    if (long) issues.push({ path: `blocks[${i}].characters`, code: "long_name", severity: "warning", message: `Длинных имён: ${long}. С дивана их трудно прочитать`, hint: "До 26 символов: имя и фамилия" });
  });
  return issues;
}
