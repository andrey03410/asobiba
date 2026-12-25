#!/usr/bin/env node
// Live check of a quizor evening on a shared screen: an agent prepares the questions with media over MCP,
// a TV account hosts as a spectator, three people answer, the AI host judges and comments. Evidence stays in storage/.
// Needs `npm run dev` and scripts/seed-verify.ts.
//   node scripts/verify-quizor-tv.mjs                      full scenario over HTTP, WebSocket and MCP, about a minute
//   node scripts/verify-quizor-tv.mjs --browser [--look manga | --preset facts-evening] [--no-ai] [--host-plays] [--slow 1500]
//     opens a lobby for a browser: verify-a is the TV and turns the pages, verify-b the phone, the others and the AI act by themselves.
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
const out = resolve(root, "storage/verification/20-quizor-tv");
const { accounts, mcpToken } = JSON.parse(await readFile(resolve(root, "storage/verify/accounts.json"), "utf8"));
await mkdir(out, { recursive: true });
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
    if (m.type === "match" && m.match) { c.match = m.match; c.seat = m.seat; c.raw.push({ phase: m.match.game.phase, question: m.match.game.questionId, text: data.toString() }); onMatch?.(c); }
  });
  await new Promise((ok, fail) => { ws.once("open", ok); ws.once("error", fail); });
  ws.send(JSON.stringify({ type: "subscribe", lobbyId }));
  return c;
}
const client = new Client({ name: "verify-quizor-tv", version: "1" });
await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${mcpToken}` } } }));
async function call(tool, args = {}) {
  const r = await client.callTool({ name: tool, arguments: args }), text = r.content.find((x) => x.type === "text")?.text ?? "null";
  if (r.isError) throw new Error(`${tool}: ${text}`);
  return { json: JSON.parse(text), content: r.content };
}

// What people write and how the AI judges it. The first is exact, the second needs a mind, the third is wrong.
const WORDS = {
  bebop: { say: ["ковбой бибоп", "Cowboy Bebop", "Триган"], right: { "Cowboy Bebop": "Английское название" }, wrong: "Другое аниме того же 1998 года", remark: "Макс, пустыня вместо космоса. Стрелял герой похоже, но в другом сериале." },
  kira: { say: ["Кира", "Кира!", "Эл"], right: {}, wrong: "Это его противник", remark: "Подозрительно быстро. Покажите-ка тетрадь." },
};
const REASONS = { right: "Верно по смыслу", wrong: "Не то" };
/** The AI host of the evening: answers every event of the lobby until it is stopped. */
function aiHost(lobbyId, key, { think = 0 } = {}) {
  const ai = { verdicts: 0, remarks: 0, seen: [], stopped: false, key };
  ai.done = (async () => {
    for (let after = 0; !ai.stopped;) {
      let reply; try { reply = (await call("agent_wait", { lobbyId, key, after, timeoutMs: 1500 })).json; } catch (e) { if (ai.stopped) return; throw e; }
      const { event } = reply; if (!event) continue;
      after = event.cursor; ai.instructions = reply.instructions ?? ai.instructions; ai.seen.push(event);
      if (event.kind === "finished") return;
      const { task } = event; if (!task) continue;
      await pause(think);
      const form = (type) => task.forms?.find((f) => f.type === type);
      try {
        if (task.kind === "grade" && form("verdict")) {
          const { pending } = task.context, { questionId } = form("verdict").fields, plan = WORDS[questionId];
          await call("agent_act", { lobbyId, key, cursor: event.cursor, action: { type: "verdict", questionId, remark: plan?.remark ?? "Принимается не всё.",
            grades: pending.map((p) => { const why = plan ? plan.right[p.answer] : /^(нэдзуко|рюук|манки|луфи|хокаге)/i.test(p.answer) && REASONS.right; return { seat: p.seat, fieldId: p.fieldId, grade: why ? "correct" : "miss", reason: why || plan?.wrong || REASONS.wrong }; }) } });
          ai.verdicts++;
        } else if (task.kind === "remark" && form("remark")) {
          const id = form("remark").fields.questionId ?? null;
          await call("agent_act", { lobbyId, key, cursor: event.cursor, action: { type: "remark", questionId: id, text: id ? "Записал. Дальше будет сложнее." : "Сужу по смыслу: опечатки и английские названия принимаю, угадывание наугад — нет." } });
          ai.remarks++;
        }
      } catch (e) { if (!/stale_agent_event|устар/i.test(e.message) && !ai.stopped) throw e; }
    }
  })();
  ai.done.catch((e) => { ai.failed = e.message; });
  return ai;
}
const solutions = new Map();
/** An answer of a guest: `shift` makes the players differ, words come from the script. */
function answersOf(g, shift) {
  return Object.fromEntries(g.fields.map((f) => {
    const ids = (f.options ?? f.items ?? f.left ?? []).map((o) => o.id);
    if (f.type === "choice") return [f.id, ids[shift % ids.length]];
    if (f.type === "multi") return [f.id, ids.filter((_, i) => i % 2 === shift % 2)];
    if (f.type === "order") return [f.id, [...ids.slice(shift % ids.length), ...ids.slice(0, shift % ids.length)]];
    if (f.type === "match") return [f.id, Object.fromEntries(ids.map((id, i) => [id, f.right[(i + shift) % f.right.length].id]))];
    if (f.type === "number") return [f.id, Math.min(f.max ?? 1e6, (f.min ?? 0) + 20 + shift * 5)];
    if (f.type === "point") return [f.id, { x: .3 + shift * .15, y: .4 }];
    const say = WORDS[g.questionId]?.say ?? solutions.get(g.questionId) ?? ["Луфи", "Рюук", "Не помню"];
    return [f.id, say[shift % say.length]];
  }));
}

// 1. The agent draws pictures, uploads a sound and prepares the evening.
const picture = (hue, text) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="1280" height="800"><rect width="640" height="400" fill="hsl(${hue} 45% 32%)"/><circle cx="450" cy="120" r="50" fill="hsl(${hue + 40} 90% 65%)"/><path d="M0 400L220 170L400 400Z" fill="hsl(${hue} 50% 18%)"/><text x="40" y="80" font-size="44" font-family="sans-serif" fill="#fff">${text}</text></svg>`;
const drawn = async (hue, text) => (await call("asset_create_svg", { svg: picture(hue, text), name: `verify ${text}` })).json.asset.id;
function tone(seconds) {
  const rate = 8000, n = rate * seconds, wav = Buffer.alloc(44 + n * 2);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin(i / rate * Math.PI * 2 * [262, 330, 392, 523][Math.floor(i / rate * 3) % 4]) * 4000), 44 + i * 2);
  return wav;
}
async function evening(look) {
  const [street, answer, a, b, c, d] = await Promise.all([[220, "Улица"], [30, "Ответ"], [120, "№1"], [265, "№2"], [310, "№3"], [0, "№4"]].map((x) => drawn(...x)));
  const { uploadUrl } = (await call("asset_upload_begin", { name: "opening.wav" })).json, put = await fetch(base + new URL(uploadUrl).pathname, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: tone(12) });
  assert.equal(put.status, 201, "upload"); const sound = (await put.json()).asset.id;
  const named = (list, p) => list.map((text, i) => ({ id: `${p}${i + 1}`, text }));
  return { files: { street, answer, a, b, c, d, sound }, config: { sdk: 1, game: "quizor", gameVersion: 1, title: "Проверка вечера", series: { rounds: 1 }, timer: { turnSeconds: 0 }, visual: { look }, rules: {
    players: { min: 2, max: 8 }, presenter: "optional", defaults: { judge: "assisted", shuffleOptions: "shared", penalty: 50, timers: { answerSeconds: 60 } }, rounds: [
      { id: "facts", title: "Разминка", questions: [
        { id: "bebop", prompt: "Из какого аниме этот опенинг?", blocks: [{ type: "audio", asset: sound }], fields: [{ id: "a", type: "text", label: "Название аниме", answers: [{ text: "Ковбой Бибоп" }] }], answer: "«Ковбой Бибоп»", reveal: [{ type: "image", asset: answer }, { type: "text", text: "Опенинг Tank!, 1998 год" }], settings: { value: 300, penalty: 100 } },
        { id: "hat", prompt: "Какая картинка первая?", fields: [{ id: "a", type: "choice", options: [a, b, c, d].map((asset, i) => ({ id: `o${i + 1}`, text: `Вариант ${i + 1}`, asset, media: "image", ...(i ? {} : { grade: "correct" }) })) }] },
        { id: "films", prompt: "Какие из этих фильмов снял Хаяо Миядзаки?", fields: [{ id: "a", type: "multi", scoring: "per-item", options: named(["Порко Россо", "Мой сосед Тоторо", "Твоё имя", "Паприка"], "m").map((o, i) => ({ ...o, correct: i < 2 })) }] },
        { id: "heroes", prompt: "Кто из какого аниме?", fields: [{ id: "a", type: "match", scoring: "per-item", left: named(["Эдвард Элрик", "Спайк Шпигель", "Рей Аянами"], "l"), right: named(["Стальной алхимик", "Ковбой Бибоп", "Евангелион"], "r"), correct: { l1: "r1", l2: "r2", l3: "r3" } }], settings: { value: 300 } },
      ] },
      { id: "speed", title: "На скорость", questions: [
        { id: "years", prompt: "Расставьте от раннего к позднему", fields: [{ id: "a", type: "order", scoring: "position", items: named(["Акира", "Евангелион", "Атака титанов"], "i"), correct: ["i1", "i2", "i3"] }] },
        { id: "series", prompt: "Сколько серий в «Евангелионе»?", fields: [{ id: "a", type: "number", target: 26, min: 1, max: 60, step: 1, precision: 0, input: "slider", unit: "серий", steps: [{ condition: { type: "nearest", rank: 1 }, grade: "correct" }] }] },
        { id: "moon", prompt: "Где на картинке луна?", fields: [{ id: "a", type: "point", asset: street, target: { x: .7, y: .3 }, zones: [{ type: "circle", x: .7, y: .3, radius: .12, grade: "correct" }] }] },
        { id: "kira", prompt: "Под каким именем Лайт Ягами наводил страх на весь мир?", fields: [{ id: "a", type: "text", answers: [{ text: "Кира" }] }], settings: { mode: "buzz", value: 200, penalty: 100 } },
        { id: "free", prompt: "Без времени: что ест Рюк?", fields: [{ id: "a", type: "text", answers: [{ text: "Яблоки" }] }], settings: { timers: { answerSeconds: 0 } } },
      ] },
    ] } } };
}
const agent = { role: "presenter", instructions: "Суди мягко, комментируй коротко." };
const [tv, b, c, d] = await Promise.all(["verify-a", "verify-b", "verify-c", "verify-d"].map(login));

