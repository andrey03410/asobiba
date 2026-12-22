import type { ServerMessage } from "@asobiba/api";
import { sorting, type SortingRules, type SortingView } from "@asobiba/game-sorting";
import { presetDocument, type ConfigDocument } from "@asobiba/sdk";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createTestApp, PNG_1x1, resetDb, signUp, type TestApp, type TestUser } from "../test/helpers";

let t: TestApp;
beforeEach(async () => { t = await createTestApp(); await resetDb(t.db); });
afterEach(async () => { await t?.close(); });

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function setup(hostSeated: boolean) {
  const tv = await signUp(t, "telly"), people = await Promise.all(["anya", "borya", "vera"].map((n) => signUp(t, n)));
  const config = presetDocument(sorting, sorting.presets[0]) as ConfigDocument<SortingRules>;
  config.rules.blocks[0]!.rounds = 2; config.rules.players = hostSeated ? 2 : 3;
  // Every portrait is its own asset: rights are checked one by one.
  for (const c of config.rules.blocks[0]!.items) c.image = { asset: (await t.services.assets.save(tv.user.id, { body: PNG_1x1, source: "upload" })).id };
  const lobby = await t.services.lobbies.create(tv.user, { name: "Surprise", config });
  await t.services.lobbies.join(tv.user, lobby.id, hostSeated ? "player" : "spectator");
  const players = hostSeated ? [tv, people[0]!] : people;
  for (const p of players) if (p !== tv) await t.services.lobbies.join(p.user, lobby.id, "player");
  const messages = new Map<string, ServerMessage[]>();
  for (const p of new Set([tv, ...players])) { messages.set(p.user.id, []); await t.services.lobbies.subscribe({ userId: p.user.id, send: (m) => messages.get(p.user.id)!.push(m) }, lobby.id); }
  await t.services.lobbies.start(tv.user, lobby.id);
  const view = (p: TestUser) => (messages.get(p.user.id)!.filter((m) => m.type === "match").at(-1) as Extract<ServerMessage, { type: "match" }>).match!.game as SortingView;
  const sort = (p: TestUser) => t.services.lobbies.action(p.user, lobby.id, { type: "sort", round: view(p).round, placements: view(p).items.map((item, i) => ({ item: item.id, category: ["kiss", "marry", "kill"][i] })) });
  const until = async (p: TestUser, phase: string) => { for (let i = 0; i < 100 && view(p).phase !== phase; i++) await pause(50); expect(view(p).phase).toBe(phase); };
  return { tv, players, config, lobby, view, sort, until, messages };
}

it("runs a round for a TV that hosts from the outside and opens only the current portraits", async () => {
  const s = await setup(false), [anya, borya] = s.players as [TestUser, TestUser, TestUser];
  const shown = s.view(anya).items.map((i) => i.image as { asset: string }), all = s.config.rules.blocks[0]!.items.map((c) => c.image as { asset: string });
  const future = all.find((a) => !shown.some((x) => x.asset === a.asset))!;
  const file = async (p: TestUser, asset: string) => (await t.app.inject({ url: `/files/assets/${asset}`, headers: { cookie: p.cookie } })).statusCode;
  expect(await file(anya, shown[0]!.asset)).toBe(200); expect(await file(anya, future.asset)).toBe(403);
  expect(JSON.stringify(s.messages.get(anya.user.id))).not.toContain(future.asset);
  for (const p of s.players) expect(await s.sort(p)).toEqual({ ok: true });
  await s.until(s.tv, "reveal");
  expect(s.view(s.tv).table).toHaveLength(3); expect(s.view(borya)).toMatchObject({ watchScreen: true, table: null });
  expect(await t.services.lobbies.control(anya.user, s.lobby.id, { type: "next", round: 1, phase: "reveal" })).toMatchObject({ ok: false, error: { code: "forbidden_control" } });
  // The seat of the host is part of the log: a restart keeps the reveal on the TV only.
  await t.close(); t = await createTestApp();
  expect(await t.services.lobbies.restoreAll()).toEqual({ restored: 1, aborted: 0 });
  const restored: ServerMessage[] = [];
  await t.services.lobbies.subscribe({ userId: borya.user.id, send: (m) => restored.push(m) }, s.lobby.id);
  const game = (restored.filter((m) => m.type === "match").at(-1) as Extract<ServerMessage, { type: "match" }>).match!.game as SortingView;
  expect(game.watchScreen || game.phase === "review").toBe(true);
}, 20_000);

it("reveals on every device when the host plays from the same phone", async () => {
  const s = await setup(true);
  for (const p of s.players) expect(await s.sort(p)).toEqual({ ok: true });
  await s.until(s.players[1]!, "reveal");
  expect(s.view(s.players[1]!)).toMatchObject({ watchScreen: false }); expect(s.view(s.players[1]!).table).toHaveLength(2);
}, 20_000);
