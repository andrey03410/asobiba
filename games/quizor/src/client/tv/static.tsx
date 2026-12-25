import { LOOK, type LookId } from "@asobiba/looks";
import type { BoardProps } from "@asobiba/sdk";
import type { ReactNode } from "react";
import type { PublicField, QuizorView } from "../../game";
import type { Block } from "../../rules";
import { visualSchema } from "../../visual";
import { markColors, seatColor } from "./palette";
import { letter, nameOf, plural, promptSize, standings } from "./words";

const flat = (blocks: Block[]): Block[] => blocks.flatMap((b) => (b.type === "group" ? flat(b.blocks ?? []) : [b]));
/** Words into lines by the width of an average glyph; the rest is cut honestly. */
export function wrap(text: string, chars: number, max: number): string[] {
  const out = [""];
  for (const word of text.split(/\s+/)) { const row = out.at(-1)!; if (row && `${row} ${word}`.length > chars) out.push(word); else out[out.length - 1] = row ? `${row} ${word}` : word; }
  const cut = out.slice(0, max).map((l) => (l.length > chars ? `${l.slice(0, chars - 1)}…` : l));
  if (out.length > max) cut[max - 1] = `${cut[max - 1]!.replace(/…$/, "").slice(0, chars - 1)}…`;
  return cut;
}
type Row = { text: string; asset?: string; right?: boolean };
function rowsOf(field: PublicField | undefined, view: QuizorView): Row[] {
  if (!field) return [];
  const s = view.solution?.[field.id], list = ((field.options ?? field.items ?? field.left) ?? []) as { id: string; text: string; asset?: string; media?: string }[];
  return list.map((o, i) => ({ text: field.type === "match" && s?.pairs ? `${o.text} — ${(field.right as { id: string; text: string }[]).find((r) => r.id === s.pairs![o.id])?.text}` : nameOf(o, i), ...(o.asset && o.media !== "audio" ? { asset: o.asset } : {}), ...(s?.correct ? { right: s.correct.includes(o.id) } : {}) }));
}

