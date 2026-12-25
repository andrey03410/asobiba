import type { PlayerHandles } from "./player-handles";
import type { SeriesSettings } from "./schema";
import type { GameVideoSupport } from "./video";
import type { ConfigDocument } from "./config";
import type { AuthorInformation, ConfigSummary, GameInformation, TuningDirection } from "./info";
import type { z } from "zod";
import type { ConfigIssue } from "./issues";
import type { Rng } from "./rng";
import type { PlayerGuide, PlayerOutcome, PlayerState } from "./player";

/** Seat index: 0 … seats-1. Seat order is the order players joined the lobby. */
export type Seat = number;

/** Assigned by trusted transport, never inferred from an action payload. */
export type ControlRole = "host" | "presenter" | "system";

export interface RoundResult {
  winners: Seat[];
  losers: Seat[];
  draw: boolean;
  /** Machine-readable reason: line, most-lines, board-full, timeout, … */
  reason: string;
  /**
   * Short reason in Russian without seat numbers or names ("собрана линия").
   * Clients prepend the winners' names themselves.
   */
  summary?: string;
}

export interface ActionError {
  error: { code: string; message: string };
}

export function actionError(code: string, message: string): ActionError {
  return { error: { code, message } };
}

export function isActionError(value: unknown): value is ActionError {
  return typeof value === "object" && value !== null && "error" in value && typeof (value as ActionError).error?.code === "string";
}

export interface GameContext<R> {
  rules: R;
  seats: number;
  rng: Rng;
  now: number;
}

export interface SetupContext<R> extends GameContext<R> {
  round: number;
  firstSeat: Seat;
}

export interface SeriesProgress {
  betweenRounds: boolean;
  remainingRounds: number;
}

export interface GameControlContext<R> extends GameContext<R> {
  role: ControlRole;
  series?: SeriesProgress;
}

export interface TickContext<R> extends GameContext<R> {
  tick: number;
  dtMs: number;
}

/** A visual slot that accepts a developer preset and/or an image from the user's pool. */
export interface SlotDescriptor {
  /** Path inside the config, e.g. `visual.pieces[i]` or `visual.board.background`. */
  path: string;
  title: string;
  accepts: ReadonlyArray<"preset" | "asset">;
  presets?: readonly string[];
  /** Advice on size, proportions, transparency. */
  advice: string;
}

export interface ThemeDescriptor {
  id: string;
  title: string;
  description: string;
}

/** Ready-made partial config. Unset fields take schema defaults. */
export interface ConfigPreset {
  id: string;
  title: string;
  description: string;
  config: {
    title?: string;
    info?: AuthorInformation;
    rules?: Record<string, unknown>;
    series?: Record<string, unknown>;
    timer?: Record<string, unknown>;
    visual?: Record<string, unknown>;
  };
}

export type AgentRole = "observer" | "commentator" | "presenter";

export interface AgentRoleInfo {
  role: AgentRole;
  description: string;
  example: string;
}

/** Layout of a player command. Fixed values can be sent as-is, open inputs use JSON Schema. */
export interface PlayerActionForm {
  type: string;
  fields?: Record<string, unknown>;
  description?: string;
}

export interface PlayerRoleInfo {
  role: "player";
  description: string;
  example: string;
}

/** A compact observation derived only from the spectator view. */
export interface AgentObservation {
  state: unknown;
  comment?: { key: string; text: string };
}

export interface GameDefinition<R = unknown, V = unknown, S = unknown, A = unknown, PV = unknown> {
  id: string;
  /** Bump when the config schema changes incompatibly. */
  version: number;
  title: string;
  summary: string;
  kind: "turn" | "realtime";
  /** Realtime only: simulation steps per second. */
  tickRate?: number;

  /** Optional per-game restriction of the shared series contract, published in configSchema. */
  seriesSchema?: z.ZodType<SeriesSettings>;
  rulesSchema: z.ZodType<R>;
  visualSchema: z.ZodType<V>;
  actionSchema: z.ZodType<A>;

  /** How many players the rules need. A lobby has `max` seats and starts with at least `min`. */
  seats(rules: R): { min: number; max: number };
  /** Cross-field checks the schema cannot express. Paths are relative to `rules`. */
  checkRules?(rules: R): ConfigIssue[];
  /** Paths are relative to `visual`. */
  checkVisual?(visual: V, rules: R): ConfigIssue[];

  /** Optional computation limit across all rounds of one random simulation. */
  simulationBudget?(rules: R): { maxTotalActions: number; maxDurationMs?: number };

  /**
   * Seconds allowed for the current turn. `0` clears the deadline.
   * When omitted, the engine uses `timer.turnSeconds` from the config.
   * The timeout policy is `timeoutPolicy` of the game, else `timer.onTimeout`.
   */
  turnBudgetSeconds?(state: S): number;

  /**
   * The game decides what a timeout does; `timer.onTimeout` of the config is then
   * ignored. Games whose `legalActions` include secret answers (so that random
   * simulations can finish) must not let `random` play them for a silent player.
   */
  timeoutPolicy?: "skip" | "random" | "lose";

  /**
   * Rules safe to show every lobby member. The stored document and the match
   * keep the original. Games use this to hide secret answers.
   */
  presentRules?(rules: R): R;
  /**
   * The rules hide a surprise even from their author (a deck, a character pool):
   * public validation returns `presentRules` instead of the normalized document.
   */
  secretRules?: boolean;
  /**
   * The game is made for one screen for everybody: a new lobby keeps its host outside the
   * seats. The match learns about that screen through the system control
   * `{type:"screen", shared, online}`: at the start and when the host's connection changes.
   * A function decides by the document: only some configs of the game may use one screen.
   */
  sharedScreen?: boolean | ((config: ConfigDocument<R, V>) => boolean);

