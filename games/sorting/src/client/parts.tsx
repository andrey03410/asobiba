import type { CSSProperties, ReactNode } from "react";
import { forwardRef, useEffect, useRef, useState } from "react";
import type { PublicItem } from "../finale";
import { visualSchema, type Category, type IconId, type LookId, type Portrait, type SortingVisual } from "../rules";
import { ICON, LOOK, type Look } from "./looks";
import { demoPortraitUri } from "./portraits";

export const parseVisual = (value: unknown): SortingVisual => visualSchema.parse(value ?? {});
export const portraitSrc = (image: Portrait, look: LookId, assetUrl: (id: string) => string) => "asset" in image ? assetUrl(image.asset) : demoPortraitUri(image.demo, look);
/** Small pictures and landscapes are shown whole on their own blur, never stretched. */
export const needsFrame = (width: number, height: number) => width < 225 || height < 300 || width / height > .95;

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)"), update = () => setReduced(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}
/** Fits a fixed design size into the available box. */
export function useFit(width: number, height: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const box = entry!.contentRect;
      if (box.width > 0 && box.height > 0) setScale(Math.min(box.width / width, box.height / height));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [width, height]);
  return { ref, scale };
}

/** How a card is called in running text: the first name of a person, the whole name of a work. */
export const shortName = (item: PublicItem) => item.kind === "poster" ? item.name : item.name.split(" ")[0]!;
/** The table after a reveal by category: a work is put together, people are placed. */
export const buildTitle = (items: PublicItem[]) => items.every((item) => item.kind === "character") ? "Кто кого куда" : items.every((item) => item.kind === "poster") ? "Кто что собрал" : "Кто что куда";
/** One word for everything on the table, for headings and counters. */
export function itemNoun(items: PublicItem[]): string {
  return items.every((item) => item.kind === "character") ? "Персонаж" : items.every((item) => item.kind === "poster") ? "Название" : "Карточка";
}

export function CategoryIcon({ category, size, assetUrl }: { category: Pick<Category, "icon" | "image">; size: number; assetUrl: (id: string) => string }) {
  if (category.image) return <img className="srt-icon" src={assetUrl(category.image.asset)} alt="" style={{ width: size, height: size }} />;
  return <svg className="srt-icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"><path d={ICON[category.icon]} /></svg>;
}
export const Glyph = ({ icon, size }: { icon: IconId; size: number }) => <svg className="k-crown" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"><path d={ICON[icon]} /></svg>;
export const toneOf = (look: Look, category: Pick<Category, "tone">): CSSProperties => ({ "--tone": look.tones[category.tone] }) as CSSProperties;

export function PortraitCard({ item, look, assetUrl, index = 0, alt = true }: { item: PublicItem; look: LookId; assetUrl: (id: string) => string; index?: number; alt?: boolean }) {
  const src = portraitSrc(item.image, look, assetUrl);
  const [odd, setOdd] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); setOdd(false); }, [src]);
  const contain = odd || item.kind === "poster";
  return <div className={`srt-portrait${item.kind === "poster" ? " is-poster" : ""}`} style={{ "--i": index } as CSSProperties}><div className="srt-portrait-in">
    {contain && <img className="srt-blur" src={src} alt="" />}
    {failed ? <span className="srt-letter" role={alt ? "img" : undefined} aria-label={alt ? item.name : undefined}>{item.name.slice(0, 1)}</span>
      : <img className={contain ? "srt-whole" : undefined} src={src} alt={alt ? item.name : ""} onError={() => setFailed(true)}
        onLoad={(event) => setOdd(needsFrame(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight))} />}
  </div></div>;
}
/** A card of the grid: the picture fills the tile, the name lies under it. */
export function Tile({ item, look, assetUrl, index, className = "" }: { item: PublicItem; look: LookId; assetUrl: (id: string) => string; index: number; className?: string }) {
  const src = portraitSrc(item.image, look, assetUrl), whole = item.kind === "poster";
  return <div className={`k-tile${whole ? " is-poster" : ""}${className ? ` ${className}` : ""}`} style={{ "--i": index } as CSSProperties}><span className="k-art">{whole && <img className="k-blur" src={src} alt="" draggable={false} />}<img className={whole ? "k-whole" : undefined} src={src} alt="" draggable={false} /></span><b>{shortName(item)}</b></div>;
}
export const seatStyle = (look: LookId, seat: number) => ({ "--p": LOOK[look].seats[seat % LOOK[look].seats.length], "--on-p": LOOK[look].onTone }) as CSSProperties;
export const Chip = ({ seat, names, look }: { seat: number; names: string[]; look: LookId }) => <span className="k-chip" style={seatStyle(look, seat)}><span>{names[seat]}</span></span>;
/** Shrinks a caption until its longest unbreakable part fits; a word is never torn apart. */
export const fitSize = (text: string, width: number, look: LookId, words = true) => Math.max(11, Math.floor(width / (Math.max(...(words ? text.split(/\s+/) : [text]).map((w) => w.length)) * (LOOK[look].em + .05))));
export function Thumb({ item, look, assetUrl }: { item: PublicItem; look: LookId; assetUrl: (id: string) => string }) {
  return <img className={`srt-thumb${item.kind === "poster" ? " is-poster" : ""}`} src={portraitSrc(item.image, look, assetUrl)} alt="" />;
}

