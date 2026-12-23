import type { Beat } from "../timing";
import type { Look } from "./looks";

/** Short synthesized signals: no files, no network. Schedules what is still ahead. */
export function playBeats(look: Look, beats: Beat[], elapsedMs: number): () => void {
  const Context = window.AudioContext, ahead = beats.filter((b) => b.at > elapsedMs);
  if (!Context || !ahead.length) return () => {};
  const audio = new Context(), master = audio.createGain(), falls = look.id === "manga" || look.id === "matsuri";
  master.gain.value = look.sound.wave === "square" ? .05 : .11;
  master.connect(audio.destination);
  const steps = [0, 4, 7, 9, 12, 16, 19, 21, 24, 28];
  const tone = (at: number, frequency: number, length: number, volume: number) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = look.sound.wave;
    osc.frequency.setValueAtTime(frequency, at);
    if (falls) osc.frequency.exponentialRampToValueAtTime(frequency * .55, at + length);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + .008);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    osc.connect(gain).connect(master);
    osc.start(at); osc.stop(at + length + .02);
  };
  const { base } = look.sound;
  for (const beat of ahead) {
    const at = audio.currentTime + (beat.at - elapsedMs) / 1000;
    if (beat.kind === "beam") tone(at, base * 1.5, .05, .25);
    else if (beat.kind === "seat" || beat.kind === "place") tone(at, base * 2 ** (steps[(beat.kind === "place" ? 4 - beat.place : beat.seat) % steps.length]! / 12 - .5), falls ? .16 : .38, 1);
    else if (beat.kind === "verdict") [0, 4, 7].forEach((n, i) => tone(at + i * .07, base * 2 ** (n / 12), .7, .9));
  }
  return () => { void audio.close().catch(() => {}); };
}
