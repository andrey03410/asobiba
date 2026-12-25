import { Match, presetDocument, validateConfig, createCatalog, type BoardProps, type ConfigDocument, type StageMenu } from "@asobiba/sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { COUNTDOWN_MS, demoCharacters, demoPosters, ICONS, LINES, LOOKS, NEXT_GUARD_MS, schedule, sorting, TONES, type Block, type Category, type Placement, type SortingRules, type SortingView } from "../index";
import { sortingClient } from "./index";
import { stageAt } from "./clock";
import { SORTING_CSS } from "./css";
import { backCommand, hostActions, nextRound } from "./host";
import { categoryVerdict, chipGrid, laneBoxes, verdict } from "./layout";
import { ICON, LOOK } from "./looks";
import { buildTitle, needsFrame } from "./parts";

type Doc = ConfigDocument<SortingRules>;
const doc = (id = "kiss-marry-kill") => presetDocument(sorting, sorting.presets.find((p) => p.id === id)!) as Doc;
const categories = (n: number): Category[] => TONES.slice(0, n).map((tone, i) => ({ id: `c${i}`, label: `Категория ${i}`, tone, icon: ICONS[i]!, capacity: "any" }));

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }) as [number, number, number];
  return .2126 * r + .7152 * g + .0722 * b;
}
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number]; return (x + .05) / (y + .05); };

describe("looks", () => {
  it.each(LOOKS)("%s keeps every text readable on every tone and player colour", (id) => {
    const l = LOOK[id];
    for (const tone of TONES) { expect(contrast(l.tones[tone], l.panel), `${tone} on panel`).toBeGreaterThanOrEqual(4.5); expect(contrast(l.onTone, l.tones[tone]), `text on ${tone}`).toBeGreaterThanOrEqual(4.5); }
    expect(new Set(l.seats).size).toBe(8); for (const seat of l.seats) expect(contrast(l.onTone, seat), `text on ${seat}`).toBeGreaterThanOrEqual(4.5);
    for (const [text, on] of [[l.text, l.bg], [l.text, l.panel], [l.muted, l.bg], [l.muted, l.panel], [l.onAccent, l.accent]] as const) expect(contrast(text, on)).toBeGreaterThanOrEqual(4.5);
    expect(SORTING_CSS).toContain(`font-family:"${l.family}"`);
  });
  it("draws every icon", () => { for (const icon of ICONS) expect(ICON[icon]).toMatch(/^M/); });
  it("asks nobody outside for fonts or pictures", () => expect(SORTING_CSS).not.toMatch(/https?:|@import/));
});

describe("layout", () => {
  it("keeps lanes and chips inside their boxes", () => {
    for (let n = 2; n <= 10; n++) for (const lane of laneBoxes(n, { x: 502, y: 124, w: 722, h: 520 })) { expect(lane.y).toBeGreaterThanOrEqual(124); expect(lane.y + lane.h).toBeLessThanOrEqual(644.01); expect(lane.x + lane.w).toBeLessThanOrEqual(1224.01); }
    for (let n = 1; n <= 8; n++) { const g = chipGrid(n, 440, 130); expect(g.cols * g.w + (g.cols - 1) * g.gap).toBeLessThanOrEqual(440.01); expect(g.h).toBeGreaterThanOrEqual(20); }
  });
  it("comments on a vote", () => {
    const cats = categories(3), say = (...votes: (string | null)[]) => verdict("x", votes.map((v) => ({ x: v })), cats)?.text;
    expect(say("c0", "c0", "c0")).toBe("Единогласно!"); expect(say("c0", "c1", "c2")).toBe("Все против всех!"); expect(say("c0", "c0", "c1")).toBe("Категория 0!");
    expect(say("c0", "c0", "c1", "c1")).toBe("Раскол!"); expect(say("c0", null)).toBeUndefined(); expect(say(null, null)).toBe("Никто не успел");
  });
  it("comments on a category", () => {
    const say = (...cards: (string | null)[]) => categoryVerdict("c", cards.map((id): Placement => id ? { [id]: "c", other: "d" } : {}));
    expect(say("a", "a", "a")).toEqual({ text: "Единогласно!", agreed: ["a"] }); expect(say("a", "a", "b")).toEqual({ text: "Двое сошлись!", agreed: ["a"] }); expect(say("a", "b", "x")!.text).toBe("Все против всех!");
    expect(say("a", "a", "b", "b")!.text).toBe("Раскол!"); expect(say("a", null, null)).toBeNull(); expect(say(null, null)!.text).toBe("Никто не успел");
  });
  it("frames small and landscape pictures", () => { expect(needsFrame(600, 800)).toBe(false); expect(needsFrame(200, 300)).toBe(true); expect(needsFrame(1920, 1080)).toBe(true); });
});

