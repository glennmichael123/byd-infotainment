import type { Gear } from './car/state.ts';
import { car } from './car/stores.ts';

/**
 * Soft low notes in Hz, in the style of a Tesla: up for Drive, down for Reverse, and three steps down for
 * Park. Made here from plain tones, never from a recording.
 */
const NOTES: Record<Gear, readonly number[]> = {
  D: [196, 262],
  R: [262, 196],
  P: [262, 220, 175],
  N: [196, 196],
};
const APART_S = 0.2;
const RISE_S = 0.035;
const LENGTH_S = 0.34;
const LOUDNESS = 0.4;
/** Each note after the first is a little softer, so it settles. */
const SOFTER = 0.8;
/** The shifter passes other gears on its way, so wait until it rests. */
const REST_MS = 150;

/** Plans the chime from now on. Returns when it is over, in seconds. */
export function planChime(audio: BaseAudioContext, gear: Gear) {
  const start = audio.currentTime + 0.02;
  const notes = NOTES[gear];
  notes.forEach((note, i) => {
    const at = start + i * APART_S;
    // Almost a pure tone. The faint octave above keeps it audible on small speakers.
    for (const [times, part] of [
      [1, 1],
      [2, 0.06],
    ] as const) {
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = note * times;
      volume.gain.setValueAtTime(0, at);
      volume.gain.linearRampToValueAtTime(LOUDNESS * part * SOFTER ** i, at + RISE_S);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + LENGTH_S);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + LENGTH_S);
    }
  });
  return start + (notes.length - 1) * APART_S + LENGTH_S;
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