if (flag("browser")) {
  const preset = arg("preset"), config = preset ? (await call("game_capabilities", { gameId: "quizor" })).json.presetConfigs.find((p) => p.id === preset).config : (await evening(arg("look", "holo"))).config;
  const hostPlays = flag("host-plays"), withAi = !flag("no-ai"), slow = Number(arg("slow", 1200));
  if (preset) for (const q of config.rules.rounds.flatMap((r) => r.questions)) { const known = q.fields.find((f) => f.type === "text")?.answers?.[0]?.text; if (known) solutions.set(q.id, [known, `${known}!`, "Не помню"]); }
  if (!withAi) config.rules.presenter = "optional";
  const { lobby } = (await call("lobby_create", { name: "Вечер · проверка", config, ...(withAi ? { agent } : {}), ...(hostPlays ? { hostRole: "player" } : {}) })).json;
  for (const p of hostPlays ? [b, c] : [b, c, d]) await p.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "player" });
  let ai = withAi && aiHost(lobby.id, (await call("agent_attach", { lobbyId: lobby.id })).json.key, { think: slow });
  console.log(`BROWSER ${web}/lobby/${lobby.id}`);
  const shifts = new Map(), auto = (peer) => { const g = peer.game, step = `${g.questionId}:${g.answering}`; if (!g || peer.done === step) return;
    const shift = shifts.get(peer) ?? shifts.set(peer, shifts.size).get(peer);
    if (g.legal.includes("answer")) { peer.done = step; const send = () => (peer.match.pause || peer.game.paused ? setTimeout(send, 500) : peer.act({ type: "answer", questionId: g.questionId, answers: answersOf(g, shift) })); setTimeout(send, slow * (1 + shift)); } };
  const peers = []; for (const p of hostPlays ? [c] : [c, d]) { const peer = await connect(p, lobby.id, (x) => auto(x)); peers.push(peer); }
  process.stdin.on("data", async (line) => { const word = String(line).trim(); if (word === "detach" && ai) { ai.stopped = true; await call("agent_detach", { lobbyId: lobby.id, key: ai.key }); console.log("AI is gone"); } if (word === "attach") { ai = aiHost(lobby.id, (await call("agent_attach", { lobbyId: lobby.id })).json.key, { think: slow }); console.log("AI is back"); } });
  for (const at = Date.now(); peers[0].match?.phase !== "finished" && Date.now() - at < 30 * 60_000;) await pause(500);
  console.log("FINISHED"); process.exit(0);
}