describe("reveal", () => {
  it("opens beats one by one, whenever a screen joins", () => {
    const top = schedule("lively", { mode: "pick", ordered: true, pick: 3, items: 6, seats: 2 }).beats;
    expect([...stageAt(top, 1).places]).toEqual(["0:2"]); expect([...stageAt(top, 5).places]).toEqual(["0:2", "1:2", "0:1", "1:1", "0:0"]); expect(stageAt(top, top.length)).toMatchObject({ verdict: true, seat: null });
    const best = schedule("lively", { mode: "pick", ordered: false, pick: 1, items: 6, seats: 2 }).beats, first = best.findIndex((x) => x.kind === "seat");
    expect(stageAt(best, first)).toMatchObject({ seat: 0, beam: 1, open: [] }); expect(stageAt(best, first + 1)).toMatchObject({ seat: 0, beam: null, open: [0] });
    const sort = schedule("lively", { mode: "sort", ordered: false, pick: 1, items: 2, seats: 2 }).beats; expect(stageAt(sort, 4)).toMatchObject({ item: 0, open: [0, 1], verdict: true }); expect(stageAt(sort, 5)).toMatchObject({ item: 1, open: [], verdict: false });
  });
});

describe("host", () => {
  const base = { rounds: ["done", "open", "open"], round: 2, totalRounds: 3, undo: null, phase: "choose" } as unknown as SortingView, now = { paused: false, canPause: true, finished: false, canPlayAgain: false };
  const ids = (view: Partial<SortingView>, state = {}) => hostActions({ ...base, ...view }, { ...now, ...state }).map((a) => a.id);
  it("offers what the moment allows and puts the likely step first", () => {
    expect(ids({})).toEqual(["close", "back", "pause", "skip"]); expect(ids({ round: 1, rounds: ["open", "open", "open"] })).toEqual(["close", "pause", "skip"]);
    expect(ids({ phase: "countdown" })).toEqual(["reopen", "pause"]); expect(ids({ phase: "reveal" })).toEqual(["next", "pause", "again", "skip"]);
    expect(ids({ phase: "review" })).toEqual(["next", "replay", "pause", "again", "skip"]); expect(ids({ phase: "finale" }, { canPause: false })).toEqual(["back", "playAgain", "finish"]);
    expect(ids({}, { paused: true })).toEqual(["pause"]); expect(ids({ phase: "finale" }, { finished: true, canPlayAgain: true })).toEqual(["playAgain"]); expect(ids({ phase: "finale" }, { finished: true })).toEqual([]);
    for (const phase of ["choose", "reveal", "review", "finale"] as const) for (const a of hostActions({ ...base, phase }, now)) expect(Boolean(a.hold)).toBe(["skip", "again", "playAgain", "finish"].includes(a.id));
  });
  it("names the round that comes next, over the played ones", () => {
    expect(nextRound({ ...base, rounds: ["done", "done", "open"], round: 1, phase: "review" })).toBe(3); expect(nextRound({ ...base, rounds: ["done", "skipped", "done"], round: 3, phase: "review" })).toBe(0);
  });
  it("undoes the freshest thing with the arrow", () => {
    const undo = { text: "", until: 100 }; expect(backCommand({ ...base, phase: "countdown", undo }, 50)).toBe("reopen"); expect(backCommand({ ...base, undo }, 50)).toBe("undo"); expect(backCommand({ ...base, undo }, 150)).toBe("back");
    expect(backCommand({ ...base, round: 1 }, 0)).toBeNull(); expect(backCommand({ ...base, phase: "review" }, 0)).toBeNull(); expect(backCommand({ ...base, phase: "finale" }, 0)).toBe("back");
  });
});

