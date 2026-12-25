import { appendFile } from "node:fs/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp, resetDb, signUp, SIMPLE_SVG, type TestApp } from "../test/helpers";

let t: TestApp;
let clients: Client[];
beforeEach(async () => {
  t = await createTestApp();
  await resetDb(t.db);
  await t.listen();
  clients = [];
});
afterEach(async () => {
  await Promise.all(clients.map((client) => client.close()));
  await t.close();
});

async function connect(secret?: string) {
  const client = new Client({ name: "player-test", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("/mcp", t.url), {
      requestInit: secret ? { headers: { Authorization: `Bearer ${secret}` } } : {},
    }),
  );
  clients.push(client);
  return client;
}

async function call(client: Client, name: string, args = {} as Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  const block = (result.content as { type: string; text?: string }[])[0];
  if (result.isError) throw new Error(block?.text);
  return JSON.parse(block!.text!);
}

describe("seat-only MCP", () => {
  it("serves guests only seat tools and refuses bad credentials", async () => {
    const guest = await connect();
    const tools = (await guest.listTools()).tools.map((x) => x.name);
    expect(tools).toContain("agent_join_by_link");
    expect(tools).not.toContain("config_get");
    expect(tools).not.toContain("lobby_create");
    await expect(connect("revoked")).rejects.toThrow();
    const resp = await guest.callTool({
      name: "config_get",
      arguments: { configId: "other", revealSecrets: true },
    });
    expect(resp.isError).toBe(true);
  });

  it("returns rendered pixels and denies an upcoming scene before reading a browser video grant", async () => {
    const owner = await signUp(t, "media-owner");
    const asset = await t.services.assets.createFromSvg(owner.user.id, "Кадр", SIMPLE_SVG);
    const original = await t.services.assets.file(asset.id);
    await appendFile(original!.path, "PRIVATE_IMAGE_METADATA");
    const client = await connect();
    const svc = t.services.lobbies;
    const { id: lobbyId, url } = await svc.create(owner.user, {
      config: { sdk: 1, game: "tic-tac-toe", gameVersion: 1 },
    });
    const attempt = (await call(client, "agent_prepare_join")).attempt;
    const { key } = await call(client, "agent_join_by_link", { url, name: "Гость", attempt });
    const videoAccess = vi.spyOn(svc, "videoAccess");
    vi.spyOn(svc, "botMediaView").mockResolvedValue({
      gameId: "quizor",
      now: 0,
      view: { blocks: [{ type: "image", asset: asset.id }], reveal: [], fields: [] },
    });
    const img = await client.callTool({ name: "agent_media", arguments: { lobbyId, key, assetId: asset.id } });
    expect(img.isError).not.toBe(true);
    const png = Buffer.from((img.content as { data: string }[])[0]!.data, "base64");
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.includes(Buffer.from("PRIVATE_IMAGE_METADATA"))).toBe(false);
    const hidden = await client.callTool({
      name: "agent_media",
      arguments: { lobbyId, key, sceneKey: "a".repeat(32) },
    });
    expect(hidden.isError).toBe(true);
    expect(videoAccess).not.toHaveBeenCalled();
  });

  it("creates blindly from a preset with a player token and gives two independent guests distinct identities", async () => {
    const owner = await signUp(t, "owner");
    const token = await t.app.inject({
      method: "POST",
      url: "/api/tokens",
      headers: { cookie: owner.cookie },
      payload: { name: "Игрок", scope: "player" },
    });
    expect(token.json().token.scope).toBe("player");
    const creator = await connect(token.json().secret);
    const caps = await call(creator, "game_capabilities", { gameId: "quizor" });
    expect(caps.presets.length).toBeGreaterThan(0);
    expect(caps).not.toHaveProperty("configSchema");
    expect(caps).not.toHaveProperty("presetConfigs");
    expect((await creator.listTools()).tools.map((x) => x.name)).not.toContain("config_probe");
    const { lobby, inviteUrl } = await call(creator, "lobby_create", {
      preset: { gameId: "tic-tac-toe", presetId: "classic", players: 4 },
      player: { name: "Рин", difficulty: "maximum" },
    });
    expect(lobby.seats).toBe(4);
    const first = await connect(),
      second = await connect();
    const attempt = (await call(first, "agent_prepare_join")).attempt;
    const one = await call(first, "agent_join_by_link", { url: inviteUrl, name: "Рин", attempt });
    const same = await call(first, "agent_join_by_link", { url: inviteUrl, name: "Рин", attempt });
    expect(same.key).toBe(one.key);
    const two = await call(second, "agent_join_by_link", {
      url: lobby.url,
      name: "Рин",
      attempt: (await call(second, "agent_prepare_join")).attempt,
    });
    expect(one.member.bot.number).not.toBe(two.member.bot.number);
    expect(one.member.bot.difficulty).toBe("maximum");
    const wait = await call(first, "agent_wait", { lobbyId: lobby.id, key: one.key, timeoutMs: 0 });
    expect(wait.event.kind).toBe("waiting");
    await expect(
      call(second, "agent_join_by_link", {
        url: inviteUrl,
        name: "Рин",
        attempt: (await call(second, "agent_prepare_join")).attempt,
      }),
    ).rejects.toThrow();
  });

  it("runs several players over one connection at once and reports the account limit", async () => {
    const owner = await signUp(t, "owner");
    const { secret } = await t.services.auth.createToken(owner.user.id, "Игроки", "player");
    const client = await connect(secret);
    const { lobby } = await call(client, "lobby_create", {
      preset: { gameId: "tic-tac-toe", presetId: "classic", players: 4 },
      player: { name: "Резерв" },
    });
    await t.services.lobbies.removeBot(owner.user, lobby.id, lobby.members[1].userId);
    const join = async (url: string, name: string) =>
      call(client, "agent_join_by_link", { url, name, attempt: (await call(client, "agent_prepare_join")).attempt });
    const seats = await Promise.all(["Рин", "Мику", "Рэй"].map((name) => join(lobby.url, name)));
    expect(new Set(seats.map((seat) => seat.key)).size).toBe(3);
    await t.services.lobbies.start(owner.user, lobby.id);
    // All three long polls stay open together on the single connection.
    const cursors = await Promise.all(seats.map(({ key }) => call(client, "agent_wait", { lobbyId: lobby.id, key, timeoutMs: 0 })));
    const waits = seats.map(({ key }, i) => call(client, "agent_wait", { lobbyId: lobby.id, key, after: cursors[i].event.cursor, timeoutMs: 10_000 }));
    await t.services.lobbies.action(owner.user, lobby.id, { type: "place", row: 0, col: 0 });
    const events = await Promise.all(waits);
    expect(events.map((entry) => entry.event.seat)).toEqual(cursors.map((entry) => entry.event.seat));
    expect(events.filter((entry) => entry.event.kind === "turn")).toHaveLength(1);

    const second = await t.services.lobbies.create(owner.user, { config: { sdk: 1, game: "tic-tac-toe", gameVersion: 1, rules: { players: 4 } } });
    await join(second.url, "Кай");
    await join(second.url, "Хару");
    await expect(join(second.url, "Лишний")).rejects.toThrow(/ai_player_quota/);
  });

  it("gives the rules once, all moves with outcomes, a check of an idea and a readable board", async () => {
    const owner = await signUp(t, "owner");
    const { lobbies } = t.services;
    const lobby = await lobbies.create(owner.user, { config: { sdk: 1, game: "tic-tac-toe", gameVersion: 1, rules: { board: { width: 12, height: 12 }, players: 2 } } });
    await lobbies.join(owner.user, lobby.id, "spectator");
    const client = await connect();
    const seats = [];
    for (const [name, difficulty] of [["Рин", "maximum"], ["Мику", "low"]] as const)
      seats.push({ lobbyId: lobby.id, key: (await call(client, "agent_join_by_link", { url: lobby.url, name, difficulty, attempt: (await call(client, "agent_prepare_join")).attempt })).key });
    const before = await call(client, "agent_brief", seats[0]);
    expect(before).toMatchObject({ level: "maximum", game: { id: "tic-tac-toe" }, strategy: expect.any(Array) });
    expect(await call(client, "agent_brief", seats[1])).not.toHaveProperty("strategy");
    await expect(call(client, "agent_moves", seats[0])).rejects.toThrow(/no_turn/);
    await lobbies.start(owner.user, lobby.id);

    const raw = await Promise.all(seats.map((seat) => client.callTool({ name: "agent_wait", arguments: { ...seat, timeoutMs: 0 } })));
    const blocks = raw.map((result) => (result.content as { text: string }[]).map((block) => block.text));
    const events = blocks.map(([text]) => JSON.parse(text!));
    const at = events.findIndex(({ event }) => event.kind === "turn"), seat = seats[at]!;
    for (const { brief } of events) expect(brief.actions.place).toBeTruthy();
    expect(events[at].event).not.toHaveProperty("board");
    expect(blocks[at]![0]).not.toContain("\n");
    expect(blocks[at]![1]!.split("\n")).toHaveLength(14);
    const { cursor, moves } = events[at].event;
    expect(moves).toMatchObject({ total: 144, page: 0, pages: 3 });
    // A lost first answer or a new chat on the same seat starts from zero and gets the rules again.
    expect((await call(client, "agent_wait", { ...seat, timeoutMs: 0 })).brief.actions).toBeTruthy();
    await expect(call(client, "agent_moves", { ...seat, action: { type: "drop", col: 0 } })).rejects.toThrow(/Доступны: place/);
    const second = await call(client, "agent_moves", { ...seat, page: 1 });
    expect(second).toMatchObject({ cursor, moves: { page: 1 } });
    const own = { type: "place", row: 5, col: 5 };
    expect((await call(client, "agent_moves", { ...seat, action: own })).check).toEqual({ action: own, outcome: { run: 1, completes: false, blocks: "" } });
    await expect(call(client, "agent_board", { ...seat, x: 0, y: 0 })).rejects.toThrow(/no_board/);
    await expect(call(client, "agent_act", { ...seat, cursor, action: { type: "place", row: 50, col: 0 } })).rejects.toThrow(/bad_cell|bad_action|out/);
    // The listed shape works too: players copy it as it is.
    expect(await call(client, "agent_act", { ...seat, cursor, action: { type: "place", fields: { row: 5, col: 5 } } })).toEqual({ ok: true });
    const next = await call(client, "agent_wait", { ...seat, after: cursor, timeoutMs: 0 });
    expect(next).not.toHaveProperty("brief");
    expect(next.event).toMatchObject({ kind: "observation", state: { lastMoves: [{ row: 5, col: 5 }] } });
    expect(next.event).not.toHaveProperty("moves");
  });
});
