import type { CSSProperties, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicItem } from "../finale";
import { visualSchema, type Category, type LookId, type Portrait, type SortingVisual } from "../rules";
import { ICON, LOOK, type Look } from "./looks";
import { demoPortraitUri } from "./portraits";

export const parseVisual = (value: unknown): SortingVisual => visualSchema.parse(value ?? {});
export const portraitSrc = (image: Portrait, look: LookId, assetUrl: (id: string) => string) => "asset" in image ? assetUrl(image.asset) : demoPortraitUri(image.demo, look);
/** Small pictures and landscapes are shown whole on their own blur, never stretched. */
export const needsFrame = (width: number, height: number) => width < 225 || height < 300 || width / height > .95;

export function useNow(offset: number, active: boolean, every = 100): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now() + offset);
    const timer = window.setInterval(() => setNow(Date.now() + offset), every);
    return () => window.clearInterval(timer);
  }, [offset, active, every]);
  return now;
}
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

/** A picture whole on its own blur, baked for its card: the engine cannot clip a blur. */
function framed(image: HTMLImageElement, width: number, height: number): string {
  const small = document.createElement("canvas"), canvas = document.createElement("canvas");
  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, fit: "min" | "max") => {
    const scale = Math[fit](w / image.naturalWidth, h / image.naturalHeight), iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
    ctx.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
  };
  small.width = 12; small.height = Math.max(4, Math.round(12 * height / width));
  canvas.width = Math.round(width * 1.5); canvas.height = Math.round(height * 1.5);
  const tiny = small.getContext("2d"), ctx = canvas.getContext("2d");
  if (!tiny || !ctx) return image.src;
  draw(tiny, small.width, small.height, "max");
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
  draw(ctx, canvas.width, canvas.height, "min");
  return canvas.toDataURL("image/jpeg", .92);
}

const known = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(src: string): Promise<HTMLImageElement | null> {
  let pending = known.get(src);
  if (!pending) {
    pending = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => { known.delete(src); resolve(null); };
      image.src = src;
    });
    known.set(src, pending);
    if (known.size > 200) known.delete(known.keys().next().value!);
  }
  return pending;
}
/** Source of a picture that fills a card of this size. */
export type Art = (item: PublicItem, width: number, height: number) => string;
/** Pictures measured and decoded before the reveal starts; null while loading. */
export function useArt(items: PublicItem[], look: LookId, assetUrl: (id: string) => string): Art | null {
  const sources = items.map((item) => portraitSrc(item.image, look, assetUrl)), key = sources.join("\n");
  const [loaded, setLoaded] = useState<{ key: string; images: Map<string, HTMLImageElement | null> } | null>(null);
  useEffect(() => {
    let active = true;
    void Promise.all(sources.map(loadImage)).then((list) => { if (active) setLoaded({ key, images: new Map(list.map((image, i) => [sources[i]!, image])) }); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return useMemo(() => {
    if (loaded?.key !== key) return null;
    return (item, width, height) => {
      const src = portraitSrc(item.image, look, assetUrl), image = loaded.images.get(src);
      if (!image || !(item.kind === "poster" || needsFrame(image.naturalWidth, image.naturalHeight))) return src;
      try { return framed(image, width, height); } catch { return src; }
    };
  }, [loaded, key, look, assetUrl]);
}

/** How a card is called in running text: the first name of a person, the whole name of a work. */
export const shortName = (item: PublicItem) => item.kind === "poster" ? item.name : item.name.split(" ")[0]!;
/** One word for everything on the table, for headings and counters. */
export function itemNoun(items: PublicItem[]): string {
  return items.every((item) => item.kind === "character") ? "Персонаж" : items.every((item) => item.kind === "poster") ? "Название" : "Карточка";
}

export function CategoryIcon({ category, size, assetUrl }: { category: Category; size: number; assetUrl: (id: string) => string }) {
  if (category.image) return <img className="srt-icon" src={assetUrl(category.image.asset)} alt="" style={{ width: size, height: size }} />;
  return <svg className="srt-icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"><path d={ICON[category.icon]} /></svg>;
}
export const toneOf = (look: Look, category: Category): CSSProperties => ({ "--tone": look.tones[category.tone] }) as CSSProperties;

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
export function Thumb({ item, look, assetUrl }: { item: PublicItem; look: LookId; assetUrl: (id: string) => string }) {
  return <img className={`srt-thumb${item.kind === "poster" ? " is-poster" : ""}`} src={portraitSrc(item.image, look, assetUrl)} alt="" />;
}

const PETALS = [[94, 26, 2, 15], [79, 18, 9, 19], [64, 22, 5, 17], [47, 16, 13, 21], [33, 24, 7, 18], [20, 18, 15, 20], [101, 20, 11, 16]];
/** The living background of a look. It keeps running through every phase. */
export function Backdrop({ look, visual, burst = false, assetUrl }: { look: LookId; visual: SortingVisual; burst?: boolean; assetUrl: (id: string) => string }) {
  return <div className="srt-backdrop" aria-hidden="true">
    {visual.background && <div className="srt-own-bg" style={{ backgroundImage: `url("${assetUrl(visual.background.asset)}")` }} />}
    {look === "holo" && <><div className="srt-floor" /><div className="srt-haze" /></>}
    {look === "manga" && <>{burst && <div className="srt-speed" />}<div className="srt-tone" /></>}
    {look === "sakura" && <><div className="srt-moon" />{PETALS.map(([x, size, delay, time], i) => <i key={i} className="srt-petal" style={{ left: `${x}%`, width: size, height: size! * .72, animationDelay: `-${delay}s`, animationDuration: `${time}s` }} />)}</>}
  </div>;
}
export function Root({ look, className, children, label }: { look: LookId; className?: string; children: ReactNode; label: string }) {
  const l = LOOK[look];
  return <section className={`srt srt-${look}${className ? ` ${className}` : ""}`} aria-label={label} style={{ "--bg": l.bg, "--ink": l.text, "--muted": l.muted, "--panel": l.panel, "--line": l.line, "--accent": l.accent, "--on-accent": l.onAccent, "--on-tone": l.onTone, "--head": `"${l.family}"`, "--size": l.size } as CSSProperties}>{children}</section>;
}
