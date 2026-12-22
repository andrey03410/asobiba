import type { CSSProperties, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PublicCharacter } from "../finale";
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

/** A small or landscape picture whole on its own blur, baked into one 3:4 portrait: the engine cannot clip a blur. */
function framed(image: HTMLImageElement): string {
  const small = document.createElement("canvas"), canvas = document.createElement("canvas");
  const cover = (ctx: CanvasRenderingContext2D, w: number, h: number, fit: "min" | "max") => {
    const scale = Math[fit](w / image.naturalWidth, h / image.naturalHeight), iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
    ctx.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
  };
  small.width = 12; small.height = 16; canvas.width = 600; canvas.height = 800;
  const tiny = small.getContext("2d"), ctx = canvas.getContext("2d");
  if (!tiny || !ctx) return image.src;
  cover(tiny, 12, 16, "max");
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, 600, 800);
  cover(ctx, 600, 800, "min");
  return canvas.toDataURL("image/jpeg", .9);
}

const known = new Map<string, Promise<string>>();
/** Decoded and ready to draw: what the plan should show for a source. */
function loadArt(src: string): Promise<string> {
  let pending = known.get(src);
  if (!pending) {
    pending = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => { try { resolve(needsFrame(image.naturalWidth, image.naturalHeight) ? framed(image) : src); } catch { resolve(src); } };
      image.onerror = () => { known.delete(src); resolve(src); };
      image.src = src;
    });
    known.set(src, pending);
    if (known.size > 200) known.delete(known.keys().next().value!);
  }
  return pending;
}
/** Portraits measured and decoded before the reveal starts; null while loading. */
export function useArt(images: Portrait[], look: LookId, assetUrl: (id: string) => string): ((image: Portrait) => string) | null {
  const sources = images.map((image) => portraitSrc(image, look, assetUrl)), key = sources.join("\n");
  const [loaded, setLoaded] = useState<{ key: string; art: Map<string, string> } | null>(null);
  useEffect(() => {
    let active = true;
    void Promise.all(sources.map(loadArt)).then((list) => { if (active) setLoaded({ key, art: new Map(list.map((art, i) => [sources[i]!, art])) }); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return useMemo(() => {
    if (loaded?.key !== key) return null;
    return (image) => { const src = portraitSrc(image, look, assetUrl); return loaded.art.get(src) ?? src; };
  }, [loaded, key, look, assetUrl]);
}

export function CategoryIcon({ category, size, assetUrl }: { category: Category; size: number; assetUrl: (id: string) => string }) {
  if (category.image) return <img className="srt-icon" src={assetUrl(category.image.asset)} alt="" style={{ width: size, height: size }} />;
  return <svg className="srt-icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"><path d={ICON[category.icon]} /></svg>;
}
export const toneOf = (look: Look, category: Category): CSSProperties => ({ "--tone": look.tones[category.tone] }) as CSSProperties;

export function PortraitCard({ item, look, assetUrl, index = 0, alt = true }: { item: PublicCharacter; look: LookId; assetUrl: (id: string) => string; index?: number; alt?: boolean }) {
  const src = portraitSrc(item.image, look, assetUrl);
  const [contain, setContain] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); setContain(false); }, [src]);
  return <div className="srt-portrait" style={{ "--i": index } as CSSProperties}><div className="srt-portrait-in">
    {contain && <img className="srt-blur" src={src} alt="" />}
    {failed ? <span className="srt-letter" role={alt ? "img" : undefined} aria-label={alt ? item.name : undefined}>{item.name.slice(0, 1)}</span>
      : <img className={contain ? "srt-whole" : undefined} src={src} alt={alt ? item.name : ""} onError={() => setFailed(true)}
        onLoad={(event) => setContain(needsFrame(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight))} />}
  </div></div>;
}
export function Thumb({ item, look, assetUrl }: { item: PublicCharacter; look: LookId; assetUrl: (id: string) => string }) {
  return <img className="srt-thumb" src={portraitSrc(item.image, look, assetUrl)} alt="" />;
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
