import { describe, expect, it } from "vitest";
import { Match, PlayerHandles, presetDocument } from "@asobiba/sdk";
import { quizor, type QuizorView } from "./game";
import { prepareQuizorPlayerAction, quizorPlayerView } from "./player";
import { quizorState } from "./player-context";

function classicQuestion() {
  const config = presetDocument(quizor, quizor.presets.find(preset => preset.id === "classic"));
  const match = Match.start({ game: quizor, config, seats: 2, startedAt: 100, seed: 42 });
  for (let i = 0; i < 20 && !(match.view(0).game as QuizorView).canAnswer; i++) match.advance(match.nextWakeAt()!);
  return match;
}

describe("opaque Quizor seat identities", () => {
  it("classic's question ID and arbitrary identifiers cannot serve as the answer", () => {
    const match = classicQuestion();
    const human = match.view(0);
    const quiz = human.game as QuizorView;
    expect(quiz.questionId).toBe("earth");
    const ai = match.projectPlayerView(0, human, match.checkpointAt) as QuizorView;
    expect(ai.questionId).not.toBe(quiz.questionId);
    expect(ai.fields[0].id).not.toBe(quiz.fields[0].id);
    expect(match.projectPlayerView(0, human, match.checkpointAt)).toEqual(ai);
    const action = { type: "answer", questionId: ai.questionId, answers: { [ai.fields[0].id]: "Земля" } };
    expect(match.dispatchPlayer(0, { ...action, questionId: "earth" }, match.checkpointAt).ok).toBe(false);
    expect(match.dispatchPlayer(0, { ...action, answers: { answer: "Земля" } }, match.checkpointAt).ok).toBe(false);
    expect(match.dispatchPlayer(0, action, match.checkpointAt).ok).toBe(true);
    expect(match.record().log.at(-1)?.action).toMatchObject({ questionId: "earth", answers: { answer: "Земля" } });
  });

  it("round-trips independently authored IDs in paired and ordered answers", () => {
    const base = classicQuestion().view(0).game as QuizorView;
    const pair = {id: "pairs-raw", label: "Подберите пары", type: "match" as const, required: true,
      left: [{id: "left-raw", text: "А", card: "unshown-left-card"}], right: [{id: "right-raw", text: "Б", card: "unshown-right-card"}]};
    const order = {id: "order-raw", label: "Расставьте", type: "order" as const, required: true, items: [{id: "item-raw", text: "В"}]};
    const answers = { "pairs-raw": { "left-raw": "right-raw" }, "order-raw": ["item-raw"] };
    const source = { ...base, fields: [pair, order], ownAnswer: answers };
    const handles = new PlayerHandles();
    const projected = quizorPlayerView(source, 0, 100, handles);
    expect(JSON.stringify(projected)).not.toContain("-raw");
    expect(JSON.stringify(quizorState(projected))).not.toContain("unshown-");
    expect(prepareQuizorPlayerAction({ type: "draft", answers: projected.ownAnswer }, source, 100, handles)).toEqual({ type: "draft", answers });
    expect(prepareQuizorPlayerAction({ type: "draft", answers }, source, 100, handles)).toBeNull();
    const foreign = quizorPlayerView(source, 1, 100, new PlayerHandles());
    expect(prepareQuizorPlayerAction({ type: "draft", answers: foreign.ownAnswer }, source, 100, handles)).toBeNull();
  });

  it("redacts board, vote and frame-only answer identifiers from state and action forms", () => {
    const human = classicQuestion().view(0).game as QuizorView;
    const frame = { id: "hidden-field", type: "choice" as const, label: "Выберите", required: true, pick: "frame" as const,
      options: [{ id: "hidden-solution", text: "hidden-label", card: "hidden-card", asset: "ast_hiddenasset" }] };
    const source = { ...human, fields: [frame], board: [{ questionId: "hidden-tomorrow", theme: "Тема", value: 10, played: false }],
      appeal: { questionId: "hidden-question", author: 1, seat: 1, points: 0, previous: 10, comment:"", votes:{ "0": true,"2":false }, deadline: 2000 } };
    const inner = quizorPlayerView(source, 0, 100, new PlayerHandles());
    const wire = quizorState(inner);
    const exposed = JSON.stringify({ wire, forms: quizor.playerActions(inner, 0) });
    expect(exposed).not.toContain("hidden-");
    expect(exposed).not.toContain("ast_hiddenasset");
    expect(wire.appeal).toMatchObject({voteCount: 2, ownVote: true});
    expect(wire.appeal).not.toHaveProperty("votes");
    expect(inner.fields[0].options?.[0].id).not.toBe("hidden-solution");
    expect(exposed).not.toContain(inner.fields[0].options?.[0].id);
  });

  it("names past questions and answers in the history only after they are closed", () => {
    const match = classicQuestion();
    expect(match.playerHistory(0)).toEqual([]);
    for (const seat of [0, 1]) expect(match.dispatch(seat, { type: "answer", questionId: "earth", answers: { answer: seat ? "Марс" : "Земля" } }, match.checkpointAt).ok).toBe(true);
    const [entry] = match.playerHistory(1) as { prompt: string; reference: string; answers: { seat: number; answer: { value: string }[] }[] }[];
    expect(entry!.reference).toContain("Земля");
    expect(entry!.answers.map(a => a.answer[0]!.value)).toEqual(["Земля", "Марс"]);
    expect(JSON.stringify(entry)).not.toContain("earth");
  });

  const quiz = (defaults: Record<string, unknown>) => ({ ...presetDocument(quizor, quizor.presets.find(preset => preset.id === "classic")!), rules: quizor.rulesSchema.parse({
    players: { min: 2, max: 2 }, defaults: { timers: { answerSeconds: 5, buzzSeconds: 5, revealSeconds: 1, preloadSeconds: 0 }, ...defaults },
    rounds: [{ id: "r", questions: ["one", "two"].map(id => ({ id, prompt: `Вопрос ${id}`, fields: [{ id: "f", type: "choice", options: [
      { id: "author-right", text: "Да", grade: "correct" }, { id: "author-wrong", text: "Нет" }] }] })) }] }) });
  const until = (match: Match, ready: (view: QuizorView) => boolean) => {
    for (let i = 0; i < 60 && !ready(match.view(0).game as QuizorView); i++) match.advance(match.nextWakeAt() ?? match.checkpointAt + 1000);
    return match.view(0).game as QuizorView;
  };

  it("gives a buzzer on the next question another decision key although the form is the same", () => {
    const match = Match.start({ game: quizor, config: quiz({ mode: "buzz", appeals: false }), seats: 2, startedAt: 100, seed: 1 });
    const buzz = () => JSON.stringify(quizor.playerActions(match.projectPlayerView(0, match.view(0), match.checkpointAt) as QuizorView, 0).filter(form => form.type === "buzz"));
    until(match, view => view.legal.includes("buzz")); const first = [match.decisionKey, buzz()];
    until(match, view => view.questionNumber === 2 && view.legal.includes("buzz"));
    expect(buzz()).toBe(first[1]); expect(match.decisionKey).not.toBe(first[0]);
  });

  it.each([["shared", {}], ["self", { pacing: "self" }]])("writes names, never author codes, into the history (%s pace)", (_name, defaults) => {
    const match = Match.start({ game: quizor, config: quiz(defaults), seats: 2, startedAt: 100, seed: 1 });
    until(match, view => view.canAnswer);
    for (const seat of [0, 1]) expect(match.dispatch(seat, { type: "answer", questionId: "one", answers: { f: seat ? "author-wrong" : "author-right" } }, match.checkpointAt).ok).toBe(true);
    until(match, view => view.history.length > 0);
    const text = JSON.stringify(match.playerHistory(0));
    expect(text).toContain("Да"); expect(text).toContain("Нет"); expect(text).not.toContain("author-");
  });

  it("keeps the answers of others out of the whole context when the quiz hides them", () => {
    const context = (other: string) => {
      const match = Match.start({ game: quizor, config: quiz({ showAnswers: false }), seats: 2, startedAt: 100, seed: 1 });
      until(match, view => view.canAnswer);
      match.dispatch(0, { type: "answer", questionId: "one", answers: { f: "author-right" } }, match.checkpointAt);
      match.dispatch(1, { type: "answer", questionId: "one", answers: { f: other } }, match.checkpointAt);
      until(match, view => view.history.length > 0);
      return JSON.stringify(match.playerHistory(0));
    };
    expect(context("author-wrong")).not.toContain("Нет");
    expect(JSON.parse(context("author-wrong"))[0].answers.map((a: { seat: number }) => a.seat)).toEqual([0]);
  });
});
