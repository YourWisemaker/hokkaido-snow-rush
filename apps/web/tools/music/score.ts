// The songs as data: chords, tunes and playing patterns. Rendered by render.mjs with recorded instruments.

/**
 * Melody: degree of the major key, #/b, ' or , per octave, then the length in 16ths. _ rests. Bar lines are only for
 * reading: a note may push across them.
 * Chords: one bar between lines, two names split it in half.
 * Parts, 16 steps a bar, cycled. Chords: X/x struck together, D/d strummed down, u strummed up, 0-9 one chord tone.
 * Bass: r root, f fifth, o octave, t third, a step into the next chord. '.' lets the last note ring, '-' stops it.
 */
export interface Section {
  name: 'intro' | 'verse' | 'pre' | 'chorus' | 'bridge' | 'outro';
  chords: string;
  lines: [voice: string, tune: string, octave?: number][];
  parts: [voice: string, pattern: string][];
  drums: string; // groove per bar, name:count
  push?: number; // how hard the band plays, 1 is normal
  lift?: number; // semitones the whole band moves up
  swell?: boolean; // a cymbal roll grows into the first beat
}
export interface Song {
  bpm: number;
  swing: number; // share of a 16th that off-beats are pushed late
  root: number; // midi note of degree 1
  form: Section[];
}

/** Drum grooves. X hard, x normal, o soft. */
export const GROOVES: Record<string, Record<string, string>> = {
  rock: { kick: 'X.....x.X.......', snare: '....X.......X...', hat: 'X.x.X.x.X.x.X.x.' },
  rock2: { kick: 'X.....x...x...x.', snare: '....X.......X...', hat: 'X.x.X.x.X.x.X...', open: '..............x.' },
  drive: { kick: 'X.....X.X.......', snare: '....X.......X...', ride: 'X.x.X.x.X.x.X.x.' },
  drive2: { kick: 'X.....X...X...x.', snare: '....X.......X...', ride: 'X.x.X.x.X.x.X.x.' },
  wash: { kick: 'X.....X.X.....x.', snare: '....X.......X...', open: 'X...X...X...X...' },
  wash2: { kick: 'X...x.X...X...x.', snare: '....X.......X...', open: 'X...X...X...X...' },
  air: { kick: 'X.......x.......', ride: 'x.x.x.x.x.x.x.x.' },
  push: { kick: 'X...X...X...X...', snare: 'x...x...x...x.X.', hat: 'X.x.X.x.X.x.X.x.' },
  fill: { kick: 'X.....x.X...x...', snare: '....X...x.x.....', high: '............x...', low: '..............X.', hat: 'X.x.X.x.........' },
  fill2: { kick: 'X.......X.......', snare: '....X.X.........', high: '........X.x.....', mid: '............X...', low: '..............X.', hat: 'X.x.............' },
  disco: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: 'x...x...x...x...', open: '..x...x...x...x.' },
  funk: { kick: 'X..x..x...x.....', snare: '....X..o.o..X...', hat: 'X.x.x.x.X.x.x.x.' },
  double: { kick: 'X.x...X.x.X.x...', snare: '....X.......X...', ride: 'X.x.X.x.X.x.X.x.' },
  double2: { kick: 'X.x...X.x.X...x.', snare: '....X..o....X...', open: 'X...X...X...X...' },
  metal: { kick: 'XxxxXxxxXxxxXxxx', snare: '....X.......X...', open: 'X...X...X...X...' },
  metal2: { kick: 'X.xxX.xxX.xxX.xx', snare: '....X.......X...', ride: 'X.x.X.x.X.x.X.x.' },
  chase: { kick: 'X.x.X.x.X.x.X.x.', snare: '..X...X...X...X.', hat: 'X...X...X...X...' },
  metalFill: { kick: 'XxxxXxxxX...X...', snare: '....X...x.x.....', high: '............X...', low: '..............X.', open: 'X...X...........' },
  end: { kick: 'X...............', low: 'X...............', snare: 'X...............' },
  soft: { kick: 'X......x..x.....', brush: '....X.......X...', tap: 'x...x...x...x...' },
  soft2: { kick: 'X......x..x....o', brush: '....X..o....X...', tap: 'x.o.x.o.x.o.x.o.' },
  lazy: { kick: 'X......x..x.....', brush: '....X.......X..o', sizzle: 'x...x.o.x...x.o.' },
  turn: { kick: 'X......x..x.....', brush: '....X...o.x.X.x.', tap: 'x...x...x.......' },
  dusty: { kick: 'X......x..x.....', brush: '....X.......X..o', tap: 'x.oxx.oxx.oxx.ox' },
  dusty2: { kick: 'X..x...x..x.....', brush: '....X..o.o..X...', tap: 'x.oxx.oxx.oxx.ox', tamb: '............x...' },
  skip: { kick: 'X..x..x.X..x....', brush: '....X.......X..o', tap: 'x.oxx.oxx.oxx.ox', shake: 'x.xxx.xxx.xxx.xx', tamb: '....X.......X...' },
  skip2: { kick: 'X..x..x.X.....x.', brush: '....X..o....X.o.', tap: 'x.oxx.oxx.oxx.ox', shake: 'x.xxx.xxx.xxx.xx', tamb: '....X.......X..x' },
  skipTop: { crash: 'x...............', kick: 'X..x..x.X..x....', brush: '....X.......X..o', tap: 'x.oxx.oxx.oxx.ox', shake: 'x.xxx.xxx.xxx.xx', tamb: '....X.......X...' },
  dustyFill: { kick: 'X..x..x.........', brush: '....X..o.oxxX.xx', tap: 'x.oxx.ox........', tamb: '....X.......x.xx' },
  stomp: { kick: 'X...X...X...X...', snare: '....X.......X...', open: 'X.x.X.x.X.x.X.x.' },
  stomp2: { kick: 'X...X...X..xX...', snare: '....X..x.x..X...', open: 'X.x.X.x.X.x.X.x.' },
  romp: { kick: 'X.xxX.x.X.xxX.x.', snare: '....X.......X...', open: 'X...X...X...X...' },
  romp2: { kick: 'X.xxX.x.X.xxX...', snare: '....X.......X.x.', open: 'X...X...X...X...' },
  count: { kick: 'X...............', tap: '....x...x...x...' },
};

// The theme of the game. Hirafu sprints through it, the menu strolls.
const HOOK = `5:2 1':2 2':2 3':6 2':2 1':2 | 2':2 2':2 1':2 2':6 _:4 | 5:2 1':2 2':2 3':6 4':2 3':2 | 2':2 1':2 6:2 1':6 _:4 |
  5:2 1':2 2':2 3':6 2':2 3':2 | 5':6 3':2 2':6 _:2 | 4':2 3':2 1':4 2':2 2':2 3':2 2':2 | 1':10 _:6`;
const HOOK_HIGH = `5:2 1':2 2':2 3':6 2':2 1':2 | 2':2 2':2 1':2 2':6 _:4 | 5:2 1':2 2':2 3':6 4':2 3':2 | 4':2 3':2 1':2 6':6 5':4 |
  5':4 3':2 5':6 3':2 2':2 | 2':4 1':2 3':2 2':6 _:2 | 4':2 4':2 3':2 1':2 2':2 3':2 2':4 | 1':10 _:6`;

// Hirafu, "First Lift": B minor verses that open into D major, 166 BPM. Band and orchestra together.
const HOOK_CHORDS = 'D | A/C# | Bm | G | D | A/C# | G A | D';
const HORN_CALL = `_:16 | _:8 5:4 7:4 | _:16 | _:8 4:4 1':4 | _:16 | _:8 7:4 5:4 | _:16 | _:4 5:2 6:2 1':4 3':4`;
const VERSE = `3:2 3:2 3:2 2:2 3:4 _:4 | 4:2 4:2 3:2 2:2 1:4 _:4 | 3:2 3:2 3:2 2:2 3:2 5:4 _:2 | 5:4 2:4 _:8 |
  3:2 3:2 3:2 2:2 3:4 _:4 | 4:2 4:2 3:2 4:2 6:4 _:4 | 6:2 6:2 5:2 4:2 5:2 4:4 _:2 | 5:12 _:4`;
const PRE = `4:2 4:2 6:8 _:4 | 5:2 5:2 7:8 _:4 | 6:2 6:2 1':8 _:4 | 7:2 7:2 2':8 _:4 |
  6:2 6:2 1':4 6:2 1':2 2':4 | 7:2 7:2 2':4 7:2 2':2 3':4 | 3':4 2':2 1':2 2':2 3':6 | 5':8 4':2 3':2 2':4`;