const { files, config } = await evening("holo");
const checked = (await call("config_validate", { config })).json; assert.equal(checked.ok, true, JSON.stringify(checked.issues));
const { config: saved } = (await call("config_save", { config })).json;
const simulated = (await call("config_simulate", { configId: saved.id })).json; assert(!JSON.stringify(simulated).includes("never-ends"), "simulation ends");
await Promise.all([["start", { moment: "start" }], ["end", { moment: "end" }], ["bebop", { target: { kind: "question", id: "bebop" } }], ["heroes", { target: { kind: "question", id: "heroes" } }]].map(async ([name, args]) => {
  const preview = await call("config_preview", { configId: saved.id, ...args }); await writeFile(resolve(out, `mcp-preview-${name}.png`), Buffer.from(preview.content.find((x) => x.type === "image").data, "base64")); }));
const { lobby } = (await call("lobby_create", { name: "Проверка вечера", configId: saved.id, agent })).json;
assert.equal(lobby.hostRole, "spectator", "the TV account is a screen from the start");
let ai = aiHost(lobby.id, (await call("agent_attach", { lobbyId: lobby.id })).json.key);
console.log("PASS the agent prepared the evening with pictures and a sound and took the role of the host");

// 2. The TV account hosts from the outside, three people take the seats.
for (const p of [b, c, d]) await p.request("POST", `/api/lobbies/${lobby.id}/join`, { role: "player" });
await tv.request("POST", `/api/lobbies/${lobby.id}/start`);
let screen = await connect(tv, lobby.id); const phones = await Promise.all([b, c, d].map((p) => connect(p, lobby.id)));
const all = () => [screen, ...phones], game = () => screen.game, host = (type, extra = {}) => screen.control({ type, ...(["next", "close", "skip"].includes(type) ? { step: game().step } : {}), ...extra });
process.on("uncaughtExceptionMonitor", () => console.error("STATE", JSON.stringify({ phase: game()?.phase, question: game()?.questionId, submitted: game()?.submitted, pause: screen.match?.pause, errors: all().map((x) => x.errors), ai: { verdicts: ai.verdicts, last: ai.seen.at(-1)?.task, failed: ai.failed } })));
const at = (phase, question, label = "") => until(() => all().every((x) => x.ws.readyState !== 1 || (x.game?.phase === phase && (question === undefined || x.game.questionId === question))), `${label} ${phase} ${question ?? ""}`, 20_000);
const say = (i, answers) => phones[i].act({ type: "answer", questionId: phones[i].game.questionId, answers }), scores = () => phones.map((p) => game().players[p.seat].score);
const ready = async (question) => { // the page of the TV reports loaded files
  await until(() => game().questionId === question && ["preload", "show", "answer"].includes(game().phase), `question ${question}`);
  if (game().phase === "preload") screen.control({ type: "screen-ready", questionId: question });
  await until(() => phones.every((p) => p.game.questionId === question && (p.game.canAnswer || p.game.legal.includes("buzz"))), `answers open ${question}`); };