/** One picture for the agent: what the shared screen and a phone look like at this moment. */
export function StaticLook({ match, config, assetUrl }: BoardProps) {
  const view = match.game as QuizorView, visual = visualSchema.parse(config.visual), id = visual.look as LookId, look = LOOK[id], family = `${look.family.replace("Douga ", "")}, sans-serif`, marks = markColors(id), outlined = id === "manga" || id === "arcade";
  const names = view.players.map((p) => `Игрок ${p.seat + 1}`), field = view.fields?.length === 1 ? view.fields[0] : undefined, rows = rowsOf(field, view), blocks = flat(view.blocks ?? []), pictures = [...blocks.filter((b) => b.type === "image" && b.asset).map((b) => b.asset!), ...(field?.asset ? [field.asset] : [])].slice(0, 4), media = blocks.find((b) => ["audio", "video", "scene"].includes(b.type));
  const Say = ({ x, y, size, text, chars, max = 1, color = look.text, body = false, anchor = "start" }: { x: number; y: number; size: number; text: string; chars: number; max?: number; color?: string; body?: boolean; anchor?: "start" | "middle" | "end" }) => {
    const px = body ? size : size * look.size, fit = Math.floor(chars * (body ? .56 / .56 : .56 / (look.em * look.size)));
    return <text x={x} y={y} fontSize={px} fill={color} textAnchor={anchor} fontWeight={700} fontFamily={body ? "Manrope, sans-serif" : family}>{wrap(!body && look.upper ? text.toUpperCase() : text, Math.max(3, fit), max).map((l, i) => <tspan key={i} x={x} dy={i ? px * 1.18 : 0}>{l}</tspan>)}</text>;
  };
  const Box = ({ x, y, w, h, fill = look.panel, children }: { x: number; y: number; w: number; h: number; fill?: string; children?: ReactNode }) => <g><rect x={x} y={y} width={w} height={h} rx={outlined ? 0 : id === "holo" ? 3 : Math.min(id === "sakura" ? 30 : 14, h / 2)} fill={fill} stroke={outlined ? look.line : id === "matsuri" ? look.line : undefined} strokeWidth={outlined ? 5 : id === "matsuri" ? 2 : undefined} />{children}</g>;
  const Picture = ({ asset, x, y, w, h }: { asset: string; x: number; y: number; w: number; h: number }) => assetUrl(asset) ? <image href={assetUrl(asset)} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid meet" /> : null;
  const o = view.overall, intro = view.phase === "intro", over = view.phase === "done", reveal = view.phase === "reveal", count = o?.count ?? view.questionCount, prompt = view.prompt || view.history?.at(-1)?.prompt || blocks.filter((b) => b.type === "text").at(-1)?.text || (view.blocks?.length ? "Внимание на экран" : ""), size = Math.min(50, promptSize(prompt)), lines = Math.min(4, Math.ceil(prompt.length * size * .58 / 1130));
  const cost = view.stakes ? `+${view.stakes.value}${view.stakes.penalty ? ` / −${view.stakes.penalty}` : ""}` : "", top = 150 + lines * size * 1.25, room = 600 - top, wide = pictures.length || media ? 560 : 1160, left = pictures.length || media ? 660 : 60;
  const cols = rows.some((r) => r.asset) ? Math.min(4, rows.length) : rows.length > 4 || wide > 600 ? 2 : 1, deep = Math.max(1, Math.ceil(rows.length / cols)), w = (wide - 16 * (cols - 1)) / cols, h = Math.min(rows.some((r) => r.asset) ? 300 : 110, (room - 14 * (deep - 1)) / deep);
  const answer = reveal && !rows.some((r) => r.right !== undefined) && field?.type !== "match";
  const tv = <><Say x={60} y={74} size={26} chars={36} text={`Вопрос ${o?.number ?? 1} из ${count}`} /><Say x={1220} y={74} size={28} chars={30} text={cost} color={look.accent} anchor="end" body /><Say x={60} y={136} size={size} chars={1130 / (size * .56)} max={4} text={prompt} />
    {pictures.map((a, i) => <Picture key={a} asset={a} x={60 + (i % 2) * (pictures.length > 1 ? 285 : 0)} y={top + (i > 1 ? room / 2 : 0)} w={pictures.length > 1 ? 275 : 560} h={pictures.length > 2 ? room / 2 - 8 : room} />)}
    {!pictures.length && media && <Box x={60} y={top} w={560} h={room}><Say x={340} y={top + room / 2} size={30} chars={24} anchor="middle" text={media.type === "audio" ? "Звук с телевизора" : "Видео"} color={look.muted} body /></Box>}
    {answer ? <Box x={left} y={top + room * .1} w={wide} h={room * .75} fill={marks.ok}><Say x={left + 34} y={top + room * .1 + 44} size={20} chars={30} body text="Правильный ответ" color={look.onTone} /><Say x={left + 34} y={top + room * .1 + 100} size={44} chars={wide / 26} max={3} text={view.reference} color={look.onTone} /></Box>
      : rows.length ? rows.map((r, i) => { const x = left + (i % cols) * (w + 16), y = top + Math.floor(i / cols) * (h + 14); return <Box key={i} x={x} y={y} w={w} h={h} fill={r.right ? marks.ok : look.panel}>{r.asset && <Picture asset={r.asset} x={x + 12} y={y + 12} w={w - 24} h={h - 62} />}<Say x={x + 20} y={r.asset ? y + h - 18 : y + h / 2 + (h > 60 ? 0 : 8)} size={Math.min(26, h * .4)} body chars={(w - 80) / (Math.min(26, h * .4) * .58)} max={r.asset || h < 70 ? 1 : 2} text={field?.type === "order" ? r.text : `${letter(i)}. ${r.text}`} color={r.right ? look.onTone : look.text} /></Box>; })
        : <Say x={left + wide / 2} y={top + room / 2} size={26} chars={wide / 15} max={2} body anchor="middle" color={look.muted} text={view.mode === "buzz" ? "Отвечает тот, кто первым нажал" : view.fields?.length > 1 ? view.fields.map((f) => f.label).join(" · ") : field?.type === "number" ? `Число${field.unit ? `: ${field.unit}` : ""}` : "Ответ вводят на телефоне"} />}</>;
  const table = standings(view), title = over ? (table.filter((r) => r.place === 1).length > 1 ? "Ничья" : `Победа: ${names[table[0]?.seat ?? 0]}`) : view.title && !config.title.includes(view.title) ? view.title : config.title, note = over ? table.slice(0, 5).map((r) => `${r.place}. ${names[r.seat]} · ${r.score}`).join("  /  ") : view.overview ? `${count} ${plural(count, "вопрос", "вопроса", "вопросов")} · до ${view.overview.values[1]} очков${view.overview.penalty ? ` · штраф до −${view.overview.penalty}` : " · без штрафов"}` : `${count} ${plural(count, "вопрос", "вопроса", "вопросов")}`;
  const card = <><Say x={60} y={300} size={title.length > 16 ? 70 : 104} chars={title.length > 16 ? 30 : 20} max={2} text={title} color={id === "manga" || id === "sakura" ? look.accent : look.text} /><Say x={60} y={500} size={27} chars={78} body color={look.muted} text={note} /></>;
  const button = (text: string, y = 640) => <Box x={18} y={y} w={324} h={58} fill={look.accent}><Say x={180} y={y + 38} size={23} chars={18} anchor="middle" color={look.onAccent} text={text} /></Box>;
  const phone = intro || over ? <Say x={180} y={350} size={34} chars={14} max={2} anchor="middle" text={over ? "Итоги" : "Вы в игре"} /> : <><Say x={18} y={38} size={22} chars={12} text={`${o?.number ?? 1}/${count}`} /><Say x={342} y={38} size={20} chars={16} anchor="end" color={look.accent} text={cost} body /><Say x={18} y={86} size={prompt.length > 80 ? 17 : 22} chars={prompt.length > 80 ? 32 : 24} max={prompt.length > 80 ? 6 : 4} text={prompt} />
    {reveal ? <Say x={18} y={330} size={20} body chars={27} max={5} text={`Ответ: ${view.reference}`} /> : rows.length ? rows.slice(0, 6).map((r, i, all) => { const y = 620 - (all.length - i) * 66; return <Box key={i} x={18} y={y} w={324} h={56}><Say x={36} y={y + 35} size={18} body chars={27} text={r.text} /></Box>; }) : view.mode === "buzz" ? null : <Box x={18} y={360} w={324} h={60}><Say x={36} y={397} size={18} body chars={27} color={look.muted} text={field?.type === "point" ? "Нажмите на картинку" : field?.label || "Ваш ответ"} /></Box>}{!reveal && button(view.mode === "buzz" ? "Знаю!" : "Ответить")}</>;
  const n = Math.min(8, view.players.length), cell = (1160 - 12 * (n - 1)) / n;
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1664 720" role="img" aria-label="Общий экран и телефон"><rect width="1664" height="720" fill="#000" /><clipPath id="qt-tv"><rect width="1280" height="720" /></clipPath><clipPath id="qt-ph"><rect width="360" height="720" /></clipPath>
    <g clipPath="url(#qt-tv)"><rect width="1280" height="720" fill={look.bg} />{visual.background && assetUrl(visual.background.asset) && <image href={assetUrl(visual.background.asset)} width="1280" height="720" preserveAspectRatio="xMidYMid slice" opacity=".28" />}{intro || over ? card : tv}
      {view.players.slice(0, n).map((p, i) => <Box key={p.seat} x={60 + i * (cell + 12)} y={632} w={cell} h={52} fill={seatColor(id, p.seat)}><Say x={60 + i * (cell + 12) + 14} y={665} size={n > 5 ? 15 : 20} body chars={(cell - 60) / (n > 5 ? 9 : 12)} color={look.onTone} text={names[p.seat]!} /><Say x={60 + i * (cell + 12) + cell - 12} y={665} size={n > 5 ? 15 : 20} body chars={6} anchor="end" color={look.onTone} text={String(p.score ?? "—")} /></Box>)}</g>
    <g transform="translate(1304 0)" clipPath="url(#qt-ph)"><rect width="360" height="720" fill={look.bg} />{phone}</g></svg>;
}