const AIR = `3':8 2':4 1':4 | 6:12 _:4 | 5:4 1':4 3':8 | 2':12 _:4 | 3':8 2':4 3':4 | 6':10 5':2 4':4 | 4':4 3':4 2':4 4':4 | 5':8 3':8`;

const hirafuChorus: Section = {
  name: 'chorus', chords: `${HOOK_CHORDS} | ${HOOK_CHORDS}`, swell: true,
  lines: [['pianoTop', `${HOOK} | ${HOOK_HIGH}`], ['lead', `${HOOK} | ${HOOK_HIGH}`], ['trumpets', `${HORN_CALL} | ${HOOK_HIGH}`], ['violins', `${HOOK} | ${HOOK_HIGH}`], ['horns', `${HORN_CALL} | ${HORN_CALL}`, -12]],
  parts: [
    ['rock', 'D.d.d.D.d.d.D.d.D..d..D.d.d.D.d.'], ['strum', 'D...d.u.d.u.d.u.'], ['bass', 'r.r.o.r.r.f.o.a.r.r.f.o.r.t.f.a.'], ['piano', 'X.....x.X...x...'],
    ['ostinato', '0.2.1.2.3.2.1.2.'], ['celli', 'r.r.r.r.r.r.f.r.'], ['trombones', 'X.....x.X.......'], ['highStrings', 'x.......x.......'],
  ],
  drums: 'wash wash2 wash wash2 wash wash2 wash fill drive drive2 drive drive2 wash wash2 wash fill2',
};
const hirafu: Song = {
  bpm: 166, swing: 0, root: 62,
  form: [
    {
      name: 'intro', chords: HOOK_CHORDS, push: 0.96, lines: [['lead', HOOK], ['pianoTop', HOOK], ['horns', HORN_CALL, -12], ['trumpets', HORN_CALL]],
      parts: [['rock', 'D.d.d.D.d.d.D.d.'], ['bass', 'r.r.r.f.o.r.f.a.'], ['ostinato', '0.2.1.2.3.2.1.2.'], ['celli', 'r.r.r.r.r.r.f.r.'], ['trombones', 'X.....x.X.......']],
      drums: 'wash wash2 wash wash2 wash wash2 wash fill',
    },
    {
      name: 'verse', chords: 'Bm | G | D | A | Bm | G | Em7 | A', push: 0.8,
      lines: [['pianoTop', VERSE], ['pianoTop', VERSE, 12], ['bells', `_:16 | _:12 5':2 3':2 | _:16 | _:8 5:2 7:2 2':2 3':2 | _:16 | _:12 1':2 4':2 | _:32`]],
      parts: [['ostinato', '0.1.2.1.3.1.2.1.'], ['celli', 'r.r.r.f.r.r.f.r.'], ['strum', 'D...d.u.d.u.d.u.'], ['rock', 'D...............'], ['bass', 'r.r.f.o.r.r.f.a.r.o.r.f.t.r.f.a.']],
      drums: 'rock rock2 rock rock2 rock rock2 rock fill',
    },
    {
      name: 'pre', chords: 'Em7 | F#m7 | G | A | G | A | Bm | A', push: 0.9, lines: [['pianoTop', PRE], ['lead', PRE], ['horns', `_:64 | 6:8 1':8 | 7:8 2':8 | 1':16 | 2':16`, -12]],
      parts: [['rock', 'D.....d.D.....d.'], ['strum', 'D...d.u.d.u.d.u.'], ['bass', 'r.r.f.r.o.r.f.a.'], ['ostinato', '0.1.2.3.2.1.2.3.'], ['celli', 'r.r.r.r.r.r.r.r.'], ['highStrings', 'x...............']],
      drums: 'drive drive2 drive drive2 drive drive2 push fill2',
    },
    hirafuChorus,
    // The view from the ridge: violin over piano and shivering strings, then the band climbs back in.
    {
      name: 'bridge', chords: 'Bm | G | D | A | Bm | G | Em7 | A B', push: 0.72, lines: [['fiddle', AIR], ['bells', `_:16 | _:4 4':4 3':4 2':4 | _:16 | _:4 5':4 3':4 2':4 | _:64`], ['horns', `_:64 | 1:16 | 2:16 | 4,:16 | 5,:8 6,:8`]],
      parts: [['piano', '0.1.2.3.4.3.2.1.'], ['bass', 'r.......r...f.a.'], ['tremolo', 'x...............'], ['celli', '................................................................r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.'],
        ['strum', '................................................................D...d.u.d.u.d.u.D...d.u.d.u.d.u.D...d.u.d.u.d.u.D...d.u.d.u.d.u.']],
      drums: 'air:4 rock rock2 push fill2',
    },
    { ...hirafuChorus, lift: 2 },
  ],
};

// The menu, "Kotatsu Window": the theme in D at half the pace, over sevenths and ninths.
const COSY_CHORDS = 'Gmaj9 | F#m7 | Bm9 | Em9 | Gmaj9 | F#m7 | Em9 A13 | Dmaj9';
const COSY_BASS = 'r.....r...f.o.a.r.....o...r.f.a.';
const menu: Song = {
  bpm: 86, swing: 0.24, root: 62,
  form: [
    {
      name: 'intro', chords: 'Em9 A13 | Dmaj9', push: 0.8, lines: [['lick', `_:4 4':2 3':2 2':4 7:4 | 1':10 _:6`]],
      parts: [['epiano', 'X.....x.X.....x.'], ['bass', 'r.......r.....a.']], drums: 'count turn',
    },
    {
      name: 'verse', chords: COSY_CHORDS, push: 0.86, lines: [['pianoTop', HOOK], ['lick', `_:16 | _:10 5:2 6:2 1':2 | _:16 | _:10 4':2 2':2 1':2 | _:16 | _:16 | _:16 | _:8 3':2 5':2 3':4`]],
      parts: [['epiano', 'X.....x...x.....'], ['bass', COSY_BASS]], drums: 'soft:3 soft2 soft:3 turn',
    },
    {
      name: 'chorus', chords: 'Gmaj9 | A6 | F#m7 | Bm9 | Em9 | A13 | Dmaj9 | A7sus', push: 0.94,
      lines: [['pianoTop', `3':4 2':2 1':4 2':2 _:4 | 2':4 1':2 7:6 _:4 | 7:2 2':2 3':4 5':4 3':4 | 2':10 _:6 |
        4':4 3':2 2':4 1':2 _:4 | 3':4 2':2 5:6 _:4 | 6:2 1':2 2':4 3':2 2':2 1':4 | 2':10 _:6`],
      ['bells', `_:12 5':2 3':2 | _:12 3':2 2':2 | _:32 | _:12 2':2 4':2 | _:12 3':2 5':2 | _:16 | _:8 3':2 2':2 5':4`]],
      parts: [['epiano', 'X.....x...x...x.'], ['bass', COSY_BASS], ['chop', '....d.......d...'], ['lowStrings', 'x...............'], ['highStrings', 'x...............']], drums: 'lazy:7 turn',
    },
    {
      name: 'bridge', chords: 'Gmaj9 | F#m7 | Bm9 | Em9 | Em9 A13 | Dmaj9', push: 0.88,
      lines: [['lick', `_:2 3':2 5':2 3':2 2':4 1':4 | 5:2 7:2 2':2 3':6 _:4 | 1':2 2':2 3':2 5':6 3':4 | 2':4 1':2 7:6 _:4 | 4':3 3':3 2':2 5:4 7:4 | 1':12 _:4`]],
      parts: [['epiano', 'X.....x...x.....'], ['bass', COSY_BASS], ['highStrings', 'x...............']], drums: 'soft2:5 turn',
    },
    {
      name: 'outro', chords: COSY_CHORDS, push: 1,
      lines: [['pianoTop', HOOK_HIGH], ['bells', HOOK_HIGH, 12], ['lick', `_:16 | _:10 5:2 6:2 1':2 | _:80 | _:8 3':2 2':2 6:4`]],
      parts: [['epiano', 'X.....x...x...x.'], ['bass', COSY_BASS], ['chop', '....d.......d...'], ['highStrings', 'x.......x.......'], ['lowStrings', 'x...............']], drums: 'lazy:3 turn lazy:3 turn',
    },
  ],
};

