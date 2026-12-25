import type { BoardProps } from "@asobiba/sdk";
import { useEffect, useRef, useState } from "react";
import { isComplete, type Choice } from "../choices";
import type { SortingAction, SortingView } from "../game";
import type { SortingRules } from "../rules";
import { clock, seconds, useNow, useReveal } from "./clock";
import { nextRound, useHost } from "./host";
import { PhoneMenu, UndoToast } from "./Menu";
import { Backdrop, parseVisual, Root, useAwake } from "./parts";
import { LineChoose, PickChoose, SortChoose, type ChooseProps } from "./PhoneChoose";
import { FinaleView } from "./Results";
import { PhoneReview, RevealBody, revealTitle, reviewTitle } from "./rounds";
import { stampOf } from "./Screen";

export function Phone(props: BoardProps) {
  const { match, config, seat, assetUrl, onAction, playerNames, clockOffset = 0, connected = true, fullscreen, stageMenu } = props;
  const view = match.game as SortingView, visual = parseVisual(config.visual), { tempo } = config.rules as SortingRules, names = view.players.map((p) => playerNames?.[p.seat] ?? `Игрок ${p.seat + 1}`), me = view.players.find((p) => p.seat === seat);
  const host = useHost(props), { isHost, paused } = host, now = useNow(match, clockOffset, view.phase === "countdown" || view.choiceEndsAt !== null || (isHost && view.undo !== null), 200), { stage } = useReveal(match, tempo, clockOffset);
  const [draft, setDraft] = useState<Choice | null>(null), [sheet, setSheet] = useState(false), scroll = useRef<HTMLDivElement>(null);
  useAwake(match.phase !== "finished" && !paused);
  const server = JSON.stringify(view.mine);
  // Fast taps wait for the answer to the last of them: the reply to the first must not undo the second.
  useEffect(() => setDraft((d) => d && JSON.stringify(d) === server ? null : d), [server]);
  useEffect(() => setDraft(null), [view.step, connected]);
  // A refused tap gets no new view, so it expires by itself.
  useEffect(() => { if (!draft) return; const timer = window.setTimeout(() => setDraft(null), 2500); return () => window.clearTimeout(timer); }, [draft]);
  useEffect(() => { scroll.current?.scrollTo?.(0, 0); }, [view.step]);
  useEffect(() => {
    if (!sheet) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setSheet(false); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [sheet]);

  const mine = draft ?? view.mine, ready = Boolean(me?.ready) && !draft, enabled = connected && Boolean(onAction) && !paused, { block } = view;
  const send = (action: SortingAction) => onAction?.(action);
  const say = (hint: string) => <p className="srt-say" role="status">{!connected ? "Связь прервана, переподключаемся…" : ready ? "Ждём остальных, выбор можно менять" : hint}</p>;
  const head = (title: string, note = `Раунд ${view.round} из ${view.totalRounds}`) => <header className="srt-phone-head">{note && <p><span>{connected || view.phase === "choose" ? note : "Нет связи, переподключаемся…"}</span>{view.choiceEndsAt !== null && <span className="srt-clock" role="timer">{clock(seconds(view.choiceEndsAt, now))}</span>}</p>}<h1 className={title.length > 28 ? "is-long" : undefined}>{title}</h1></header>;
  const round = { view, names, look: visual.look, assetUrl };
  // The host at the table turns the rounds here; everything else is in the menu.
  const next = isHost && !paused && (view.phase === "reveal" || view.phase === "review") && !view.watchScreen && <button type="button" className={view.phase === "review" ? "srt-main" : "srt-main srt-undo"} disabled={host.pending} onClick={() => host.run("next")}>{view.phase === "reveal" ? "Сразу к итогу" : nextRound(view) ? "Дальше" : "К итогам"}</button>;

  let body;
  if (view.phase === "choose" && mine) {
    const common = { view, enabled, look: visual.look, assetUrl, say, onChange: (choice: Choice, action: SortingAction) => { setDraft(choice); send(action); } };
    body = <>{head(view.title)}
      {block.mode === "sort" && mine.mode === "sort" && <SortChoose {...common as Omit<ChooseProps<"sort">, "block" | "mine">} block={block} mine={mine} />}
      {block.mode === "pick" && mine.mode === "pick" && <PickChoose {...common as Omit<ChooseProps<"pick">, "block" | "mine">} block={block} mine={mine} />}
      {block.mode === "line" && mine.mode === "line" && <LineChoose {...common as Omit<ChooseProps<"line">, "block" | "mine">} block={block} mine={mine} />}
      <button type="button" className={ready ? "srt-main srt-undo" : "srt-main"} disabled={!enabled || !isComplete(mine)} onClick={() => send({ type: "ready", round: view.round, ready: !ready })}>{ready ? "Изменить" : "Готово"}</button></>;
  } else if (view.phase === "countdown") body = <div className="srt-wait" role="status"><b className="srt-digit" key={seconds(view.countdownEndsAt!, now)}>{Math.min(3, Math.max(1, seconds(view.countdownEndsAt!, now)))}</b><p>Выбор закрыт</p></div>;
  else if (view.phase === "reveal" && !view.table) body = <div className="srt-wait" role="status"><svg className="srt-tv-icon" viewBox="0 0 96 72" aria-hidden="true"><rect x="4" y="4" width="88" height="54" rx="5" /><path d="M32 68h32" /><circle cx="48" cy="31" r="9" /></svg><h1>{view.screenOnline ? "Смотрите на экран" : "Экран не на связи"}</h1><p>{view.screenOnline ? "Результат появится здесь после раскрытия" : "Если он не вернётся, раскрытие пойдёт здесь"}</p></div>;
  else if (view.phase === "reveal") { const [title, note] = revealTitle(view, stage); body = <>{head(title, note)}<div className="k-scroll k-live" ref={scroll}><RevealBody {...round} stage={stage} phone /></div>{next}</>; }
  else if (view.phase === "finale" && view.finale) body = <>{head("Итоги вечера", "")}<div className="k-scroll" ref={scroll}><FinaleView finale={view.finale} look={visual.look} assetUrl={assetUrl} names={names} /></div></>;
  else body = <>{head(reviewTitle(view))}<div className="k-scroll" ref={scroll}>{view.table && <PhoneReview {...round} seat={seat ?? 0} />}</div>{next}</>;

  return <Root look={visual.look} label="Ваш выбор" className={["srt-phone", sheet ? "has-sheet" : "", paused ? "is-paused" : "", fullscreen?.active ? "is-full" : "", view.items.some((i) => i.kind === "poster") ? "has-posters" : "", stageMenu ? "has-icons" : ""].filter(Boolean).join(" ")}>
    <Backdrop look={visual.look} background={visual.background?.asset} assetUrl={assetUrl} />
    <div className={`srt-hand srt-phase-${view.phase} srt-mode-${block.mode}`} key={view.phase === "choose" ? `${view.startedAt}:${view.round}` : stampOf(view)}>{body}</div>
    {paused && <p className="k-paused" role="status">Пауза</p>}
    <UndoToast view={view} host={host} now={now} phone />
    {stageMenu && <PhoneMenu title={config.title} view={view} host={host} open={sheet} onOpen={setSheet} fullscreen={fullscreen} stageMenu={stageMenu} />}
  </Root>;
}
