import { describe, expect, it } from "vitest";
import { documentSchema, Match } from "@asobiba/sdk";
import { quizor, type QuizorView } from "./index";

/** A quiz on a shared screen: seats answer from phones, the host turns the pages, an AI judges. */
function start(rules: Record<string, unknown>, { seats = 2, ai = false, shared = true } = {}) {
  const config = documentSchema(quizor).parse({
    sdk: 1, game: "quizor", gameVersion: 1,
    rules: { ...(ai ? { presenter: "required" } : {}), ...rules },
    series: { rounds: 1 }, timer: { turnSeconds: 0 }, visual: { look: "holo" },
  });
  const options = { game: quizor, config, seats, seed: 42, startedAt: 1000 };
  const match = Match.start(options);
  const t = {
    match, options, at: 1000,
    view: (seat: number | null = null, role?: "presenter") => match.view(seat, role).game as QuizorView,
    task: () => t.view(null, "presenter").agentTask as { key: string; kind: string; actions: unknown[]; forms?: { type: string }[]; context: any } | undefined,
    wait(ms: number) { t.at += ms; match.advance(t.at); },
    control: (role: "host" | "presenter" | "system", action: unknown) => match.dispatchControl(role, action, role === "system" ? t.at : ++t.at),
    host(action: unknown) { expect(t.control("host", action)).toEqual({ ok: true }); },
    act(seat: number, action: unknown) { expect(match.dispatch(seat, action, ++t.at)).toEqual({ ok: true }); },
    answer(seat: number, answers: Record<string, unknown>) { t.act(seat, { type: "answer", questionId: t.view().questionId, answers }); },
    next() { t.host({ type: "next", step: t.view().step }); },
    scores: () => t.view().players.map((p) => p.score),
    replay: () => Match.restore({ ...options, record: match.record(), now: t.at }).view(null).game,
  };
  if (ai) t.control("system", { type: "presenter-presence", online: true, requireAssignment: true });
  t.control("system", { type: "screen", shared, online: true });
  return t;
}

const text = (id: string, right: string, extra: object = {}) => ({ id, prompt: `Вопрос ${id}`, fields: [{ id: "a", type: "text", answers: [{ text: right }] }], ...extra });
const pick = (id: string, extra: object = {}) => ({ id, prompt: `Вопрос ${id}`, fields: [{ id: "a", type: "choice", options: [{ id: "yes", text: "Да", grade: "correct" }, { id: "no", text: "Нет" }] }], ...extra });
const quiz = (questions: unknown[], defaults: object = {}) => ({ defaults, rounds: [{ id: "r", title: "Раунд", questions }] });
const image = { type: "image", asset: "ast_123456789012" };