// Furano, "Powder Letter": E flat major, 144 BPM. The light one: bells and piano over a bouncing clean guitar.
const SKIP_CHORDS = 'Eb | Cm7 | Ab | Bb | Eb | G7 | Ab Bb | Eb';
const SKIP = `3':3 2':3 1':2 5:4 _:4 | 3':3 2':3 1':2 6:4 _:4 | 4':3 3':3 1':2 6:4 5:2 6:2 | 2':3 2':3 1':2 2':4 _:4 |
  3':3 2':3 1':2 5:4 _:4 | 3':3 2':3 1':2 7:4 1':2 2':2 | 4':3 4':3 3':2 2':3 2':3 1':2 | 1':6 _:2 5':2 _:2 5':2 _:2`;
const SKIP_HIGH = `3':3 2':3 1':2 5:4 _:4 | 3':3 2':3 1':2 6:4 _:4 | 4':3 3':3 1':2 6:4 5:2 6:2 | 2':3 3':3 4':2 5':4 _:4 |
  6':3 5':3 4':2 3':4 1':4 | 5':3 4':3 3':2 2':4 1':2 2':2 | 4':3 4':3 3':2 2':3 3':3 2':2 | 1':6 _:2 5':2 _:2 5':2 _:2`;
const SKIP_CALL = `_:12 1:2 2:2 | _:12 3:2 5:2 | _:16 | _:12 5:2 4:2 | _:12 1:2 2:2 | _:8 7,:4 2:4 | _:16 | 3:6 _:10`;
const furanoChorus: Section = {
  name: 'chorus', chords: `${SKIP_CHORDS} | Eb | Cm7 | Ab | Bb | Ab | Gm7 | Ab Bb | Eb`, swell: true,
  lines: [['pianoTop', `${SKIP} | ${SKIP_HIGH}`], ['bells', `${SKIP} | ${SKIP_HIGH}`, 12], ['lead', `${SKIP} | ${SKIP_HIGH}`], ['violins', `_:128 | ${SKIP_HIGH}`], ['horns', `${SKIP_CALL} | _:128`], ['trumpets', `${SKIP_CALL} | _:128`, 12]],
  parts: [
    ['rock', 'D.....d.D.d...d.'], ['strum', '..d.u.d...d.u.du'], ['bass', 'r..r..o.r..of.a.r..rf.o.r.t.f.a.'], ['piano', 'X..x..x.X..x..x.'],
    ['ostinato', '0.2.1.2.3.2.1.2.'], ['celli', 'r...r...r...f.r.'], ['highStrings', 'x.......x.......'],
  ],
  drums: 'disco disco disco fill disco disco disco fill2 disco disco disco fill disco disco disco fill2',
};
const furano: Song = {
  bpm: 144, swing: 0.1, root: 63,
  form: [
    {
      name: 'intro', chords: SKIP_CHORDS, push: 0.9, lines: [['bells', SKIP, 12], ['pianoTop', SKIP]],
      parts: [['strum', '..d.u.d...d.u.du'], ['bass', 'r..r..o.r..of.a.'], ['piano', 'X..x..x.X..x..x.'], ['ostinato', '0.2.1.2.3.2.1.2.'], ['highStrings', 'x...............']],
      drums: 'funk disco disco fill disco disco disco fill2',
    },
    {
      name: 'verse', chords: 'Eb | Bb/D | Cm7 | Ab | Eb | Bb/D | Ab | Bb', push: 0.8,
      lines: [['pianoTop', `_:2 5:2 5:2 3:2 5:2 3:2 _:4 | _:2 5:2 5:2 2:2 5:2 4:2 _:4 | _:2 5:2 5:2 3:2 6:4 5:4 | 4:4 3:2 1:2 4:4 _:4 |
        _:2 5:2 5:2 3:2 5:2 3:2 _:4 | _:2 5:2 5:2 4:2 2:4 _:4 | _:2 4:2 4:2 3:2 4:2 6:4 _:2 | 7:4 6:2 5:2 7:4 _:4`],
      ['bells', `_:12 1':2 5':2 | _:12 7:2 5':2 | _:16 | _:12 6':2 4':2 | _:12 1':2 5':2 | _:12 7:2 5':2 | _:32`]],
      parts: [['strum', 'd.-u-.d.--du-.d.'], ['bass', 'r..r..o.r.f.o.a.r..r..o.f..o..a.'], ['ostinato', '0-1-2-1-0-1-2-1-'], ['piano', 'x-....x-..x-....']],
      drums: 'funk:7 fill',
    },
    {
      name: 'pre', chords: 'Ab | Bb | Gm7 | Ab Bb', push: 0.9, lines: [['pianoTop', `6:4 5:2 4:2 6:4 1':4 | 7:4 6:2 5:2 7:4 2':4 | 2':4 7:2 5:2 2':4 3':4 | 4':4 3':2 1':2 2':8`],
        ['lead', `6:4 5:2 4:2 6:4 1':4 | 7:4 6:2 5:2 7:4 2':4 | 2':4 7:2 5:2 2':4 3':4 | 4':4 3':2 1':2 2':8`], ['horns', `4:16 | 5:16 | 3:16 | 4:8 5:8`, -12]],
      parts: [['rock', 'D.....d.D.....d.'], ['strum', 'd.d.u.d.d.d.u.du'], ['bass', 'r.r.o.r.r.f.o.a.'], ['ostinato', '0.1.2.3.2.1.2.3.'], ['celli', 'r.r.r.r.r.r.r.r.'], ['highStrings', 'x...............']],
      drums: 'disco disco push fill2',
    },
    furanoChorus,
    {
      name: 'bridge', chords: 'Cm7 | Bb | Ab | Eb | Cm7 | Bb | Ab | Bb C', push: 0.78,
      lines: [['fiddle', `1':4 3':4 5':6 3':2 | 4':4 2':4 7:8 | 6:4 1':4 3':6 1':2 | 5:4 1':4 3':8 | 1':4 3':4 5':6 3':2 | 4':6 5':2 2':8 | 1':4 2':2 3':2 4':4 6':4 | 5':8 3':8`],
        ['bells', `_:12 5':2 3':2 | _:12 4':2 2':2 | _:12 3':2 1':2 | _:12 1':2 5:2 | _:64`], ['horns', `_:64 | 1:16 | 2:16 | 4:16 | 5:8 6:8`, -12]],
      parts: [['strum', 'd.-u-.d.--du-.d.'], ['bass', 'r..r..o.r..of.a.'], ['piano', '0.1.2.3.4.3.2.1.'], ['tremolo', 'x...............']],
      drums: 'funk funk funk funk disco disco push fill2',
    },
    { ...furanoChorus, lift: 2 },
  ],
};

// Rusutsu, "Fall Line": E minor, 182 BPM. The fastest map: open guitars, string runs and a guitar solo.
const BLADE_CHORDS = 'Em | C | G | D | Em | C | Am7 D | Em';
const BLADE = `6:4 3':6 2':2 1':2 2':2 | 1':4 1':2 7:2 6:4 _:4 | 5:4 3':6 2':2 1':2 2':2 | 2':4 2':2 1':2 7:4 _:4 |
  6:4 3':6 2':2 3':2 4':2 | 5':4 4':2 3':2 1':4 _:4 | 6:2 1':2 2':2 3':2 2':4 7:4 | 6:10 _:6`;
const BLADE_HIGH = `6:4 3':6 2':2 1':2 2':2 | 1':4 1':2 7:2 6:4 _:4 | 5:4 3':6 4':2 5':4 | 5':4 4':2 3':2 2':4 _:4 |
  3':4 4':2 5':6 4':2 3':2 | 2':4 3':2 4':6 3':2 2':2 | 3':4 1':4 2':4 7:4 | 6:10 _:6`;
const BLADE_RUNS = `_:16 | _:12 6:1 7:1 1':1 2':1 | _:16 | _:12 7:1 1':1 2':1 5:1 | _:16 | _:12 3':1 4':1 5':1 4':1 | _:16 | _:10 6:1 7:1 1':1 2':1 3':1 2':1`;
const BLADE_BRASS = `6:12 _:4 | _:8 5:4 6:4 | 5:12 _:4 | _:8 4:4 2:4 | 6:12 _:4 | _:8 5:4 3:4 | 1:8 2:8 | 3:10 _:6`;
const rusutsuChorus: Section = {
  name: 'chorus', chords: `${BLADE_CHORDS} | Em | C | G | D | C | D | C D | Em`, swell: true,
  lines: [['lead', `${BLADE} | ${BLADE_HIGH}`], ['pianoTop', `${BLADE} | ${BLADE_HIGH}`], ['violins', `_:128 | ${BLADE_HIGH}`], ['runs', `${BLADE_RUNS} | _:128`], ['trumpets', `${BLADE_BRASS} | ${BLADE_HIGH}`, -12], ['horns', `${BLADE_BRASS} | _:128`, -12]],
  parts: [
    ['rock', 'D.d.d.D.d.d.D.d.D..d..D.d.d.D.d.'], ['strum', 'D...d.u.d.u.d.u.'], ['bass', 'r.r.r.r.r.f.o.a.r.r.o.r.r.t.f.a.'], ['piano', 'X...x...X...x.x.'],
    ['ostinato', '0.1.2.1.3.1.2.1.'], ['celli', 'r.r.r.r.r.r.f.r.'], ['trombones', 'X.....x.X.......'],
  ],
  drums: 'double double2 double fill double double2 double fill2 double2 double2 double2 fill double2 double2 double2 fill2',
};
const RIDGE = `6:6 5:2 6:4 1':4 | 7:6 6:2 7:4 2':4 | 1':6 7:2 1':4 3':4 | 2':8 7:4 5:4 |
  1':2 1':2 1':2 7:2 1':2 2':2 1':4 | 2':2 2':2 2':2 1':2 2':2 3':2 2':4 | 3':2 3':2 3':2 2':2 3':2 4':2 3':4 | 5':12 4':2 3':2`;
