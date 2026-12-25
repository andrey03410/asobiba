import type { LobbyAgentCommand, LobbyDto, LobbyMemberDto } from "@asobiba/api";
import { type Seat, usesSharedScreen } from "@asobiba/sdk";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiRequestError, api, assetUrl, errorMessage } from "../api";
import { useUser } from "../auth";
import { BotLabel, BotReservation } from "../components/BotSeats";
import { AgentParticipation } from "../components/AgentParticipation";
import { ConfigNameAction } from "../components/ConfigNameAction";
import { ConfigPreview } from "../components/ConfigPreview";
import { CopyButton } from "../components/CopyButton";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { LobbyConfigSpoiler } from "../components/LobbyConfigSpoiler";
import { MatchHud } from "../components/MatchHud";
import { MatchStage } from "../components/MatchStage";
import { SessionActions } from "../components/SessionActions";
import { StatusBadge } from "../components/StatusBadge";
import { GameInformation } from "../components/GameInformation";
import { catalog, gameClient, type WebGameClient } from "../games";
import { useToast } from "../toast";
import { useLobbySocket } from "../useLobbySocket";
import { plural, useTitle } from "../util";

/** The host outside the seats of such a game is the one screen for everybody. */
const hasSharedScreen = (lobby: LobbyDto) => {
  const game = catalog.get(lobby.gameId);
  return game !== undefined && usesSharedScreen(game, lobby.config);
};

function ScreenIcon({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 4.500h18v12H3zM8 20h8" />
    </svg>
  );
}

function byJoin(a: LobbyMemberDto, b: LobbyMemberDto) {
  return a.joinedAt.localeCompare(b.joinedAt);
}