/** The TV stays on through a long talk, a phone waits for its next round. */
export function useAwake(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: { release(): Promise<void> } | null = null, live = true;
    const ask = () => { if (document.visibilityState === "visible") void navigator.wakeLock.request("screen").then((l) => { if (live) lock = l; else void l.release(); }).catch(() => {}); };
    ask(); document.addEventListener("visibilitychange", ask);
    return () => { live = false; document.removeEventListener("visibilitychange", ask); void lock?.release().catch(() => {}); };
  }, [active]);
}

const CLOUDS = [[44, 7, .8, 60], [-1, 24, 1.1, 85], [90, 30, 1.25, 50], [62, 17, .5, 100]], LAMPS = [[4, 46, 1.5, 0], [95, 38, 1.9, 1.2], [89, 70, 1.1, .5], [11, 78, 1, 1.8]], FIRES = [[18, 26, 0], [80, 20, .9], [52, 40, 1.7]];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const PETALS = [[94, 26, 2, 15], [79, 18, 9, 19], [64, 22, 5, 17], [47, 16, 13, 21], [33, 24, 7, 18], [20, 18, 15, 20], [101, 20, 11, 16]];
/** The living background of a look. It keeps running through every phase. */
export function Backdrop({ look, visual, burst = false, assetUrl }: { look: LookId; visual: SortingVisual; burst?: boolean; assetUrl: (id: string) => string }) {
  return <div className="srt-backdrop" aria-hidden="true">
    {visual.background && <div className="srt-own-bg" style={{ backgroundImage: `url("${assetUrl(visual.background.asset)}")` }} />}
    {look === "holo" && <><div className="srt-floor" /><div className="srt-haze" /></>}
    {look === "manga" && <>{burst && <div className="srt-speed" />}<div className="srt-tone" /></>}
    {look === "sakura" && <><div className="srt-moon" />{PETALS.map(([x, size, delay, time], i) => <i key={i} className="srt-petal" style={{ left: `${x}%`, width: size, height: size! * .72, animationDelay: `-${delay}s`, animationDuration: `${time}s` }} />)}</>}
    {look === "arcade" && <><div className="a-hill" /><div className="a-hill a-near" />{CLOUDS.map(([x, y, z, time], i) => <i key={i} className="a-cloud" style={{ left: `${x}%`, top: `${y}%`, "--z": z, animationDuration: `${time}s`, animationDelay: `-${i * 9}s` } as CSSProperties} />)}{burst && <div className="a-flash" />}<div className="a-ground" /></>}
    {look === "matsuri" && <><div className="m-glow" />{burst && FIRES.map(([x, y, delay], i) => <svg key={i} className="m-fire" viewBox="-50 -50 100 100" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }}>{range(16).map((k) => <path key={k} d={`M0 ${k % 2 ? -20 : -14}V${k % 2 ? -44 : -30}`} transform={`rotate(${k * 22.5})`} />)}</svg>)}
      {LAMPS.map(([x, y, z, delay], i) => <i key={i} className="m-lamp m-far" style={{ left: `${x}%`, top: `${y}%`, "--z": z, animationDelay: `-${delay}s` } as CSSProperties} />)}<div className="m-roofs" /><div className="m-garland">{range(15).map((i) => <i key={i} className="m-lamp" style={{ "--drop": `${[3, 7, 9, 7][i % 4]}px`, animationDelay: `-${(i * .37).toFixed(2)}s` } as CSSProperties} />)}</div></>}
  </div>;
}
export const Root = forwardRef<HTMLElement, { look: LookId; className?: string; children: ReactNode; label: string }>(function Root({ look, className, children, label }, ref) {
  const l = LOOK[look];
  return <section ref={ref} className={`srt srt-${look}${className ? ` ${className}` : ""}`} aria-label={label} style={{ "--bg": l.bg, "--ink": l.text, "--muted": l.muted, "--panel": l.panel, "--line": l.line, "--accent": l.accent, "--on-accent": l.onAccent, "--on-tone": l.onTone, "--head": `"${l.family}"`, "--size": l.size } as CSSProperties}>{children}</section>;
});
