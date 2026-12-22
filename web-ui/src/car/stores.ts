import { createStore } from '../store.ts';
import { parseMessage } from './parse.ts';
import { UNKNOWN_CAR, type CarState, type Music, type Usage } from './state.ts';

export const car = createStore<CarState>(UNKNOWN_CAR);
/** null = we don't know yet, so the card stays hidden. */
export const music = createStore<Music | null>(null);
export const usage = createStore<Usage>({ cpuPercent: null, memoryMb: null });
/** Until Android says otherwise, follow the computer's own setting. */
export const hour12 = createStore(
  new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 ?? true,
);

/** The one way in for data, whether from Android or the simulator. */
export function receive(json: string) {
  const message = parseMessage(json);
  switch (message?.type) {
    case 'car':
      return car.set(message.state);
    case 'music':
      return music.set(message.music);
    case 'usage':
      return usage.set(message.usage);
    case 'clock':
      return hour12.set(message.hour12);
  }
}

/** The fixed list of things the screens may ask Android to do. None of them reach the car. */
export type Command =
  | { type: 'previous' }
  | { type: 'playPause' }
  | { type: 'next' }
  | { type: 'openMusicAccess' }
  | { type: 'usageLine'; visible: boolean };

let handler: (command: Command) => void = () => {};
export const send = (command: Command) => handler(command);
export const onCommand = (next: typeof handler) => {
  handler = next;
};
