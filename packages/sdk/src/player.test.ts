import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { catalog } from "../../../apps/server/src/games/catalog";
import { createCatalog, presetDocument, validateConfig, type ConfigDocument } from "./config";
import type { AnyGame, PlayerActionForm } from "./game";
import { Match } from "./match";
import { movePage, MOVES_PER_PAGE, playerBriefing, textBoard } from "./player";
import { createRng, type Rng } from "./rng";
import { raceGame } from "./testing";

/** Fills a move form the way a player without any knowledge would. */
function fill(schema: unknown, rng: Rng): unknown {
  if (schema === null || typeof schema !== "object") return schema;
  const s = schema as Record<string, any>;
  if ("const" in s) return s.const;
  if (s.enum) return rng.pick(s.enum);
  switch (s.type) {
    case "boolean": return rng.pick([true, false]);
    case "string": return "ответ";
    case "integer": case "number": return rng.int(Math.ceil(s.minimum ?? 0), Math.max(Math.ceil(s.minimum ?? 0), Math.min(s.maximum ?? 100, 1000)));
    case "array": {
      if (s.items.properties?.item) {
        // One pair per card, one card per category while the categories last.
        const free = [...s.items.properties.category.enum];
        return s.items.properties.item.enum.map((item: string) => ({ item, category: free.length > 1 ? free.shift() : free[0] }));
      }
      const values = s.items.enum ? rng.shuffle(s.items.enum as unknown[]) : ["ответ"];
      return values.slice(0, s.maxItems ?? values.length);
    }
    case "object": return Object.fromEntries(Object.entries(s.properties ?? {}).map(([key, value]) => [key, fill(value, rng)]));
    default: return null;
  }
}
const actionOf = (form: PlayerActionForm, rng: Rng) => ({ type: form.type, ...Object.fromEntries(Object.entries(form.fields ?? {}).map(([key, value]) => [key, fill(value, rng)])) });

function actionTypes(schema: z.ZodType): Set<string> {
  const def = (schema as any).def;
  if (def.type === "union") return new Set(def.options.flatMap((option: z.ZodType) => [...actionTypes(option)]));
  if (def.type === "optional" || def.type === "default") return actionTypes(def.innerType);
  const type = def.shape?.type?.def;
  const literal = type?.type === "optional" ? type.innerType.def : type;
  return new Set(literal?.values ?? []);
}

interface Seen { match: Match; seat: number; game: unknown; forms: PlayerActionForm[] }
/** Plays random decisions through the player's own surface and shows every moment to `visit`. */
function walk(game: AnyGame, config: ConfigDocument, seed: number, steps: number, visit: (seen: Seen) => void) {
  const rng = createRng(seed), { min, max } = game.seats(config.rules);
  const match = Match.start({ game, config, seats: Math.min(max, Math.max(min, 2)), seed, startedAt: 1000 });
  let at = 1000;
  if (game.applyControl) for (let seat = 0; seat < match.seats; seat++) match.dispatchControl("system", { type: "presence", seat, online: true }, at);
  for (let step = 0; step < steps; step++) {
    let acted = false;
    for (let seat = 0; seat < match.seats; seat++) {
      const view = match.view(seat);
      const projected = match.projectPlayerView(seat, view, match.checkpointAt);
      const forms = view.phase === "playing" && view.currentSeats.includes(seat) ? game.playerActions(projected, seat) : [];
      visit({ match, seat, game: projected, forms });
      if (forms.length) acted = match.dispatchPlayer(seat, actionOf(rng.pick(forms), rng), at).ok || acted;
    }
    if (match.view(0).phase === "finished") return match;
    const wake = match.nextWakeAt();
    if (!acted && wake === null && step > 200) return match;
    at = acted ? at + 1000 : Math.max(at + 1000, wake ?? 0);
    match.advance(at);
  }
  return match;
}

const cases = catalog.list().flatMap((game) => game.presets.map((preset) => [game.id, preset.id, game, preset] as const));
/** Characters the model reads per event. A bigger picture has to be asked for. */
const EVENT_LIMIT = 16_000, BRIEF_LIMIT = 12_000;

