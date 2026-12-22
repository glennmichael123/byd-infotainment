import type { Gear } from './car/state.ts';
import { car } from './car/stores.ts';

/** Two soft notes each, in Hz: up for Drive, down for Reverse, and low and level for Park and Neutral. */
const NOTES: Record<Gear, readonly [number, number]> = {
  D: [587, 880],
  R: [587, 440],
  P: [440, 440],
  N: [523, 523],
};
const APART_S = 0.11;
const LENGTH_S = 0.55;
const LOUDNESS = 0.16;
/** The shifter passes other gears on its way, so wait until it rests. */
const REST_MS = 150;

/** Plans the chime from now on. Returns when it is over, in seconds. */
export function planChime(audio: BaseAudioContext, gear: Gear) {
  const start = audio.currentTime + 0.02;
  NOTES[gear].forEach((note, i) => {
    const at = start + i * APART_S;
    // A quiet octave above makes it sound like a bell and not like a beep.
    for (const [times, loudness] of [
      [1, LOUDNESS],
      [2, LOUDNESS / 5],
    ] as const) {
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = note * times;
      volume.gain.setValueAtTime(0, at);
      volume.gain.linearRampToValueAtTime(loudness, at + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + LENGTH_S);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + LENGTH_S);
    }
  });
  return start + APART_S + LENGTH_S;
}

let audio: AudioContext | null = null;
let asleep: ReturnType<typeof setTimeout> | undefined;

async function play(gear: Gear) {
  try {
    audio ??= new AudioContext();
    clearTimeout(asleep);
    await audio.resume();
    const left = planChime(audio, gear) - audio.currentTime;
    // The sound output only runs while there is something to hear.
    asleep = setTimeout(() => void audio?.suspend(), left * 1000 + 200);
  } catch {
    // No sound is no reason to stop anything else.
  }
}

/** Chimes when the gear changes, but not when it is first heard or comes back from unknown. */
export function startChime() {
  let now: Gear | null = car.get().gear?.value ?? null;
  /** The gear the shifter last rested in. */
  let rested = now;
  let rest: ReturnType<typeof setTimeout> | undefined;
  car.subscribe(() => {
    const gear = car.get().gear?.value ?? null;
    // The car sends news many times a second, mostly with the same gear.
    if (gear === now) return;
    now = gear;
    clearTimeout(rest);
    if (gear === null || rested === null) {
      rested = gear;
      return;
    }
    rest = setTimeout(() => {
      if (gear === rested) return;
      rested = gear;
      if (!document.hidden) void play(gear);
    }, REST_MS);
  });
}
