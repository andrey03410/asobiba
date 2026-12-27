import { prepareQuizorPlayerAction, quizorPlayerActions, quizorPlayerView } from "./player";
import { quizorGuide, quizorHistory, quizorOutcome, quizorState } from "./player-context";
import {
  actionError,
  defineGame,
  type GameContext,
  type GameControlContext,
  type PlayerActionForm,
  type RoundResult,
  type SeriesProgress,
  type SetupContext,
  type VideoDirective,
} from "@asobiba/sdk";
import { QUIZOR_INFO, QUIZOR_PROMPT_EXAMPLES, QUIZOR_TUNING, summarizeQuizorConfig } from "./info";
import { z } from "zod";
import {
  answersSchema,
  allQuestions,
  blockDuration,
  checkRules,
  resolveQuestion,
  resolveSettings,
  rulesSchema,
  type Answers,
  type AnswerValue,
  type Block,
  type Field,
  type Question,
  type QuizorRules,
  type ResolvedQuestion,
  type Settings,
  type Round,
} from "./rules";
import {
  gradePoints,
  judgeQuestion,
  pollResult,
  type FieldGrade,
  type QuestionGrade,
} from "./judge";
import {
  visualSchema,
  THEMES,
  VISUAL_CATALOG,
  type QuizorVisual,
} from "./visual";
import { PRESETS } from "./presets";
import { answerLine, checkLook, hostGrade, isCertain, penaltyOf, solutionOf, stakesOf, trustExact, withoutBlanks, type Solution, type Stakes } from "./tv";
import { attachVideo, quizorVideo, type PollSummary } from "./video";
import { QUIZOR_GUIDE } from "./guide";

const seatSchema = z.int().min(0).max(15);
export const actionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("ready"),
    questionId: z.string().max(100).nullable().optional(),
    phase: z.enum(["intro", "preload", "reveal", "round-reveal"]).optional(),
  }),
  z.strictObject({
    type: z.literal("select"),
    questionId: z.string().max(100),
  }),
  z.strictObject({
    type: z.literal("answer"),
    answers: answersSchema,
    questionId: z.string().max(100).optional(),
  }),
  z.strictObject({
    type: z.literal("draft"),
    answers: answersSchema,
    questionId: z.string().max(100).optional(),
  }),
  z.strictObject({
    type: z.literal("buzz"),
    reactionMs: z.number().min(0).max(86400000),
  }),
  z.strictObject({ type: z.literal("pass") }),
  z.strictObject({ type: z.literal("edit") }),
  z.strictObject({
    type: z.literal("transfer"),
    seat: seatSchema,
    value: z.number().min(0).max(1e9).optional(),
  }),
  z.strictObject({
    type: z.literal("bid"),
    amount: z.number().min(0).max(1e9),
    allIn: z.boolean().optional(),
  }),
  z.strictObject({ type: z.literal("ban"), questionId: z.string().max(100) }),
  z.strictObject({
    type: z.literal("vote"),
    seat: seatSchema,
    accept: z.boolean().optional(),
    fieldId: z.string().max(100).optional(),
  }),
  z.strictObject({
    type: z.literal("self-grade"),
    grade: z.string().max(100),
    fieldId: z.string().max(100).optional(),
  }),
  z.strictObject({
    type: z.literal("appeal"),
    questionId: z.string().max(100),
    seat: seatSchema,
    points: z.number().min(-1e9).max(1e9),
    comment: z.string().max(500).default(""),
  }),
  z.strictObject({ type: z.literal("appeal-vote"), accept: z.boolean() }),
  z.strictObject({ type: z.literal("hurry") }),
  z.strictObject({ type: z.literal("next-block") }),
]);
export type QuizorAction = z.output<typeof actionSchema>;
/** The moment a page command was meant for: a late second press changes nothing. */
const step = z.string().max(300).optional();
const remarkText = z.string().trim().min(1).max(300);
export const controlSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("pause") }),
  z.strictObject({ type: z.literal("resume") }),
  z.strictObject({ type: z.literal("close"), step }),
  z.strictObject({ type: z.literal("next"), step }),
  z.strictObject({ type: z.literal("next-block") }),
  z.strictObject({ type: z.literal("open") }),
  z.strictObject({
    type: z.literal("grade"),
    seat: seatSchema,
    grade: z.string().max(100),
    fieldId: z.string().max(100).optional(),
    points: z.number().min(-1e9).max(1e9).optional(),
  }),
  z.strictObject({
    type: z.literal("adjust-score"),
    seat: seatSchema,
    delta: z.number().min(-1e9).max(1e9),
    reason: z.string().max(500).optional(),
  }),
  z.strictObject({
    type: z.literal("extend-timer"),
    seconds: z.number().min(-86400).max(86400),
  }),
  z.strictObject({ type: z.literal("skip"), step }),
  z.strictObject({ type: z.literal("screen"), shared: z.boolean(), online: z.boolean() }),
  z.strictObject({ type: z.literal("screen-ready"), questionId: z.string().max(100) }),
  z.strictObject({
    type: z.literal("verdict"),
    questionId: z.string().max(100),
    grades: z.array(z.strictObject({
      seat: seatSchema,
      fieldId: z.string().max(100),
      grade: z.string().max(100),
      reason: z.string().trim().max(200).default(""),
    })).min(1).max(500),
    remark: remarkText.optional(),
  }),
  z.strictObject({ type: z.literal("remark"), questionId: z.string().max(100).nullable(), text: remarkText }),
  z.strictObject({
    type: z.literal("regrade"),
    questionId: z.string().max(100),
    seat: seatSchema,
    grade: z.enum(["correct", "partial", "miss"]),
  }),
  z.strictObject({ type: z.literal("undo") }),
  z.strictObject({
    type: z.literal("award-all"),
    grade: z.string().max(100).default("correct"),
  }),
  z.strictObject({ type: z.literal("finish-round") }),
  z.strictObject({
    type: z.literal("select"),
    questionId: z.string().max(100),
  }),
  z.strictObject({ type: z.literal("assign"), seat: seatSchema }),
  z.strictObject({
    type: z.literal("presence"),
    seat: seatSchema,
    online: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("presenter-presence"),
    online: z.boolean(),
    requireAssignment: z.literal(true).optional(),
  }),
  z.strictObject({ type: z.literal("presenter-algorithm") }),
]);
export type QuizorControl = z.output<typeof controlSchema>;
export type Phase =
  | "intro"
  | "board"
  | "special"
  | "preload"
  | "show"
  | "answer"
  | "judging"
  | "reveal"
  | "round-reveal"
  | "final-ban"
  | "done";
export type PublicField = {
  id: string;
  label: string;
  type: Field["type"];
  required: boolean;
  multiline?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
  precision?: number;
  step?: number;
  unit?: string;
  input?: "input" | "slider";
  options?: {
    id: string;
    text: string;
    asset?: string;
    media?: "image" | "audio";
    /** Card of the question scene that picks this option (task 07). */
    card?: string;
  }[];
  items?: {
    id: string;
    text: string;
    asset?: string;
    media?: "image" | "audio";
    card?: string;
  }[];
  /** match: one right item may fit several left ones. */
  repeats?: boolean;
  /** Choice with a scene: where the player answers (frame, form or both). */
  pick?: "both" | "frame" | "form";
  left?: {
    id: string;
    text: string;
    asset?: string;
    media?: "image" | "audio";
  }[];
  right?: {
    id: string;
    text: string;
    asset?: string;
    media?: "image" | "audio";
  }[];
  maxSelected?: number;
  maxItems?: number;
  asset?: string;
};
export interface Player {
  score: number;
  out: boolean;
  online: boolean;
  streak: number;
  correct: number;
  partial: number;
  fastest: number;
  duelWins: number;
  appeals: number;
}
export interface PublicPlayer {
  seat: number;
  score: number | null;
  out: boolean;
  online: boolean;
  status:
    | "thinking"
    | "answered"
    | "buzzed"
    | "choosing"
    | "bidding"
    | "out"
    | "offline"
    | "ready";
  delta: number | null;
}
export interface Submission {
  reviewed?: boolean;
  priorAttemptOnly?: boolean;
  /** The answer opened the question to the others, so it cannot be taken back. */
  final?: boolean;
  answers: Answers;
  submittedAt: number;
  value: number;
  grade: QuestionGrade | null;
}
export interface PublicAnswer {
  seat: number;
  answers: Answers;
  grade: string;
  label: string;
  points: number;
  correct: boolean;
  explanation: string;
  fields: FieldGrade[];
  /** Who decided, when it was not the algorithm alone. */
  by?: Judge;
  /** What the score really moved by, when it stopped at zero. */
  applied?: number;
  /** The price this seat played for, when it differs from the question's. */
  stakes?: Stakes;
  /** Shared screen: the answer in one line. */
  text?: string;
}
export type Judge = "ai" | "presenter" | "host";
export interface HistoryEntry {
  blocks: Block[];
  fields: PublicField[];
  questionId: string;
  roundId: string;
  prompt: string;
  reference: string;
  reveal: Block[];
  answers: PublicAnswer[];
  corrections: string[];
  disclosed: boolean;
  /** Fields judged by `poll`: the shared opinion (task 07). */
  poll?: Record<string, PollSummary>;
  /** Shared screen: what the question cost, the drawable answer and the host's remark (task 20). */
  stakes?: Stakes;
  solution?: Record<string, Solution>;
}
/** The last correction of the host, kept until the next one. */
export interface Correction {
  id: number;
  text: string;
  seat: number;
  delta: number;
  questionId: string | null;
  before: PublicAnswer | null;
}
export interface QuizorEvent {
  id: number;
  text: string;
  seat: number | null;
  at: number;
}
export interface Appeal {
  questionId: string;
  seat: number;
  points: number;
  previous: number;
  author: number;
  comment: string;
  votes: Record<string, boolean>;
  deadline: number;
}
export interface BoardCell {
  questionId: string;
  theme: string;
  value: number;
  played: boolean;
  special?: string;
}
export interface QuizorView {
  /** A private presenter decision derived from the current game state. */
  agentTask?: {
    key: string;
    kind: "grade" | "control" | "remark";
    actions: unknown[];
    /** Commands with free fields: `fields` holds a JSON Schema for each of them. */
    forms?: PlayerActionForm[];
    context: unknown;
  };
  /** A quiz with a look: one screen for everybody, turned by the host (task 20). */
  screen?: { shared: boolean; online: boolean };
  /** Names this moment for the host's page commands. */
  step?: string;
  overall?: { number: number; count: number };
  stakes?: Stakes | null;
  solution?: Record<string, Solution>;
  remark?: string;
  /** How the open question is answered; `buzz` asks for the first press. */
  mode?: Settings["mode"];
  /** Judging: answers already counted while the AI thinks about the rest. */
  settled?: number;
  /** Title card: what the quiz costs in general. */
  overview?: { values: [number, number]; penalty: number; time: "none" | "some" | "all" };
  /** Title cards and the results: right answers and first places on speed per seat. */
  totals?: { correct: number; fastest: number }[];
  canEdit?: boolean;
  undo?: { id: number; seat: number; text: string } | null;
  /** The Douga scene playing now, and scenes the client may load early (task 07). */
  video?: VideoDirective | null;
  videoPreload?: VideoDirective[];
  revealStartedAt?: number | null;
  /** Observed display time of completed blocks in this seat's presentation. */
  playedBlockMs?: number[];
  playedRevealMs?: number[];
  revealBlockStartedAt?: number | null;
  revealIndex?: number;
  roundVisual?: QuizorVisual;
  roundStartedAt?: number;
  preload?: { asset: string; type: "image" | "audio" | "video" }[];
  answerOpenedAt?: number | null;
  presenterNotes?: string[];
  phase: Phase;
  round: number;
  roundId: string;
  title: string;
  questionId: string | null;
  questionNumber: number;
  questionCount: number;
  prompt: string;
  blocks: Block[];
  blockIndex: number;
  blockStartedAt: number | null;
  fields: PublicField[];
  players: PublicPlayer[];
  seat: number | null;
  canAnswer: boolean;
  eligible: number[];
  owner: number;
  chooser: number;
  answering: number | null;
  ownAnswer: Answers | null;
  submitted: number[];
  answers: PublicAnswer[];
  reference: string;
  reveal: Block[];
  board: BoardCell[];
  themes: { questionId: string; theme: string }[];
  special: {
    type: string;
    topic: string;
    values: number[];
    minimum: number;
    auction: "open" | "sealed";
    allowSelf: boolean;
  } | null;
  bids: Record<string, number>;
  ownBid: number | null;
  bidTurn: number | null;
  deadline: number | null;
  roundDeadline: number | null;
  serverNow: number;
  paused: boolean;
  resumeAt: number | null;
  presenterOnline: boolean;
  appeal: Appeal | null;
  legal: string[];
  controls: string[];
  events: QuizorEvent[];
  history: HistoryEntry[];
  result: RoundResult | null;
  grades: { id: string; label: string }[];
  judging: {
    seat: number;
    fieldId: string;
    judge: string;
    grades?: { id: string; label: string }[];
  }[];
  ready: number[];
  selfReference?: string;
}
export interface QuizorState {
  rejectedAttempts: Record<string, Submission>;
  judgingSeat: number | null;
  judgingAutoFilled: number[];
  judgingQuestionDeadline: number | null;
  /** Time left for the question while one seat holds the button on a shared screen. */
  heldMs: number | null;
  judgingBlockDeadline: number | null;
  personalClosed: number[];
  firstSeat: number;
  recipientTurn: number;
  personalOpenedAt: Record<string, number>;
  personalDeadlines: Record<string, number>;
  personalBlockStartedAt: Record<string, number>;
  completedBlockMs: Record<string, number[]>;
  roundStartedAt: number;
  revealStartedAt: number | null;
  revealBlockStartedAt: number | null;
  revealIndex: number;
  roundOut: number[];
  roundCorrect: number[];
  optionOrders: Record<string, string[]>;
  themeOrder: string[];
  questionDeadline: number | null;
  attemptCounts: number[];
  retryPenalty: number[];
  attemptAnswers: Record<string, Answers[]>;
  rules: QuizorRules;
  seats: number;
  phase: Phase;
  round: number;
  roundId: string;
  title: string;
  queue: string[];
  remaining: string[];
  played: string[];
  active: ResolvedQuestion | null;
  owner: number;
  chooser: number;
  eligible: number[];
  answering: number | null;
  players: Player[];
  submissions: Record<string, Submission>;
  drafts: Record<string, Answers>;
  ready: number[];
  blockIndex: number;
  personalBlocks: Record<string, number>;
  blockStartedAt: number | null;
  startedAt: number;
  answerOpenedAt: number | null;
  deadline: number | null;
  blockDeadline: number | null;
  roundDeadline: number | null;
  buzzDeadline: number | null;
  buzzes: { seat: number; reactionMs: number }[];
  locks: Record<string, number>;
  bids: Record<string, number>;
  passed: number[];
  bidTurn: number | null;
  highBidder: number | null;
  allIn: boolean;
  transferTarget: number | null;
  paused: boolean;
  pausedAt: number | null;
  resumeAt: number | null;
  now: number;
  presenterOnline: boolean;
  presenterAlgorithm: boolean;
  presenterAssigned: boolean;
  requirePresenterAssignment: boolean;
  carrySeriesPresence: boolean;
  appeal: Appeal | null;
  appealAttempts: string[];
  history: HistoryEntry[];
  events: QuizorEvent[];
  result: RoundResult | null;
  pending: { seat: number; fieldId: string; judge: string }[];
  votes: Record<string, Record<string, boolean>>;
  bestVotes: Record<string, number>;
  finalStarted: boolean;
  finalSeats: number[];
  finalRemaining: string[];
  banVotes: Record<string, string>;
  finalOrder: number[];
  finalRevealIndex: number;
  forcedWinner: number | null;
  tieIndex: number;
  /** null: no shared screen was announced, the classic rules of pace apply. */
  screen: { shared: boolean; online: boolean } | null;
  remarks: Record<string, string>;
  undo: Correction | null;
  corrections: number;
}
type Ctx = GameContext<QuizorRules>;
function mediaRefs(
  blocks: Block[],
): { asset: string; type: "image" | "audio" | "video" }[] {
  return blocks.flatMap((b) =>
    b.type === "group"
      ? mediaRefs(b.blocks ?? [])
      : (b.type === "image" || b.type === "audio" || b.type === "video") &&
          b.asset
        ? [{ asset: b.asset, type: b.type }]
        : [],
  );
}
const themeOf = (s: QuizorState, id: string) =>
  s.rules.final.questions.find((q) => q.id === id)?.theme ?? id;
const finalThemes = (s: QuizorState) =>
  s.finalRemaining.filter(
    (id, i, ids) =>
      ids.findIndex((other) => themeOf(s, other) === themeOf(s, id)) === i,
  );
function prepareOptions(s: QuizorState, ctx: Ctx) {
  if (!s.active || settings(s).shuffleOptions === "none") return;
  for (const { field } of s.active.fields) {
    const ids =
      field.type === "choice" || field.type === "multi"
        ? field.options.map((o) => o.id)
        : field.type === "order"
          ? field.items.map((o) => o.id)
          : field.type === "match"
            ? field.right.map((o) => o.id)
            : [];
    if (!ids.length) continue;
    // The letters on the screen and on the phones must agree.
    if (settings(s).shuffleOptions === "shared" || s.screen)
      s.optionOrders[`${field.id}:shared`] = ctx.rng.shuffle(ids);
    else
      for (let i = 0; i < s.seats; i++)
        s.optionOrders[`${field.id}:${i}`] = ctx.rng.shuffle(ids);
  }
}
function orderedField(
  s: QuizorState,
  field: Field,
  seat: number | null,
): PublicField {
  const out = publicField(field);
  const ids =
    s.optionOrders[`${field.id}:${seat ?? 0}`] ??
    s.optionOrders[`${field.id}:shared`];
  if (ids) {
    const order = (items: { id: string }[]) =>
      items.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    if (out.options) order(out.options);
    if (out.items) order(out.items);
    if (out.right) order(out.right);
  }
  return out;
}
function cfgThemes(s: QuizorState, r: Round, ctx: Ctx): string[] {
  const themes = [
    ...new Set(
      r.questions
        .map((q) => q.theme)
        .filter((v): v is string => v !== undefined)
        .concat(r.themes),
    ),
  ];
  return resolveSettings(["quiz", s.rules.defaults], ["round", r.settings])
    .settings.shuffleThemes
    ? ctx.rng.shuffle(themes)
    : themes;
}
function finishBlock(s: QuizorState, track: string, index: number, startedAt: number | null) {
  if (index < 0 || startedAt === null) return;
  // Old match checkpoints predate per-seat playback accounting.
  const tracks = (s.completedBlockMs ??= {});
  (tracks[track] ??= [])[index] = Math.max(0, s.now - startedAt);
}
function advanceIntro(s: QuizorState, ctx: Ctx) {
  finishBlock(s, "shared", s.blockIndex, s.blockStartedAt);
  const blocks = s.rules.rounds[s.round]?.intro ?? [];
  if (s.blockIndex + 1 < blocks.length) {
    s.blockIndex++;
    s.blockStartedAt = s.now;
    setDeadline(s, blockDuration(blocks[s.blockIndex]) / 1000);
    holdIntro(s);
  } else afterIntro(s, ctx);
}
function advanceRevealBlock(s: QuizorState) {
  const blocks = s.active?.question.reveal ?? [];
  if (s.revealIndex + 1 < blocks.length) {
    finishBlock(s, "reveal", s.revealIndex, s.revealBlockStartedAt);
    s.revealIndex++;
    s.revealBlockStartedAt = s.now;
    s.blockDeadline = s.now + blockDuration(blocks[s.revealIndex]);
  } else s.blockDeadline = null;
}
const copy = (s: QuizorState): QuizorState => structuredClone(s);
const alive = (s: QuizorState) =>
  s.players.flatMap((p, i) => (p.out || s.roundOut.includes(i) ? [] : [i]));
