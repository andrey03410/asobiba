import { useState, type CSSProperties } from "react";
import type { PublicField } from "../../game";
import { parseNumber } from "../../judge";
import type { FormAnswers } from "../AnswerForm";
import { Shot } from "./media";
import { hasPictures, Listen, MarkIcon, Picture, type OptionItem } from "./parts";
import { letter, nameOf } from "./words";

const items = (list: unknown): OptionItem[] => (list ?? []) as OptionItem[];
interface FieldProps { field: PublicField; value: unknown; disabled: boolean; assetUrl(id: string): string; onChange(value: unknown): void; onEnter?(): void; alone: boolean }

/** A slider moves by whole numbers unless the author asked for finer ones or the range is short. */
const stepOf = (field: PublicField) => { const range = (field.max ?? 100) - (field.min ?? 0), step = field.step ?? 0; return step >= range / 1000 ? step : range >= 10 ? 1 : +(range / 100).toPrecision(1); };
const sliding = (field: PublicField) => field.input === "slider" && field.min !== undefined && field.max !== undefined;
/** Where an untouched slider stands. */
export const middle = (field: PublicField) => { const low = field.min ?? 0, high = field.max ?? 100, step = stepOf(field) || 1; return +(low + Math.round((high - low) / 2 / step) * step).toFixed(6); };

function Pick({ field, value, disabled, assetUrl, onChange }: FieldProps) {
  const list = items(field.options), multi = field.type === "multi", chosen = multi ? ((value as string[]) ?? []) : [], full = multi && field.maxSelected !== undefined && chosen.length >= field.maxSelected, pics = hasPictures(list);
  return <div className={`${pics ? "q-f-pics" : "q-f-list"}${multi ? " q-f-multi" : ""}`} role={multi ? "group" : "radiogroup"} aria-label={field.label}>{list.map((o, i) => { const on = multi ? chosen.includes(o.id) : value === o.id; return <button key={o.id} type="button" className={`q-op${on ? " is-on" : ""}`} role={multi ? undefined : "radio"} aria-checked={multi ? undefined : on} aria-pressed={multi ? on : undefined} disabled={disabled || (full && !on)} onClick={() => onChange(multi ? (on ? chosen.filter((x) => x !== o.id) : [...chosen, o.id]) : o.id)}>
    <b className="q-lt">{multi ? on && <MarkIcon mark="ok" /> : letter(i)}</b><Picture item={o} assetUrl={assetUrl} /><Listen item={o} assetUrl={assetUrl} />{(o.text || !o.asset || o.media === "audio") && <span>{nameOf(o, i)}</span>}</button>; })}
    {multi && field.maxSelected !== undefined && field.maxSelected < list.length && <p className="q-note">Можно выбрать не больше {field.maxSelected}</p>}</div>;
}
function Order({ field, value, disabled, assetUrl, onChange }: FieldProps) {
  const list = items(field.items), chosen = (value as string[]) ?? [];
  return <div className="q-f-list q-f-order"><p className="q-note">Нажимайте по порядку, с первого</p>{list.map((o) => { const at = chosen.indexOf(o.id); return <button key={o.id} type="button" className={`q-op${at >= 0 ? " is-on" : ""}`} aria-pressed={at >= 0} disabled={disabled} onClick={() => onChange(at >= 0 ? chosen.slice(0, at) : [...chosen, o.id])}><b className="q-lt">{at >= 0 ? at + 1 : ""}</b><Picture item={o} assetUrl={assetUrl} /><span>{nameOf(o, list.indexOf(o))}</span></button>; })}
    <button type="button" className="q-quiet" disabled={disabled || !chosen.length} onClick={() => onChange([])}>Начать заново</button></div>;
}
function Match({ field, value, disabled, assetUrl, onChange }: FieldProps) {
  const left = items(field.left), right = items(field.right), map = (value as Record<string, string>) ?? {}, free = left.find((l) => !map[l.id])?.id ?? null, [picked, setPicked] = useState<string | null>(null), current = picked ?? free;
  const put = (id: string) => {
    if (!current) return;
    // A partner belongs to one slot: a second choice moves it, unless the author let it repeat.
    const next = Object.fromEntries(Object.entries(map).filter(([l, r]) => (field.repeats || r !== id) && l !== current));
    if (map[current] !== id) next[current] = id;
    setPicked(null); onChange(next);
  };
  return <div className="q-f-match" data-n={left.length > 4 ? "many" : undefined}><div className="q-slots">{left.map((l, i) => { const to = right.find((r) => r.id === map[l.id]); return <button key={l.id} type="button" className={`q-slot${current === l.id ? " is-cur" : ""}${to ? " is-full" : ""}`} disabled={disabled} aria-pressed={current === l.id} onClick={() => setPicked(l.id)}><Picture item={l} assetUrl={assetUrl} /><span>{nameOf(l, i)}</span><strong>{to?.text ?? (current === l.id ? "выберите ниже" : "")}</strong></button>; })}</div>
    <div className="q-tray">{right.map((r) => <button key={r.id} type="button" className={Object.values(map).includes(r.id) ? "is-used" : undefined} disabled={disabled || !current} onClick={() => put(r.id)}><Picture item={r} assetUrl={assetUrl} />{r.text}</button>)}</div></div>;
}
function NumberField({ field, value, disabled, onChange, onEnter }: FieldProps) {
  const step = stepOf(field) || 1;
  if (!sliding(field)) return <div className="q-f-text"><label><span>{field.label || "Ваше число"}{field.unit && <em>{field.unit}</em>}</span><input inputMode="decimal" autoComplete="off" value={String(value ?? "")} disabled={disabled} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") onEnter?.(); }} /></label></div>;
  const now = typeof value === "number" ? value : middle(field), to = (n: number) => onChange(+Math.min(field.max!, Math.max(field.min!, n)).toFixed(6));
  return <div className="q-f-num"><output data-long={String(now).length > 4 || undefined}>{String(now).replace(".", ",")}</output><small>{field.unit}</small><div className="q-stp"><button type="button" aria-label="Меньше" disabled={disabled} onClick={() => to(now - step)}>−</button><input type="range" aria-label={field.label || "Ваше число"} min={field.min} max={field.max} step={step} value={now} disabled={disabled} onChange={(e) => to(Number(e.target.value))} /><button type="button" aria-label="Больше" disabled={disabled} onClick={() => to(now + step)}>+</button></div></div>;
}
function Text({ field, value, disabled, onChange, onEnter, alone }: FieldProps) {
  const list = field.type === "list", rows = list ? [...((value as string[]) ?? []), ""].slice(0, field.maxItems ?? 20) : [String(value ?? "")];
  return <div className="q-f-text">{rows.map((text, i) => <label key={i}>{i === 0 && <span>{field.label || "Ваш ответ"}</span>}{field.multiline ? <textarea rows={3} maxLength={field.maxLength} value={text} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    : <input autoComplete="off" autoCapitalize="sentences" enterKeyHint={list ? "next" : "send"} maxLength={field.maxLength} value={text} disabled={disabled} aria-label={list ? `${field.label || "Ответ"}, ${i + 1}` : undefined} placeholder={list && i ? "ещё вариант" : undefined}
      onChange={(e) => onChange(list ? rows.map((r, k) => (k === i ? e.target.value : r)).filter((r, k) => r || k === i && k < rows.length - 1) : e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && alone && !list) onEnter?.(); }} />}</label>)}</div>;
}
function Point({ field, value, disabled, assetUrl, onChange }: FieldProps) {
  const at = value as { x: number; y: number } | undefined;
  return <div className="q-f-pt"><div className="q-art"><Shot src={assetUrl(field.asset!)} onPick={disabled ? undefined : onChange}>{at && <u style={{ left: `${at.x * 100}%`, top: `${at.y * 100}%` } as CSSProperties} />}</Shot></div><p className="q-note">{at ? "Нажмите ещё раз, чтобы передвинуть" : "Нажмите на картинку"}</p></div>;
}
export function PhoneField(props: FieldProps) {
  const { type } = props.field;
  return type === "choice" || type === "multi" ? <Pick {...props} /> : type === "order" ? <Order {...props} /> : type === "match" ? <Match {...props} /> : type === "number" ? <NumberField {...props} /> : type === "point" ? <Point {...props} /> : <Text {...props} />;
}

