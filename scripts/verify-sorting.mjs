#!/usr/bin/env node
// Live check of the "sorting" game: an agent prepares a surprise over MCP, a TV account hosts
// as a spectator, three people and an AI seat play. Evidence stays in storage/.
// Needs `npm run dev` and scripts/seed-verify.ts.
//   node scripts/verify-sorting.mjs                      full scenario over HTTP, WebSocket and MCP
//   node scripts/verify-sorting.mjs --browser --look manga [--preset tier-list] [--host-plays] [--wait-start]
//     opens a lobby for a browser: verify-a is the TV, verify-b the phone, the others answer by themselves.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import WebSocket from "ws";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const flag = (name) => process.argv.includes(`--${name}`);
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
const root = resolve(import.meta.dirname, ".."), base = arg("base", process.env.BASE ?? "http://127.0.0.1:8787"), web = arg("web", "http://localhost:5173");
const out = resolve(root, "storage/verification/16-sorting-game");
const { accounts, mcpToken } = JSON.parse(await readFile(resolve(root, "storage/verify/accounts.json"), "utf8"));
await mkdir(out, { recursive: true });
const save = (name, data) => writeFile(resolve(out, name), JSON.stringify(data, null, 2) + "\n");
async function until(check, label, timeout = 15_000) {
  for (const at = Date.now(); !check();) { if (Date.now() - at > timeout) throw new Error(`Timeout: ${label}`); await pause(15); }
}