describe("Quizor on a shared screen: pace", () => {
  it("waits on the title card, on the reveal and on every round title until the host turns the page", () => {
    const t = start({ rounds: [{ id: "one", title: "Первый", questions: [pick("q1")] }, { id: "two", title: "Второй", questions: [pick("q2")] }] });
    t.wait(3_600_000);
    expect(t.view()).toMatchObject({ phase: "intro", title: "Первый", overall: { number: 0, count: 2 } });
    t.next();
    expect(t.view()).toMatchObject({ phase: "answer", prompt: "Вопрос q1", overall: { number: 1, count: 2 } });
    t.answer(0, { a: "yes" }); t.answer(1, { a: "no" });
    t.wait(3_600_000);
    expect(t.view().phase).toBe("reveal");
    t.next();
    t.wait(3_600_000);
    expect(t.view()).toMatchObject({ phase: "intro", title: "Второй" });
    t.next();
    expect(t.view().overall).toEqual({ number: 2, count: 2 });
    expect(t.replay()).toEqual(t.view());
  });

  it("sends phones only the current results, while the screen and an AI player keep the past", () => {
    const t = start(quiz([text("q1", "Кира"), text("q2", "Рюк")]));
    t.next(); t.answer(0, { a: "Кира" }); t.answer(1, { a: "Эл" });
    t.next(); t.answer(0, { a: "Рюк" }); t.answer(1, { a: "Рюк" });
    expect(t.view(0).history.map((h) => h.questionId)).toEqual(["q2"]);
    expect(t.view().history.map((h) => h.questionId)).toEqual(["q1", "q2"]);
    expect(t.match.playerHistory(0)).toMatchObject([{ prompt: "Вопрос q1", reference: "Кира", answers: [{ seat: 0, answer: [{ value: "Кира" }] }, { seat: 1, answer: [{ value: "Эл" }] }] }, { prompt: "Вопрос q2" }]);
  });

  it("turns by itself when the preset asks for it", () => {
    const t = start(quiz([pick("q1"), pick("q2")], { advance: "auto", timers: { revealSeconds: 4 } }));
    t.wait(100);
    t.answer(0, { a: "yes" }); t.answer(1, { a: "yes" });
    expect(t.view().phase).toBe("reveal");
    t.wait(4100);
    expect(t.view().questionId).toBe("q2");
  });

  it("ignores the second half of a double press", () => {
    const t = start(quiz([pick("q1"), pick("q2"), pick("q3")]));
    t.next();
    t.answer(0, { a: "yes" }); t.answer(1, { a: "yes" });
    const { step } = t.view();
    t.host({ type: "next", step }); t.host({ type: "next", step }); t.host({ type: "skip", step });
    expect(t.view()).toMatchObject({ questionId: "q2", phase: "answer" });
  });

  it("shows the question together with its media and starts the clock at once", () => {
    const t = start(quiz([pick("q1", { blocks: [{ ...image, durationSeconds: 8 }] })], { timers: { answerSeconds: 20 } }));
    t.next();
    expect(t.view().phase).toBe("preload");
    t.host({ type: "screen-ready", questionId: "q1" });
    const view = t.view(0);
    expect(view).toMatchObject({ phase: "show", prompt: "Вопрос q1", canAnswer: true });
    expect(view.deadline! - view.answerOpenedAt!).toBe(20_000);
  });

  it("leaves the pages to the host: seats cannot vote the reveal away while the screen is on", () => {
    const t = start(quiz([pick("q1"), pick("q2")]));
    t.next();
    t.answer(0, { a: "yes" }); t.answer(1, { a: "yes" });
    expect(t.view(0).legal).not.toContain("ready");
    t.control("system", { type: "screen", shared: true, online: false });
    t.act(0, { type: "ready" }); t.act(1, { type: "ready" });
    expect(t.view().questionId).toBe("q2");
  });

  it("closes the answers and skips a question on the host's word", () => {
    const t = start(quiz([pick("q1"), pick("q2")]));
    t.next();
    t.answer(0, { a: "yes" });
    t.host({ type: "close", step: t.view().step });
    expect(t.view().phase).toBe("reveal");
    expect(t.scores()).toEqual([100, 0]);
    t.next();
    t.answer(0, { a: "yes" });
    t.host({ type: "skip", step: t.view().step });
    expect(t.view()).toMatchObject({ phase: "reveal", questionId: "q2" });
    expect(t.scores()).toEqual([100, 0]);
  });

  it("keeps the old rules when no screen was announced", () => {
    const config = documentSchema(quizor).parse({ sdk: 1, game: "quizor", gameVersion: 1, rules: quiz([pick("q1"), pick("q2")]), series: { rounds: 1 }, timer: { turnSeconds: 0 }, visual: {} });
    const match = Match.start({ game: quizor, config, seats: 1, seed: 1, startedAt: 0 });
    match.advance(10_100);
    expect(match.dispatchControl("host", { type: "next" }, 10_200).ok).toBe(false);
    match.dispatch(0, { type: "answer", answers: { a: "yes" } }, 10_300);
    expect(match.nextWakeAt()).toBe(20_300);
  });
});

