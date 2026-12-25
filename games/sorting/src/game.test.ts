import { isEmpty } from "./choices";
import { createCatalog, createRng, describeGame, isActionError, Match, presetDocument, simulate, validateConfig, type ConfigDocument } from "@asobiba/sdk";
import { describe, expect, it } from "vitest";
import { ABSENT_MS, buildFinale, commonTop, COUNTDOWN_MS, demoCharacters, demoPosters, FINALE_OPEN_MS, KMK, NEXT_GUARD_MS, put, revealMs, rulesSchema, schedule, sharedOf, sorting, sortSteps, SORTING_GUIDE, TIERS, UNDO_MS, winnersOf, votesOf,
  type Block, type Choice, type PlayedRound, type SortBlock, type SortingAction, type SortingRules, type SortingView, type SortingVisual } from "./index";

const catalog = createCatalog([sorting]);
type Doc = ConfigDocument<SortingRules, SortingVisual>;
const doc = (id = "kiss-marry-kill") => presetDocument(sorting, sorting.presets.find((p) => p.id === id)!) as Doc;
const sortBlock = (c: Doc) => c.rules.blocks[0] as SortBlock;
/** null — a shared screen, true — the host plays too, undefined — no server at all. */
function start(options: { config?: Doc; seats?: number; seed?: number; shared?: boolean } = {}) {
  const match = Match.start({ game: sorting, config: options.config ?? doc(), seats: options.seats ?? 3, seed: options.seed ?? 7, startedAt: 0 });
  const screen = (online: boolean, at: number) => match.dispatchControl("system", { type: "screen", shared: options.shared ?? true, online }, at);
  if (options.shared !== undefined) expect(screen(true, 0).ok).toBe(true);
  const view = (seat: number | null = null) => match.view(seat).game as SortingView;
  const answer = (seat: number, shift = 0): SortingAction => {
    const v = view(seat), ids = v.items.map((i) => i.id), b = v.block;
    if (b.mode === "line") return { type: "line", round: v.round, line: shift % 8, ready: true };
    if (b.mode === "pick") return { type: "pick", round: v.round, order: Array.from({ length: b.pick }, (_, i) => ids[(i + shift) % ids.length]!), ready: true };
    return { type: "sort", round: v.round, placements: ids.map((item, i) => ({ item, category: b.categories[(i + shift) % b.categories.length]!.id })) };
  };
  const choose = (seat: number, at: number, shift = 0) => match.dispatch(seat, answer(seat, shift), at);
  const host = (type: string, at: number, extra: object = {}) => match.dispatchControl("host", { type, step: view().step, ...extra }, at);
  /** Everybody answers, the reveal is skipped: the round ends on its table. */
  const play = (at: number) => { for (let s = 0; s < match.seats; s++) expect(choose(s, at, s).ok).toBe(true); match.advance(at += COUNTDOWN_MS); expect(host("next", at).ok).toBe(true); expect(view().phase).toBe("review"); return at + NEXT_GUARD_MS; };
  return { match, view, choose, host, screen, play };
}
const invalid = (config: Doc, path: string) => {
  const res = validateConfig(catalog, config);
  expect(res.ok).toBe(false);
  expect(res.issues.map((i) => i.path)).toContain(path);
};

