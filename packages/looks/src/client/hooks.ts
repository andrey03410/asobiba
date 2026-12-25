import { useEffect, useRef, useState } from "react";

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