describe("Quizor on a shared screen: answers", () => {
  it("takes an answer back for editing until everybody has answered", () => {
    const t = start(quiz([pick("q1")]));
    t.next();
    t.answer(0, { a: "no" });
    expect(t.view(0)).toMatchObject({ canEdit: true, submitted: [0] });
    t.act(0, { type: "edit" });
    expect(t.view(0)).toMatchObject({ canEdit: false, submitted: [], ownAnswer: { a: "no" } });
    t.answer(1, { a: "yes" });
    expect(t.view().phase).toBe("answer");
    t.answer(0, { a: "yes" });
    expect(t.view().phase).toBe("reveal");
    expect(t.scores()).toEqual([100, 100]);
  });

  it("takes the penalty from a wrong answer, never from silence", () => {
    const t = start(quiz([pick("q1")], { penalty: 50 }), { seats: 3 });
    t.next();
    expect(t.view().stakes).toEqual({ value: 100, penalty: 50 });
    t.answer(0, { a: "yes" }); t.answer(1, { a: "no" }); t.act(2, { type: "pass" });
    expect(t.scores()).toEqual([100, -50, 0]);
  });

  it.each([[50, -50], [null, 0]])("asks one price for a mistake however many extra options were taken (penalty %s)", (penalty, points) => {
    const options = ["a", "b", "c", "d"].map((id, i) => ({ id, text: id, correct: i < 2 }));
    const t = start(quiz([{ id: "q1", prompt: "Какие?", fields: [{ id: "a", type: "multi", scoring: "per-item", options }] }], { penalty }), { seats: 3 });
    t.next();
    t.answer(0, { a: ["c", "d"] }); t.answer(1, { a: ["a", "c"] }); t.answer(2, { a: ["a"] });
    expect(t.scores()).toEqual([points, points, 50]);
    expect(t.replay()).toEqual(t.view());
  });

  it("lets the author price a wrong buzz apart from the question", () => {
    const rules = (extra: object) => quiz([pick("q1")], { mode: "buzz", interception: false, ...extra });
    for (const [extra, penalty] of [[{}, 100], [{ penalty: 30 }, 30], [{ penalty: 0 }, 0]] as const) {
      const t = start(rules(extra));
      t.next();
      expect(t.view().stakes).toEqual({ value: 100, penalty });
      t.act(0, { type: "buzz", reactionMs: 0 }); t.wait(400);
      t.answer(0, { a: "no" });
      expect(t.scores()).toEqual([penalty ? -penalty : 0, 0]);
    }
  });

  it("lets everybody give the buzzer up instead of waiting for nothing", () => {
    const t = start(quiz([pick("q1")], { mode: "buzz" }));
    t.next();
    expect(t.view(0).legal).toContain("pass");
    t.act(0, { type: "pass" });
    expect(t.view(0).legal).not.toContain("buzz");
    t.act(1, { type: "pass" });
    expect(t.view().phase).toBe("reveal");
    expect(t.scores()).toEqual([0, 0]);
  });

  it("adds up the price of every field", () => {
    const t = start(quiz([{ id: "q1", fields: [{ id: "a", type: "text", answers: [{ text: "Кики" }] }, { id: "b", type: "text", answers: [{ text: "Дзидзи" }], settings: { value: 50 } }] }]));
    t.next();
    expect(t.view().stakes).toEqual({ value: 150, penalty: 0 });
  });

  it("opens the solution only with the reveal", () => {
    const t = start(quiz([{ id: "q1", fields: [
      { id: "m", type: "multi", options: [{ id: "x", correct: true }, { id: "y", correct: false }] },
      { id: "o", type: "order", items: [{ id: "1", text: "Один" }, { id: "2", text: "Два" }], correct: ["2", "1"] },
      { id: "p", type: "match", left: [{ id: "l", text: "Лев" }], right: [{ id: "r", text: "Прав" }], correct: { l: "r" } },
      { id: "n", type: "number", target: 26, unit: "серий" },
    ] }]));
    t.next();
    expect(JSON.stringify(t.view(0))).not.toContain("solution");
    t.answer(0, { m: ["x"], o: ["2", "1"], p: { l: "r" }, n: 26 });
    t.host({ type: "close", step: t.view().step });
    expect(t.view().solution).toEqual({ m: { correct: ["x"], text: "Вариант 1" }, o: { order: ["2", "1"], text: "Два → Один" }, p: { pairs: { l: "r" }, text: "Лев — Прав" }, n: { target: 26, text: "26 серий" } });
    expect(t.view().answers[0]!.text).toBe("Вариант 1 · Два → Один · Лев — Прав · 26 серий");
  });
});