describe("sorting config", () => {
  it("accepts every preset, describes it and finishes simulations without warnings", () => {
    for (const preset of sorting.presets) {
      const res = validateConfig(catalog, presetDocument(sorting, preset));
      expect(res).toMatchObject({ ok: true, issues: [] });
      if (res.ok) expect(simulate(sorting, res.config, { rounds: 10 })).toMatchObject({ finished: 10, issues: [] });
    }
    expect(describeGame(sorting).configSchema).toBeTruthy();
    for (const word of ["holo", "manga", "sakura", "arcade", "matsuri", "revealSecrets", "adult", "poster", "questions", "hostRole"]) expect(SORTING_GUIDE).toContain(word);
  });
  it("points at pool, capacity, duplicate and series mistakes", () => {
    let c = doc(); c.rules.blocks[0]!.rounds = 5; invalid(c, "rules.blocks[0].items");
    c = doc(); sortBlock(c).perRound = 4; invalid(c, "rules.blocks[0].perRound");
    c = doc(); c.rules.blocks[0]!.items[1] = { ...c.rules.blocks[0]!.items[0]!, id: "copy" }; invalid(c, "rules.blocks[0].items[1].name");
    c = doc(); sortBlock(c).categories[1]!.id = "kiss"; invalid(c, "rules.blocks[0].categories");
    c = doc(); c.rules.blocks[0]!.poolSize = 3; invalid(c, "rules.blocks[0].poolSize");
    c = doc(); c.series.rounds = 2; invalid(c, "series.rounds");
  });
  it("requires adults next to a romantic category only", () => {
    const c = doc(); c.rules.blocks[0]!.items[2]!.adult = false; invalid(c, "rules.blocks[0].items[2].adult");
    const tiers = doc("tier-list"); tiers.rules.blocks[0]!.items[2]!.adult = false;
    expect(validateConfig(catalog, tiers).ok).toBe(true);
  });
  it("warns about equal tones and names that are hard to read from a sofa", () => {
    const c = doc("tier-list"); sortBlock(c).categories[1]!.tone = "gold"; c.rules.blocks[0]!.items[0]!.name = "Очень Длинное Имя Персонажа Из Аниме";
    const res = validateConfig(catalog, c);
    expect(res.ok && res.issues.map((i) => [i.code, i.severity])).toEqual([["same_tone", "warning"], ["long_name", "warning"]]);
  });
  it("counts exact sets apart from random rounds and checks every question", () => {
    const top = doc("top-five"); expect(validateConfig(catalog, top)).toMatchObject({ ok: true, issues: [] });
    let c = doc("top-five"); c.rules.blocks[0]!.rounds = 4; invalid(c, "rules.blocks[0].items");
    c = doc("top-five"); c.rules.blocks[0]!.questions[1]!.items![0] = "nobody"; invalid(c, "rules.blocks[0].questions[1].items");
    c = doc("top-five"); c.rules.blocks[0]!.questions[1]!.items!.pop(); invalid(c, "rules.blocks[0].questions[1].items");
    c = doc("top-five"); c.rules.blocks[0]!.rounds = 2; invalid(c, "rules.blocks[0].questions");
    c = doc("best-of-six"); (c.rules.blocks[0] as Extract<Block, { mode: "pick" }>).pick = 5; expect(validateConfig(catalog, c).ok).toBe(true);
    (c.rules.blocks[0] as Extract<Block, { mode: "pick" }>).perRound = 5; invalid(c, "rules.blocks[0].pick");
    // Places make a choice out of the whole set, one place does not.
    const all = c.rules.blocks[0] as Extract<Block, { mode: "pick" }>; all.ordered = true; for (const q of all.questions) q.items?.splice(5); expect(validateConfig(catalog, c).ok).toBe(true);
    all.perRound = 4; invalid(c, "rules.blocks[0].pick"); all.perRound = 5; all.ordered = false;
    expect(JSON.stringify(validateConfig(catalog, c).issues)).not.toContain("nobody");
  });
  it("hides the pool in public rules and in the summary", () => {
    const c = doc(), shown = sorting.presentRules!(c.rules), text = JSON.stringify([shown, sorting.summarizeConfig!(c)]);
    expect(shown.blocks[0]).toMatchObject({ items: [], poolSize: 12 });
    const asked = doc("best-of-six"), hidden = JSON.stringify([sorting.presentRules!(asked.rules), sorting.summarizeConfig!(asked)]);
    for (const q of asked.rules.blocks[0]!.questions) expect(hidden).not.toContain(q.title);
    for (const person of demoCharacters()) { expect(text).not.toContain(person.name); expect(text).not.toContain(`"${person.id}"`); expect(text).not.toContain(person.title); }
  });
});

describe("posters on the cards", () => {
  const shows = () => { const c = doc(); c.rules.blocks[0] = { ...sortBlock(c), rounds: 2, items: demoPosters(6), poolSize: 6, contents: "posters" }; return c; };
  it("takes a work without a caption or an age, even next to a romantic category", () => {
    const c = shows(); expect(validateConfig(catalog, c)).toMatchObject({ ok: true, issues: [] });
    c.rules.blocks[0]!.items[0]!.name = "О".repeat(46);
    expect(validateConfig(catalog, c).issues.map((i) => i.code)).toEqual(["long_name"]);
    c.rules.blocks[0]!.items[0] = { ...demoCharacters(1)[0]!, adult: false }; invalid(c, "rules.blocks[0].items[0].adult");
  });
  it("publishes the kind of the pool and hides what is in it", () => {
    const c = shows(), text = JSON.stringify([sorting.presentRules!(c.rules), sorting.summarizeConfig!(c)]);
    expect(sorting.presentRules!(c.rules).blocks[0]).toMatchObject({ items: [], poolSize: 6, contents: "posters" }); expect(text).toContain("На карточках постеры");
    for (const show of demoPosters(6)) expect(text).not.toContain(show.name);
    const mixed = shows(); mixed.rules.blocks[0]!.items[0] = demoCharacters(1)[0]!;
    const res = validateConfig(catalog, mixed); expect(res.ok && (res.config.rules as SortingRules).blocks[0]!.contents).toBe("mixed");
  });
  it("tells players and AI seats what kind of card it is", () => {
    const t = start({ config: shows() }); expect(t.view(0).items.every((i) => i.kind === "poster")).toBe(true);
    expect(JSON.stringify(sorting.observeForAgent!(t.view()))).toContain('"kind":"poster"');
  });
});