const rusutsu: Song = {
  bpm: 182, swing: 0, root: 67,
  form: [
    {
      name: 'intro', chords: BLADE_CHORDS, lines: [['lead', BLADE], ['pianoTop', BLADE], ['runs', BLADE_RUNS], ['trumpets', BLADE_BRASS]],
      parts: [['rock', 'D.d.d.D.d.d.D.d.'], ['bass', 'r.r.r.r.r.r.f.a.'], ['ostinato', '0.1.2.1.3.1.2.1.'], ['celli', 'r.r.r.r.r.r.f.r.'], ['trombones', 'X.....x.X.......']],
      drums: 'double double2 double fill double double2 double fill2',
    },
    {
      name: 'verse', chords: 'Em | Em7 | C | D | Em | Em7 | C | B7', push: 0.84,
      lines: [['pianoTop', `6:2 6:2 1':2 6:2 2':2 1':2 6:4 | 6:2 6:2 1':2 2':2 3':4 _:4 | 1':2 1':2 2':2 1':2 3':2 2':2 1':4 | 2':2 2':2 3':2 2':2 7:4 _:4 |
        6:2 6:2 1':2 6:2 2':2 1':2 6:4 | 6:2 6:2 1':2 2':2 3':4 _:4 | 3':2 3':2 4':2 3':2 5':2 4':2 3':4 | 3':4 5#':4 7':8`, -12],
      ['runs', `_:16 | _:12 6:1 7:1 1':1 2':1 | _:16 | _:12 2':1 1':1 7:1 5:1 | _:16 | _:12 6:1 7:1 1':1 2':1 | _:32`], ['horns', `_:64 | 6:16 | 6:16 | 1:16 | 7,:8 5#,:8`, -12]],
      parts: [['rock', 'D.......d...d.d.'], ['bass', 'r.r.r.r.r.f.o.r.'], ['ostinato', '0.1.2.1.0.1.2.1.'], ['celli', 'r.r.r.r.r.r.r.r.'], ['strum', '----d.u.----d.u.']],
      drums: 'rock rock2 rock fill rock rock2 rock fill2',
    },
    {
      name: 'pre', chords: 'Am7 | Bm7 | C | D | Am7 | Bm7 | C | D', push: 0.92, lines: [['lead', RIDGE], ['pianoTop', RIDGE], ['horns', `1:16 | 2:16 | 1:16 | 2:16 | 1:16 | 2:16 | 3:16 | 4:16`, -12]],
      parts: [['rock', 'D.....d.D.....d.D.d.d.d.D.d.d.d.'], ['bass', 'r.r.f.r.o.r.f.a.'], ['piano', 'X...x...x...x...'], ['ostinato', '0.1.2.3.2.1.2.3.'], ['celli', 'r.r.r.r.r.r.r.r.'], ['highStrings', 'x...............']],
      drums: 'drive drive2 drive fill double double2 push fill2',
    },
    rusutsuChorus,
    {
      name: 'bridge', chords: 'Em | D | C | B7 | Em | D | C | D E', push: 0.94,
      lines: [['lead', `6:2 1':2 2':2 3':2 5':2 3':2 2':2 3':2 | 2':2 4':2 2':2 7:2 2':4 _:4 | 1':2 2':2 3':2 4':2 6':2 5':2 4':2 3':2 | 5#':4 3':2 2':2 7:4 _:4 |
        3':6 2':2 3':2 5':2 3':4 | 2':6 1':2 2':2 4':2 2':4 | 1':2 2':2 3':2 4':2 5':2 4':2 3':2 4':2 | 5':8 3':8`],
      ['runs', `_:16 | _:12 5:1 7:1 2':1 4':1 | _:16 | _:12 7:1 2':1 3':1 5#':1 | _:64`]],
      parts: [['rock', 'D..d..D.d.d.D.d.'], ['bass', 'r.r.o.r.r.f.o.a.'], ['highStrings', 'x...............'], ['celli', 'r.r.r.r.r.r.r.r.'], ['piano', 'X...x...X...x...']],
      drums: 'double double2 double fill double double2 push fill2',
    },
    { ...rusutsuChorus, lift: 2 },
  ],
};

// Midnight, "Last Gondola": F sharp minor, 138 BPM. Night rock on piano, strings and a driving bass.
const NEON_CHORDS = 'Dmaj7 | E | C#m7 | F#m7 | Dmaj7 | E | Bm7 | C#7';
const NEON = `6:2 _:2 6:2 5:2 6:2 1':4 _:2 | 7:2 _:2 7:2 6:2 5:4 _:4 | 5:2 _:2 5:2 3:2 5:2 7:4 _:2 | 6:4 5:2 3:6 _:4 |
  6:2 _:2 6:2 5:2 6:2 1':4 _:2 | 2':2 _:2 2':2 1':2 7:4 _:4 | 1':2 1':2 7:2 6:2 1':4 2':4 | 7:4 5#:4 7:8`;
const NEON_HIGH = `6:2 _:2 6:2 5:2 6:2 1':4 _:2 | 7:2 _:2 7:2 6:2 5:4 _:4 | 5:2 _:2 5:2 3:2 5:2 7:4 _:2 | 6:2 1':2 3':8 _:4 |
  3':2 _:2 3':2 2':2 1':2 6:4 _:2 | 2':2 _:2 2':2 1':2 7:2 5:4 _:2 | 1':2 1':2 7:2 6:2 7:4 5:4 | 6:10 _:6`;
