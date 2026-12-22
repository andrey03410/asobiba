import { compileVideo, createVideoDocument, type AssetManifest, type CompiledVideo, type Rect, type VideoNode } from "@douga/video";
import type { MeasureText } from "@douga/video/typography-types";
import type { FinaleBlock, Placement, PublicItem } from "../finale";
import type { Category, SortingRules } from "../rules";
import type { PublicBlock } from "../game";
import { itemMs, rhythm } from "../timing";
import { chipGrid, clip, FRAME, labelWidth, laneBoxes, verdict, type Box, type Frame } from "./layout";
import { ICON, type Look } from "./looks";

const K = 1.5, FPS = 30;

export interface PlanInput {
  look: Look;
  frame: Frame;
  tempo: SortingRules["tempo"];
  reduced: boolean;
  /** A picture ready to cover a portrait card. */
  art: (item: PublicItem, width: number, height: number) => string;
  categoryArt: (category: Category) => string | null;
  names: string[];
  /** An own picture behind the scene: corners cannot be painted over with the plain background colour. */
  plain: boolean;
  measureText: MeasureText;
}

class Builder {
  nodes: VideoNode[] = [];
  readonly manifest: AssetManifest = {};
  private n = 0;
  constructor(readonly input: PlanInput, readonly scope: string) {}
  id(name: string) { return `${this.scope}-${name}-${this.n++}`; }
  private rect(b: Box): Rect {
    const f = FRAME[this.input.frame];
    return { x: b.x / f.width, y: b.y / f.height, width: Math.max(.5, b.w) / f.width, height: Math.max(.5, b.h) / f.height };
  }
  private base(b: Box, extra: Partial<VideoNode> = {}) { return { rect: this.rect(b), ...extra }; }
  path(b: Box, d: string, fill: string, extra: Partial<VideoNode> & { stroke?: string; strokeWidth?: number } = {}): VideoNode {
    return { id: this.id("p"), type: "shape", shape: "path", path: scalePath(d, K), fill, ...this.base(b), ...extra, ...(extra.strokeWidth ? { strokeWidth: extra.strokeWidth * K } : {}) } as VideoNode;
  }
  box(b: Box, fill: string, radius = 0, extra: Partial<VideoNode> & { stroke?: string; strokeWidth?: number } = {}): VideoNode {
    return { id: this.id("b"), type: "shape", shape: "rect", fill, ...this.base(b), ...extra, ...(extra.strokeWidth ? { strokeWidth: extra.strokeWidth * K } : {}),
      style: { borderRadius: radius * K, ...(extra.style ?? {}) } } as VideoNode;
  }
  icon(category: Category, x: number, y: number, size: number, color: string, extra: Partial<VideoNode> = {}): VideoNode {
    const art = this.input.categoryArt(category);
    if (art) return this.picture(art, { x, y, w: size, h: size }, "contain", extra);
    // Drawn on its own 24-unit grid and scaled as a node, so arcs stay intact.
    return { id: this.id("i"), type: "shape", shape: "path", path: ICON[category.icon], fill: "transparent", stroke: color, strokeWidth: 2.1,
      rect: this.rect({ x: x + size / 2 - 8, y: y + size / 2 - 8, w: 16, h: 16 }), scale: size * K / 24, ...extra } as VideoNode;
  }
  picture(src: string, b: Box, fit: "cover" | "contain", extra: Partial<VideoNode> = {}): VideoNode {
    const key = Object.keys(this.manifest).find((k) => this.manifest[k]!.src === src) ?? `${this.scope}-a${Object.keys(this.manifest).length}`;
    this.manifest[key] ??= { id: key, kind: "image", src } as AssetManifest[string];
    return { id: this.id("m"), type: "image", asset: key, ...this.base(b), ...extra, style: { fit, borderRadius: 0, ...(extra.style ?? {}) } } as VideoNode;
  }
  text(value: string, b: Box, size: number, color: string, options: { align?: "left" | "center"; body?: boolean; lines?: number } & Partial<VideoNode> = {}): VideoNode {
    const { align = "center", body = false, lines = 1, ...extra } = options;
    const { look } = this.input;
    return { id: this.id("t"), type: "text", text: !body && look.upper ? value.toUpperCase() : value, ...this.base(b), ...extra,
      typography: { font: body ? "manrope" : look.font, weight: 700, fontSize: Math.max(12, size * (body ? 1 : look.size) * K), minFontSize: Math.max(12, size * .6 * K),
        lineHeight: 1.12, letterSpacing: 0, align, verticalAlign: "middle", padding: 0, maxLines: lines, wrap: lines > 1 ? "word" : "none", fit: "shrink", overflow: "ellipsis", fill: color,
        gradient: null, outlines: null, shadows: null, plate: null, decoration: "none" } } as VideoNode;
  }
  group(b: Box, children: VideoNode[], extra: Partial<VideoNode> = {}): VideoNode {
    // douga places children inside their container, we draw everything in frame units.
    const outer = this.rect(b);
    const inside = children.map((child) => ({ ...child, rect: { x: (child.rect!.x - outer.x) / outer.width, y: (child.rect!.y - outer.y) / outer.height, width: child.rect!.width / outer.width, height: child.rect!.height / outer.height } }));
    return { id: this.id("g"), type: "container", rect: outer, ...extra, children: inside } as VideoNode;
  }
}
/** Our own frame outlines use absolute M/L/C/Z only, so scaling every number is exact. */
function scalePath(d: string, k: number) { return d.replace(/-?\d+(?:\.\d+)?/g, (v) => String(Math.round(Number(v) * k * 100) / 100)); }

