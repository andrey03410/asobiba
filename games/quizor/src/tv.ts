import type { ConfigIssue } from "@asobiba/sdk";
import { gradePoints, matchesText } from "./judge";
import { resolveQuestion, type AnswerValue, type QuizorRules, type ResolvedField, type ResolvedQuestion, type Settings } from "./rules";
import type { QuizorVisual } from "./visual";

/** What a question can bring and cost, as the shared screen announces it. */
export interface Stakes { value: number; penalty: number }
/** The right answer in a form a screen can draw. It travels only with a reveal. */
export interface Solution {
  /** The same answer in words. */
  text: string;
  /** choice, multi: ids of the right options. */
  correct?: string[];
  order?: string[];
  pairs?: Record<string, string>;
  target?: number | { min: number; max: number };
  /** point: the aim and the radius that counts. */
  point?: { x: number; y: number; radius: number };
}
export type HostGrade = "correct" | "partial" | "miss";

export const penaltyOf = (settings: Settings, value: number) => settings.penalty ?? (settings.mode === "buzz" ? value : 0);
/** `value` is the price this seat plays for; a field may override it. */
export function stakesOf({ settings, fields }: ResolvedQuestion, value: number): Stakes {
  const full = settings.combine === "sum"
    ? fields.reduce((sum, f) => sum + gradePoints(f.settings, "correct", f.field.settings?.value ?? value).points, 0)
    : gradePoints(settings, "correct", value).points;
  return { value: full, penalty: penaltyOf(settings, value) };
}
/** Points of a host's decision about a whole answer. */
export function hostGrade(settings: Settings, stakes: Stakes, grade: HostGrade): { grade: string; label: string; points: number; correct: boolean } {
  const base = gradePoints(settings, grade);
  if (grade === "correct") return { ...base, correct: true, points: stakes.value };
  if (grade === "miss") return { ...base, correct: false, points: stakes.penalty ? -stakes.penalty : 0 };
  const share = settings.grades.find((g) => g.id === base.grade)?.fraction ?? .5;
  return { ...base, correct: false, points: Math.round(stakes.value * share) };
}

const blank = (value: AnswerValue | undefined) => value === undefined || value === null || (typeof value === "string" && !value.trim()) || (Array.isArray(value) && value.every((v) => !String(v).trim()));
type Variant = { text: string; keywords: boolean; strictness?: Settings["strictness"]; grade: string };
const sameText = (value: string, variants: Variant[], settings: Settings) =>
  variants.some((v) => matchesText(value, { ...v, strictness: (v.strictness ?? settings.strictness) === "literal" ? "literal" : "exact" }, settings).matches);
/** An exact right answer beats a wrong variant that only looks like it: «Синдзи» is not a typo in «Синдзо». */
export function trustExact(question: ResolvedQuestion, answers: Record<string, AnswerValue>): ResolvedQuestion {
  return { ...question, fields: question.fields.map((f) => {
    const { field, settings } = f, answer = answers[field.id];
    if (field.type !== "text" || typeof answer !== "string" || !sameText(answer, field.answers, settings) || sameText(answer, field.wrong, settings)) return f;
    return { ...f, field: { ...field, wrong: [] } };
  }) };
}
/** Spaces are not an answer: an empty field costs nothing. No options at all may be a real answer of a multi. */
export const withoutBlanks = ({ fields }: ResolvedQuestion, answers: Record<string, AnswerValue>) =>
  Object.fromEntries(Object.entries(answers).filter(([id, value]) => !blank(value) || fields.some((f) => f.field.id === id && f.field.type === "multi")));
/** Nothing to interpret: the algorithm may answer for this field alone. */
export function isCertain({ field, settings }: ResolvedField, answer: AnswerValue | undefined): boolean {
  if (blank(answer)) return true;
  if (field.type === "oral") return false;
  if (field.type !== "text" && field.type !== "list") return true;
  const same = (value: string, variants: Variant[]) => sameText(value, variants, settings);
  if (field.type === "text") return typeof answer === "string" && same(answer, [...field.answers, ...field.wrong]);
  return Array.isArray(answer) && answer.every((item) => !item.trim() || field.items.some((i) => same(item, i.answers)));
}

