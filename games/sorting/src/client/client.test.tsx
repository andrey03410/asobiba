import { readFileSync } from "node:fs";
import { Match, presetDocument, type BoardProps, type ConfigDocument } from "@asobiba/sdk";
import type { MeasureText } from "@douga/video/typography-types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { demoCharacters, demoPosters, ICONS, LOOKS, sorting, TONES, type Category, type Placement, type SortingRules, type SortingView } from "../index";
import { revealMs } from "../timing";
import { sortingClient } from "./index";
import { DOUGA_ROOT_COLOR } from "./css";
import { chipGrid, laneBoxes, verdict } from "./layout";
import { ICON, LOOK } from "./looks";
import { needsFrame } from "./parts";
import { overlay, placeLocally, unconfirmed } from "./Phone";
import { buildFinalePlan, buildReveal, type PlanInput } from "./reveal-plan";

const measureText: MeasureText = (text, style) => ({ width: [...text].length * style.fontSize * .55, fonts: [`${style.font}-${style.weight}-normal`], missing: [] });
const input = (patch: Partial<PlanInput> = {}): PlanInput => ({ look: LOOK.holo, frame: "wide", tempo: "lively", reduced: false, plain: false, art: () => "data:image/png;base64,AA", categoryArt: () => null, names: Array.from({ length: 8 }, (_, i) => `Очень длинное имя ${i}`), measureText, ...patch });
const categories = (n: number): Category[] => TONES.slice(0, n).map((tone, i) => ({ id: `c${i}`, label: `Категория ${i}`, tone, icon: ICONS[i]!, capacity: "any" }));
const people = demoCharacters(6);
const table = (seats: number, cats: number): Placement[] => Array.from({ length: seats }, (_, s) => Object.fromEntries(people.map((p, i) => [p.id, s === 3 ? null : `c${(s + i) % cats}`])));

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }) as [number, number, number];
  return .2126 * r + .7152 * g + .0722 * b;
}
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number]; return (x + .05) / (y + .05); };

describe("looks", () => {
  it.each(LOOKS)("%s keeps every text readable on every tone", (id) => {
    const l = LOOK[id];
    for (const tone of TONES) { expect(contrast(l.tones[tone], l.panel), `${tone} on panel`).toBeGreaterThanOrEqual(4.5); expect(contrast(l.onTone, l.tones[tone]), `text on ${tone}`).toBeGreaterThanOrEqual(4.5); }
    for (const [text, on] of [[l.text, l.bg], [l.text, l.panel], [l.muted, l.bg], [l.muted, l.panel], [l.onAccent, l.accent]] as const) expect(contrast(text, on)).toBeGreaterThanOrEqual(4.5);
  });
  it("draws every icon", () => { for (const icon of ICONS) expect(ICON[icon]).toMatch(/^M/); });
});