const connected = (s: QuizorState, seats: number[]) =>
  seats.filter((i) => s.players[i]?.online && !s.players[i]?.out);
const hasPresenter = (s: QuizorState) =>
  s.rules.presenter !== "none" && s.presenterOnline && !s.presenterAlgorithm;
const settings = (s: QuizorState): Settings =>
  s.active?.settings ??
  resolveSettings(
    ["quiz", s.rules.defaults],
    ["round", s.rules.rounds[s.round]?.settings],
  ).settings;
/** With a look the pages are turned by the host, unless the author chose another pace. */
function holds(s: QuizorState): boolean {
  if (!s.screen) return false;
  const { settings: cfg, provenance } = s.active ??
    resolveSettings(["quiz", s.rules.defaults], ["round", s.rules.rounds[s.round]?.settings]);
  return cfg.advance === "host" || provenance.advance === "game";
}
/** The title card stays; the clock of the round waits with it. */
function holdIntro(s: QuizorState) {
  if (s.phase !== "intro" || !holds(s) || s.blockIndex < (s.rules.rounds[s.round]?.intro.length ?? 0) - 1) return;
  s.deadline = null;
  s.roundDeadline = null;
}
/** Seats have no say in the pace while everybody looks at one screen. */
const screenLeads = (s: QuizorState) => Boolean(s.screen?.shared && s.screen.online) && (s.phase === "preload" || holds(s));
/** The shared screen names one price of a mistake, so extra wrong options do not add a hidden one. An authored "fail" keeps its loss. */
const mistake = (s: QuizorState, grade: { grade: string; points: number }) =>
  s.screen && grade.grade === "miss" && grade.points < 0 ? 0 : grade.points;
/** What a wrong try takes at once. Silence behind the button is as free as anywhere on the shared screen. */
const attemptCost = (s: QuizorState, cfg: Settings, grade: { grade: string; points: number }, value: number) =>
  s.screen && grade.grade === "silence" ? 0 : mistake(s, grade) === 0 ? 0 - penaltyOf(cfg, value) : grade.points;
/** On the shared screen the one who was first plays by their own clock, and the question's one waits for them and for the judge. */
const holdsButton = (s: QuizorState) => s.screen !== null && s.answering !== null;
function holdClock(s: QuizorState) {
  if (!s.screen || s.questionDeadline === null) return;
  s.heldMs = Math.max(0, s.questionDeadline - s.now);
  s.questionDeadline = null;
}
function resumeClock(s: QuizorState) {
  if (s.heldMs === null) return;
  s.questionDeadline = s.now + s.heldMs;
  s.heldMs = null;
}
const decisionOf = (a: PublicAnswer) => a.correct ? "correct" : a.points > 0 ? "partial" : "miss";
const stepOf = (s: QuizorState) =>
  JSON.stringify([s.round, s.roundId, s.played.length, s.phase === "show" ? "answer" : s.phase, s.attemptCounts]);
const remarkKey = (s: QuizorState) => s.phase === "intro" ? `round:${s.roundId}` : `question:${s.active?.question.id}`;
const mayEdit = (s: QuizorState, seat: number) =>
  Boolean(s.active) && (s.phase === "answer" || s.phase === "show") && s.submissions[seat] !== undefined &&
  settings(s).mode !== "buzz" && !s.submissions[seat]!.grade && !s.submissions[seat]!.final && s.players[seat]!.online && !s.personalClosed.includes(seat) &&
  (settings(s).editable || (s.screen !== null && s.active!.provenance.editable === "game"));
function presenterAssignment(s: QuizorState): "chooser" | "recipient" | null {
  if (s.presenterAssigned) return null;
  if (
    s.phase === "board" &&
    !s.played.length &&
    s.rules.rounds[s.round]?.firstChooser === "presenter"
  )
    return "chooser";
  if (
    s.active?.settings.recipient === "presenter" &&
    !s.active.question.special &&
    (s.phase === "preload" || s.phase === "show" || s.phase === "answer") &&
    s.answerOpenedAt === null &&
    !Object.keys(s.personalOpenedAt).length
  )
    return "recipient";
  return null;
}
const awaitsPresenterAssignment = (s: QuizorState) =>
  s.requirePresenterAssignment &&
  hasPresenter(s) &&
  presenterAssignment(s) !== null;
function event(s: QuizorState, text: string, seat: number | null = null) {
  s.events.push({ id: (s.events.at(-1)?.id ?? 0) + 1, text, seat, at: s.now });
  if (s.events.length > 200) s.events.shift();
}
function setDeadline(s: QuizorState, seconds: number) {
  s.deadline = seconds > 0 ? s.now + seconds * 1000 : null;
}
function reference(q: ResolvedQuestion): string {
  return (
    q.question.answer ??
    q.fields
      .map(({ field, settings: fieldSettings }) =>
        field.type === "text"
          ? field.answers.map((a) => a.text).join(" / ")
          : field.type === "number"
            ? typeof field.target === "number"
              ? String(field.target)
              : `${field.target.min}–${field.target.max}`
            : field.type === "oral"
              ? field.reference
              : field.type === "choice"
                ? field.options
                    .filter(
                      (o) =>
                        fieldSettings.grades.find((g) => g.id === o.grade)
                          ?.correct,
                    )
                    .map((o) => o.text || o.id)
                    .join(", ")
                : field.type === "multi"
                  ? field.options
                      .filter((o) => o.correct)
                      .map((o) => o.text || o.id)
                      .join(", ")
                  : field.type === "order"
                    ? field.correct
                        .map(
                          (id) =>
                            field.items.find((i) => i.id === id)?.text || id,
                        )
                        .join(" → ")
                    : field.type === "match"
                      ? field.left
                          .map(
                            (l) =>
                              `${l.text || l.id}: ${field.right.find((r) => r.id === field.correct[l.id])?.text || `Вариант ${field.right.findIndex((r) => r.id === field.correct[l.id]) + 1}`}`,
                          )
                          .join("; ")
                      : field.type === "list"
                        ? field.items.map((i) => i.answers[0].text).join(", ")
                        : `(${field.target.x}, ${field.target.y})`,
      )
      .join("; ")
  );
}
/** One readable line for everybody: the author's words, else the first right variant of each field. */
const screenReference = (q: ResolvedQuestion) =>
  q.question.answer ?? Object.values(solutionOf(q)).map((x) => x.text).filter(Boolean).join(" · ");
function publicAnswer(seat: number, submission: Submission): PublicAnswer {
  const grade = submission.grade!;
  return {
    seat,
    answers: structuredClone(submission.answers),
    grade: grade.grade,
    label: grade.label,
    points: grade.points,
    correct: grade.correct,
    explanation: grade.explanation,
    fields: structuredClone(grade.fields),
    ...(grade.by && { by: grade.by }),
  };
}
function cost(s: QuizorState, seat?: number): number {
  const values = settings(s).blockValues;
  return (
    values[
      Math.min(
        seat !== undefined
          ? (s.personalBlocks[seat] ?? s.blockIndex)
          : s.blockIndex,
        values.length - 1,
      )
    ] ?? settings(s).value
  );
}
function boardCells(s: QuizorState): BoardCell[] {
  const r = s.rules.rounds[s.round];
  if (!r || r.format !== "board" || s.finalStarted) return [];
  const columns = Math.max(1, r.values.length);
  return r.questions
    .map((q, i) => ({
      questionId: q.id,
      theme: q.theme ?? r.themes[Math.floor(i / columns)] ?? "Вопросы",
      value:
        q.value ??
        r.values[i % columns] ??
        resolveQuestion(s.rules, q.id).settings.value,
      played: !s.remaining.includes(q.id),
      ...(q.special?.announced ? { special: q.special.type } : {}),
    }))
    .sort(
      (a, b) => s.themeOrder.indexOf(a.theme) - s.themeOrder.indexOf(b.theme),
    );
}
function chooseByScore(
  s: QuizorState,
  seats: number[],
  descending = false,
): number {
  const sorted = [...seats].sort(
    (a, b) =>
      (s.players[a].score - s.players[b].score) * (descending ? -1 : 1) ||
      a - b,
  );
  return sorted[0] ?? 0;
}
function cycle(seats: number[], seat: number): number {
  return seats[(seats.indexOf(seat) + 1) % seats.length] ?? seats[0] ?? 0;
}
function openAnswers(s: QuizorState) {
  if (s.answerOpenedAt !== null || awaitsPresenterAssignment(s)) return;
  s.answerOpenedAt = s.now;
  if (s.phase !== "show") s.phase = "answer";
  setDeadline(s, settings(s).timers.answerSeconds);
  s.questionDeadline = s.deadline;
}
function openPersonal(s: QuizorState, seat: number) {
  if (s.personalOpenedAt[seat] !== undefined || awaitsPresenterAssignment(s)) return;
  s.personalOpenedAt[seat] = s.now;
  if (settings(s).timers.answerSeconds)
    s.personalDeadlines[seat] = s.now + settings(s).timers.answerSeconds * 1000;
}
function openForPacing(s: QuizorState) {
  if (settings(s).pacing === "self") {
    for (const seat of s.eligible) openPersonal(s, seat);
  } else openAnswers(s);
}
const algorithmCanGrade = ({ field, settings }: ResolvedQuestion["fields"][number]) =>
  field.type !== "oral" &&
  settings.judge !== "ai" &&
  (field.type !== "text" || field.answers.some((variant) => variant.text.trim()));

function algorithmCanRunQuestion({ settings, fields }: ResolvedQuestion): boolean {
  return settings.recipient !== "presenter" && fields.every(algorithmCanGrade);
}

export function quizorCanUseAlgorithm(rules: QuizorRules): boolean {
  return (
    rules.rounds.every((round) => round.firstChooser !== "presenter") &&
    allQuestions(rules).every(({ id }) => algorithmCanRunQuestion(resolveQuestion(rules, id)))
  );
}

export function quizorCanUseAgentPresenter(rules: QuizorRules): boolean {
  return allQuestions(rules).every(({ id }) =>
    resolveQuestion(rules, id).fields.every(({ field, settings }) =>
      field.type !== "oral" || ["self", "vote", "best"].includes(settings.judge),
    ),
  );
}

