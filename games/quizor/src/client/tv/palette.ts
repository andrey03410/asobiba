import { LOOK, portraitUri, type LookId } from "@asobiba/looks";
import type { CSSProperties } from "react";

/** Seats in the order they join, so that the first ones differ most and never read as right or wrong. */
const ORDER: Record<LookId, readonly number[]> = {
  holo: [0, 1, 5, 3, 4, 6, 7, 2], manga: [1, 3, 4, 5, 6, 7, 2, 0], sakura: [1, 4, 2, 5, 0, 7, 6, 3], arcade: [1, 3, 4, 5, 6, 7, 2, 0], matsuri: [0, 1, 2, 3, 5, 6, 7, 4],
};
const GOOD: Record<LookId, string> = { holo: "#7ff0b2", manga: "#1c7040", sakura: "#3f6b3a", arcade: "#17703a", matsuri: "#b2e07f" };
const BAD: Record<LookId, string> = { holo: "#ff8f7a", manga: "#c91d29", sakura: "#a8431f", arcade: "#c0182f", matsuri: "#ff8a6d" };
const HALF: Record<LookId, string> = { holo: "#ffd27a", manga: "#855700", sakura: "#80590c", arcade: "#855700", matsuri: "#ffcf5a" };

export const seatColor = (look: LookId, seat: number) => LOOK[look].seats[ORDER[look][seat % 8]!]!;
export const markColors = (look: LookId) => ({ ok: GOOD[look], no: BAD[look], part: HALF[look] });
/** Pixel digits of the arcade face are hard to tell apart from afar: numbers borrow another one. */
export const lookStyle = (look: LookId) => ({ "--good": GOOD[look], "--bad": BAD[look], "--half": HALF[look], ...(look === "arcade" ? { "--head": `QDigits,"${LOOK.arcade.family}"` } : {}) } as CSSProperties);

const faces = new Map<LookId, string>();
export function hostFace(look: LookId): string {
  if (!faces.has(look)) faces.set(look, portraitUri(2, look));
  return faces.get(look)!;
}