function MemberList({
  lobby,
  client,
  meId,
  onRemoveBot,
}: {
  lobby: LobbyDto;
  client: WebGameClient | undefined;
  meId: string;
  onRemoveBot?: (member: LobbyMemberDto) => void;
}) {
  const players = lobby.members
    .filter((m) => m.role === "player")
    .sort((a, b) => (a.seat ?? 99) - (b.seat ?? 99) || byJoin(a, b));
  const isScreen = (m: LobbyMemberDto) => hasSharedScreen(lobby) && m.role === "spectator" && m.userId === lobby.host.id;
  const screen = lobby.members.find(isScreen);
  const spectators = lobby.members
    .filter((m) => m.role === "spectator" && !isScreen(m))
    .sort(byJoin);
  const presenter = lobby.members.find((m) => m.role === "presenter");
  const free = Math.max(0, lobby.seats - players.length);

  const marks = (m: LobbyMemberDto) => (
    <>
      {m.userId === lobby.host.id && <span className="host-mark">хозяин</span>}
      {m.userId === meId && <span className="me-mark">вы</span>}
    </>
  );

  return (
    <div className="members">
      {presenter && (
        <p>
          <span className="host-mark">Ведущий</span> {presenter.login}
          {marks(presenter)}
        </p>
      )}
      <h3>
        Игроки{" "}
        <span className="muted">
          {players.length}/{lobby.seats}
        </span>
      </h3>
      <ul className="member-list">
        {players.map((m, i) => (
          <li key={m.userId} className="member">
            {m.seat !== null && client ? (
              <span className="member-icon" title={`Место ${m.seat + 1}`}>
                <client.SeatIcon
                  config={lobby.config}
                  seat={m.seat}
                  assetUrl={assetUrl}
                  size={28}
                />
              </span>
            ) : (
              <span
                className="member-order"
                title="Порядок входа: места раздаются по нему"
              >
                {i + 1}
              </span>
            )}
            <div className="member-identity"><span className="member-login">{m.login}</span>
              {m.bot && <BotLabel bot={m.bot} />}
            </div>
            {marks(m)}
            {m.bot && onRemoveBot && <button type="button" className="btn btn-ghost btn-small"
              aria-label={`Освободить место · ${m.login}`} onClick={() => onRemoveBot(m)}>Убрать</button>}
          </li>
        ))}
        {Array.from({ length: free }, (_, k) => (
          <li key={`free${k}`} className="member member-free">
            <span className="member-order">{players.length + k + 1}</span>
            <span className="muted">свободное место</span>
          </li>
        ))}
      </ul>
      {screen && (
        <>
          <h3>Общий экран</h3>
          <ul className="member-list">
            <li className="member">
              <span className="member-order" aria-hidden="true">
                <ScreenIcon size={17} />
              </span>
              <span className="member-login">{screen.login}</span>
              {marks(screen)}
            </li>
          </ul>
        </>
      )}
      {spectators.length > 0 && (
        <>
          <h3>
            Зрители <span className="muted">{spectators.length}</span>
          </h3>
          <ul className="member-list">
            {spectators.map((m) => (
              <li key={m.userId} className="member member-spectator">
                <span className="member-order" aria-hidden="true">
                  見
                </span>
                <span className="member-login">{m.login}</span>
                {marks(m)}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function LobbyPage() {
  const { id = "" } = useParams();
  const user = useUser();
  const toast = useToast();
  const onSocketError = useCallback(
    (_code: string, message: string) => toast(message, "error"),
    [toast],
  );
  const socket = useLobbySocket(id, onSocketError);
  const [lobby, setLobby] = useState<LobbyDto | null>(null);
  const [loadError, setLoadError] = useState<{
    status: number;
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  // The stage hides the lobby while a match runs; after it ends, people go back on their own.
  const [leftStage, setLeftStage] = useState(false);
  const [wantsFullscreen, setWantsFullscreen] = useState(false);

  useTitle(lobby?.name ?? "Лобби");

  useEffect(() => {
    let alive = true;
    setLobby(null);
    setLoadError(null);
    api
      .lobby(id)
      // An initial HTTP snapshot may arrive after a newer socket push or command.
      // It only fills the initial state; it must not return a running match to waiting.
      .then((res) =>
        alive &&
        setLobby((current) => (current?.id === id ? current : res.lobby)),
      )
      .catch(
        (err) =>
          alive &&
          setLoadError({
            status: err instanceof ApiRequestError ? err.status : 0,
            message: errorMessage(err),
          }),
      );
    return () => {
      alive = false;
    };
  }, [id]);

  // The socket pushes the lobby after every change, including other people's.
  useEffect(() => {
    if (socket.lobby?.id === id) setLobby(socket.lobby);
  }, [id, socket.lobby]);

  const lobbyStatus = lobby?.status;
  useEffect(() => {
    if (lobbyStatus === "playing") setLeftStage(false);
  }, [lobbyStatus]);

  const run = async (
    action: () => Promise<{ lobby: LobbyDto }>,
    done?: string,
  ) => {
    setBusy(true);
    try {
      const res = await action();
      // A newer socket push may reach the browser before this command response.
      setLobby((current) => (current === lobby ? res.lobby : current));
      if (done) toast(done, "success");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const seatNames = useMemo(() => {
    const map = new Map<Seat, string>(
      (lobby?.seatNames ?? []).map((name, seat) => [seat, name]),
    );
    for (const m of lobby?.members ?? [])
      if (m.seat !== null && m.role === "player") map.set(m.seat, m.login);
    return map;
  }, [lobby]);
  const seatName = useCallback(
    (seat: Seat) => seatNames.get(seat) ?? `Место ${seat + 1}`,
    [seatNames],
  );

  if (loadError && !lobby) {
    return (
      <div className="page">
        <div className="empty">
          <p className="empty-mark" aria-hidden="true">
            迷
          </p>
          <h1>
            {loadError.status === 404
              ? "Лобби не найдено"
              : "Не удалось открыть лобби"}
          </h1>
          <p className="muted">
            {loadError.status === 404
              ? "Возможно, его закрыли или в ссылке опечатка."
              : loadError.message}
          </p>
          {user.role !== "guest" && (
            <Link to="/" className="btn btn-primary">
              К списку лобби
            </Link>
          )}
        </div>
      </div>
    );
  }
  if (!lobby) return <div className="page-loading">Открываю лобби…</div>;

  const client = gameClient(lobby.gameId);
  const me = lobby.members.find((m) => m.userId === user.id);
  const isHost = lobby.host.id === user.id;
  const players = lobby.members.filter((m) => m.role === "player").length;
  const match = socket.match;
  const mySeat = socket.seat;
  const open = lobby.status === "waiting" || lobby.status === "finished";
  const presenterPolicy =
    lobby.gameId === "quizor"
      ? (lobby.config.rules as { presenter?: string }).presenter
      : "none";
  const aiPresenter = lobby.agent?.role === "presenter" ? lobby.agent : undefined;
  const waitingForAi = aiPresenter !== undefined && aiPresenter.status !== "connected";
  const missingPresenter =
    waitingForAi ||
    (!aiPresenter && presenterPolicy === "required" && !lobby.members.some((m) => m.role === "presenter"));
  const presenterHint = waitingForAi
    ? "Дождитесь, пока подключится ИИ-ведущий."
    : "Для начала квиза назначьте ведущего.";
  const reserved = lobby.members.some((m) => m.bot?.status === "reserved");
  const canStart =
    isHost && open && players >= lobby.minPlayers && !missingPresenter && !reserved;
  const missing = Math.max(0, lobby.minPlayers - players);
  const sharedScreen = hasSharedScreen(lobby);
  const isScreen = isHost && sharedScreen && me?.role === "spectator";
  const link = lobby.url || window.location.href;
  const canDisconnectAgent = isHost && lobby.agent && lobby.status !== "closed" &&
    (open || !aiPresenter || aiPresenter.status === "connected");
  const paused = Boolean(match?.pause);
  const gameClockOffset = socket.clockOffset - (match?.clockShiftMs ?? 0);

  const onAgentAction = (command: LobbyAgentCommand) => {
    void run(() => api.lobbyAgentAction(lobby.id, command));
  };

  const onAction = (action: unknown) => {
    if (!socket.sendAction(action))
      toast("Нет связи с сервером — ход не отправлен", "error");
  };
  const onControl = (action: unknown) => {
    if (!socket.sendControl(action))
      toast("Нет связи с сервером — команда не отправлена", "error");
  };

  const side = (
    <>
      {user.role === "guest" && (
        <section className="card">
          <SessionActions />
        </section>
      )}
      <section className="card">
        <MemberList lobby={lobby} client={client} meId={user.id}
          onRemoveBot={isHost && open ? (member) => {
            if (!busy && window.confirm(`Освободить место игрока «${member.login}»?`))
              void run(() => api.removeBot(lobby.id, member.userId));
          } : undefined} />
        {isHost && open && <BotReservation key={lobby.id} lobbyId={lobby.id} available={players < lobby.seats} />}
        <AgentParticipation lobby={lobby} />
        {lobby.gameId === "quizor" &&
          presenterPolicy !== "none" &&
          !aiPresenter &&
          isHost &&
          open && (
            <label className="sf-field">
              <span>Ведущий</span>
              <select
                disabled={busy}
                value={
                  lobby.members.find((m) => m.role === "presenter")?.userId ??
                  ""
                }
                onChange={(e) => {
                  const id = e.target.value || null;
                  void run(async () => {
                    if (id === user.id && me?.role === "player")
                      await api.joinLobby(lobby.id, "spectator");
                    return api.setPresenter(lobby.id, id);
                  });
                }}
              >
                <option value="">Без ведущего</option>
                {lobby.members
                  .filter((m) => m.role !== "player" || m.userId === user.id)
                  .map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.login}
                      {m.userId === user.id ? " (вы)" : ""}
                    </option>
                  ))}
              </select>
              <small className="muted">
                Ведущий не занимает игровое место. Чтобы назначить другого
                игрока, попросите его перейти в зрители.
              </small>
            </label>
          )}
        <div className="lobby-actions">
          {lobby.status !== "closed" && !me && (
            <>
              {open && players < lobby.seats && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() =>
                    run(() => api.joinLobby(lobby.id, "player"), "Вы в игре")
                  }
                >
                  Играть
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => run(() => api.joinLobby(lobby.id, "spectator"))}
              >
                Смотреть
              </button>
            </>
          )}
          {me?.role === "spectator" && !isScreen && open && players < lobby.seats && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() =>
                run(() => api.joinLobby(lobby.id, "player"), "Вы в игре")
              }
            >
              Стать игроком
            </button>
          )}
          {me?.role === "player" && open && ((isHost && !sharedScreen) || lobby.gameId === "quizor") && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => run(() => api.joinLobby(lobby.id, "spectator"))}
            >
              Стать зрителем
            </button>
          )}
          {isHost && open && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !canStart}
              title={
                canStart
                  ? undefined
                  : reserved ? "Дождитесь подключения приглашённого ИИ или освободите его место."
                    : missingPresenter
                    ? presenterHint
                    : `Нужно ещё ${missing} ${plural(missing, ["игрок", "игрока", "игроков"])}`
              }
              onClick={() => {
                setWantsFullscreen(isScreen);
                void run(() => api.startLobby(lobby.id));
              }}
            >
              {isScreen ? "Начать во весь экран" : lobby.status === "finished" ? "Сыграть ещё" : "Начать"}
            </button>
          )}
          {me && !isHost && lobby.status !== "closed" && (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={
                busy || (me.role !== "spectator" && lobby.status === "playing")
              }
              title={
                me.role !== "spectator" && lobby.status === "playing"
                  ? "Из идущей партии выйти нельзя"
                  : undefined
              }
              onClick={() =>
                run(() => api.leaveLobby(lobby.id), "Вы вышли из лобби")
              }
            >
              Выйти из лобби
            </button>
          )}
          {canDisconnectAgent && (
            <button type="button" className="btn" disabled={busy} onClick={() => onAgentAction({ action: "disconnect" })}>
              Отключить ИИ
            </button>
          )}
          {isHost && lobby.status !== "closed" && (
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Закрыть лобби? Партия прервётся, а лобби пропадёт из списка.",
                  )
                )
                  void run(() => api.closeLobby(lobby.id), "Лобби закрыто");
              }}
            >
              Закрыть лобби
            </button>
          )}
        </div>
        {isHost && open && !canStart && missing > 0 && (
          <p className="muted small">
            Начать можно, когда наберётся {lobby.minPlayers}{" "}
            {plural(lobby.minPlayers, ["игрок", "игрока", "игроков"])}.
          </p>
        )}
        {isHost && open && missingPresenter && (
          <p className="muted small">{presenterHint}</p>
        )}
      </section>

      <section className="card">
        <GameInformation information={lobby.information} />
        <div className="row-actions lobby-config-actions">
          <Link to={`/games/${encodeURIComponent(lobby.gameId)}`} state={{ fromLobbyId: lobby.id }} className="btn">
            Что можно настроить
          </Link>
          {isHost && user.role !== "guest" && (
            <ConfigNameAction
              label="Сохранить конфиг"
              initialName={lobby.config.title}
              submit={(name) => api.saveLobbyConfig(lobby.id, name)}
            />
          )}
        </div>
        {isHost && lobby.createdByAgent && <LobbyConfigSpoiler key={lobby.id} lobbyId={lobby.id} />}
      </section>
    </>
  );

  if (
    match &&
    client &&
    lobby.status !== "closed" &&
    !(lobby.status === "finished" && leftStage) &&
    (lobby.status === "playing" || lobby.status === "finished")
  ) {
    return (
      <MatchStage
        lobby={lobby}
        match={match}
        config={lobby.config}
        client={client}
        mySeat={mySeat}
        seatName={seatName}
        clockOffset={socket.clockOffset}
        online={socket.status === "open"}
        onAction={mySeat !== null ? onAction : undefined}
        onControl={socket.controlRole ? onControl : undefined}
        controlRole={socket.controlRole}
        onPauseChange={isHost && lobby.status === "playing"
          ? (paused) => void run(() => api.setLobbyPaused(lobby.id, paused))
          : undefined}
        onAgentAction={isHost && lobby.status === "playing" ? onAgentAction : undefined}
        onPlayAgain={
          canStart && lobby.status === "finished"
            ? () => void run(() => api.startLobby(lobby.id))
            : undefined
        }
        onLeave={() => {
          setWantsFullscreen(false);
          setLeftStage(true);
        }}
        enterFullscreen={wantsFullscreen}
        busy={busy}
        information={<GameInformation information={lobby.information} />}
        drawer={
          <div className="stage-drawer-body">
            <CopyButton
              text={link}
              label="Скопировать ссылку"
              className="btn"
              toast="Ссылка на лобби скопирована — отправьте её друзьям"
            />
            {side}
          </div>
        }
      />
    );
  }

  return (
    <div className="page page-wide">
      <div className="page-head">
        <div>
          <div className="lobby-title-row">
            <h1>{lobby.name}</h1>
            <StatusBadge status={lobby.status} />
            {socket.status !== "open" && (
              <span className="badge badge-offline">
                {socket.status === "connecting"
                  ? "подключаюсь…"
                  : "нет связи, переподключаюсь…"}
              </span>
            )}
          </div>
          <p className="muted">
            {lobby.gameTitle} · {lobby.config.title} · хозяин {lobby.host.login}
            {(lobby.config.rules as { video?: unknown } | undefined)?.video ? <> · <span className="badge" title="Сцены роликов douga">видео</span></> : null}
          </p>
        </div>
        <CopyButton
          text={link}
          label="Скопировать ссылку"
          className="btn"
          toast="Ссылка на лобби скопирована — отправьте её друзьям"
        />
      </div>

      {lobby.status === "closed" && (
        <div className="notice">
          Хозяин закрыл это лобби. Партии здесь больше не будет.
        </div>
      )}

      {isHost && sharedScreen && open && (
        <section className="card screen-role">
          <ScreenIcon size={64} />
          <div>
            <h2>{isScreen ? "Это окно — общий экран" : "Вы играете с этого устройства"}</h2>
            <p className="muted">
              {isScreen
                ? "Игра идёт здесь, телефоны отвечают. Управление спрятано: клавиша M или кнопка в правом нижнем углу, когда двигается мышь."
                : "Партия ждёт и вашего ответа, всё видно у каждого. Если играете с телефонов, сделайте это окно общим экраном."}
            </p>
            <button
              type="button"
              className="btn"
              disabled={busy || (isScreen && players >= lobby.seats)}
              title={isScreen && players >= lobby.seats ? "Все места заняты" : undefined}
              onClick={() => run(() => api.joinLobby(lobby.id, isScreen ? "player" : "spectator"))}
            >
              {isScreen ? "Играть с этого аккаунта" : "Сделать общим экраном"}
            </button>
          </div>
        </section>
      )}

      <div className="lobby-grid-layout">
        <section className="lobby-board">
          {match && client ? (
            <>
              <MatchHud
                match={match}
                config={lobby.config}
                client={client}
                mySeat={mySeat}
                seatName={seatName}
                clockOffset={gameClockOffset}
              />
              <ErrorBoundary resetKey={match}>
                <div
                  className={`board-frame${lobby.gameId === "jinchi" ? " board-frame-jinchi" : ""}${mySeat === null ? " is-spectator" : ""}`}
                >
                  <client.Board
                    lobbyId={lobby.id}
                    match={match}
                    config={lobby.config}
                    seat={mySeat}
                    assetUrl={assetUrl}
                    onAction={!paused && mySeat !== null ? onAction : undefined}
                    onControl={!paused && socket.controlRole ? onControl : undefined}
                    controlRole={socket.controlRole}
                    connected={socket.status === "open"}
                    playerNames={Array.from({ length: match.seats }, (_, i) =>
                      seatName(i),
                    )}
                    clockOffset={gameClockOffset}
                  />
                </div>
              </ErrorBoundary>
              {mySeat === null && (
                <p className="muted small center">
                  Вы смотрите партию как зритель.
                </p>
              )}
            </>
          ) : client ? (
            <div className="waiting-board">
              <p className="waiting-note">
                {lobby.status === "closed"
                  ? "Лобби закрыто."
                  : missing > 0
                    ? `Ждём ${missing} ${plural(missing, ["игрока", "игроков", "игроков"])}, потом хозяин начнёт партию.`
                    : reserved ? "Ждём подключения приглашённого ИИ."
                    : waitingForAi
                      ? "Ждём ИИ-ведущего."
                      : isHost
                        ? "Все в сборе — можно начинать."
                        : "Все в сборе — ждём, когда хозяин начнёт."}
              </p>
              <ConfigPreview config={lobby.config} moment="start" seed={1} />
            </div>
          ) : (
            <div className="notice">
              Сайт пока не умеет рисовать игру «{lobby.gameTitle}».
            </div>
          )}
        </section>

        <aside className="lobby-side">{side}</aside>
      </div>
    </div>
  );
}