/** Whether a field has something worth sending. */
export function isFilled(field: PublicField, value: unknown): boolean {
  if (field.type === "number") return sliding(field) || parseNumber(value as string | number) !== null;
  if (value === undefined || value === null) return false;
  if (field.type === "order") return (value as string[]).length === (field.items?.length ?? 0);
  if (field.type === "match") return Object.keys(value as object).length > 0;
  if (Array.isArray(value)) return value.some((v) => String(v).trim());
  return typeof value === "string" ? value.trim() !== "" : true;
}
/** One field is asked for whole; of several any one will do. */
export const canSend = (fields: PublicField[], value: FormAnswers) => fields.some((f) => (fields.length === 1 || !(f.type === "number" && value[f.id] === undefined)) && isFilled(f, value[f.id]))
  && fields.every((f) => f.type !== "match" || fields.length > 1 || Object.keys((value[f.id] as object) ?? {}).length === (f.left?.length ?? 0));
/** What goes to the server: half-made orders and untouched fields stay on the phone. */
export function ready(fields: PublicField[], value: FormAnswers, submit: boolean): FormAnswers {
  return Object.fromEntries(fields.flatMap((f) => {
    const v = value[f.id];
    if (f.type === "number" && v === undefined) return submit && fields.length === 1 && sliding(f) ? [[f.id, middle(f)]] : [];
    return isFilled(f, v) ? [[f.id, Array.isArray(v) && f.type === "list" ? v.filter((x) => String(x).trim()) : v]] : [];
  }));
}