/** Half a circle over a card of width w, inset by o, from the left side to the right one. */
function arch(o: number, w: number) {
  const r = w / 2, k = (r - o) * .4477 + o;
  return `C${o} ${k} ${k} ${o} ${r} ${o} C${w - k} ${o} ${w - o} ${k} ${w - o} ${r}`;
}

type Key = [ms: number, value: number];
const anim = (property: "opacity" | "x" | "y" | "scale" | "rotate", keys: Key[], easing: "linear" | "easeIn" | "easeOut" | "easeInOut" | "spring" = "easeOut") => ({ property, easing,
  keyframes: keys.map(([ms, value]) => ({ at: { frame: Math.round(ms * FPS / 1000) }, value: property === "x" || property === "y" ? value * K : value })) });
const during = (from: number, to: number) => ({ at: { frame: Math.round(from * FPS / 1000) }, duration: { frame: Math.max(1, Math.round(to * FPS / 1000) - Math.round(from * FPS / 1000)) } });

/** The portrait card of a look with its name plate. Returned nodes share one entrance. */
function portraitCard(b: Builder, item: PublicItem, box: Box, total: number, plate = 96, square = b.input.plain): VideoNode {
  const { look, reduced } = b.input;
  // A poster keeps its corners, and its name goes under it, not over it.
  const poster = item.kind === "poster", plain = square || poster;
  const inset = look.id === "holo" ? 2 : look.id === "manga" ? 5 : 7;
  const inner = { x: box.x + inset, y: box.y + inset, w: box.w - inset * 2, h: box.h - inset * 2 };
  const face = poster ? { ...inner, h: inner.h - plate } : inner, art = b.input.art(item, face.w, face.h);
  const parts: VideoNode[] = [];
  const wipe: Partial<VideoNode> = look.id === "holo" && !reduced ? { motion: { enter: { name: "wipe-reveal", direction: "down", duration: { sec: .7 } } } } : {};
  if (look.id === "holo") parts.push(plain ? b.box(box, look.accent) : b.path(box, clip(box.w, box.h, 34), look.accent));
  if (look.id === "manga") parts.push(b.box({ ...box, x: box.x + 11, y: box.y + 11 }, look.line), b.box(box, look.line));
  if (look.id === "sakura" && plain) parts.push(b.box(box, look.panel, 16));
  else if (look.id === "sakura") parts.push(b.path(box, `M0 ${box.h} L0 ${box.w / 2} ${arch(0, box.w)} L${box.w} ${box.h} Z`, look.panel));
  parts.push(b.picture(art, face, "cover", wipe));
  const plateBg = look.id === "holo" ? "rgba(6,12,22,0.9)" : look.id === "manga" ? "#111111" : "rgba(255,248,247,0.96)";
  const plateText = look.id === "sakura" ? look.text : "#ffffff", plateMuted = look.id === "holo" ? "#a9c8d6" : look.id === "manga" ? "#dcddd8" : look.muted;
  const py = box.y + box.h - inset - plate;
  parts.push(b.box({ x: inner.x, y: py, w: inner.w, h: plate }, plateBg),
    ...(item.title ? [b.text(item.name, { x: inner.x + 14, y: py + plate * .1, w: inner.w - 28, h: plate * .46 }, 31 * plate / 96, plateText),
      b.text(item.title, { x: inner.x + 14, y: py + plate * .56, w: inner.w - 28, h: plate * .32 }, 19 * plate / 96, plateMuted, { body: true })]
      : [b.text(item.name, { x: inner.x + 14, y: py + plate * .08, w: inner.w - 28, h: plate * .84 }, 31 * plate / 96, plateText, { lines: item.name.length > 18 ? 2 : 1 })]));
  // The engine clips images to rectangles: cut the look's corners with the still part of the background.
  if (look.id === "holo") {
    const c = plain ? 0 : 34, w = box.w, h = box.h;
    if (!plain) parts.push(b.path(box, `M0 0 L${c} 0 L0 ${c} Z M${w} ${h} L${w - c} ${h} L${w} ${h - c} Z`, look.bg), ...(plain ? [] : [b.path(box, `M${c} 0 L0 ${c} M${w - c} ${h} L${w} ${h - c}`, "transparent", { stroke: look.accent, strokeWidth: 2 })]));
    if (!reduced) for (let at = 0; at < total; at += 3600) parts.push(b.box({ x: inner.x, y: inner.y, w: inner.w, h: 3 }, "#d8f8ff", 0, { timing: during(at, Math.min(total, at + 2600)),
      style: { shadow: { color: "rgba(111,227,255,0.8)", blur: 30, spread: 8 } }, animation: [anim("y", [[0, 0], [2600, inner.h - 3]], "linear")] }));
  }
  if (look.id === "sakura" && !plain) {
    const w = box.w, r = w / 2, o = inset;
    parts.push(b.path(box, `M0 0 L0 ${r} ${arch(0, w)} L${w} 0 Z`, look.bg),
      b.path(box, `M${o / 2} ${r} ${arch(o / 2, w)}`, "transparent", { stroke: look.panel, strokeWidth: o }));
  }
  const enter = reduced ? [] : look.id === "manga" ? [anim("x", [[0, -520], [330, 14], [430, 0]]), anim("rotate", [[0, -16], [330, 1.5], [430, 0]]), anim("opacity", [[0, 0], [90, 1]])]
    : look.id === "sakura" ? [anim("y", [[0, 70], [800, 0]]), anim("opacity", [[0, 0], [600, 1]])] : [anim("scale", [[0, .94], [500, 1]]), anim("opacity", [[0, 0], [160, 1]])];
  return b.group(box, parts, { animation: enter, ...(look.id === "manga" ? { rotate: -1.8 } : {}) } as Partial<VideoNode>);
}