  setup(ctx: SetupContext<R>): S;
  /** Initialize a new series round with any game-specific continuity. */
  setupNextRound?(previous: S, ctx: SetupContext<R>): S;
  /** Seats allowed to act now. Empty for realtime games where everybody may act. */
  currentSeats(state: S): Seat[];
  /** Identity of the current turn; a new value restarts the turn timer. */
  turnId?(state: S): string | number;
  legalActions(state: S, seat: Seat, ctx: GameContext<R>): A[];
  /** Avoid enumerating a large move space when only its existence matters. */
  hasLegalAction?(state: S, seat: Seat, ctx: GameContext<R>): boolean;
  /** One random legal action using ctx.rng; null when the seat has no action. */
  sampleAction?(state: S, seat: Seat, ctx: GameContext<R>): A | null;
  applyAction(state: S, seat: Seat, action: A, ctx: GameContext<R>): S | ActionError;
  /** Trusted orchestration outside player seats. Controls validate their own payload. */
  applyControl?(state: S, action: unknown, ctx: GameControlContext<R>): S | ActionError;
  /** Optional system controls that can update continuity while the round result stands. */
  applyIntermissionControl?(state: S, action: unknown, ctx: GameControlContext<R>): S | ActionError;
  /** Nearest game-owned server deadline, independent of the ordinary turn timer. */
  nextWakeAt?(state: S): number | null;
  wake?(state: S, ctx: GameContext<R>): S;
  /** Hands the turn to the next seat (timer policy `skip`). */
  passTurn?(state: S, seat: Seat, ctx: GameContext<R>): S;
  /** Realtime only: one fixed simulation step. */
  tick?(state: S, ctx: TickContext<R>): S;
  roundResult(state: S): RoundResult | null;
  /** What a seat (or a spectator, `null`) may see. */
  view(state: S, seat: Seat | null): PV;
  /** Every input open to the seat now. Only a seat projection is available to this callback. */
  playerActions(view: PV, seat: Seat): PlayerActionForm[];
  /** Explains the seat to a model. Receives rules already cut by `presentRules`. */
  playerGuide(rules: R): PlayerGuide;
  /** The moment as a model reads it. Derived from the seat projection only; leave out what `playerGuide` told once. */
  playerState(view: PV, seat: Seat): PlayerState;
  /**
   * What the move leads to by the open rules, or null when nothing can be computed.
   * Derived from the seat projection only: name what stays unknown, never hint at it.
   */
  playerOutcome(view: PV, seat: Seat, move: PlayerActionForm): PlayerOutcome | null;
  /** Fewer moves per page when an outcome is expensive on this board. */
  movesPerPage?(view: PV): number;
  /** Exact part of a board too big to send whole, around the given corner. */
  playerBoard?(view: PV, x: number, y: number): string;
  /** Facts this seat has already seen and the view no longer shows. Names, not handles. */
  playerHistory?(state: S, seat: Seat): unknown[];
  /** Strip transport-only details (e.g. unrevealed media prefetched by a browser). */
  playerView?(view: PV, seat: Seat, gameTime?: number, handles?: PlayerHandles): PV;
  /** Trusted enrichment of an MCP action, e.g. server-measured buzzer reaction. */
  preparePlayerAction?(action: unknown, view: PV, gameTime: number, handles: PlayerHandles): unknown;
  /** Secrets for the separately authorized presenter; hosts do not receive this view. */
  presenterView?(state: S): PV;
  /** Whether the remaining work can proceed without the current presenter. */
  canRecoverAlgorithm?(state: S, series: SeriesProgress): boolean;

  /** Markdown guide for agents: how details combine, what is fun, limits. */
  guide: string;
  /** Public introduction and supported directions for a human conversation. */
  info?: GameInformation;
  tuning?: TuningDirection[];
  /** Example requests a player can give an agent. */
  promptExamples?: string[];
  /** Supported roles, shared by the site and MCP. */
  ai?: AgentRoleInfo[];
  /** Select meaningful public state and a safe candidate comment. */
  observeForAgent?(spectatorView: PV): AgentObservation;
  /** Public developer preset that runs without account-specific resources. */
  examplePresetId?: string;
  /** Explicit public projection of an original, normalized config. Never serialize raw rules. */
  summarizeConfig?(config: ConfigDocument<R, V>): ConfigSummary;
  presets: ConfigPreset[];
  slots: SlotDescriptor[];
  themes: ThemeDescriptor[];
  /** Named lists of visual presets with descriptions, e.g. pieces, animations. */
  visualCatalog: Record<string, Record<string, string>>;
  /** Optional video layer: scenes of Douga snapshots (task 07). */
  video?: GameVideoSupport<ConfigDocument<R, V>, PV>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGame = GameDefinition<any, any, any, any, any>;

export function defineGame<R, V, S, A, PV>(game: GameDefinition<R, V, S, A, PV>): GameDefinition<R, V, S, A, PV> {
  return game;
}

/** Whether this document is played on one screen for everybody. */
export const usesSharedScreen = (game: Pick<AnyGame, "sharedScreen">, config: ConfigDocument): boolean =>
  typeof game.sharedScreen === "function" ? game.sharedScreen(config) : Boolean(game.sharedScreen);
