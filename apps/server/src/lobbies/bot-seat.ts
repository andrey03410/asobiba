import type { BotDifficulty, BotOptions } from "@asobiba/api";
import { movePage, playerBriefing, type AnyGame, type ConfigDocument, type Match, type MovePage, type PlayerActionForm, type PlayerBriefing, type PlayerOutcome } from "@asobiba/sdk";
import { createHmac, randomInt } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { badRequest, conflict } from "../http-errors";
import { newId, sha256 } from "../ids";
import type { Prisma } from "../generated/prisma/client";

export const BOT_LEASE_MS = 45_000;
/** The data is the same for every level. A level only sets how the player thinks. */
export const BOT_INSTRUCTIONS: Record<BotDifficulty, string> = {
  low: "Играй как новичок. Выбирай понятный ход по текущей ситуации и ближайшей цели.",
  medium: "Проверь очевидную угрозу и возможность выиграть. Учитывай ближайший ответ соперника.",
  high: "Держи план на партию. Сравни три хода из moves, оцени риск и ответ соперников, затем выбирай.",
  maximum: "Играй на победу. Обнови план, просмотри несколько страниц ходов, сравни до пяти разных кандидатов и ответ соперника на каждый. Следи за secondsLeft.",
};
export const BOT_PLAYBOOK: Record<BotDifficulty, string[]> = {
  low: [BOT_INSTRUCTIONS.low],
  medium: ["Прочитай, что изменилось.", BOT_INSTRUCTIONS.medium],
  high: [
    "В начале партии составь план: что приносит победу по правилам этой партии и что мешает соперникам.",
    "На ходу прочитай board и state. Проверь, не разрушил ли соперник план.",
    "Возьми хотя бы три разных хода из moves и сравни их outcome.",
    "Для каждого представь лучший ответ соперника. Выбирай ход, который полезен и после этого ответа.",
  ],
  maximum: [
    "В начале партии прочитай правила и strategy, посчитай, что приносит победу именно в этой партии, и составь план на несколько ходов.",
    "Каждый ход: сверь board и state с планом, назови главную угрозу и главную возможность.",
    "Если moves.pages больше одной, просмотри ещё до пяти через agent_moves, пока хватает secondsLeft. Свою идею проверь через agent_moves с action.",
    "Отбери до пяти разных кандидатов, если столько есть: сильнейший прямо сейчас, лучшая позиция на будущее, лучшая помеха сопернику.",
    "Для каждого представь самый неприятный ответ соперника и свой следующий ход. Большой outcome сейчас не всегда лучший ход.",
    "Скрытое оцени сам по открытым данным и history, назови себе вероятности.",
    "Мало времени — сыграй лучшего из уже проверенных. После хода запиши одну строку плана для себя.",
  ],
};

export function botOptions(input: BotOptions): Required<BotOptions> {
  const name = input.name.trim();
  if (Array.from(name).length < 1 || Array.from(name).length > 24 || !/^[\p{L}\p{M}\p{N} ._-]+$/u.test(name))
    throw badRequest("bad_bot_name", "Имя ИИ должно содержать от 1 до 24 букв, цифр, пробелов, точек, дефисов или подчёркиваний");
  const difficulty = input.difficulty ?? "medium";
  if (!Object.hasOwn(BOT_INSTRUCTIONS, difficulty)) throw badRequest("bad_difficulty", "Неизвестная сложность");
  return { name, difficulty };
}

