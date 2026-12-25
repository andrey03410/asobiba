import { LOOK, type LookId } from "@asobiba/looks";

type Cue = "open" | "buzz" | "low" | "right" | "wrong" | "win";
/** Semitones over the base of the look, seconds between them. */
const NOTES: Record<Cue, [notes: number[], gap: number, length: number]> = { open: [[0, 7], .09, .3], buzz: [[12, 12], .11, .16], low: [[0], 0, .07], right: [[0, 4, 7, 12], .08, .6], wrong: [[-5, -9], .14, .4], win: [[0, 4, 7, 12, 7, 12, 16], .12, .8] };

/** Short synthesized signals: no files, no network. A browser that forbids them stays silent. */
export function playCue(look: LookId, cue: Cue) {
  const Context = typeof window === "undefined" ? undefined : window.AudioContext;
  if (!Context) return;
  const audio = new Context(), { wave, base } = LOOK[look].sound, [notes, gap, length] = NOTES[cue], master = audio.createGain();
  if (audio.state === "suspended") { void audio.close().catch(() => {}); return; }
  master.gain.value = wave === "square" ? .04 : .09;
  master.connect(audio.destination);
  notes.forEach((n, i) => {
    const at = audio.currentTime + .02 + i * gap, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = wave; osc.frequency.value = base * 2 ** (n / 12);
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(1, at + .008); gain.gain.exponentialRampToValueAtTime(.001, at + length);
    osc.connect(gain).connect(master); osc.start(at); osc.stop(at + length + .02);
  });
  window.setTimeout(() => void audio.close().catch(() => {}), (notes.length * gap + length + .3) * 1000);
}
