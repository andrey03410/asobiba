import { createCatalog, createRng, describeGame, isActionError, Match, presetDocument, simulate, validateConfig, type ConfigDocument } from "@asobiba/sdk";
import { describe, expect, it } from "vitest";
import { ABSENT_MS, buildFinale, COUNTDOWN_MS, demoCharacters, demoPosters, KMK, NEXT_GUARD_MS, revealMs, SMASH, sorting, SORTING_GUIDE, TIERS, type SortingRules, type SortingView, type SortingVisual } from "./index";

const catalog = createCatalog([sorting]);
type Doc = ConfigDocument<SortingRules, SortingVisual>;
const doc = (index = 0) => presetDocument(sorting, sorting.presets[index]) as Doc;
function start(options: { config?: Doc; seats?: number; seed?: number; hostSeat?: number | null } = {}) {
  const match = Match.start({ game: sorting, config: options.config ?? doc(), seats: options.seats ?? 3, seed: options.seed ?? 7, startedAt: 0 });
  if (options.hostSeat !== undefined) expect(match.dispatchControl("system", { type: "host-seat", seat: options.hostSeat }, 0).ok).toBe(true);
  const view = (seat: number | null = null) => match.view(seat).game as SortingView;
  const sort = (seat: number, at: number, shift = 0) => {
    const v = view(seat);
    return match.dispatch(seat, { type: "sort", round: v.round, placements: v.items.map((item, i) => ({ item: item.id, category: v.block.categories[(i + shift) % v.block.categories.length]!.id })) }, at);
  };
  const host = (action: unknown, at: number) => match.dispatchControl("host", action, at);
  return { match, view, sort, host };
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
    for (const word of ["holo", "manga", "sakura", "revealSecrets", "adult", "poster"]) expect(SORTING_GUIDE).toContain(word);
  });
  it("points at pool, capacity, duplicate and series mistakes", () => {
    let c = doc(); c.rules.blocks[0]!.rounds = 5; invalid(c, "rules.blocks[0].items");
    c = doc(); c.rules.blocks[0]!.perRound = 4; invalid(c, "rules.blocks[0].perRound");
    c = doc(); c.rules.blocks[0]!.items[1] = { ...c.rules.blocks[0]!.items[0]!, id: "copy" }; invalid(c, "rules.blocks[0].items[1].name");
    c = doc(); c.rules.blocks[0]!.categories[1]!.id = "kiss"; invalid(c, "rules.blocks[0].categories");
    c = doc(); c.rules.blocks[0]!.poolSize = 3; invalid(c, "rules.blocks[0].poolSize");
    c = doc(); c.series.rounds = 2; invalid(c, "series.rounds");
  });
  it("requires adults next to a romantic category only", () => {
    const c = doc(); c.rules.blocks[0]!.items[2]!.adult = false; invalid(c, "rules.blocks[0].items[2].adult");
    const tiers = doc(1); tiers.rules.blocks[0]!.items[2]!.adult = false;
    expect(validateConfig(catalog, tiers).ok).toBe(true);
  });
  it("warns about equal tones and names that are hard to read from a sofa", () => {
    const c = doc(1); c.rules.blocks[0]!.categories[1]!.tone = "gold"; c.rules.blocks[0]!.items[0]!.name = "Очень Длинное Имя Персонажа Из Аниме";
    const res = validateConfig(catalog, c);
    expect(res.ok && res.issues.map((i) => [i.code, i.severity])).toEqual([["same_tone", "warning"], ["long_name", "warning"]]);
  });
  it("hides the pool in public rules and in the summary", () => {
    const c = doc(), shown = sorting.presentRules!(c.rules), text = JSON.stringify([shown, sorting.summarizeConfig!(c)]);
    expect(shown.blocks[0]).toMatchObject({ items: [], poolSize: 12 });
    for (const person of demoCharacters()) { expect(text).not.toContain(person.name); expect(text).not.toContain(`"${person.id}"`); expect(text).not.toContain(person.title); }
  });
});

