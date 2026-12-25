import { createRng, Match, movePage, presetDocument } from "@asobiba/sdk";
import { describe, expect, it } from "vitest";
import { jinchi, type JinchiView } from "./game";

function* turns(presetId: string, count: number, patch: Record<string, unknown> = {}, seed = 5) {
  const base = presetDocument(jinchi, jinchi.presets.find((preset) => preset.id === presetId)!);
  const config = { ...base, rules: jinchi.rulesSchema.parse({ ...base.rules as object, ...patch }) };
  const match = Match.start({ game: jinchi, config, seats: jinchi.seats(config.rules).min, seed, startedAt: 0 }), rng = createRng(9);
  for (let i = 0; i < count && match.currentPhase === "playing"; i++) {
    const seat = match.view(0).currentSeats[0]!, view = match.view(seat).game as JinchiView;
    const moves = jinchi.playerActions(view, seat).filter((move) => typeof move.fields?.x !== "object");
    yield { match, seat, view, moves };
    const { type, fields } = rng.pick(moves);
    expect(match.dispatch(seat, { type, ...fields }, i).ok).toBe(true);
  }
}

describe("Jinchi for an AI player", () => {
  it("foretells exactly what the rules then do", () => {
    let captures = 0, mysteries = 0;
    for (const seed of [1, 2, 3]) for (const { match, seat, view, moves } of turns("ordinary", 60, {}, seed)) {
      for (const move of moves.filter((entry, i) => entry.type === "place" && (i % 7 === 0 || jinchi.playerOutcome(view, seat, entry)!.captured || jinchi.playerOutcome(view, seat, entry)!.mystery))) {
        const outcome = jinchi.playerOutcome(view, seat, move)!;
        const record = match.record(), trial = Match.restore({ game: jinchi, config: match.config, record, now: 1000 });
        expect(trial.dispatch(seat, { type: "place", ...move.fields }, 1000).ok).toBe(true);
        const after = trial.view(seat).game as JinchiView;
        expect(after.scores[seat]! - view.scores[seat]!).toBe(Number(outcome.placed) + Number(outcome.captured));
        if (outcome.captured) captures++;
        if (outcome.mystery) mysteries++; else expect(after.points[seat]).toBe(outcome.points);
      }
    }
    expect(captures).toBeGreaterThan(5); expect(mysteries).toBeGreaterThan(0);
  });

  it("draws the map it plays on and says why a cell is refused", () => {
    const [{ view, seat }] = turns("ordinary", 1) as unknown as [{ view: JinchiView; seat: number }];
    const { board } = jinchi.playerState(view, seat);
    const rows = board!.split("\n").slice(-view.height).map((row) => row.trim().split(/\s+/).slice(1));
    expect(rows).toHaveLength(view.height);
    view.cells.forEach((owner, i) => {
      const mark = rows[Math.floor(i / view.width)]![i % view.width]!;
      if (owner >= 0) expect(mark).toBe("AB"[owner]); else expect(mark).toMatch(owner === -2 ? /^#$/ : /^[.r?+x-]$/);
    });
    expect(jinchi.playerOutcome(view, seat, { type: "place", fields: { x: 0, y: 0, rotated: false } })).toEqual({ error: expect.any(String) });
  });

  it("keeps a huge map readable: a scaled overview, an exact part on demand and every cell still playable", () => {
    const size = 200, rows = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) =>
      x < 60 && y < 60 ? "1" : x >= size - 60 && y >= size - 60 ? "2" : x === 100 && y < 90 ? "#" : ".").join(""));
    const map = { width: size, height: size, rows };
    const [{ view, seat }] = turns("duel", 1, { map }) as unknown as [{ view: JinchiView; seat: number }];
    expect(jinchi.playerState({ ...view, effects: [{ kind: "cache", x: 100, y: 150 }] }, seat).board).toContain("+");
    const state = jinchi.playerState(view, seat), forms = jinchi.playerActions(view, seat);
    expect(state.overviewScale).toBe(3);
    const started = performance.now(), page = movePage(jinchi, view, seat, forms);
    expect(performance.now() - started).toBeLessThan(1500);
    expect(JSON.stringify([state, page]).length).toBeLessThan(16_000);
    const part = jinchi.playerBoard!(view, 95, 0);
    expect(part).toContain("x от 95 до 154");
    expect(part.split("\n").at(-1)!.trim().split(/\s+/).at(-1)).toHaveLength(60);
    expect(jinchi.playerGuide(jinchi.rulesSchema.parse(view.rules)).board).toContain("agent_board");
  });

  it("marks protected starts and lists only the nearest of many objects", () => {
    const [{ view, seat }] = turns("ordinary", 1) as unknown as [{ view: JinchiView; seat: number }];
    const effects = Array.from({ length: 300 }, (_, i) => ({ kind: "cache" as const, x: i % view.width, y: Math.floor(i / view.width), value: 10 }));
    const busy = { ...view, effects, rules: { ...view.rules, capture: { ...view.rules.capture, opponents: "except-starts" as const } } };
    const state = jinchi.playerState(busy, seat);
    expect(state.objects).toHaveLength(60); expect(state.moreObjects).toBe(240);
    expect(state.board).toMatch(/[ab]/); expect(jinchi.playerState(view, seat).board).not.toMatch(/[ab]/);
  });

  it("explains a lobby saved before flags and effects", () => {
    const { flags, effects, ...old } = jinchi.rulesSchema.parse(presetDocument(jinchi, jinchi.presets.find((preset) => preset.id === "duel")!).rules);
    expect(jinchi.playerGuide(old as never).strategy.length).toBeGreaterThan(2);
  });
});