describe("the player context contract", () => {
  it.each(cases)("%s / %s explains everything it shows", (_id, _preset, game, preset) => {
    const config = presetDocument(game, preset);
    if (!validateConfig(catalog, config, { videoSnapshots: {} }).ok) return; // an empty template waits for the author's content
    const guide = playerBriefing(game, config, { strategy: true });
    expect(JSON.stringify(guide).length).toBeLessThan(BRIEF_LIMIT);
    expect(guide.strategy!.length).toBeGreaterThan(0);
    expect(guide.hidden.length).toBeGreaterThan(0);
    const types = actionTypes(game.actionSchema);
    for (const type of Object.keys(guide.actions)) expect(types, `описано действие, которого нет: ${type}`).toContain(type);
    let decisions = 0;
    walk(game, config, 7, game.id === "jinchi" ? 40 : 400, ({ seat, game: view, forms }) => {
      const { board, deadline, ...state } = game.playerState(view, seat);
      for (const key of Object.keys(state)) expect(guide.state, `поле без описания: ${key}`).toHaveProperty([key]);
      if (board !== undefined) expect(guide.board).toBeTruthy();
      if (!forms.length) return;
      decisions++;
      for (const { type } of forms) expect(guide.actions, `действие без описания: ${type}`).toHaveProperty([type]);
      const page = movePage(game, view, seat, forms);
      for (const entry of page.list) for (const key of Array.isArray(entry.outcome) ? entry.outcome : Object.keys(entry.outcome ?? {}))
        expect(guide.outcome, `последствие без описания: ${key}`).toHaveProperty([key]);
      expect(JSON.stringify({ state, page }).length + (board?.length ?? 0)).toBeLessThan(EVENT_LIMIT);
    });
    expect(decisions).toBeGreaterThan(0);
  });

  it.each(cases)("%s / %s builds the context as a pure function of the seat projection", (_id, _preset, game, preset) => {
    const config = presetDocument(game, preset);
    if (!validateConfig(catalog, config, { videoSnapshots: {} }).ok) return;
    walk(game, config, 11, 30, ({ seat, game: view, forms }) => {
      // A frozen JSON copy has neither the match behind it nor a way to change it.
      const copy = JSON.parse(JSON.stringify(view));
      expect(JSON.parse(JSON.stringify(game.playerState(copy, seat)))).toEqual(JSON.parse(JSON.stringify(game.playerState(view, seat))));
      if (forms.length) expect(movePage(game, copy, seat, game.playerActions(copy, seat))).toEqual(movePage(game, view, seat, forms));
    });
  });

  it("refuses a game without any part of the contract", () => {
    for (const part of ["playerActions", "playerGuide", "playerState", "playerOutcome"] as const)
      expect(() => createCatalog([{ ...raceGame, [part]: undefined } as unknown as typeof raceGame])).toThrow(part);
  });

  it("keeps strategy for the levels that plan ahead", () => {
    const config = presetDocument(raceGame, raceGame.presets[0]);
    expect(playerBriefing(raceGame, config, { strategy: false })).not.toHaveProperty("strategy");
    expect(playerBriefing(raceGame, config, { strategy: true }).strategy).toHaveLength(1);
  });
});

describe("move pages", () => {
  const forms = Array.from({ length: 150 }, (_, i) => ({ type: "place", fields: { x: i } }));
  const game = { ...raceGame, playerOutcome: (_view: unknown, _seat: number, move: PlayerActionForm) => ({ gain: Number(move.fields!.x) * 2 }) } as unknown as AnyGame;

  it("covers the whole list without repeats and spreads every page over it", () => {
    const pages = [0, 1, 2].map((page) => movePage(game, null, 0, forms, page));
    expect(pages[0]).toMatchObject({ total: 150, pages: 3, page: 0 });
    const xs = pages.map(({ list }) => (list[0] as { rows: number[][] }).rows.map(([x]) => x!));
    expect(xs.flat().sort((a, b) => a - b)).toEqual(forms.map((form) => form.fields.x));
    for (const page of xs) { expect(page.length).toBeLessThanOrEqual(MOVES_PER_PAGE); expect(Math.max(...page)).toBeGreaterThan(140); }
    expect((pages[1]!.list[0] as { fields: string[]; outcome: string[]; rows: number[][] })).toMatchObject({ fields: ["x"], outcome: ["gain"] });
    expect(movePage(game, null, 0, forms, 99).page).toBe(2);
  });

  it("keeps an input form open and lists a few moves in full", () => {
    const { list } = movePage(game, null, 0, [{ type: "a", fields: { x: 1 } }, { type: "say", fields: { text: { type: "string" } } }]);
    expect(list).toEqual([{ type: "a", fields: { x: 1 }, outcome: { gain: 2 } }, { type: "say", fields: { text: { type: "string" } }, outcome: { gain: NaN } }]);
  });

  it("labels both axes of a board", () => {
    expect(textBoard(3, 2, (x, y) => (x === 2 && y === 1 ? "A" : "."))).toBe("  0 1 2\n0 . . .\n1 . . A");
    expect(textBoard(12, 1, () => ".").split("\n").slice(0, 2)).toEqual(["                      1 1", "  0 1 2 3 4 5 6 7 8 9 0 1"]);
  });
});