const NEON_ANSWER = `_:16 | _:12 2':2 5':2 | _:16 | _:12 3':2 1':2 | _:16 | _:12 2':2 5':2 | _:32`;
const midnightChorus: Section = {
  name: 'chorus', chords: `${NEON_CHORDS} | Dmaj7 | E | C#m7 | F#m7 | Dmaj7 | E | Bm7 E | F#m7`, swell: true,
  lines: [['pianoTop', `${NEON} | ${NEON_HIGH}`], ['lead', `${NEON} | ${NEON_HIGH}`], ['violins', `${NEON} | ${NEON_HIGH}`], ['bells', `${NEON_ANSWER} | ${NEON_ANSWER}`],
    ['horns', `4:16 | 5:16 | 3:16 | 1:16 | 4:16 | 5:16 | 4:16 | 3:16 | 4:16 | 5:16 | 3:16 | 1:16 | 4:16 | 5:16 | 4:8 5:8 | 6:16`, -12]],
  parts: [
    ['rock', 'D..d..D...D.d...'], ['bass', 'r..ro.r.r.o.f.o.'], ['epiano', 'X..x..x...x.x...'], ['strum', '..d.u.d...d.u.d.'], ['ostinato', '0.2.1.2.3.2.1.2.'], ['celli', 'r.r.r.r.r.r.f.r.'], ['highStrings', 'x.......x.......'],
  ],
  drums: 'drive drive2 drive fill drive drive2 drive fill2 wash wash2 wash fill wash wash2 wash fill2',
};
const midnight: Song = {
  bpm: 138, swing: 0.06, root: 69,
  form: [
    {
      name: 'intro', chords: NEON_CHORDS, push: 0.92, lines: [['pianoTop', NEON], ['lead', NEON], ['bells', NEON_ANSWER]],
      parts: [['bass', 'r..ro.r.r.o.f.o.'], ['epiano', 'X..x..x...x.x...'], ['rock', 'D..d..D...D.d...'], ['ostinato', '0.2.1.2.3.2.1.2.'], ['highStrings', 'x...............']],
      drums: 'drive drive2 drive fill drive drive2 drive fill2',
    },
    {
      name: 'verse', chords: 'F#m7 | Bm7 | E | A | F#m7 | Bm7 | Dmaj7 | C#7', push: 0.8,
      lines: [['pianoTop', `3:2 3:2 _:2 3:2 2:2 1:2 _:4 | 2:2 2:2 _:2 2:2 1:2 6,:2 _:4 | 2:2 2:2 _:2 2:2 3:2 5:4 _:2 | 3:6 1:6 _:4 |
        3:2 3:2 _:2 3:2 2:2 1:2 _:4 | 2:2 2:2 _:2 2:2 4:4 _:4 | 4:2 4:2 _:2 4:2 3:2 1:4 _:2 | 3:2 3:2 _:2 2:2 3:4 5#:4`],
      ['fiddle', `_:12 1':2 3':2 | _:12 6:2 2':2 | _:16 | _:8 5:4 1':4 | _:12 1':2 3':2 | _:12 6:2 2':2 | _:32`]],
      parts: [['bass', 'r..o..r.r.f.o.a.r..o..r.f..o..a.'], ['epiano', 'x..x......x.....'], ['ostinato', '0-1-2-1-3-1-2-1-'], ['strum', '..d-..d-..d-..u.'], ['tremolo', 'x...............']],
      drums: 'funk funk funk fill funk funk funk fill2',
    },
    {
      name: 'pre', chords: 'Bm7 | C#m7 | Dmaj7 | E', push: 0.9, lines: [['pianoTop', `4:2 4:2 _:2 4:2 6:4 4:4 | 5:2 5:2 _:2 5:2 7:4 5:4 | 6:2 6:2 _:2 6:2 1':4 6:4 | 7:2 7:2 _:2 7:2 2':8`],
        ['lead', `4:2 4:2 _:2 4:2 6:4 4:4 | 5:2 5:2 _:2 5:2 7:4 5:4 | 6:2 6:2 _:2 6:2 1':4 6:4 | 7:2 7:2 _:2 7:2 2':8`], ['horns', `2:16 | 3:16 | 4:16 | 5:16`, -12]],
      parts: [['rock', 'D.....d.D.....d.'], ['bass', 'r.r.o.r.r.r.o.a.'], ['epiano', 'x...x...x...x...'], ['ostinato', '0.1.2.3.2.1.2.3.'], ['celli', 'r.r.r.r.r.r.r.r.'], ['highStrings', 'x...............']],
      drums: 'drive drive2 push fill2',
    },
    midnightChorus,
    {
      name: 'bridge', chords: 'Dmaj7 | E | C#m7 | F#m7 | Dmaj7 | E | Bm7 | E F#', push: 0.76,
      lines: [['fiddle', `3':6 1':2 6:8 | 2':6 7:2 5:8 | 7:6 5:2 3:4 7:4 | 1':12 _:4 | 6':6 5':2 3':4 1':4 | 5':6 2':2 7:8 | 6:4 2':4 4':4 6':4 | 5':8 3':8`],
        ['horns', `_:64 | 4:16 | 5:16 | 4:16 | 5:8 6:8`, -12]],
      parts: [['piano', '0.1.2.3.4.3.2.1.'], ['bass', 'r..o..r.r.f.o.a.'], ['tremolo', 'x...............'], ['epiano', 'x.......x.......']],
      drums: 'air air air air drive drive2 push fill2',
    },
    { ...midnightChorus, lift: 2 },
  ],
};

// Sapporo Teine, "Lights Out": A minor, 150 BPM. A haunted house on skis: pipe organ, harpsichord and tolling bells over the band.
const CREEP_CHORDS = 'Am | Am | F | E7 | Am | Dm | Bb | E7';
const CREEP = `6:2 1':2 3':4 _:2 2':2 1':4 | 7:2 1':2 6:4 3:8 | 4:2 6:2 1':4 _:2 7:2 1':4 | 7:4 5#:4 3:8 |
  6:2 1':2 3':4 _:2 4':2 3':4 | 4':4 2':4 6:6 1':2 | 2':4 4':2 2':2 7b:6 6:2 | 7:4 5#:4 3:4 _:4`;
const CREEP_HIGH = `3':6 2':2 1':4 3':4 | 4':6 3':2 1':8 | 2':4 4':4 6':6 4':2 | 5#':8 3':4 7:4 |
  6':6 5':2 3':4 1':4 | 2':4 4':4 7b':6 6':2 | 5#':4 3':4 7:4 5#:4 | 6:10 _:6`;
const TOLL = `6:16 | _:16 | 4:16 | 3:16 | 6:16 | _:16 | 4:16 | 3:16`;
const SNEAK = `6:2 _:2 3:2 _:2 6:2 7:2 1':4 | 7:2 _:2 5#:2 _:2 3:8 | 1':2 _:2 6:2 _:2 1':2 2':2 3':4 | 2':2 _:2 7:2 _:2 5#:8 |
  4':4 1':4 6:4 1':4 | 3':4 1':4 5:8 | 4':4 2':2 7b:2 2':8 | 3':4 2':4 7:4 5#:4`;
const STAIRS = `2':4 4':4 6':4 4':4 | 3':4 1':4 6:8 | 2':4 4':4 7b':4 4':4 | 6':4 4':4 1':8 |
  2':2 3':2 4':4 2':2 3':2 4':4 | 4':2 6':2 7b':4 6':2 4':2 2':4 | 3':2 4':2 3':2 2':2 7:4 5#:4 | 3':4 5#':4 7':8`;
const PALE = `3':12 1':4 | 4':8 2':8 | 3':8 6':8 | 7b':8 6':4 4':4 | 1':8 4':8 | 6':8 2':8 | 3':8 5#':8 | 4#':8 1#':8`;
const teineChorus: Section = {
  name: 'chorus', chords: `${CREEP_CHORDS} | Am | F | Dm | E7 | Am | Bb | E7 | Am`, swell: true,
  lines: [['organTop', `${CREEP} | ${CREEP_HIGH}`], ['lead', `${CREEP} | ${CREEP_HIGH}`], ['violins', `${CREEP} | ${CREEP_HIGH}`], ['toll', `${TOLL} | _:128`], ['trumpets', `_:128 | ${CREEP_HIGH}`, -12]],
  parts: [
    ['rock', 'D.d.d.D.d.d.D.d.'], ['bass', 'r.r.r.r.r.f.o.a.'], ['organ', 'X...............'], ['harpsi', '0.1.2.3.2.1.2.1.'],
    ['celli', 'r.r.r.r.r.r.f.r.'], ['trombones', 'X.....x.X.......'], ['highStrings', 'x...............'],
  ],
  drums: 'drive drive2 drive fill drive drive2 drive fill2 wash wash2 wash fill wash wash2 wash fill2',
};
const teine: Song = {
  bpm: 150, swing: 0, root: 60,
  form: [
    // The organ alone in the dark, then everybody at once.
    {
      name: 'intro', chords: CREEP_CHORDS, push: 0.9, lines: [['organTop', CREEP], ['toll', TOLL], ['glass', `3':32 | 1':16 | 7:16 | 3':32 | 4':16 | 3':16`]],
      parts: [['organ', 'X...............'], ['harpsi', '0.1.2.1.3.1.2.1.'], ['bass', '................................................................r.r.r.r.r.f.o.a.r.r.r.r.r.f.o.a.r.r.r.r.r.f.o.a.r.r.r.r.r.f.o.a.'], ['tremolo', 'x...............']],
      drums: 'air air air fill drive drive2 drive fill2',
    },
    {
      name: 'verse', chords: 'Am | E7 | Am | E7 | F | C | Bb | E7', push: 0.8,
      lines: [['harpsiTop', SNEAK], ['pianoTop', SNEAK, -12], ['toll', `_:12 3':4 | _:16 | _:12 6:4 | _:80`], ['glass', `_:64 | 1':16 | 3':16 | 4':16 | 5#':16`]],
      parts: [['bass', 'r...f...r...f.a.'], ['celli', 'r...r...r...r.r.'], ['tremolo', 'x...............'], ['rock', 'D...............']],
      drums: 'funk funk funk fill funk funk funk fill2',
    },
    {
      name: 'pre', chords: 'Dm | Am | Bb | F | Dm | Bb | E7 | E7', push: 0.9, lines: [['harpsiTop', STAIRS], ['lead', STAIRS, -12], ['horns', `2:16 | 1:16 | 2:16 | 1:16 | 4:16 | 4:16 | 3:16 | 5#:16`, -12]],
      parts: [['organ', 'X...............'], ['rock', 'D.....d.D.....d.'], ['bass', 'r.r.f.r.o.r.f.a.'], ['harpsi', '0.1.2.3.2.1.2.3.'], ['celli', 'r.r.r.r.r.r.r.r.'], ['highStrings', 'x...............']],
      drums: 'drive drive2 drive fill double double2 push fill2',
    },
    teineChorus,
    // Something white between the trees: glasses and a violin, no band.
    {
      name: 'bridge', chords: 'Am | Bb | Am | Bb | F | Dm | E7 | F#', push: 0.72, lines: [['glass', PALE], ['fiddle', PALE], ['toll', `6:16 | _:16 | 6:16 | _:16 | 4:16 | _:16 | 3:16 | _:16`]],
      parts: [['harpsi', '0...1...2...1...'], ['tremolo', 'x...............'], ['bass', 'r...............'], ['celli', '................................................................r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.r.']],
      drums: 'air air air air drive drive2 push fill2',
    },
    { ...teineChorus, lift: 2 },
  ],
};

