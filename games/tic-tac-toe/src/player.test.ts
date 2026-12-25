import { Match, createRng, presetDocument } from "@asobiba/sdk";
import { describe, expect, it } from "vitest";
import { ticTacToe, type TttView } from "./index";
import { tttOutcome, tttState } from "./player";

const start = (id: string, rules: Record<string, unknown> = {}) => {
  const base = presetDocument(ticTacToe, ticTacToe.presets.find((preset) => preset.id === id));
  const config = { ...base, rules: ticTacToe.rulesSchema.parse({ ...base.rules as object, ...rules }) };
  return Match.start({ game: ticTacToe, config, seats: ticTacToe.seats(config.rules).min, seed: 1, startedAt: 0 });
};
const view = (match: Match, seat = 0) => match.view(seat).game as TttView;

describe("tic-tac-toe for an AI player", () => {
  it("shows a win and the lines of others through a cell", () => {
    const match = start("classic"), [first, second] = [match.view(0).currentSeats[0]!, 1 - match.view(0).currentSeats[0]!];
    for (const [seat, row, col] of [[first, 0, 0], [second, 1, 0], [first, 0, 1], [second, 1, 1]] as const) expect(match.dispatch(seat, { type: "place", row, col }, 0).ok).toBe(true);
    const mark = "AB";
    expect(tttOutcome(view(match), first, { type: "place", fields: { row: 0, col: 2 } })).toEqual({ run: 3, completes: true, blocks: "" });
    expect(tttOutcome(view(match), first, { type: "place", fields: { row: 1, col: 2 } })).toEqual({ run: 2, completes: false, blocks: mark[second] });
    expect(tttOutcome(view(match), first, { type: "place", fields: { row: 0, col: 0 } })).toEqual({ error: "Клетка или столбец заняты" });
    expect(tttOutcome(view(match), first, { type: "place", fields: { row: 7, col: 0 } })).toEqual({ error: "Нет такой клетки" });
    expect(tttState(view(match), first).board).toBe(`  0 1 2\n0 ${mark[first]} ${mark[first]} .\n1 ${mark[second]} ${mark[second]} .\n2 . . .`);
  });

  it("does not call a longer run a new line when lines are counted", () => {
    let grown = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const match = start("most-lines"), rng = createRng(seed);
      while (match.currentPhase === "playing") {
        const seat = match.view(0).currentSeats[0]!, before = view(match, seat), move = rng.pick(ticTacToe.playerActions(before, seat));
        const outcome = tttOutcome(before, seat, move)!;
        match.dispatch(seat, { type: move.type, ...move.fields }, 0);
        expect(outcome.completes).toBe(view(match).lineCounts[seat]! > before.lineCounts[seat]!);
        if (!outcome.completes && Number(outcome.run) >= before.win.line) grown++;
      }
    }
    expect(grown).toBeGreaterThan(0);
  });

  it.each(["connect-four", "trio", "misere"])("agrees with the rules on every move of %s", (id) => {
    const match = start(id), rng = createRng(4);
    for (let i = 0; i < 40 && match.currentPhase === "playing"; i++) {
      const seat = match.view(0).currentSeats[0]!, before = view(match, seat), move = rng.pick(ticTacToe.playerActions(before, seat));
      const outcome = tttOutcome(before, seat, move)!;
      expect(match.dispatch(seat, { type: move.type, ...move.fields }, i).ok).toBe(true);
      const after = view(match);
      if ("row" in outcome) expect(Math.floor(after.lastMoves.at(-1)!.index / after.width)).toBe(outcome.row);
      const { phase, lastRound } = match.view(0);
      expect(phase === "finished" && !lastRound?.draw).toBe(outcome.completes);
    }
  });
});
