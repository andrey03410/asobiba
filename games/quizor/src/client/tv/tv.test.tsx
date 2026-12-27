import { Match, presetDocument, usesSharedScreen, type BoardProps, type ConfigDocument } from "@asobiba/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { quizor, type QuizorView } from "../../game";
import { previewMatch, quizorClient } from "../index";
import { rulesSchema } from "../../rules";
import { hostActions, nextText } from "./host";
import { shownMedia } from "./media";
import { canSend, middle, ready } from "./phone-form";
import { liftMarks } from "./reveal";
import { wrap } from "./static";

const EVENINGS = quizor.presets.filter((p) => (p.config as { visual?: { look?: string } }).visual?.look), config = (id: string) => presetDocument(quizor, quizor.presets.find((p) => p.id === id)!);
function game(document: ConfigDocument, ai = true) {
  let at = 1000;
  const match = Match.start({ game: quizor, config: document, seats: 3, seed: 5, startedAt: at }), sys = (a: unknown) => match.dispatchControl("system", a, at);
  if (ai) sys({ type: "presenter-presence", online: true });
  sys({ type: "screen", shared: true, online: true });
  const host = (a: unknown) => match.dispatchControl("host", a, ++at), view = (seat: number | null = null) => match.view(seat).game as QuizorView;
  const html = (seat: number | null, extra: Partial<BoardProps> = {}) => renderToStaticMarkup(<quizorClient.Board match={match.view(seat)} config={document} seat={seat} assetUrl={(id) => `/files/${id}`} onAction={() => {}} playerNames={["Аня", "Боря", "Вера"]} clockOffset={at - Date.now()} stageMenu={{ openLobby() {}, openInformation() {}, busy: false, presenter: { online: true } }} {...(seat === null ? { controlRole: "host" as const, onControl: () => {} } : {})} {...extra} />);
  return { match, host, view, html, act: (seat: number, a: unknown) => match.dispatch(seat, a, ++at), presenter: (a: unknown) => match.dispatchControl("presenter", a, ++at) };
}

describe("Evenings", () => {
  it("offers one evening for each look, all of them for a shared screen", () => {
    expect(EVENINGS.map((p) => (p.config as { visual: { look: string } }).visual.look)).toEqual(["holo", "manga", "sakura", "arcade", "matsuri"]);
    for (const p of EVENINGS) expect(usesSharedScreen(quizor, presetDocument(quizor, p))).toBe(true);
    expect(usesSharedScreen(quizor, config("classic"))).toBe(false);
  });
  it.each(EVENINGS.map((p) => p.id))("%s plays to the end on the screen and on the phones without leaking an answer", (id) => {
    const g = game(config(id)), seen = new Set<string>();
    for (let i = 0; i < 200 && g.view().phase !== "done"; i++) {
      const v = g.view(); seen.add(v.phase);
      const tv = g.html(null), phone = g.html(0);
      expect(tv).toContain("qt-screen"); expect(phone).toContain("qt-phone"); expect(g.view(0).history.length).toBeLessThanOrEqual(1);
      if (v.phase === "answer" || v.phase === "show") {
        expect(JSON.stringify(g.view(0))).not.toContain('"solution"'); expect(tv).not.toContain("Правильный ответ");
        for (const seat of [0, 1, 2]) if (g.view(seat).legal.includes("pass")) expect(g.act(seat, { type: "pass" })).toEqual({ ok: true });
      } else if (v.phase === "judging") throw new Error("Nothing was answered, so there is nothing to judge");
      else expect(g.host({ type: "next", step: v.step })).toEqual({ ok: true });
    }
    expect(seen).toContain("reveal"); expect(g.view().phase).toBe("done");
    expect(g.html(null)).toContain("Ничья");
  });
  it("keeps the classic board for a quiz without a look and for a human presenter", () => {
    expect(game(config("classic")).html(null)).not.toContain("qt-screen");
    const g = game(config("facts-evening"));
    expect(g.html(null, { controlRole: "presenter" })).toContain("qz-presenter");
    const hud = quizorClient.stageHud as (c: ConfigDocument, r?: "presenter") => unknown;
    expect([hud(config("classic")), hud(config("facts-evening")), hud(config("facts-evening"), "presenter")]).toEqual([undefined, "own", undefined]);
  });
  it("draws a preview for the agent in the chosen look", () => {
    const document = config("speed-evening"), svg = (moment: "start" | "end") => renderToStaticMarkup(<quizorClient.Board match={previewMatch(document, moment, 3)} config={document} seat={null} assetUrl={() => ""} staticRender />);
    expect(svg("start")).toMatch(/^<svg[^>]+1664 720/); expect(svg("start")).toContain("Handjet"); expect(svg("end")).toContain("<svg");
  });
});

