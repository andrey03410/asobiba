export const LOOK_IDS = ["holo", "manga", "sakura", "arcade", "matsuri"] as const;
export type LookId = (typeof LOOK_IDS)[number];
export const TONES = ["love", "gold", "danger", "fire", "fresh", "calm", "sky", "magic", "neutral", "dark"] as const;
/** A colour by meaning; the exact one belongs to a look. */
export type Tone = (typeof TONES)[number];

/** A look is one finished composition. Agents pick it by name, developers tune it here. */
export interface Look {
  id: LookId;
  bg: string; text: string; muted: string; panel: string; line: string; accent: string; onAccent: string;
  /** Text on a filled category chip. */
  onTone: string;
  tones: Record<Tone, string>;
  /** One colour per seat, 1–8, as far apart as the palette allows. */
  seats: readonly string[];
  /** CSS family; the preview knows it without the `Douga ` prefix. */
  family: string;
  upper: boolean;
  /** Average glyph width in em: fits labels without measuring. */
  em: number;
  /** Optical size: a condensed or a small-eyed face needs more pixels. */
  size: number;
  /** Timbre of the reveal: base frequency and wave. */
  sound: { wave: OscillatorType; base: number };
}
export const LOOK: Record<LookId, Look> = {
  holo: { id: "holo", bg: "#060c16", text: "#eaf6fb", muted: "#9bb8c6", panel: "#0d1a29", line: "#2b5a70", accent: "#6fe3ff", onAccent: "#062033", onTone: "#14070c",
    tones: { love: "#ff9ccc", gold: "#ffd27a", danger: "#ff7a63", fire: "#ffab5e", fresh: "#7ff0b2", calm: "#7fd6d0", sky: "#8ab8ff", magic: "#c7a6ff", neutral: "#c4d3dc", dark: "#97a5bd" },
    seats: ["#ffd27a", "#ff9ccc", "#7ff0b2", "#8ab8ff", "#ffab5e", "#c7a6ff", "#7fd6d0", "#c4d3dc"],
    family: "Douga Rubik", upper: false, em: .6, size: 1, sound: { wave: "sine", base: 660 } },
  manga: { id: "manga", bg: "#eeefeb", text: "#111111", muted: "#4c4d47", panel: "#ffffff", line: "#111111", accent: "#c91d29", onAccent: "#ffffff", onTone: "#ffffff",
    tones: { love: "#c2185b", gold: "#855700", danger: "#111111", fire: "#b03a0c", fresh: "#1c7040", calm: "#2b6673", sky: "#1d5fae", magic: "#6a3fb0", neutral: "#5f605a", dark: "#5a4636" },
    seats: ["#c91d29", "#1d5fae", "#1c7040", "#6a3fb0", "#855700", "#2b6673", "#c2185b", "#5f605a"],
    family: "Douga Oswald", upper: true, em: .5, size: 1.15, sound: { wave: "square", base: 196 } },
  sakura: { id: "sakura", bg: "#f9e6ea", text: "#3b1f33", muted: "#6d4a62", panel: "#fff8f7", line: "#e3b9c4", accent: "#a82a57", onAccent: "#ffffff", onTone: "#ffffff",
    tones: { love: "#b02d5c", gold: "#80590c", danger: "#4b3c78", fire: "#a8431f", fresh: "#3f6b3a", calm: "#2f6b74", sky: "#35629c", magic: "#7b3fa0", neutral: "#6d5a66", dark: "#3b2a3a" },
    seats: ["#b02d5c", "#35629c", "#80590c", "#3f6b3a", "#7b3fa0", "#2f6b74", "#a8431f", "#6d5a66"],
    family: "Douga Cormorant Garamond", upper: false, em: .52, size: 1.22, sound: { wave: "triangle", base: 523 } },
  arcade: { id: "arcade", bg: "#9bdcff", text: "#1b1b4b", muted: "#3a4478", panel: "#ffffff", line: "#1b1b4b", accent: "#d11f3a", onAccent: "#ffffff", onTone: "#ffffff",
    tones: { love: "#c2185b", gold: "#855700", danger: "#1b1b4b", fire: "#b03a0c", fresh: "#17703a", calm: "#146a78", sky: "#1f55c4", magic: "#6a35b5", neutral: "#56597a", dark: "#5a3a2a" },
    seats: ["#d11f3a", "#1f55c4", "#17703a", "#6a35b5", "#855700", "#146a78", "#c2185b", "#56597a"],
    family: "Handjet", upper: false, em: .42, size: 1.3, sound: { wave: "square", base: 392 } },
  matsuri: { id: "matsuri", bg: "#2a0a14", text: "#fff1dc", muted: "#e2b6a6", panel: "#48141f", line: "#8f3a38", accent: "#ffc24a", onAccent: "#2e1004", onTone: "#260a10",
    tones: { love: "#ff9ab8", gold: "#ffcf5a", danger: "#ff7d5e", fire: "#ffa14d", fresh: "#b2e07f", calm: "#86dccf", sky: "#a3c2ff", magic: "#d9b0ff", neutral: "#e0d0cc", dark: "#b9a3a3" },
    seats: ["#ffcf5a", "#ff9ab8", "#86dccf", "#a3c2ff", "#b2e07f", "#d9b0ff", "#ffa14d", "#e0d0cc"],
    family: "Dela Gothic One", upper: false, em: .66, size: .84, sound: { wave: "triangle", base: 294 } },
};
export const BODY_FAMILY = "Douga Manrope";