describe("Quizor on a shared screen: the AI judges", () => {
  it("counts exact answers itself and hands over the disputed ones in one batch", () => {
    const t = start(quiz([text("q1", "Ковбой Бибоп", { value: 300 })]), { ai: true, seats: 4 });
    t.next();
    t.answer(0, { a: "ковбой бибоп" }); t.answer(1, { a: "Cowboy Bebop" }); t.answer(2, { a: "Триган" }); t.act(3, { type: "pass" });
    expect(t.view()).toMatchObject({ phase: "judging", settled: 1 });
    expect(t.view().judging.map((j) => j.seat)).toEqual([1, 2]);
    const task = t.task()!;
    expect(task).toMatchObject({ kind: "grade", actions: [], forms: [{ type: "verdict" }], context: { question: { reference: "Ковбой Бибоп" }, pending: [{ seat: 1, answer: "Cowboy Bebop" }, { seat: 2, answer: "Триган" }] } });
    const grades = [{ seat: 1, fieldId: "a", grade: "correct", reason: "Английское название" }, { seat: 2, fieldId: "a", grade: "miss", reason: "Другое аниме" }];
    for (const wrong of [grades.slice(1), [...grades, grades[0]], [{ ...grades[0], grade: "nope" }, grades[1]], [{ ...grades[0], seat: 0 }, grades[1]]])
      expect(t.control("presenter", { type: "verdict", questionId: "q1", grades: wrong }).ok).toBe(false);
    expect(t.control("host", { type: "verdict", questionId: "q1", grades }).ok).toBe(false);
    expect(t.control("presenter", { type: "verdict", questionId: "q1", grades, remark: "Триган стрелял в другом сериале." })).toEqual({ ok: true });
    expect(t.view()).toMatchObject({ phase: "reveal", remark: "Триган стрелял в другом сериале." });
    expect(t.view().answers.map(({ points, by, explanation }) => ({ points, by, explanation }))).toEqual([
      { points: 300, by: undefined, explanation: "a: Совпадение с эталоном" },
      { points: 300, by: "ai", explanation: "Английское название" },
      { points: 0, by: "ai", explanation: "Другое аниме" },
      { points: 0, by: undefined, explanation: "a: Ответ не отправлен" },
    ]);
    expect(t.task()).toBeUndefined();
    expect(t.replay()).toEqual(t.view());
  });

  it("never asks the AI about choices, numbers or empty answers", () => {
    const t = start(quiz([pick("q1"), text("q2", "Кира"), { id: "q3", fields: [{ id: "a", type: "number", target: 26 }] }]), { ai: true });
    t.next();
    for (const answers of [{ a: "no" }, { a: "" }, { a: 5 }]) {
      t.answer(0, answers); t.answer(1, answers);
      expect(t.view().phase).toBe("reveal");
      t.next();
    }
  });

  it("gives everything to the presenter when the author says so", () => {
    const t = start(quiz([text("q1", "Кира")], { judge: "presenter" }), { ai: true });
    t.next();
    t.answer(0, { a: "Кира" }); t.answer(1, { a: "Кира" });
    expect(t.view().judging).toHaveLength(2);
  });

  it("asks for a remark on the title card and after a clean question, and waits for neither", () => {
    const t = start(quiz([pick("q1"), pick("q2")]), { ai: true });
    expect(t.task()).toMatchObject({ kind: "remark", actions: [], forms: [{ type: "remark" }] });
    expect(t.control("presenter", { type: "remark", questionId: null, text: "Опечатки прощаю." })).toEqual({ ok: true });
    expect(t.view().remark).toBe("Опечатки прощаю.");
    expect(t.task()).toBeUndefined();
    t.next();
    expect(t.view().remark).toBe("");
    expect(t.task()).toBeUndefined();
    t.answer(0, { a: "yes" }); t.answer(1, { a: "no" });
    expect(t.task()).toMatchObject({ kind: "remark", context: { last: false, answers: [{ seat: 0, points: 100 }, { seat: 1, points: 0 }] } });
    t.next();
    expect(t.control("presenter", { type: "remark", questionId: "q1", text: "Поздно" }).ok).toBe(false);
  });

  it("tells the AI what the screen already explains", () => {
    const t = start(quiz([{ ...pick("q1"), reveal: [{ type: "text", text: "Так решил автор." }] }]), { ai: true });
    t.next();
    t.answer(0, { a: "yes" }); t.answer(1, { a: "no" });
    expect(t.task()).toMatchObject({ kind: "remark", context: { note: "Так решил автор." } });
  });

  it("lets the host settle a question without waiting for the AI", () => {
    const t = start(quiz([text("q1", "Кира")]), { ai: true });
    t.next();
    t.answer(0, { a: "Кирра" }); t.answer(1, { a: "Рюк" });
    expect(t.view().phase).toBe("judging");
    t.next();
    expect(t.view().phase).toBe("reveal");
    expect(t.view().answers.every((a) => a.by === undefined)).toBe(true);
  });

  it("goes on with the algorithm after the AI is gone, still at the host's pace", () => {
    const t = start(quiz([text("q1", "Кира"), text("q2", "Рюк")]), { ai: true });
    t.next();
    t.answer(0, { a: "Кира" }); t.answer(1, { a: "Лайт" });
    t.control("system", { type: "presenter-algorithm" });
    expect(t.view().phase).toBe("reveal");
    t.wait(3_600_000);
    expect(t.view().questionId).toBe("q1");
    t.next();
    expect(t.view().questionId).toBe("q2");
  });
});