describe("choosing", () => {
  it("draws random sets without repeats and shows only the current one", () => {
    const seen = new Set<string>(); const t = start();
    for (let round = 1, at = 0; round <= 4; round++) {
      expect(t.view().round).toBe(round);
      for (const item of t.view().items) { expect(seen.has(item.id)).toBe(false); seen.add(item.id); }
      const now = JSON.stringify([t.view(0), t.view(null)]);
      for (const c of demoCharacters().filter((c) => !seen.has(c.id))) expect(now).not.toContain(c.name);
      for (const seat of [0, 1, 2]) expect(t.choose(seat, at += 10).ok).toBe(true);
      t.match.advance(at += 60_000);
    }
    expect(seen.size).toBe(12);
    expect(start({ seed: 8 }).view().items).not.toEqual(start({ seed: 9 }).view().items);
  });
  it("asks the own question with its exact cards and keeps later questions secret", () => {
    const config = doc("best-of-six"), t = start({ config, shared: true }), qs = config.rules.blocks[0]!.questions; let at = 0;
    for (const [i, q] of qs.entries()) {
      expect(t.view().title).toBe(q.title); expect(t.view().items.map((x) => x.id)).toEqual(q.items);
      for (const later of qs.slice(i + 1)) expect(JSON.stringify([t.view(), t.view(0)])).not.toContain(later.title);
      at = t.play(at + 1); expect(t.host("next", at).ok).toBe(true);
    }
    expect(t.view().finale!.blocks[0]!.leaders.map((l) => l.label)).toEqual(qs.map((q) => q.title));
  });
  it("draws random rounds past the exact sets", () => {
    const config = doc("best-of-six"); config.rules.blocks[0]!.questions = [{ title: "Один", items: ["akari", "ren", "yuzuru", "mio", "sora", "haru"] }, { title: "Два" }]; config.rules.blocks[0]!.rounds = 2;
    const t = start({ config, shared: true }); expect(t.host("next", t.play(1)).ok).toBe(true);
    expect(t.view().title).toBe("Два"); expect(t.view().items.map((i) => i.id).sort()).toEqual(["kai", "leo", "nana", "rin", "shin", "toma"]);
  });
  it("moves a card out of a one-seat category and lets a ready player change the mind", () => {
    const t = start(); const [a, b, c] = t.view().items.map((i) => i.id) as [string, string, string];
    const place = (item: string, category: string | null, at: number) => t.match.dispatch(0, { type: "place", round: 1, item, category }, at);
    expect(place(a, "kiss", 1).ok).toBe(true); expect(place(b, "kiss", 2).ok).toBe(true);
    expect(t.view(0).mine).toEqual({ mode: "sort", placement: { [a]: null, [b]: "kiss", [c]: null } });
    expect(t.match.dispatch(0, { type: "ready", round: 1, ready: true }, 3)).toMatchObject({ ok: false, error: { code: "incomplete" } });
    place(a, "marry", 4); place(c, "kill", 5);
    expect(t.match.dispatch(0, { type: "ready", round: 1, ready: true }, 6).ok).toBe(true);
    expect(t.view().players[0]!.ready).toBe(true);
    expect(place(a, "kill", 7).ok).toBe(true);
    expect(t.view().players[0]!.ready).toBe(false);
    expect(place("nobody", "kiss", 8).ok).toBe(false); expect(place(a, "love", 9).ok).toBe(false);
    expect(t.match.dispatch(0, { type: "place", round: 2, item: a, category: null }, 10)).toMatchObject({ error: { code: "stale_round" } });
  });
  it("checks a pick and a line, and refuses the wrong kind of answer", () => {
    const t = start({ config: doc("top-five"), shared: true }), ids = t.view().items.map((i) => i.id);
    const pick = (order: (string | null)[], ready = false, round = 1) => t.match.dispatch(0, { type: "pick", round, order, ready }, 1);
    expect(pick([ids[0]!, ids[0]!, null, null, null])).toMatchObject({ error: { code: "bad_order" } });
    expect(pick([ids[0]!])).toMatchObject({ error: { code: "bad_order" } });
    expect(pick(["nobody", null, null, null, null])).toMatchObject({ error: { code: "unknown_item" } });
    expect(pick([ids[0]!, null, null, null, null], true)).toMatchObject({ error: { code: "incomplete" } });
    expect(pick([null, ids[3]!, null, null, null]).ok).toBe(true);
    expect(t.view(0).mine).toEqual({ mode: "pick", order: [null, ids[3], null, null, null] });
    expect(pick(ids.slice(0, 5), true).ok).toBe(true); expect(t.view().players[0]!.ready).toBe(true);
    expect(t.match.dispatch(0, { type: "line", round: 1, line: 0 }, 2)).toMatchObject({ error: { code: "wrong_mode" } });
    const l = start({ config: doc("one-line"), shared: true });
    expect(l.match.dispatch(0, { type: "line", round: 1, line: null, ready: true }, 1)).toMatchObject({ error: { code: "incomplete" } });
    expect(l.match.dispatch(0, { type: "line", round: 1, line: 8 }, 1).ok).toBe(false);
    expect(l.match.dispatch(0, { type: "line", round: 1, line: 7 }, 1).ok).toBe(true);
    expect(l.match.dispatch(0, { type: "ready", round: 1, ready: true }, 1).ok).toBe(true); expect(l.view().players[0]!.ready).toBe(true);
  });
  it("never shows a choice before the reveal, to anybody", () => {
    for (const id of ["kiss-marry-kill", "best-of-six", "top-five", "one-line"]) {
      const t = start({ config: doc(id), shared: true }); t.choose(0, 1, 2);
      const untouched = start({ config: doc(id), shared: true });
      for (const seat of [null, 1, 2]) { expect(t.view(seat).table).toBeNull(); expect(t.view(seat).mine).toEqual(untouched.view(seat).mine); }
      t.choose(1, 2); t.choose(2, 3);
      expect(t.view()).toMatchObject({ phase: "countdown", table: null }); expect(t.view(0).table).toBeNull();
    }
  });
});

