// Turns a song into the notes each instrument plays. Pure: no audio, no randomness.
import type { Section, Song } from './score';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY: Record<string, readonly number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9],
  maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], 13: [0, 4, 9, 10, 14], '7sus': [0, 5, 7, 10],
};
const mod = (n: number) => ((n % 12) + 12) % 12;

export interface Chord { root: number; bass: number; tones: number[] } // pitch classes, root first
export interface Tune { step: number; len: number; midi: number }
/** Times in beats from the start of the song. stroke tells a guitar which way the hand moves. */
export interface Note { at: number; len: number; voice: string; midi: number; vel: number; stroke?: 'down' | 'up' }

export function parseChord(name: string): Chord {
  const [, n, acc, q, bn, bacc] = /^([A-G])([#b]?)(maj9|maj7|m9|m7|m|7sus|13|7|6|)(?:\/([A-G])([#b]?))?$/.exec(name)!;
  const pc = (l: string, a: string) => mod(LETTER[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0)), root = pc(n, acc);
  return { root, bass: bn ? pc(bn, bacc) : root, tones: QUALITY[q].map((i) => mod(root + i)) };
}
/** Two chords per bar, repeated when the bar only names one. */
export const chordsOf = (s: Section): [Chord, Chord][] => s.chords.split('|').map((bar) => { const c = bar.trim().split(/\s+/).map(parseChord); return [c[0], c[1] ?? c[0]]; });

const tokens = (s: string) => s.split(/[\s|]+/).filter(Boolean);
export function parseTune(s: string, root: number): Tune[] {
  const out: Tune[] = [];
  let step = 0;
  for (const tok of tokens(s)) {
    const [, d, acc, oct, len] = /^([1-7_])([#b]?)([',]*):(\d+)$/.exec(tok)!;
    if (d !== '_') out.push({ step, len: +len, midi: root + MAJOR[+d - 1] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + [...oct].reduce((n, c) => n + (c === "'" ? 12 : -12), 0) });
    step += +len;
  }
  return out;
}
/** Total length in 16ths, rests included. */
export const tuneSteps = (s: string) => tokens(s).reduce((n, tok) => n + +tok.split(':')[1], 0);
export const grooves = (s: string) => s.split(' ').flatMap((g) => { const [name, n = '1'] = g.split(':'); return Array<string>(+n).fill(name); });
/** Places pitch classes upwards from a floor, so neighbouring chords share a hand position. */
export const voicing = (tones: number[], low: number) => tones.map((t) => low + mod(t - low)).sort((a, b) => a - b);

/** The lowest note each part may use. */
const LOW: Record<string, number> = { epiano: 54, keys: 53, saws: 57, piano: 55, strum: 52, chop: 59, highStrings: 60, lowStrings: 43, tremolo: 62, ostinato: 57, celli: 36, trombones: 43, rock: 40, heavy: 38, wall: 38, chug: 38, organ: 48, harpsi: 57, bass: 28, lowBass: 26 };
const VEL: Record<string, number> = { X: 1, x: 0.78, o: 0.4, D: 1, d: 0.82, u: 0.68 };

/** What a part's hand holds down for a chord. */
function grip(voice: string, c: Chord): number[] {
  const low = LOW[voice];
  const r = low + mod(c.root - low);
  if (voice === 'rock' || voice === 'heavy' || voice === 'wall') return [r, r + 7, r + 12];
  if (voice === 'chug' || voice === 'trombones') return [r, r + 7];
  if (voice === 'lowStrings') return [r];
  // The bass has the root, so rich chords leave it out and stay clear.
  return voicing(c.tones.length > 3 && voice !== 'ostinato' ? c.tones.slice(1) : c.tones, low);
}

export function arrange(song: Song, grooveBook: Record<string, Record<string, string>>): { notes: Note[]; beats: number } {
  const notes: Note[] = [];
  let bar0 = 0;
  song.form.forEach((s, at) => {
    const chords = chordsOf(s), after = chordsOf(song.form[(at + 1) % song.form.length])[0][0], drums = grooves(s.drums), lift = s.lift ?? 0, push = s.push ?? 1;
    const chordAt = (step: number) => (step >= chords.length * 16 ? after : chords[step >> 4][(step >> 3) & 1]);
    const time = (step: number) => (bar0 * 16 + step + (step % 2 ? song.swing : 0)) / 4;
    const add = (step: number, len: number, voice: string, midi: number, vel: number, stroke?: Note['stroke']) =>
      notes.push({ at: time(step), len: time(step + len) - time(step), voice, midi: midi + lift, vel: vel * push, stroke });

    for (const [voice, tune, octave = 0] of s.lines) for (const n of parseTune(tune, song.root)) add(n.step, n.len, voice, n.midi + octave, n.step % 8 ? (n.step % 4 ? 0.8 : 0.88) : 0.98);

    for (const [voice, pattern] of s.parts) {
      const low = LOW[voice];
      let held = '';
      for (let step = 0; step < chords.length * 16; step++) {
        let c = pattern[step % pattern.length];
        // A held chord is struck again when the harmony moves in the middle of a bar.
        if (c === '.' && step % 16 === 8 && chordAt(step - 1) !== chordAt(step) && 'XxDd'.includes(held || '-')) c = held;
        held = c === '.' ? held : c;
        if (c === '.' || c === '-') continue;
        let len = 1;
        while ((step + len) % 16 && pattern[(step + len) % pattern.length] === '.' && chordAt(step + len) === chordAt(step)) len++;
        const chord = chordAt(step), hold = grip(voice, chord);
        if (c in VEL) for (const m of hold) add(step, len, voice, m, VEL[c], c === 'u' ? 'up' : c === 'x' || c === 'X' ? undefined : 'down');
        else if (c >= '0' && c <= '9') add(step, len, voice, hold[+c % hold.length] + 12 * Math.floor(+c / hold.length), 0.8);
        else {
          const bass = low + mod(chord.bass - low), next = chordAt((step >> 3) * 8 + 8), third = mod(chord.tones[1] - bass), fifth = mod(chord.root + 7 - bass);
          const up = { r: 0, f: fifth, o: 12, t: third, a: low + mod(next.bass - low) - bass - 1 }[c]!;
          add(step, len, voice, bass + up, step % 8 ? 0.8 : 0.95);
        }
      }
    }
    if (s.swell) add(0, 1, 'swell', -lift, 0.9);
    drums.forEach((name, bar) => {
      for (const [lane, pattern] of Object.entries(grooveBook[name])) [...pattern].forEach((c, i) => { if (c !== '.') add(bar * 16 + i, 1, lane, -lift, VEL[c]); });
      if ((bar === 0 || drums[bar - 1].startsWith('fill')) && !('tap' in grooveBook[name]) && !('sizzle' in grooveBook[name])) add(bar * 16, 1, 'crash', -lift, 0.95);
    });
    bar0 += chords.length;
  });
  return { notes: notes.sort((a, b) => a.at - b.at), beats: bar0 * 4 };
}