describe("posters on the cards", () => {
  const shows = () => { const c = doc(); c.rules.blocks[0] = { ...c.rules.blocks[0]!, rounds: 2, items: demoPosters(), poolSize: 6, contents: "posters" }; return c; };
  it("takes a work without a caption or an age, even next to a romantic category", () => {
    const c = shows(); expect(validateConfig(catalog, c)).toMatchObject({ ok: true, issues: [] });
    c.rules.blocks[0]!.items[0]!.name = "О".repeat(46);
    expect(validateConfig(catalog, c).issues.map((i) => i.code)).toEqual(["long_name"]);
    c.rules.blocks[0]!.items[0] = { ...demoCharacters(1)[0]!, adult: false }; invalid(c, "rules.blocks[0].items[0].adult");
  });
  it("publishes the kind of the pool and hides what is in it", () => {
    const c = shows(), text = JSON.stringify([sorting.presentRules!(c.rules), sorting.summarizeConfig!(c)]);
    expect(sorting.presentRules!(c.rules).blocks[0]).toMatchObject({ items: [], poolSize: 6, contents: "posters" }); expect(text).toContain("На карточках постеры");
    for (const show of demoPosters()) expect(text).not.toContain(show.name);
    const mixed = shows(); mixed.rules.blocks[0]!.items[0] = demoCharacters(1)[0]!;
    const res = validateConfig(catalog, mixed); expect(res.ok && (res.config.rules as SortingRules).blocks[0]!.contents).toBe("mixed");
  });
  it("tells players and AI seats what kind of card it is", () => {
    const t = start({ config: shows() }); expect(t.view(0).items.every((i) => i.kind === "poster")).toBe(true);
    expect(JSON.stringify(sorting.observeForAgent!(t.view()))).toContain('"kind":"poster"');
  });
});

describe("sorting round", () => {
  it("draws random sets without repeats and shows only the current one", () => {
    const seen = new Set<string>(); const t = start();
    for (let round = 1, at = 0; round <= 4; round++) {
      expect(t.view().round).toBe(round);
      for (const item of t.view().items) { expect(seen.has(item.id)).toBe(false); seen.add(item.id); }
      const now = JSON.stringify([t.view(0), t.view(null)]);
      const future = demoCharacters().filter((c) => !seen.has(c.id));
      for (const c of future) expect(now).not.toContain(c.name);
      for (const seat of [0, 1, 2]) expect(t.sort(seat, at += 10).ok).toBe(true);
      t.match.advance(at += 60_000);
    }
    expect(seen.size).toBe(12);
    expect(start({ seed: 8 }).view().items).not.toEqual(start({ seed: 9 }).view().items);
  });
  it("moves a card out of a one-seat category and lets a ready player change the mind", () => {
    const t = start(); const [a, b, c] = t.view().items.map((i) => i.id) as [string, string, string];
    const place = (item: string, category: string | null, at: number) => t.match.dispatch(0, { type: "place", round: 1, item, category }, at);
    expect(place(a, "kiss", 1).ok).toBe(true); expect(place(b, "kiss", 2).ok).toBe(true);
    expect(t.view(0).mine).toEqual({ [a]: null, [b]: "kiss", [c]: null });
    expect(t.match.dispatch(0, { type: "ready", round: 1, ready: true }, 3)).toMatchObject({ ok: false, error: { code: "incomplete" } });
    place(a, "marry", 4); place(c, "kill", 5);
    expect(t.match.dispatch(0, { type: "ready", round: 1, ready: true }, 6).ok).toBe(true);
    expect(t.view().players[0]!.ready).toBe(true);
    expect(place(a, "kill", 7).ok).toBe(true);
    expect(t.view().players[0]!.ready).toBe(false);
    expect(t.view(0).mine).toEqual({ [a]: "kill", [b]: "kiss", [c]: null });
    expect(place("nobody", "kiss", 8).ok).toBe(false); expect(place(a, "love", 9).ok).toBe(false);
    expect(t.match.dispatch(0, { type: "place", round: 2, item: a, category: null }, 10)).toMatchObject({ error: { code: "stale_round" } });
  });
  it("rejects an incomplete or conflicting bulk choice", () => {
    const t = start(); const items = t.view().items;
    const send = (categories: string[]) => t.match.dispatch(1, { type: "sort", round: 1, placements: categories.map((category, i) => ({ item: items[i]!.id, category })) }, 1);
    expect(send(["kiss", "marry"]).ok).toBe(false); expect(send(["kiss", "kiss", "kill"]).ok).toBe(false); expect(send(["kill", "marry", "kiss"]).ok).toBe(true);
  });
  it("never shows a choice before the reveal, to anybody", () => {
    const t = start({ hostSeat: null }); t.sort(0, 1);
    for (const seat of [null, 1, 2]) { const v = t.view(seat); expect(v.table).toBeNull(); expect(JSON.stringify(v.mine ?? {})).not.toContain("kiss"); }
    t.sort(1, 2); t.sort(2, 3);
    expect(t.view()).toMatchObject({ phase: "countdown", table: null }); expect(t.view(0).table).toBeNull();
  });
  it("keeps players' devices behind the shared screen", () => {
    const t = start({ hostSeat: null }); [0, 1, 2].forEach((s) => t.sort(s, s, s));
    t.match.advance(2 + COUNTDOWN_MS);
    expect(t.view()).toMatchObject({ phase: "reveal", watchScreen: false }); expect(t.view().table).toHaveLength(3);
    expect(t.view(1)).toMatchObject({ phase: "reveal", watchScreen: true, table: null });
    const { revealStartedAt, revealEndsAt } = t.view();
    expect(revealEndsAt! - revealStartedAt!).toBe(revealMs("lively", 3, 3));
    t.match.advance(revealEndsAt!);
    expect(t.view(1)).toMatchObject({ phase: "review", watchScreen: false }); expect(t.view(1).table).toHaveLength(3);
    t.match.advance(10_000_000); expect(t.view().phase).toBe("review");
  });
  it("reveals on every device when the host plays too", () => {
    const t = start({ hostSeat: 1 }); [0, 1, 2].forEach((s) => t.sort(s, s)); t.match.advance(2 + COUNTDOWN_MS);
    expect(t.view(0)).toMatchObject({ phase: "reveal", watchScreen: false }); expect(t.view(0).table).toHaveLength(3);
  });
});

