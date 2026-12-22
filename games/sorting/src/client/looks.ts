import type { IconId, LookId, Tone } from "../rules";

/** A look is one finished composition. Agents pick it by name, developers tune it here. */
export interface Look {
  id: LookId;
  bg: string; text: string; muted: string; panel: string; line: string; accent: string; onAccent: string;
  /** Text on a filled category chip. */
  onTone: string;
  tones: Record<Tone, string>;
  /** douga font id; CSS family is `Douga …`, the same face in both renderers. */
  font: "rubik" | "oswald" | "cormorant-garamond";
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
    font: "rubik", family: "Douga Rubik", upper: false, em: .6, size: 1, sound: { wave: "sine", base: 660 } },
  manga: { id: "manga", bg: "#eeefeb", text: "#111111", muted: "#4c4d47", panel: "#ffffff", line: "#111111", accent: "#c91d29", onAccent: "#ffffff", onTone: "#ffffff",
    tones: { love: "#c2185b", gold: "#855700", danger: "#111111", fire: "#b03a0c", fresh: "#1c7040", calm: "#2b6673", sky: "#1d5fae", magic: "#6a3fb0", neutral: "#5f605a", dark: "#5a4636" },
    font: "oswald", family: "Douga Oswald", upper: true, em: .5, size: 1.15, sound: { wave: "square", base: 196 } },
  sakura: { id: "sakura", bg: "#f9e6ea", text: "#3b1f33", muted: "#6d4a62", panel: "#fff8f7", line: "#e3b9c4", accent: "#a82a57", onAccent: "#ffffff", onTone: "#ffffff",
    tones: { love: "#b02d5c", gold: "#80590c", danger: "#4b3c78", fire: "#a8431f", fresh: "#3f6b3a", calm: "#2f6b74", sky: "#35629c", magic: "#7b3fa0", neutral: "#6d5a66", dark: "#3b2a3a" },
    font: "cormorant-garamond", family: "Douga Cormorant Garamond", upper: false, em: .52, size: 1.22, sound: { wave: "triangle", base: 523 } },
};
export const BODY_FAMILY = "Douga Manrope";

/** 24×24 stroke icons, shared by HTML, the douga plan and the preview. */
export const ICON: Record<IconId, string> = {
  heart: "M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z",
  ring: "M12 9.5a6 6 0 1 0 0 12a6 6 0 1 0 0-12z M9 2.5h6l2 2.8-5 4.2-5-4.2z",
  blade: "M12 2l3 4v9H9V6z M6 15h12 M12 15v6.5",
  star: "M12 3l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L2.9 9.700l6.3-.9z",
  crown: "M3.500 18.500L2.500 7.500l5.500 4 4-7 4 7 5.500-4-1 11z",
  bolt: "M13.500 2.500L5 13.500h6l-1 8 8.500-11h-6z",
  flame: "M12 2.500c.5 4 5.500 6 5.500 11.500a5.500 5.500 0 0 1-11 0c0-2.500 1.500-3.500 2-5.500 1.500.8 2 2 2.200 3C12 9 12.500 6 12 2.500z",
  leaf: "M5 19C4 9 10 4 20 4c0 10-5 16-15 15z M5 19c3-5 6-8 10-10",
  up: "M12 20V5 M5.500 11.500L12 5l6.500 6.500",
  down: "M12 4v15 M5.500 12.500L12 19l6.500-6.500",
  question: "M8 8.500a4 4 0 1 1 5.800 3.600c-1.300.7-1.800 1.400-1.800 2.900 M12 19.500v.2",
  moon: "M19.500 14.500A8 8 0 1 1 9.500 4.500a6.500 6.500 0 0 0 10 10z",
  shield: "M12 2.800l7.500 2.700v6c0 5-3.500 8-7.500 9.700-4-1.700-7.500-4.700-7.500-9.700v-6z",
  flag: "M6 21.500V3.500h12l-3 4.500 3 4.500H6",
  home: "M3.500 11.500L12 4l8.500 7.500 M6 10v10h12V10",
  dot: "M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z",
};