describe("reveal plan", () => {
  it.each(LOOKS.flatMap((look) => (["wide", "tall"] as const).map((frame) => [look, frame] as const)))("%s %s compiles for any size of the table", (look, frame) => {
    for (const [seats, cats, count] of [[1, 2, 1], [3, 3, 3], [8, 10, 6], [5, 5, 4]] as const) for (const reduced of [false, true]) {
      const items = people.slice(0, count), res = buildReveal(input({ look: LOOK[look], frame, reduced }), { id: "b", title: "B", ordered: false, categories: categories(cats) }, items, table(seats, cats));
      expect(res.problems).toEqual([]); expect(res.ready).toBe(true);
      // The server turns the phase by the same clock the picture runs on.
      expect(res.durationMs).toBe(revealMs("lively", count, seats));
      expect(Math.abs(res.plan.durationInFrames / res.plan.fps * 1000 - res.durationMs)).toBeLessThan(120);
      expect(res.cues.every((cue) => cue.at >= 0 && cue.at < res.durationMs)).toBe(true);
    }
  });
  it("carries only the characters it was given", () => {
    const text = JSON.stringify(buildReveal(input(), { id: "b", title: "B", ordered: false, categories: categories(3) }, people.slice(0, 1), table(3, 3)).plan);
    expect(text).toContain(people[0]!.name); for (const other of people.slice(1)) expect(text).not.toContain(other.name);
  });
  it.each(LOOKS)("%s keeps a poster whole: no name over it and no cut corners", (look) => {
    const asked: [number, number][] = [], show = demoPosters(1)[0]!;
    const res = buildReveal(input({ look: LOOK[look], art: (_, w, h) => { asked.push([w, h]); return "data:image/png;base64,AA"; } }), { id: "b", title: "B", ordered: false, categories: categories(3) }, [show], [{ [show.id]: "c0" }]);
    const nodes = res.plan.scenes[0]!.nodes, poster = nodes.find((n) => n.type === "image")!, name = nodes.find((n) => n.text?.toLowerCase() === show.name.toLowerCase())!;
    expect(name.rect.y).toBeGreaterThanOrEqual(poster.rect.y + poster.rect.height - 1);
    expect(asked).toEqual([[expect.closeTo(poster.rect.width / 1.5, 1), expect.closeTo(poster.rect.height / 1.5, 1)]]);
    expect(nodes.filter((n) => n.path && n.parentId === poster.parentId)).toEqual([]);
  });
  it("compiles the finale", () => {
    const cats = categories(5), block = { id: "b", title: "B", ordered: false, categories: cats, leaders: cats.map((c, i) => ({ categoryId: c.id, count: 2, items: i === 4 ? [] : [people[i]!] })) };
    for (const frame of ["wide", "tall"] as const) expect(buildFinalePlan(input({ frame }), [block, block])).toMatchObject({ ready: true, problems: [] });
  });
  it("knows the colour douga paints under the video", () => {
    const source = readFileSync(new URL("../../../../node_modules/@douga/render/src/StudioVideo.tsx", import.meta.url), "utf8");
    expect(source).toContain(`<AbsoluteFill style={{ background: "${DOUGA_ROOT_COLOR}" }}>`);
  });
});

describe("layout", () => {
  it("keeps lanes and chips inside their boxes", () => {
    for (let n = 2; n <= 10; n++) for (const lane of laneBoxes(n, { x: 502, y: 124, w: 722, h: 520 })) { expect(lane.y).toBeGreaterThanOrEqual(124); expect(lane.y + lane.h).toBeLessThanOrEqual(644.01); expect(lane.x + lane.w).toBeLessThanOrEqual(1224.01); }
    for (let n = 1; n <= 8; n++) { const g = chipGrid(n, 440, 130); expect(g.cols * g.w + (g.cols - 1) * g.gap).toBeLessThanOrEqual(440.01); expect(g.h).toBeGreaterThanOrEqual(20); }
  });
  it("comments on a vote", () => {
    const cats = categories(3), say = (...votes: (string | null)[]) => verdict("x", votes.map((v) => ({ x: v })), cats)?.text;
    expect(say("c0", "c0", "c0")).toBe("Единогласно!"); expect(say("c0", "c1", "c2")).toBe("Все против всех!"); expect(say("c0", "c0", "c1")).toBe("Категория 0!");
    expect(say("c0", "c0", "c1", "c1")).toBe("Раскол!"); expect(say("c0", null)).toBeUndefined();
  });
  it("frames small and landscape pictures", () => { expect(needsFrame(600, 800)).toBe(false); expect(needsFrame(200, 300)).toBe(true); expect(needsFrame(1920, 1080)).toBe(true); });
});