const next = async (question) => { host("next"); await ready(question); };
await at("intro"); assert.equal(screen.seat, null); assert(phones.every((p) => p.seat !== null));
await until(() => phones[0].game.remark.includes("Сужу по смыслу"), "greeting of the AI"); assert.equal(ai.instructions, agent.instructions);
const foreign = phones[0].errors.length; phones[0].control({ type: "next", step: phones[0].game.step }); await until(() => phones[0].errors.length > foreign, "a guest does not turn pages");

// 3. A sound question: exact answer by the algorithm, a disputed one by the AI, an answer can be changed.
const file = (id) => `/files/assets/${id}`;
assert.equal(await c.status(file(files.sound)), 403, "a future sound is closed");
await next("bebop"); assert.equal(await tv.status(file(files.sound)), 200, "the TV plays the sound"); assert.equal(await c.status(file(files.answer)), 403, "the picture of the answer is closed"); assert.equal(await c.status(file(files.street)), 403, "a later picture is closed");
say(0, { a: "Стальной алхимик" }); await until(() => phones[0].game.canEdit, "answer accepted"); phones[0].act({ type: "edit" }); await until(() => phones[0].game.canAnswer, "answer reopened");
say(0, { a: WORDS.bebop.say[0] }); say(1, { a: WORDS.bebop.say[1] }); say(2, { a: WORDS.bebop.say[2] });
await at("reveal", "bebop"); assert.deepEqual(scores(), [300, 300, -100]); assert.equal(ai.verdicts, 1);
assert.deepEqual(ai.seen.find((e) => e.task?.kind === "grade").task.context.pending.map((p) => p.answer).sort(), ["Cowboy Bebop", "Триган"], "the AI gets only disputed answers");
assert(JSON.stringify(game().answers).includes("Английское название")); assert(game().remark.includes("пустыня")); assert.equal(await c.status(file(files.answer)), 200, "the answer is open now");
console.log("PASS sound question, changed answer, one verdict for two disputed answers, closed files");

