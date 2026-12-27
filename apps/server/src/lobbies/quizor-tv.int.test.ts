import type { ServerMessage } from "@asobiba/api";
import { quizor, type QuizorView } from "@asobiba/game-quizor";
import { documentSchema, type MatchView } from "@asobiba/sdk";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createTestApp, resetDb, signUp, type TestApp, type TestUser } from "../test/helpers";

let t: TestApp;
beforeEach(async () => { t = await createTestApp(); await resetDb(t.db); });
afterEach(async () => { await t?.close(); });

const document = (visual: object) => documentSchema(quizor).parse({
  sdk: 1, game: "quizor", gameVersion: 1, series: { rounds: 1 }, timer: { turnSeconds: 0 }, visual,
  rules: { presenter: "optional", defaults: { penalty: 50 }, rounds: [{ id: "r", title: "Вечер", questions: [
    { id: "q1", prompt: "Чей опенинг?", fields: [{ id: "a", type: "text", answers: [{ text: "Ковбой Бибоп" }] }] },
    { id: "q2", prompt: "Кто это?", fields: [{ id: "a", type: "text", answers: [{ text: "Кира" }] }] },
  ] }] },
});

async function setup() {
  const [tv, anya, borya] = await Promise.all(["telly", "anya", "borya"].map((n) => signUp(t, n))) as [TestUser, TestUser, TestUser];
  const { lobbies } = t.services, lobby = await lobbies.create(tv.user, { config: document({ look: "holo" }), agent: { role: "presenter", instructions: "Суди мягко" } });
  expect(lobby.members).toMatchObject([{ userId: tv.user.id, role: "spectator" }]);
  const messages = new Map<string, ServerMessage[]>();
  for (const p of [anya, borya]) await lobbies.join(p.user, lobby.id, "player");
  for (const p of [tv, anya, borya]) { messages.set(p.user.id, []); await lobbies.subscribe({ userId: p.user.id, send: (m) => messages.get(p.user.id)!.push(m) }, lobby.id); }
  const { key } = await lobbies.agentAttach(tv.user, lobby.id);
  await lobbies.start(tv.user, lobby.id);
  const match = (p: TestUser) => (messages.get(p.user.id)!.filter((m) => m.type === "match").at(-1) as Extract<ServerMessage, { type: "match" }>).match as MatchView;
  const view = (p: TestUser) => match(p).game as QuizorView;
  const host = async (action: object) => expect(await lobbies.control(tv.user, lobby.id, action)).toEqual({ ok: true });
  const answer = async (p: TestUser, a: string) => expect(await lobbies.action(p.user, lobby.id, { type: "answer", questionId: view(p).questionId, answers: { a } })).toEqual({ ok: true });
  const ask = async () => (await lobbies.agentWait(tv.user, lobby.id, key, 0, 0));
  const latest = async () => { let after = 0, event; for (;;) { const next = (await lobbies.agentWait(tv.user, lobby.id, key, after, 0)).event; if (!next) return event!; event = next; after = next.cursor; } };
  const act = (cursor: number, action: unknown) => lobbies.agentAct(tv.user, lobby.id, key, cursor, action);
  return { tv, anya, borya, lobbies, lobby, key, match, view, host, answer, ask, latest, act };
}

it("plays a question with a TV host, two phones and an AI that judges only the disputed answer", async () => {
  const s = await setup(), { tv, anya, borya } = s;
  expect(s.view(tv)).toMatchObject({ phase: "intro", screen: { shared: true, online: true } });
  const hello = await s.latest();
  expect((await s.ask()).instructions).toBe("Суди мягко");
  expect(hello.task).toMatchObject({ kind: "remark", actions: [], forms: [{ type: "remark" }] });
  expect((hello.state as { players: { seat: number; name: string }[] }).players.map((p) => p.name).sort()).toEqual([anya.user.login, borya.user.login].sort());
  await expect(s.act(hello.cursor, { type: "next" })).rejects.toMatchObject({ status: 403 });
  await s.act(hello.cursor, { type: "remark", questionId: null, text: "Опечатки прощаю." });
  expect(s.view(anya).remark).toBe("Опечатки прощаю.");
  await s.host({ type: "next", step: s.view(tv).step });
  await s.answer(anya, "Cowboy Bebop"); await s.answer(borya, "ковбой бибоп");
  const { cursor, task } = await s.latest();
  expect(task).toMatchObject({ kind: "grade", context: { pending: [{ answer: "Cowboy Bebop" }] } });
  expect(JSON.stringify(s.view(anya))).not.toContain("Ковбой Бибоп");
  const { seat } = (task!.context as { pending: { seat: number }[] }).pending[0]!;
  await expect(s.act(cursor, { type: "verdict", questionId: "q1", grades: [] })).rejects.toMatchObject({ code: "invalid_control" });
  await s.act(cursor, { type: "verdict", questionId: "q1", grades: [{ seat, fieldId: "a", grade: "correct", reason: "Английское название" }], remark: "Оба правы." });
  expect(s.view(anya)).toMatchObject({ phase: "reveal", remark: "Оба правы.", reference: "Ковбой Бибоп" });
  await s.host({ type: "regrade", questionId: "q1", seat, grade: "miss" });
  expect(s.view(borya).players[seat]!.score).toBe(-50);
  expect(await s.lobbies.control(anya.user, s.lobby.id, { type: "undo" })).toMatchObject({ ok: false, error: { code: "forbidden_control" } });
  await s.host({ type: "undo" });
  expect(s.view(borya).players.map((p) => p.score)).toEqual([100, 100]);
}, 20_000);

it("pauses without the AI and goes on with the algorithm at the host's word", async () => {
  const s = await setup();
  await s.host({ type: "next", step: s.view(s.tv).step });
  await s.answer(s.anya, "Кавбой Бибоп"); await s.answer(s.borya, "Триган");
  expect(s.view(s.tv).phase).toBe("judging");
  await s.lobbies.agentDetach(s.tv.user, s.lobby.id, s.key);
  expect(s.match(s.tv).pause?.reason).toBe("presenter-disconnected");
  await s.lobbies.manageAgent(s.tv.user, s.lobby.id, { action: "algorithm" });
  await s.lobbies.pause(s.tv.user, s.lobby.id, false);
  expect(s.view(s.tv)).toMatchObject({ phase: "reveal", answers: [{ points: 100 }, { points: -50 }] });
}, 20_000);

it("keeps the host of a classic quiz at the table", async () => {
  const host = await signUp(t, "hostess");
  expect((await t.services.lobbies.create(host.user, { config: document({}) })).members[0]!.role).toBe("player");
});
