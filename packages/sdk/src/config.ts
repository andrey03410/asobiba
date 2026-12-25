import { z } from "zod";
import type { AnyGame, ConfigPreset } from "./game";
import { type ConfigIssue, hasErrors, issuesFromZod, prefixIssues } from "./issues";
import type { VideoSnapshotSummary } from "./video";
import { ASSET_ID, type SeriesSettings, seriesSchema, type TimerSettings, timerSchema } from "./schema";
import { describeConfig, type AuthorInformation, type ConfigSummary } from "./info";

export const SDK_VERSION = 1;

export interface ConfigDocument<R = unknown, V = unknown> {
  sdk: typeof SDK_VERSION;
  game: string;
  gameVersion: number;
  title: string;
  info?: AuthorInformation;
  rules: R;
  series: SeriesSettings;
  timer: TimerSettings;
  visual: V;
}

export interface GameCatalog {
  get(id: string): AnyGame | undefined;
  list(): AnyGame[];
}

export function createCatalog(games: readonly AnyGame[]): GameCatalog {
  for (const game of games) {
    for (const part of ["playerActions", "playerGuide", "playerState", "playerOutcome"] as const) {
      if (typeof game[part] !== "function") throw new Error(`createCatalog: ${game.id} must define ${part}`);
    }
  }
  const map = new Map(games.map((g) => [g.id, g]));
  if (map.size !== games.length) throw new Error("createCatalog: duplicate game id");
  return { get: (id) => map.get(id), list: () => [...map.values()] };
}

/** Zod schema of a whole config document for one game. */
export function documentSchema(game: AnyGame) {
  return z
    .strictObject({
      sdk: z.literal(SDK_VERSION).meta({ description: "Версия формата конфига SDK" }),
      game: z.literal(game.id).meta({ description: "id игры" }),
      gameVersion: z.literal(game.version).meta({ description: "Версия схемы игры" }),
      title: z.string().trim().min(1).max(80).default(game.title).meta({ description: "Название конфига, видно в лобби" }),
      info: z.strictObject({
        title: z.string().trim().max(80).optional().meta({ title: "Заголовок вступления", description: "Необязательный авторский заголовок, до 80 символов" }),
        text: z.string().trim().max(2000).optional().meta({ title: "Текст вступления", description: "Обычный текст с абзацами, до 2000 символов. Не меняет системные правила" }),
      }).optional().meta({ title: "Вступление автора", description: "Необязательное обращение к друзьям. Обычный текст без вставок и медиа" }),
      rules: game.rulesSchema,
      series: game.seriesSchema ?? seriesSchema,
      timer: timerSchema,
      visual: game.visualSchema,
    })
    .meta({ description: `Конфиг игры «${game.title}»` });
}

export type ValidationResult =
  | { ok: true; config: ConfigDocument; issues: ConfigIssue[]; summary: ConfigSummary }
  | { ok: false; issues: ConfigIssue[] };

function issue(path: string, code: string, message: string, hint?: string): ConfigIssue {
  return { path, code, message, hint, severity: "error" };
}

/**
 * Validates a config document: game and versions, then each section with
 * defaults, then the game's cross-field checks. Returns the normalized document
 * or issues with paths and hints.
 */
export interface ValidateOptions {
  /**
   * Summaries of the Douga snapshots the config uses (task 07). When given, the game
   * checks its video references; a missing summary is `video_snapshot`.
   */
  videoSnapshots?: Record<string, VideoSnapshotSummary>;
}

export function validateConfig(catalog: GameCatalog, input: unknown, options: ValidateOptions = {}): ValidationResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, issues: [issue("", "invalid_type", "Конфиг должен быть JSON-объектом", "Начните с пресета из game_capabilities")] };
  }
  const raw = input as Record<string, unknown>;
  const gameId = raw.game;
  const game = typeof gameId === "string" ? catalog.get(gameId) : undefined;
  if (!game) {
    const ids = catalog.list().map((g) => g.id).join(", ");
    return { ok: false, issues: [issue("game", "unknown_game", `Неизвестная игра: ${JSON.stringify(gameId)}`, `Доступные игры: ${ids}`)] };
  }
  if (raw.sdk !== SDK_VERSION) {
    return { ok: false, issues: [issue("sdk", "sdk_version", `Нужен sdk: ${SDK_VERSION}`, "Возьмите свежий пресет из game_capabilities")] };
  }
  if (raw.gameVersion !== game.version) {
    return {
      ok: false,
      issues: [
        issue(
          "gameVersion",
          "game_version",
          `Схема игры «${game.title}» сейчас версии ${game.version}, а в конфиге ${JSON.stringify(raw.gameVersion)}`,
          "Перечитайте game_capabilities и пересоберите конфиг по актуальной схеме",
        ),
      ],
    };
  }
  const parsed = documentSchema(game).safeParse(input);
  if (!parsed.success) return { ok: false, issues: issuesFromZod(parsed.error) };
  const config = parsed.data as ConfigDocument;

  const issues: ConfigIssue[] = [];
  if (game.checkRules) issues.push(...prefixIssues(game.checkRules(config.rules), "rules"));
  if (game.checkVisual) issues.push(...prefixIssues(game.checkVisual(config.visual, config.rules), "visual"));
  if (game.video && options.videoSnapshots) {
    for (const id of game.video.configSnapshots(config))
      if (!options.videoSnapshots[id])
        issues.push(issue("rules.video.snapshot", "video_snapshot", `Нет снимка ${id}`, "Импортируйте ролик через video_snapshot_import и возьмите id из video_snapshot_list"));
    if (!hasErrors(issues) && game.video.checkVideo) issues.push(...game.video.checkVideo(config, options.videoSnapshots));
  }
  if (game.kind === "realtime" && config.timer.turnSeconds > 0) {
    issues.push(issue("timer.turnSeconds", "timer_realtime", "Таймер хода есть только у пошаговых игр", "Поставьте 0"));
  }
  if (hasErrors(issues)) return { ok: false, issues };
  return { ok: true, config, issues, summary: describeConfig(game, config).summary };
}

/** Full normalized document for a preset (or schema defaults when no preset is given). */
export function presetDocument(game: AnyGame, preset?: ConfigPreset): ConfigDocument {
  const input = {
    sdk: SDK_VERSION,
    game: game.id,
    gameVersion: game.version,
    title: preset?.config.title ?? preset?.title ?? game.title,
    ...(preset?.config.info ? { info: preset.config.info } : {}),
    rules: preset?.config.rules ?? {},
    series: preset?.config.series ?? {},
    timer: preset?.config.timer ?? {},
    visual: preset?.config.visual ?? {},
  };
  return documentSchema(game).parse(input) as ConfigDocument;
}

export interface AssetRef {
  path: string;
  assetId: string;
}

/** Every media reference in visuals and rules. The server checks ownership. */
export function collectAssetRefs(config: Pick<ConfigDocument, "visual"> & Partial<Pick<ConfigDocument, "rules">>): AssetRef[] {
  const out: AssetRef[] = [];
  const walk = (value: unknown, path: string) => {
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else if (typeof value === "object" && value !== null) {
      for (const [key, v] of Object.entries(value)) {
        const next = `${path}.${key}`;
        if (key === "asset" && typeof v === "string" && ASSET_ID.test(v)) out.push({ path: next, assetId: v });
        else walk(v, next);
      }
    }
  };
  walk(config.visual, "visual");
  if (config.rules !== undefined) walk(config.rules, "rules");
  return out;
}
