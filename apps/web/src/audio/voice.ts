// Yuki's short words: one file, cut into slots of equal length. Order as in tools/voice/build.py.
import type { Topic } from '../config/yukiLines';

export const WORDS = ['ohayou', 'konnichiwa', 'konbanwa', 'okaeri', 'ara', 'hehehe', 'yosh', 'yabai', 'yatta', 'sugoi', 'ganbatte', 'nigete', 'daijoubu', 'mou', 'ikuyo', 'fuwaa'] as const;
export type Word = (typeof WORDS)[number];
export const VOICE_SLOT = 2.8; // seconds

/** What she calls out on a topic. It is not the line in her bubble, only its mood. Topics not listed stay silent. */
export const CALLS: Partial<Record<Topic, Word[]>> = {
  first: ['konnichiwa'], back: ['okaeri'], morning: ['ohayou'], day: ['konnichiwa'], evening: ['konbanwa'], late: ['konbanwa', 'fuwaa'], doze: ['fuwaa'], wake: ['ara'],
  tap: ['ara', 'hehehe', 'yosh', 'mou'], tapHead: ['hehehe'], tapScarf: ['ara', 'mou'], tapFlake: ['sugoi', 'hehehe'],
  beforePull: ['yosh', 'ganbatte'], gotR: ['ara'], gotSR: ['sugoi'], gotSSR: ['yatta', 'sugoi'], bought: ['yatta'], complete: ['sugoi'], record: ['sugoi'],
  runStart: ['ikuyo', 'yosh'], raceStart: ['ikuyo', 'ganbatte'], runResume: ['yosh'], runTrick: ['sugoi'], runComboMax: ['sugoi'], runLead: ['yatta'], runPassed: ['ganbatte'],
  runFell: ['daijoubu'], runLastFall: ['yabai'], runHeart: ['yatta'], slideComing: ['nigete'], bearComing: ['yabai'], oniComing: ['yabai'], wolfComing: ['yabai'], huriComing: ['nigete'], onnaComing: ['yabai'], yetiComing: ['ganbatte'],
  slideGone: ['yosh'], bearGone: ['yatta'], oniGone: ['yatta'], wolfGone: ['yatta'], huriGone: ['yatta'], onnaGone: ['yatta'], yetiGone: ['yatta'], santaComing: ['ara'],
  raceWon: ['yatta'], racePodium: ['sugoi'], raceLow: ['daijoubu'], goodRun: ['sugoi'], badRun: ['daijoubu'],
};

let out: ((word: Word) => void) | null = null, last: Word | null = null;
/** The audio engine plugs itself in here, and takes itself out with null. */
export const setVoice = (play: typeof out) => { out = play; };
/** Another word than the last one, if there is a choice. */
export function call(topic: Topic, rand = Math.random): void {
  const words = CALLS[topic], fresh = words?.filter((w) => w !== last);
  if (!words) return;
  const from = fresh!.length ? fresh! : words;
  out?.(last = from[Math.floor(rand() * from.length)]);
}
