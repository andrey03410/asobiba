import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import type { PublicItem } from "../finale";
import { visualSchema, type Category, type IconId, type LookId, type Portrait, type SortingVisual } from "../rules";
import { ICON, LOOK, type Look } from "./looks";
import { demoPortraitUri } from "./portraits";

export { Backdrop, Root, useAwake, useFit, useReducedMotion } from "@asobiba/looks/client";

export const parseVisual = (value: unknown): SortingVisual => visualSchema.parse(value ?? {});
export const portraitSrc = (image: Portrait, look: LookId, assetUrl: (id: string) => string) => "asset" in image ? assetUrl(image.asset) : demoPortraitUri(image.demo, look);
/** Small pictures and landscapes are shown whole on their own blur, never stretched. */
export const needsFrame = (width: number, height: number) => width < 225 || height < 300 || width / height > .95;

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