export function parseBotLink(link: string, publicUrl: string) {
  let url: URL;
  try { url = new URL(link); } catch { throw badRequest("bad_bot_link", "Нужна ссылка-приглашение в лобби"); }
  const match = url.pathname.match(/^\/lobby\/(lob_[a-zA-Z0-9]+)\/?$/);
  const invite = url.hash.match(/^#bot=([A-Za-z0-9]{36})$/);
  if (url.origin !== new URL(publicUrl).origin || url.username || url.password || !match || (url.hash && !invite))
    throw badRequest("bad_bot_link", "Нужна ссылка на лобби этого сайта");
  return { lobbyId: match[1]!, invite: invite?.[1] };
}

/** The private retry nonce also recovers a lost join response, including after restart. */
export function botKey(lobbyId: string, invite: string | undefined, attempt: string) {
  if (!/^[a-zA-Z0-9_-]{32,80}$/.test(attempt)) throw badRequest("bad_attempt", "Нужен секретный идентификатор попытки входа");
  return "asp_" + sha256(JSON.stringify(["asobiba-player", lobbyId, invite ?? null, attempt]));
}

export async function insertBot(tx: Prisma.TransactionClient, lobbyId: string, options: Required<BotOptions>,
  credentials: { botInviteHash?: string; botKeyHash?: string; botControllerId?: string }) {
  const previous = await tx.lobbyMember.aggregate({ where: { lobbyId }, _max: { botNumber: true } });
  const id = newId("usr");
  await tx.user.create({ data: { id, login: `@bot:${id}`, displayName: options.name, role: "guest" } });
  return tx.lobbyMember.create({ data: { userId: id, lobbyId, role: "player",
    botNumber: (previous._max.botNumber ?? 0) + 1, botDifficulty: options.difficulty, ...credentials } });
}

interface Snapshot {
  kind: "waiting" | "turn" | "observation" | "paused" | "finished";
  matchId: string | null;
  seat: number | null;
  state: Record<string, unknown>;
  actions: PlayerActionForm[];
}

/** Only the derived handle goes to the player. The match secret lives outside the public log and replay seed. */
export function makePlayerHandles(secret: string | null) {
  if (!secret) return undefined;
  return (seat: number, scope: string, value: string) =>
    createHmac("sha256", secret).update(JSON.stringify([seat, scope, value])).digest("base64url").slice(0, 24);
}

export function seatProjection(match: Match, seat: number) {
  const matchView = match.view(seat);
  const now = (matchView.pause?.since ?? match.checkpointAt) - (matchView.clockShiftMs ?? 0);
  const game = match.projectPlayerView(seat, matchView, now);
  return { matchView, game, now };
}

/** What can wake a waiting player. Times are absolute here, so a passing second is not an event. */
export function playerSnapshot(match: Match | null, matchId: string | null, seat: number | null, names: string[], lobbyState: unknown): Snapshot {
  if (!match || seat === null) return { kind: "waiting", matchId, seat: null, state: { lobby: lobbyState }, actions: [] };
  if (match.pause) return { kind: "paused", matchId, seat, actions: [], state: { phase: "paused", pause: match.pause, players: names } };
  const { matchView: view, game } = seatProjection(match, seat);
  const playing = view.phase === "playing" && (match.game.kind === "realtime" || view.currentSeats.includes(seat));
  const actions = playing ? match.game.playerActions(game, seat) : [];
  const state = {
    ...match.game.playerState(game, seat),
    match: {
      phase: view.phase, players: names, yourSeat: seat, waitingFor: view.currentSeats,
      ...(view.rounds > 1 ? { round: view.round, rounds: view.rounds, roundWins: view.scores } : {}),
      ...(view.turnDeadline !== null ? { turnDeadline: view.turnDeadline } : {}),
      ...(view.phase !== "playing" && view.lastRound ? { lastRound: view.lastRound } : {}),
      ...(view.result ? { result: { winners: view.result.winners, draw: view.result.draw, roundWins: view.result.scores } } : {}),
    },
  };
  return { kind: view.phase === "finished" ? "finished" : actions.length ? "turn" : "observation", matchId, seat, state, actions };
}

export interface PlayerEvent {
  kind: Snapshot["kind"];
  cursor: number;
  matchId: string | null;
  seat: number | null;
  match?: Record<string, unknown>;
  /** Until the earliest deadline of this seat. */
  secondsLeft?: number;
  /** Game clock, comparable with every time inside `state`. */
  clock?: number;
  /** A drawn board goes to the model as separate plain text. */
  board?: string;
  state: Record<string, unknown>;
  moves?: MovePage;
}

/** The answer of agent_wait: the snapshot plus everything that depends on the moment of reading. */
export function playerEvent(match: Match | null, snapshot: Snapshot & { cursor: number }): PlayerEvent {
  const { kind, cursor, matchId, seat, actions } = snapshot;
  if (!match || seat === null || kind === "paused") return { kind, cursor, matchId, seat, state: snapshot.state };
  const { board, deadline, match: info, ...state } = snapshot.state as { board?: string; deadline?: number | null; match: { turnDeadline?: number } };
  const { turnDeadline, ...rest } = info;
  const { game, now } = seatProjection(match, seat);
  const times = [deadline, turnDeadline].filter((time): time is number => typeof time === "number");
  return {
    kind, cursor, matchId, seat,
    ...(kind === "turn" && times.length ? { secondsLeft: Math.max(0, Math.floor((Math.min(...times) - now) / 1000)) } : {}),
    ...(kind === "finished" ? {} : { clock: now }),
    match: rest, state,
    ...(actions.length ? { moves: movePage(match.game, game, seat, actions) } : {}),
    ...(board === undefined ? {} : { board }),
  };
}

export const unavailable = (available: readonly PlayerActionForm[]) =>
  badRequest("bad_action", `Это действие сейчас недоступно. Доступны: ${[...new Set(available.map((form) => form.type))].join(", ")}.`);

export interface MoveCheck { action: Record<string, unknown>; outcome: PlayerOutcome | null; note?: string }

/** Consequences of the player's own idea. Computed from the seat projection, so it cannot confirm a hidden answer. */
export function checkMove(match: Match, seat: number, available: readonly PlayerActionForm[], action: Record<string, unknown>): MoveCheck {
  const { type, ...fields } = flatAction(action) as Record<string, unknown>;
  if (!available.some((form) => form.type === type)) throw unavailable(available);
  const outcome = match.game.playerOutcome(seatProjection(match, seat).game, seat, { type: String(type), fields });
  return { action: { type, ...fields }, outcome, ...(outcome ? {} : { note: "По открытым данным заранее посчитать нечего." }) };
}

/** Moves are listed as `{type, fields}`, and players naturally send them back the same way. */
export function flatAction(action: unknown): unknown {
  if (!action || typeof action !== "object" || !("fields" in action)) return action;
  const { fields, description: _description, outcome: _outcome, ...rest } = action as Record<string, unknown>;
  return fields && typeof fields === "object" && !Array.isArray(fields) ? { ...fields, ...rest } : action;
}

export interface PlayerBrief extends PlayerBriefing {
  level: BotDifficulty;
  howToPlay: string[];
  /** Facts this seat has already seen and the current state no longer shows. */
  history?: unknown[];
}

export function playerBrief(game: AnyGame, config: ConfigDocument, difficulty: BotDifficulty, match: Match | null, seat: number | null): PlayerBrief {
  const history = match && seat !== null && !match.pause ? match.playerHistory(seat) : [];
  return {
    ...playerBriefing(game, config, { strategy: difficulty === "high" || difficulty === "maximum" }),
    level: difficulty, howToPlay: BOT_PLAYBOOK[difficulty], ...(history.length ? { history } : {}),
  };
}

const waiting = (event: Snapshot) => (event.state.match as { waitingFor?: number[] } | undefined)?.waitingFor ?? [];

export class BotConnection {
  expiresAt = 0;
  /** The match whose rules this connection has already received. */
  briefed: string | null = null;
  private previous: Snapshot | null = null;
  // Unique per attachment after process restart, even when the visible board is identical.
  private cursor = randomInt(2 ** 46);
  private revision = -1;
  private wake?: () => void;

  current(snapshot: Snapshot, revision: number, reading: boolean) {
    // Progressive text and media can become visible between a wait and its action.
    // Only a gameplay change can invalidate that decision during submission.
    if ((this.previous === null || reading || revision !== this.revision) && !isDeepStrictEqual(this.previous, snapshot)) {
      this.previous = snapshot;
      this.cursor++;
      this.notify();
    }
    this.revision = revision;
    return { ...snapshot, cursor: this.cursor };
  }

  private delivered: { cursor: number; decision: unknown } | null = null;

  /** Remembers the choice the player is thinking about when others decide at the same time. */
  deliver(event: Snapshot & { cursor: number }, key?: string) {
    this.delivered = event.kind === "turn" && waiting(event).length > 1 ? { cursor: event.cursor, decision: [event.matchId, key, event.actions] } : null;
  }

  /** Another seat was faster, but this seat still has the very same choice: its decision stands. */
  stillOpen(cursor: number, event: Snapshot, key: string) {
    return this.delivered?.cursor === cursor && isDeepStrictEqual(this.delivered.decision, [event.matchId, key, event.actions]);
  }

  invalidate() {
    this.previous = null;
    this.delivered = null;
    this.notify();
  }

  notify() { this.wake?.(); }

  wait(timeoutMs: number, signal?: AbortSignal) {
    if (this.wake) throw conflict("already_waiting", "Это место уже ждёт событие");
    if (!timeoutMs || signal?.aborted) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", done);
        this.wake = undefined;
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      this.wake = done;
      signal?.addEventListener("abort", done, { once: true });
    });
  }
}
