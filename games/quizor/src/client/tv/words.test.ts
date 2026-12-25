import { describe, expect, it } from "vitest";
import type { PublicAnswer, PublicField } from "../../game";
import type { Solution } from "../../tv";
import { points, promptSize, signed, standings, verdictOf } from "./words";

const answer = (x: Partial<PublicAnswer>): PublicAnswer => ({ seat: 0, answers: {}, grade: "miss", label: "", points: 0, correct: false, explanation: "Совпадение с эталоном", fields: [], text: "x", ...x });
const field = (type: PublicField["type"]): PublicField => ({ id: "a", label: "", type, required: true });
const say = (x: Partial<PublicAnswer>, type: PublicField["type"], solution?: Omit<Solution, "text">) => verdictOf(answer(x), { fields: [field(type)], ...(solution ? { solution: { a: { text: "", ...solution } } } : {}) });

describe("What the table says about an answer", () => {
  it("counts pairs, places and options instead of repeating the whole answer", () => {
    expect(say({ answers: { a: { l: "r", m: "x" } }, points: 100 }, "match", { pairs: { l: "r", m: "n" } })).toMatchObject({ mark: "part", text: "1 из 2 пар", reason: "Ошибок: 1" });
    expect(say({ answers: { a: ["1", "2"] }, points: 200, correct: true }, "order", { order: ["1", "2"] })).toMatchObject({ mark: "ok", text: "2 из 2 мест", reason: "Всё верно" });
    expect(say({ answers: { a: ["1", "9"] }, points: 50 }, "multi", { correct: ["1", "2"] })).toMatchObject({ text: "1 из 2 верных", reason: "Лишних: 1" });
  });
  it("tells how far a number is", () => {
    expect(say({ answers: { a: 26 }, correct: true, points: 1 }, "number", { target: 26 }).reason).toBe("Точно в цель");
    expect(say({ answers: { a: "24" }, correct: true, points: 1 }, "number", { target: 26 }).reason).toBe("Ближе всех");
    expect(say({ answers: { a: "24,5" } }, "number", { target: 26 }).reason).toBe("Мимо на 1,5");
  });
  it("names who decided", () => {
    expect(say({ by: "ai", explanation: "Английское название", correct: true, points: 100, text: "Bleach" }, "text", {})).toMatchObject({ by: "ai", reason: "Английское название", text: "Bleach" });
    expect(say({ by: "ai", explanation: "", correct: true, points: 100 }, "text", {})).toMatchObject({ by: "ai", reason: "Верно" });
    expect(say({ by: "host", points: -50 }, "text", {})).toMatchObject({ by: "host", reason: "Решение хозяина", mark: "no" });
    expect(say({ text: "" }, "text", {})).toMatchObject({ mark: "none", text: "—", reason: "Нет ответа" });
  });
  it("has no right or wrong for an opinion", () => expect(say({ answers: { a: "1" } }, "choice").reason).toBe("Мнение засчитано"));
});
describe("Numbers and places", () => {
  it("reads naturally", () => { expect([points(1), points(22), points(11), points(-3)]).toEqual(["1 очко", "22 очка", "11 очков", "-3 очка"]); expect([signed(5), signed(-5), signed(0)]).toEqual(["+5", "−5", "0"]); });
  it("gives equal scores one place", () => expect(standings({ players: [10, 30, 30].map((score, seat) => ({ seat, score })) as never }).map((p) => [p.seat, p.place])).toEqual([[1, 1], [2, 1], [0, 3]]));
  it("shrinks a long question", () => expect(promptSize("а".repeat(20))).toBeGreaterThan(promptSize("а".repeat(150))));
});