describe("Quizor on a shared screen: the host has the last word", () => {
  const played = () => {
    const t = start(quiz([text("q1", "Кира", { value: 200 }), pick("q2")], { penalty: 50 }));
    t.next();
    t.answer(0, { a: "Кира" }); t.answer(1, { a: "Лайт" });
    return t;
  };

  it("changes a decision, also about a past question, and takes it back", () => {
    const t = played();
    expect(t.scores()).toEqual([200, -50]);
    t.host({ type: "regrade", questionId: "q1", seat: 1, grade: "correct" });
    expect(t.scores()).toEqual([200, 200]);
    expect(t.view().answers[1]).toMatchObject({ points: 200, by: "host", correct: true });
    expect(t.view().undo).toMatchObject({ seat: 1, text: "+200 вместо −50" });
    t.host({ type: "undo" });
    expect(t.scores()).toEqual([200, -50]);
    expect(t.view().undo).toBeNull();
    t.next();
    t.host({ type: "regrade", questionId: "q1", seat: 1, grade: "partial" });
    t.answer(0, { a: "yes" }); t.answer(1, { a: "yes" });
    expect(t.scores()).toEqual([300, 200]);
    t.host({ type: "undo" });
    expect(t.scores()).toEqual([300, 50]);
    expect(t.view().history[0]!.answers[1]).toMatchObject({ points: -50, correct: false });
    expect(t.replay()).toEqual(t.view());
  });

  it("moves the score by hand and takes it back", () => {
    const t = played();
    t.host({ type: "adjust-score", seat: 0, delta: 100 });
    expect(t.scores()).toEqual([300, -50]);
    t.host({ type: "undo" });
    expect(t.scores()).toEqual([200, -50]);
  });

  it("never changes a question that is still being answered", () => {
    const t = played();
    t.next();
    expect(t.control("host", { type: "regrade", questionId: "q2", seat: 0, grade: "correct" }).ok).toBe(false);
    expect(t.control("host", { type: "award-all" }).ok).toBe(false);
  });

  it("does not push a score below zero when the quiz forbids it", () => {
    const t = start(quiz([pick("q1")], { allowNegative: false }));
    t.next();
    t.answer(0, { a: "no" }); t.answer(1, { a: "yes" });
    t.host({ type: "adjust-score", seat: 0, delta: -100 });
    expect(t.scores()).toEqual([0, 100]);
    t.host({ type: "undo" });
    expect(t.scores()).toEqual([0, 100]);
  });

  it("keeps past questions light: a long evening goes to every phone", () => {
    const t = played();
    expect(t.view().history[0]!.fields).toHaveLength(1);
    t.next();
    expect(t.view().history[0]).toMatchObject({ blocks: [], fields: [], reveal: [], answers: [{ text: "Кира" }, { text: "Лайт" }] });
  });
});