function itemScene(input: PlanInput, block: PublicBlock, item: PublicItem, index: number, table: Placement[]) {
  const { look, frame, reduced } = input, r = rhythm(input.tempo), total = itemMs(input.tempo, table.length);
  const b = new Builder(input, `c${index}`);
  const portrait: Box = frame === "wide" ? { x: 56, y: 124, w: 390, h: 520 } : { x: 170, y: 24, w: 380, h: item.kind === "poster" ? 436 : 480 };
  const area: Box = frame === "wide" ? { x: 502, y: 124, w: 722, h: 520 } : { x: 20, y: 540, w: 680, h: 720 };
  b.nodes.push(portraitCard(b, item, portrait, total));
  const lanes = laneBoxes(block.categories.length, area), end = r.intro + r.step * Math.max(1, table.length);
  const landed: { at: number; category: number }[] = [];
  // The tall frame is seen on a phone at half the scale.
  const zoom = frame === "wide" ? 1 : 1.4;
  block.categories.forEach((category, i) => {
    const lane = lanes[i]!, tone = look.tones[category.tone], narrow = lane.w < 500;
    const small = lane.h < 110, size = Math.min(46, lane.h * .42), pad = narrow ? 14 : 26, labelSize = (small ? 27 : 34) * zoom;
    const labelW = labelWidth(block.categories.map((c) => c.label), lane, labelSize * look.size * (look.em + .02), size);
    const panel = look.id === "holo" ? b.path(lane, clip(lane.w, lane.h, Math.min(20, lane.h * .16)), look.panel)
      : b.box(lane, look.panel, look.id === "sakura" ? Math.min(32, lane.h * .3) : 0, look.id === "manga" ? { stroke: look.line, strokeWidth: 5 } : {});
    const laneIn = reduced ? [] : [anim("x", [[0, 60], [320, 0]]), anim("opacity", [[0, 0], [260, 1]])];
    b.nodes.push(b.group(lane, [panel, b.icon(category, lane.x + pad, lane.y + (lane.h - size) / 2, size, tone),
      b.text(category.label, { x: lane.x + pad + size + 12, y: lane.y, w: labelW - size - 12, h: lane.h }, labelSize, tone, { align: "left", lines: category.label.length > 10 && category.label.includes(" ") ? 2 : 1 })],
      { animation: laneIn, timing: during(Math.min(r.intro - 400, 120 + i * 70), total) } as Partial<VideoNode>));
    const seats = table.flatMap((p, seat) => p[item.id] === category.id ? [seat] : []);
    const cx = lane.x + pad + labelW + 18, cw = lane.x + lane.w - pad - cx, grid = chipGrid(seats.length, cw, lane.h - 20, zoom);
    const rows = Math.ceil(seats.length / grid.cols), top = lane.y + (lane.h - rows * grid.h - (rows - 1) * grid.gap) / 2;
    if (!seats.length) b.nodes.push(b.text("никто", { x: cx, y: lane.y, w: cw, h: lane.h }, 23, look.muted, { align: "left", body: true, timing: during(end, total), animation: reduced ? [] : [anim("opacity", [[0, 0], [300, 1]])] }));
    seats.forEach((seat, n) => {
      const chip: Box = { x: cx + (n % grid.cols) * (grid.w + grid.gap), y: top + Math.floor(n / grid.cols) * (grid.h + grid.gap), w: grid.w, h: grid.h };
      const at = r.intro + r.step * seat;
      landed.push({ at, category: i });
      const face = look.id === "holo" ? b.path(chip, clip(chip.w, chip.h, Math.min(12, chip.h * .25)), tone) : b.box(chip, tone, look.id === "sakura" ? chip.h / 2 : 0, look.id === "manga" ? { stroke: look.line, strokeWidth: 3 } : {});
      const from = { x: portrait.x + portrait.w / 2 - chip.x - chip.w / 2, y: portrait.y + portrait.h / 2 - chip.y - chip.h / 2 };
      const animation = reduced ? [] : look.id === "manga" ? [anim("scale", [[0, 3.1], [170, .9], [260, 1]], "easeIn"), anim("rotate", [[0, -24], [170, 3], [260, 0]]), anim("opacity", [[0, 0], [70, 1]])]
        : look.id === "sakura" ? [anim("x", [[0, from.x * .55], [820, 0]]), anim("y", [[0, from.y * .4 - 120], [820, 0]], "easeInOut"), anim("rotate", [[0, -70], [820, 0]]), anim("opacity", [[0, 0], [260, 1]])]
        : [anim("x", [[0, from.x], [420, 12], [540, 0]]), anim("y", [[0, from.y], [420, 0]]), anim("scale", [[0, .3], [420, 1.06], [540, 1]]), anim("opacity", [[0, 0], [120, 1]])];
      b.nodes.push(b.group(chip, [face, b.text(input.names[seat] ?? `Игрок ${seat + 1}`, { x: chip.x + 9, y: chip.y, w: chip.w - 18, h: chip.h }, Math.min(23 * zoom, chip.h * .42 * zoom), look.onTone, { body: true })],
        { timing: during(at, total), animation, layer: 5 } as Partial<VideoNode>));
    });
  });
  const note = verdict(item.id, table, block.categories);
  if (note) {
    const tone = note.category ? look.tones[note.category.tone] : look.accent, text = note.category ? look.onTone : look.onAccent;
    const w = Math.min(portrait.w + 20, 96 + note.text.length * 21), // A poster stays readable: the comment hangs under the card.
      y = item.kind === "poster" ? portrait.y + portrait.h - 14 : portrait.y + 26, sticker: Box = { x: portrait.x - 30, y, w, h: 66 };
    const face = look.id === "holo" ? b.path(sticker, clip(w, 66, 16), tone) : b.box(sticker, tone, look.id === "sakura" ? 33 : 0, look.id === "manga" ? { stroke: look.line, strokeWidth: 5 } : {});
    b.nodes.push(b.group(sticker, [face, b.text(note.text, { x: sticker.x + 16, y: sticker.y, w: w - 32, h: 66 }, 34, text)], { timing: during(end, total), layer: 8, rotate: item.kind === "poster" ? -3 : look.id === "manga" ? -8 : -4,
      animation: reduced ? [] : [anim("scale", look.id === "sakura" ? [[0, .6], [420, 1]] : [[0, 2.4], [190, .94], [280, 1]], "easeIn"), anim("opacity", [[0, 0], [110, 1]])] } as Partial<VideoNode>));
  }
  const late = table.flatMap((p, seat) => p[item.id] ? [] : [input.names[seat] ?? `Игрок ${seat + 1}`]);
  if (late.length && frame === "wide") b.nodes.push(b.text(`Без выбора: ${late.join(", ")}`, { x: area.x, y: 660, w: area.w, h: 30 }, 19, look.muted, { align: "left", body: true, timing: during(end, total) }));
  return { nodes: b.nodes, manifest: b.manifest, total, hits: landed.sort((x, y) => x.at - y.at), accentAt: note ? end : null };
}