describe("The screen and the phone", () => {
  it("shows the verdicts of the AI with its reasons and names a decision of the host", () => {
    const g = game(config("disputed-evening"));
    g.host({ type: "next" });
    g.act(0, { type: "answer", answers: { answer: "Spirited Away" } }); g.act(1, { type: "answer", answers: { answer: "Акира" } }); g.act(2, { type: "answer", answers: { answer: "унесённые призраками" } });
    expect(g.html(null)).toContain("ИИ решает"); expect(g.html(0)).toContain("ИИ проверяет"); expect(g.html(0)).toContain("Spirited Away");
    g.presenter({ type: "verdict", questionId: "spirited", grades: [{ seat: 0, fieldId: "answer", grade: "correct", reason: "Английское название" }, { seat: 1, fieldId: "answer", grade: "miss", reason: "Другой фильм" }], remark: "Боря, это про мотоциклы." });
    expect(g.html(null)).toMatch(/Английское название[\s\S]*Другой фильм[\s\S]*Боря, это про мотоциклы/); expect(g.html(1)).toContain("−50");
    g.host({ type: "regrade", questionId: "spirited", seat: 1, grade: "correct" });
    expect(g.html(1)).toContain("Решение хозяина"); expect(g.html(1)).toContain("+200");
  });
  it.each([
    ["choice", { type: "choice", options: [{ id: "a", text: "Да", grade: "correct" }, { id: "b", text: "Нет" }] }],
    ["multi", { type: "multi", options: [{ id: "a", text: "Да", correct: true }, { id: "b", text: "Нет", correct: false }] }],
    ["order", { type: "order", items: [{ id: "a", text: "Раз" }, { id: "b", text: "Два" }], correct: ["a", "b"] }],
    ["match", { type: "match", left: [{ id: "a", text: "Раз" }], right: [{ id: "b", text: "Два" }], correct: { a: "b" } }],
    ["number", { type: "number", target: 5, min: 0, max: 10, input: "slider" }],
    ["text", { type: "text", answers: [{ text: "Да" }] }],
  ])("explains the right answer once under a %s question", (_type, field) => {
    const base = config("facts-evening"), why = "Потому что так решил автор";
    const g = game({ ...base, rules: rulesSchema.parse({ ...(base.rules as object), rounds: [{ id: "r", title: "Раунд", questions: [{ id: "q", prompt: "Почему?", fields: [{ id: "answer", ...field }], reveal: [{ type: "text", text: why }] }] }] }) } as unknown as ConfigDocument);
    g.host({ type: "next" }); expect(g.html(null)).not.toContain(why);
    g.host({ type: "close", step: g.view().step });
    expect(g.view().phase).toBe("reveal"); expect(g.html(null).split(why)).toHaveLength(2);
  });
  it("lets a phone change an accepted answer until the question closes", () => {
    const g = game(config("facts-evening"));
    g.host({ type: "next" }); const id = g.view(0).fields[0]!.options![0]!.id;
    g.act(0, { type: "answer", answers: { answer: id } });
    expect(g.html(0)).toContain("Изменить"); g.act(0, { type: "edit" }); expect(g.html(0)).toContain("Ответить");
  });
  it("asks the host what to do when the AI is gone", () => {
    const g = game(config("facts-evening")), match = { ...g.match.view(null), pause: { reason: "presenter-disconnected" as const, since: 1000 } };
    const menu = { openLobby() {}, openInformation() {}, busy: false, presenter: { online: false, wait() {}, algorithm() {} } };
    expect(g.html(null, { match, stageMenu: menu })).toMatch(/Подождать ИИ[\s\S]*Продолжить с алгоритмом/);
    expect(g.html(0, { match: { ...g.match.view(0), pause: match.pause } })).not.toContain("Подождать ИИ");
  });
  it("offers the host only what fits the moment, and closing needs a hold", () => {
    const g = game(config("facts-evening")), state = { paused: false, canPause: true, finished: false, canPlayAgain: true };
    expect(hostActions(g.view(), state).map((a) => a.id)).toEqual(["next", "pause"]); expect(nextText(g.view())).toBe("Начать");
    g.host({ type: "next" });
    expect(hostActions(g.view(), state)).toMatchObject([{ id: "close", hold: true }, { id: "more-time" }, { id: "pause" }, { id: "skip", hold: true }]);
    expect(hostActions(g.view(), { ...state, paused: true })).toMatchObject([{ id: "pause", text: "Продолжить" }]);
  });
});

