import type { BoardProps } from "@asobiba/sdk";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import type { Placement, PublicItem } from "../finale";
import type { SortingAction, SortingView } from "../game";
import type { SortingRules } from "../rules";
import { LOOK } from "./looks";
import { Backdrop, CategoryIcon, parseVisual, PortraitCard, Root, shortName, Thumb, toneOf, useNow, useReducedMotion } from "./parts";
import { FinaleView, fitSize, ResultTable } from "./Results";
import { RevealPlayer } from "./RevealPlayer";
import { clock, seconds, stampOf, useHostControl } from "./Screen";

/** Mirrors the server rule, so the tap answers at once. */
export function placeLocally(placement: Placement, item: string, category: string | null, single: boolean): Placement {
  const next = { ...placement, [item]: category };
  if (single && category) for (const other of Object.keys(next)) if (other !== item && next[other] === category) next[other] = null;
  return next;
}
/** A tap on its way to the server. */
export interface PendingPlace { item: string; category: string; single: boolean }
export const overlay = (mine: Placement, pending: PendingPlace[]) => pending.reduce((p, x) => placeLocally(p, x.item, x.category, x.single), mine);
/** The server answers in order: a confirmed tap confirms every tap before it. */
export function unconfirmed(mine: Placement, pending: PendingPlace[]): PendingPlace[] {
  return pending.slice(pending.findLastIndex((x) => mine[x.item] === x.category) + 1);
}
const quoted = (item: PublicItem) => item.kind === "poster" ? `«${item.name}»` : shortName(item);