function canRecoverAlgorithm(s: QuizorState, series?: SeriesProgress): boolean {
  if (series && series.remainingRounds > 0 && !quizorCanUseAlgorithm(s.rules)) return false;
  if (series?.betweenRounds) return series.remainingRounds > 0;
  if (s.phase === "done") return false;
  const { rules, active } = s;
  const currentRound = rules.rounds[s.round];
  const laterRounds = s.finalStarted ? [] : rules.rounds.slice(s.round + 1);
  if (
    laterRounds.some((round) => round.firstChooser === "presenter") ||
    (!s.finalStarted &&
      (s.phase === "intro" || s.phase === "board") &&
      s.remaining.length > 0 &&
      !s.played.length &&
      !s.presenterAssigned &&
      currentRound?.firstChooser === "presenter")
  )
    return false;
  const laterQuestions = [
    ...(s.finalStarted && s.roundId === "tiebreak" ? [] : s.remaining),
    ...laterRounds.flatMap((round) => round.questions.map(({ id }) => id)),
    ...(!s.finalStarted && rules.final.type !== "none"
      ? rules.final.questions.map(({ id }) => id)
      : []),
    ...rules.tiebreak.slice(s.tieIndex).map(({ id }) => id),
  ];
  if (laterQuestions.some((id) => !algorithmCanRunQuestion(resolveQuestion(rules, id)))) return false;
  if (!active || s.phase === "reveal" || s.phase === "round-reveal") return true;
  if (s.phase !== "judging")
    return (
      (active.settings.recipient !== "presenter" || s.presenterAssigned) &&
      active.fields.every(algorithmCanGrade)
    );

  // A rejected buzzer decision can reopen the same question for another attempt.
  const seat = s.judgingSeat;
  const mayReopenBuzz =
    seat !== null &&
    active.settings.mode === "buzz" &&
    active.settings.interception &&
    (s.judgingQuestionDeadline === null || s.now < s.judgingQuestionDeadline) &&
    (s.attemptCounts[seat] + 1 < active.settings.attempts || s.judgingAutoFilled.length > 0) &&
    (!s.submissions[seat]?.grade?.correct ||
      s.pending.some((pending) => pending.seat === seat && pending.judge !== "presenter"));
  return active.fields
    .filter(({ field }) => mayReopenBuzz || s.pending.some((pending) => pending.fieldId === field.id))
    .every(algorithmCanGrade);
}
function afterPresenterGrading(s: QuizorState, ctx: Ctx) {
  if (!s.pending.length) finishScores(s, ctx);
  else if (s.deadline === null && !s.pending.some((p) => p.judge === "presenter"))
    setDeadline(s, settings(s).timers.buzzSeconds || 30);
}
function presenterFallback(s: QuizorState, ctx: Ctx) {
  if (
    s.paused ||
    hasPresenter(s) ||
    (!s.presenterAlgorithm && s.rules.presenter !== "optional")
  )
    return;
  if (s.phase === "judging") {
    s.pending = s.pending.flatMap((p) => {
      if (p.judge !== "presenter") return [p];
      const field = s.active?.fields.find(
        (f) => f.field.id === p.fieldId,
      )?.field;
      return field?.type === "oral"
        ? [{ ...p, judge: s.seats === 1 ? "self" : "vote" }]
        : [];
    });
    afterPresenterGrading(s, ctx);
  } else if (
    s.phase === "show" &&
    settings(s).pacing === "presenter" &&
    s.blockDeadline === null &&
    s.active
  )
    s.blockDeadline =
      s.now + blockDuration(s.active.question.blocks[s.blockIndex]);
  else if (
    s.phase === "answer" &&
    s.answerOpenedAt === null &&
    (settings(s).answerOpen === "presenter" ||
      (s.requirePresenterAssignment && presenterAssignment(s) === "recipient"))
  )
    openForPacing(s);
  else if (
    s.phase === "board" &&
    s.deadline === null &&
    s.requirePresenterAssignment &&
    presenterAssignment(s) === "chooser"
  )
    setDeadline(s, settings(s).timers.selectionSeconds);
  else if (
    (s.phase === "reveal" || s.phase === "round-reveal") &&
    s.deadline === null &&
    !holds(s)
  )
    setDeadline(s, settings(s).timers.revealSeconds || 0.001);
}
function resolvePendingVotes(s: QuizorState) {
  for (const p of [...s.pending])
    if (p.judge === "vote") {
      const votes = Object.values(s.votes[`${p.seat}:${p.fieldId}`] ?? {});
      replaceGrade(
        s,
        p.seat,
        votes.filter(Boolean).length > votes.length / 2 ? "correct" : "miss",
        p.fieldId,
      );
    } else if (p.judge === "best") {
      const count = Object.entries(s.bestVotes).filter(
        ([key, seat]) => key.startsWith(`${p.fieldId}:`) && seat === p.seat,
      ).length;
      const value =
        s.active?.fields.find((f) => f.field.id === p.fieldId)?.settings
          .value ?? settings(s).value;
      replaceGrade(
        s,
        p.seat,
        count ? "correct" : "miss",
        p.fieldId,
        count * value,
      );
    }
}
function beginContent(s: QuizorState) {
  s.completedBlockMs = {};
  s.questionDeadline = null;
  s.heldMs = null;
  s.phase = "preload";
  s.ready = [];
  s.blockIndex = -1;
  s.blockStartedAt = null;
  s.answerOpenedAt = null;
  setDeadline(s, settings(s).timers.preloadSeconds);
  const { blocks } = s.active!.question;
  if (!settings(s).timers.preloadSeconds || (s.screen && !mediaRefs(blocks).length && !blocks.some((b) => b.type === "scene"))) showNext(s);
}
function showNext(s: QuizorState) {
  if (!s.active) return;
  // The next block must not take the clock away from the player who holds the button.
  if (!holdsButton(s)) s.deadline = s.answerOpenedAt === null ? null : s.questionDeadline;
  s.ready = [];
  finishBlock(s, "shared", s.blockIndex, s.blockStartedAt);
  if (settings(s).pacing === "self") {
    for (const seat of s.eligible) {
      finishBlock(s, String(seat), s.personalBlocks[seat] ?? -1, s.personalBlockStartedAt[seat] ?? null);
    }
  }
  s.blockIndex++;
  s.blockStartedAt = s.now;
  if (s.blockIndex >= s.active.question.blocks.length) {
    s.phase = "answer";
    s.blockDeadline = null;
    if (settings(s).answerOpen !== "presenter" || !hasPresenter(s)) {
      if (settings(s).pacing === "self")
        for (const seat of s.eligible) s.personalBlocks[seat] = s.blockIndex;
      openForPacing(s);
    }
    return;
  }
  s.phase = "show";
  const pacing = settings(s).pacing;
  if (pacing === "self") {
    for (const seat of s.eligible) {
      s.personalBlocks[seat] = s.blockIndex;
      s.personalBlockStartedAt[seat] = s.now;
      if (
        settings(s).answerOpen === "first" ||
        (settings(s).answerOpen === "block" &&
          s.blockIndex >= settings(s).openBlock)
      )
        openPersonal(s, seat);
    }
    return;
  }
  s.blockDeadline =
    pacing === "auto" || (pacing === "presenter" && !hasPresenter(s))
      ? s.now + blockDuration(s.active.question.blocks[s.blockIndex])
      : null;
  if (
    settings(s).answerOpen === "first" ||
    (settings(s).answerOpen === "block" &&
      s.blockIndex >= settings(s).openBlock)
  )
    openAnswers(s);
}
function beginQuestion(s: QuizorState, id: string, ctx: Ctx) {
  s.active = resolveQuestion(s.rules, id);
  // One screen shows the question together with its media.
  if (s.screen && s.active.provenance.answerOpen === "game") s.active.settings.answerOpen = "first";
  if (hasPresenter(s)) {
    if (s.active.provenance.advance === "game" && !s.screen)
      s.active.settings.advance = "presenter";
    if (s.active.provenance.judge === "game")
      s.active.settings.judge = "assisted";
    for (const field of s.active.fields)
      if (field.provenance.judge === "game") field.settings.judge = "assisted";
  }
  const cell = boardCells(s).find((c) => c.questionId === id);
  if (cell) {
    const explicit =
      s.active.question.value !== undefined ||
      s.active.question.settings?.value !== undefined;
    if (!explicit) {
      s.active.settings.value = cell.value;
      for (const f of s.active.fields)
        if (f.field.settings?.value === undefined)
          f.settings.value = cell.value;
    }
  }
  s.played.push(id);
  s.remaining = s.remaining.filter((x) => x !== id);
  s.submissions = {};
  s.drafts = {};
  s.attemptCounts = Array(s.seats).fill(0);
  s.retryPenalty = Array(s.seats).fill(0);
  s.attemptAnswers = {};
  s.rejectedAttempts = {};
  s.optionOrders = {};
  s.votes = {};
  s.bestVotes = {};
  s.pending = [];
  s.judgingSeat = null;
  s.judgingAutoFilled = [];
  s.judgingQuestionDeadline = null;
  s.judgingBlockDeadline = null;
  s.bids = {};
  s.passed = [];
  s.bidTurn = null;
  s.highBidder = null;
  s.allIn = false;
  s.transferTarget = null;
  s.answering = null;
  s.buzzes = [];
  s.buzzDeadline = null;
  s.locks = {};
  s.ready = [];
  s.personalBlocks = {};
  s.personalOpenedAt = {};
  s.personalClosed = [];
  s.personalDeadlines = {};
  s.personalBlockStartedAt = {};
  s.blockDeadline = null;
  s.finalRevealIndex = 0;
  s.presenterAssigned = false;
  if (s.finalStarted && s.roundId === "final") {
    if (!s.rules.final.settings?.mode && !s.active.question.settings?.mode)
      s.active.settings.mode = "secret";
    if (
      !s.rules.final.settings?.recipient &&
      !s.active.question.settings?.recipient
    )
      s.active.settings.recipient = "all";
  }
  if (s.active.question.special) s.active.settings.mode = "secret";
  const actors = s.finalStarted ? s.finalSeats : alive(s);
  const recipient = settings(s).recipient;
  s.eligible =
    recipient === "all"
      ? [...actors]
      : [
          recipient === "random"
            ? ctx.rng.pick(actors)
            : recipient === "leader"
              ? chooseByScore(s, actors, true)
              : recipient === "trailing"
                ? chooseByScore(s, actors)
                : recipient === "chooser"
                  ? s.chooser
                  : recipient === "turn"
                    ? s.recipientTurn
                    : s.owner,
        ];
  if (settings(s).mode === "chooser") s.eligible = [s.chooser];
  if (settings(s).mode === "turns") s.eligible = [s.recipientTurn];
  prepareOptions(s, ctx);
  const special = s.active.question.special;
  if (
    s.finalStarted &&
    (s.rules.final.type === "wager" ||
      s.rules.final.type === "elimination-wager")
  ) {
    s.phase = "special";
    s.eligible = [...s.finalSeats];
    setDeadline(s, settings(s).timers.wagerSeconds);
    return;
  }
  if (special) {
    s.phase = "special";
    if (special.type === "gift") {
      s.eligible = [s.owner];
      s.submissions[s.owner] = {
        answers: {},
        submittedAt: s.now,
        value: cost(s),
        grade: {
          ...gradePoints(settings(s), "correct"),
          doubtful: false,
          fields: [],
          explanation: "Подарок",
        },
      };
      finishScores(s, ctx);
      return;
    }
    if (special.type === "risk-free") {
      s.eligible = [s.owner];
      s.active.settings.value *= 2;
      for (const f of s.active.fields) f.settings.value *= 2;
      beginContent(s);
      return;
    }
    if (special.type === "auction") {
      s.eligible = [...actors];
      s.bidTurn = special.auction === "open" ? s.owner : null;
    } else if (special.type !== "wager-all") s.eligible = [s.owner];
    setDeadline(s, settings(s).timers.wagerSeconds);
    return;
  }
  if (s.finalStarted && s.rules.final.type === "duel") {
    s.active.settings.mode = "buzz";
    s.eligible = [...s.finalSeats];
  }
  if (s.roundId === "tiebreak") {
    s.active.settings.mode =
      s.tieIndex === 1 && s.active.fields.some((f) => f.field.type === "number")
        ? "secret"
        : "buzz";
    if (s.active.settings.mode === "secret")
      for (const f of s.active.fields)
        if (f.field.type === "number")
          f.field.steps = [
            {
              condition: { type: "nearest", rank: 1, side: "any" },
              grade: gradePoints(f.settings, "correct").grade,
            },
          ];
    s.eligible = [...s.finalSeats];
  }
  beginContent(s);
}
function startRound(s: QuizorState, index: number, ctx: Ctx) {
  s.roundStartedAt = s.now;
  s.roundOut = [];
  s.roundCorrect = Array(s.seats).fill(0);
  s.round = index;
  const r = s.rules.rounds[index];
  s.roundId = r.id;
  s.title = r.title;
  s.active = null;
  s.eligible = alive(s);
  s.recipientTurn = s.eligible.includes(s.firstSeat)
    ? s.firstSeat
    : (s.eligible[0] ?? 0);
  s.themeOrder = cfgThemes(s, r, ctx);
  s.ready = [];
  s.phase = "intro";
  s.played = [];
  s.presenterAssigned = false;
  s.completedBlockMs = {};
  s.blockIndex = r.intro.length ? 0 : -1;
  s.blockStartedAt = s.now;
  s.blockDeadline = null;
  s.answerOpenedAt = null;
  const cfg = resolveSettings(
    ["quiz", s.rules.defaults],
    [`round:${r.id}`, r.settings],
  ).settings;
  let questions = r.questions.map((q) => q.id);
  if (cfg.shuffleQuestions || r.take) questions = ctx.rng.shuffle(questions);
  s.queue = questions.slice(0, r.take ?? questions.length);
  s.remaining = [...s.queue];
  s.chooser =
    r.firstChooser === "random"
      ? ctx.rng.pick(s.eligible)
      : r.firstChooser === "trailing"
        ? chooseByScore(s, s.eligible)
        : (s.eligible[0] ?? 0);
  s.owner = s.chooser;
  s.roundDeadline = cfg.timers.roundSeconds
    ? s.now + cfg.timers.roundSeconds * 1000
    : null;
  setDeadline(
    s,
    r.intro[0] ? Math.max(0.001, blockDuration(r.intro[0]) / 1000) : 0.001,
  );
  holdIntro(s);
}
function afterIntro(s: QuizorState, ctx: Ctx) {
  const roundSeconds = settings(s).timers.roundSeconds;
  if (s.screen && s.roundDeadline === null && roundSeconds && !s.finalStarted) s.roundDeadline = s.now + roundSeconds * 1000;
  const r = s.rules.rounds[s.round];
  if (r?.format === "board" && !s.finalStarted) {
    s.phase = "board";
    s.active = null;
    s.ready = [];
    setDeadline(s, awaitsPresenterAssignment(s) ? 0 : settings(s).timers.selectionSeconds);
  } else if (s.remaining[0]) beginQuestion(s, s.remaining[0], ctx);
  else endRound(s, ctx);
}
function finalCandidates(s: QuizorState): number[] {
  const f = s.rules.final;
  let seats = alive(s);
  if (f.eligibility === "positive")
    seats = seats.filter((i) => s.players[i].score > 0);
  if (f.eligibility === "threshold")
    seats = seats.filter((i) => s.players[i].score >= f.threshold);
  if (f.eligibility === "top")
    seats = seats
      .sort((a, b) => s.players[b].score - s.players[a].score || a - b)
      .slice(0, f.top);
  if (
    (f.type === "wager" || f.type === "elimination-wager") &&
    f.minimumWager === 0
  )
    seats = seats.filter((i) => s.players[i].score > 0);
  return seats;
}
function startFinal(s: QuizorState, ctx: Ctx) {
  s.roundOut = [];
  if (s.rules.final.type === "none") {
    finish(s, ctx);
    return;
  }
  s.finalStarted = true;
  s.finalSeats = finalCandidates(s);
  if (!s.finalSeats.length) {
    event(s, "Финал пропущен: никто не прошёл");
    finish(s, ctx);
    return;
  }
  s.roundId = "final";
  s.roundStartedAt = s.now;
  s.title = "Финал";
  s.active = null;
  s.eligible = [...s.finalSeats];
  s.finalRemaining = s.rules.final.questions.map((q) => q.id);
  s.queue = [...s.finalRemaining];
  s.played = [];
  s.remaining = [...s.finalRemaining];
  s.finalOrder =
    s.rules.final.banOrder === "turn"
      ? [...s.finalSeats]
      : [...s.finalSeats].sort(
          (a, b) => s.players[a].score - s.players[b].score || a - b,
        );
  if (s.rules.final.type === "duel")
    s.finalSeats = [...s.finalSeats]
      .sort((a, b) => s.players[b].score - s.players[a].score || a - b)
      .slice(0, 2);
  s.owner = s.finalOrder[0];
  s.roundDeadline = null;
  if (
    s.rules.final.type === "elimination-wager" &&
    finalThemes(s).length > s.rules.final.keepThemes
  ) {
    s.phase = "final-ban";
    s.banVotes = {};
    setDeadline(s, settings(s).timers.selectionSeconds);
  } else if (s.remaining[0]) beginQuestion(s, s.remaining[0], ctx);
  else finish(s, ctx);
}
function endRound(s: QuizorState, ctx: Ctx) {
  const hidden = s.history.filter(
    (h) => h.roundId === s.roundId && !h.disclosed,
  );
  if (hidden.length || settings(s).scoreVisibility === "round") {
    for (const h of hidden) h.disclosed = true;
    s.phase = "round-reveal";
    s.active = null;
    s.ready = [];
    setDeadline(
      s,
      settings(s).timers.revealSeconds || (s.presenterAlgorithm ? 0.001 : 0),
    );
    if (holds(s)) s.deadline = null;
    return;
  }
  if (s.finalStarted) {
    finish(s, ctx);
    return;
  }
  const r = s.rules.rounds[s.round];
  if (r.eliminateLast && alive(s).length > 1) {
    const seat = chooseByScore(s, alive(s));
    s.players[seat].out = true;
    event(s, "Выбыл по итогам раунда", seat);
  }
  if (s.round + 1 < s.rules.rounds.length) startRound(s, s.round + 1, ctx);
  else startFinal(s, ctx);
}
function finish(s: QuizorState, ctx: Ctx, tiedSeats?: number[]) {
  let contenders = s.forcedWinner === null ? alive(s) : [s.forcedWinner];
  if (!contenders.length) contenders = s.players.map((_, i) => i);
  const best = Math.max(...contenders.map((i) => s.players[i].score));
  const winners =
    s.forcedWinner === null
      ? (tiedSeats ?? contenders.filter((i) => s.players[i].score === best))
      : [s.forcedWinner];
  if (winners.length > 1 && s.tieIndex < s.rules.tiebreak.length) {
    s.finalStarted = true;
    s.finalSeats = winners;
    s.roundId = "tiebreak";
    s.title = "Тай-брейк";
    s.roundDeadline = null;
    s.owner = winners[0];
    const q = s.rules.tiebreak[s.tieIndex++];
    beginQuestion(s, q.id, ctx);
    return;
  }
  s.phase = "done";
  s.result = {
    winners,
    losers: s.players.flatMap((_, i) => (winners.includes(i) ? [] : [i])),
    draw: winners.length > 1,
    reason: winners.length > 1 ? "shared-victory" : "quiz-complete",
    summary:
      winners.length > 1 ? "равный итоговый счёт" : "набрано больше очков",
  };
  s.deadline = null;
  s.blockDeadline = null;
  s.roundDeadline = null;
  s.buzzDeadline = null;
  s.appeal = null;
  for (const h of s.history) h.disclosed = true;
  event(s, "Квиз завершён");
}
function afterReveal(s: QuizorState, ctx: Ctx) {
  if (s.phase === "round-reveal") {
    if (s.finalStarted) finish(s, ctx);
    else {
      const r = s.rules.rounds[s.round];
      if (r.eliminateLast && alive(s).length > 1)
        s.players[chooseByScore(s, alive(s))].out = true;
      if (s.round + 1 < s.rules.rounds.length) startRound(s, s.round + 1, ctx);
      else startFinal(s, ctx);
    }
    return;
  }
  const last = s.history.at(-1);
  const correct =
    last?.answers
      .filter((a) => a.correct)
      .sort(
        (a, b) =>
          (s.submissions[a.seat]?.submittedAt ?? 0) -
          (s.submissions[b.seat]?.submittedAt ?? 0),
      ) ?? [];
  s.recipientTurn = cycle(
    s.finalStarted ? s.finalSeats : alive(s),
    s.recipientTurn,
  );
  if (s.roundId === "tiebreak") {
    if (correct.length === 1) {
      s.forcedWinner = correct[0].seat;
      finish(s, ctx);
      return;
    }
    if (correct.length) s.finalSeats = correct.map((c) => c.seat);
    finish(s, ctx, s.finalSeats);
    return;
  }
  if (s.finalStarted) {
    const f = s.rules.final;
    if (f.type === "survival") {
      if (correct.length) {
        s.finalSeats = correct.map((a) => a.seat);
        for (const i of alive(s))
          if (!s.finalSeats.includes(i)) s.players[i].out = true;
      }
      if (s.finalSeats.length === 1) {
        s.players[s.finalSeats[0]].score += f.bonus;
        finish(s, ctx);
        return;
      }
    }
    if (f.type === "duel") {
      for (const a of correct) s.players[a.seat].duelWins++;
      let win = s.finalSeats.find((i) => s.players[i].duelWins >= f.wins);
      if (win === undefined && !s.remaining.length) {
        const most = Math.max(
          ...s.finalSeats.map((i) => s.players[i].duelWins),
        );
        const leaders = s.finalSeats.filter(
          (i) => s.players[i].duelWins === most,
        );
        if (leaders.length === 1) win = leaders[0];
      }
      if (win !== undefined) {
        s.players[win].score += f.bonus;
        if (f.directWinner) s.forcedWinner = win;
        finish(s, ctx);
        return;
      }
    }
    if (s.remaining[0]) {
      beginQuestion(s, s.remaining[0], ctx);
      return;
    }
    finish(s, ctx);
    return;
  }
  const r = s.rules.rounds[s.round];
  const seats = alive(s);
  if (r.nextChooser === "trailing") s.chooser = chooseByScore(s, seats);
  else if (r.nextChooser === "turn") s.chooser = cycle(seats, s.chooser);
  else if (correct[0]) s.chooser = correct[0].seat;
  s.owner =
    r.owner === "trailing"
      ? chooseByScore(s, seats)
      : r.owner === "fastest"
        ? (correct[0]?.seat ?? s.owner)
        : cycle(seats, s.owner);
  if (!s.remaining.length) {
    endRound(s, ctx);
    return;
  }
  if (r.format === "board") {
    s.active = null;
    s.phase = "board";
    s.ready = [];
    setDeadline(s, settings(s).timers.selectionSeconds);
  } else beginQuestion(s, s.remaining[0], ctx);
}
function reaggregate(s: QuizorState, seat: number) {
  const sub = s.submissions[seat];
  if (!sub?.grade || !s.active) return;
  const fields = sub.grade.fields;
  const required = fields.filter(
    (f) =>
      s.active!.fields.find((x) => x.field.id === f.fieldId)?.field.required,
  );
  const correct = required.every((f) => f.correct);
  const count = fields.filter((f) => f.correct).length;
  const cfg = settings(s);
  const combined =
    cfg.combine === "sum"
      ? null
      : gradePoints(
          cfg,
          cfg.combine === "all"
            ? correct
              ? "correct"
              : "miss"
            : (cfg.countGrades[String(count)] ??
                (correct ? "correct" : count ? "partial" : "miss")),
        );
  const points = combined?.points ?? fields.reduce((n, f) => n + f.points, 0);
  const grade =
    combined?.grade ??
    (correct
      ? "correct"
      : fields.some((f) => f.grade === "fail")
        ? "fail"
        : points > 0
          ? "partial"
          : fields.every((f) => f.grade === "silence")
            ? "silence"
            : "miss");
  sub.grade = {
    grade,
    label: combined?.label ?? gradePoints(cfg, grade).label,
    points,
    correct: combined?.correct ?? correct,
    doubtful: fields.some((f) => f.doubtful),
    fields,
    explanation: fields.map((f) => f.explanation).join("; "),
    ...(sub.grade.by && { by: sub.grade.by }),
  };
}
function replaceGrade(
  s: QuizorState,
  seat: number,
  gradeId: string,
  fieldId?: string,
  points?: number,
  decision: { by?: Judge; reason?: string } = {},
) {
  const sub = s.submissions[seat];
  if (!sub?.grade || !s.active) return false;
  const cfg = fieldId
    ? s.active.fields.find((f) => f.field.id === fieldId)?.settings
    : settings(s);
  if (!cfg || !cfg.grades.some((g) => g.id === gradePoints(cfg, gradeId).grade))
    return false;
  if (fieldId) {
    const f = sub.grade.fields.find((f) => f.fieldId === fieldId);
    if (!f) return false;
    Object.assign(f, gradePoints(cfg, gradeId, sub.value), {
      doubtful: false,
      explanation: decision.reason || "Решение судьи",
    });
    if (points !== undefined) f.points = points;
    reaggregate(s, seat);
  } else {
    Object.assign(sub.grade, gradePoints(cfg, gradeId, sub.value), {
      doubtful: false,
      explanation: "Решение судьи",
    });
    if (points !== undefined) sub.grade.points = points;
  }
  if (decision.by) sub.grade.by = decision.by;
  s.pending = s.pending.filter(
    (p) => p.seat !== seat || (fieldId !== undefined && p.fieldId !== fieldId),
  );
  return true;
}
function closeQuestion(s: QuizorState, ctx: Ctx, deferScoring = false) {
  if (!s.active) return;
  s.judgingSeat =
    s.answering !== null && s.submissions[s.answering] ? s.answering : null;
  s.judgingAutoFilled = s.eligible.filter((seat) => !s.submissions[seat]);
  s.judgingQuestionDeadline = s.questionDeadline;
  s.judgingBlockDeadline = s.blockDeadline;
  s.phase = "judging";
  s.personalDeadlines = {};
  s.questionDeadline = null;
  s.deadline = null;
  s.blockDeadline = null;
  s.buzzDeadline = null;
  s.answering = null;
  const cfg = settings(s);
  for (const seat of s.eligible) {
    if (!s.submissions[seat]) {
      const draft = cfg.autoSubmit ? s.drafts[seat] : undefined;
      const prior = draft === undefined ? s.rejectedAttempts[seat] : undefined;
      // A rejected try belongs to history; its points are already in retryPenalty.
      s.submissions[seat] = prior?.grade
        ? {
            ...structuredClone(prior),
            grade: { ...structuredClone(prior.grade), points: 0 },
            reviewed: true,
            priorAttemptOnly: true,
          }
        : {
            answers: draft ?? {},
            submittedAt: s.now,
            value: cost(s, seat),
            grade: null,
          };
    }
  }
  const peers = Object.values(s.submissions).map((a) => a.answers);
  for (const seat of s.eligible) {
    const sub = s.submissions[seat];
    if (sub.reviewed) continue;
    const q = structuredClone(s.active);
    q.settings.value = sub.value;
    for (const f of q.fields)
      if (f.field.settings?.value === undefined) f.settings.value = sub.value;
    sub.grade = judgeQuestion(s.screen ? trustExact(q, sub.answers) : q, sub.answers, peers);
    for (const f of q.fields) {
      const judge = f.settings.judge;
      const g = sub.grade.fields.find((g) => g.fieldId === f.field.id)!;
      let human: string | null = null;
      if (judge === "self") human = "self";
      else if (judge === "best") human = "best";
      else if (judge === "vote") human = "vote";
      else if (
        (judge === "presenter" || judge === "assisted") &&
        hasPresenter(s)
      )
        human = "presenter";
      else if (
        (judge === "presenter" || judge === "assisted") &&
        f.field.type === "oral"
      )
        human = s.seats === 1 ? "self" : "vote";
      else if (g.doubtful && f.settings.doubtful === "vote") human = "vote";
      else if (
        g.doubtful &&
        f.settings.doubtful === "presenter" &&
        hasPresenter(s)
      )
        human = "presenter";
      // On a shared screen the AI gets only what needs a reader.
      if (human === "presenter" && s.screen && judge !== "presenter" && isCertain(f, sub.answers[f.field.id])) human = null;
      if (human && Object.keys(sub.answers).length)
        s.pending.push({ seat, fieldId: f.field.id, judge: human });
    }
  }
  if (s.pending.length) {
    if (s.pending.some((p) => p.judge === "presenter")) s.deadline = null;
    else setDeadline(s, cfg.timers.buzzSeconds || 30);
  } else if (!deferScoring) finishScores(s, ctx);
}
function resumeJudgedBuzz(s: QuizorState): boolean {
  const seat = s.judgingSeat;
  if (seat === null) return false;
  const sub = s.submissions[seat];
  s.judgingSeat = null;
  if (!sub?.grade) return false;
  sub.reviewed = true;
  const cfg = settings(s);
  const retry = s.attemptCounts[seat] + 1 < cfg.attempts;
  if (
    cfg.mode !== "buzz" ||
    !cfg.interception ||
    sub.grade.correct ||
    (s.judgingQuestionDeadline !== null &&
      s.now >= s.judgingQuestionDeadline) ||
    (!retry && !connected(s, s.judgingAutoFilled).length)
  )
    return false;
  for (const target of s.judgingAutoFilled) delete s.submissions[target];
  s.attemptCounts[seat]++;
  s.attemptAnswers[seat] ??= [];
  s.attemptAnswers[seat].push(structuredClone(sub.answers));
  if (retry) {
    s.rejectedAttempts[seat] = structuredClone(sub);
    s.retryPenalty[seat] +=
      attemptCost(s, cfg, sub.grade, sub.value);
    delete s.submissions[seat];
    delete s.drafts[seat];
  }
  s.phase =
    s.active && s.blockIndex < s.active.question.blocks.length
      ? "show"
      : "answer";
  s.questionDeadline = s.judgingQuestionDeadline;
  resumeClock(s);
  s.deadline = s.questionDeadline;
  s.blockDeadline =
    s.phase === "show" && s.judgingBlockDeadline !== null
      ? Math.max(s.now + 1, s.judgingBlockDeadline)
      : null;
  s.answering = null;
  s.buzzes = [];
  s.buzzDeadline = null;
  s.pending = [];
  s.judgingAutoFilled = [];
  s.votes = {};
  s.bestVotes = {};
  event(s, "Кнопка открыта для перехвата");
  return true;
}
/** Shared opinions of `poll` fields, with who picked what for showAnswers. */
function pollSummaries(s: QuizorState): { poll?: Record<string, PollSummary> } {
  if (!s.active) return {};
  const out: Record<string, PollSummary> = {};
  for (const { field, settings: fs } of s.active.fields) {
    if (fs.judge !== "poll" || (field.type !== "choice" && field.type !== "order")) continue;
    const seats = Object.entries(s.submissions).map(([seat, sub]) => ({ seat: Number(seat), answer: sub.answers[field.id] }));
    const result = pollResult(field, seats.map((x) => x.answer));
    const picks: Record<string, number[]> = {};
    for (const { seat, answer } of seats) {
      const first = field.type === "choice" ? answer : Array.isArray(answer) ? answer[0] : undefined;
      if (typeof first === "string" && first in result.votes) (picks[first] ??= []).push(seat);
    }
    out[field.id] = { ...result, picks };
  }
  return Object.keys(out).length ? { poll: out } : {};
}
function finishScores(s: QuizorState, ctx: Ctx) {
  if (
    !s.active ||
    s.history.some((h) => h.questionId === s.active!.question.id)
  )
    return;
  if (resumeJudgedBuzz(s)) return;
  const cfg = settings(s);
  const answers = Object.entries(s.submissions)
    .filter(([, sub]) => sub.grade)
    .map(([seat, sub]) => publicAnswer(Number(seat), sub));
  const correct = answers
    .filter((a) => a.correct)
    .sort(
      (a, b) =>
        s.submissions[a.seat].submittedAt - s.submissions[b.seat].submittedAt ||
        a.seat - b.seat,
    );
  for (const answer of answers) {
    const p = s.players[answer.seat];
    const sub = s.submissions[answer.seat];
    let points = mistake(s, answer);
    const special = s.active.question.special?.type;
    const wager = s.bids[answer.seat];
    if (
      wager !== undefined &&
      (special === "auction" ||
        special === "wager" ||
        special === "wager-all" ||
        (s.finalStarted &&
          (s.rules.final.type === "wager" ||
            s.rules.final.type === "elimination-wager")))
    )
      points = answer.correct ? wager : -wager;
    else if (special === "risk-free" && !answer.correct)
      points = Math.max(0, points);
    else if (
      (cfg.mode === "buzz" || (cfg.penalty && s.active.fields.some((f) => f.settings.judge !== "poll"))) &&
      !sub.priorAttemptOnly &&
      !answer.correct &&
      answer.grade !== "silence" &&
      points === 0
    )
      points = 0 - penaltyOf(cfg, sub.value);
    if (answer.correct) {
      p.streak++;
      p.correct++;
      s.roundCorrect[answer.seat]++;
      if (cfg.bonuses.speed === "rank")
        points +=
          cfg.bonuses.rankPoints[
            correct.findIndex((a) => a.seat === answer.seat)
          ] ?? 0;
      if (cfg.bonuses.speed === "linear") {
        const duration = cfg.timers.answerSeconds * 1000 || 30000;
        points += Math.round(
          sub.value *
            cfg.bonuses.speedFraction *
            Math.max(
              0,
              1 -
                (sub.submittedAt -
                  (cfg.pacing === "self"
                    ? (s.personalOpenedAt[answer.seat] ?? sub.submittedAt)
                    : (s.answerOpenedAt ?? sub.submittedAt))) /
                  duration,
            ),
        );
      }
      if (cfg.bonuses.streakEvery && p.streak % cfg.bonuses.streakEvery === 0)
        points =
          Math.round(points * cfg.bonuses.streakMultiplier) +
          cfg.bonuses.streakBonus;
      if (correct.length === 1) points += cfg.bonuses.uniqueBonus;
    } else {
      p.streak = 0;
      if (answer.grade === "partial") p.partial++;
    }
    points += s.retryPenalty[answer.seat];
    const before = p.score;
    p.score = cfg.allowNegative
      ? before + points
      : Math.max(0, before + points);
    answer.points = p.score - before;
    if (sub.grade) sub.grade.points = answer.points;
    if (s.screen) {
      answer.text = answerLine(s.active.fields.map((f) => f.field), answer.answers);
      if (sub.value !== cost(s)) answer.stakes = stakesOf(s.active, sub.value);
    }
  }
  if (correct[0]) s.players[correct[0].seat].fastest++;
  if (!s.finalStarted) {
    const round = s.rules.rounds[s.round];
    if (round.eliminateOnError && correct.length) {
      for (const a of answers)
        if (!a.correct && !s.roundOut.includes(a.seat)) s.roundOut.push(a.seat);
      if (alive(s).length <= round.survivors) s.remaining = [];
    }
    const winners = s.roundCorrect.flatMap((n, i) =>
      round.winsToEnd > 0 && n >= round.winsToEnd ? [i] : [],
    );
    if (winners.length) {
      for (const winner of winners) {
        s.players[winner].score += round.winnerBonus;
        const answer = answers.find((a) => a.seat === winner);
        if (answer) {
          answer.points += round.winnerBonus;
          if (s.submissions[winner].grade)
            s.submissions[winner].grade!.points = answer.points;
        }
      }
      s.remaining = [];
    }
  }
  s.history.push({
    blocks: structuredClone(
      s.active.question.blocks.slice(
        0,
        Math.max(
          0,
          s.blockIndex + 1,
          ...Object.values(s.personalBlocks).map((i) => i + 1),
        ),
      ),
    ),
    fields:
      s.answerOpenedAt === null
        ? []
        : s.active.fields.map((f) => publicField(f.field)),
    questionId: s.active.question.id,
    roundId: s.roundId,
    prompt: s.active.question.prompt,
    reference: s.screen ? screenReference(s.active) : reference(s.active),
    reveal: structuredClone(s.active.question.reveal),
    answers,
    corrections: [],
    disclosed: cfg.reveal === "question",
    ...pollSummaries(s),
    ...(s.screen && { stakes: stakesOf(s.active, cost(s)), solution: solutionOf(s.active) }),
  });
  s.phase = "reveal";
  s.revealStartedAt = s.now;
  s.revealBlockStartedAt = s.now;
  s.revealIndex = 0;
  s.blockDeadline = s.active.question.reveal[0]
    ? s.now + blockDuration(s.active.question.reveal[0])
    : null;
  s.ready = [];
  s.pending = [];
  s.finalRevealIndex = s.finalStarted && !s.screen ? 0 : answers.length;
  setDeadline(
    s,
    cfg.reveal !== "question"
      ? 0.001
      : Math.max(
          cfg.timers.revealSeconds,
          s.active.question.reveal.reduce(
            (n, b) => n + blockDuration(b) / 1000,
            0,
          ),
        ),
  );
  if (cfg.reveal === "question" && (holds(s) || (cfg.advance === "presenter" && hasPresenter(s)))) s.deadline = null;
  else if (cfg.advance === "presenter" && hasPresenter(s)) s.deadline = null;
  else if (s.presenterAlgorithm && s.deadline === null) setDeadline(s, 0.001);
  event(s, "Вопрос завершён");
}
function canAnswer(s: QuizorState, seat: number): boolean {
  if (
    s.personalClosed.includes(seat) ||
    s.paused ||
    (s.phase !== "answer" && s.phase !== "show") ||
    (settings(s).pacing === "self"
      ? s.personalOpenedAt[seat] === undefined
      : s.answerOpenedAt === null) ||
    !s.eligible.includes(seat) ||
    s.players[seat].out ||
    s.roundOut.includes(seat) ||
    !s.players[seat].online
  )
    return false;
  if (settings(s).mode === "buzz") return s.answering === seat;
  return !s.submissions[seat] || (settings(s).editable && !s.submissions[seat].final);
}
/** Without a clock the table must not wait for a buzz that will never come. */
const givesUpBuzz = (s: QuizorState, seat: number) =>
  s.screen !== null && s.answerOpenedAt !== null && (s.phase === "answer" || s.phase === "show") && settings(s).mode === "buzz" &&
  s.answering === null && s.eligible.includes(seat) && !s.submissions[seat] && !s.buzzes.some((b) => b.seat === seat);
