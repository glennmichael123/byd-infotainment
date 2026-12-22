import { createStore } from '../store.ts';
import { parseMessage } from './parse.ts';
import { UNKNOWN_CAR, type CarState, type Music } from './state.ts';

export const car = createStore<CarState>(UNKNOWN_CAR);
/** null = we don't know yet, so the card stays hidden. */
export const music = createStore<Music | null>(null);

/** The one way in for data, whether from Android or the simulator. */
export function receive(json: string) {
  const message = parseMessage(json);
  switch (message?.type) {
    case 'car':
      return car.set(message.state);
    case 'music':
      return music.set(message.music);
  }
}

/** The fixed list of things the screens may ask Android to do. None of them reach the car. */
export type Command = { type: 'previous' } | { type: 'playPause' } | { type: 'next' } | { type: 'openMusicAccess' };

let handler: (command: Command) => void = () => {};
export const send = (command: Command) => handler(command);
export const onCommand = (next: typeof handler) => {
  handler = next;
};