describe("Phone answers", () => {
  const base = { id: "a", label: "", required: true };
  it("sends a slider that was never touched only with the button", () => {
    const f = { ...base, type: "number" as const, input: "slider" as const, min: 1, max: 60, step: 1 };
    expect(middle(f)).toBe(31); expect(ready([f], {}, false)).toEqual({}); expect(ready([f], {}, true)).toEqual({ a: 31 }); expect(canSend([f], {})).toBe(true);
  });
  it("keeps a half-made order and pairs from being sent", () => {
    const order = { ...base, type: "order" as const, items: [{ id: "1", text: "" }, { id: "2", text: "" }] }, match = { ...base, type: "match" as const, left: [{ id: "l", text: "" }, { id: "m", text: "" }], right: [] };
    expect(canSend([order], { a: ["1"] })).toBe(false); expect(ready([order], { a: ["1"] }, false)).toEqual({}); expect(canSend([order], { a: ["2", "1"] })).toBe(true);
    expect(canSend([match], { a: { l: "x" } })).toBe(false); expect(canSend([match], { a: { l: "x", m: "y" } })).toBe(true);
  });
  it("lets one of several fields stay empty", () => {
    const fields = ["a", "b"].map((id) => ({ ...base, id, type: "text" as const }));
    expect(canSend(fields, { a: " " })).toBe(false); expect(canSend(fields, { b: "Кики" })).toBe(true); expect(ready(fields, { a: "", b: "Кики" }, true)).toEqual({ b: "Кики" });
  });
});
describe("Media", () => {
  it("finds a picture inside nested groups", () => {
    const image = { type: "image", asset: "ast_123456789012" }, view = { phase: "answer", blocks: [{ type: "group", blocks: [{ type: "group", blocks: [image] }] }], blockIndex: 0, blockStartedAt: 0 } as unknown as QuizorView;
    expect(shownMedia(view, 1).images).toHaveLength(1);
  });
});
describe("Layout helpers", () => {
  it("lifts marks that would overlap", () => expect(liftMarks([{ at: 0, width: 20 }, { at: 10, width: 20 }, { at: 40, width: 10 }])).toEqual([0, 1, 0]));
  it("wraps by words and marks what was cut", () => { expect(wrap("один два три", 8, 2)).toEqual(["один два", "три"]); expect(wrap("один два три", 4, 2)[1]).toMatch(/…$/); });
});