function allAnswered(s: QuizorState): boolean {
  const actors = connected(s, s.eligible);
  return actors.length > 0 && actors.every((i) => !!s.submissions[i]);
}
function resolveAppeal(s: QuizorState) {
  const a = s.appeal;
  if (!a) return;
  const votes = Object.values(a.votes);
  const yes = votes.filter(Boolean).length;
  const approved = s.seats === 1 || yes > votes.length / 2;
  if (approved) {
    const h = s.history.find((h) => h.questionId === a.questionId);
    const answer = h?.answers.find((x) => x.seat === a.seat);
    if (answer) {
      s.players[a.seat].score += a.points - answer.points;
      answer.points = a.points;
      h!.corrections.push(
        `Апелляция: ${a.points} вместо ${a.previous}, принято ${yes} из ${votes.length}`,
      );
    }
  }
  event(
    s,
    approved
      ? `Апелляция принята: ${a.points} вместо ${a.previous}`
      : "Апелляция отклонена",
    a.seat,
  );
  s.appeal = null;
}
function settleAuction(s: QuizorState, ctx: Ctx) {
  const candidates = Object.keys(s.bids)
    .map(Number)
    .filter((seat) => !s.passed.includes(seat));
  const winner = candidates.sort(
    (a, b) => s.bids[b] - s.bids[a] || s.players[a].score - s.players[b].score,
  )[0];
  let seat = winner ?? s.owner;
  if (winner !== undefined) {
    const tied = candidates.filter(
      (i) =>
        s.bids[i] === s.bids[winner] &&
        s.players[i].score === s.players[winner].score,
    );
    if (tied.length > 1) seat = ctx.rng.pick(tied);
  } else s.bids[seat] = minimumBid(s);
  s.eligible = [seat];
  s.owner = seat;
  s.bidTurn = null;
  beginContent(s);
}
function minimumBid(s: QuizorState) {
  if (s.active?.question.special?.type === "wager-all") return 0;
  return s.finalStarted
    ? s.rules.final.minimumWager
    : (s.active?.question.special?.minimum ?? cost(s));
}
function maxBid(s: QuizorState, seat: number) {
  if (s.active?.question.special?.type === "wager-all")
    return Math.max(0, s.players[seat].score);
  const min = minimumBid(s);
  if (s.finalStarted) return Math.max(min, s.players[seat].score);
  const prices = s.rules.rounds[s.round]?.values ?? [];
  return s.active?.question.special?.type === "wager"
    ? Math.max(min, s.players[seat].score, ...prices)
    : Math.max(min, s.players[seat].score);
}
function setup(ctx: SetupContext<QuizorRules>): QuizorState {
  const s: QuizorState = {
    rejectedAttempts: {},
    judgingSeat: null,
    judgingAutoFilled: [],
    judgingQuestionDeadline: null,
    heldMs: null,
    judgingBlockDeadline: null,
    personalClosed: [],
    firstSeat: ctx.firstSeat,
    recipientTurn: ctx.firstSeat,
    personalOpenedAt: {},
    personalDeadlines: {},
    personalBlockStartedAt: {},
    completedBlockMs: {},
    roundStartedAt: ctx.now,
    revealStartedAt: null,
    revealBlockStartedAt: null,
    revealIndex: 0,
    roundOut: [],
    roundCorrect: Array(ctx.seats).fill(0),
    optionOrders: {},
    themeOrder: [],
    questionDeadline: null,
    attemptCounts: Array(ctx.seats).fill(0),
    retryPenalty: Array(ctx.seats).fill(0),
    attemptAnswers: {},
    rules: ctx.rules,
    seats: ctx.seats,
    phase: "intro",
    round: 0,
    roundId: "",
    title: "",
    queue: [],
    remaining: [],
    played: [],
    active: null,
    owner: ctx.firstSeat,
    chooser: ctx.firstSeat,
    eligible: [],
    answering: null,
    players: Array.from({ length: ctx.seats }, () => ({
      score: 0,
      out: false,
      online: true,
      streak: 0,
      correct: 0,
      partial: 0,
      fastest: 0,
      duelWins: 0,
      appeals: 0,
    })),
    submissions: {},
    drafts: {},
    ready: [],
    blockIndex: -1,
    personalBlocks: {},
    blockStartedAt: null,
    startedAt: ctx.now,
    answerOpenedAt: null,
    deadline: null,
    blockDeadline: null,
    roundDeadline: null,
    buzzDeadline: null,
    buzzes: [],
    locks: {},
    bids: {},
    passed: [],
    bidTurn: null,
    highBidder: null,
    allIn: false,
    transferTarget: null,
    paused: false,
    pausedAt: null,
    resumeAt: null,
    now: ctx.now,
    presenterOnline: false,
    presenterAlgorithm: false,
    presenterAssigned: false,
    requirePresenterAssignment: false,
    carrySeriesPresence: false,
    appeal: null,
    appealAttempts: [],
    history: [],
    events: [],
    result: null,
    pending: [],
    votes: {},
    bestVotes: {},
    finalStarted: false,
    finalSeats: [],
    finalRemaining: [],
    banVotes: {},
    finalOrder: [],
    finalRevealIndex: 0,
    forcedWinner: null,
    tieIndex: 0,
    screen: null,
    remarks: {},
    undo: null,
    corrections: 0,
  };
  startRound(s, 0, ctx);
  return s;
}
function setupNextRound(previous: QuizorState, ctx: SetupContext<QuizorRules>) {
  const s = setup(ctx);
  s.screen = previous.screen;
  holdIntro(s);
  const carryPresenter = previous.requirePresenterAssignment || previous.presenterAlgorithm;
  if (carryPresenter) {
    s.requirePresenterAssignment = previous.requirePresenterAssignment;
    s.presenterAlgorithm = previous.presenterAlgorithm;
    s.presenterOnline = previous.presenterOnline;
  }
  if (carryPresenter || previous.carrySeriesPresence) {
    s.carrySeriesPresence = true;
    for (const [seat, player] of s.players.entries()) player.online = previous.players[seat].online;
  }
  return s;
}
function nextWakeAt(s: QuizorState): number | null {
  if (s.paused) return s.resumeAt;
  const values = [
    s.deadline,
    s.questionDeadline,
    s.blockDeadline,
    s.roundDeadline,
    s.buzzDeadline,
    s.appeal?.deadline ?? null,
    ...Object.values(s.personalDeadlines),
    ...Object.values(s.locks).filter((at) => at > s.now),
  ].filter((n): n is number => n !== null);
  return values.length ? Math.min(...values) : null;
}
function shiftDeadlines(s: QuizorState, delta: number) {
  for (const key of [
    "deadline",
    "questionDeadline",
    "judgingQuestionDeadline",
    "judgingBlockDeadline",
    "blockDeadline",
    "roundDeadline",
    "buzzDeadline",
    "blockStartedAt",
    "answerOpenedAt",
    "revealStartedAt",
    "revealBlockStartedAt",
  ] as const)
    if (s[key] !== null) s[key]! += delta;
  if (s.roundStartedAt !== undefined) s.roundStartedAt += delta;
  if (s.appeal) s.appeal.deadline += delta;
  for (const map of [
    s.locks,
    s.personalDeadlines,
    s.personalOpenedAt,
    s.personalBlockStartedAt,
  ])
    for (const seat of Object.keys(map)) map[seat] += delta;
  for (const sub of Object.values(s.submissions)) sub.submittedAt += delta;
}
function wake(state: QuizorState, ctx: Ctx): QuizorState {
  const s = copy(state);
  s.now = ctx.now;
  if (s.phase === "done") return s;
  if (s.paused) {
    if (s.resumeAt !== null && s.now >= s.resumeAt) {
      shiftDeadlines(s, s.resumeAt - (s.pausedAt ?? s.resumeAt));
      s.paused = false;
      s.pausedAt = null;
      s.resumeAt = null;
      event(s, "Партия продолжается");
    } else return s;
  }
  if (
    (s.phase === "answer" || s.phase === "show") &&
    settings(s).pacing === "self"
  ) {
    for (const [seat, deadline] of Object.entries(s.personalDeadlines))
      if (s.now >= deadline) {
        if (!s.submissions[seat])
          s.submissions[seat] = {
            answers: settings(s).autoSubmit ? (s.drafts[seat] ?? {}) : {},
            submittedAt: s.now,
            value: cost(s, Number(seat)),
            grade: null,
          };
        delete s.personalDeadlines[seat];
        s.personalClosed.push(Number(seat));
      }
  }
  if (
    (s.phase === "answer" || s.phase === "show") &&
    allAnswered(s) &&
    (!settings(s).editable ||
      (settings(s).pacing === "self" &&
        !Object.keys(s.personalDeadlines).length))
  ) {
    closeQuestion(s, ctx);
    return s;
  }
  if (
    s.questionDeadline !== null &&
    s.now >= s.questionDeadline &&
    (s.phase === "answer" || s.phase === "show")
  ) {
    s.questionDeadline = null;
    closeQuestion(s, ctx);
    return s;
  }
  presenterFallback(s, ctx);
  if (s.appeal && s.now >= s.appeal.deadline) resolveAppeal(s);
  if (s.roundDeadline !== null && s.now >= s.roundDeadline) {
    s.roundDeadline = null;
    s.remaining = [];
    event(s, "Время раунда вышло");
    if (s.phase === "answer" || s.phase === "show" || s.phase === "preload")
      closeQuestion(s, ctx);
    else if (s.phase !== "reveal" && s.phase !== "judging") endRound(s, ctx);
    return s;
  }
  if (s.buzzDeadline !== null && s.now >= s.buzzDeadline) {
    s.buzzDeadline = null;
    const candidates = s.buzzes
      .filter((b) => s.eligible.includes(b.seat) && !s.submissions[b.seat])
      .sort((a, b) => a.reactionMs - b.reactionMs || a.seat - b.seat);
    if (candidates[0]) {
      s.answering = candidates[0].seat;
      holdClock(s);
      setDeadline(s, settings(s).timers.buzzSeconds);
      event(s, "Кнопка получена", s.answering);
    }
    return s;
  }
  if (s.blockDeadline !== null && s.now >= s.blockDeadline) {
    s.blockDeadline = null;
    if (s.phase === "reveal") advanceRevealBlock(s);
    else showNext(s);
  }
  if (s.deadline === null || s.now < s.deadline) return s;
  s.deadline = null;
  if (s.phase === "intro") advanceIntro(s, ctx);
  else if (s.phase === "preload") showNext(s);
  else if (s.phase === "board") {
    if (s.remaining.length) beginQuestion(s, ctx.rng.pick(s.remaining), ctx);
    else endRound(s, ctx);
  } else if (s.phase === "answer" || s.phase === "show") {
    if (settings(s).mode === "buzz" && s.answering !== null) {
      const seat = s.answering;
      s.submissions[seat] = {
        answers: settings(s).autoSubmit ? (s.drafts[seat] ?? {}) : {},
        submittedAt: s.now,
        value: cost(s),
        grade: null,
      };
      s.answering = null;
      if (
        settings(s).interception &&
        s.eligible.some((i) => !s.submissions[i])
      ) {
        resumeClock(s);
        s.deadline = s.screen ? s.questionDeadline : null;
        s.buzzes = [];
        return s;
      }
    }
    closeQuestion(s, ctx);
  } else if (s.phase === "special") {
    const special = s.active?.question.special;
    if (special?.type === "transfer") {
      const target =
        s.transferTarget ??
        (special.allowSelf ? s.owner : cycle(alive(s), s.owner));
      s.eligible = [target];
      if (special.values.length) {
        s.active!.settings.value = special.values[0];
        for (const f of s.active!.fields) f.settings.value = special.values[0];
      }
      beginContent(s);
    } else if (special?.type === "auction") {
      if (special.auction === "open") {
        const seat = s.bidTurn ?? s.owner;
        if (s.highBidder === null) {
          s.bids[seat] = minimumBid(s);
          s.highBidder = seat;
        } else s.passed.push(seat);
        const bidders = s.eligible.filter((i) => !s.passed.includes(i));
        if (bidders.length <= 1 || bidders.every((i) => i === s.highBidder))
          settleAuction(s, ctx);
        else {
          s.bidTurn = cycle(bidders, seat);
          if (s.bidTurn === s.highBidder) s.bidTurn = cycle(bidders, s.bidTurn);
          setDeadline(s, settings(s).timers.wagerSeconds);
        }
      } else settleAuction(s, ctx);
    } else {
      for (const seat of s.eligible)
        if (s.bids[seat] === undefined)
          s.bids[seat] =
            special?.type === "wager"
              ? minimumBid(s)
              : s.finalStarted
                ? s.rules.final.minimumWager
                : 0;
      beginContent(s);
    }
  } else if (s.phase === "judging") {
    resolvePendingVotes(s);
    s.pending = [];
    finishScores(s, ctx);
  } else if (s.phase === "reveal" || s.phase === "round-reveal") {
    if (
      s.phase === "reveal" &&
      s.finalStarted &&
      s.finalRevealIndex < (s.history.at(-1)?.answers.length ?? 0)
    ) {
      s.finalRevealIndex++;
      setDeadline(s, Math.min(3, settings(s).timers.revealSeconds || 3));
    } else afterReveal(s, ctx);
  } else if (s.phase === "final-ban") {
    const available = s.finalRemaining;
    const removed = available[0];
    s.finalRemaining = available.filter(
      (id) => themeOf(s, id) !== themeOf(s, removed),
    );
    s.remaining = [...s.finalRemaining];
    s.banVotes = {};
    s.owner = cycle(s.finalOrder, s.owner);
    if (finalThemes(s).length <= s.rules.final.keepThemes)
      beginQuestion(s, s.remaining[0], ctx);
    else setDeadline(s, settings(s).timers.selectionSeconds);
  }
  return s;
}
function validateAnswers(s: QuizorState, answers: Answers): boolean {
  if (!s.active) return false;
  return Object.keys(answers).every((id) =>
    s.active!.fields.some((f) => f.field.id === id),
  );
}
function applyAction(
  state: QuizorState,
  seat: number,
  raw: QuizorAction,
  ctx: Ctx,
) {
  const parsed = actionSchema.safeParse(raw);
  if (!parsed.success)
    return actionError("invalid_action", "Неизвестное действие Quizor");
  const action = parsed.data;
  if (
    (action.type === "draft" || action.type === "answer") &&
    action.questionId !== undefined &&
    action.questionId !== state.active?.question.id
  )
    return actionError(
      "stale_question",
      "Ответ относится к предыдущему вопросу",
    );
  if (!Number.isInteger(seat) || seat < 0 || seat >= state.seats)
    return actionError("seat", "Место не участвует в партии");
  if (
    action.type === "ready" &&
    ((action.phase !== undefined && action.phase !== state.phase) ||
      (action.questionId !== undefined &&
        action.questionId !== (state.active?.question.id ?? null)))
  )
    return copy(state);
  if (state.phase === "done")
    return actionError("finished", "Партия завершена");
  if (state.paused && action.type !== "appeal-vote")
    return actionError("paused", "Партия на паузе");
  if (action.type !== "appeal-vote" && awaitsPresenterAssignment(state))
    return actionError("assignment_pending", "Ведущий ещё не назначил игрока");
  const s = copy(state);
  s.now = ctx.now;
  const fail = (message = "Сейчас это действие недоступно") =>
    actionError("not_allowed", message);
  const cfg = settings(s);
  if (action.type === "appeal-vote") {
    if (
      !s.appeal ||
      seat === s.appeal.seat ||
      s.appeal.votes[seat] !== undefined
    )
      return fail();
    s.appeal.votes[seat] = action.accept;
    if (
      s.players.every(
        (_, i) => i === s.appeal!.seat || s.appeal!.votes[i] !== undefined,
      )
    )
      resolveAppeal(s);
    return s;
  }
  if (
    s.players[seat].out ||
    s.roundOut.includes(seat) ||
    !s.players[seat].online
  )
    return fail("Выбывший или отключённый игрок не может действовать");
  if (action.type === "appeal") {
    if (
      hasPresenter(s) ||
      s.screen ||
      !cfg.appeals ||
      s.appeal ||
      s.appealAttempts.includes(`${action.questionId}:${action.seat}`) ||
      (cfg.appealLimit > 0 && s.players[seat].appeals >= cfg.appealLimit)
    )
      return fail("Апелляция недоступна");
    const h = s.history.find(
      (h) => h.questionId === action.questionId && h.disclosed,
    );
    const answer = h?.answers.find((a) => a.seat === action.seat);
    if (!answer) return fail("Этот ответ ещё не раскрыт");
    s.appeal = {
      questionId: action.questionId,
      seat: action.seat,
      points: action.points,
      previous: answer.points,
      author: seat,
      comment: action.comment,
      votes: {},
      deadline: s.now + 30000,
    };
    s.appealAttempts.push(`${action.questionId}:${action.seat}`);
    s.players[seat].appeals++;
    event(s, "Подана апелляция", seat);
    if (s.seats === 1) resolveAppeal(s);
    return s;
  }
  if (action.type === "ready") {
    if (!["intro", "preload", "reveal", "round-reveal"].includes(s.phase) || screenLeads(s))
      return fail();
    if (!s.ready.includes(seat)) s.ready.push(seat);
    if (connected(s, alive(s)).every((i) => s.ready.includes(i))) {
      if (s.phase === "intro") advanceIntro(s, ctx);
      else if (s.phase === "preload") showNext(s);
      else if (cfg.advance !== "presenter" || !hasPresenter(s)) {
        s.finalRevealIndex = s.history.at(-1)?.answers.length ?? 0;
        afterReveal(s, ctx);
      }
    }
    return s;
  }
  if (action.type === "select") {
    if (
      s.phase !== "board" ||
      seat !== s.chooser ||
      !s.remaining.includes(action.questionId)
    )
      return fail();
    s.owner = seat;
    beginQuestion(s, action.questionId, ctx);
    return s;
  }
  if (action.type === "next-block") {
    const total = s.active?.question.blocks.length ?? 0;
    if (
      (s.phase !== "show" && s.phase !== "answer") ||
      cfg.pacing !== "self" ||
      !s.eligible.includes(seat) ||
      (s.personalBlocks[seat] ?? s.blockIndex) >= total ||
      s.submissions[seat]
    )
      return fail();
    const previous = s.personalBlocks[seat] ?? s.blockIndex;
    finishBlock(s, String(seat), previous, s.personalBlockStartedAt[seat] ?? s.blockStartedAt);
    s.personalBlocks[seat] = previous + 1;
    s.personalBlockStartedAt[seat] = s.now;
    if (
      s.personalBlocks[seat] >= total ||
      cfg.answerOpen === "first" ||
      (cfg.answerOpen === "block" && s.personalBlocks[seat] >= cfg.openBlock)
    )
      openPersonal(s, seat);
    const indices = connected(s, s.eligible).map(
      (i) => s.personalBlocks[i] ?? s.blockIndex,
    );
    s.blockIndex = indices.length
      ? Math.min(...indices)
      : s.personalBlocks[seat];
    if (s.blockIndex >= total) s.phase = "answer";
    return s;
  }
  if (action.type === "hurry") {
    const remaining = connected(s, s.eligible).filter((i) => !s.submissions[i]);
    if (
      s.screen ||
      !s.submissions[seat] ||
      remaining.length < 1 ||
      remaining.length > 2 ||
      (cfg.pacing === "self"
        ? s.personalOpenedAt[seat] === undefined
        : s.answerOpenedAt === null)
    )
      return fail();
    const at = s.now + cfg.timers.hurrySeconds * 1000;
    if (cfg.pacing === "self")
      for (const target of remaining)
        s.personalDeadlines[target] = Math.min(
          s.personalDeadlines[target] ?? at,
          at,
        );
    else {
      s.deadline = s.deadline === null ? at : Math.min(at, s.deadline);
      s.questionDeadline = s.deadline;
    }
    event(s, "Запущен отсчёт для оставшихся", seat);
    return s;
  }
  if (action.type === "buzz") {
    if (
      cfg.mode !== "buzz" ||
      (s.phase !== "answer" && s.phase !== "show") ||
      !s.eligible.includes(seat) ||
      s.submissions[seat] ||
      s.answering !== null ||
      s.buzzes.some((b) => b.seat === seat)
    )
      return fail();
    if (s.answerOpenedAt === null) {
      s.locks[seat] = s.now + cfg.falseStartSeconds * 1000;
      return s;
    }
    if (
      (s.locks[seat] ?? 0) > s.now ||
      action.reactionMs > s.now - s.answerOpenedAt + 250
    )
      return fail("Невозможное время реакции");
    s.buzzes.push({ seat, reactionMs: action.reactionMs });
    s.buzzDeadline ??= s.now + cfg.buzzWindowMs;
    return s;
  }
  if (action.type === "edit") {
    if (!mayEdit(s, seat)) return fail("Ответ уже нельзя изменить");
    s.drafts[seat] = s.submissions[seat].answers;
    delete s.submissions[seat];
    return s;
  }
  if (action.type === "answer" || action.type === "draft") {
    if (!canAnswer(s, seat) || !validateAnswers(s, action.answers))
      return fail();
    if (s.screen) action.answers = withoutBlanks(s.active!, action.answers);
    if (action.type === "draft") {
      s.drafts[seat] = action.answers;
      return s;
    }
    s.submissions[seat] = {
      answers: action.answers,
      submittedAt: s.now,
      value: cost(s, seat),
      grade: null,
    };
    if (!cfg.editable) delete s.personalDeadlines[seat];
    s.drafts[seat] = action.answers;
    if (cfg.mode === "buzz") {
      const q = structuredClone(s.active!);
      q.settings.value = cost(s);
      const grade = judgeQuestion(
        s.screen ? trustExact(q, action.answers) : q,
        action.answers,
        Object.values(s.submissions).map((x) => x.answers),
      );
      const human = q.fields.some((f) => f.settings.judge !== "algorithm");
      if (
        grade.correct ||
        human ||
        !cfg.interception ||
        s.active?.question.special?.type === "transfer"
      ) {
        closeQuestion(s, ctx);
      } else {
        s.submissions[seat].grade = grade;
        s.attemptCounts[seat]++;
        s.attemptAnswers[seat] ??= [];
        s.attemptAnswers[seat].push(structuredClone(action.answers));
        if (s.attemptCounts[seat] < cfg.attempts) {
          s.rejectedAttempts[seat] = structuredClone(s.submissions[seat]);
          s.retryPenalty[seat] +=
            attemptCost(s, cfg, grade, s.submissions[seat].value);
          delete s.submissions[seat];
          delete s.drafts[seat];
        }
        s.answering = null;
        s.buzzes = [];
        s.buzzDeadline = null;
        resumeClock(s);
        s.deadline = s.questionDeadline;
        if (s.eligible.every((i) => !!s.submissions[i])) closeQuestion(s, ctx);
      }
    } else if (
      allAnswered(s) &&
      (!cfg.editable ||
        (cfg.pacing === "self"
          ? !Object.keys(s.personalDeadlines).length
          : s.questionDeadline === null))
    ) {
      const q = s.active!;
      const candidate = judgeQuestion(
        s.screen ? trustExact(q, action.answers) : q,
        action.answers,
        Object.values(s.submissions).map((x) => x.answers),
      );
      const canIntercept =
        s.eligible.length === 1 &&
        cfg.interception &&
        !candidate.correct &&
        q.fields.every((f) => f.settings.judge === "algorithm") &&
        !q.question.special &&
        alive(s).some((i) => !s.eligible.includes(i));
      if (canIntercept) {
        if (s.screen) s.submissions[seat].final = true;
        s.eligible = alive(s);
        s.active!.settings.mode = cfg.interceptionMode;
        s.answering = null;
        s.buzzes = [];
        s.deadline = null;
        event(s, "Вопрос открыт для перехвата");
      } else closeQuestion(s, ctx);
    }
    return s;
  }
  if (action.type === "pass") {
    if (
      s.phase === "special" &&
      s.active?.question.special?.type === "auction"
    ) {
      if (
        (s.bidTurn !== null && s.bidTurn !== seat) ||
        s.passed.includes(seat) ||
        (s.highBidder === null && seat === s.owner)
      )
        return fail();
      s.passed.push(seat);
      const bidders = s.eligible.filter((i) => !s.passed.includes(i));
      if (s.active.question.special.auction === "sealed") {
        if (connected(s, bidders).every((i) => s.bids[i] !== undefined))
          settleAuction(s, ctx);
        return s;
      }
      if (bidders.length <= 1 || bidders.every((i) => i === s.highBidder))
        settleAuction(s, ctx);
      else {
        s.bidTurn = cycle(bidders, seat);
        if (s.bidTurn === s.highBidder) s.bidTurn = cycle(bidders, s.bidTurn);
        setDeadline(s, cfg.timers.wagerSeconds);
      }
      return s;
    }
    const gaveUp = givesUpBuzz(s, seat);
    if (gaveUp || canAnswer(s, seat)) {
      s.submissions[seat] = {
        answers: {},
        submittedAt: s.now,
        value: cost(s),
        grade: null,
      };
      if (allAnswered(s) || (!gaveUp && cfg.mode !== "secret")) closeQuestion(s, ctx);
      return s;
    }
    return fail();
  }
  if (action.type === "transfer") {
    const spec = s.active?.question.special;
    if (
      s.phase !== "special" ||
      spec?.type !== "transfer" ||
      seat !== s.owner ||
      s.transferTarget !== null ||
      !alive(s).includes(action.seat) ||
      (!spec.allowSelf && action.seat === seat)
    )
      return fail();
    s.transferTarget = action.seat;
    s.eligible = [action.seat];
    if (spec.values.length) {
      setDeadline(s, cfg.timers.wagerSeconds);
    } else beginContent(s);
    return s;
  }
  if (action.type === "bid") {
    if (s.phase !== "special" || !s.eligible.includes(seat)) return fail();
    const spec = s.active?.question.special;
    if (spec?.type === "transfer") {
      if (seat !== s.transferTarget || !spec.values.includes(action.amount))
        return fail();
      s.active!.settings.value = action.amount;
      for (const f of s.active!.fields) f.settings.value = action.amount;
      beginContent(s);
      return s;
    }
    if (spec?.type === "auction") {
      if (s.passed.includes(seat) || (s.bidTurn !== null && s.bidTurn !== seat))
        return fail();
      const min = minimumBid(s),
        max = maxBid(s, seat),
        high = s.highBidder === null ? 0 : s.bids[s.highBidder];
      if (
        action.amount < min ||
        action.amount > max ||
        (action.allIn && action.amount !== max) ||
        (spec.auction === "open" &&
          s.highBidder !== null &&
          (action.amount <= high || (s.allIn && !action.allIn)))
      )
        return fail("Нужно повысить ставку или пасовать");
      s.bids[seat] = action.amount;
      s.highBidder = seat;
      s.allIn = action.allIn ?? false;
      const bidders = s.eligible.filter((i) => !s.passed.includes(i));
      if (spec.auction === "sealed") {
        if (connected(s, bidders).every((i) => s.bids[i] !== undefined))
          settleAuction(s, ctx);
      } else if (bidders.length === 1) settleAuction(s, ctx);
      else {
        s.bidTurn = cycle(bidders, seat);
        setDeadline(s, cfg.timers.wagerSeconds);
      }
      return s;
    }
    const min =
      spec?.type === "wager"
        ? minimumBid(s)
        : s.finalStarted
          ? s.rules.final.minimumWager
          : 0;
    if (
      action.amount < min ||
      action.amount > maxBid(s, seat) ||
      s.bids[seat] !== undefined
    )
      return fail("Ставка вне допустимого диапазона");
    s.bids[seat] = action.amount;
    if (connected(s, s.eligible).every((i) => s.bids[i] !== undefined))
      beginContent(s);
    return s;
  }
  if (action.type === "ban") {
    if (
      s.phase !== "final-ban" ||
      !s.finalSeats.includes(seat) ||
      !s.finalRemaining.includes(action.questionId)
    )
      return fail();
    if (s.rules.final.banOrder === "secret") {
      if (s.banVotes[seat]) return fail();
      s.banVotes[seat] = action.questionId;
      if (!connected(s, s.finalSeats).every((i) => s.banVotes[i])) return s;
      const counts = new Map<string, number>();
      for (const id of Object.values(s.banVotes))
        counts.set(id, (counts.get(id) ?? 0) + 1);
      const max = Math.max(...counts.values());
      const tied = [...counts].filter(([, n]) => n === max).map(([id]) => id);
      action.questionId = ctx.rng.pick(tied);
    } else if (seat !== s.owner) return fail();
    s.finalRemaining = s.finalRemaining.filter(
      (id) => themeOf(s, id) !== themeOf(s, action.questionId),
    );
    s.remaining = [...s.finalRemaining];
    s.banVotes = {};
    s.owner = cycle(s.finalOrder, s.owner);
    if (finalThemes(s).length <= s.rules.final.keepThemes)
      beginQuestion(s, s.remaining[0], ctx);
    else setDeadline(s, cfg.timers.selectionSeconds);
    return s;
  }
  if (action.type === "self-grade") {
    if (
      s.phase !== "judging" ||
      !s.pending.some(
        (p) =>
          p.seat === seat &&
          p.judge === "self" &&
          (!action.fieldId || p.fieldId === action.fieldId),
      )
    )
      return fail();
    const pending = s.pending.filter(
      (p) =>
        p.seat === seat &&
        p.judge === "self" &&
        (!action.fieldId || p.fieldId === action.fieldId),
    );
    for (const p of pending)
      if (!replaceGrade(s, seat, action.grade, p.fieldId))
        return fail("Неизвестная оценка");
    if (!s.pending.length) finishScores(s, ctx);
    return s;
  }
  if (action.type === "vote") {
    if (s.phase !== "judging" || action.seat === seat) return fail();
    const best = s.pending.filter(
      (p) =>
        p.judge === "best" && (!action.fieldId || p.fieldId === action.fieldId),
    );
    if (best.length) {
      const fieldId = action.fieldId ?? best[0].fieldId;
      const key = `${fieldId}:${seat}`;
      if (
        s.bestVotes[key] !== undefined ||
        !best.some((p) => p.seat === action.seat)
      )
        return fail();
      s.bestVotes[key] = action.seat;
      if (
        connected(s, alive(s)).every(
          (i) => s.bestVotes[`${fieldId}:${i}`] !== undefined,
        )
      ) {
        for (const p of [...best].filter((p) => p.fieldId === fieldId)) {
          const count = Object.entries(s.bestVotes).filter(
            ([k, x]) => k.startsWith(`${fieldId}:`) && x === p.seat,
          ).length;
          const value =
            s.active?.fields.find((f) => f.field.id === fieldId)?.settings
              .value ?? cfg.value;
          replaceGrade(
            s,
            p.seat,
            count ? "correct" : "miss",
            p.fieldId,
            count * value,
          );
        }
        if (!s.pending.length) finishScores(s, ctx);
      }
      return s;
    }
    const target = s.pending.find(
      (p) =>
        p.seat === action.seat &&
        p.judge === "vote" &&
        (!action.fieldId || p.fieldId === action.fieldId),
    );
    if (!target) return fail();
    const key = `${target.seat}:${target.fieldId}`;
    s.votes[key] ??= {};
    if (s.votes[key][seat] !== undefined) return fail();
    s.votes[key][seat] = action.accept ?? true;
    const voters = connected(s, alive(s)).filter((i) => i !== action.seat);
    if (voters.every((i) => s.votes[key][i] !== undefined)) {
      const votes = Object.values(s.votes[key]);
      replaceGrade(
        s,
        target.seat,
        votes.filter(Boolean).length > votes.length / 2 ? "correct" : "miss",
        target.fieldId,
      );
      if (!s.pending.length) finishScores(s, ctx);
    }
    return s;
  }
  return fail();
}
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
/** Moves a score by the host's hand and remembers the way back. */
function correct(s: QuizorState, seat: number, points: number, text: string, questionId: string | null = null, before: PublicAnswer | null = null): number {
  const player = s.players[seat], from = player.score;
  player.score = floor(s, from + points);
  const delta = player.score - from;
  s.undo = { id: ++s.corrections, text, seat, delta, questionId, before };
  event(s, `Хозяин: ${text}`, seat);
  return delta;
}
const floor = (s: QuizorState, score: number) => settings(s).allowNegative ? score : Math.max(0, score);
/** Keeps the totals of the evening in step with a changed answer. */
function count(s: QuizorState, answer: PublicAnswer, sign: 1 | -1) {
  if (answer.correct) s.players[answer.seat].correct += sign;
  else if (answer.grade === "partial") s.players[answer.seat].partial += sign;
}
function applyControl(
  state: QuizorState,
  raw: unknown,
  ctx: GameControlContext<QuizorRules>,
) {
  const parsed = controlSchema.safeParse(raw);
  if (!parsed.success)
    return actionError("invalid_control", "Неизвестное управление Quizor");
  const action = parsed.data;
  const s = copy(state);
  s.now = ctx.now;
  const fail = () =>
    actionError("control_forbidden", "Это управление недоступно роли");
  const betweenRounds = ctx.series?.betweenRounds;
  if (
    betweenRounds &&
    (ctx.role !== "system" ||
      (action.type !== "presence" &&
        action.type !== "screen" &&
        action.type !== "presenter-presence" &&
        action.type !== "presenter-algorithm"))
  )
    return fail();
  if (action.type === "presenter-algorithm") {
    if (ctx.role !== "system" || (s.phase === "done" && !betweenRounds)) return fail();
    if (!s.presenterAlgorithm) {
      if (!canRecoverAlgorithm(s, ctx.series))
        return actionError("algorithm_unavailable", "Этот квиз требует ведущего");
      s.presenterAlgorithm = true;
      s.presenterOnline = false;
      event(s, "Квиз продолжает алгоритм");
      presenterFallback(s, ctx);
    }
    return s;
  }
  if (action.type === "presence" || action.type === "presenter-presence") {
    if (ctx.role !== "system") return fail();
    if (action.type === "presence") {
      if (!s.players[action.seat]) return fail();
      s.players[action.seat].online = action.online;
      if (betweenRounds) s.carrySeriesPresence = true;
      if (
        !s.paused &&
        (s.phase === "answer" || s.phase === "show") &&
        allAnswered(s)
      )
        closeQuestion(s, ctx);
    } else if (!s.presenterAlgorithm) {
      if (action.requireAssignment) s.requirePresenterAssignment = true;
      s.presenterOnline = action.online;
      if (s.phase === "board" && awaitsPresenterAssignment(s)) s.deadline = null;
      presenterFallback(s, ctx);
    }
    return s;
  }
  if (action.type === "screen") {
    if (ctx.role !== "system") return fail();
    const first = s.screen === null;
    s.screen = { shared: action.shared, online: action.online };
    if (first && !betweenRounds) holdIntro(s);
    return s;
  }
  if (ctx.role === "system" || s.phase === "done") return fail();
  if (action.type === "pause") {
    if (!s.paused) {
      s.paused = true;
      s.pausedAt = s.now;
      s.resumeAt = null;
      event(s, `Пауза: ${ctx.role === "host" ? "хозяин" : "ведущий"}`);
    }
    return s;
  }
  if (action.type === "resume") {
    if (s.paused && s.resumeAt === null) {
      s.resumeAt = s.now + 3000;
      event(s, "Возобновление через 3 секунды");
    }
    return s;
  }
  if (s.paused) return actionError("paused", "Партия на паузе");
  if (ctx.role === "host") {
    if (!s.screen) { if (action.type !== "close") return fail(); }
    else if (!["close", "next", "skip", "extend-timer", "adjust-score", "regrade", "undo", "screen-ready"].includes(action.type)) return fail();
  }
  if ("step" in action && action.step !== undefined && action.step !== stepOf(s)) return s;
  if (action.type === "screen-ready") {
    if (ctx.role !== "host") return fail();
    if (s.phase === "preload" && s.active?.question.id === action.questionId) showNext(s);
    return s;
  }
  if (action.type === "verdict") {
    const pending = s.pending.filter((p) => p.judge === "presenter");
    if (ctx.role !== "presenter" || s.phase !== "judging" || s.active?.question.id !== action.questionId) return fail();
    const key = ({ seat, fieldId }: { seat: number; fieldId: string }) => JSON.stringify([seat, fieldId]);
    const asked = new Set(pending.map(key)), given = action.grades.map(key);
    const missing = pending.filter((p) => !given.includes(key(p)));
    if (missing.length) return actionError("verdict_incomplete", `Нет решения: ${missing.map((p) => `место ${p.seat}, поле ${p.fieldId}`).join("; ")}`);
    if (given.length !== asked.size || given.some((k) => !asked.has(k))) return actionError("verdict_extra", "Решения нужны ровно по списку pending, по одному на ответ");
    for (const { seat, fieldId, grade, reason } of action.grades) {
      const cfg = s.active.fields.find((f) => f.field.id === fieldId)!.settings;
      if (!cfg.grades.some((g) => g.id === grade)) return actionError("unknown_grade", `Неизвестная оценка ${grade}. Доступны: ${cfg.grades.map((g) => g.id).join(", ")}`);
      replaceGrade(s, seat, grade, fieldId, undefined, { by: "ai", reason });
    }
    for (const seat of new Set(action.grades.map((g) => g.seat)))
      s.submissions[seat].grade!.explanation = [...new Set(action.grades.filter((g) => g.seat === seat && g.reason).map((g) => g.reason))].join("; ");
    afterPresenterGrading(s, ctx);
    // A wrong first answer may open the question to the others: words about it would give the right one away.
    if (action.remark && (s.phase as string) === "reveal") s.remarks[remarkKey(s)] = action.remark;
    return s;
  }
  if (action.type === "remark") {
    const about = s.phase === "intro" ? null : s.phase === "reveal" ? s.active?.question.id : undefined;
    if (ctx.role !== "presenter" || !s.screen || about === undefined || about !== action.questionId) return fail();
    s.remarks[remarkKey(s)] = action.text;
    return s;
  }
  if (action.type === "regrade") {
    const entry = s.history.find((h) => h.questionId === action.questionId && h.disclosed);
    const answer = entry?.answers.find((a) => a.seat === action.seat);
    if (ctx.role !== "host" || !entry?.stakes || !answer) return fail();
    // The same decision again would only take the bonuses away.
    if (decisionOf(answer) === action.grade) return s;
    const cfg = resolveQuestion(s.rules, action.questionId).settings;
    const next = hostGrade(cfg, answer.stakes ?? entry.stakes, action.grade), before = structuredClone(answer);
    // A score that stops at zero moves by less than the decision says: the difference is remembered, or repeated decisions would make points.
    const was = answer.applied ?? answer.points, applied = was + correct(s, action.seat, next.points - was, `${signed(next.points)} вместо ${signed(answer.points)}`, action.questionId, before);
    count(s, before, -1);
    delete answer.applied;
    Object.assign(answer, next, { ...(applied !== next.points && { applied }), by: "host", explanation: "Решение хозяина" });
    count(s, answer, 1);
    return s;
  }
  if (action.type === "undo") {
    const last = s.undo;
    if (ctx.role !== "host" || !last) return fail();
    s.players[last.seat].score = floor(s, s.players[last.seat].score - last.delta);
    if (last.before) {
      const answers = s.history.find((h) => h.questionId === last.questionId)!.answers, i = answers.findIndex((a) => a.seat === last.seat);
      count(s, answers[i], -1);
      answers[i] = last.before;
      count(s, last.before, 1);
    }
    s.undo = null;
    event(s, "Правка отменена", last.seat);
    return s;
  }
  if (action.type === "close") {
    if (!["answer", "show", "preload"].includes(s.phase)) return fail();
    closeQuestion(s, ctx);
    return s;
  }
  if (action.type === "next") {
    if (s.phase === "judging") {
      const pending = s.pending.filter(
        (p) =>
          p.judge === "presenter" &&
          (s.active?.fields.find((f) => f.field.id === p.fieldId)?.settings
            .judge === "assisted" || ctx.role === "host"),
      );
      if (!pending.length) return fail();
      s.pending = s.pending.filter((p) => !pending.includes(p));
      afterPresenterGrading(s, ctx);
      return s;
    }
    if (s.phase === "reveal" || s.phase === "round-reveal") {
      if (
        s.finalStarted &&
        s.finalRevealIndex < (s.history.at(-1)?.answers.length ?? 0)
      )
        s.finalRevealIndex++;
      else afterReveal(s, ctx);
    } else if (s.phase === "intro") afterIntro(s, ctx);
    else if (s.phase === "preload" || s.phase === "show") showNext(s);
    else return fail();
    return s;
  }
  if (action.type === "next-block") {
    if (s.phase === "intro") {
      advanceIntro(s, ctx);
      return s;
    }
    if (s.phase === "reveal") {
      advanceRevealBlock(s);
      return s;
    }
    if (s.phase !== "show" && s.phase !== "preload") return fail();
    showNext(s);
    return s;
  }
  if (action.type === "open") {
    if (s.phase !== "answer" && s.phase !== "show") return fail();
    if (awaitsPresenterAssignment(s)) return fail();
    if (s.phase === "answer" && settings(s).answerOpen === "presenter")
      openForPacing(s);
    else openAnswers(s);
    return s;
  }
  if (action.type === "grade") {
    if (
      !["judging", "reveal"].includes(s.phase) ||
      !replaceGrade(s, action.seat, action.grade, action.fieldId, action.points, s.screen ? { by: "presenter" } : {})
    )
      return fail();
    if (s.phase === "judging") afterPresenterGrading(s, ctx);
    else if (s.phase === "reveal") {
      const h = s.history.at(-1);
      const a = h?.answers.find((a) => a.seat === action.seat);
      if (a) {
        const replacement = publicAnswer(
          action.seat,
          s.submissions[action.seat],
        );
        s.players[action.seat].score += replacement.points - a.points;
        Object.assign(a, replacement);
      }
    }
    return s;
  }
  if (action.type === "adjust-score") {
    if (!s.players[action.seat]) return fail();
    if (ctx.role === "host") {
      correct(s, action.seat, action.delta, `${signed(action.delta)} к счёту`);
      return s;
    }
    s.players[action.seat].score += action.delta;
    event(
      s,
      `Правка счёта: ${action.delta >= 0 ? "+" : ""}${action.delta}${action.reason ? ` (${action.reason})` : ""}`,
      action.seat,
    );
    return s;
  }
  if (action.type === "extend-timer") {
    // The judge is thinking: there is no clock to extend, and a new one would cut them short.
    if (s.screen && s.phase === "judging") return fail();
    if (
      settings(s).pacing === "self" &&
      (s.phase === "answer" || s.phase === "show")
    ) {
      if (action.seconds === 0) s.personalDeadlines = {};
      else
        for (const target of s.eligible)
          if (
            !s.submissions[target] &&
            (s.personalOpenedAt[target] !== undefined ||
              s.personalDeadlines[target] !== undefined)
          )
            s.personalDeadlines[target] = Math.max(
              s.now,
              (s.personalDeadlines[target] ?? s.now) + action.seconds * 1000,
            );
      s.deadline = null;
      s.questionDeadline = null;
      if (action.seconds === 0 && settings(s).editable && allAnswered(s))
        closeQuestion(s, ctx);
      return s;
    }
    s.deadline =
      action.seconds === 0
        ? null
        : Math.max(s.now, (s.deadline ?? s.now) + action.seconds * 1000);
    if (!holdsButton(s) && (s.phase === "answer" || s.phase === "show"))
      s.questionDeadline = s.deadline;
    if (
      action.seconds === 0 &&
      settings(s).editable &&
      allAnswered(s) &&
      (s.phase === "answer" || s.phase === "show")
    )
      closeQuestion(s, ctx);
    return s;
  }
  if (action.type === "skip") {
    if (
      !s.active ||
      s.history.some((h) => h.questionId === s.active!.question.id)
    )
      return fail();
    s.submissions = {};
    s.drafts = {};
    closeQuestion(s, ctx);
    s.pending = [];
    if (s.phase === "judging") finishScores(s, ctx);
    event(s, "Вопрос пропущен");
    return s;
  }
  if (action.type === "award-all") {
    if (
      !s.active ||
      s.history.some((h) => h.questionId === s.active!.question.id)
    )
      return fail();
    if (s.phase !== "judging") closeQuestion(s, ctx, true);
    for (const seat of s.eligible)
      if (!replaceGrade(s, seat, action.grade)) return fail();
    s.judgingSeat = null;
    s.pending = [];
    finishScores(s, ctx);
    return s;
  }
  if (action.type === "finish-round") {
    s.remaining = [];
    s.roundDeadline = null;
    if (
      s.active &&
      ["answer", "show", "preload", "judging", "special"].includes(s.phase)
    )
      closeQuestion(s, ctx);
    else endRound(s, ctx);
    return s;
  }
  if (action.type === "select") {
    if (
      s.phase !== "board" ||
      awaitsPresenterAssignment(s) ||
      !s.remaining.includes(action.questionId)
    )
      return fail();
    beginQuestion(s, action.questionId, ctx);
    return s;
  }
  if (action.type === "assign") {
    if (!s.players[action.seat] || s.players[action.seat].out) return fail();
    const resumeAssignment = awaitsPresenterAssignment(s) ? presenterAssignment(s) : null;
    s.presenterAssigned = true;
    s.owner = action.seat;
    s.chooser = action.seat;
    if (s.active?.settings.recipient === "presenter")
      s.eligible = [action.seat];
    if (resumeAssignment === "chooser") setDeadline(s, settings(s).timers.selectionSeconds);
    else if (resumeAssignment === "recipient") {
      const cfg = settings(s);
      if (
        (s.phase === "answer" && cfg.answerOpen !== "presenter") ||
        (s.phase === "show" &&
          (cfg.answerOpen === "first" || (cfg.answerOpen === "block" && s.blockIndex >= cfg.openBlock)))
      )
        openForPacing(s);
    }
    return s;
  }
  return fail();
}
function publicField(field: Field): PublicField {
  const out: PublicField = {
    id: field.id,
    label: field.label,
    type: field.type,
    required: field.required,
  };
  if (field.type === "text")
    Object.assign(out, {
      multiline: field.multiline,
      maxLength: field.maxLength,
    });
  if (field.type === "number")
    Object.assign(out, {
      min: field.min,
      max: field.max,
      precision: field.precision,
      step: field.step ?? 10 ** -field.precision,
      input: field.input,
      unit: field.unit,
    });
  if (field.type === "choice" || field.type === "multi")
    out.options = field.options.map(({ id, text, asset, media, card }) => ({
      id,
      text,
      ...(asset ? { asset } : {}),
      ...(media ? { media } : {}),
      ...(card ? { card } : {}),
    }));
  if (field.type === "choice" && field.options.some((o) => o.card))
    out.pick = field.input ?? "both";
  if (field.type === "multi") out.maxSelected = field.maxSelected;
  if (field.type === "order") out.items = field.items.map((i) => ({ ...i }));
  if (field.type === "match") {
    out.left = field.left.map((i) => ({ ...i }));
    // Keep media-only labels tied to identity before per-viewer shuffling.
    out.right = field.right.map((item, index) => ({
      ...item,
      text: item.text || `Вариант ${index + 1}`,
    }));
    if (new Set(Object.values(field.correct)).size < field.left.length) out.repeats = true;
  }
  if (field.type === "list") out.maxItems = field.maxItems;
  if (field.type === "point") out.asset = field.asset;
  return out;
}
function legalHints(s: QuizorState, seat: number | null): string[] {
  if (seat === null || s.phase === "done") return [];
  const legal: string[] = [];
  if (s.appeal && seat !== s.appeal.seat && s.appeal.votes[seat] === undefined)
    legal.push("appeal-vote");
  if (
    s.paused ||
    awaitsPresenterAssignment(s) ||
    s.players[seat]?.out ||
    s.roundOut.includes(seat) ||
    !s.players[seat]?.online
  )
    return legal;
  if (
    ["intro", "preload", "reveal", "round-reveal"].includes(s.phase) &&
    !screenLeads(s) &&
    !s.ready.includes(seat)
  )
    legal.push("ready");
  if (s.phase === "board" && seat === s.chooser) legal.push("select");
  if (
    (s.phase === "show" || s.phase === "answer") &&
    settings(s).pacing === "self" &&
    s.eligible.includes(seat) &&
    !s.submissions[seat] &&
    (s.personalBlocks[seat] ?? s.blockIndex) <
      (s.active?.question.blocks.length ?? 0)
  )
    legal.push("next-block");
  if (canAnswer(s, seat)) legal.push("answer", "draft", "pass");
  else if (givesUpBuzz(s, seat)) legal.push("pass");
  if (
    (s.phase === "show" || s.phase === "answer") &&
    settings(s).mode === "buzz" &&
    s.eligible.includes(seat) &&
    !s.submissions[seat] &&
    s.answering === null &&
    !s.buzzes.some((b) => b.seat === seat)
  )
    legal.push("buzz");
  if (
    !s.screen &&
    s.submissions[seat] &&
    ["show", "answer"].includes(s.phase) &&
    connected(s, s.eligible).some((i) => !s.submissions[i]) &&
    connected(s, s.eligible).filter((i) => !s.submissions[i]).length <= 2
  )
    legal.push("hurry");
  if (s.phase === "special") {
    const spec = s.active?.question.special;
    if (
      spec?.type === "transfer" &&
      s.transferTarget === null &&
      seat === s.owner
    )
      legal.push("transfer");
    else if (
      s.eligible.includes(seat) &&
      !s.passed.includes(seat) &&
      s.bids[seat] === undefined &&
      (s.bidTurn === null || s.bidTurn === seat)
    )
      legal.push("bid");
    else if (
      spec?.type === "auction" &&
      s.bidTurn === seat &&
      !s.passed.includes(seat)
    )
      legal.push("bid");
    if (
      spec?.type === "auction" &&
      s.highBidder !== null &&
      (s.bidTurn === null || s.bidTurn === seat) &&
      !s.passed.includes(seat)
    )
      legal.push("pass");
  }
  if (
    s.phase === "final-ban" &&
    s.finalSeats.includes(seat) &&
    (s.rules.final.banOrder === "secret" ? !s.banVotes[seat] : s.owner === seat)
  )
    legal.push("ban");
  if (s.phase === "judging") {
    if (s.pending.some((p) => p.seat === seat && p.judge === "self"))
      legal.push("self-grade");
    if (
      s.pending.some(
        (p) =>
          p.seat !== seat &&
          ((p.judge === "vote" &&
            s.votes[`${p.seat}:${p.fieldId}`]?.[seat] === undefined) ||
            (p.judge === "best" &&
              s.bestVotes[`${p.fieldId}:${seat}`] === undefined)),
      )
    )
      legal.push("vote");
  }
  if (
    !hasPresenter(s) &&
    !s.screen &&
    settings(s).appeals &&
    !s.appeal &&
    s.history.some((h) => h.disclosed)
  )
    legal.push("appeal");
  return legal;
}
function view(s: QuizorState, seat: number | null): QuizorView {
  const cfg = settings(s);
  const personal =
    seat !== null &&
    cfg.pacing === "self" &&
    (s.phase === "show" || s.phase === "answer");
  const blockIndex = personal
    ? (s.personalBlocks[seat] ?? s.blockIndex)
    : s.blockIndex;
  const answerOpen = personal
    ? s.personalOpenedAt[seat] !== undefined
    : s.answerOpenedAt !== null;
  const history = s.history
    .filter((h) => h.disclosed)
    .map((h) => {
      const entry = {
        ...structuredClone(h),
        answers: cfg.showAnswers
          ? h.answers
          : seat === null
            ? []
            : h.answers.filter((a) => a.seat === seat),
      };
      // Who picked what is as private as the answers themselves.
      if (!cfg.showAnswers)
        for (const poll of Object.values(entry.poll ?? {})) delete poll.picks;
      return entry;
    });
  const current = s.history.find(
    (h) => h.questionId === s.active?.question.id && h.disclosed,
  );
  let shown = current?.answers ?? [];
  if (s.finalStarted && s.phase === "reveal")
    shown = [...shown]
      .sort(
        (a, b) => s.finalOrder.indexOf(a.seat) - s.finalOrder.indexOf(b.seat),
      )
      .slice(0, s.finalRevealIndex);
  if (!cfg.showAnswers) shown = shown.filter((a) => a.seat === seat);
  const revealing =
    (s.phase === "reveal" && current !== undefined) || s.phase === "done";
  const open =
    s.phase === "show" ||
    s.phase === "answer" ||
    s.phase === "judging" ||
    revealing;
  let blocks: Block[] = [];
  if (s.phase === "intro")
    blocks = s.rules.rounds[s.round]?.intro.slice(0, s.blockIndex + 1) ?? [];
  else if (open && s.active)
    blocks = s.active.question.blocks.slice(0, Math.max(0, blockIndex + 1));
  const fields =
    open && s.active && answerOpen
      ? s.active.fields.map(({ field }) => orderedField(s, field, seat))
      : [];
  const players = s.players.map((p, i): PublicPlayer => {
    let score: number | null = p.score;
    const undisclosed = s.history
      .filter((h) => !h.disclosed)
      .reduce(
        (sum, h) => sum + (h.answers.find((a) => a.seat === i)?.points ?? 0),
        0,
      );
    score -= undisclosed;
    if (
      s.finalStarted &&
      s.phase === "reveal" &&
      current &&
      !shown.some((a) => a.seat === i)
    )
      score -= current.answers.find((a) => a.seat === i)?.points ?? 0;
    if (
      s.phase !== "done" &&
      ((cfg.scoreVisibility === "own" && i !== seat) ||
        (cfg.scoreVisibility === "final" && !s.finalStarted) ||
        (cfg.scoreVisibility === "round" && s.phase !== "round-reveal"))
    )
      score = null;
    const status: PublicPlayer["status"] =
      p.out || s.roundOut.includes(i)
        ? "out"
        : !p.online
          ? "offline"
          : s.ready.includes(i)
            ? "ready"
            : s.answering === i
              ? "buzzed"
              : s.phase === "board" && s.chooser === i
                ? "choosing"
                : s.phase === "special" && s.eligible.includes(i)
                  ? "bidding"
                  : s.submissions[i]
                    ? "answered"
                    : "thinking";
    return {
      seat: i,
      score,
      out: p.out || s.roundOut.includes(i),
      online: p.online,
      status,
      delta: shown.find((a) => a.seat === i)?.points ?? null,
    };
  });
  const spec = s.active?.question.special;
  const special =
    s.phase === "special" && spec
      ? {
          type: spec.type,
          topic: spec.topic,
          values: spec.values,
          minimum: minimumBid(s),
          auction: spec.auction,
          allowSelf: spec.allowSelf,
        }
      : s.phase === "special" && s.finalStarted
        ? {
            type: "wager-all",
            topic: "Финальная ставка",
            values: [],
            minimum: minimumBid(s),
            auction: "sealed" as const,
            allowSelf: true,
          }
        : null;
  const answerMap =
    seat === null
      ? null
      : (s.drafts[seat] ?? s.submissions[seat]?.answers ?? null);
  const publicHistory = history
    .map((h) => {
      if (h.questionId === current?.questionId && s.phase === "reveal")
        h.reveal = h.reveal.slice(0, s.revealIndex + 1);
      return h;
    })
    .map((h) =>
      s.finalStarted &&
      s.phase === "reveal" &&
      h.questionId === current?.questionId
        ? { ...h, answers: shown }
        : h,
    );
  const judging =
    s.phase === "judging"
      ? s.pending.map((p) => ({
          ...p,
          grades: s.active?.fields
            .find((f) => f.field.id === p.fieldId)
            ?.settings.grades.map((g) => ({ id: g.id, label: g.label })),
        }))
      : [];
  let answerViews = shown;
  if (s.phase === "judging")
    answerViews = Object.entries(s.submissions)
      .filter(
        ([target]) =>
          seat === Number(target) ||
          s.pending.some(
            (p) =>
              p.seat === Number(target) &&
              (p.judge === "vote" || p.judge === "best"),
          ),
      )
      .map(([i, sub]) => ({
        seat: Number(i),
        answers: structuredClone(sub.answers),
        grade: "",
        label: "Ожидает проверки",
        points: 0,
        correct: false,
        explanation: "",
        fields: [],
      }));
  const out: QuizorView = {
    phase: s.phase,
    round: s.round + 1,
    roundId: s.roundId,
    title: s.title,
    questionId: s.active?.question.id ?? null,
    questionNumber: s.played.length,
    questionCount: s.queue.length,
    prompt:
      open &&
      s.active &&
      (s.phase !== "show" || blockIndex >= s.active.question.blocks.length || (s.screen && answerOpen))
        ? s.active.question.prompt
        : "",
    blocks: structuredClone(blocks),
    ...(seat !== null && {
      playedBlockMs: [...(s.completedBlockMs?.[cfg.pacing === "self" && s.phase !== "intro" ? seat : "shared"] ?? [])],
      playedRevealMs: [...(s.completedBlockMs?.reveal ?? [])],
    }),
    blockIndex,
    blockStartedAt: personal
      ? (s.personalBlockStartedAt[seat] ?? s.blockStartedAt)
      : s.blockStartedAt,
    fields,
    players,
    seat,
    canAnswer: seat !== null && canAnswer(s, seat),
    eligible: [...s.eligible],
    owner: s.owner,
    chooser: s.phase === "final-ban" ? s.owner : s.chooser,
    answering: s.answering,
    ownAnswer: structuredClone(answerMap),
    submitted: Object.keys(s.submissions).map(Number),
    answers: answerViews,
    reference: revealing && current ? current.reference : "",
    reveal:
      revealing && current
        ? structuredClone(current.reveal.slice(0, s.revealIndex + 1))
        : [],
    board: boardCells(s),
    themes:
      s.phase === "final-ban"
        ? finalThemes(s).map((id) => ({
            questionId: id,
            theme:
              allQuestions(s.rules).find((q) => q.id === id)?.theme ?? "Тема",
          }))
        : [],
    special,
    bids:
      s.finalStarted && s.phase === "reveal"
        ? Object.fromEntries(
            Object.entries(s.bids).filter(([seat]) =>
              [...(current?.answers ?? [])]
                .sort(
                  (a, b) =>
                    s.finalOrder.indexOf(a.seat) - s.finalOrder.indexOf(b.seat),
                )
                .slice(0, s.finalRevealIndex)
                .some((a) => a.seat === Number(seat)),
            ),
          )
        : spec?.type === "auction" && spec.auction === "open"
          ? { ...s.bids }
          : revealing
            ? { ...s.bids }
            : {},
    ownBid: seat === null ? null : (s.bids[seat] ?? null),
    bidTurn: s.bidTurn,
    deadline: personal
      ? (s.personalDeadlines[seat] ?? null)
      : seat === null &&
          cfg.pacing === "self" &&
          (s.phase === "answer" || s.phase === "show")
        ? Object.values(s.personalDeadlines).length
          ? Math.min(...Object.values(s.personalDeadlines))
          : null
        : s.deadline,
    roundDeadline: s.roundDeadline,
    serverNow: s.now,
    paused: s.paused,
    resumeAt: s.resumeAt,
    presenterOnline: s.presenterOnline,
    appeal: s.appeal ? structuredClone(s.appeal) : null,
    legal: legalHints(s, seat),
    controls:
      s.phase === "done"
        ? []
        : s.paused
          ? ["resume"]
          : [
              "pause",
              ...(["answer", "show", "preload"].includes(s.phase)
                ? ["close"]
                : []),
            ],
    events: structuredClone(s.events),
    history: publicHistory,
    result: s.result,
    grades: cfg.grades.map((g) => ({ id: g.id, label: g.label })),
    judging,
    ready: [...s.ready],
  };
  if (
    s.phase === "judging" &&
    seat !== null &&
    s.pending.some((p) => p.seat === seat && p.judge === "self") &&
    s.active
  )
    out.selfReference = reference(s.active);
  out.revealStartedAt = s.revealStartedAt;
  out.revealBlockStartedAt = s.revealBlockStartedAt;
  out.revealIndex = s.revealIndex;
  out.roundStartedAt = s.roundStartedAt;
  out.roundVisual = s.finalStarted
    ? undefined
    : s.rules.rounds[s.round]?.visual;
  out.answerOpenedAt = personal
    ? (s.personalOpenedAt[seat] ?? null)
    : s.answerOpenedAt;
  out.preload =
    s.phase === "preload" && s.active
      ? mediaRefs(s.active.question.blocks)
      : [];
  const upcoming =
    s.phase === "intro"
      ? (s.rules.rounds[s.round]?.intro.slice(s.blockIndex + 1) ?? [])
      : (s.phase === "preload" || s.phase === "show") && s.active
        ? s.active.question.blocks.slice(Math.max(0, blockIndex + 1))
        : [];
  attachVideo(out, s.rules, upcoming);
  if (s.screen) screenView(s, seat, out, open, current);
  if (s.paused) {
    out.video = null;
    out.videoPreload = [];
    out.preload = [];
    out.prompt = "";
    out.blocks = [];
    out.fields = [];
    out.answers = [];
    out.reference = "";
    out.reveal = [];
    out.history = [];
    out.canAnswer = false;
    delete out.selfReference;
  }
  return out;
}
function overview(s: QuizorState): NonNullable<QuizorView["overview"]> {
  const questions = s.rules.rounds.flatMap((r) => r.questions).map((q) => resolveQuestion(s.rules, q.id));
  const stakes = questions.map((q) => stakesOf(q, q.settings.value)), values = stakes.map((x) => x.value), timed = questions.filter((q) => q.settings.timers.answerSeconds > 0).length;
  return { values: [Math.min(...values), Math.max(...values)], penalty: Math.max(...stakes.map((x) => x.penalty)), time: !timed ? "none" : timed === questions.length ? "all" : "some" };
}
/** What the shared screen and the phones draw on top of the classic view. */
function screenView(s: QuizorState, seat: number | null, out: QuizorView, open: boolean, current: HistoryEntry | undefined) {
  const before = s.rules.rounds.slice(0, s.round), after = s.rules.rounds.slice(s.round + 1), size = (r: Round) => r.take ?? r.questions.length;
  const earlier = before.reduce((n, r) => n + size(r), 0), revealing = s.phase === "reveal" || s.phase === "done";
  out.screen = { ...s.screen! };
  out.step = stepOf(s);
  out.overall = { number: earlier + (s.finalStarted ? s.queue.length : s.played.length), count: earlier + s.queue.length + after.reduce((n, r) => n + size(r), 0) };
  out.stakes = open && s.active ? stakesOf(s.active, cost(s)) : null;
  if (s.active) out.mode = settings(s).mode;
  if (revealing && current?.solution) out.solution = current.solution;
  out.remark = s.remarks[remarkKey(s)] ?? "";
  out.canEdit = seat !== null && mayEdit(s, seat);
  const scoresOpen = out.players.every((p) => p.score !== null);
  out.undo = s.undo && { id: s.undo.id, seat: s.undo.seat, text: scoresOpen ? s.undo.text : "оценка изменена" };
  if (s.phase === "intro") out.overview = overview(s);
  if (scoresOpen && ["intro", "round-reveal", "done"].includes(s.phase)) out.totals = s.players.map(({ correct, fastest }) => ({ correct, fastest }));
  if (s.phase === "judging")
    out.settled = Object.entries(s.submissions).filter(([i, sub]) => sub.grade?.correct && !s.pending.some((p) => p.seat === Number(i))).length;
  if (s.phase !== "done") out.controls = ["pause", ...(["answer", "show", "preload"].includes(s.phase) ? ["close"] : ["next"]), ...(s.active && !revealing ? ["skip"] : []), "adjust-score", "regrade", ...(s.undo ? ["undo"] : [])];
  // Fifty questions go to every phone with every change: the past keeps only its results.
  // A phone beside the screen needs none of it: only the host's page corrects past questions.
  out.events = [];
  out.history = out.history.filter((h) => seat === null || !s.screen!.shared || h.questionId === current?.questionId).map((h) => {
    if (h.questionId === current?.questionId) return h;
    const { solution: _, ...rest } = h;
    return { ...rest, blocks: [], fields: [], reveal: [], answers: h.answers.map((a) => ({ ...a, answers: {}, fields: [], explanation: "" })) };
  });
}
const GRADE_REASON = { type: "string", maxLength: 200, description: "Причина в 2–6 словах, её видят игроки" };
const REMARK = { type: "string", minLength: 1, maxLength: 300, description: "Реплика ведущего на общем экране: одна-две короткие фразы. До 100 знаков печатается крупно, длиннее 200 не нужно. Игроков называй по именам из state.players. Не раскрывай следующие вопросы" };
/** One message of the AI per question: every disputed answer and a remark, or the remark alone. */
function screenTask(s: QuizorState, context: Record<string, unknown>): QuizorView["agentTask"] {
  const { active } = s;
  if (s.phase === "judging" && active) {
    const pending = s.pending.filter((p) => p.judge === "presenter");
    if (!pending.length) return;
    const ids = [...new Set(pending.map((p) => p.fieldId))], grades = [...new Set(ids.flatMap((id) => active.fields.find((f) => f.field.id === id)!.settings.grades.map((g) => g.id)))];
    return {
      key: JSON.stringify([s.startedAt, "verdict", active.question.id, s.attemptCounts]), kind: "grade", actions: [],
      forms: [{ type: "verdict", description: "Реши все ответы из pending сразу. grades содержит каждую пару seat и fieldId ровно один раз", fields: {
        questionId: active.question.id,
        grades: { type: "array", minItems: pending.length, maxItems: pending.length, items: { type: "object", additionalProperties: false, required: ["seat", "fieldId", "grade", "reason"],
          properties: { seat: { type: "integer" }, fieldId: { enum: ids }, grade: { enum: grades }, reason: GRADE_REASON } } },
        remark: REMARK,
      } }],
      context: structuredClone({
        ...context,
        question: { id: active.question.id, prompt: active.question.prompt, reference: reference(active), blocks: active.question.blocks },
        stakes: stakesOf(active, cost(s)),
        fields: ids.map((id) => { const { field, settings: cfg } = active.fields.find((f) => f.field.id === id)!; return { field, grades: cfg.grades, strictness: cfg.strictness }; }),
        pending: pending.map(({ seat, fieldId }) => ({ seat, fieldId, answer: s.submissions[seat]?.answers[fieldId] ?? null })),
      }),
    };
  }
  const about = s.phase === "intro" ? null : s.phase === "reveal" ? active?.question.id : undefined;
  if (about === undefined || s.remarks[remarkKey(s)]) return;
  const entry = about === null ? undefined : s.history.at(-1), note = active?.question.reveal.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(" ");
  return {
    key: JSON.stringify([s.startedAt, "remark", s.roundId, about]), kind: "remark", actions: [],
    forms: [{ type: "remark", description: about === null ? "Поздоровайся и скажи, как будешь судить" : "Прокомментируй ответы игроков. На экране уже видны верный ответ, очки, счёт и note: не пересказывай их, а подметь интересное в ответах. Не обязательно о каждом игроке, шутки и построение фраз не повторяй. Игра не ждёт реплику: хозяин может листнуть раньше", fields: { questionId: about, text: REMARK } }],
    context: structuredClone({
      ...context,
      ...(entry && { reference: entry.reference, ...(note && { note }), answers: entry.answers.map(({ seat, text, points, correct }) => ({ seat, answer: text, points, correct })) }),
      last: about !== null && !s.remaining.length && s.round + 1 >= s.rules.rounds.length,
    }),
  };
}
function presenterTask(s: QuizorState): QuizorView["agentTask"] {
  if (!hasPresenter(s) || s.paused || s.phase === "done") return;
  const active = s.active;
  const cfg = settings(s);
  const question = active && { id: active.question.id, prompt: active.question.prompt };
  const players = s.players.map(({ online, out, score }, seat) => ({
    seat,
    online,
    out: out || s.roundOut.includes(seat),
    score,
  }));
  const context = {
    phase: s.phase,
    roundId: s.roundId,
    title: s.title,
    question,
    players,
  };

  const spoken = s.screen ? screenTask(s, context) : undefined;
  if (spoken?.kind === "grade") return spoken;
  if (!s.screen && s.phase === "judging" && active && question) {
    const pending = s.pending.filter((p) => p.judge === "presenter");
    const target = pending[0];
    if (!target) return;
    const criteria = active.fields.find((f) => f.field.id === target.fieldId);
    if (!criteria) return;
    const submission = s.submissions[target.seat];
    return {
      key: JSON.stringify([
        s.startedAt, "grade", question.id, target.seat, target.fieldId, s.attemptCounts[target.seat],
      ]),
      kind: "grade",
      actions: criteria.settings.grades.map(({ id }) => ({
        type: "grade",
        seat: target.seat,
        fieldId: target.fieldId,
        grade: id,
      })),
      context: structuredClone({
        ...context,
        question: {
          ...question,
          reference: reference(active),
          blocks: active.question.blocks,
        },
        pending: pending.map(({ seat, fieldId }) => ({
          seat,
          fieldId,
          answer: s.submissions[seat]?.answers[fieldId] ?? null,
        })),
        target: {
          seat: target.seat,
          field: criteria.field,
          grades: criteria.settings.grades,
          strictness: criteria.settings.strictness,
          text: criteria.settings.text,
          provisionalGrade: submission?.grade?.fields.find((f) => f.fieldId === target.fieldId),
        },
      }),
    };
  }

  const assignment = presenterAssignment(s);
  const available = assignment ? connected(s, s.finalStarted ? s.finalSeats : alive(s)) : [];
  let actions: QuizorControl[] = [];
  if (assignment && available.length)
    actions = available.map((seat) => ({ type: "assign", seat }));
  else if (s.phase === "show" && cfg.pacing === "presenter" && s.blockDeadline === null)
    actions = [{ type: "next-block" }];
  else if (
    s.phase === "answer" &&
    cfg.answerOpen === "presenter" &&
    (cfg.pacing === "self"
      ? s.eligible.some((seat) => s.personalOpenedAt[seat] === undefined)
      : s.answerOpenedAt === null)
  )
    actions = [{ type: "open" }];
  else if (
    (s.phase === "reveal" || s.phase === "round-reveal") &&
    s.deadline === null && s.blockDeadline === null && !holds(s)
  )
    actions = [{ type: "next" }];
  else if (
    s.phase === "board" &&
    s.deadline === null &&
    (!players[s.chooser]?.online || players[s.chooser].out)
  )
    actions = s.remaining.map((questionId) => ({ type: "select", questionId }));
  if (!actions.length) return spoken;
  return {
    key: JSON.stringify([
      s.startedAt, actions[0].type, s.phase, question?.id ?? s.roundId,
      s.blockIndex, s.revealIndex, s.finalRevealIndex,
    ]),
    kind: "control",
    actions,
    ...(spoken && { forms: spoken.forms }),
    context: structuredClone({
      ...context,
      assignment,
      block: s.phase === "show" ? active?.question.blocks[s.blockIndex] : undefined,
      eligible: s.eligible,
      ...(s.phase === "board" ? { board: boardCells(s) } : {}),
    }),
  };
}
function presenterView(s: QuizorState): QuizorView {
  const out = view(s, null);
  out.bids = { ...s.bids };
  out.presenterNotes =
    s.active?.fields.flatMap((f) => (f.field.notes ? [f.field.notes] : [])) ??
    [];
  if (s.active) {
    out.prompt = s.active.question.prompt;
    out.fields = s.active.fields.map((f) => publicField(f.field));
    out.reference = reference(s.active);
    out.answers = Object.entries(s.submissions).map(([i, sub]) =>
      sub.grade
        ? publicAnswer(Number(i), sub)
        : {
            seat: Number(i),
            answers: sub.answers,
            grade: "",
            label: "Черновик",
            points: 0,
            correct: false,
            explanation: "",
            fields: [],
          },
    );
    for (const [i, answer] of Object.entries(s.drafts))
      if (!s.submissions[i])
        out.answers.push({
          seat: Number(i),
          answers: answer,
          grade: "",
          label: "Черновик",
          points: 0,
          correct: false,
          explanation: "",
          fields: [],
        });
  }
  out.controls =
    s.phase === "done"
      ? []
      : s.paused
        ? ["resume"]
        : [
            "pause",
            "close",
            "next",
            "next-block",
            "open",
            "grade",
            "adjust-score",
            "extend-timer",
            "skip",
            "award-all",
            "finish-round",
            "select",
            "assign",
          ];
  const task = presenterTask(s);
  if (task) out.agentTask = task;
  return out;
}
function exampleAnswer(field: Field): AnswerValue {
  if (field.type === "text") return field.answers[0]?.text ?? "Ответ";
  if (field.type === "number")
    return typeof field.target === "number" ? field.target : field.target.min;
  if (field.type === "choice")
    return (
      field.options.find((o) => o.grade === "correct")?.id ??
      field.options[0].id
    );
  if (field.type === "multi")
    return field.options.filter((o) => o.correct).map((o) => o.id);
  if (field.type === "order") return [...field.correct];
  if (field.type === "match") return { ...field.correct };
  if (field.type === "list")
    return field.items.slice(0, field.maxItems).map((i) => i.answers[0].text);
  if (field.type === "point") return { ...field.target };
  return true;
}
function legalActions(s: QuizorState, seat: number, _ctx: Ctx): QuizorAction[] {
  const hints = legalHints(s, seat);
  const actions: QuizorAction[] = [];
  if (hints.includes("appeal-vote"))
    return [{ type: "appeal-vote", accept: true }];
  if (hints.includes("ready")) actions.push({ type: "ready" });
  if (hints.includes("select"))
    actions.push(
      ...s.remaining.map((questionId) => ({
        type: "select" as const,
        questionId,
      })),
    );
  if (hints.includes("next-block")) actions.push({ type: "next-block" });
  if (hints.includes("answer") && s.active && !s.submissions[seat])
    actions.push({
      type: "answer",
      answers: Object.fromEntries(
        s.active.fields.map((f) => [f.field.id, exampleAnswer(f.field)]),
      ),
    });
  if (
    hints.includes("buzz") &&
    s.answerOpenedAt !== null &&
    (s.locks[seat] ?? 0) <= s.now
  )
    actions.push({
      type: "buzz",
      reactionMs: Math.max(0, s.now - (s.answerOpenedAt ?? s.now)),
    });
  if (hints.includes("transfer"))
    actions.push(
      ...alive(s)
        .filter((i) => s.active?.question.special?.allowSelf || i !== seat)
        .map((target) => ({ type: "transfer" as const, seat: target })),
    );
  if (hints.includes("bid")) {
    if (s.active?.question.special?.type === "transfer")
      actions.push({
        type: "bid",
        amount: s.active.question.special.values[0],
      });
    else {
      let amount =
        s.active?.question.special?.type === "auction" &&
        s.active.question.special.auction === "open"
          ? Math.max(
              minimumBid(s),
              (s.highBidder === null ? -1 : s.bids[s.highBidder]) + 1,
            )
          : s.active?.question.special?.type === "wager" ||
              s.active?.question.special?.type === "auction"
            ? minimumBid(s)
            : 0;
      const allIn =
        s.active?.question.special?.type === "auction" &&
        s.active.question.special.auction === "open" &&
        s.allIn;
      if (allIn) amount = maxBid(s, seat);
      if (
        amount <= maxBid(s, seat) &&
        (!allIn || amount > (s.highBidder === null ? 0 : s.bids[s.highBidder]))
      )
        actions.push({
          type: "bid",
          amount,
          ...(allIn ? { allIn: true } : {}),
        });
    }
  }
  if (hints.includes("pass") && s.phase === "special")
    actions.push({ type: "pass" });
  if (hints.includes("ban"))
    actions.push(
      ...s.finalRemaining.map((questionId) => ({
        type: "ban" as const,
        questionId,
      })),
    );
  if (hints.includes("self-grade")) {
    const p = s.pending.find((p) => p.seat === seat && p.judge === "self")!;
    actions.push({ type: "self-grade", fieldId: p.fieldId, grade: "correct" });
  }
  if (hints.includes("vote")) {
    const p = s.pending.find(
      (p) =>
        p.seat !== seat &&
        ((p.judge === "best" &&
          s.bestVotes[`${p.fieldId}:${seat}`] === undefined) ||
          (p.judge === "vote" &&
            s.votes[`${p.seat}:${p.fieldId}`]?.[seat] === undefined)),
    );
    if (p)
      actions.push({
        type: "vote",
        seat: p.seat,
        fieldId: p.fieldId,
        accept: true,
      });
  }
  return actions;
}
export const quizor = defineGame<
  QuizorRules,
  QuizorVisual,
  QuizorState,
  QuizorAction,
  QuizorView