// 4. The host corrects from the TV: grades, scores, undo.
const [first, , third] = phones.map((p) => p.seat);
host("regrade", { questionId: "bebop", seat: third, grade: "correct" }); await until(() => scores()[2] === 300, "regrade"); host("undo"); await until(() => scores()[2] === -100, "undo of regrade");
host("adjust-score", { seat: first, delta: 100, reason: "" }); await until(() => scores()[0] === 400, "+100"); host("undo"); await until(() => scores()[0] === 300, "undo of +100");
const step = game().step; await next("hat"); screen.control({ type: "next", step }); await pause(300); assert.equal(game().questionId, "hat", "a second press of the same page changes nothing"); assert(["show", "answer"].includes(game().phase));
const pick = (i, id) => say(i, { a: id }); pick(0, "o1"); pick(1, "o2"); pick(2, "o1"); await at("reveal", "hat"); assert.deepEqual(scores(), [400, 250, 0]);
host("regrade", { questionId: "bebop", seat: third, grade: "partial" }); await until(() => scores()[2] !== 0, "a past question is corrected"); host("undo"); await until(() => scores()[2] === 0, "and restored");
console.log("PASS corrections of this and of a past question, scores, undo, one press one page");

// 5. Several answers, pairs; a pause and a reload in the middle.
await next("films"); say(0, { a: ["m1", "m2"] }); await tv.request("POST", `/api/lobbies/${lobby.id}/pause`, { paused: true }); await until(() => phones.every((p) => p.match.pause || p.game.paused), "pause");
screen.ws.close(); await pause(400); screen = await connect(tv, lobby.id); await until(() => screen.game, "TV reloaded"); assert.equal(screen.seat, null);
await tv.request("POST", `/api/lobbies/${lobby.id}/pause`, { paused: false }); await until(() => phones[1].game.canAnswer, "resumed", 10_000); say(1, { a: ["m1"] }); say(2, { a: ["m3"] }); await at("reveal", "films"); assert(game().answers.find((x) => x.seat === first).points === 100);
await next("heroes"); say(0, { a: { l1: "r1", l2: "r2", l3: "r3" } }); say(1, { a: { l1: "r1", l2: "r3", l3: "r2" } }); say(2, { a: { l1: "r2", l2: "r3", l3: "r1" } }); await at("reveal", "heroes"); assert.equal(game().answers.find((x) => x.seat === first).points, 300);
host("next"); await until(() => ["round-reveal", "intro"].includes(game().phase), "scores between rounds"); if (game().phase === "round-reveal") host("next"); await until(() => game().phase === "intro" && game().round === 2, "second round");
console.log("PASS several answers, pairs, pause, reload of the TV, scores between rounds");

