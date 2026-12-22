import type { BoardProps } from "@asobiba/sdk";
import type { ReactNode } from "react";
import type { PublicItem } from "../finale";
import type { SortingView } from "../game";
import type { Category } from "../rules";
import { chipGrid, clip, labelWidth, laneBoxes, verdict, type Box } from "./layout";
import { ICON, LOOK, type Look } from "./looks";
import { itemNoun, parseVisual, portraitSrc, shortName } from "./parts";

const fit = (value: string, width: number, glyph: number) => { const max = Math.max(1, Math.floor(width / glyph)); return value.length > max ? `${value.slice(0, max - 1)}…` : value; };

/** One picture for the agent: what the TV and a phone look like, without the real cards. */
export function StaticBoard({ match, config, assetUrl }: BoardProps) {
  const view = match.game as SortingView, visual = parseVisual(config.visual), look = LOOK[visual.look];
  const family = look.family.replace("Douga ", ""), names = view.players.map((p) => `Игрок ${p.seat + 1}`);
  const T = ({ x, y, size, children, color = look.text, anchor = "start", body = false, width = 9999 }: { x: number; y: number; size: number; children: string; color?: string; anchor?: "start" | "middle" | "end"; body?: boolean; width?: number }) => {
    const px = body ? size : size * look.size, text = fit(!body && look.upper ? children.toUpperCase() : children, width, px * (body ? .56 : look.em));
    return <text x={x} y={y + px * .35} fontSize={px} fill={color} textAnchor={anchor} fontFamily={body ? "Manrope" : family} fontWeight={700}>{text}</text>;
  };
  const Panel = ({ b, fill = look.panel, stroke = look.line, width = look.id === "manga" ? 5 : 0, radius = 28 }: { b: Box; fill?: string; stroke?: string; width?: number; radius?: number }) => look.id === "holo" ? <path transform={`translate(${b.x} ${b.y})`} d={clip(b.w, b.h, Math.min(18, b.h * .2))} fill={fill} />
    : <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={look.id === "sakura" ? Math.min(radius, b.h / 2) : 0} fill={fill} stroke={width ? stroke : undefined} strokeWidth={width || undefined} />;
  const Glyph = ({ category, x, y, size, color }: { category: Category; x: number; y: number; size: number; color: string }) => category.image ? <image href={assetUrl(category.image.asset)} x={x} y={y} width={size} height={size} />
    : <path transform={`translate(${x} ${y}) scale(${size / 24})`} d={ICON[category.icon]} fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />;
  const Face = ({ item, b, id, ring = look.id === "holo" ? look.accent : look.id === "manga" ? look.line : look.panel, tilt = 0 }: { item: PublicItem; b: Box; id: string; ring?: string; tilt?: number }) => {
    const poster = item.kind === "poster", href = portraitSrc(item.image, visual.look, assetUrl);
    const d = poster ? `M0 0H${b.w}V${b.h}H0Z` : look.id === "holo" ? clip(b.w, b.h, b.w * .09) : look.id === "manga" ? `M0 0H${b.w}V${b.h}H0Z` : `M0 ${b.h}V${b.w / 2}A${b.w / 2} ${b.w / 2} 0 0 1 ${b.w} ${b.w / 2}V${b.h}Z`;
    return <g transform={`translate(${b.x} ${b.y}) rotate(${look.id === "manga" ? tilt : 0} ${b.w / 2} ${b.h / 2})`}>
      {look.id === "manga" && <rect x="9" y="9" width={b.w} height={b.h} fill={look.line} />}
      <clipPath id={id}><path d={d} /></clipPath>{poster && <rect width={b.w} height={b.h} fill={look.panel} />}<image href={href} width={b.w} height={b.h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} opacity={poster ? .3 : undefined} />{poster && <image href={href} width={b.w} height={b.h} preserveAspectRatio="xMidYMid meet" />}
      <path d={d} fill="none" stroke={ring} strokeWidth={look.id === "holo" ? 3 : look.id === "manga" ? 5 : 7} /></g>;
  };
  const Back = ({ h, w = 1280 }: { h: number; w?: number }) => <><rect width={w} height={h} fill={look.bg} />{visual.background && <image href={assetUrl(visual.background.asset)} width={w} height={h} preserveAspectRatio="xMidYMid slice" opacity=".28" />}
    {look.id === "holo" && <g stroke={look.accent} strokeWidth="2" opacity=".22">{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M0 ${h - 150 + i * i * 9}H${w}`} />)}{Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${w / 2 + (i - 8) * w * .05} ${h - 150}L${w / 2 + (i - 8) * w * .16} ${h}`} />)}</g>}
    {look.id === "manga" && <g fill="#d3d4cf">{Array.from({ length: 9 }, (_, r) => Array.from({ length: 34 }, (_, c) => c * 16 > (8 - r) * 60 ? <circle key={`${r}-${c}`} cx={w - 540 + c * 16} cy={h - 140 + r * 16} r="4.4" /> : null))}</g>}
    {look.id === "sakura" && <><circle cx={w * .87} cy={h * .1} r={w * .24} fill="#fdf3f1" />{[[.08, .3], [.3, .62], [.55, .2], [.94, .55], [.72, .8]].map(([x, y], i) => <path key={i} transform={`translate(${w * x!} ${h * y!}) rotate(${i * 50})`} d="M0 0Q14 -14 26 0Q14 12 0 0Z" fill="#eb9db2" />)}</>}</>;
  const frame = (x: number, y: number, w: number, h: number, id: string, children: ReactNode, scale = 1) => <g transform={`translate(${x} ${y}) scale(${scale})`}><clipPath id={id}><rect width={w} height={h} /></clipPath><g clipPath={`url(#${id})`}>{children}</g></g>;
  const { block, items, table } = view, n = items.length, onPlate = look.id === "sakura" ? look.text : "#ffffff";

  if (!table) {
    const w = n <= 3 ? 240 : 1060 / n - 14, gap = n <= 3 ? 110 : 24, h = w * 1.325, total = n * w + (n - 1) * gap, k = 720 / 844;
    const slotH = Math.min(84, (420 - 8 * block.categories.length) / Math.ceil(block.categories.length / (block.categories.length > 4 ? 2 : 1)));
    const cols = block.categories.length > 4 ? 2 : 1, pw = (350 - 10 * (n - 1)) / n, ph = Math.min(170, pw * 1.45);
    return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${1304 + 390 * k} 720`} role="img" aria-label="Выбор: телевизор и телефон"><rect width="1700" height="720" fill="#000" />
      {frame(0, 0, 1280, 720, "tv", <><Back h={720} /><T x={56} y={64} size={40} width={760}>{block.title}</T><T x={1224} y={64} size={28} color={look.muted} anchor="end">{`Раунд 1 из ${view.blockRounds}`}</T>
        {items.map((item, i) => { const x = (1280 - total) / 2 + i * (w + gap); return <g key={item.id}><Face item={item} b={{ x, y: 130, w, h }} id={`c${i}`} tilt={[-2.2, 1.4, 2.6][i % 3]} /><T x={x + w / 2} y={130 + h + 44} size={n > 4 ? 20 : 28} anchor="middle" width={w + gap - 6}>{item.name}</T><T x={x + w / 2} y={130 + h + 80} size={n > 4 ? 15 : 19} anchor="middle" color={look.muted} body width={w + gap - 6}>{item.title}</T></g>; })}
        {names.map((name, i) => { const cw = Math.min(190, 1100 / names.length - 14), x = 640 - (names.length * (cw + 14) - 14) / 2 + i * (cw + 14), ready = view.players[i]!.ready; return <g key={name}><Panel b={{ x, y: 628, w: cw, h: 54 }} fill={ready ? look.accent : look.panel} width={look.id === "manga" ? 3 : 0} />{ready && <path transform={`translate(${x + cw * .1} ${644}) scale(.95)`} d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke={look.onAccent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}<T x={x + cw / 2 + (ready ? 12 : 0)} y={655} size={Math.min(21, cw / 8)} anchor="middle" body color={ready ? look.onAccent : look.text} width={cw}>{name}</T></g>; })}</>)}
      {frame(1304, 0, 390, 844, "ph", <><Back h={844} w={390} /><T x={20} y={40} size={15} body color={look.muted}>{`Раунд 1 из ${view.blockRounds}`}</T><T x={20} y={76} size={26} width={350}>{block.title}</T>
        {items.map((item, i) => <g key={item.id}><Face item={item} b={{ x: 20 + i * (pw + 10), y: 118 - (i === 0 ? 8 : 0), w: pw, h: ph }} id={`p${i}`} ring={i === 0 ? look.accent : undefined} /><T x={20 + i * (pw + 10) + pw / 2} y={118 + ph + 18} size={n > 4 ? 10 : 15} anchor="middle" body width={pw + 8}>{shortName(item)}</T></g>)}
        {block.categories.map((c, i) => { const cw = (350 - 10 * (cols - 1)) / cols, b = { x: 20 + (i % cols) * (cw + 10), y: 340 + Math.floor(i / cols) * (slotH + 10), w: cw, h: slotH }, tone = look.tones[c.tone]; return <g key={c.id}><rect x={b.x} y={b.y} width={b.w} height={b.h} rx={look.id === "sakura" ? 24 : look.id === "holo" ? 4 : 0} fill={look.panel} stroke={tone} strokeWidth={look.id === "manga" ? 4 : 2} /><Glyph category={c} x={b.x + 14} y={b.y + slotH / 2 - 15} size={30} color={tone} /><T x={b.x + 56} y={b.y + slotH / 2} size={cols > 1 ? 18 : 24} color={tone} width={cw - 60}>{c.label}</T></g>; })}
        <Panel b={{ x: 20, y: 764, w: 350, h: 56 }} fill={look.accent} width={look.id === "manga" ? 4 : 0} /><T x={195} y={792} size={22} anchor="middle" color={look.onAccent}>Готово</T></>, k)}
    </svg>;
  }
  const item = items[0]!, card = { x: 56, y: 124, w: 390, h: 520 }, lanes = laneBoxes(block.categories.length, { x: 502, y: 124, w: 722, h: 520 }), note = verdict(item.id, table, block.categories);
  const rowH = Math.min(92, 500 / (n + 1)), colW = 900 / names.length;
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 1464" role="img" aria-label="Раскрытие и таблица"><rect width="1280" height="1464" fill="#000" />
    {frame(0, 0, 1280, 720, "rv", <><Back h={720} /><T x={56} y={64} size={40}>Кто куда положил</T><T x={1224} y={64} size={28} color={look.muted} anchor="end">{`${itemNoun(items)} 1 из ${n}`}</T>
      <Face item={item} b={item.kind === "poster" ? { ...card, h: card.h - 96 } : card} id="hero" tilt={-1.8} /><g transform={look.id === "manga" ? "rotate(-1.8 251 384)" : undefined}><rect x="60" y="548" width="382" height="94" fill={look.id === "sakura" ? "#fff8f7" : look.id === "holo" ? "#060c16" : "#111111"} /><T x={251} y={578} size={31} anchor="middle" color={onPlate} width={370}>{item.name}</T><T x={251} y={618} size={19} anchor="middle" body color={look.id === "sakura" ? look.muted : "#d0dde2"} width={370}>{item.title}</T></g>
      {block.categories.map((c, i) => { const b = lanes[i]!, tone = look.tones[c.tone], size = Math.min(46, b.h * .42), narrow = b.w < 500, labelSize = b.h < 110 ? 27 : 34, labelW = labelWidth(block.categories.map((q) => q.label), b, labelSize * look.size * (look.em + .02), size), start = b.x + (narrow ? 14 : 26) + labelW + 18, seats = names.flatMap((_, s) => table[s]![item.id] === c.id ? [s] : []), g = chipGrid(seats.length, b.x + b.w - 20 - start, b.h - 20), rows = Math.ceil(seats.length / g.cols);
        return <g key={c.id}><Panel b={b} /><Glyph category={c} x={b.x + 18} y={b.y + (b.h - size) / 2} size={size} color={tone} /><T x={b.x + 30 + size} y={b.y + b.h / 2} size={labelSize} color={tone} width={labelW - size + 24}>{c.label}</T>
          {seats.length ? seats.map((s, k) => { const chip = { x: start + (k % g.cols) * (g.w + g.gap), y: b.y + (b.h - rows * g.h - (rows - 1) * g.gap) / 2 + Math.floor(k / g.cols) * (g.h + g.gap), w: g.w, h: g.h }; return <g key={s}><Panel b={chip} fill={tone} width={look.id === "manga" ? 3 : 0} /><T x={chip.x + g.w / 2} y={chip.y + g.h / 2} size={Math.min(22, g.h * .42)} anchor="middle" body color={look.onTone} width={g.w}>{names[s]!}</T></g>; }) : <T x={start} y={b.y + b.h / 2} size={22} body color={look.muted}>никто</T>}</g>; })}
      {note && <g transform={item.kind === "poster" ? "translate(0 476) rotate(-3 200 180)" : "rotate(-5 200 180)"}><Panel b={{ x: 26, y: 150, w: 96 + note.text.length * 21, h: 66 }} fill={note.category ? look.tones[note.category.tone] : look.accent} /><T x={26 + 48 + note.text.length * 10.5} y={183} size={34} anchor="middle" color={note.category ? look.onTone : look.onAccent}>{note.text}</T></g>}</>)}
    {frame(0, 744, 1280, 720, "tb", <><Back h={720} /><T x={56} y={64} size={40}>Обсуждаем</T><T x={1224} y={64} size={28} color={look.muted} anchor="end">{`Раунд 1 из ${view.blockRounds}`}</T>
      <Panel b={{ x: 56, y: 118, w: 1168, h: rowH * (n + 1) }} radius={26} />{names.map((name, s) => <T key={name} x={330 + s * colW} y={118 + rowH / 2} size={20} body color={look.muted} width={colW}>{name}</T>)}
      {items.map((it, r) => { const y = 118 + rowH * (r + 1); return <g key={it.id}><path d={`M56 ${y}H1224`} stroke={look.line} strokeWidth={look.id === "manga" ? 4 : 2} /><clipPath id={`t${r}`}><rect x="76" y={y + 8} width={rowH - 16} height={rowH - 16} rx={look.id === "sakura" ? 40 : 0} /></clipPath><image href={portraitSrc(it.image, visual.look, assetUrl)} x="76" y={y + 8} width={rowH - 16} height={it.kind === "poster" ? rowH - 16 : (rowH - 16) * 1.33} clipPath={`url(#t${r})`} /><T x={76 + rowH} y={y + rowH / 2} size={21} body width={240 - rowH + 6}>{shortName(it)}</T>
        {names.map((name, s) => { const c = block.categories.find((q) => q.id === table[s]![it.id]); const w = Math.min(colW - 16, 210); return c ? <g key={name}><Panel b={{ x: 330 + s * colW, y: y + rowH / 2 - 21, w, h: 42 }} fill={look.tones[c.tone]} width={look.id === "manga" ? 3 : 0} />{w > 70 && <Glyph category={c} x={340 + s * colW} y={y + rowH / 2 - 10} size={20} color={look.onTone} />}<T x={(w > 70 ? 368 : 338) + s * colW} y={y + rowH / 2} size={w > 120 ? 18 : 12} body color={look.onTone} width={w - (w > 70 ? 44 : 12)}>{c.label}</T></g> : <T key={name} x={330 + s * colW} y={y + rowH / 2} size={18} body color={look.muted}>—</T>; })}</g>; })}
      <Panel b={{ x: 1034, y: 630, w: 190, h: 60 }} fill={look.accent} /><T x={1129} y={660} size={25} anchor="middle" color={look.onAccent}>Дальше</T></>)}
  </svg>;
}
