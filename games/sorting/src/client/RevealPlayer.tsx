import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { MeasureText } from "@douga/video/typography-types";
import type { FinaleBlock, Placement, PublicItem } from "../finale";
import type { PublicBlock } from "../game";
import type { SortingRules, SortingVisual } from "../rules";
import { BODY_FAMILY, LOOK } from "./looks";
import { useArt, useFit } from "./parts";
import type { Frame } from "./layout";
import type { PlanInput, RevealPlan } from "./reveal-plan";
import { playCues } from "./sound";

/** The douga engine is large: only a screen that shows a reveal downloads it. */
const engine = () => Promise.all([import("./reveal-plan"), import("@douga/player/InteractivePlayer")]);
const Player = lazy(() => import("@douga/player/InteractivePlayer").then((m) => ({ default: m.InteractivePlayer })));
export function preloadEngine() { void engine().catch(() => {}); }

let context: CanvasRenderingContext2D | null = null;
const FAMILY: Record<string, string> = { manrope: BODY_FAMILY, ...Object.fromEntries(Object.values(LOOK).map((l) => [l.font, l.family])) };
const measureText: MeasureText = (text, style) => {
  context ??= document.createElement("canvas").getContext("2d");
  const id = `${style.font}-${style.weight}-normal`;
  if (!context) return { width: text.length * style.fontSize * .6, fonts: [id], missing: [] };
  context.font = `${style.weight} ${style.fontSize}px "${FAMILY[style.font] ?? BODY_FAMILY}", sans-serif`;
  return { width: context.measureText(text).width + Math.max(0, [...text].length - 1) * style.letterSpacing, fonts: [id], missing: [] };
};
/** Measuring before the face arrives would lay text out by the wrong widths. */
export async function loadFonts(look: SortingVisual["look"]) {
  const faces = [`700 40px "${LOOK[look].family}"`, `700 40px "${BODY_FAMILY}"`];
  await Promise.race([Promise.all(faces.map((face) => document.fonts.load(face, "Ая Kiss"))), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
}

class Boundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

interface Props {
  visual: SortingVisual; tempo: SortingRules["tempo"]; frame: Frame; reduced: boolean; names: string[]; assetUrl: (id: string) => string;
  startedAt: number; clockOffset: number; muted: boolean; paused: boolean;
  content: { kind: "reveal"; block: PublicBlock; items: PublicItem[]; table: Placement[] } | { kind: "finale"; blocks: FinaleBlock[] };
  onDuration?: (ms: number) => void;
  onFail: () => void;
}
/** Plays a plan in step with the server clock: a late viewer joins at the right moment. */
export function RevealPlayer({ visual, tempo, frame, reduced, names, assetUrl, startedAt, clockOffset, muted, paused, content, onDuration, onFail }: Props) {
  const look = LOOK[visual.look];
  const shown = content.kind === "reveal" ? content.items : content.blocks.flatMap((b) => b.leaders.flatMap((l) => l.items.slice(0, 1)));
  const art = useArt(shown, visual.look, assetUrl);
  const [built, setBuilt] = useState<RevealPlan | null>(null);
  const key = JSON.stringify([content, names, visual, tempo, frame, reduced]);
  useEffect(() => {
    if (!art) return;
    let active = true;
    void Promise.all([engine(), loadFonts(visual.look)]).then(([[plans]]) => {
      if (!active) return;
      const input: PlanInput = { look, frame, tempo, reduced, art, names, plain: Boolean(visual.background), measureText, categoryArt: (c) => c.image ? assetUrl(c.image.asset) : null };
      const next = content.kind === "reveal" ? plans.buildReveal(input, content.block, content.items, content.table) : plans.buildFinalePlan(input, content.blocks);
      if (!next.ready) { onFail(); return; }
      setBuilt(next); onDuration?.(next.durationMs);
    }).catch(() => { if (active) onFail(); });
    return () => { active = false; };
    // The key covers every input that changes the picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, art]);
  // The match clock stands still during a pause; the offset catches up when it ends.
  const frozen = useMemo(() => paused ? Date.now() + clockOffset : null, [paused]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = useCallback(() => frozen ?? Date.now() + clockOffset, [clockOffset, frozen]);
  useEffect(() => {
    if (!built || muted || paused || !visual.sound) return;
    return playCues(look, built.cues, Date.now() + clockOffset - startedAt);
  }, [built, muted, paused, visual.sound, look, startedAt, clockOffset]);
  const style = useMemo(() => ({ position: "absolute", inset: 0 }) as const, []);
  if (!built) return null;
  return <Boundary onFail={onFail}><Suspense fallback={null}><Player plan={built.plan} startedAt={startedAt} now={now} paused={paused} muted style={style} onEvent={(event) => { if (event.type === "error") onFail(); }} /></Suspense></Boundary>;
}

/** Fixed-size stage of the plan, scaled as one picture. */
export function FrameBox({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const { ref, scale } = useFit(width, height);
  return <div className="srt-fit" ref={ref}><div className="srt-canvas" style={{ width, height, transform: `translate(-50%, -50%) scale(${scale})` }}>{children}</div></div>;
}