describe("shared screen", () => {
  it("keeps players' devices behind it", () => {
    const t = start({ shared: true }); [0, 1, 2].forEach((s) => t.choose(s, s, s));
    t.match.advance(2 + COUNTDOWN_MS);
    expect(t.view()).toMatchObject({ phase: "reveal", watchScreen: false }); expect(t.view().table).toHaveLength(3);
    expect(t.view(1)).toMatchObject({ phase: "reveal", watchScreen: true, table: null });
    t.match.advance(t.view().revealStartedAt! + revealMs("lively", { mode: "sort", ordered: false, pick: 1, items: 3, seats: 3 }));
    expect(t.view(1)).toMatchObject({ phase: "review", watchScreen: false }); expect(t.view(1).table).toHaveLength(3);
    t.match.advance(10_000_000); expect(t.view().phase).toBe("review");
  });
  it("reveals on every device when the host plays too", () => {
    const t = start({ shared: false }); [0, 1, 2].forEach((s) => t.choose(s, s)); t.match.advance(2 + COUNTDOWN_MS);
    expect(t.view(0)).toMatchObject({ phase: "reveal", watchScreen: false, sharedScreen: false }); expect(t.view(0).table).toHaveLength(3);
  });
  it("moves the reveal to the phones when the screen is gone, not when it blinks", () => {
    const t = start({ shared: true }); t.screen(false, 10); t.screen(true, 5000); t.match.advance(20_000); expect(t.view(0).screenOnline).toBe(true);
    t.screen(false, 30_000); [0, 1, 2].forEach((s) => t.choose(s, 30_010 + s)); t.match.advance(30_012 + COUNTDOWN_MS);
    expect(t.view(0)).toMatchObject({ phase: "reveal", table: null });
    t.match.advance(30_000 + ABSENT_MS); expect(t.view(0)).toMatchObject({ phase: "reveal", watchScreen: false, screenOnline: false }); expect(t.view(0).table).toHaveLength(3);
    t.screen(true, 30_001 + ABSENT_MS); expect(t.view(0).table).toBeNull();
  });
});

describe("flow", () => {
  const presence = (t: ReturnType<typeof start>, seat: number, online: boolean, at: number) => t.match.dispatchControl("system", { type: "presence", seat, online }, at);
  it("waits through a shared outage even when the sockets close one by one", () => {
    const t = start({ shared: true }); t.choose(1, 1); t.choose(2, 2);
    [0, 1, 2].forEach((s) => presence(t, s, false, 100 + s)); t.match.advance(60_000); expect(t.view().phase).toBe("choose");
    presence(t, 1, true, 60_001); expect(t.view().phase).toBe("countdown");
  });
  it("does not wait for a player who is gone, but forgives a short loss of connection", () => {
    const t = start({ shared: true }); t.choose(0, 1); t.choose(1, 2); presence(t, 2, false, 100);
    t.match.advance(100 + ABSENT_MS - 1); expect(t.view().phase).toBe("choose");
    presence(t, 2, true, 100 + ABSENT_MS - 1); t.match.advance(60_000); expect(t.view().phase).toBe("choose");
    presence(t, 2, false, 70_000); t.match.advance(70_000 + ABSENT_MS); expect(t.view().phase).toBe("countdown");
    t.match.advance(200_000); expect(Object.values((t.view().table![2] as Extract<Choice, { mode: "sort" }>).placement)).toEqual([null, null, null]);
  });
  it("waits when nobody is connected and when nobody has chosen", () => {
    const t = start({ shared: true }); t.choose(0, 1);
    [0, 1, 2].forEach((s) => presence(t, s, false, 10)); t.match.advance(500_000);
    expect(t.view().phase).toBe("choose");
    presence(t, 1, true, 500_001); expect(t.view().phase).toBe("choose");
    presence(t, 0, true, 500_002); t.choose(1, 500_003); expect(t.view().phase).toBe("countdown");
  });
  it("lets only the host close and turn, once per press", () => {
    const t = start({ shared: true }), step = t.view().step;
    expect(t.match.dispatchControl("presenter", { type: "close", step }, 2).ok).toBe(false);
    expect(t.match.dispatchControl("host", { type: "presence", seat: 0, online: false }, 2).ok).toBe(false);
    expect(t.host("next", 2)).toMatchObject({ error: { code: "bad_moment" } });
    expect(t.host("close", 3).ok).toBe(true); expect(t.choose(1, 4).ok).toBe(false);
    t.match.advance(3 + COUNTDOWN_MS); const at = 4 + COUNTDOWN_MS, reveal = t.view().step;
    expect(t.host("next", at).ok).toBe(true); expect(t.view().phase).toBe("review");
    expect(t.match.dispatchControl("host", { type: "next", step: reveal }, at + 50)).toMatchObject({ error: { code: "stale_step" } });
    expect(t.host("next", at + 100)).toMatchObject({ error: { code: "too_fast" } });
    const review = t.view().step;
    expect(t.host("next", at + NEXT_GUARD_MS).ok).toBe(true); expect(t.view()).toMatchObject({ round: 2, phase: "choose" });
    expect(t.match.dispatchControl("host", { type: "next", step: review }, at + NEXT_GUARD_MS + 10)).toMatchObject({ error: { code: "stale_step" } });
  });
  it("closes on the optional timer", () => {
    const config = doc(); config.rules.choiceSeconds = 20; const t = start({ config, shared: true });
    expect(t.view().choiceEndsAt).toBe(20_000); t.match.advance(19_999); expect(t.view().phase).toBe("choose"); t.match.advance(20_000); expect(t.view().phase).toBe("countdown");
    expect(t.host("reopen", 20_500).ok).toBe(true); expect(t.view().choiceEndsAt).toBe(40_500);
  });
});

