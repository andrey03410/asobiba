#!/usr/bin/env node
// Live check of the "sorting" game: an agent prepares a surprise over MCP, a TV account hosts
// as a spectator, three people and an AI seat play. Evidence stays in storage/.
// Needs `npm run dev` and scripts/seed-verify.ts.
//   node scripts/verify-sorting.mjs                      full scenario over HTTP, WebSocket and MCP, about a minute
//   node scripts/verify-sorting.mjs --browser --look manga [--preset tier-list] [--host-plays] [--wait-start | --start-in-browser]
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
const out = resolve(root, "storage/verification/17-sorting-rounds");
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
/** One complete choice of any kind of round. `shift` makes the players differ. */
function choice(g, shift = 0) {
  const { block, items, round } = g, ids = items.map((i) => i.id);
  if (block.mode === "line") return { type: "line", round, line: shift % 8, ready: true };
  if (block.mode === "pick") return { type: "pick", round, order: Array.from({ length: block.pick }, (_, i) => ids[(i + shift) % ids.length]), ready: true };
  const free = [...block.categories.slice(shift % block.categories.length), ...block.categories.slice(0, shift % block.categories.length)];
  return { type: "sort", round, placements: ids.map((item) => { const c = free[0]; free.push(free.shift()); if (c.capacity === "one") free.pop(); return { item, category: c.id }; }) };
}
/** The AI sees only its own seat: one complete choice per round. */
async function aiStep(ai, lobbyId, seen) {
  const { event } = (await ai.call("agent_wait", { lobbyId, key: ai.conn.key, after: ai.after, timeoutMs: 100 })).json;
  if (!event) return null;
  ai.after = event.cursor;
  const g = event.state;
  if (event.seat !== null) seen?.push(event);
  if (event.kind === "turn" && g.phase === "choose") {
    assert.equal(event.moves.list.length, 1); const form = event.moves.list[0]; assert.equal(form.type, g.mode, "the AI is told the right action");
    const pick = { items: g.items.map((i) => ({ id: i.item })), round: g.round, block: { mode: g.mode, pick: form.fields.order?.minItems, categories: g.categories?.map((c) => ({ id: c.category, capacity: c.one ? "one" : "any" })) } };
    await ai.call("agent_act", { lobbyId, key: ai.conn.key, cursor: event.cursor, action: choice(pick, 1) });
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
  if (arg("rounds")) for (const block of template.rules.blocks) { block.rounds = Number(arg("rounds")); if (block.questions) block.questions = []; }
  template.rules.players = Number(arg("players", 3));
  const hostPlays = flag("host-plays"), { lobby } = await tv.request("POST", "/api/lobbies", { name: "Раскладка · проверка", config: template, ...(hostPlays ? { hostRole: "player" } : {}) });
  for (const p of hostPlays ? [b, c] : [b, c, d]) await p.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "player" });
  console.log(`BROWSER ${web}/lobby/${lobby.id}`);
  // Start only when both pages are open: a seat that never connected is not waited for.
  if (flag("wait-start")) await new Promise((ok) => process.stdin.once("data", ok));
  if (!flag("start-in-browser")) await tv.request("POST", `/api/lobbies/${lobby.id}/start`);
  let shift = 0;
  const auto = (peer) => { const g = peer.game; if (g?.phase !== "choose" || g.players[g.seat].ready || peer.done === g.step) return; peer.done = g.step; const s = shift++;
    setTimeout(() => peer.act(choice(g, s)), 700); };
  const peers = await Promise.all((hostPlays ? [c] : [c, d]).map((p) => connect(p, lobby.id, auto)));
  for (const at = Date.now(); peers[0].match?.phase !== "finished" && Date.now() - at < 30 * 60_000;) await pause(500);
  process.exit(0);
}