describe("Quizor looks check the quiz they are given", () => {
  const issues = (rules: object) => {
    const parsed = documentSchema(quizor).parse({ sdk: 1, game: "quizor", gameVersion: 1, rules, series: { rounds: 1 }, timer: { turnSeconds: 0 }, visual: { look: "manga" } });
    return quizor.checkVisual!(parsed.visual, parsed.rules).map((i) => i.code);
  };
  it("refuses what the shared screen cannot show yet", () => {
    expect(issues(quiz([pick("q1")]))).toEqual([]);
    expect(issues({ rounds: [{ id: "r", format: "board", questions: [pick("q1")] }] })).toEqual(["look_board"]);
    expect(issues({ ...quiz([pick("q1")]), final: { type: "wager", questions: [pick("f")] } })).toEqual(["look_final"]);
    expect(issues(quiz([pick("q1", { special: { type: "auction" } })]))).toEqual(["look_special"]);
    expect(issues(quiz([pick("q1", { settings: { pacing: "self" } })]))).toEqual(["look_settings"]);
    expect(issues(quiz([{ id: "q1", fields: [{ id: "a", type: "oral", settings: { judge: "vote" } }] }]))).toEqual(["look_field"]);
  });
});

describe("Quizor on a shared screen: review findings", () => {
  const buzz = (extra: object = {}, question: object = {}) => quiz([text("q1", "Земля", question)], { mode: "buzz", judge: "assisted", ...extra });
  const press = (t: ReturnType<typeof start>, seat: number) => { t.act(seat, { type: "buzz", reactionMs: 0 }); t.wait(400); expect(t.view().answering).toBe(seat); };

  it("keeps the clock of the one who answers when a picture ends", () => {
    const t = start(buzz({ timers: { answerSeconds: 0, buzzSeconds: 10 } }, { blocks: [{ ...image, durationSeconds: 5 }] }), { seats: 2 });
    t.next(); if (t.view().phase === "preload") t.host({ type: "screen-ready", questionId: "q1" });
    press(t, 0); const { deadline } = t.view();
    t.wait(5000);
    expect(t.view()).toMatchObject({ phase: "answer", answering: 0, deadline });
    t.wait(6000);
    expect(t.view().answering).toBeNull();
  });

  it("stops the clock of the question while one answers and the judge thinks", () => {
    const t = start(buzz({ timers: { answerSeconds: 20, buzzSeconds: 15 } }), { seats: 3, ai: true });
    t.next(); t.wait(15_000); press(t, 0);
    const left = 20_000 - 15_000 - 402;
    t.wait(10_000);
    expect(t.view()).toMatchObject({ phase: "answer", answering: 0 });
    t.answer(0, { a: "Марс" }); t.wait(60_000);
    expect(t.view().phase).toBe("judging");
    expect(t.control("host", { type: "extend-timer", seconds: 30 }).ok).toBe(false);
    expect(t.control("presenter", { type: "verdict", questionId: "q1", grades: [{ seat: 0, fieldId: "a", grade: "miss", reason: "Нет" }], remark: "Нет, это Земля!" })).toEqual({ ok: true });
    expect(t.view(1)).toMatchObject({ phase: "answer", answering: null, remark: "" });
    expect(t.view().deadline! - t.at).toBeGreaterThan(left - 100);
    expect(JSON.stringify(t.view(1))).not.toContain("Земля");
    press(t, 1); t.answer(1, { a: "Земля" });
    expect(t.view().phase).toBe("reveal"); expect(t.scores()).toEqual([-100, 100, 0]);
    expect(t.task()).toMatchObject({ kind: "remark" });
    expect(t.replay()).toEqual(t.view());
  });

  it("gives more time to the one who answers, not to the question", () => {
    const t = start(buzz({ timers: { answerSeconds: 120, buzzSeconds: 10 } }), { seats: 2 });
    t.next(); press(t, 0); const before = t.view().deadline!;
    t.host({ type: "extend-timer", seconds: 30 });
    expect(t.view().deadline).toBe(before + 30_000);
    t.answer(0, { a: "Совсем не то" });
    expect(t.view().deadline! - t.at).toBeGreaterThan(115_000);
  });

  it("does not make or lose points in repeated decisions when the score stops at zero", () => {
    const t = start(quiz([pick("q1")], { penalty: 100, allowNegative: false }));
    t.next(); t.answer(0, { a: "yes" }); t.answer(1, { a: "no" });
    expect(t.scores()).toEqual([100, 0]);
    for (const grade of ["miss", "correct", "miss", "correct"]) t.host({ type: "regrade", questionId: "q1", seat: 0, grade });
    expect(t.scores()).toEqual([100, 0]);
    t.host({ type: "adjust-score", seat: 1, delta: 100 }); t.host({ type: "adjust-score", seat: 1, delta: -100 }); t.host({ type: "undo" });
    expect(t.scores()).toEqual([100, 100]);
  });

  it("keeps a decision about an old answer readable when the score is already at zero", () => {
    const t = start(quiz([pick("q1"), pick("q2")], { penalty: 100, allowNegative: false }));
    t.next(); t.answer(0, { a: "yes" }); t.answer(1, { a: "no" }); t.next(); t.answer(0, { a: "no" }); t.answer(1, { a: "no" });
    expect(t.scores()).toEqual([0, 0]);
    t.host({ type: "regrade", questionId: "q1", seat: 0, grade: "miss" });
    expect(t.view().history[0]!.answers[0]).toMatchObject({ correct: false, points: -100 }); expect(t.view().undo!.text).toBe("−100 вместо +100");
    t.host({ type: "regrade", questionId: "q1", seat: 0, grade: "correct" });
    expect(t.scores()).toEqual([0, 0]); expect(t.view().history[0]!.answers[0]).toMatchObject({ correct: true, points: 100 });
  });

  it("takes nothing for silence behind the button, even with several tries", () => {
    const t = start(buzz({ attempts: 2, penalty: 100, judge: "algorithm" }), { seats: 2 });
    t.next(); press(t, 0); t.answer(0, { a: "  " });
    if (t.view().phase !== "reveal") t.host({ type: "close", step: t.view().step });
    expect(t.scores()).toEqual([0, 0]);
  });

  it("asks the AI about letters when the author is literal", () => {
    const t = start(quiz([text("q1", "Земля")], { judge: "assisted", strictness: "literal" }), { ai: true });
    t.next(); t.answer(0, { a: "земля" }); t.answer(1, { a: "Земля" });
    expect(t.task()).toMatchObject({ kind: "grade", context: { pending: [{ answer: "земля" }] } });
  });

  it("leaves the bonuses alone when the same decision is pressed again", () => {
    const t = start(quiz([pick("q1")], { bonuses: { speed: "rank", rankPoints: [30, 10] } }));
    t.next(); t.answer(0, { a: "yes" }); t.answer(1, { a: "no" });
    expect(t.scores()).toEqual([130, 0]);
    t.host({ type: "regrade", questionId: "q1", seat: 0, grade: "correct" });
    expect(t.scores()).toEqual([130, 0]); expect(t.view().undo).toBeNull();
  });

  it.each([[{}], [{ editable: true, timers: { answerSeconds: 0 } }]])("does not let a rejected answer be changed after the question opened to the others %o", (extra) => {
    const t = start(quiz([text("q1", "Земля")], { recipient: "owner", interceptionMode: "secret", interception: true, ...extra }), { seats: 3 });
    t.next(); const owner = t.view().eligible[0]!;
    t.answer(owner, { a: "Совсем не то" });
    expect(t.view().phase).toBe("answer"); expect(t.view(owner).canEdit).toBe(false);
    expect(t.match.dispatch(owner, { type: "edit" }, ++t.at)).toMatchObject({ ok: false });
    expect(t.match.dispatch(owner, { type: "answer", questionId: "q1", answers: { a: "Земля" } }, ++t.at)).toMatchObject({ ok: false });
  });

  it("believes an exact right answer that looks like a wrong variant", () => {
    const question = { id: "q1", prompt: "Кто пилот?", fields: [{ id: "a", type: "text", answers: [{ text: "Синдзи" }], wrong: [{ text: "Синдзо" }] }] };
    const t = start(quiz([question], { judge: "assisted", penalty: 50 }));
    t.next(); t.answer(0, { a: "Синдзи" }); t.answer(1, { a: "Синдзо" });
    expect(t.view().phase).toBe("reveal"); expect(t.scores()[0]).toBe(100); expect(t.scores()[1]).toBeLessThan(0);
  });

  it("does not fine spaces", () => {
    const t = start(quiz([text("q1", "Кира")], { penalty: 50 }));
    t.next(); t.answer(0, { a: "   " }); t.answer(1, { a: "Эл" });
    expect(t.scores()).toEqual([0, -50]);
  });

  it("does not tell the results between rounds when the scores are kept for the end", () => {
    const t = start({ defaults: { scoreVisibility: "final" }, rounds: ["one", "two"].map((id) => ({ id, title: id, questions: [pick(id)] })) });
    t.next(); t.answer(0, { a: "yes" }); t.answer(1, { a: "no" }); t.next();
    expect(t.view().phase).toBe("intro"); expect(t.view().totals).toBeUndefined(); expect(t.view().players[0]!.score).toBeNull();
    t.host({ type: "adjust-score", seat: 0, delta: 100 });
    expect(t.view().undo!.text).not.toContain("100");
  });

  it("corrects an answer by the price it was given for", () => {
    const t = start(quiz([text("q1", "Земля", { blocks: ["а", "б", "в"].map((x) => ({ type: "text", text: x, durationSeconds: 5 })) })], { judge: "assisted", blockValues: [300, 200, 100] }), { seats: 2, ai: true });
    t.next(); const price = t.view().stakes!.value;
    t.answer(0, { a: "Планета людей" }); t.wait(12_000);
    expect(t.view().stakes!.value).toBeLessThan(price);
    t.answer(1, { a: "Земля" });
    t.control("presenter", { type: "verdict", questionId: "q1", grades: [{ seat: 0, fieldId: "a", grade: "miss", reason: "Нет" }] });
    t.host({ type: "regrade", questionId: "q1", seat: 0, grade: "correct" });
    expect(t.scores()[0]).toBe(price);
  });
});