describe("corrections from the laptop", () => {
  const evening = () => start({ config: doc("evening"), shared: true });
  it("cancels a countdown without losing a choice", () => {
    const t = start({ shared: true }); [0, 1, 2].forEach((s) => t.choose(s, 1, s)); const mine = t.view(0).mine;
    expect(t.view().phase).toBe("countdown"); expect(t.host("reopen", 100).ok).toBe(true);
    t.match.advance(60_000); expect(t.view()).toMatchObject({ phase: "choose", round: 1 }); expect(t.view().players.every((p) => !p.ready)).toBe(true);
    expect(t.view(0).mine).toEqual(mine); expect(t.match.dispatch(0, { type: "ready", round: 1, ready: true }, 60_001).ok).toBe(true);
  });
  it("goes back to a played table and on to the same open round with its choices", () => {
    const t = evening(); let at = t.play(1); t.host("next", at); t.choose(1, at += 1, 1); const kept = t.view(1).mine, first = t.view().step;
    expect(t.host("back", at += 1).ok).toBe(true); expect(t.view()).toMatchObject({ round: 1, phase: "review", rounds: ["done", "open", "open", "open", "open", "open"] });
    expect(t.view().step).toBeGreaterThan(first); expect(t.view(0).table).toHaveLength(3);
    expect(t.host("replay", at += 700).ok).toBe(true); expect(t.view().phase).toBe("reveal"); expect(t.view(0).table).toBeNull();
    t.host("next", at += 1); expect(t.host("next", at += 700).ok).toBe(true);
    expect(t.view()).toMatchObject({ round: 2, phase: "choose" }); expect(t.view(1).mine).toEqual(kept); expect(t.view().players[1]!.ready).toBe(true);
  });
  it("takes a skip back within ten seconds, choices included", () => {
    const t = evening(); t.choose(0, 1, 1); const mine = t.view(0).mine;
    expect(t.host("skip", 2).ok).toBe(true); expect(t.view()).toMatchObject({ round: 2, phase: "choose", undo: { text: "Раунд 1 пропущен", until: 2 + UNDO_MS } });
    expect(t.host("undo", 5000).ok).toBe(true); expect(t.view()).toMatchObject({ round: 1, phase: "choose", undo: null }); expect(t.view(0).mine).toEqual(mine); expect(t.view().players[0]!.ready).toBe(true);
    t.host("skip", 5500); t.choose(1, 5600, 1); const later = t.view(1).mine; t.host("undo", 5700); t.host("skip", 6000);
    expect(t.view()).toMatchObject({ round: 2 }); expect(t.view(1).mine).toEqual(later);
    expect(t.host("undo", 6001 + UNDO_MS)).toMatchObject({ error: { code: "undo_expired" } });
    // The round list still brings it back, and the round after it stays where it was.
    expect(t.host("goto", 20_000, { round: 1 }).ok).toBe(true); expect(t.view()).toMatchObject({ round: 1, phase: "choose", rounds: ["open", "open", "open", "open", "open", "open"] }); expect(t.view(0).mine).toEqual(mine);
  });
  it("restarts a revealed round and can take that back too", () => {
    const t = evening(); let at = t.play(1); const table = t.view().table;
    expect(t.host("again", at).ok).toBe(true); expect(t.view()).toMatchObject({ round: 1, phase: "choose" }); expect(t.view(0).mine).toEqual(evening().view(0).mine);
    expect(t.host("undo", at += 100).ok).toBe(true); expect(t.view()).toMatchObject({ round: 1, phase: "review" }); expect(t.view().table).toEqual(table);
    t.host("again", at += 1); t.choose(0, at += 1); expect(t.host("close", at += 1).ok).toBe(true); expect(t.view().undo).toBeNull();
  });
  it("does not jump into the future and names every round it can open", () => {
    const t = evening(); expect(t.host("back", 1)).toMatchObject({ error: { code: "bad_moment" } });
    expect(t.host("goto", 1, { round: 3 })).toMatchObject({ error: { code: "bad_moment" } }); expect(t.host("goto", 1, { round: 1 }).ok).toBe(false); expect(t.host("goto", 1, { round: 9 }).ok).toBe(false);
    const at = t.play(2); expect(t.host("goto", at, { round: 2 }).ok).toBe(true); expect(t.view().round).toBe(2);
    expect(t.host("goto", at + 1, { round: 1 }).ok).toBe(true); expect(t.view().phase).toBe("review");
  });
  it("never closes a returned round by itself, even when everybody was ready", () => {
    const t = start({ shared: true }); [0, 1].forEach((s) => t.choose(s, 1)); t.host("close", 2); t.match.dispatch(2, { type: "ready", round: 1, ready: true }, 3);
    t.host("skip", 4); t.host("goto", 5, { round: 1 }); t.choose(2, 6); expect(t.view().phase).toBe("countdown"); t.host("skip", 7);
    t.host("goto", 8, { round: 1 }); t.match.advance(100_000); expect(t.view()).toMatchObject({ round: 1, phase: "choose" }); expect(t.view().players.some((p) => p.ready)).toBe(false);
  });
  it("does not close a returned round because the one awaited phone dropped in the meantime", () => {
    for (const gap of [10_000, 3000]) {
      const t = start({ shared: true }); let at = t.play(1); t.host("next", at); t.choose(0, at += 1); t.choose(1, at += 1); t.host("back", at += 1);
      t.match.dispatchControl("system", { type: "presence", seat: 2, online: false }, at += 1); t.host("next", at += gap); t.match.advance(at + 60_000);
      expect(t.view()).toMatchObject({ round: 2, phase: "choose" }); expect(isEmpty(t.view(0).mine!)).toBe(false);
    }
  });
  it("keeps the choices of a skipped last round to their owners in the results", () => {
    const t = start({ config: doc("one-line"), shared: true }); t.host("skip", 1); t.host("skip", 2); t.choose(1, 3); t.host("skip", 4);
    for (const seat of [null, 0, 2]) expect(t.view(seat)).toMatchObject({ phase: "finale", table: null });
  });
  it("counts only played rounds and lets the last one back from the results", () => {
    const t = evening(); let at = 1;
    for (let round = 1; round <= 6; round++) { if (round === 2 || round === 6) t.host("skip", at += 1); else { at = t.play(at + 1); t.host("next", at); } }
    expect(t.view()).toMatchObject({ phase: "finale", rounds: ["done", "skipped", "done", "done", "done", "skipped"] });
    expect(t.view().finale!.blocks.map((b) => b.id)).toEqual(["kmk", "best", "line"]); expect(t.match.currentPhase).toBe("playing");
    expect(t.host("back", at += 1).ok).toBe(true); expect(t.view()).toMatchObject({ round: 6, phase: "choose" });
    at = t.play(at + 1); t.host("next", at); expect(t.view().finale!.blocks.map((b) => b.id)).toEqual(["kmk", "best", "line", "top"]);
    expect(t.host("goto", at += 1, { round: 6 }).ok).toBe(true); t.host("next", at += 700);
    expect(t.host("finish", at += 1).ok).toBe(true); expect(t.match.view(null)).toMatchObject({ phase: "finished", result: { winners: [] } });
    const again = Match.restore({ game: sorting, config: doc("evening"), record: t.match.record(), now: at }); expect(again.view(2)).toEqual(t.match.view(2));
  });
  it("survives an evening where everything was skipped and closes the results by itself", () => {
    const t = start({ config: doc("one-line"), shared: true }); for (let i = 1; i <= 3; i++) expect(t.host("skip", i).ok).toBe(true);
    expect(t.view()).toMatchObject({ phase: "finale", finale: { blocks: [] } }); expect(t.view().undo).not.toBeNull();
    t.match.advance(3 + FINALE_OPEN_MS); expect(t.match.currentPhase).toBe("finished"); expect(t.view().finale).not.toBeNull();
  });
  it("freezes with the match pause", () => {
    const t = start({ shared: true }); [0, 1, 2].forEach((s) => t.choose(s, 1)); expect(t.match.setPaused("manual", 1000).ok).toBe(true);
    t.match.advance(100_000); expect(t.view().phase).toBe("countdown"); expect(t.host("reopen", 100_001).ok).toBe(false);
    expect(t.match.setPaused(null, 100_002).ok).toBe(true); t.match.advance(100_002 + COUNTDOWN_MS); expect(t.view().phase).toBe("reveal");
  });
});