describe("sorting flow", () => {
  const presence = (t: ReturnType<typeof start>, seat: number, online: boolean, at: number) => t.match.dispatchControl("system", { type: "presence", seat, online }, at);
  it("waits through a shared outage even when the sockets close one by one", () => {
    const t = start({ hostSeat: null }); t.sort(1, 1); t.sort(2, 2);
    [0, 1, 2].forEach((s) => presence(t, s, false, 100 + s)); t.match.advance(60_000); expect(t.view().phase).toBe("choose");
    presence(t, 1, true, 60_001); expect(t.view().phase).toBe("countdown");
  });
  it("does not wait for a player who is gone, but forgives a short loss of connection", () => {
    const t = start({ hostSeat: null }); t.sort(0, 1); t.sort(1, 2); presence(t, 2, false, 100);
    t.match.advance(100 + ABSENT_MS - 1); expect(t.view().phase).toBe("choose");
    presence(t, 2, true, 100 + ABSENT_MS - 1); t.match.advance(60_000); expect(t.view().phase).toBe("choose");
    presence(t, 2, false, 70_000); t.match.advance(70_000 + ABSENT_MS); expect(t.view().phase).toBe("countdown");
    t.match.advance(200_000); expect(Object.values(t.view().table![2]!)).toEqual([null, null, null]);
  });
  it("waits when nobody is connected and when nobody has chosen", () => {
    const t = start({ hostSeat: null }); t.sort(0, 1);
    [0, 1, 2].forEach((s) => presence(t, s, false, 10)); t.match.advance(500_000);
    expect(t.view().phase).toBe("choose");
    presence(t, 1, true, 500_001); expect(t.view().phase).toBe("choose");
    presence(t, 0, true, 500_002); t.sort(1, 500_003); expect(t.view().phase).toBe("countdown");
  });
  it("lets only the host close and turn, once per press", () => {
    const t = start({ hostSeat: null }); const item = t.view().items[0]!.id;
    t.match.dispatch(0, { type: "place", round: 1, item, category: "kiss" }, 1);
    expect(t.match.dispatchControl("presenter", { type: "close", round: 1 }, 2).ok).toBe(false);
    expect(t.host({ type: "presence", seat: 0, online: false }, 2).ok).toBe(false);
    expect(t.host({ type: "next", round: 1, phase: "review" }, 2)).toMatchObject({ error: { code: "stale_phase" } });
    expect(t.host({ type: "close", round: 1 }, 3).ok).toBe(true);
    expect(t.match.dispatch(1, { type: "place", round: 1, item, category: "kiss" }, 4).ok).toBe(false);
    t.match.advance(3 + COUNTDOWN_MS); expect(t.view().table![0]![item]).toBe("kiss");
    const at = 4 + COUNTDOWN_MS;
    expect(t.host({ type: "next", round: 1, phase: "reveal" }, at).ok).toBe(true); expect(t.view().phase).toBe("review");
    expect(t.host({ type: "next", round: 1, phase: "reveal" }, at + 50).ok).toBe(false);
    expect(t.host({ type: "next", round: 1, phase: "review" }, at + 100)).toMatchObject({ error: { code: "too_fast" } });
    expect(t.host({ type: "next", round: 1, phase: "review" }, at + NEXT_GUARD_MS).ok).toBe(true); expect(t.view()).toMatchObject({ round: 2, phase: "choose" });
    expect(t.host({ type: "next", round: 1, phase: "review" }, at + NEXT_GUARD_MS + 10)).toMatchObject({ error: { code: "stale_round" } });
  });
  it("closes on the optional timer", () => {
    const config = doc(); config.rules.choiceSeconds = 20; const t = start({ config, hostSeat: null });
    expect(t.view().choiceEndsAt).toBe(20_000); t.match.advance(19_999); expect(t.view().phase).toBe("choose"); t.match.advance(20_000); expect(t.view().phase).toBe("countdown");
  });
  it("plays blocks in a row, ends with a finale and replays from the log", () => {
    const config = doc();
    config.rules.blocks = [{ ...config.rules.blocks[0]!, rounds: 1 }, { ...doc(1).rules.blocks[0]!, rounds: 2 }, { ...doc(3).rules.blocks[0]!, rounds: 1, categories: SMASH }];
    const t = start({ config, hostSeat: null }); let at = 0; const titles: string[] = [];
    while (t.match.currentPhase !== "finished") {
      titles.push(t.view().block.title); [0, 1, 2].forEach((s) => t.sort(s, at += 5, s));
      t.match.advance(at += COUNTDOWN_MS); t.host({ type: "next", round: t.view().round, phase: "reveal" }, at += 5);
      expect(t.host({ type: "next", round: t.view().round, phase: "review" }, at += NEXT_GUARD_MS).ok).toBe(true);
    }
    expect(titles).toEqual(["Kiss / Marry / Kill", "Тир-лист", "Тир-лист", "Smash / Pass"]);
    expect(t.view().finale!.blocks.map((b) => [b.id, Boolean(b.tiers)])).toEqual([["kmk", false], ["tiers", true], ["smash", false]]);
    expect(t.match.view(null)).toMatchObject({ phase: "finished", result: { winners: [] } });
    const again = Match.restore({ game: sorting, config, record: t.match.record(), now: at });
    expect(again.view(2)).toEqual(t.match.view(2));
  });
  it("offers an AI seat one complete choice and nothing after it", () => {
    const t = start(); const actions = sorting.playerActions(t.view(0), 0);
    expect(actions).toHaveLength(1); expect(actions[0]!.type).toBe("sort");
    expect(sorting.playerActions(t.view(0), 1)).toEqual([]); t.sort(0, 1); expect(sorting.playerActions(t.view(0), 0)).toEqual([]);
    const ctx = { rules: doc().rules, seats: 3, rng: createRng(3), now: 0 };
    const state = sorting.setup({ ...ctx, round: 1, firstSeat: 0 });
    for (let i = 0; i < 30; i++) expect(isActionError(sorting.applyAction(state, 0, sorting.sampleAction!(state, 0, ctx)!, ctx))).toBe(false);
  });
});