export function Phone({ match, config, seat, assetUrl, onAction, onControl, controlRole, playerNames, clockOffset = 0, connected = true }: BoardProps) {
  const view = match.game as SortingView, visual = parseVisual(config.visual), look = LOOK[visual.look], { tempo } = config.rules as SortingRules;
  const names = view.players.map((p) => playerNames?.[p.seat] ?? `Игрок ${p.seat + 1}`), me = view.players.find((p) => p.seat === seat);
  const reduced = useReducedMotion(), isHost = controlRole === "host";
  const now = useNow(clockOffset, view.phase === "countdown" || view.choiceEndsAt !== null || view.phase === "finished", 200);
  const [pendingPlaces, setPendingPlaces] = useState<PendingPlace[]>([]);
  const [finaleMs, setFinaleMs] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const [failed, setFailed] = useState("");
  const { next, close, pending } = useHostControl(view, connected, onControl, isHost, clockOffset);
  const mineKey = JSON.stringify(view.mine);
  // Fast taps wait for their own answers: the reply to the first must not undo the second.
  useEffect(() => setPendingPlaces((list) => list.length ? unconfirmed(view.mine ?? {}, list) : list), [mineKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPendingPlaces([]), [view.round, view.phase, connected]);
  // A refused tap gets no new view, so it expires by itself.
  useEffect(() => { if (!pendingPlaces.length) return; const timer = window.setTimeout(() => setPendingPlaces([]), 2500); return () => window.clearTimeout(timer); }, [pendingPlaces]);
  useEffect(() => setPicked(undefined), [view.round]);
  const mine = overlay(view.mine ?? {}, pendingPlaces);
  const free = view.items.find((item) => !mine[item.id])?.id ?? null;
  // Nothing picked by hand: the next free card is ready for a category.
  const current = picked === undefined || (picked !== null && !view.items.some((i) => i.id === picked)) ? free : picked;
  const complete = view.items.every((item) => mine[item.id]), canAct = connected && Boolean(onAction) && view.phase === "choose";
  const send = (action: SortingAction) => onAction?.(action);
  const drop = (category: string) => {
    if (!canAct || !current) return;
    const single = view.block.categories.find((c) => c.id === category)?.capacity === "one";
    setPendingPlaces((list) => [...list.filter((x) => x.item !== current), { item: current, category, single }]);
    setPicked(undefined);
    send({ type: "place", round: view.round, item: current, category });
  };
  const stamp = stampOf(view), paused = Boolean(match.pause);
  const onFail = useCallback(() => setFailed(stamp), [stamp]);
  const hint = !connected ? "Связь прервана, переподключаемся…" : me?.ready ? "Ждём остальных, выбор можно менять" : current ? `${quoted(view.items.find((i) => i.id === current)!)}: выберите категорию` : "Всё разложено, нажмите «Готово»";
  const host = isHost && view.phase !== "finished" && view.phase !== "countdown" && <div className="srt-host">
    {view.phase === "choose" ? <button type="button" className="srt-quiet" disabled={!connected || pending} onClick={close}>Закрыть выбор</button>
      : <button type="button" className={view.phase === "review" ? "srt-main" : "srt-quiet"} disabled={!connected || pending} onClick={next}>{view.phase === "reveal" ? "Сразу к таблице" : view.round === view.totalRounds ? "К итогам" : "Дальше"}</button>}
  </div>;
  const head = (title: string) => <header className="srt-phone-head"><p><span>Раунд {view.round} из {view.totalRounds}</span>{view.choiceEndsAt !== null && <span className="srt-clock" role="timer">{clock(seconds(view.choiceEndsAt, now))}</span>}</p><h1>{title}</h1></header>;

  let body;
  if (view.phase === "choose") body = <>
    {head(view.block.title)}
    <div className="srt-picks" data-count={view.items.length}>{view.items.map((item, i) => <button type="button" key={item.id} className={`srt-pick${current === item.id ? " is-current" : mine[item.id] ? " is-placed" : ""}`} aria-pressed={current === item.id} disabled={!canAct} onClick={() => setPicked(item.id)}>
      <PortraitCard item={item} look={visual.look} assetUrl={assetUrl} index={i} alt={false} /><i className="srt-cap"><b>{item.name}</b>{item.title && <span>{item.title}</span>}</i></button>)}</div>
    <p className="srt-say" role="status">{hint}</p>
    <div className="srt-slots" data-count={view.block.categories.length}>{view.block.categories.map((c) => {
      const inside = view.items.filter((item) => mine[item.id] === c.id);
      return <button type="button" key={c.id} className={`srt-slot${inside.length ? " is-full" : ""}`} style={{ ...toneOf(look, c), "--fit": `${fitSize(c.label, view.block.categories.length > 4 ? 58 : 150, visual.look)}px` } as CSSProperties} disabled={!canAct || !current} onClick={() => drop(c.id)} aria-label={`${c.label}${inside.length ? `: ${inside.map((i) => i.name).join(", ")}` : ""}`}>
        <CategoryIcon category={c} size={30} assetUrl={assetUrl} /><strong>{c.label}</strong>{inside.length > 0 && <span className="srt-inside">{inside.length === 1 && <em>{shortName(inside[0]!)}</em>}{inside.map((item) => <Thumb key={item.id} item={item} look={visual.look} assetUrl={assetUrl} />)}</span>}</button>;
    })}</div>
    <button type="button" className={me?.ready ? "srt-main srt-undo" : "srt-main"} disabled={!canAct || !complete} onClick={() => send({ type: "ready", round: view.round, ready: !me?.ready })}>{me?.ready ? "Изменить" : "Готово"}</button>
    {host}
  </>;
  else if (view.phase === "countdown") body = <div className="srt-wait" role="status"><b className="srt-digit" key={seconds(view.countdownEndsAt!, now)}>{Math.max(1, seconds(view.countdownEndsAt!, now))}</b><p>Выбор закрыт</p></div>;
  else if (view.phase === "reveal" && (view.watchScreen || !view.table)) body = <div className="srt-wait" role="status"><svg className="srt-tv-icon" viewBox="0 0 96 72" aria-hidden="true"><rect x="4" y="4" width="88" height="54" rx="5" /><path d="M32 68h32" /><circle cx="48" cy="31" r="9" /></svg><h1>Смотрите на экран</h1><p>Таблица появится здесь после раскрытия</p></div>;
  else if (view.phase === "reveal" && view.revealStartedAt !== null && failed !== stamp) body = <><div className="srt-plan-tall"><RevealPlayer key={stamp} visual={visual} tempo={tempo} frame="tall" reduced={reduced} names={names} assetUrl={assetUrl} startedAt={view.revealStartedAt} clockOffset={clockOffset} muted={!isHost} paused={paused}
    content={{ kind: "reveal", block: view.block, items: view.items, table: view.table! }} onFail={onFail} /></div>{host}</>;
  else if (view.phase === "finished" && view.finale) {
    const total = view.finale.blocks.reduce((sum, b) => sum + 4000 + 520 * b.leaders.filter((l) => l.items.length).length, 0);
    const opening = view.finishedAt !== null && now - view.finishedAt < (finaleMs ?? total) && !reduced && failed !== stamp;
    body = opening && view.sharedScreen
      ? <div className="srt-wait" role="status"><h1>Итоги вечера</h1><p>Любимцы — на экране, подробности появятся здесь</p></div>
      : opening ? <div className="srt-plan-tall"><RevealPlayer key={stamp} visual={visual} tempo={tempo} frame="tall" reduced={reduced} names={names} assetUrl={assetUrl} startedAt={view.finishedAt!} clockOffset={clockOffset} muted={!isHost} paused={paused}
        content={{ kind: "finale", blocks: view.finale.blocks }} onDuration={setFinaleMs} onFail={onFail} /></div>
      : <><header className="srt-phone-head"><h1>Итоги вечера</h1></header><FinaleView finale={view.finale} look={visual.look} assetUrl={assetUrl} names={names} /></>;
  } else body = <>{head("Обсуждаем")}<div className="srt-scroll">{view.table && <ResultTable block={view.block} items={view.items} table={view.table} names={names} look={visual.look} assetUrl={assetUrl} />}</div>{host}</>;

  return <Root look={visual.look} className="srt-phone" label="Ваш выбор">
    <Backdrop look={visual.look} visual={visual} assetUrl={assetUrl} />
    <div className={`srt-hand srt-phase-${view.phase}`} key={view.phase === "choose" ? `c${view.round}` : stamp} style={{ "--n": view.items.length } as CSSProperties}>{body}</div>
  </Root>;
}