export interface SoundCue { at: number; kind: "chip" | "accent"; step: number }
export interface RevealPlan { plan: CompiledVideo; ready: boolean; durationMs: number; cues: SoundCue[]; problems: string[] }
interface Scene { nodes: VideoNode[]; manifest: AssetManifest; total: number }

function compile(input: PlanInput, scenes: Scene[], cues: SoundCue[]): RevealPlan {
  const doc = createVideoDocument({ kind: "top", id: "sorting-reveal", title: "Раскладка", participants: [], format: input.frame === "wide" ? "wide" : "vertical", fps: FPS });
  doc.formatSettings = undefined;
  // The live background of the look shows through. Node wrappers must stay unpainted.
  doc.settings = { background: "transparent", card: { color: input.look.text, background: "transparent", borderWidth: 0, borderColor: "transparent", gradient: null, shadow: null, borderRadius: 0 }, labels: { mode: "never" } };
  doc.scenes = scenes.map((scene, i) => ({ id: `scene-${i}`, block: "custom", duration: { frame: Math.round(scene.total * FPS / 1000) }, nodes: scene.nodes }));
  const { plan, ready, diagnostics } = compileVideo(doc, Object.assign({}, ...scenes.map((s) => s.manifest)) as AssetManifest, { measureText: input.measureText });
  // Fonts are already in document.fonts: the plan must not fetch douga's full files.
  plan.fonts = undefined;
  return { plan, ready, durationMs: scenes.reduce((sum, s) => sum + s.total, 0), cues, problems: diagnostics.filter((d) => d.severity === "error").map((d) => d.code) };
}

