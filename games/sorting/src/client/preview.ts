import { createRng, isActionError, type ConfigDocument, type MatchView } from "@asobiba/sdk";
import { sorting } from "../game";
import { demoCharacters, demoPosters } from "../presets";
import type { SortingRules } from "../rules";

/** The preview keeps the kind of cards: posters must be judged as posters. */
function demoItems(block: SortingRules["blocks"][number]) {
  if (block.contents === "posters") return demoPosters();
  return block.contents === "mixed" ? [...demoCharacters(3), ...demoPosters(3)] : demoCharacters();
}

/** Own categories and look, invented people: a preview must not open the surprise. */
export function previewMatch(config: ConfigDocument, moment: "start" | "end", seed: number): MatchView {
  const own = config.rules as SortingRules;
  const rules: SortingRules = { ...own, blocks: own.blocks.map((b, i) => i ? { ...b, items: [] } : { ...b, items: demoItems(b), rounds: 1 }).slice(0, 1) };
  const ctx = { rules, seats: rules.players, rng: createRng(seed), now: 0 };
  let state = sorting.setup({ ...ctx, round: 1, firstSeat: 0 });
  const act = (seat: number) => {
    const next = sorting.applyAction(state, seat, sorting.sampleAction!(state, seat, ctx)!, ctx);
    if (isActionError(next)) throw new Error("Demo action rejected");
    state = next;
  };
  const seats = moment === "end" ? rules.players : rules.players - 1;
  for (let seat = 0; seat < seats; seat++) act(seat);
  if (moment === "end") for (let i = 0; i < 2; i++) { ctx.now = sorting.nextWakeAt!(state)!; state = sorting.wake!(state, ctx); }
  const view = sorting.view(state, null);
  // The real length of the evening, drawn demo round.
  view.blockRounds = own.blocks[0]!.rounds;
  view.totalRounds = own.blocks.reduce((sum, b) => sum + b.rounds, 0);
  return { phase: "playing", round: 1, rounds: 1, scores: Array.from({ length: rules.players }, () => 0), seats: rules.players, currentSeats: sorting.currentSeats(state), turnDeadline: null, intermissionUntil: null, lastRound: null, roundResults: [], result: null, game: view };
}