// 6. Order, a slider, a point; then the AI disappears while it is needed.
await next("years"); [["i1", "i2", "i3"], ["i2", "i1", "i3"], ["i3", "i2", "i1"]].forEach((x, i) => say(i, { a: x })); await at("reveal", "years");
await next("series"); [26, 24, 40].forEach((x, i) => say(i, { a: x })); await at("reveal", "series"); assert.deepEqual(phones.map((p) => game().answers.find((x) => x.seat === p.seat).points > 0), [true, false, false]);
await next("moon"); [[.7, .3], [.1, .1], [.72, .31]].forEach(([x, y], i) => say(i, { a: { x, y } })); await at("reveal", "moon");
const before = scores(); await next("kira"); const press = (i, reactionMs) => phones[i].act({ type: "buzz", reactionMs });
await pause(450); press(1, 400); press(2, 200); await until(() => game().answering === third, "the faster reaction wins inside one window"); assert(!phones[0].game.canAnswer);
ai.stopped = true; await call("agent_detach", { lobbyId: lobby.id, key: ai.key }); await until(() => all().every((x) => x.match.pause?.reason === "presenter-disconnected"), "pause without the AI");
const key = (await call("agent_attach", { lobbyId: lobby.id })).json.key, lost = ai; ai = aiHost(lobby.id, key); await tv.request("POST", `/api/lobbies/${lobby.id}/pause`, { paused: false }); await until(() => phones[2].game.canAnswer, "the AI is back", 10_000);
say(2, { a: "Эл" }); await until(() => ai.verdicts === 1 && game().phase === "answer" && phones[1].game.legal.includes("buzz"), "a wrong answer passes the button on");
await pause(300); press(1, 250); await until(() => phones[1].game.canAnswer, "second try"); say(1, { a: "Кира" }); await at("reveal", "kira"); assert.equal(scores()[1], before[1] + 200); assert.equal(scores()[2], before[2] - 100, "the wrong answer has its price");
console.log("PASS order, slider, point, button with a second try; the AI left and came back");

// 7. Without a clock and without the AI: the algorithm goes on, the TV drops out, the evening ends and starts again.
await next("free"); assert.equal(game().deadline, null, "no clock"); ai.stopped = true; await call("agent_detach", { lobbyId: lobby.id, key: ai.key }); await until(() => screen.match.pause, "pause"); await tv.request("POST", `/api/lobbies/${lobby.id}/agent`, { action: "algorithm" }); if (screen.match.pause) await tv.request("POST", `/api/lobbies/${lobby.id}/pause`, { paused: false });
await until(() => phones[0].game.canAnswer, "goes on with the algorithm", 10_000); say(0, { a: "яблоки" }); say(1, { a: "Яблаки" }); screen.ws.close(); await until(() => phones[0].game.screen.online === false, "phones know the screen is gone"); say(2, { a: "Груши" });
await until(() => phones[0].game.phase === "reveal", "reveal without the screen"); screen = await connect(tv, lobby.id); await until(() => screen.game && phones[0].game.screen.online, "the screen is back"); assert.equal(game().answers.find((x) => x.seat === first).points, 100);
for (let i = 0; i < 4 && game().phase !== "done"; i++) { const was = game().step; host("next"); await until(() => game().phase === "done" || game().step !== was, "to the results"); }
await until(() => all().every((x) => x.match.phase === "finished"), "evening closed"); assert.equal(game().phase, "done"); const total = scores();
// Nothing about an answer reaches a phone before the reveal.
for (const x of all()) for (const m of x.raw.filter((r) => ["show", "answer", "preload", "judging"].includes(r.phase))) assert(!m.text.includes('"solution"') && !(m.question === "bebop" && /Tank!|Ковбой Бибоп/.test(m.text)), `answer leaked in ${m.phase} ${m.question}`);
await tv.request("POST", `/api/lobbies/${lobby.id}/start`); await until(() => all().every((x) => x.game?.phase === "intro" && x.match.phase === "playing"), "another evening"); assert.deepEqual(scores(), [0, 0, 0]);
await writeFile(resolve(out, "scenario.json"), JSON.stringify({ lobbyId: lobby.id, total, verdicts: lost.verdicts + ai.verdicts, remarks: lost.remarks + ai.remarks }, null, 2));
console.log(`PASS no clock, algorithm instead of the AI, lost TV, results ${total.join(" / ")}, rematch; verdicts ${lost.verdicts + ai.verdicts}, remarks ${lost.remarks + ai.remarks}`);
await tv.request("DELETE", `/api/lobbies/${lobby.id}`).catch(() => {});
process.exit(0);