/** Only the authorized view crosses this boundary: this round's cards and the opened table. */
export function buildReveal(input: PlanInput, block: PublicBlock, items: PublicItem[], table: Placement[]): RevealPlan {
  const scenes = items.map((item, i) => itemScene(input, block, item, i, table));
  const cues: SoundCue[] = [];
  let from = 0;
  for (const scene of scenes) {
    scene.hits.forEach((hit) => cues.push({ at: from + hit.at + (input.look.id === "manga" ? 160 : 420), kind: "chip", step: hit.category }));
    if (scene.accentAt !== null) cues.push({ at: from + scene.accentAt + 180, kind: "accent", step: 0 });
    from += scene.total;
  }
  return compile(input, scenes, cues);
}

const FINALE_STEP = 520;
/** The opening of the finale: the favourite of every category, block by block. */
export function buildFinalePlan(input: PlanInput, blocks: FinaleBlock[]): RevealPlan {
  const { look, frame, reduced } = input, cues: SoundCue[] = [];
  let from = 0;
  const scenes = blocks.map((block, index): Scene => {
    const b = new Builder(input, `f${index}`), shown = block.leaders.filter((l) => l.items.length);
    const total = 1400 + FINALE_STEP * shown.length + 2600, f = FRAME[frame];
    b.nodes.push(b.text("Итоги вечера", { x: 40, y: 36, w: f.width - 80, h: 56 }, 40, look.text, { motion: reduced ? undefined : { enter: { name: "slide-down", duration: { sec: .5 } } } }),
      b.text(block.title, { x: 40, y: 92, w: f.width - 80, h: 34 }, 22, look.muted, { body: true }));
    const cols = frame === "wide" ? (shown.length <= 5 ? Math.max(1, shown.length) : 5) : shown.length <= 4 ? 2 : 3, rows = Math.max(1, Math.ceil(shown.length / cols)), gap = 28;
    const area: Box = { x: 40, y: 146, w: f.width - 80, h: f.height - 176 }, cellH = (area.h - gap * (rows - 1)) / rows;
    const h = Math.min(cellH - 50, 400), w = Math.min((area.w - gap * (cols - 1)) / cols, h * .74);
    shown.forEach((leader, i) => {
      const category = block.categories.find((c) => c.id === leader.categoryId)!, tone = look.tones[category.tone];
      const row = Math.floor(i / cols), inRow = Math.min(cols, shown.length - row * cols), rowW = inRow * w + (inRow - 1) * gap;
      const x = area.x + (area.w - rowW) / 2 + (i % cols) * (w + gap), y = area.y + row * (cellH + gap) + (cellH - h - 50) / 2, at = 700 + FINALE_STEP * i;
      const chip: Box = { x, y, w, h: 42 }, card: Box = { x, y: y + 52, w, h };
      const face = look.id === "holo" ? b.path(chip, clip(w, 42, 10), tone) : b.box(chip, tone, look.id === "sakura" ? 21 : 0, look.id === "manga" ? { stroke: look.line, strokeWidth: 3 } : {});
      cues.push({ at: from + at + 150, kind: i === shown.length - 1 ? "accent" : "chip", step: i });
      b.nodes.push(b.group({ x, y, w, h: h + 52 }, [face, b.text(`${category.label} · ${leader.count}`, { x: x + 10, y, w: w - 20, h: 42 }, 22, look.onTone), portraitCard(b, leader.items[0]!, card, total - at, Math.min(76, h * .24), look.id === "sakura" || input.plain)],
        { timing: during(at, total), animation: reduced ? [] : [anim("y", [[0, 60], [420, 0]]), anim("opacity", [[0, 0], [240, 1]])] } as Partial<VideoNode>));
    });
    from += total;
    return { nodes: b.nodes, manifest: b.manifest, total };
  });
  return compile(input, scenes, cues);
}