async function login(name) {
  const r = await fetch(`${base}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(accounts[name]) });
  assert.equal(r.status, 200, `login ${name}`);
  const cookie = r.headers.get("set-cookie").split(";")[0];
  return { name, cookie, async request(method, path, body) {
    const res = await fetch(base + path, { method, headers: { cookie, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = res.status === 204 ? null : await res.json();
    assert(res.ok, `${method} ${path}: ${res.status} ${JSON.stringify(data)}`);
    return data;
  }, async status(path) { return (await fetch(base + path, { headers: { cookie } })).status; } };
}
async function connect(who, lobbyId, onMatch) {
  const ws = new WebSocket(`${base.replace(/^http/, "ws")}/ws`, { headers: { cookie: who.cookie } });
  const c = { ws, match: null, seat: null, errors: [], raw: [], get game() { return this.match?.game; },
    act: (action) => ws.send(JSON.stringify({ type: "action", lobbyId, action })), control: (action) => ws.send(JSON.stringify({ type: "control", lobbyId, action })) };
  ws.on("message", (data) => {
    const m = JSON.parse(data.toString());
    if (m.type === "error") c.errors.push(m);
    if (m.type === "match" && m.match) { c.match = m.match; c.seat = m.seat; c.raw.push({ phase: m.match.game.phase, round: m.match.game.round, text: data.toString() }); onMatch?.(c); }
  });
  await new Promise((ok, fail) => { ws.once("open", ok); ws.once("error", fail); });
  ws.send(JSON.stringify({ type: "subscribe", lobbyId }));
  return c;
}
async function mcp(name, token) {
  const c = new Client({ name, version: "1" });
  await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), token ? { requestInit: { headers: { Authorization: `Bearer ${token}` } } } : undefined));
  return { close: () => c.close(), async call(tool, args = {}) {
    const r = await c.callTool({ name: tool, arguments: args });
    const text = r.content.find((x) => x.type === "text")?.text ?? "null";
    if (r.isError) throw new Error(`${tool}: ${text}`);
    return { json: JSON.parse(text), content: r.content };
  } };
}
async function joinAi(url) {
  const c = await mcp("verify-ai-seat");
  const { attempt } = (await c.call("agent_prepare_join")).json;
  const joined = (await c.call("agent_join_by_link", { url, name: "Рин", difficulty: "medium", attempt })).json;
  return { ...c, conn: { lobbyId: joined.member?.lobbyId ?? joined.lobbyId ?? joined.lobby?.id, key: joined.key }, after: 0, moves: 0 };
}
/** The AI sees only its own seat: one complete choice per round. */
async function aiStep(ai, lobbyId, seen) {
  const { event } = (await ai.call("agent_wait", { lobbyId, key: ai.conn.key, after: ai.after, timeoutMs: 100 })).json;
  if (!event) return null;
  ai.after = event.cursor;
  const g = event.state?.game;
  if (g) seen?.push(JSON.stringify(event.state));
  if (event.kind === "turn" && event.actions.some((a) => a.type === "sort")) {
    const free = [...g.block.categories];
    const placements = g.items.map((item) => { const c = free.at(-1); if (c.capacity === "one") free.pop(); return { item: item.id, category: c.id }; });
    await ai.call("agent_act", { lobbyId, key: ai.conn.key, cursor: event.cursor, action: { type: "sort", round: g.round, placements } });
    ai.moves++;
  }
  return event.kind;
}

const agent = await mcp("verify-sorting", mcpToken);
const caps = (await agent.call("game_capabilities", { gameId: "sorting" })).json;
const template = structuredClone(caps.presetConfigs.find((p) => p.id === arg("preset", "kiss-marry-kill")).config);
const [tv, b, c, d] = await Promise.all(["verify-a", "verify-b", "verify-c", "verify-d"].map(login));

if (flag("browser")) {
  if (arg("look")) template.visual.look = arg("look");
  if (arg("tempo")) template.rules.tempo = arg("tempo");
  if (arg("rounds")) template.rules.blocks[0].rounds = Number(arg("rounds"));
  template.rules.players = Number(arg("players", 3));
  const hostPlays = flag("host-plays"), { lobby } = await tv.request("POST", "/api/lobbies", { name: "Раскладка · проверка", config: template });
  await tv.request("POST", `/api/lobbies/${lobby.id}/join`, { role: hostPlays ? "player" : "spectator" });
  for (const p of hostPlays ? [b, c] : [b, c, d]) await p.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "player" });
  console.log(`BROWSER ${web}/lobby/${lobby.id}`);
  // Start only when both pages are open: a seat that never connected is not waited for.
  if (flag("wait-start")) await new Promise((ok) => process.stdin.once("data", ok));
  await tv.request("POST", `/api/lobbies/${lobby.id}/start`);
  let shift = 0;
  const auto = (peer) => { const g = peer.game; if (g?.phase !== "choose" || g.players[g.seat].ready || peer.done === g.round) return; peer.done = g.round; const s = shift++;
    setTimeout(() => peer.act({ type: "sort", round: g.round, placements: g.items.map((item, i) => ({ item: item.id, category: g.block.categories[(i + s) % g.block.categories.length].id })) }), 700); };
  const peers = await Promise.all((hostPlays ? [c] : [c, d]).map((p) => connect(p, lobby.id, auto)));
  for (const at = Date.now(); peers[0].match?.phase !== "finished" && Date.now() - at < 30 * 60_000;) await pause(500);
  process.exit(0);
}

// 1. The agent prepares a surprise and nobody can read it by accident.
const portrait = (hue) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="600" height="800"><rect width="300" height="400" fill="hsl(${hue} 60% 40%)"/><circle cx="150" cy="150" r="70" fill="hsl(${hue} 40% 80%)"/></svg>`;
const assets = [];
for (let i = 0; i < 6; i++) assets.push((await agent.call("asset_create_svg", { svg: portrait(i * 60), name: `verify ${i}` })).json.asset);
const names = Array.from({ length: 6 }, (_, i) => `Секретный персонаж №${i + 1}`);
const config = { ...template, title: "Проверка раскладки", rules: { ...template.rules, players: 4, blocks: [{ ...template.rules.blocks[0], rounds: 2,
  characters: names.map((name, i) => ({ id: `secret-${i + 1}`, name, title: `Тайное аниме ${i + 1}`, image: { asset: assets[i].id }, adult: true })) }] } };
delete config.rules.blocks[0].poolSize;
const clean = (value, label) => { const text = typeof value === "string" ? value : JSON.stringify(value); for (const word of ["Секретный персонаж", "Тайное аниме", "secret-", ...assets.map((a) => a.id)]) assert(!text.includes(word), `${label} leaks ${word}`); };
const checked = (await agent.call("config_validate", { config })).json;
assert.equal(checked.ok, true, JSON.stringify(checked.issues)); assert.equal(checked.secretsHidden, true); clean(checked, "config_validate");
const saved = (await agent.call("config_save", { config })).json; clean(saved, "config_save");
const configId = saved.config.id;
clean((await agent.call("config_get", { configId })).json, "config_get");
assert.equal((await agent.call("config_get", { configId, revealSecrets: true })).json.config.document.rules.blocks[0].characters.length, 6);
const simulated = (await agent.call("config_simulate", { configId })).json; clean(simulated, "config_simulate");
for (const moment of ["start", "end"]) {
  const preview = await agent.call("config_preview", { configId, moment });
  clean(preview.content.filter((x) => x.type === "text").map((x) => x.text).join(), "config_preview");
  await writeFile(resolve(out, `mcp-preview-${moment}.png`), Buffer.from(preview.content.find((x) => x.type === "image").data, "base64"));
}
const { lobby } = (await agent.call("lobby_create", { name: "Проверка раскладки", configId })).json;
clean((await agent.call("lobby_get", { lobbyId: lobby.id })).json, "lobby_get");
clean(await tv.request("GET", `/api/lobbies/${lobby.id}`), "lobby over HTTP");
console.log("PASS agent prepared the surprise, nothing leaked");

// 2. The TV hosts from the outside, three people and an AI take the seats.
await tv.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "spectator" });
for (const p of [b, c, d]) await p.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "player" });
const full = (await tv.request("GET", `/api/lobbies/${lobby.id}`)).lobby;
const ai = await joinAi(full.url), aiSeen = [];
await tv.request("POST", `/api/lobbies/${lobby.id}/start`);
const screen = await connect(tv, lobby.id), phones = await Promise.all([b, c, d].map((p) => connect(p, lobby.id))), all = [screen, ...phones];
await until(() => all.every((x) => x.game?.phase === "choose"), "first round");
assert.equal(screen.seat, null); assert(phones.every((p) => p.seat !== null));
const asset = (item) => `/files/assets/${item.image.asset}`;
const shown = screen.game.items, hidden = assets.filter((a) => !shown.some((i) => i.image.asset === a.id));
assert.equal(await c.status(asset(shown[0])), 200, "current portrait"); assert.equal(await c.status(`/files/assets/${hidden[0].id}`), 403, "future portrait");
for (const x of all) for (const name of names.filter((n) => !shown.some((i) => i.name === n))) assert(!x.raw.at(-1).text.includes(name), "future character on the wire");