/** The same tune some steps higher in the scale: a second guitar playing in thirds, or sixths below when taken down an octave. */
const above = (tune: string, steps: number) => tune.replace(/([1-7])#?([',]*):/g, (_, d: string, oct: string) => { const n = +d - 1 + steps; return `${(n % 7) + 1}${n > 6 ? `${oct}'` : oct}:`; });

// The avalanche, "White Thunder": D minor, 192 BPM, guitars tuned down a tone. Melodic metal with the orchestra on its heels.
const CHASE_CHORDS = 'Dm | Dm | Bb | C | Dm | Bb | Gm | A';
const CHASE = `6:2 3':2 2':2 3':2 1':2 2':2 7:2 1':2 | 6:6 7:2 1':4 2':4 | 1':2 4':2 3':2 4':2 2':2 3':2 1':2 2':2 | 5:6 1':2 2':8 |
  6:2 3':2 2':2 3':2 1':2 2':2 7:2 1':2 | 4':6 3':2 1':8 | 2':4 1':2 7:2 6:4 2':4`;
const FLIGHT = `1':8 2':4 3':4 | 5':6 3':2 2':8 | 3':6 2':2 7:4 5:4 | 6:12 1':2 2':2 | 2':8 4':4 2':4 | 7:4 2':4 5#':8 | 1':4 7:4 6:8 | _:8 3:2 6:2 1':2 2':2 |
  1':8 2':4 3':4 | 5':6 3':2 2':4 5':4 | 3':6 5':2 7:8 | 6':12 5':4 | 4':6 5':2 6':8 | 5#':8 7:8 | 6':12 _:4 | _:16`;
const FLIGHT_BRASS = `4:16 | 5:16 | 3:16 | 6:8 1':8 | 2':16 | 3':16 | 6:16 | 6:4 _:4 6:4 _:4`;
const CHASE_ANSWER = `_:16 | _:12 6:1 7:1 1':1 2':1 | _:16 | _:12 5:1 6:1 7:1 1':1 | _:16 | _:12 6:1 1':1 2':1 4':1 | _:16 | _:8 3:1 5#:1 7:1 3':1 7:1 2':1 3':1 5#':1`;
const chaseRiff: Section = {
  name: 'intro', chords: CHASE_CHORDS,
  lines: [['lead', `${CHASE} | 7:6 2':2 7:4 5#:4`], ['lead2', `${above(CHASE, 2)} | 2':6 4':2 2':4 7:4`], ['runs', CHASE_ANSWER], ['trumpets', `6:8 _:8 | _:16 | 4:8 _:8 | 5:8 _:8 | 6:8 _:8 | 4:8 _:8 | 2:8 _:8 | 3:8 5#:8`]],
  parts: [['heavy', 'D...----D...----'], ['chug', '----X.x.----X.x.'], ['lowBass', 'r.r.r.r.r.r.r.a.'], ['trombones', 'X.......X.......'], ['highStrings', 'x...............']],
  drums: 'metal metal metal metalFill metal metal metal metalFill',
};
const avalanche: Song = {
  bpm: 192, swing: 0, root: 65,
  form: [
    chaseRiff,
    {
      name: 'verse', chords: 'Dm | Dm | Bb | C | Dm | F | Gm | A', push: 0.92,
      lines: [['trumpets', `6:4 7:4 1':6 7:2 | 6:8 3:8 | 4:4 6:4 1':6 6:2 | 5:12 _:4 | 6:4 7:4 1':6 2':2 | 3':8 1':8 | 2':4 1':4 2':4 4':4 | 3':12 _:4`],
        ['horns', `6:4 7:4 1':6 7:2 | 6:8 3:8 | 4:4 6:4 1':6 6:2 | 5:12 _:4 | 6:4 7:4 1':6 2':2 | 3':8 1':8 | 2':4 1':4 2':4 4':4 | 3':12 _:4`, -12], ['runs', CHASE_ANSWER.replace("3:1 5#:1 7:1 3':1 7:1 2':1 3':1 5#':1", "3':1 2':1 7:1 5#:1 3':1 2':1 7:1 5#:1")]],
      parts: [['chug', 'X.x.x.X.x.x.X.--'], ['heavy', '--------------d.'], ['lowBass', 'r.r.r.r.r.r.r.r.'], ['ostinato', '0.1.2.1.0.1.2.1.'], ['celli', 'r.r.r.r.r.r.r.r.']],
      drums: 'metal2 metal2 metal2 metalFill metal2 metal2 metal2 metalFill',
    },
    {
      name: 'chorus', chords: 'Bb | C | Am | Dm | Gm | A | Dm | Dm | Bb | C | Am | Dm | Gm | A | Dm | Dm', swell: true,
      lines: [['lead', FLIGHT], ['lead2', above(FLIGHT, 2), -12], ['violins', FLIGHT], ['horns', `${FLIGHT_BRASS} | ${FLIGHT_BRASS}`, -12], ['trumpets', `_:128 | ${FLIGHT_BRASS}`]],
      parts: [['heavy', 'D.d.d.D.d.d.D.d.'], ['lowBass', 'r.r.r.r.r.r.f.a.'], ['highStrings', 'x.......x.......'], ['ostinato', '0.1.2.1.3.1.2.1.'], ['celli', 'r.r.r.r.r.r.r.r.']],
      drums: 'metal metal metal metalFill metal metal metal metalFill metal metal metal metalFill metal metal metal metalFill',
    },
    {
      name: 'bridge', chords: 'Dm | C | Bb | C | Dm | F | Gm | A',
      lines: [['lead', `6':4 5':2 3':2 5':4 3':2 2':2 | 2':2 3':2 5':2 3':2 2':4 7:4 | 6:2 1':2 4':2 3':2 4':4 6':4 | 5':12 _:4 | 6':2 5':2 3':2 2':2 3':2 2':2 1':2 6:2 | 5:2 1':2 3':2 5':2 6':4 5':4 | 4':2 2':2 6:2 2':2 4':4 6':4 | 5#':8 3':4 7:4`],
        ['horns', `6:16 | 5:16 | 4:16 | 5:16 | 6:16 | 1':16 | 2':16 | 3':16`, -12]],
      parts: [['chug', 'X.x.X.x.X.x.X.x.'], ['lowBass', 'r.r.o.r.r.r.o.a.'], ['trombones', 'X.....x.....x...'], ['ostinato', '0.1.2.1.3.1.2.1.'], ['celli', 'r.r.r.r.r.r.r.r.']],
      drums: 'chase chase chase metalFill metal metal metal metalFill',
    },
    chaseRiff,
  ],
};
/** Rings out in major when the skier gets away. */
const escape: Song = {
  bpm: 96, swing: 0, root: 65,
  form: [{
    name: 'outro', chords: 'D', lines: [['lead', `6':16`], ['lead2', `1#':16`], ['violins', `6':16`], ['trumpets', `6:4 1#':12`], ['horns', `6:16`, -12], ['runs', `6:1 1#':1 3':1 6':1 _:12`]],
    parts: [['heavy', 'D...............'], ['lowBass', 'r...............'], ['highStrings', 'x...............'], ['trombones', 'X...............'], ['celli', 'r...............']], drums: 'end',
  }],
};

// Tomamu, "Marshmallow Morning": F major, 108 BPM. Lofi and cute: a music box and electric piano over dusty swung drums.
const GLOW_CHORDS = 'Fmaj9 | A7 | Dm9 | F7 | Bbmaj9 | Bbm7 | Am7 D7 | Gm9 C13';
const GLOW = `5:3 6:1 1':2 3':4 2':2 1':4 | 2':3 1':1 7:2 5#:4 7:2 3':4 | 1':3 7:1 6:2 1':4 5:2 6:4 | 5:3 6:1 7b:2 5:4 _:6 |
  4:3 6:1 1':2 3':4 5':2 3':4 | 4':3 3b':1 1':2 6b:4 1':2 4':4 | 3':3 2':1 1':2 7:2 6:2 1#':2 3':4 | 4':3 3':1 2':2 1':2 7:4 5:4`;
const GLOW_HIGH = `5:3 6:1 1':2 3':4 5':2 3':4 | 2':3 3':1 2':2 5#:4 7:2 2':4 | 1':3 2':1 3':2 5':4 3':2 1':4 | 7b:3 1':1 3':2 5':6 _:4 |
  6':3 5':1 4':2 3':4 1':2 3':4 | 4':3 3b':1 1':2 4':4 3b':2 1':4 | 2':3 3':1 4':2 6':2 5':4 7:4 | 1':6 5:1 6:1 1':2 _:6`;
const TWINKLE = `_:12 1':1 3':1 5':2 | _:12 2':1 3':1 7':2 | _:16 | _:10 5':1 3':1 1':1 7b:1 1':2 | _:32 | _:16 | _:16`;
const GLOW_PARTS: Section['parts'] = [
  ['epiano', 'X..x..x...x..x..'], ['bass', 'r..r..o.r..f.oa.r..r..f.o..r..ta'], ['strum', 'd..d.ud..ud..ud.'], ['chop', '....d..u....d..u'], ['highStrings', 'x...............'], ['lowStrings', 'x...............'],
];
const CHAT = `3:2 3:1 5:3 3:2 2:2 1:2 _:4 | 1:2 1:1 3:3 2:2 1:2 6,:2 _:4 | 4:2 4:1 6:3 4:2 3:2 2:2 _:4 | 3:2 3:1 4:3 3:2 2:4 _:4 |
  5:2 5:1 7:3 5:2 3:2 2:2 _:4 | 3:2 3:1 5:3 6:2 5:2 3:2 _:4 | 4:2 4:1 3:3 4:2 5:2 6:2 4:4 | 5:3 3:1 1:4 _:2 5:1 6:1 1':2 3':2`;
const HUM = `6:2 _:1 6:3 5:2 6:2 1':2 3':4 | 4':2 _:1 4':3 3b':2 1':2 6b:2 1':4 | 7:2 _:1 1':3 2':2 3':2 2':2 1':4 | 2':2 _:1 3':3 4':2 5':6 _:2`;
const DRIFT = `3':6 5':2 1':8 | 2':6 1':2 6:8 | 1':3 3':3 6:2 5:8 | 7:3 2':3 5':2 3':8 | 3':6 5':2 6':8 | 6':3 4#':3 2':2 4#':8 | 4':3 3':3 1':2 7:4 3':4 | 1#':4 3':4 5':8`;
const glowTop: Section['lines'] = [['tines', `${GLOW} | ${GLOW_HIGH}`], ['bells', `${GLOW} | ${GLOW_HIGH}`, 12], ['lick', `${GLOW} | ${GLOW_HIGH}`], ['violins', `_:128 | ${GLOW_HIGH}`], ['vibes', `${TWINKLE} | ${TWINKLE}`]];
const tomamu: Song = {
  bpm: 108, swing: 0.28, root: 65,
  form: [
    {
      name: 'intro', chords: 'Fmaj9 | D7 | Gm9 | C13', push: 0.85, lines: [['bells', `5':3 3':1 1':2 5':4 3':2 1':4 | 5':3 3':1 1#':2 5':4 3':2 1#':4 | 4':3 3':1 2':2 4':4 6':2 4':4 | 3':3 2':1 7:2 3':4 _:6`]],
      parts: [['epiano', 'X..x..x...x..x..'], ['bass', 'r.......r.....a.'], ['strum', 'd.....d...d..u..']], drums: 'dusty:3 dustyFill',
    },
    {
      name: 'verse', chords: 'Fmaj9 | Dm9 | Gm9 | C13 | Am7 | D7 | Gm9 C7sus | Fmaj9', push: 0.88,
      lines: [['tines', CHAT], ['pianoTop', CHAT], ['bells', `_:12 1':1 3':1 5':2 | _:12 5':1 3':1 1':2 | _:12 2':1 4':1 6':2 | _:12 6':1 5':1 3':2 | _:12 2':1 3':1 5':2 | _:12 1#':1 3':1 6':2 | _:32`]],
      parts: [['epiano', 'X......x..x.....'], ['bass', 'r..r....r..f..a.r..r..o.r..f.oa.'], ['strum', '...d..d....d..u.'], ['chop', '....d.......d..u'], ['lowStrings', 'x...............']], drums: 'dusty dusty2 dusty dusty2 dusty dusty2 dusty dustyFill',
    },
    {
      name: 'pre', chords: 'Bbmaj9 | Bbm7 | Am7 D7 | Gm9 C7sus', push: 0.92, lines: [['tines', HUM], ['bells', HUM, 12], ['lick', HUM], ['violins', `4:16 | 4:16 | 5:8 6:8 | 6:8 5:8`]],
      parts: [['epiano', 'X..x..x.X..x..x.'], ['bass', 'r..r..r.r..r..a.'], ['strum', 'd..d.ud..ud..ud.'], ['highStrings', 'x...............']], drums: 'skip skip2 skip dustyFill',
    },
    { name: 'chorus', chords: GLOW_CHORDS, swell: true, lines: [['tines', GLOW], ['bells', GLOW, 12], ['lick', GLOW], ['vibes', TWINKLE], ['violins', `3:16 | 2:16 | 3:16 | 1:16 | 3:16 | 4:16 | 3:16 | 4:16`]], parts: GLOW_PARTS, drums: 'skipTop skip skip2 skip skipTop skip2 skip dustyFill' },
    // Sun on the frosted trees: vibraphone with the electric piano, then the beat skips back in.
    {
      name: 'bridge', chords: 'Dm9 | G7 | Bbmaj9 | C6 | Dm9 | G7 | Bbmaj9 C13 | D7', push: 0.84,
      lines: [['vibes', DRIFT], ['tines', DRIFT], ['bells', `_:64 | _:8 3':1 5':1 6':2 _:4 | _:8 4#':1 6':1 7':2 _:4 | _:32`], ['violins', `_:64 | 3:16 | 4#:16 | 4:8 3:8 | 6:16`]],
      parts: [['epiano', 'X.....x...x.....'], ['bass', 'r.......r..f..a.'], ['strum', 'd.....d...d..u..'], ['highStrings', 'x...............']], drums: 'dusty dusty2 dusty dustyFill skip skip2 skip dustyFill',
    },
    { name: 'chorus', chords: `${GLOW_CHORDS} | Fmaj9 | A7 | Dm9 | F7 | Bbmaj9 | Bbm7 | Gm9 C13 | F6`, swell: true, lift: 2, lines: glowTop, parts: GLOW_PARTS, drums: 'skipTop skip skip2 skip skipTop skip2 skip dustyFill skipTop skip skip2 skip skipTop skip2 skip dustyFill' },
  ],
};

/** The boogie of old rock and roll: eighths on a root and fifth, with the finger that keeps reaching for the sixth. */
const boogie = (...bars: [root: string, fifth: string, sixth: string][]): Section['lines'] => [
  ['chug', bars.map(([r]) => `${r}:2 `.repeat(8)).join('|'), -36], ['chug', bars.map(([, f, s]) => `${f}:2 ${f}:2 ${s}:2 ${f}:2 `.repeat(2)).join('|'), -36]];
/** The same riff on guitars in fifths and on the bass. The riffs stay off the seventh, whose fifth is not in the scale. */
const riff = (tune: string): Section['lines'] => [['heavy', tune, -36], ['heavy', above(tune, 4), -36], ['lowBass', tune, -48]];

// Sounkyo Kurodake, "Black Peak Boogie": F minor, 176 BPM. Heavy rock and roll: a syncopated riff, a hammered piano, a brass section and a chorus to shout.
const CRAG = `6:2 6:2 1':3 6:1 2':2 6:2 1':2 6:2 | 6:2 6:2 3':3 2':1 1':2 2':2 5:4 | 6:2 6:2 1':3 6:1 2':2 6:2 3':2 2':2`;
const CRAG_RIFF = `${CRAG} | 4':6 4':2 5':6 5':2 | ${CRAG} | 3':6 3':2 3':4 3':4`;
const HOWL = `_:64 | 3':12 2':2 1':2 | 2':4 1':4 6:8 | 3':12 4':2 3':2 | 2':4 3':4 5#':8`;
const HYMN_CHORDS = 'Db | Ab | Eb | Fm | Db | Ab | Bbm | C7 | Db | Ab | Eb | Fm | Bbm | Db Eb | Fm | Fm';
const HYMN_A = `1':6 6:2 1':4 2':4 | 3':8 5':4 3':4 | 2':6 1':2 2':4 3':4 | 1':4 6:8 _:4 | 1':6 6:2 1':4 2':4 | 3':6 4':2 5':8 | 4':6 3':2 2':4 4':4`;
const HYMN_B = `4':6 3':2 4':4 5':4 | 5':8 3':4 1':4 | 5':6 4':2 2':4 5':4 | 3':6 2':2 1':4 3':4 | 4':4 4':2 5':2 4':4 2':4 | 4':4 3':2 1':2 2':4 5':4`;
const HYMN_TAG = `6:2 6:2 1':3 6:1 2':2 6:2 1':2 6:2 | 6:2 6:2 3':3 2':1 1':6 _:2`;
const HYMN = `${HYMN_A} | 3':4 2':4 7:4 5#:4 | ${HYMN_B} | ${HYMN_TAG}`;
const HYMN_THIRDS = `${above(HYMN_A, 2)} | 5#':4 4':4 2':4 7:4 | ${above(HYMN_B, 2)} | ${HYMN_TAG}`;
const PUNCH = `4:6 4:2 _:8 | _:8 5:2 5:2 3:4 | 2:6 2:2 _:8 | _:8 3:2 3:2 1:4 | 4:6 4:2 _:8 | _:8 5:2 5:2 3:4 | 4:6 4:2 _:8 | 3:6 3:2 5#:8`;
const PUNCH_END = `4:6 4:2 _:8 | _:8 5:2 5:2 3:4 | 2:6 2:2 _:8 | _:8 3:2 3:2 1:4 | 2:6 2:2 _:8 | 4:8 5:8 | 6:6 6:2 _:8 | 6:6 6:2 _:8`;
const GRIT = `_:2 6:2 6:2 1':2 6:2 5:2 3:4 | _:2 6:2 1':2 2':2 1':4 6:4 | _:2 1':2 1':2 2':2 3':4 1':4 | 2':6 7:2 5:4 _:4 |
  _:2 6:2 6:2 1':2 6:2 5:2 3:4 | _:2 6:2 1':2 2':2 4#':4 2':4 | 4':4 3':2 1':2 6:4 1':4 | 7:4 2':2 7:2 5#:8`;
const CLIMB = `2':4 1':2 2':2 4':4 2':4 | 3':6 2':2 1':4 6:4 | 1':4 7:2 1':2 4':4 3':4 | 2':6 1':2 7:4 5:4 | 2':4 1':2 2':2 4':4 5':4 | 5':2 4':2 3':4 1':4 3':4 | 4':6 3':2 2':4 7b:4 | 7:4 2':4 5#':8`;
const FM: [string, string, string] = ['6', "3'", "4#'"];
const kurodakeChorus: Section = {
  name: 'chorus', chords: HYMN_CHORDS, swell: true,
  lines: [['lead', HYMN], ['pianoTop', HYMN], ['lead2', HYMN_THIRDS, -12], ['trumpets', `${PUNCH} | _:128`], ['trumpets', `_:128 | ${HYMN_B} | ${HYMN_TAG}`, -12], ['horns', `${PUNCH} | ${PUNCH_END}`, -12]],
  parts: [['heavy', 'D..d..D.D..d..d.'], ['lowBass', 'r.r.r.r.r.o.f.a.r.r.o.r.r.r.f.a.'], ['piano', 'X.x.x.X.x.x.X.x.'], ['trombones', 'X..x..X.........'], ['highStrings', 'x...............']],
  drums: 'romp romp2 romp metalFill romp romp2 romp metalFill romp romp2 romp metalFill romp romp2 metal metalFill',
};
const kurodake: Song = {
  bpm: 176, swing: 0, root: 68,
  form: [
    {
      name: 'intro', chords: 'Fm | Fm | Fm | Db Eb | Fm | Fm | Fm | C', lines: [...riff(CRAG_RIFF), ['lead', HOWL], ['trumpets', `6:4 _:12 | _:8 5:2 5:2 5:4 | 6:4 _:12 | 6:6 6:2 7:6 7:2 | 1':4 _:12 | _:8 7:2 7:2 7:4 | 1':4 _:12 | 5#:6 5#:2 7:8`]],
      parts: [['piano', 'X.x.x.x.X.x.x.x.'], ['trombones', 'X...............']], drums: 'stomp stomp2 stomp metalFill double double2 double metalFill',
    },
    {
      name: 'verse', chords: 'Fm | Fm | Ab | Eb | Fm | Bb7 | Db | C7', push: 0.9,
      lines: [...boogie(FM, FM, ["1'", "5'", "6'"], ['5', "2'", "3'"], FM, ["2'", "6'", "7'"], ["4'", "1''", "2''"], ["3'", "7'", "1#''"]), ['lead', GRIT], ['pianoTop', GRIT],
        ['trumpets', `_:16 | _:12 1':2 3':2 | _:16 | _:12 2':2 5:2 | _:16 | _:12 2':2 4#':2 | _:16 | 3:2 _:2 3:2 _:2 5#:4 7:4`], ['horns', `_:16 | _:12 6:2 1':2 | _:16 | _:12 7:2 5:2 | _:16 | _:12 6:2 2':2 | 4:16 | 3:16`, -12]],
      parts: [['lowBass', 'r.r.f.r.o.r.f.a.'], ['piano', '--x.--x.--x.--x.']], drums: 'double stomp2 double metalFill double stomp2 double metalFill',
    },
    {
      name: 'pre', chords: 'Bbm | Fm | Db | Eb | Bbm | Fm | Gb | C7', push: 0.94, lines: [['lead', CLIMB], ['pianoTop', CLIMB], ['horns', `2:16 | 1:16 | 1:16 | 2:16 | 4:16 | 3:16 | 4:16 | 5#:16`], ['trumpets', `_:64 | 6:16 | 6:16 | 7b:16 | 7:8 2':8`]],
      parts: [['heavy', 'D...............D.....d.D.....d.'], ['chug', '----X.x.X.x.X.x.----------------'], ['lowBass', 'r.r.r.r.r.r.f.a.'], ['piano', 'X.....x.....x...'], ['highStrings', 'x...............']],
      drums: 'drive drive2 drive metalFill double double2 metal2 metalFill',
    },
    kurodakeChorus,
    // The guitar gets the summit to itself, over stops that turn into a gallop.
    {
      name: 'bridge', chords: 'Fm | Eb | Db | C7 | Fm | Ab | Bbm | C D',
      lines: [['lead', `6:2 1':2 2':2 2#':1 3':1 3':2 5':2 3':2 1':2 | 2':2 5':2 2':2 7:2 5:2 7:2 2':4 | 4':1 3':1 1':2 6:2 1':2 4':4 5':4 | 5#':4 3':2 2':2 7:2 2':2 3':4 |
        3':1 2':1 1':1 6:1 3':1 2':1 1':1 6:1 5':1 3':1 2':1 1':1 5':1 3':1 2':1 1':1 | 5':6 3':2 1':2 2':2 3':4 | 4':2 4':1 3':1 2':2 4':2 5':2 4':2 2':4 | 3':2 2':2 3':2 5#':2 4#':4 1#':4`],
        ['trumpets', `6:2 _:14 | 5:2 _:14 | 4:2 _:14 | 5#:2 _:14 | 6:16 | 1':16 | 2':16 | 7:8 4#:8`], ['horns', `_:64 | 1':16 | 3':16 | 4':16 | 3':8 4#':8`, -12]],
      parts: [['heavy', 'D..d------D.d.--D..d------D.d.--D..d------D.d.--D..d------D.d.--D..d..D.D..d..d.D..d..D.D..d..d.D..d..D.D..d..d.D..d..D.D..d..d.'], ['lowBass', 'r.r.r.r.o.r.f.a.'], ['piano', 'X.x.x.X.x.x.X.x.'], ['trombones', 'X...............']],
      drums: 'stomp stomp2 stomp metalFill metal2 metal2 metal2 metalFill',
    },
    { ...kurodakeChorus, lift: 2 },
  ],
};

export const SONGS: Record<string, Song> = { menu, hirafu, avalanche, escape, furano, rusutsu, midnight, teine, tomamu, kurodake };