>({
  id: "quizor",
  version: 1,
  title: "Quizor",
  summary: "Гибкий квиз: тайные ответы, табло, медиа, ставки и финалы",
  kind: "turn",
  info: QUIZOR_INFO,
  tuning: QUIZOR_TUNING,
  promptExamples: QUIZOR_PROMPT_EXAMPLES,
  examplePresetId: "classic",
  summarizeConfig: summarizeQuizorConfig,
  rulesSchema,
  visualSchema,
  actionSchema,
  seats: (rules) => rules.players,
  checkRules,
  checkVisual: checkLook,
  sharedScreen: (config) => config.visual.look !== undefined,
  setup,
  setupNextRound,
  currentSeats: (s) =>
    s.players.flatMap((_, i) => (legalHints(s, i).length || (s.screen && mayEdit(s, i)) ? [i] : [])),
  turnId: (s) =>
    `${s.phase}:${s.active?.question.id ?? s.roundId}:${s.blockIndex}:${s.answering ?? ""}`,
  turnBudgetSeconds: () => 0,
  timeoutPolicy: "skip",
  playerActions: quizorPlayerActions,
  playerView: quizorPlayerView,
  playerGuide: quizorGuide,
  playerState: quizorState,
  playerOutcome: quizorOutcome,
  // The shared screen shortens the past for the wire; an AI player still gets all of it.
  playerHistory: (s, seat) => quizorHistory(view(s.screen ? { ...s, screen: null } : s, seat).history.map((h) => h.fields.length ? h
    // A self-paced question never opens for the whole table, so its public fields come from the closed question itself.
    : { ...h, fields: allQuestions(s.rules).find((q) => q.id === h.questionId)?.fields.map(publicField) ?? [] })),
  preparePlayerAction: prepareQuizorPlayerAction,
  legalActions,
  applyAction,
  applyControl,
  applyIntermissionControl: applyControl,
  presenterView,
  canRecoverAlgorithm,
  nextWakeAt,
  wake,
  roundResult: (s) => s.result,
  view,
  presentRules: (rules) =>
    ({
      players: rules.players,
      presenter: rules.presenter,
      defaults: {},
      rounds: rules.rounds.map((r) => ({
        id: r.id,
        title: r.title,
        format: r.format,
        questions: [],
        questionCount: r.take ?? r.questions.length,
        themes: r.themes,
        values: r.values,
      })),
      final: { type: rules.final.type },
      tiebreak: [],
    }) as unknown as QuizorRules,
  simulationBudget: () => ({ maxTotalActions: 100000, maxDurationMs: 3600000 }),
  guide: QUIZOR_GUIDE,
  ai: [
    {
      role: "presenter",
      description: "Ведёт этапы квиза и оценивает ответы по критериям автора.",
      example: "Создай квиз по аниме 1990-х и веди его со средней строгостью.",
    },
  ],
  presets: PRESETS,
  slots: [
    {
      path: "visual.background",
      title: "Фон сцены",
      accepts: ["asset"],
      advice: "Широкое изображение, 16:9",
    },
    {
      path: "rules.rounds[].questions[].blocks[].asset",
      title: "Медиа вопроса",
      accepts: ["asset"],
      advice: "Картинка, звук или видео из своего пула",
    },
  ],
  themes: THEMES,
  visualCatalog: VISUAL_CATALOG,
  video: quizorVideo,
});