describe("AI seats", () => {
  it("offers one complete choice of the right kind and nothing after it", () => {
    for (const [id, type] of [["kiss-marry-kill", "sort"], ["save-two", "pick"], ["top-five", "pick"], ["one-line", "line"]] as const) {
      const t = start({ config: doc(id) }), actions = sorting.playerActions(t.view(0), 0);
      expect(actions.map((a) => a.type)).toEqual(Array(type === "line" ? 8 : 1).fill(type)); expect(sorting.playerActions(t.view(0), 1)).toEqual([]);
      t.choose(0, 1); expect(sorting.playerActions(t.view(0), 0)).toEqual([]);
      const ctx = { rules: doc(id).rules, seats: 3, rng: createRng(3), now: 0 }, state = sorting.setup({ ...ctx, round: 1, firstSeat: 0 });
      for (let i = 0; i < 30; i++) expect(isActionError(sorting.applyAction(state, 0, sorting.sampleAction!(state, 0, ctx)!, ctx))).toBe(false);
    }
  });
  it("tells an observing agent the answers only after the reveal", () => {
    const t = start({ config: doc("one-line"), shared: true }); [0, 1, 2].forEach((s) => t.choose(s, 1, 6));
    expect(JSON.stringify(sorting.observeForAgent!(t.view()))).not.toContain("answers");
    t.match.advance(100_000); expect(sorting.observeForAgent!(t.view()).comment!.text).toContain("единогласно диагональ вниз");
  });
});

