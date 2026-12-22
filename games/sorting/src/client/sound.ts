import type { SoundCue } from "./reveal-plan";
import type { Look } from "./looks";

/** Short synthesized signals: no files, no network. Schedules what is still ahead. */
export function playCues(look: Look, cues: SoundCue[], elapsedMs: number): () => void {
  const Context = window.AudioContext;
  if (!Context) return () => {};
  const audio = new Context();
  const master = audio.createGain();
  master.gain.value = look.sound.wave === "square" ? .05 : .11;
  master.connect(audio.destination);
  const steps = [0, 4, 7, 9, 12, 16, 19, 21, 24, 28];
  const tone = (at: number, frequency: number, length: number, volume: number) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = look.sound.wave;
    osc.frequency.setValueAtTime(frequency, at);
    if (look.id === "manga") osc.frequency.exponentialRampToValueAtTime(frequency * .55, at + length);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + .008);
    gain.gain.exponentialRampToValueAtTime(.001, at + length);
    osc.connect(gain).connect(master);
    osc.start(at); osc.stop(at + length + .02);
  };
  for (const cue of cues) {
    const at = audio.currentTime + (cue.at - elapsedMs) / 1000;
    if (cue.at <= elapsedMs) continue;
    if (cue.kind === "chip") tone(at, look.sound.base * 2 ** (-steps[cue.step % steps.length]! / 12 + .5), look.id === "manga" ? .16 : .38, 1);
    else [0, 4, 7].forEach((n, i) => tone(at + i * .07, look.sound.base * 2 ** (n / 12), .7, .9));
  }
  return () => { void audio.close().catch(() => {}); };
}