describe("boards", () => {
  const config = presetDocument(sorting, sorting.presets[0]) as ConfigDocument<SortingRules>;
  const { Board } = sortingClient;
  const render = (props: Partial<BoardProps> & Pick<BoardProps, "match">) => renderToStaticMarkup(<Board config={config} seat={null} assetUrl={(id) => `/files/assets/${id}`} stage connected playerNames={["Аня", "Боря", "Вера"]} {...props} />);
  it("tells the TV who is ready and never what was chosen", () => {
    const match = Match.start({ game: sorting, config, seats: 3, seed: 2, startedAt: 0 });
    match.dispatchControl("system", { type: "host-seat", seat: null }, 0);
    const { items } = match.view(null).game as SortingView, waiting = render({ match: match.view(null), controlRole: "host" });
    match.dispatch(0, { type: "sort", round: 1, placements: items.map((item, i) => ({ item: item.id, category: ["kiss", "marry", "kill"][i] })) }, 1);
    const html = render({ match: match.view(null), controlRole: "host" });
    expect(html.match(/is-ready/g)).toHaveLength(1); expect(html).toContain("Закрыть выбор"); expect(waiting).not.toContain("is-ready");
    expect(render({ match: match.view(null) })).not.toContain("Закрыть выбор");
    const phone = render({ match: match.view(0), seat: 0, onAction() {} });
    expect(phone).toContain("Изменить"); expect(phone.match(/is-full/g)).toHaveLength(3);
    expect(render({ match: match.view(1), seat: 1, onAction() {} })).not.toContain("is-full");
  });
  it("previews own categories with invented people only", () => {
    const secret = structuredClone(config); secret.rules.blocks[0]!.items.forEach((c, i) => { c.name = `Секрет ${i}`; c.title = "Тайна"; });
    for (const moment of ["start", "end"] as const) { const svg = render({ config: secret, match: sortingClient.previewMatch(secret, moment, 3), staticRender: true }); expect(svg).toMatch(/^<svg/); expect(svg).toContain("Marry"); expect(svg).not.toMatch(/Секрет|Тайна/); }
  });
  it("shows a work whole and by its full name", () => {
    const shows = presetDocument(sorting, sorting.presets.find((p) => p.id === "anime-tier-list")!) as ConfigDocument<SortingRules>;
    const match = Match.start({ game: sorting, config: shows, seats: 2, seed: 2, startedAt: 0 }), { items } = match.view(null).game as SortingView;
    const tv = render({ config: shows, match: match.view(null) }), phone = render({ config: shows, match: match.view(0), seat: 0, onAction() {} });
    for (const html of [tv, phone]) { expect(html.match(/srt-portrait is-poster/g)).toHaveLength(3); expect(html.match(/srt-whole/g)).toHaveLength(3); }
    expect(phone).toContain(`«${items[0]!.name}»: выберите категорию`);
    const svg = render({ config: shows, match: sortingClient.previewMatch(shows, "end", 3), staticRender: true }); expect(svg).toContain("Название 1 из 3"); expect(svg).not.toContain("Персонаж");
  });
  it("keeps fast taps while earlier answers arrive", () => {
    const tap = (item: string, category: string) => ({ item, category, single: true });
    const list = [tap("a", "x"), tap("b", "y")]; expect(overlay({ a: null, b: null, c: null }, list)).toEqual({ a: "x", b: "y", c: null });
    expect(unconfirmed({ a: "x", b: null, c: null }, list)).toEqual([list[1]]); expect(unconfirmed({ a: null, b: null, c: null }, list)).toEqual(list);
    // Two answers at once: the second tap took the place of the first.
    expect(unconfirmed({ a: null, b: "x", c: null }, [tap("a", "x"), tap("b", "x")])).toEqual([]);
  });
  it("sends players to the shared screen for the finale only when there is one", () => {
    const finish = (hostSeat: number | null) => {
      const match = Match.start({ game: sorting, config, seats: 2, seed: 2, startedAt: 0 }); let at = 0;
      match.dispatchControl("system", { type: "host-seat", seat: hostSeat }, 0);
      for (let v = match.view(null).game as SortingView; v.phase !== "finished"; v = match.view(null).game as SortingView) {
        at += 60_000; match.advance(at);
        const res = match.dispatchControl("host", v.phase === "choose" ? { type: "close", round: v.round } : { type: "next", round: v.round, phase: "review" }, at);
        expect(res.ok).toBe(true); match.advance(at += 60_000);
      }
      const { finishedAt } = match.view(0).game as SortingView;
      return render({ match: match.view(0), seat: 0, clockOffset: finishedAt! + 500 - Date.now() });
    };
    expect(finish(null)).toContain("Любимцы — на экране"); expect(finish(0)).not.toContain("на экране"); expect(finish(0)).toContain("srt-plan-tall");
  });
  it("mirrors the server rule for a one-seat category", () => {
    expect(placeLocally({ a: "kiss", b: null }, "b", "kiss", true)).toEqual({ a: null, b: "kiss" }); expect(placeLocally({ a: "kiss", b: null }, "b", "kiss", false)).toEqual({ a: "kiss", b: "kiss" });
  });
});