describe("boards", () => {
  const { Board } = sortingClient, menu: StageMenu = { openLobby() {}, openInformation() {}, togglePause() {}, busy: false };
  const render = (config: Doc, props: Partial<BoardProps> & Pick<BoardProps, "match">) => renderToStaticMarkup(<Board config={config} seat={null} assetUrl={(id) => `/files/assets/${id}`} stage connected playerNames={["Аня", "Боря", "Вера"]} stageMenu={menu} {...props} />);
  const open = (config: Doc, shared = true, seats = 3) => { const match = Match.start({ game: sorting, config, seats, seed: 2, startedAt: 0 }); match.dispatchControl("system", { type: "screen", shared, online: true }, 0); return match; };
  const viewOf = (match: Match, seat: number | null = null) => match.view(seat).game as SortingView;
  const choose = (match: Match, seat: number, at = 1) => { const v = viewOf(match, seat), ids = v.items.map((i) => i.id), b = v.block;
    expect(match.dispatch(seat, b.mode === "sort" ? { type: "sort", round: v.round, placements: ids.map((item, i) => ({ item, category: b.categories[i % b.categories.length]!.id })) } : b.mode === "pick" ? { type: "pick", round: v.round, order: Array.from({ length: b.pick }, (_, i) => ids[(i + seat) % ids.length]!), ready: true } : { type: "line", round: v.round, line: seat, ready: true }, at).ok).toBe(true); };
  it("tells the TV who is ready and never what was chosen", () => {
    const config = doc(), match = open(config), waiting = render(config, { match: match.view(null), controlRole: "host" });
    choose(match, 0);
    const html = render(config, { match: match.view(null), controlRole: "host" });
    expect(html.match(/is-ready/g)).toHaveLength(1); expect(html).toContain("Закрыть выбор"); expect(waiting).not.toContain("is-ready");
    expect(render(config, { match: match.view(null) })).not.toContain("Закрыть выбор");
    const phone = render(config, { match: match.view(0), seat: 0, onAction() {} });
    expect(phone).toContain("Изменить"); expect(phone.match(/is-full/g)).toHaveLength(3); expect(phone).not.toContain("Закрыть выбор");
    expect(render(config, { match: match.view(1), seat: 1, onAction() {} })).not.toContain("is-full");
  });
  it("draws every phase of every kind for one, three and eight players", () => {
    for (const id of ["kiss-marry-kill", "best-of-six", "top-five", "one-line", "save-two", "tier-list"]) for (const seats of [1, 3, 8]) {
      const config = doc(id); config.rules.players = seats; const playerNames = Array.from({ length: seats }, (_, i) => `Игрок с именем ${i}`), match = open(config, true, seats);
      const both = () => { const tv = render(config, { match: match.view(null), controlRole: "host", playerNames }), phone = render(config, { match: match.view(0), seat: 0, onAction() {}, playerNames }); expect(tv).toContain("srt-tv"); expect(phone).toContain("srt-hand"); return tv + phone; };
      both(); for (let s = 0; s < seats - (seats > 1 ? 1 : 0); s++) choose(match, s); if (seats > 1) match.dispatchControl("host", { type: "close", step: viewOf(match).step }, 2);
      both(); match.advance(2 + COUNTDOWN_MS); expect(viewOf(match).phase).toBe("reveal"); expect(both()).toContain("Смотрите на экран");
      match.advance(100_000); expect(viewOf(match).phase).toBe("review"); both();
      // The last player never chose: every table has to say so and not break.
      for (let i = 2, at = 100_000 + NEXT_GUARD_MS; viewOf(match).phase !== "finale"; i++) { const v = viewOf(match); match.dispatchControl("host", { type: v.phase === "review" ? "next" : "skip", step: v.step }, at += 700); }
      expect(both()).toContain("Итоги вечера");
    }
  });
  it("ranks every shown card and names equal places", () => {
    const config = doc("top-anime"), block = config.rules.blocks[0] as Extract<Block, { mode: "pick" }>; Object.assign(block, { pick: 3, perRound: 3, rounds: 1, questions: [] });
    expect(validateConfig(createCatalog([sorting]), config).ok).toBe(true);
    const match = open(config), ids = viewOf(match, 0).items.map((i) => i.id), rank = (seat: number, order: number[]) => expect(match.dispatch(seat, { type: "pick", round: 1, order: order.map((i) => ids[i]!), ready: true }, 1).ok).toBe(true);
    rank(0, [0, 1, 2]); rank(1, [0, 2, 1]); rank(2, [0, 1, 2]); match.advance(1 + COUNTDOWN_MS); match.advance(COUNTDOWN_MS + 60_000);
    const tv = render(config, { match: match.view(null), controlRole: "host" }), phone = render(config, { match: match.view(0), seat: 0, onAction() {} });
    expect(viewOf(match).phase).toBe("review"); expect(tv).toContain("k-podium"); expect(tv.match(/is-gold/g)).toHaveLength(1); expect(phone).toContain("у вас 1-е место"); expect(phone).not.toContain("не в топе");
    expect(render(config, { match: match.view(null), staticRender: true })).toMatch(/^<svg/);
  });
  it("goes category by category and puts together what everybody has built", () => {
    for (const seats of [1, 3, 8]) for (const phones of [false, true]) {
      const config = doc("anime-tier-list"), b = config.rules.blocks[0] as Extract<Block, { mode: "sort" }>, playerNames = Array.from({ length: seats }, (_, i) => `Игрок ${i}`); config.rules.players = seats;
      Object.assign(b, { reveal: "category", ordered: false, perRound: 5, rounds: 1, categories: categories(5).map((c, i) => ({ ...c, capacity: i < 4 ? "one" : "any" })) });
      expect(validateConfig(createCatalog([sorting]), config).ok).toBe(true);
      const match = open(config, !phones, seats), show = () => phones ? render(config, { match: match.view(0), seat: 0, onAction() {}, playerNames }) : render(config, { match: match.view(null), controlRole: "host", playerNames });
      for (let s = 0; s < seats; s++) choose(match, s); match.advance(1 + COUNTDOWN_MS);
      expect(viewOf(match).phase).toBe("reveal"); expect(show()).toContain("k-own"); expect(show()).toMatch(/[1-4] из 4/);
      const svg = render(config, { match: sortingClient.previewMatch(config, "end", 3), staticRender: true }); expect(svg).toContain("Кто что собрал"); expect(svg).not.toMatch(/NaN|undefined/);
      if (phones) match.dispatchControl("host", { type: "next", step: viewOf(match).step }, 1 + COUNTDOWN_MS + NEXT_GUARD_MS); else match.advance(100_000);
      if (viewOf(match).phase === "review") { expect(show()).toContain("k-built"); expect(show()).toContain("is-rest"); }
    }
  });
  it("names the common table after what lies on it", () => {
    const people = doc(), b = people.rules.blocks[0] as Extract<Block, { mode: "sort" }>; b.reveal = "category";
    expect(render(people, { match: sortingClient.previewMatch(people, "end", 3), staticRender: true })).toContain("Кто кого куда");
    const [who] = demoCharacters(1), [what] = demoPosters(); expect([[who!], [what!], [who!, what!]].map(buildTitle)).toEqual(["Кто кого куда", "Кто что собрал", "Кто что куда"]);
  });
  it("opens the reveal on phones only without a shared screen, and gives the host the wheel there", () => {
    const config = doc("best-of-six"), match = open(config, false); [0, 1, 2].forEach((s) => choose(match, s)); match.advance(1 + COUNTDOWN_MS);
    const host = render(config, { match: match.view(0), seat: 0, onAction() {}, controlRole: "host" }); expect(host).toContain("k-best"); expect(host).toContain("Сразу к итогу"); expect(host).toContain("Пропустить раунд");
    expect(render(config, { match: match.view(1), seat: 1, onAction() {} })).not.toContain("Сразу к итогу");
  });
  it("keeps the menu and every hidden control away from a plain board", () => {
    const config = doc(), match = open(config); expect(render(config, { match: match.view(null), stageMenu: undefined })).not.toContain("g-tab"); expect(render(config, { match: match.view(0), seat: 0, stageMenu: undefined })).not.toContain("k-sheet");
  });
  it("previews every block with invented cards only", () => {
    const secret = doc("evening"); for (const b of secret.rules.blocks) { b.items.forEach((c, i) => { c.name = `Секрет ${i}`; c.title = "Тайна"; }); b.questions.forEach((q) => { q.title = "Секретный вопрос"; }); }
    const svgs = [...(["start", "end"] as const).map((m) => sortingClient.previewMatch(secret, m, 3)), ...secret.rules.blocks.map((b) => sortingClient.previewTarget!(secret, { kind: "round", id: b.id }, 3))].map((match) => render(secret, { match, staticRender: true }));
    for (const svg of svgs) { expect(svg).toMatch(/^<svg/); expect(svg).not.toMatch(/Секрет|Тайна|NaN|undefined/); }
    expect(svgs[0]).toContain("Marry"); expect(() => sortingClient.previewTarget!(secret, { kind: "round", id: "nope" }, 1)).toThrow();
    // Lobby pages preview the public copy: no cards, no questions, only what kind they are.
    const shown = structuredClone(secret); shown.rules = sorting.presentRules!(shown.rules) as SortingRules; expect(render(shown, { match: sortingClient.previewMatch(shown, "start", 1), staticRender: true })).toMatch(/^<svg/);
  });
  it.each(LOOKS)("%s previews every preset for 1–8 seats", (look) => {
    for (const preset of sorting.presets) for (const players of [1, 3, 8]) { const config = doc(preset.id); (config.visual as { look: string }).look = look; config.rules.players = players; for (const moment of ["start", "end"] as const) expect(render(config, { match: sortingClient.previewMatch(config, moment, 1), staticRender: true })).not.toMatch(/NaN|undefined/); }
  });
  it("shows a work whole and by its full name", () => {
    const shows = doc("anime-tier-list"), match = open(shows, true, 2), { items } = viewOf(match);
    const tv = render(shows, { match: match.view(null) }), phone = render(shows, { match: match.view(0), seat: 0, onAction() {} });
    for (const html of [tv, phone]) { expect(html.match(/srt-portrait is-poster/g)).toHaveLength(3); expect(html.match(/srt-whole/g)).toHaveLength(3); }
    expect(phone).toContain(`«${items[0]!.name}»: выберите категорию`);
    const svg = render(shows, { match: sortingClient.previewMatch(shows, "end", 3), staticRender: true }); expect(svg).toContain("Название 1 из 3"); expect(svg).not.toContain("Персонаж");
  });
  it("has nine posters for a preview of a grid", () => {
    const config = doc("one-line"), b = config.rules.blocks[0] as Extract<Block, { mode: "line" }>; b.items = demoPosters(); b.questions = []; b.rounds = 1; delete (b as { poolSize?: number }).poolSize;
    expect(validateConfig(createCatalog([sorting]), config).ok).toBe(true); expect(demoCharacters().length).toBeGreaterThanOrEqual(10); expect(LINES).toHaveLength(8);
  });
});