describe("reveal by category", () => {
  const one = (id: string) => ({ id, label: id, capacity: "one" as const }), ideal = [one("cast"), one("plot"), one("art"), one("music"), { id: "out", label: "out", capacity: "any" as const }];
  const parse = (block: object) => rulesSchema.safeParse({ blocks: [{ mode: "sort", id: "i", title: "I", rounds: 1, perRound: 5, items: demoPosters(), categories: ideal, reveal: "category", ...block }] });
  it("takes a step for every one-card category and leaves the rest to the table", () => {
    const { blocks } = parse({}).data!, b = blocks[0]!;
    expect(b.mode === "sort" && sortSteps(b, 5)).toBe(4); expect(b.mode === "sort" && sortSteps({ ...b, reveal: "card" }, 5)).toBe(5);
    const beats = schedule("lively", { mode: "sort", ordered: false, pick: 1, items: 4, seats: 3 }).beats; expect(beats.filter((x) => x.kind === "card")).toHaveLength(4);
  });
  it("needs categories to go through and stays off by default", () => {
    expect(parse({ categories: ideal.slice(3) }).success).toBe(false); expect(parse({ reveal: undefined }).data!.blocks[0]).toMatchObject({ reveal: "card" });
  });
  it("never leaves a category empty: only the spare card goes aside", () => {
    const { blocks } = parse({}).data!, b = blocks[0] as SortBlock, empty = { a: null, b: null, c: null, d: null, e: null };
    const first = put(empty, "a", "out", b); expect(first).toMatchObject({ a: "out" }); expect(put(first, "b", "out", b)).toEqual({ ...empty, b: "out" });
    expect(put(first, "b", "out", { ...b, reveal: "card" })).toMatchObject({ a: "out", b: "out" }); expect(put(put(first, "b", "art", b), "a", "art", b)).toEqual({ ...empty, a: "art" });
    expect(parse({ perRound: 3 }).success).toBe(false);
    const config = doc("anime-tier-list"); Object.assign(config.rules.blocks[0]!, { ...b, rounds: 1, items: demoPosters() });
    const t = start({ config, shared: true }), ids = t.view(0).items.map((i) => i.id), send = (...where: string[]) => t.match.dispatch(0, { type: "sort", round: 1, placements: ids.map((item, i) => ({ item, category: where[i]! })) }, 1);
    expect(send("out", "out", "cast", "plot", "art").ok).toBe(false); expect(send("out", "music", "cast", "plot", "art").ok).toBe(true);
    expect(simulate(sorting, config, { rounds: 20 })).toMatchObject({ finished: 20, issues: [] });
  });
  it("ends the reveal when the last category is open", () => {
    const config = doc("kiss-marry-kill"), b = config.rules.blocks[0]!; if (b.mode !== "sort") throw new Error("sort expected");
    b.reveal = "category"; b.categories = [...b.categories.slice(0, 2), { ...b.categories[2]!, capacity: "any" }];
    const t = start({ config, shared: true }); [0, 1, 2].forEach((s) => t.choose(s, 1)); t.match.advance(1 + COUNTDOWN_MS);
    const ends = t.view().revealStartedAt! + revealMs("lively", { mode: "sort", ordered: false, pick: 1, items: 2, seats: 3 });
    t.match.advance(ends - 1); expect(t.view().phase).toBe("reveal"); t.match.advance(ends); expect(t.view().phase).toBe("review");
  });
});

describe("reveal rhythm", () => {
  it("keeps the order, shows every seat and stays bearable for eight players", () => {
    const modes = [{ mode: "sort", ordered: false, pick: 1, items: 6 }, { mode: "pick", ordered: false, pick: 1, items: 6 }, { mode: "pick", ordered: true, pick: 5, items: 10 }, { mode: "line", ordered: false, pick: 1, items: 9 }] as const;
    for (const m of modes) for (const seats of [1, 3, 8]) for (const tempo of ["calm", "lively"] as const) {
      const { beats, total } = schedule(tempo, { ...m, seats });
      expect(beats.every((b, i) => !i || b.at >= beats[i - 1]!.at)).toBe(true); expect(total).toBeGreaterThan(beats.at(-1)!.at);
      expect(new Set(beats.flatMap((b) => "seat" in b ? [b.seat] : [])).size).toBe(seats); expect(total).toBeLessThan(m.mode === "sort" ? 60_000 : 35_000);
    }
  });
});