describe("finale", () => {
  const [a, b, c] = demoCharacters(3) as [ReturnType<typeof demoCharacters>[0], ReturnType<typeof demoCharacters>[0], ReturnType<typeof demoCharacters>[0]];
  it("finds leaders, the most disputed character and equal tastes", () => {
    const finale = buildFinale([{ id: "k", title: "K", ordered: false, categories: KMK }], [{ blockId: "k", items: [a, b, c], bySeat: [
      { [a.id]: "kiss", [b.id]: "marry", [c.id]: "kill" }, { [a.id]: "kiss", [b.id]: "marry", [c.id]: "kill" }, { [a.id]: "kiss", [b.id]: "kill", [c.id]: "marry" }] }], 3);
    expect(finale.blocks[0]!.leaders.map((l) => [l.categoryId, l.count, l.items.map((i) => i.id)])).toEqual([["kiss", 3, [a.id]], ["marry", 2, [b.id]], ["kill", 2, [c.id]]]);
    expect(finale.blocks[0]!.contested!.item.id).not.toBe(a.id);
    expect(finale.matches).toEqual({ pairs: [[0, 1]], same: 3, total: 3 });
  });
  it("averages tiers and leaves out what nobody rated", () => {
    const finale = buildFinale([{ id: "t", title: "T", ordered: true, categories: TIERS }], [{ blockId: "t", items: [a, b, c], bySeat: [
      { [a.id]: "s", [b.id]: "b", [c.id]: null }, { [a.id]: "a", [b.id]: "d", [c.id]: null }] }], 2);
    expect(finale.blocks[0]!.tiers!.map((t) => t.items.map((i) => i.id))).toEqual([[], [a.id], [], [b.id], []]);
    expect(finale.matches).toBeUndefined();
  });
  it("stays quiet for a single player", () => {
    const finale = buildFinale([{ id: "k", title: "K", ordered: false, categories: KMK }], [{ blockId: "k", items: [a], bySeat: [{ [a.id]: "kiss" }] }], 1);
    expect(finale.blocks[0]!.contested).toBeUndefined(); expect(finale.matches).toBeUndefined();
  });
});
