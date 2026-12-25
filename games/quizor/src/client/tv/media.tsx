import { VideoStage } from "@asobiba/video/client";
import { useState, type ReactNode } from "react";
import type { QuizorView } from "../../game";
import { blockDuration, type Block } from "../../rules";
import { Content } from "../Blocks";

interface Placed { block: Block; startedAt: number; active: boolean }
const flat = (blocks: Block[]): Block[] => blocks.flatMap((b) => (b.type === "group" ? flat(b.blocks ?? []) : [b]));
/** Blocks on the screen with their own start: a finished one keeps its place in time. */
function placed(blocks: Block[], index: number, startedAt: number): Placed[] {
  let at = startedAt - blocks.slice(0, index).reduce((sum, b) => sum + blockDuration(b), 0);
  return blocks.flatMap((block, i) => {
    const own = { startedAt: at, active: i === index };
    at += blockDuration(block);
    return flat([block]).map((b) => ({ ...own, block: b }));
  });
}
export interface Shown {
  scene: boolean;
  video: Placed | null;
  images: Placed[];
  audio: Placed[];
  /** Words of the blocks, the newest last. */
  texts: Placed[];
  /** Something to look at or to follow with the ears. */
  visual: boolean;
}
export function shownMedia(view: QuizorView, now: number): Shown {
  const revealing = view.phase === "reveal", blocks = revealing ? view.reveal : view.blocks;
  const list = placed(blocks, revealing ? (view.revealIndex ?? 0) : view.blockIndex, (revealing ? view.revealBlockStartedAt ?? view.revealStartedAt : view.blockStartedAt) ?? now);
  const of = (test: (b: Block) => boolean) => list.filter((p) => test(p.block));
  const video = of((b) => b.type === "video" && !b.audioOnly).at(-1) ?? null, audio = of((b) => b.type === "audio" || (b.type === "video" && Boolean(b.audioOnly)));
  const scene = Boolean(view.video), images = scene || video ? [] : of((b) => b.type === "image").slice(-4);
  return { scene, video: scene ? null : video, images, audio, texts: of((b) => b.type === "text" || b.type === "pause"), visual: scene || Boolean(video) || images.length > 0 || audio.length > 0 };
}

export const Wave = ({ bars = 44 }: { bars?: number }) => <div className="q-wave" aria-hidden="true">{Array.from({ length: bars }, (_, i) => <i key={i} style={{ "--h": `${(28 + Math.abs(Math.sin(i * 1.7) * 48 + Math.sin(i * .6) * 24)).toFixed(0)}%`, "--i": i } as React.CSSProperties} />)}</div>;
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

interface Props { shown: Shown; view: QuizorView; now: number; muted: boolean; paused: boolean; assetUrl(id: string): string; lobbyId?: string; clockOffset: number }
export function Media({ shown, view, now, muted, paused, assetUrl, lobbyId, clockOffset }: Props) {
  // Listening again is free here: the host decides when to go on.
  const block = (p: Placed, i: number): ReactNode => <Content key={`${i}:${p.block.asset}`} blocks={[]} block={{ ...p.block, caption: undefined, replays: p.block.replays ?? 20 }} active={p.active} startedAt={p.startedAt} now={now} muted={muted} paused={paused} assetUrl={assetUrl} />;
  const sound = shown.audio.at(-1), audio = shown.audio.map(block), caption = [...shown.images, ...(shown.video ? [shown.video] : [])].map((p) => p.block.caption).filter(Boolean).at(-1);
  if (shown.scene && view.video && lobbyId) return <div className="q-med q-med-video"><div className="q-art"><VideoStage className="q-scene" directive={view.video} preload={view.videoPreload} lobbyId={lobbyId} clockOffset={clockOffset} paused={paused} muted={muted} /></div>{audio}</div>;
  if (shown.video) {
    const length = blockDuration(shown.video.block), done = Math.min(1, Math.max(0, (now - shown.video.startedAt) / length));
    return <div className="q-med q-med-video"><div className="q-art">{block(shown.video, 0)}</div><div className="q-track"><i style={{ width: `${(done * 100).toFixed(1)}%` }} /></div>{audio}</div>;
  }
  if (shown.images.length) return <div className={`q-med q-med-image${shown.images.length > 1 ? " is-grid" : ""}`} data-n={shown.images.length}><div className="q-art">{shown.images.map(block)}</div>{caption && <p className="q-caption">{caption}</p>}{audio}</div>;
  if (sound) {
    const length = blockDuration(sound.block), at = Math.min(length, Math.max(0, now - sound.startedAt)), playing = sound.active && at < length && !paused;
    return <div className={`q-med q-med-audio${playing ? "" : " is-quiet"}`}><Wave /><div className="q-track"><i style={{ width: `${(at / length * 100).toFixed(1)}%` }} /></div><p><span>{sound.block.caption ?? (playing ? "Играет фрагмент" : "Фрагмент прозвучал")}</span><span>{clock(at)} / {clock(length)}</span></p>{audio}</div>;
  }
  return null;
}

/** A picture with marks laid over it: the box takes the exact shape of the picture. */
export function Shot({ src, children, onPick }: { src: string; children?: ReactNode; onPick?: (point: { x: number; y: number }) => void }) {
  const [shape, setShape] = useState(1.6);
  return <div className="q-shot" style={{ "--ar": shape } as React.CSSProperties} onClick={onPick && ((e) => { const r = e.currentTarget.getBoundingClientRect(); onPick({ x: +Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)).toFixed(4), y: +Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)).toFixed(4) }); })}>
    <img src={src} alt="" draggable={false} onLoad={(e) => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; if (w && h) setShape(w / h); }} />{children}</div>;
}