// 1. The agent prepares a surprise evening and nobody can read it by accident.
const portrait = (hue) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="600" height="800"><rect width="300" height="400" fill="hsl(${hue} 60% 40%)"/><circle cx="150" cy="150" r="70" fill="hsl(${hue} 40% 80%)"/></svg>`;
const assets = [];
for (let i = 0; i < 10; i++) assets.push((await agent.call("asset_create_svg", { svg: portrait(i * 36), name: `verify ${i}` })).json.asset);
const names = assets.map((_, i) => `Секретный персонаж №${i + 1}.`), items = names.map((name, i) => ({ id: `secret-${i + 1}`, name, title: `Тайное аниме ${i + 1}`, image: { asset: assets[i].id }, adult: true }));
const ids = (...n) => n.map((k) => `secret-${k}`), kmk = template.rules.blocks[0].categories;
const config = { ...template, title: "Проверка раскладки", rules: { ...template.rules, players: 4, blocks: [
  { mode: "pick", id: "best", title: "Лучший", pick: 1, perRound: 4, rounds: 2, items, questions: [{ title: "Секретный вопрос А?", items: ids(1, 2, 3, 4) }, { title: "Секретный вопрос Б?", items: ids(5, 6, 7, 8) }] },
  { mode: "pick", id: "top", title: "Топ-3", pick: 3, ordered: true, perRound: 6, rounds: 1, items },
  { mode: "line", id: "line", title: "Линия", rounds: 1, items },
  { mode: "sort", id: "kmk", title: "Kiss / Marry / Kill", categories: kmk, perRound: 3, rounds: 1, items }] } };
const clean = (value, label) => { const text = typeof value === "string" ? value : JSON.stringify(value); for (const word of ["Секретный", "Тайное аниме", "secret-", ...assets.map((a) => a.id)]) assert(!text.includes(word), `${label} leaks ${word}`); };
const checked = (await agent.call("config_validate", { config })).json;
assert.equal(checked.ok, true, JSON.stringify(checked.issues)); assert.equal(checked.secretsHidden, true); clean(checked, "config_validate");
const saved = (await agent.call("config_save", { config })).json; clean(saved, "config_save");
const configId = saved.config.id;
clean((await agent.call("config_get", { configId })).json, "config_get");
assert.equal((await agent.call("config_get", { configId, revealSecrets: true })).json.config.document.rules.blocks[0].questions[1].title, "Секретный вопрос Б?");
clean((await agent.call("config_simulate", { configId })).json, "config_simulate");
const shots = [["start", { moment: "start" }], ["end", { moment: "end" }], ...["best", "top", "line", "kmk"].map((id) => [id, { target: { kind: "round", id } }])];
await Promise.all(shots.map(async ([name, args]) => {
  const preview = await agent.call("config_preview", { configId, ...args });
  clean(preview.content.filter((x) => x.type === "text").map((x) => x.text).join(), "config_preview");
  await writeFile(resolve(out, `mcp-preview-${name}.png`), Buffer.from(preview.content.find((x) => x.type === "image").data, "base64"));
}));
await assert.rejects(agent.call("config_preview", { configId, target: { kind: "round", id: "nope" } }), /блока/);
const broken = structuredClone(config); broken.rules.blocks[0].questions[0].items = ids(1, 2); broken.rules.blocks[1].pick = 9;
const refused = (await agent.call("config_validate", { config: broken })).json; assert.equal(refused.ok, false); assert(refused.issues.length >= 2); clean(refused, "refused config");
const created = (await agent.call("lobby_create", { name: "Проверка раскладки", configId })).json, { lobby } = created;
assert.equal(lobby.hostRole, "spectator", "the TV account is a screen from the start");
clean((await agent.call("lobby_get", { lobbyId: lobby.id })).json, "lobby_get");
clean(await tv.request("GET", `/api/lobbies/${lobby.id}`), "lobby over HTTP");
console.log("PASS agent prepared the evening, nothing leaked");

// 2. The TV account hosts from the outside, three people and an AI take the seats.
await tv.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "player" }); await tv.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "spectator" });
for (const p of [b, c, d]) await p.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "player" });
const full = (await tv.request("GET", `/api/lobbies/${lobby.id}`)).lobby;
const ai = await joinAi(full.url), aiSeen = [];
await tv.request("POST", `/api/lobbies/${lobby.id}/start`);
let screen = await connect(tv, lobby.id);
const phones = await Promise.all([b, c, d].map((p) => connect(p, lobby.id))), all = () => [screen, ...phones], game = () => screen.game;
await until(() => all().every((x) => x.game?.phase === "choose"), "first round");
const lastSeat = phones[2].seat, aiSeat = [0, 1, 2, 3].find((s) => !phones.some((p) => p.seat === s)), host = (type, extra = {}) => screen.control({ type, step: game().step, ...extra });
const phase = (name, round, label = name) => until(() => game().phase === name && (round === undefined || game().round === round) && phones.every((p) => p.ws.readyState !== 1 || p.game.step === game().step), `${label} ${round ?? ""}`, 45_000);
const playAll = async () => { phones.forEach((p, i) => p.act(choice(p.game, i))); for (const { round } = game(); game().phase === "choose" && game().round === round;) await aiStep(ai, lobby.id, aiSeen); };
assert.equal(screen.seat, null); assert(phones.every((p) => p.seat !== null));
assert.equal(game().title, "Секретный вопрос А?"); assert.deepEqual(new Set(game().items.map((i) => i.id)), new Set(ids(1, 2, 3, 4)), "exact cards of the question");
const file = (item) => `/files/assets/${item.image.asset}`, current = game().items, future = assets[7];
assert.equal(await c.status(file(current[0])), 200, "current portrait"); assert.equal(await c.status(`/files/assets/${future.id}`), 403, "future portrait");
for (const x of all()) for (const word of ["Секретный вопрос Б", names[7]]) assert(!x.raw.at(-1).text.includes(word), "future round on the wire");
phones[0].act({ type: "pick", round: 1, order: [current[0].id], ready: true });
await until(() => game().players[phones[0].seat].ready, "ready on TV");
assert.equal(game().table, null); assert.equal(phones[1].game.table, null); assert.deepEqual(phones[1].game.mine.order, [null]);
phones[0].act({ type: "pick", round: 1, order: [current[1].id], ready: false });
await until(() => !game().players[phones[0].seat].ready, "changed after ready");
const refusals = phones[0].errors.length;
phones[0].act({ type: "line", round: 1, line: 0, ready: true }); phones[0].act({ type: "pick", round: 1, order: ["secret-8"], ready: true });
await until(() => phones[0].errors.length === refusals + 2, "wrong kinds refused");
phones[0].act(choice(phones[0].game, 0)); phones[1].act(choice(phones[1].game, 1));
while (!game().players[aiSeat].ready) await aiStep(ai, lobby.id, aiSeen);
await until(() => game().players.filter((p) => p.ready).length === 3, "three ready");
console.log("PASS choice, change after ready, foreign kinds refused, AI seat");

// 3. The last player drops out: a blink is forgiven, a real absence is not waited for.
phones[2].ws.close();
await until(() => !game().players[lastSeat].online, "offline mark"); await pause(1200); phones[2] = await connect(d, lobby.id);
await until(() => game().players[lastSeat].online, "back online"); assert.equal(game().phase, "choose");
phones[2].ws.close(); const left = Date.now();
await until(() => game().phase === "countdown", "absent player skipped", 20_000);
const waited = Date.now() - left; assert(waited > 7000 && waited < 11_000, `waited ${waited}`);
phones[2] = await connect(d, lobby.id);
host("reopen"); await phase("choose", 1, "countdown cancelled"); assert(game().players.every((p) => !p.ready)); assert.notEqual(phones[0].game.mine.order[0], null, "choices survive");
host("close"); await phase("reveal", 1);
assert.equal(game().table.length, 4); assert.equal(phones[0].game.table, null); assert.equal(phones[0].game.watchScreen, true);
await phase("review", 1); assert.equal(phones[0].game.table.length, 4); assert.deepEqual(game().table[lastSeat].order, [null]);
console.log(`PASS reveal on the TV only, absent player skipped after ${waited} ms, countdown cancelled`);

// 4. Corrections from the laptop: only the host, one press one step, every slip can be undone.
const errors = phones[0].errors.length; phones[0].control({ type: "next", step: phones[0].game.step }); await until(() => phones[0].errors.length > errors, "foreign next refused");
await pause(700);
const before = game().step; host("next"); screen.control({ type: "next", step: before });
await phase("choose", 2); await pause(250); assert.equal(game().round, 2); assert(screen.errors.some((e) => e.code === "stale_step"), "second press refused");
phones[0].act(choice(phones[0].game, 2)); await until(() => game().players[phones[0].seat].ready, "ready before the slip"); const kept = phones[0].game.mine;
host("skip"); await phase("choose", 3); assert.equal(game().undo.text, "Раунд 2 пропущен"); 
const gone = assets.slice(4, 8).find((x) => !game().items.some((i) => i.image.asset === x.id)); if (gone) assert.equal(await c.status(`/files/assets/${gone.id}`), 403, "skipped round is closed again");
host("undo"); await phase("choose", 2); assert.deepEqual(phones[0].game.mine, kept, "choices are back"); assert.equal(game().players[phones[0].seat].ready, true);
host("back"); await phase("review", 1, "back to the played round"); assert.equal(game().title, "Секретный вопрос А?");
host("replay"); await phase("reveal", 1, "reveal again"); host("next"); await phase("review", 1); await pause(650);
host("next"); await phase("choose", 2, "return to where we were");
await playAll(); await phase("reveal", 2); host("again"); await phase("choose", 2, "round again"); assert.deepEqual(phones[0].game.mine.order, [null]); assert.equal(game().undo.text, "Раунд 2 начат заново");
host("undo"); await phase("reveal", 2, "undo of again"); host("next"); await phase("review", 2); await pause(650);
console.log("PASS skip, undo, back, replay, again; second press refused");

// 5. Pause stops the clock, a reload changes nothing.
host("next"); await phase("choose", 3); assert.equal(game().block.mode, "pick"); assert.equal(game().block.ordered, true);
await playAll(); await phase("reveal", 3); await tv.request("POST", `/api/lobbies/${lobby.id}/pause`, { paused: true });
const still = game().step; await pause(2500); screen.ws.close(); screen = await connect(tv, lobby.id); await until(() => screen.game, "reload"); assert.equal(game().step, still, "paused"); assert.equal(game().phase, "reveal");
await tv.request("POST", `/api/lobbies/${lobby.id}/pause`, { paused: false }); await phase("review", 3); await pause(650);
// 6. The screen dies in the middle of the reveal: the phones take over and the evening goes on when it is back.
host("next"); await phase("choose", 4); assert.equal(game().block.mode, "line"); await playAll(); await phase("reveal", 4);
screen.ws.close(); const lost = Date.now(); await until(() => phones[0].game.screenOnline === false, "phones know the screen is gone");
await until(() => phones[0].game.table !== null, "the result reaches the phones", 25_000); const handover = Date.now() - lost;
screen = await connect(tv, lobby.id); await until(() => screen.game && phones[0].game.screenOnline, "screen is back"); await phase("review", 4); await pause(650);
console.log(`PASS pause and reload; without the screen phones showed the result after ${handover} ms`);

// 7. Last round is skipped by mistake, then found in the list; results stay correctable until the evening is closed.
host("next"); await phase("choose", 5); assert.equal(game().block.mode, "sort"); host("skip"); await phase("finale"); assert.equal(game().finale.blocks.length, 3);
host("goto", { round: 5 }); await phase("choose", 5, "skipped round from the list"); await playAll(); await phase("reveal", 5); host("next"); await phase("review", 5); await pause(650); host("next"); await phase("finale");
assert.deepEqual(game().rounds, Array(5).fill("done")); assert.equal(game().finale.blocks.length, 4); assert.equal(screen.match.phase, "playing");
host("goto", { round: 1 }); await phase("review", 1, "table from the results"); await pause(650); host("next"); await phase("finale", undefined, "results again");
host("finish"); await until(() => all().every((x) => x.match.phase === "finished"), "evening closed"); assert.equal(game().phase, "finale");
for (let i = 0; i < 40 && (await aiStep(ai, lobby.id, aiSeen)) !== "finished"; i++);
// Nothing opened early on any device: no message before a reveal carries a table.
for (const x of all()) for (const m of x.raw.filter((r) => ["choose", "countdown"].includes(r.phase))) assert.equal(JSON.parse(m.text).match.game.table, null);
for (const event of aiSeen) if (["choose", "countdown", "reveal"].includes(event.state.phase)) assert(!event.state.choices, "the AI sees no table early");
// 8. The same lobby plays another evening.
await tv.request("POST", `/api/lobbies/${lobby.id}/start`); await until(() => all().every((x) => x.game?.phase === "choose" && x.game.round === 1 && x.match.phase === "playing"), "rematch"); assert.equal(phones[0].game.mine.order[0], null);
await save("scenario.json", { lobbyId: lobby.id, configId, waited, handover, aiMoves: ai.moves, phases: phones[0].raw.map((r) => `${r.round}:${r.phase}`).filter((x, i, a) => x !== a[i - 1]) });
console.log(`PASS every kind played, skipped round restored, results corrected, rematch; AI moves ${ai.moves}`);
for (const x of all()) x.ws.close();
await ai.close(); await agent.close();
process.exit(0);