describe("finale", () => {
  const [a, b, c] = demoCharacters(3) as [ReturnType<typeof demoCharacters>[0], ReturnType<typeof demoCharacters>[0], ReturnType<typeof demoCharacters>[0]];
  const blocks = (block: object) => rulesSchema.parse({ blocks: [{ rounds: 1, items: demoCharacters(), ...block }] }).blocks;
  const round = (items: typeof a[], choices: Choice[], extra: Partial<PlayedRound> = {}): PlayedRound => ({ block: 0, title: "K", asked: false, blockRound: 1, items, choices, ...extra });
  const sorted = (...placements: Record<string, string | null>[]): Choice[] => placements.map((placement) => ({ mode: "sort", placement }));
  const kmk = blocks({ mode: "sort", id: "k", title: "K", categories: KMK });
  it("finds leaders, the most disputed character and equal tastes", () => {
    const finale = buildFinale(kmk, [round([a, b, c], sorted({ [a.id]: "kiss", [b.id]: "marry", [c.id]: "kill" }, { [a.id]: "kiss", [b.id]: "marry", [c.id]: "kill" }, { [a.id]: "kiss", [b.id]: "kill", [c.id]: "marry" }))], 3);
    expect(finale.blocks[0]!.leaders.map((l) => [l.id, l.note, l.items.map((i) => i.id)])).toEqual([["kiss", "3 голоса", [a.id]], ["marry", "2 голоса", [b.id]], ["kill", "2 голоса", [c.id]]]);
    expect(finale.blocks[0]!.contested!.item!.id).not.toBe(a.id);
    expect(finale.matches).toEqual({ pairs: [[0, 1]], same: 3, total: 3 });
  });
  it("averages tiers and leaves out what nobody rated", () => {
    const finale = buildFinale(blocks({ mode: "sort", id: "t", title: "T", ordered: true, categories: TIERS }), [round([a, b, c], sorted({ [a.id]: "s", [b.id]: "b", [c.id]: null }, { [a.id]: "a", [b.id]: "d", [c.id]: null }))], 2);
    expect(finale.blocks[0]!.tiers!.map((t) => t.items.map((i) => i.id))).toEqual([[], [a.id], [], [b.id], []]);
    expect(finale.matches).toBeUndefined();
  });
  it("stays quiet for a single player", () => {
    const finale = buildFinale(kmk, [round([a], sorted({ [a.id]: "kiss" }))], 1);
    expect(finale.blocks[0]!.contested).toBeUndefined(); expect(finale.matches).toBeUndefined();
  });
  it("scores a common top and breaks ties by the best place", () => {
    const table: Choice[] = [{ mode: "pick", order: ["a", "b", "c"] }, { mode: "pick", order: ["b", "a", null] }, { mode: "pick", order: ["c", null, null] }];
    expect(commonTop(["a", "b", "c", "d"], table, 3).map((r) => [r.item, r.points])).toEqual([["a", 5], ["b", 5], ["c", 4]]);
    expect(commonTop(["a", "b"], [{ mode: "pick", order: ["b", "a"] }, { mode: "pick", order: [null, null] }], 2).map((r) => r.item)).toEqual(["b", "a"]);
  });
  it("compares places when everybody ranks the whole set and numbers rounds with one question", () => {
    const rank = (...order: string[]): Choice => ({ mode: "pick", order }), ask = { title: "Топ", asked: true };
    const finale = buildFinale(blocks({ mode: "pick", id: "p", title: "P", perRound: 3, pick: 3, ordered: true }), [
      round([a, b, c], [rank(a.id, b.id, c.id), rank(a.id, c.id, b.id), rank(c.id, a.id, b.id)], ask), round([a, b, c], [rank(b.id, a.id, c.id), rank(b.id, a.id, c.id), rank(a.id, c.id, b.id)], { ...ask, blockRound: 2 })], 3);
    expect(finale.matches).toEqual({ pairs: [[0, 1]], same: 4, total: 6 });
    expect(finale.blocks[0]!.leaders.map((l) => l.label)).toEqual(["Раунд 1", "Раунд 2"]);
  });
  it("shares the place when nothing tells the cards apart", () => {
    const pick = (...order: string[]): Choice => ({ mode: "pick", order }), circle = [pick("a", "b", "c"), pick("b", "c", "a"), pick("c", "a", "b")];
    expect(commonTop(["a", "b", "c"], circle, 3).map((r) => [r.points, r.rank])).toEqual([[6, 1], [6, 1], [6, 1]]);
    expect(commonTop(["a", "b", "c"], [pick("a", "b", "c"), pick("a", "c", "b")], 3).map((r) => [r.item, r.rank])).toEqual([["a", 1], ["b", 2], ["c", 2]]);
  });
  it("counts equal places when everybody ranks the whole set, and common cards otherwise", () => {
    const pick = (...order: (string | null)[]): Choice => ({ mode: "pick", order }), ids = ["a", "b", "c"];
    expect(sharedOf(ids, [pick("a", "b", "c"), pick("a", "c", "b")], 3)).toEqual(["a"]);
    expect(sharedOf(ids, [pick("a", "b", "c"), pick(null, null, null)], 3)).toEqual([]); expect(sharedOf(ids, [pick("a", "b", "c")], 3)).toEqual([]);
    expect(sharedOf([...ids, "d"], [pick("a", "b"), pick("b", "a")], 2)).toEqual(["a", "b"]);
  });
  it("names a winner only when somebody agrees", () => {
    const pick = (...ids: string[]): Choice[] => ids.map((id) => ({ mode: "pick", order: [id || null] }));
    expect(winnersOf(votesOf(["a", "b", "c"], pick("a", "a", "b")), 3)).toEqual(["a"]); expect(winnersOf(votesOf(["a", "b", "c"], pick("a", "b", "c")), 3)).toEqual([]);
    expect(winnersOf(votesOf(["a", "b"], pick("a")), 1)).toEqual(["a"]); expect(winnersOf(votesOf(["a", "b"], pick("", "")), 2)).toEqual([]);
  });
  it("sums up lines: saved by all, by one, by nobody", () => {
    const nine = demoCharacters(9), finale = buildFinale(blocks({ mode: "line", id: "l", title: "L" }), [round(nine, [{ mode: "line", line: 0 }, { mode: "line", line: 3 }])], 2);
    expect(finale.blocks[0]!.leaders.map((l) => [l.id, l.items.length])).toEqual([["saved", 1], ["thread", 4], ["lost", 4]]); expect(finale.blocks[0]!.leaders[0]).toMatchObject({ label: "Спасли все" });
    expect(finale.matches).toBeUndefined();
    const empty = buildFinale(blocks({ mode: "line", id: "l", title: "L" }), [round(nine, [{ mode: "line", line: null }])], 1); expect(empty.blocks[0]!.leaders.map((l) => l.id)).toEqual(["lost"]);
  });
  it("keeps ten clearest rounds of a long block in their order", () => {
    const rounds = Array.from({ length: 12 }, (_, i) => round([a, b, c], (i % 6 ? [a.id, a.id] : [a.id, b.id]).map((id) => ({ mode: "pick", order: [id] })), { blockRound: i + 1 }));
    const { leaders } = buildFinale(blocks({ mode: "pick", id: "p", title: "P", perRound: 3 }), rounds, 2).blocks[0]!;
    expect(leaders.map((l) => l.label)).toEqual([2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((n) => `Раунд ${n}`));
  });
});