const kinds = ["kiss", "marry", "kill"], sort = (p, order = kinds) => p.act({ type: "sort", round: p.game.round, placements: p.game.items.map((item, i) => ({ item: item.id, category: order[i] })) });
phones[0].act({ type: "place", round: 1, item: shown[0].id, category: "kiss" });
await until(() => phones[0].game.mine[shown[0].id] === "kiss", "own placement");
sort(phones[0]);
await until(() => screen.game.players[phones[0].seat].ready, "ready on TV");
assert.equal(screen.game.table, null); assert.equal(phones[1].game.table, null); assert.deepEqual(new Set(Object.values(phones[1].game.mine)), new Set([null]));
phones[0].act({ type: "place", round: 1, item: shown[0].id, category: "kill" });
await until(() => !screen.game.players[phones[0].seat].ready, "changed after ready");
sort(phones[0], ["kill", "marry", "kiss"]); sort(phones[1]);
await until(() => screen.game.players.filter((p) => p.ready).length >= 2, "two ready");
while (!screen.game.players[[0, 1, 2, 3].find((s) => !phones.some((p) => p.seat === s))].ready) await aiStep(ai, lobby.id, aiSeen);
console.log("PASS choice, change after ready, AI seat");

// 3. The last player drops out: a blink is forgiven, a real absence is not waited for.
phones[2].ws.close();
await until(() => !screen.game.players.at(phones[2].seat).online, "offline mark");
await pause(1500); phones[2] = await connect(d, lobby.id);
await until(() => screen.game.players.at(phones[2].seat).online, "back online"); assert.equal(screen.game.phase, "choose");
phones[2].ws.close(); const left = Date.now();
await until(() => screen.game.phase === "countdown", "absent player skipped", 20_000);
const waited = Date.now() - left; assert(waited > 7000 && waited < 11_000, `waited ${waited}`);
assert.equal(screen.game.table, null);
phones[2] = await connect(d, lobby.id);
await until(() => screen.game.phase === "reveal" && phones[0].game.phase === "reveal", "reveal");
assert.equal(screen.game.table.length, 4); assert.equal(phones[0].game.table, null); assert.equal(phones[0].game.watchScreen, true);
await until(() => screen.game.phase === "review" && phones[0].game.phase === "review", "review", 30_000);
assert.equal(phones[0].game.table.length, 4);
assert(Object.values(screen.game.table[phones[2].seat]).every((v) => v === null));
console.log(`PASS reveal on TV only, absent player skipped after ${waited} ms`);

// 4. Only the host turns the page and a double press turns one.
const errors = phones[0].errors.length;
phones[0].control({ type: "next", round: 1, phase: "review" });
await until(() => phones[0].errors.length > errors, "foreign next rejected");
await pause(700);
screen.control({ type: "next", round: 1, phase: "review" }); screen.control({ type: "next", round: 1, phase: "review" });
await until(() => screen.game.round === 2 && screen.game.phase === "choose", "second round"); await pause(300);
assert.equal(screen.game.round, 2); assert.equal(screen.game.phase, "choose"); assert(screen.errors.some((e) => e.code === "stale_round"), "second press refused");
await until(() => phones[0].game.round === 2, "phone in round 2");
sort(phones[0]);
await until(() => screen.game.players[phones[0].seat].ready, "ready 2");
screen.control({ type: "close", round: 2 });
await until(() => screen.game.phase === "countdown", "closed by host");
await until(() => screen.game.phase === "reveal", "reveal 2");
screen.control({ type: "next", round: 2, phase: "reveal" });
await until(() => screen.game.phase === "review", "straight to table"); await pause(650);
screen.control({ type: "next", round: 2, phase: "review" });
await until(() => all.every((x, i) => (i === 3 ? phones[2] : x).match.phase === "finished"), "finale");
assert(screen.game.finale.blocks[0].leaders.length === 3);
for (let i = 0; i < 20 && (await aiStep(ai, lobby.id, aiSeen)) !== "finished"; i++);
// Nothing opened early on any device: every message before the reveal carries no table and no foreign choice.
for (const x of [screen, ...phones]) for (const m of x.raw.filter((r) => ["choose", "countdown"].includes(r.phase))) assert.equal(JSON.parse(m.text).match.game.table, null);
await save("scenario.json", { lobbyId: lobby.id, configId, waited, aiMoves: ai.moves, phases: screen.raw.map((r) => `${r.round}:${r.phase}`), finale: screen.game.finale, result: screen.match.result });
console.log(`PASS host control, double press, close, finale; AI moves ${ai.moves}`);
for (const x of [screen, ...phones]) x.ws.close();
await ai.close(); await agent.close();
process.exit(0);
