// The finished recordings: what the player has to know about each one, and how to fetch it.
import type { LocationId } from '../contracts';

export type SongId = LocationId | 'menu' | 'avalanche' | 'escape';
/** beats: length of the loop. root: midi note the effects tune to. lift: from this beat on the song is a whole tone higher. */
export interface Song { bpm: number; beats: number; root: number; lift?: number }

/** Must match tools/music/score.ts. The tests compare the two. */
export const SONGS: Record<SongId, Song> = {
  menu: { bpm: 86, beats: 128, root: 62 },
  hirafu: { bpm: 166, beats: 256, root: 62, lift: 192 },
  furano: { bpm: 144, beats: 240, root: 63, lift: 176 },
  rusutsu: { bpm: 182, beats: 256, root: 67, lift: 192 },
  midnight: { bpm: 138, beats: 240, root: 69, lift: 176 },
  teine: { bpm: 150, beats: 256, root: 60, lift: 192 },
  tomamu: { bpm: 108, beats: 192, root: 65, lift: 128 },
  kurodake: { bpm: 176, beats: 256, root: 68, lift: 192 },
  avalanche: { bpm: 192, beats: 192, root: 65 },
  escape: { bpm: 96, beats: 4, root: 62 },
};

const FILES = import.meta.glob<string>('./music/*.m4a', { query: '?url', import: 'default', eager: true });

export async function loadFile(ac: BaseAudioContext, name: string): Promise<AudioBuffer> {
  const res = await fetch(FILES[`./music/${name}.m4a`]);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return ac.decodeAudioData(await res.arrayBuffer());
}
/** Both stems of a song, band first. */
export const loadSong = (ac: BaseAudioContext, id: SongId) => Promise.all([loadFile(ac, `${id}-band`), loadFile(ac, `${id}-hype`)]);
