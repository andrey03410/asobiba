import type { CSSProperties, ReactNode } from "react";
import { forwardRef } from "react";
import { LOOK, type LookId } from "../looks";

const CLOUDS = [[44, 7, .8, 60], [-1, 24, 1.1, 85], [90, 30, 1.25, 50], [62, 17, .5, 100]], LAMPS = [[4, 46, 1.5, 0], [95, 38, 1.9, 1.2], [89, 70, 1.1, .5], [11, 78, 1, 1.8]], FIRES = [[18, 26, 0], [80, 20, .9], [52, 40, 1.7]];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const PETALS = [[94, 26, 2, 15], [79, 18, 9, 19], [64, 22, 5, 17], [47, 16, 13, 21], [33, 24, 7, 18], [20, 18, 15, 20], [101, 20, 11, 16]];
/** The living background of a look. It keeps running through every phase. */
export function Backdrop({ look, background, burst = false, assetUrl, prefix = "srt" }: { look: LookId; background?: string; burst?: boolean; assetUrl: (id: string) => string; prefix?: string }) {
  return <div className={`${prefix}-backdrop`} aria-hidden="true">
    {background && <div className={`${prefix}-own-bg`} style={{ backgroundImage: `url("${assetUrl(background)}")` }} />}
    {look === "holo" && <><div className={`${prefix}-floor`} /><div className={`${prefix}-haze`} /></>}
    {look === "manga" && <>{burst && <div className={`${prefix}-speed`} />}<div className={`${prefix}-tone`} /></>}
    {look === "sakura" && <><div className={`${prefix}-moon`} />{PETALS.map(([x, size, delay, time], i) => <i key={i} className={`${prefix}-petal`} style={{ left: `${x}%`, width: size, height: size! * .72, animationDelay: `-${delay}s`, animationDuration: `${time}s` }} />)}</>}
    {look === "arcade" && <><div className="a-hill" /><div className="a-hill a-near" />{CLOUDS.map(([x, y, z, time], i) => <i key={i} className="a-cloud" style={{ left: `${x}%`, top: `${y}%`, "--z": z, animationDuration: `${time}s`, animationDelay: `-${i * 9}s` } as CSSProperties} />)}{burst && <div className="a-flash" />}<div className="a-ground" /></>}
    {look === "matsuri" && <><div className="m-glow" />{burst && FIRES.map(([x, y, delay], i) => <svg key={i} className="m-fire" viewBox="-50 -50 100 100" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }}>{range(16).map((k) => <path key={k} d={`M0 ${k % 2 ? -20 : -14}V${k % 2 ? -44 : -30}`} transform={`rotate(${k * 22.5})`} />)}</svg>)}
      {LAMPS.map(([x, y, z, delay], i) => <i key={i} className="m-lamp m-far" style={{ left: `${x}%`, top: `${y}%`, "--z": z, animationDelay: `-${delay}s` } as CSSProperties} />)}<div className="m-roofs" /><div className="m-garland">{range(15).map((i) => <i key={i} className="m-lamp" style={{ "--drop": `${[3, 7, 9, 7][i % 4]}px`, animationDelay: `-${(i * .37).toFixed(2)}s` } as CSSProperties} />)}</div></>}
  </div>;
}
export const Root = forwardRef<HTMLElement, { look: LookId; className?: string; children: ReactNode; label: string; prefix?: string; style?: CSSProperties }>(function Root({ look, className, children, label, prefix = "srt", style }, ref) {
  const l = LOOK[look];
  return <section ref={ref} className={`${prefix} ${prefix}-${look}${className ? ` ${className}` : ""}`} aria-label={label} style={{ "--bg": l.bg, "--ink": l.text, "--muted": l.muted, "--panel": l.panel, "--line": l.line, "--accent": l.accent, "--on-accent": l.onAccent, "--on-tone": l.onTone, "--head": `"${l.family}"`, "--size": l.size, ...style } as CSSProperties}>{children}</section>;
});
