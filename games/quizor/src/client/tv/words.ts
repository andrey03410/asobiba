import type { PublicAnswer, PublicField, QuizorView } from "../../game";
import type { Solution } from "../../tv";

export type Mark = "ok" | "part" | "no" | "none";
export interface Verdict { mark: Mark; text: string; reason: string; by?: "ai" | "presenter" | "host"; points: number }

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
export function plural(n: number, one: string, few: string, many: string): string {
  const d = Math.abs(n) % 10, h = Math.abs(n) % 100;
  return h > 10 && h < 20 ? many : d === 1 ? one : d > 1 && d < 5 ? few : many;
}
export const points = (n: number) => `${n} ${plural(n, "очко", "очка", "очков")}`;
const LETTERS = "АБВГДЕЖЗИКЛМНОПРСТУФ";
export const letter = (i: number) => LETTERS[i] ?? String(i + 1);
export const nameOf = (item: { text: string } | undefined, i: number) => item?.text || `Вариант ${i + 1}`;

/** How much of a compound answer is right, for the fields drawn part by part. */
function parts(field: PublicField, value: unknown, solution: Solution | undefined): { hit: number; all: number; extra: number; noun: string } | null {
  if (!solution || value === null || value === undefined) return null;
  if (field.type === "order" && solution.order) return { hit: solution.order.filter((id, i) => (value as string[])[i] === id).length, all: solution.order.length, extra: 0, noun: "мест" };
  if (field.type === "match" && solution.pairs) return { hit: Object.entries(solution.pairs).filter(([l, r]) => (value as Record<string, string>)[l] === r).length, all: Object.keys(solution.pairs).length, extra: 0, noun: "пар" };
  if (field.type === "multi" && solution.correct) {
    const chosen = value as string[], hit = chosen.filter((id) => solution.correct!.includes(id)).length;
    return { hit, all: solution.correct.length, extra: chosen.length - hit, noun: "верных" };
  }
  return null;
}

/** What the table says about one answer. The AI brings its own words, the algorithm gets them here. */
export function verdictOf(answer: PublicAnswer, view: Pick<QuizorView, "fields" | "solution" | "mode">): Verdict {
  const { fields, solution } = view, one = fields.length === 1 ? fields[0]! : null, value = one && answer.answers[one.id];
  const mark: Mark = answer.correct ? "ok" : answer.points > 0 ? "part" : answer.text ? "no" : "none";
  const compound = one && answer.text ? parts(one, value, solution?.[one.id]) : null;
  const text = compound ? `${compound.hit} из ${compound.all} ${compound.noun}` : one?.type === "point" && answer.text ? (answer.correct ? "На месте" : "Мимо") : answer.text || "—";
  const base = { mark, text, points: answer.points };
  if (answer.by === "host") return { ...base, by: "host", reason: "Решение хозяина" };
  if (answer.by && answer.explanation && answer.text) return { ...base, by: answer.by, reason: answer.explanation };
  const said = (reason: string): Verdict => ({ ...base, ...(answer.by ? { by: answer.by } : {}), reason });
  if (!answer.text) return said(view.mode === "buzz" ? "Без ответа" : "Нет ответа");
  if (!one) {
    const right = answer.fields.filter((f) => f.correct).length;
    return said(answer.correct ? "Всё верно" : right ? `Верно полей: ${right} из ${fields.length}` : "Не похоже на верный ответ");
  }
  if (compound) {
    const { hit, all, extra } = compound;
    return said(hit === all && !extra ? "Всё верно" : extra ? `Лишних: ${extra}` : one.type === "multi" ? `Пропущено: ${all - hit}` : `Ошибок: ${all - hit}`);
  }
  if (one.type === "number") {
    const target = solution?.[one.id]?.target, given = Number(String(value).replace(",", ".")), off = typeof target === "number" && Number.isFinite(given) ? +Math.abs(given - target).toFixed(6) : null;
    return said(answer.correct ? (off ? "Ближе всех" : "Точно в цель") : off === null ? "Мимо" : `Мимо на ${String(off).replace(".", ",")}`);
  }
  if (one.type === "point") return said(answer.correct ? "Точно в цель" : "Верное место в круге");
  if (!solution?.[one.id]) return said(answer.points ? "Очки за мнение" : "Мнение засчитано");
  if (one.type === "choice") return said(answer.correct ? "Верно" : mark === "part" ? "Частично верно" : "Неверно");
  return said(answer.correct ? "Верно" : mark === "part" ? "Верно не всё" : "Не похоже на верный ответ");
}

export interface Place { seat: number; score: number; place: number }
export function standings(view: Pick<QuizorView, "players">): Place[] {
  const rows = view.players.map((p) => ({ seat: p.seat, score: p.score ?? 0 })).sort((a, b) => b.score - a.score || a.seat - b.seat);
  return rows.map((r) => ({ ...r, place: rows.findIndex((x) => x.score === r.score) + 1 }));
}
/** Letters of the question on the screen: the longer it is, the smaller. */
export const promptSize = (text: string) => { const n = text.length; return n < 34 ? 60 : n < 52 ? 50 : n < 86 ? 42 : n < 130 ? 34 : n < 210 ? 30 : 24; };
export const longestWord = (text: string) => Math.max(1, ...text.split(/\s+/).map((w) => w.length));
