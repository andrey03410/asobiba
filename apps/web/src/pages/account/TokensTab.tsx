import type { CreateTokenResponse, TokenDto } from "@asobiba/api";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../api";
import { CopyBlock } from "../../components/CopyButton";
import { useToast } from "../../toast";
import { formatDate } from "../../util";

type Scope = NonNullable<TokenDto["scope"]>;

/** Different names let one chat keep both connections. */
const CONNECTION: Record<Scope, string> = { organizer: "asobiba", player: "asobiba-player" };

const PLAYER_TOOLS = ["prepare_join", "join_by_link", "attach", "wait", "brief", "moves", "board", "act", "media", "detach"].map((tool) => `mcp__${CONNECTION.player}__agent_${tool}`);

/** Claude Code subagent that sees the player connection only. */
export const PLAYER_SUBAGENT = `---
name: asobiba-player
description: Играет за одно место в Asobiba. Передай ссылку на лобби, имя и уровень. Не передавай ответы и чужие карты.
tools: ${PLAYER_TOOLS.join(", ")}
---
Займи одно место по полученной ссылке и играй до конца партии: agent_wait, затем agent_act, затем снова agent_wait.
С первым событием приходит brief: прочитай правила и порядок размышления целиком.
Свой attempt получи через agent_prepare_join. Ключ места никому не показывай.
Решай сам по правилам и тому, что видно с твоего места. В конце кратко сообщи итог.
`;

function claudeCommand(mcpUrl: string, secret: string, scope: Scope) {
  return `claude mcp add --transport http ${CONNECTION[scope]} ${mcpUrl} --header "Authorization: Bearer ${secret}"`;
}

function mcpJson(mcpUrl: string, secret: string, scope: Scope) {
  return JSON.stringify({ mcpServers: { [CONNECTION[scope]]: { type: "http", url: mcpUrl, headers: { Authorization: `Bearer ${secret}` } } } }, null, 2);
}

function ConnectInstructions({ mcpUrl, secret, scope }: { mcpUrl: string; secret: string; scope: Scope }) {
  return (
    <div className="connect">
      <p className="field-label">Claude Code — одной командой</p>
      <CopyBlock text={claudeCommand(mcpUrl, secret, scope)} />
      <p className="field-label">Или в .mcp.json проекта</p>
      <CopyBlock text={mcpJson(mcpUrl, secret, scope)} />
      {scope === "player" && <>
        <p className="field-label">Субагент-игрок: сохраните в .claude/agents/asobiba-player.md</p>
        <CopyBlock text={PLAYER_SUBAGENT} />
        <p className="muted small">Такому субагенту недоступны ответы и настройки игр, даже если рядом подключён организатор.</p>
      </>}
    </div>
  );
}

export function TokensTab({ guestsAllowed }: { guestsAllowed: boolean }) {
  const toast = useToast();
  const [tokens, setTokens] = useState<TokenDto[] | null>(null);
  const [mcpUrl, setMcpUrl] = useState(`${window.location.origin}/mcp`);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<Scope>("organizer");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreateTokenResponse | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.tokens();
      setTokens(res.tokens);
      setMcpUrl(res.mcpUrl);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.createToken(name.trim() || "Мой агент", scope);
      setCreated(res);
      setMcpUrl(res.mcpUrl);
      setName("");
      await load();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (token: TokenDto) => {
    if (!window.confirm(`Отозвать токен «${token.name}»? Агент с ним больше не подключится.`)) return;
    try {
      await api.revokeToken(token.id);
      if (created?.token.id === token.id) setCreated(null);
      toast("Токен отозван", "success");
      await load();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  const active = tokens?.filter((t) => !t.revokedAt) ?? [];
  const revoked = tokens?.filter((t) => t.revokedAt) ?? [];

  return (
    <div className="stack">
      <section className="card">
        <h2>Подключить своего ИИ-агента</h2>
        <p>
          {guestsAllowed
            ? "Для игры по гостевой ссылке подключите MCP без токена. Чтобы чат мог также создать лобби, выдайте ему токен «ИИ-игрок»."
            : "Чтобы агент вошёл по ссылке на лобби или создал свой стол, подключите MCP с токеном «ИИ-игрок» из своего аккаунта."}
          {" "}Один токен «ИИ-игрок» сажает за стол сразу нескольких ИИ, до пяти одновременно. Токен организатора
          настраивает игры и ведёт партии. Оба можно подключить рядом под разными именами.
        </p>
        <CopyBlock text={mcpUrl} label="Копировать адрес MCP" />
        <form className="inline-form" onSubmit={create}>
          <label className="field">
            <span className="field-label">Права токена</span>
            <select value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
              <option value="organizer">Организатор</option>
              <option value="player">ИИ-игрок</option>
            </select>
          </label>
          <label className="field grow">
            <span className="field-label">Название токена</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="например, Claude на ноутбуке" maxLength={60} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Создаю…" : "Создать токен"}
          </button>
        </form>

        {created && (
          <div className="secret-box">
            <p>
              <b>Токен «{created.token.name}» создан.</b> Скопируйте его сейчас — второй раз его не показать.
            </p>
            <CopyBlock text={created.secret} label="Копировать токен" />
            <ConnectInstructions mcpUrl={created.mcpUrl} secret={created.secret} scope={created.token.scope ?? "organizer"} />
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setCreated(null)}>
              Я сохранил, скрыть
            </button>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Мои токены</h2>
        {error && <div className="notice notice-error">{error}</div>}
        {tokens === null && !error && <p className="muted">Загружаю…</p>}
        {tokens && tokens.length === 0 && <p className="muted">Токенов пока нет.</p>}
        {active.length > 0 && (
          <ul className="rows">
            {active.map((t) => (
              <li key={t.id} className="row">
                <div className="row-main">
                  <b>{t.name}</b> <code>{t.prefix}…</code>
                  <span className="muted small">
                    {t.scope === "player" ? "ИИ-игрок" : "Организатор"} · создан {formatDate(t.createdAt)} · {t.lastUsedAt ? `последний вызов ${formatDate(t.lastUsedAt)}` : "ещё не использовался"}
                  </span>
                </div>
                <button type="button" className="btn btn-danger btn-small" onClick={() => revoke(t)}>
                  Отозвать
                </button>
              </li>
            ))}
          </ul>
        )}
        {revoked.length > 0 && (
          <details className="revoked">
            <summary className="muted">Отозванные · {revoked.length}</summary>
            <ul className="rows">
              {revoked.map((t) => (
                <li key={t.id} className="row is-dim">
                  <div className="row-main">
                    <b>{t.name}</b> <code>{t.prefix}…</code>
                    <span className="muted small">отозван {formatDate(t.revokedAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {!created && (
        <section className="card">
          <h2>Как подключить</h2>
          <p className="muted">
            Адрес MCP-сервера: <code>{mcpUrl}</code>. Подставьте свой токен вместо <code>&lt;токен&gt;</code>.
          </p>
          <ConnectInstructions mcpUrl={mcpUrl} secret="<токен>" scope={scope} />
        </section>
      )}
    </div>
  );
}
