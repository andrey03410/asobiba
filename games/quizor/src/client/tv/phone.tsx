import type { LookId } from "@asobiba/looks";
import { Backdrop, Root, useAwake, useNow } from "@asobiba/looks/client";
import type { BoardProps } from "@asobiba/sdk";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { QuizorView } from "../../game";
import { answerLine } from "../../tv";
import { visualSchema } from "../../visual";
import type { FormAnswers } from "../AnswerForm";
import { Preloader } from "../Preloader";
import { Lost } from "./cards";
import { nextText, turnsPage, useHost, useToast } from "./host";
import { Media, shownMedia } from "./media";
import { PhoneMenu, Toast } from "./menu";
import { lookStyle } from "./palette";
import { Chip, MarkIcon, Points, useCountdown, type Countdown } from "./parts";
import { canSend, PhoneField, ready } from "./phone-form";
import { judgeName } from "./reveal";
import { seatNames } from "./screen";
import { plural, points, signed, standings, verdictOf } from "./words";

const DRAFT_MS = 600;
/** The answer in the making. A draft leaves the phone only after a touch, and not with every letter. */
function useAnswer(view: QuizorView, connected: boolean, enabled: boolean, onAction?: (action: unknown) => void) {
  const id = view.questionId, [value, setValue] = useState<FormAnswers>(() => ({ ...view.ownAnswer })), [sending, setSending] = useState(false), timer = useRef(0), touched = useRef(false), open = view.canAnswer && connected && enabled;
  const latest = useRef({ value, open, onAction, view }); latest.current = { value, open, onAction, view };
  const sendDraft = () => { window.clearTimeout(timer.current); timer.current = 0; const l = latest.current; if (touched.current && l.open) l.onAction?.({ type: "draft", questionId: id, answers: ready(l.view.fields, l.value, false) }); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // A refused attempt starts from a clean field: the old text must not go out again as a draft. An answer lost with the connection stays.
  const sent = useRef(false); if (!connected) sent.current = false;
  useEffect(() => { if (!open || !sent.current) return; sent.current = false; if (!Object.keys(latest.current.view.ownAnswer ?? {}).length) { window.clearTimeout(timer.current); touched.current = false; latest.current.value = {}; setValue({}); } }, [open]);
  // After a break in connection the server gets what was written meanwhile.
  useEffect(() => { if (open) sendDraft(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open]);
  useEffect(() => { setSending(false); }, [view.submitted.length, view.canAnswer, connected]);
  return { value, sending,
    change(field: string, next: unknown) { touched.current = true; setValue((v) => ({ ...v, [field]: next })); window.clearTimeout(timer.current); timer.current = window.setTimeout(sendDraft, DRAFT_MS); },
    submit() { const l = latest.current; if (!l.open || sending || !canSend(l.view.fields, l.value)) return; window.clearTimeout(timer.current); setSending(true); sent.current = true; l.onAction?.({ type: "answer", questionId: id, answers: ready(l.view.fields, l.value, true) }); window.setTimeout(() => setSending(false), 1500); } };
}

function Top({ view, time }: { view: QuizorView; time: Countdown }) {
  return <><div className="q-ptop"><b>{view.overall?.number ?? view.questionNumber}<small>/{view.overall?.count ?? view.questionCount}</small></b>{view.stakes && <span className="q-pc">+{view.stakes.value}{view.stakes.penalty > 0 && <em>−{view.stakes.penalty}</em>}</span>}{time && <span className={`q-pt${time.left <= 5 ? " is-low" : ""}`} role="timer">{time.left}</span>}</div>
    {time && <div className="q-pbar"><i style={{ transform: `scaleX(${time.share})` }} /></div>}</>;
}
const Message = ({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) => <div className="q-msg" role="status">{icon && <div className="q-okm">{icon}</div>}<h1>{title}</h1>{children}</div>;

function Question({ view, look, names, connected, enabled, media, assetUrl, onAction, time }: { view: QuizorView; look: LookId; names: string[]; connected: boolean; enabled: boolean; media: ReactNode; assetUrl(id: string): string; onAction?: (action: unknown) => void; time: Countdown }) {
  const seat = view.seat!, answer = useAnswer(view, connected, enabled, onAction), top = <Top view={view} time={time} />, own = view.ownAnswer ? answerLine(view.fields, view.ownAnswer) : "", buzz = view.mode === "buzz", words = !view.prompt ? view.blocks.filter((b) => b.type === "text").at(-1)?.text : undefined;
  const opened = useRef(Date.now()), prompt = (view.prompt || (media && words)) && <h2 className="q-ptxt" data-long={(view.prompt || words)!.length > 90 || undefined}>{view.prompt || words}</h2>;
  // The reaction is counted from the moment the button became live here: the question itself may have been on for longer.
  const armed = enabled && view.answerOpenedAt != null && view.legal.includes("buzz");
  useEffect(() => { if (armed) opened.current = Date.now(); }, [armed]);
  if (view.canAnswer) return <div className="q-ph" data-t={view.fields[0]?.type}>{top}{prompt}{media}
    <div className={`q-f${view.fields.length > 1 ? " q-f-many" : ""}`}>{buzz && <p className="q-first">Вы быстрее всех!</p>}{view.fields.map((f) => <div key={f.id} className="q-field">{view.fields.length > 1 && !["text", "list", "number"].includes(f.type) && <h3>{f.label}</h3>}<PhoneField field={f} value={answer.value[f.id]} disabled={!enabled} assetUrl={assetUrl} onChange={(v) => answer.change(f.id, v)} onEnter={answer.submit} alone={view.fields.length === 1} /></div>)}
      {view.fields.length > 1 && <p className="q-note">Можно заполнить не всё</p>}</div>
    <button type="button" className="qt-main q-send" disabled={!enabled || answer.sending || !canSend(view.fields, answer.value)} onClick={answer.submit}>{answer.sending ? "Отправляем…" : "Ответить"}</button></div>;
  if (view.legal.includes("buzz")) return <div className="q-ph">{top}{prompt}{media}<div className="q-f q-f-buzz"><button type="button" disabled={!enabled} onClick={() => onAction?.({ type: "buzz", reactionMs: Math.max(0, Date.now() - opened.current) })}><b>Знаю!</b></button><p className="q-note">{view.stakes?.penalty ? `Ошибка стоит ${points(view.stakes.penalty)}` : "За ошибку очки не снимут"}</p></div>
    {view.legal.includes("pass") && <button type="button" className="q-quiet" disabled={!enabled} onClick={() => onAction?.({ type: "pass" })}>Не знаю</button>}</div>;
  const answered = view.submitted.includes(seat), other = view.answering !== null && view.answering !== seat;
  return <div className="q-ph q-ph-msg">{top}{media}{other ? <Message title={names[view.answering!]!}><p>отвечает первым</p></Message>
    : answered ? <Message icon={<MarkIcon mark={own || !buzz ? "ok" : "none"} />} title={buzz ? "Ждём остальных" : own ? "Ответ принят" : "Вы пропустили"}>{own && <p className="q-mine">{own}</p>}{view.canEdit && <button type="button" className="q-quiet" disabled={!enabled} onClick={() => onAction?.({ type: "edit" })}>Изменить</button>}</Message>
      : media ? <>{prompt}<Message title="Скоро ответы" /></> : <Message title="Смотрите на экран"><p>Вопрос уже на телевизоре</p></Message>}</div>;
}

function Result({ view, ai, media, note }: { view: QuizorView; ai: boolean; media: ReactNode; note?: string }) {
  const mine = view.answers.find((a) => a.seat === view.seat), v = mine ? verdictOf(mine, view) : null, me = view.players.find((p) => p.seat === view.seat), text = view.reference;
  return <><div className="q-msg" role="status">{v ? <><div className="q-okm"><MarkIcon mark={v.mark} /></div><h1>{signed(v.points)}</h1><p className="q-mine">{mine!.text ? v.text : "Нет ответа"}</p><p>{v.by && <b className={`q-by${v.by === "host" ? " q-by-host" : ""}`}>{judgeName(v.by, ai)}</b>}{mine!.text || v.by ? v.reason : ""}</p></> : <h1>Раскрытие</h1>}</div>
    {media}{text && <div className="q-right"><small>Правильный ответ</small><strong>{text}</strong>{note && <p>{note}</p>}</div>}
    <div className="q-sum"><span>Всего</span><b>{me?.score ?? "—"}</b></div></>;
}

export function Phone(props: BoardProps) {
  const { match, config, seat, assetUrl, onAction, playerNames, clockOffset = 0, connected = true, fullscreen, stageMenu, lobbyId } = props;
  const view = match.game as QuizorView, visual = visualSchema.parse(config.visual), look = visual.look as LookId, names = seatNames(view, playerNames), host = useHost(props), { isHost, paused } = host, undo = useToast(view);
  const [sheet, setSheet] = useState(false), asking = ["preload", "show", "answer"].includes(view.phase), now = useNow(match, clockOffset, asking || view.phase === "reveal", 250), time = useCountdown(view.deadline, view.answering === null ? view.answerOpenedAt ?? null : null, now);
  // The screen carries the pictures, the sounds and the pace; without it every phone is on its own.
  const led = Boolean(view.screen?.shared && view.screen.online), presenter = stageMenu?.presenter, ai = Boolean(presenter), enabled = connected && Boolean(onAction) && !paused, me = standings(view).find((r) => r.seat === seat);
  useAwake(match.phase !== "finished" && !paused);
  useEffect(() => {
    if (!sheet) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setSheet(false); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [sheet]);
  const shown = shownMedia(view, now), media = !led && shown.visual ? <Media shown={shown} view={view} now={now} muted={false} paused={paused} assetUrl={assetUrl} lobbyId={lobbyId} clockOffset={clockOffset} /> : null, waiting = view.ready.includes(seat ?? -1);
  // The host turns the page; when the screen is silent, everybody may agree to go on.
  const next = led || paused || !turnsPage(view) ? null : isHost ? <button type="button" className="qt-main q-send" disabled={host.pending} onClick={() => host.run("next")}>{nextText(view)}</button>
    : (waiting || view.legal.includes("ready")) && <button type="button" className="qt-main q-send" disabled={!enabled || waiting} onClick={() => onAction?.({ type: "ready", phase: view.phase, questionId: view.questionId ?? undefined })}>{waiting ? "Ждём остальных" : nextText(view)}</button>;
  const page = (children: ReactNode, className = "") => <div className={`q-ph ${className}`}>{children}{next}</div>, chip = seat !== null && <div className="q-me"><Chip look={look} seat={seat} name={names[seat]!} /></div>;
  const others = !led && view.phase === "reveal" && view.answers.length > 1 ? <ul className="q-others">{view.answers.filter((a) => a.seat !== seat).map((a) => { const v = verdictOf(a, view); return <li key={a.seat} className={`is-${v.mark}`}><Chip look={look} seat={a.seat} name={names[a.seat]!} /><span>{a.text || "—"}</span><Points mark={v.mark} value={v.points} /></li>; })}</ul> : null;
  const table = !led && (view.phase === "done" || view.phase === "round-reveal" || (view.phase === "intro" && view.round > 1)) ? <ul className="q-others">{standings(view).map((r) => <li key={r.seat}><b>{r.place}</b><Chip look={look} seat={r.seat} name={names[r.seat]!} /><b className="q-pts">{r.score}</b></li>)}</ul> : null;
  const remark = !led && view.remark ? <p className="q-remark"><small>{ai ? "ИИ-ведущий" : "Ведущий"}</small>{view.remark}</p> : null;

  let body;
  if (view.phase === "intro") body = view.round > 1 && me ? page(<>{chip}<Message title={`${me.place}-е место`}><p>{points(me.score)}. Дальше: {view.title}</p></Message>{remark}{table}</>, "q-ph-msg")
    : page(<>{chip}<Message title={led ? "Вы в игре" : view.title}><p>{led ? "Смотрите на телевизор: скоро первый вопрос" : view.overall ? `${view.overall.count} ${plural(view.overall.count, "вопрос", "вопроса", "вопросов")}` : ""}</p></Message>{remark}</>, "q-ph-msg");
  else if (view.phase === "preload") body = page(<>{chip}<Message title="Готовим вопрос" />{!led && <Preloader key={view.questionId} files={view.preload ?? []} assetUrl={assetUrl} onReady={() => onAction?.({ type: "ready", questionId: view.questionId ?? undefined, phase: "preload" })} />}</>, "q-ph-msg");
  else if (view.phase === "judging") body = page(<><Top view={view} time={null} /><Message icon={<MarkIcon mark="ok" />} title={ai ? "ИИ проверяет" : "Ведущий проверяет"}>{view.ownAnswer && <p className="q-mine">{answerLine(view.fields, view.ownAnswer)}</p>}</Message></>, "q-ph-msg");
  else if (view.phase === "reveal") { const mine = view.answers.find((a) => a.seat === seat); body = page(<><Top view={view} time={null} /><Result view={view} ai={ai} media={media} note={led ? undefined : shownMedia(view, now).texts.at(-1)?.block.text} />{remark}{others}</>, `q-ph-res is-${mine ? verdictOf(mine, view).mark : "none"}${led ? "" : " is-own"}`); }
  else if (view.phase === "round-reveal" || view.phase === "done") body = page(<>{chip}<Message title={!me ? "Конец" : view.phase === "done" && view.players.length === 1 ? points(me.score) : me.place === 1 ? (view.phase === "done" ? "Победа!" : "Вы первый!") : `${me.place}-е место`}>{me && view.players.length > 1 && <p>{points(me.score)}{view.totals?.[me.seat] ? `, верно ${view.totals[me.seat]!.correct} из ${view.overall?.count ?? view.history.length}` : ""}</p>}</Message>{remark}{table}</>, "q-ph-msg");
  else body = <Question key={view.questionId} view={view} look={look} names={names} connected={connected} enabled={enabled} media={media} assetUrl={assetUrl} onAction={onAction} time={time} />;

  const lost = match.pause?.reason === "presenter-disconnected";
  return <Root prefix="qt" look={look} style={lookStyle(look)} label="Ваш телефон" className={["qt-phone", sheet ? "has-sheet" : "", paused ? "is-paused" : "", fullscreen?.active ? "is-full" : "", stageMenu ? "has-icons" : ""].filter(Boolean).join(" ")}>
    <Backdrop prefix="qt" look={look} background={visual.background?.asset} assetUrl={assetUrl} />
    <div className="qt-hand">{body}</div>
    {lost && isHost ? <Lost look={look} presenter={presenter} /> : paused && <div className="q-paused" role="status"><b>Пауза</b>{lost && <p>ИИ-ведущий не отвечает. Ваш ответ сохранён</p>}</div>}
    {!connected && <p className="q-offline" role="status">Связь прервана, переподключаемся…</p>}
    <Toast undo={undo} names={names} host={host} phone />
    {stageMenu && <PhoneMenu title={config.title} view={view} look={look} names={names} host={host} open={sheet} onOpen={setSheet} fullscreen={fullscreen} stageMenu={stageMenu} />}
  </Root>;
}