export function solutionOf({ fields }: ResolvedQuestion): Record<string, Solution> {
  const out: Record<string, Solution> = {};
  for (const { field, settings } of fields) {
    if (settings.judge === "poll" || field.type === "oral") continue;
    const right = (grade: string) => Boolean(settings.grades.find((g) => g.id === grade)?.correct);
    if (field.type === "text") out[field.id] = { text: field.answers.find((a) => right(a.grade))?.text ?? "" };
    else if (field.type === "list") out[field.id] = { text: field.items.map((i) => i.answers[0]!.text).join(", ") };
    else if (field.type === "choice" || field.type === "multi") {
      const correct = field.options.filter((o) => "correct" in o ? o.correct : right(o.grade)).map((o) => o.id);
      out[field.id] = { correct, text: correct.map((id) => nameIn(field.options, id)).join(", ") };
    } else if (field.type === "order") out[field.id] = { order: [...field.correct], text: fieldText(field, field.correct) };
    else if (field.type === "match") out[field.id] = { pairs: { ...field.correct }, text: fieldText(field, field.correct) };
    else if (field.type === "number") out[field.id] = { target: field.target, text: `${typeof field.target === "number" ? field.target : `${field.target.min}–${field.target.max}`}${field.unit ? ` ${field.unit}` : ""}` };
    else {
      const zone = field.zones.find((z) => right(z.grade));
      out[field.id] = { text: "Отмечено на картинке", point: zone?.type === "circle" ? { x: zone.x, y: zone.y, radius: zone.radius }
        : zone ? { x: zone.x + zone.width / 2, y: zone.y + zone.height / 2, radius: Math.max(zone.width, zone.height) / 2 }
          : { ...field.target, radius: .06 } };
    }
  }
  return out;
}

/** What an answer needs to be read: both the author's field and the public one have it. */
interface Readable { id: string; type: string; unit?: string; options?: Named[]; items?: unknown[]; left?: Named[]; right?: Named[] }
interface Named { id: string; text: string }
const nameIn = (items: Named[], id: string) => {
  const index = items.findIndex((i) => i.id === id);
  return index < 0 ? id : items[index]!.text || `Вариант ${index + 1}`;
};
export function fieldText(field: Readable, value: unknown): string {
  if (blank(value as AnswerValue)) return "";
  if (field.type === "choice") return nameIn(field.options ?? [], String(value));
  if (field.type === "multi") return (value as string[]).map((id) => nameIn(field.options ?? [], id)).join(", ");
  if (field.type === "order") return (value as string[]).map((id) => nameIn((field.items ?? []) as Named[], id)).join(" → ");
  if (field.type === "match") return Object.entries(value as Record<string, string>).map(([l, r]) => `${nameIn(field.left ?? [], l)} — ${nameIn(field.right ?? [], r)}`).join(", ");
  if (field.type === "point") return "Точка на картинке";
  if (field.type === "oral") return "Устный ответ";
  if (field.type === "number") return `${value}${field.unit ? ` ${field.unit}` : ""}`;
  return Array.isArray(value) ? value.filter((v) => v.trim()).join(", ") : String(value).trim();
}
/** An answer in one line, readable without the question. Empty when nothing was answered. */
export function answerLine(fields: Readable[], answers: Record<string, unknown>): string {
  const parts = fields.map((f) => { try { return fieldText(f, answers[f.id]); } catch { return ""; } });
  return parts.some(Boolean) ? parts.map((p) => p || "—").join(" · ") : "";
}

/** The looks draw questions in a row. Everything else keeps the classic board. */
export function checkLook(visual: QuizorVisual, rules: QuizorRules): ConfigIssue[] {
  if (!visual.look) return [];
  const issues: ConfigIssue[] = [], refuse = (code: string, message: string) => { if (!issues.some((i) => i.code === code)) issues.push({ path: "look", code, message: `${message}. Уберите visual.look или измените квиз`, severity: "error" }); };
  if (rules.rounds.some((r) => r.format === "board")) refuse("look_board", "Облики пока показывают вопросы подряд, без табло");
  if (rules.final.type !== "none") refuse("look_final", "Облики пока не показывают финалы");
  for (const { id, special } of [...rules.rounds.flatMap((r) => r.questions), ...rules.tiebreak]) {
    if (special) refuse("look_special", "Облики пока не показывают особые вопросы");
    const { settings, fields } = resolveQuestion(rules, id);
    if (settings.pacing === "self" || settings.reveal !== "question") refuse("look_settings", `Общий экран ведёт всех вместе: в вопросе «${id}» нужны pacing auto или presenter и reveal question`);
    for (const f of fields)
      if (f.field.type === "oral" || ["self", "vote", "best"].includes(f.settings.judge) || f.settings.doubtful === "vote") refuse("look_field", `В обликах нет устных ответов, голосования и самопроверки: вопрос «${id}», поле «${f.field.id}»`);
  }
  return issues;
}
