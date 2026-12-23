import { createRng, isActionError, type ConfigDocument, type MatchView, type PreviewTarget } from "@asobiba/sdk";
import { sorting, type SortingView } from "../game";
import { demoCharacters, demoPosters } from "../presets";
import type { Block, SortingRules } from "../rules";

/** The preview keeps the kind of cards: posters must be judged as posters. */
function demoItems(block: Block) {
  if (block.contents === "posters") return demoPosters();
  return block.contents === "mixed" ? [...demoCharacters(5), ...demoPosters(5)] : demoCharacters();
}

/** Own round kind, categories and look, invented people: a preview must not open the surprise. */
function sample(config: ConfigDocument, index: number, moment: "start" | "end", seed: number): MatchView {
  const own = config.rules as SortingRules, block = own.blocks[index]!;
  const rules: SortingRules = { ...own, blocks: [{ ...block, items: demoItems(block), rounds: 1, questions: [] }] };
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
  // The real length of the evening, drawn demo round.
  const before = own.blocks.slice(0, index).reduce((sum, b) => sum + b.rounds, 0), total = own.blocks.reduce((sum, b) => sum + b.rounds, 0);
  const view: SortingView = { ...sorting.view(state, null), round: before + 1, totalRounds: total, rounds: Array.from({ length: total }, (_, i) => i < before ? "done" : "open") };
  return { phase: "playing", round: 1, rounds: 1, scores: Array.from({ length: rules.players }, () => 0), seats: rules.players, currentSeats: sorting.currentSeats(state), turnDeadline: null, intermissionUntil: null, lastRound: null, roundResults: [], result: null, game: view };
}
export const previewMatch = (config: ConfigDocument, moment: "start" | "end", seed: number) => sample(config, 0, moment, seed);
/** `round` with the id of a block: every block of an evening can be judged on its own. */
export function previewTarget(config: ConfigDocument, target: PreviewTarget, seed: number): MatchView {
  const index = (config.rules as SortingRules).blocks.findIndex((b) => b.id === target.id);
  if (target.kind !== "round" || index < 0) throw Object.assign(new Error(`Для Раскладки target — {kind: "round", id: <id блока>}. Нет блока «${target.id}»`), { code: "target_not_found" });
  return sample(config, index, "end", seed);
}
