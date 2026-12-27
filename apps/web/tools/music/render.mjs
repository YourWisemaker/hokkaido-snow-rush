// Plays the songs in score.ts with recorded instruments and writes finished audio. Needs ffmpeg and Node 24.
//   node tools/music/render.mjs --samples <dir> --out <dir> [--song menu] [--solo]
// The samples are not in the repository: docs/CREDITS.md lists the repositories to clone into <dir>.
// Every file is the loop plus a tail. The next pass starts at the loop length, over the tail, so there is no seam.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { arrange } from './arrange.ts';
import { GROOVES, SONGS } from './score.ts';

const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? d : process.argv[i + 1]; };
const SAMPLES = arg('samples'), OUT = arg('out', 'shots/music'), ONLY = arg('song'), SOLO = process.argv.includes('--solo');
const SHIP = new URL('../../src/audio/music/', import.meta.url).pathname;
const SR = 44100, TAIL = 3, TMP = `${OUT}/tmp`;
mkdirSync(TMP, { recursive: true });
mkdirSync(SHIP, { recursive: true });

let seed = 1;
const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const wobble = () => (rand() + rand() + rand()) / 1.5 - 1; // -1..1, mostly near 0
/** Input goes through a file: piping both ways can lock up on a busy machine. */
function ffmpeg(args, input) {
  if (input) writeFileSync(`${TMP}/in.f32`, input);
  return execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-v', 'error', '-y', ...args], { maxBuffer: 2 ** 31 - 1 });
}
const pcm = ['-f', 'f32le', '-ar', String(SR), '-ac', '2'];
const floats = (buf) => new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));

// Instruments -----------------------------------------------------------------------------------------------------
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const midiOf = (name) => { const [, l, acc, o] = /^([a-g])(#|b)?(-?\d)$/i.exec(name); return NOTE[l.toLowerCase()] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12 * (+o + 1); };
const files = (dir) => readdirSync(`${SAMPLES}/${dir}`).map((f) => `${SAMPLES}/${dir}/${f}`);

/** Pitched set: `re` must capture note, velocity layer and (optionally) take. Layers are listed soft to loud. */
function pitched(dirs, re, layers, shift = 0) {
  const zones = new Map();
  // Read on the first note, so a song only needs the recordings of its own band.
  const read = () => { for (const f of [].concat(dirs).flatMap(files)) {
    const m = re.exec(f.split('/').pop());
    if (!m || !layers.includes(m[2])) continue;
    const midi = midiOf(m[1]) + shift;
    if (!zones.has(midi)) zones.set(midi, layers.map(() => []));
    zones.get(midi)[layers.indexOf(m[2])].push([[f, 1]]);
  } };
  // Sets with a single take per note borrow the neighbouring note's recording, so a repeated note is never a copy.
  return { pick: (midi, vel) => {
    if (!zones.size) read();
    const [a, b] = [...zones.keys()].sort((x, y) => Math.abs(x - midi) - Math.abs(y - midi));
    const layer = (z) => { const full = zones.get(z).filter((l) => l.length); return full[Math.floor(vel * full.length)].map((mics) => ({ mics, rate: 2 ** ((midi - z) / 12) })); }, takes = layer(a);
    return takes.length > 1 || Math.abs(b - midi) > 5 ? takes : [...takes, ...layer(b)];
  } };
}
/** One drum through its microphones: [folder, gain] each. Layers are vl1, vl2 and so on. */
function drum(mics, range = [0, 1]) {
  const layers = [];
  for (const f of readdirSync(`${SAMPLES}/${DRUMS}/${mics[0][0]}`)) {
    const n = +/_vl(\d+)_/.exec(f)[1] - 1;
    (layers[n] ??= []).push(mics.map(([dir, gain]) => [`${SAMPLES}/${DRUMS}/${dir}/${f}`, gain]));
  }
  return { pick: (_, vel) => layers[Math.floor((range[0] + (range[1] - range[0]) * vel) * layers.length)].map((mics) => ({ mics, rate: 1 })) };
}
const DRUMS = 'karoryfer.big-rusty-drums/Samples', VCSL = 'VCSL', VSCO = 'VSCO-2-CE/Strings';
const emily = pitched('karoryfer.emilyguitar/notes', /^([a-g]b?\d)_(\w+)_rr\d/, ['p', 'mp', 'mf', 'f']);
const shiny = pitched('karoryfer.shinyguitar/Samples/electric', /^([a-g]b?\d)_(vl\d)_rr\d/, ['vl1', 'vl2', 'vl3', 'vl4']);
const jazzBass = pitched('karoryfer.growlybass/sustain', /^([a-g]b?\d)_(\w+)_rr\d/, ['pp', 'p', 'f'], -12);
// Two instruments, one for each side, so the left and right rhythm guitars are truly two players.
const TWANG = 'karoryfer.black-and-green-guitars/Samples', pair = (dir, re, layers) => ['black', 'green'].map((g) => pitched(`${TWANG}/${g}/${dir}`, re, layers, -12));
const grand = pitched(`${VCSL}/Chordophones/Zithers/Grand Piano, Steinway B/Sus`, /_([A-G]#?\d)_(vl\d)_rr1/, ['vl2', 'vl3', 'vl4']);
const snare = drum([['snare_14/center/top', 1], ['snare_14/center/oh', 1.4]], [0.1, 0.95]), kick = [['kick_24/kick/kick', 1], ['kick_24/kick/oh', 0.8]];
const both = (dir) => [[`${dir}/cl`, 0.8], [`${dir}/oh`, 1]];

/**
 * The band. play: instrument. off: seconds to die after the note. jitter: seconds of human timing. ahead: how early a
 * slow attack must start. tight: how long a drum may ring. vibrato: semitones a held string is shaken. feel: how unevenly loud, 0.05 when not given. pump: how far it ducks under each kick. fx: an ffmpeg chain for the whole track. loud: LUFS in the mix. verb: reverb send.
 */
const amp = (drive, cab) => `highpass=f=95,equalizer=f=750:t=q:w=0.8:g=4,volume=${drive}dB:precision=float,asoftclip=type=tanh:oversample=4,highpass=f=75,volume=3dB:precision=float,asoftclip=type=tanh:oversample=4,equalizer=f=115:t=q:w=1:g=2,equalizer=f=420:t=q:w=0.9:g=-3,equalizer=f=2700:t=q:w=0.9:g=4,lowpass=f=${cab},lowpass=f=${cab * 1.25}`;
const kit = { kit: true, off: 0.05, jitter: 0.004 };
const ROCK = {
  kick: { ...kit, play: drum(kick, [0.35, 0.97]), fx: 'equalizer=f=60:t=q:w=1:g=3,equalizer=f=350:t=q:w=1:g=-5,equalizer=f=3800:t=q:w=0.8:g=5,acompressor=threshold=0.15:ratio=3:attack=12:release=90', loud: -23.5, verb: 0.02 },
  snare: { ...kit, play: snare, fx: 'highpass=f=110,equalizer=f=200:t=q:w=1:g=2,equalizer=f=4500:t=q:w=0.7:g=4,acompressor=threshold=0.15:ratio=3:attack=10:release=110', loud: -21.5, verb: 0.16 },
  hat: { ...kit, play: drum(both('hihat_14/tc'), [0.15, 0.8]), fx: 'highpass=f=350', loud: -32, pan: 0.25, verb: 0.03, choke: 'hat' },
  open: { ...kit, play: drum(both('hihat_14/lc'), [0.3, 0.9]), fx: 'highpass=f=350', loud: -30, pan: 0.25, verb: 0.05, choke: 'hat' },
  ride: { ...kit, play: drum(both('ride_22/rd'), [0.35, 0.95]), fx: 'highpass=f=350', loud: -31, pan: -0.3, verb: 0.05 },
  crash: { ...kit, play: drum(both('crash_17/cr'), [0.6, 1]), fx: 'highpass=f=250', loud: -30, pan: -0.25, verb: 0.08 },
  high: { ...kit, play: drum(both('tom_14/center'), [0.4, 0.95]), fx: 'equalizer=f=400:t=q:w=1:g=-5,equalizer=f=3500:t=q:w=0.8:g=4', loud: -25, pan: 0.2, verb: 0.12 },
  mid: { ...kit, play: drum(both('tom_15/center'), [0.4, 0.95]), fx: 'equalizer=f=400:t=q:w=1:g=-5,equalizer=f=3500:t=q:w=0.8:g=4', loud: -25, pan: -0.05, verb: 0.12 },
  low: { ...kit, play: drum(both('tom_18/center'), [0.4, 0.95]), fx: 'equalizer=f=350:t=q:w=1:g=-5,equalizer=f=3500:t=q:w=0.8:g=4', loud: -25, pan: -0.3, verb: 0.12 },
  bass: { play: jazzBass, off: 0.05, jitter: 0.005, fx: 'acompressor=threshold=0.1:ratio=4:attack=8:release=120,volume=9dB:precision=float,asoftclip=type=tanh:oversample=4,equalizer=f=80:t=q:w=1:g=3,equalizer=f=250:t=q:w=1:g=-3,equalizer=f=900:t=q:w=0.9:g=3,lowpass=f=4500', loud: -22.5, verb: 0 },
  rock: { play: emily, off: 0.035, jitter: 0.007, strum: 0.007, double: true, fx: amp(21, 5200), loud: -20.5, verb: 0.05 },
  strum: { play: emily, off: 0.06, jitter: 0.006, strum: 0.009, fx: amp(5, 6500) + ',highpass=f=180', loud: -27, pan: 0.45, verb: 0.12 },
  lead: { play: emily, off: 0.05, jitter: 0.006, fx: amp(16, 5600) + ',highpass=f=160', loud: -20, verb: 0.18, echo: 0.14, stem: 'hype' },
  piano: { play: grand, off: 0.12, jitter: 0.006, fx: 'highpass=f=160,equalizer=f=3000:t=q:w=0.7:g=3,acompressor=threshold=0.15:ratio=2.5:attack=15:release=150', loud: -26.5, pan: -0.2, verb: 0.12 },
  pianoTop: { play: grand, off: 0.15, jitter: 0.005, fx: 'highpass=f=160,equalizer=f=3200:t=q:w=0.7:g=3,acompressor=threshold=0.15:ratio=2.5:attack=15:release=150', loud: -23, pan: 0.1, verb: 0.16 },
  // The orchestra. Its players start a little early, so the note speaks on the beat.
  ostinato: { play: pitched([`${VSCO}/Viola Section/spic`, `${VSCO}/Violin Section/Spic`], /[Ss]pic_([A-G]#?\d)_(v\d)_/, ['v1', 'v2'], 12), off: 0.12, jitter: 0.006, ahead: 0.015, fx: 'highpass=f=200,equalizer=f=2800:t=q:w=0.8:g=4,acompressor=threshold=0.15:ratio=2:attack=10:release=120', loud: -26, pan: -0.35, verb: 0.25 },
  celli: { play: pitched(`${VSCO}/Cello Section/spic`, /spic_([A-G]#?\d)_(v\d)_/, ['v1', 'v2'], 12), off: 0.12, jitter: 0.006, ahead: 0.015, fx: 'highpass=f=90,equalizer=f=1800:t=q:w=0.8:g=4', loud: -28, pan: 0.35, verb: 0.2 },
  bells: { play: pitched(`${VCSL}/Idiophones/Struck Idiophones/Glockenspiel`, /_([A-G]#?\d)_()/, [''], 12), off: 0.8, jitter: 0.006, fx: 'highpass=f=500', loud: -30, pan: 0.3, verb: 0.3 },
  tremolo: { play: pitched(`${VSCO}/Violin Section/Trem`, /_([A-G]#?\d)_(v\d)/, ['v1', 'v2'], 12), off: 0.3, jitter: 0.01, ahead: 0.05, fx: 'highpass=f=250', loud: -30, pan: -0.3, verb: 0.35 },
  fiddle: { play: pitched('VSCO-2-CE/Strings/Solo Violin/Arco Vib', /ArcoVib_([A-G]#?\d)_(\w)/, ['p', 'f']), off: 0.14, jitter: 0.008, ahead: 0.04, fx: 'highpass=f=190,equalizer=f=2600:t=q:w=0.8:g=2,acompressor=threshold=0.12:ratio=2:attack=20:release=200', loud: -20.5, pan: 0.05, verb: 0.35, echo: 0.1 },
  violins: { play: pitched(`${VSCO}/Violin Section/susVib`, /susVib_([A-G]#?\d)_(v\d)/, ['v1', 'v2'], 12), off: 0.1, jitter: 0.008, ahead: 0.05, fx: 'highpass=f=300,equalizer=f=3500:t=q:w=0.8:g=2', loud: -25.5, pan: -0.3, verb: 0.3, stem: 'hype' },
  runs: { play: pitched([`${VSCO}/Violin Section/Spic`, `${VSCO}/Viola Section/spic`], /[Ss]pic_([A-G]#?\d)_(v\d)_/, ['v1', 'v2'], 12), off: 0.08, jitter: 0.004, ahead: 0.015, fx: 'highpass=f=250,equalizer=f=3200:t=q:w=0.8:g=4', loud: -27, pan: -0.25, verb: 0.3, stem: 'hype' },
  highStrings: { play: pitched(`${VSCO}/Violin Section/susVib`, /susVib_([A-G]#?\d)_(v\d)/, ['v1', 'v2'], 12), off: 0.22, jitter: 0.01, ahead: 0.05, fx: 'highpass=f=250,equalizer=f=3000:t=q:w=0.8:g=2', loud: -29, pan: -0.2, verb: 0.35, stem: 'hype' },
  horns: { play: pitched('VSCO-2-CE/Brass/F Horn/sus', /sus_([A-G]#?\d)_(v\d)/, ['v1', 'v2', 'v3'], 12), off: 0.16, jitter: 0.008, ahead: 0.03, fx: 'highpass=f=110,equalizer=f=1500:t=q:w=0.8:g=3', loud: -25, pan: 0.3, verb: 0.35, stem: 'hype' },
  trumpets: { play: pitched('VSCO-2-CE/Brass/Trumpet/susvib', /susvib_([A-G]#?\d)_(v\d)/, ['v1', 'v2'], 12), off: 0.08, jitter: 0.006, ahead: 0.015, fx: 'highpass=f=200', loud: -25, pan: -0.15, verb: 0.3, stem: 'hype' },
  trombones: { play: pitched('VSCO-2-CE/Brass/Tenor Trombone/stac', /stac_([A-G]#?\d)_(v\d)_/, ['v2', 'v3', 'v4'], 12), off: 0.15, jitter: 0.006, ahead: 0.01, fx: 'highpass=f=80,equalizer=f=1800:t=q:w=0.8:g=3', loud: -28, pan: 0.2, verb: 0.25, stem: 'hype' },
  swell: { play: { pick: () => [{ mics: [[`${SAMPLES}/${VCSL}/Idiophones/Struck Idiophones/Suspended Cymbal 1/susCymb1_cresc_1.5s.wav`, 1]], rate: 1 }] }, kit: true, off: 0.5, jitter: 0, ahead: 1.15, fx: 'highpass=f=250', loud: -31, verb: 0.15, stem: 'hype' },
};
const METAL = {
  ...ROCK,
  kick: { ...ROCK.kick, jitter: 0.003, tight: 0.13, play: drum(kick, [0.3, 0.85]), fx: 'highpass=f=45,equalizer=f=65:t=q:w=1:g=2,equalizer=f=350:t=q:w=0.9:g=-8,equalizer=f=4200:t=q:w=0.8:g=14,acompressor=threshold=0.15:ratio=3:attack=6:release=60', loud: -23, verb: 0 },
  snare: { ...ROCK.snare, loud: -20.5 },
  heavy: { play: pair('ord', /_([a-g]b?\d)_(\w+)_rr\d/, ['mf', 'f']), double: true, off: 0.03, jitter: 0.006, strum: 0.004, fx: amp(27, 5000), loud: -20, verb: 0.04 },
  chug: { play: pair('stac', /_([a-g]b?\d)_()rr\d/, ['']), double: true, off: 0.03, jitter: 0.005, strum: 0.003, fx: amp(25, 4800), loud: -21.5, verb: 0.03 },
  lowBass: { ...ROCK.bass, fx: ROCK.bass.fx.replace('volume=9dB', 'volume=14dB'), loud: -22 },
  lead: { ...ROCK.lead, fx: amp(18, 5800) + ',highpass=f=160', loud: -19, pan: -0.12, stem: 'band' },
  lead2: { ...ROCK.lead, fx: amp(17, 5600) + ',highpass=f=160', loud: -23, pan: 0.35 },
  runs: { ...ROCK.ostinato, loud: -26, stem: 'hype' },
};
const COSY = {
  kick: { ...kit, jitter: 0.007, play: drum(kick, [0.1, 0.5]), fx: 'equalizer=f=65:t=q:w=1:g=3,equalizer=f=350:t=q:w=1:g=-3,lowpass=f=5000', loud: -25, verb: 0.03 },
  brush: { ...kit, jitter: 0.009, play: drum([['snare_14/brush/top', 1], ['snare_14/brush/oh', 1.2]], [0.1, 0.8]), fx: 'highpass=f=140,equalizer=f=230:t=q:w=1:g=2,lowpass=f=9000', loud: -25, verb: 0.16 },
  tap: { ...kit, jitter: 0.008, play: drum(both('hihat_14/tc'), [0, 0.35]), fx: 'highpass=f=400,lowpass=f=9500', loud: -34, pan: 0.2, verb: 0.06, choke: 'hat' },
  sizzle: { ...kit, jitter: 0.008, play: drum(both('ride_22/rd'), [0, 0.4]), fx: 'highpass=f=400,lowpass=f=9000', loud: -33, pan: -0.2, verb: 0.08 },
  bass: { play: jazzBass, off: 0.09, jitter: 0.008, quiet: 0.6, fx: 'acompressor=threshold=0.1:ratio=3:attack=15:release=150,equalizer=f=90:t=q:w=1:g=2,lowpass=f=1100', loud: -22, verb: 0.02 },
  epiano: { play: pitched(`${VCSL}/Electrophones/TX81Z/FM Piano`, /_([A-G]#?\d)_(vl\d)/, ['vl1', 'vl2', 'vl3']), off: 0.25, jitter: 0.006, strum: 0.012, quiet: 0.75, fx: 'highpass=f=120,equalizer=f=300:t=q:w=0.8:g=2,lowpass=f=4200', loud: -23, pan: -0.15, verb: 0.2 },
  pianoTop: { play: grand, off: 0.3, jitter: 0.012, quiet: 0.62, fx: 'highpass=f=120,equalizer=f=250:t=q:w=0.8:g=1.5,lowpass=f=8000,acompressor=threshold=0.12:ratio=2:attack=20:release=200', loud: -19, pan: 0.05, verb: 0.24 },
  bells: { play: pitched(`${VCSL}/Idiophones/Struck Idiophones/Glockenspiel`, /_(?:loud|medium|soft)_?([A-G]#?\d)_()/, [''], 12), off: 0.8, jitter: 0.012, fx: 'highpass=f=500,lowpass=f=9000', loud: -30, pan: 0.3, verb: 0.35 },
  lick: { play: shiny, off: 0.12, jitter: 0.012, quiet: 0.7, fx: 'highpass=f=110,equalizer=f=1800:t=q:w=0.8:g=2,lowpass=f=6000,acompressor=threshold=0.12:ratio=2.5:attack=12:release=160', loud: -24, pan: -0.35, verb: 0.24, echo: 0.12 },
  chop: { play: shiny, off: 0.1, jitter: 0.008, strum: 0.012, quiet: 0.6, short: 0.3, fx: 'highpass=f=250,lowpass=f=6000', loud: -31, pan: 0.45, verb: 0.2 },
  highStrings: { ...ROCK.highStrings, quiet: 0.4, fx: 'highpass=f=220,lowpass=f=6000', loud: -31 },
  lowStrings: { play: pitched(`${VSCO}/Cello Section/susvib`, /susvib_([A-G]#?\d)_(v\d)/, ['v1', 'v3'], 12), quiet: 0.4, off: 0.22, jitter: 0.01, ahead: 0.05, fx: 'highpass=f=110,lowpass=f=4000', loud: -32, pan: 0.35, verb: 0.3, stem: 'hype' },
};
const BRIGHT = { ...ROCK, bells: { ...ROCK.bells, loud: -25, pan: 0.15 }, rock: { ...ROCK.rock, loud: -22.5 }, strum: { ...ROCK.strum, loud: -24 } };
const NIGHT = { ...ROCK, epiano: { ...COSY.epiano, quiet: 1, fx: 'highpass=f=150,lowpass=f=6000', loud: -25, pan: -0.25 }, rock: { ...ROCK.rock, loud: -22 }, ostinato: { ...ROCK.ostinato, loud: -24.5 }, bass: { ...ROCK.bass, loud: -21.5 } };
const ORGAN = pitched(`${VCSL}/Aerophones/Edge-blown Aerophones/Pipe Organ/Loud`, /_([A-G]#?\d)()\.wav/, [''], 12), HARPSI = pitched(`${VCSL}/Chordophones/Zithers/Harpsichord, Italian/Sustains/stop1`, /_([A-G]#?\d)_()/, [''], 12);
const HAUNTED = {
  ...ROCK,
  organ: { play: ORGAN, off: 0.3, jitter: 0.004, fx: 'highpass=f=90,equalizer=f=300:t=q:w=0.8:g=-2', loud: -26, pan: -0.15, verb: 0.35 },
  organTop: { play: ORGAN, off: 0.18, jitter: 0.004, fx: 'highpass=f=180,equalizer=f=2400:t=q:w=0.8:g=3', loud: -21.5, pan: 0.05, verb: 0.35 },
  harpsi: { play: HARPSI, off: 0.15, jitter: 0.006, fx: 'highpass=f=220,equalizer=f=3500:t=q:w=0.7:g=3', loud: -27, pan: 0.4, verb: 0.2 },
  harpsiTop: { play: HARPSI, off: 0.2, jitter: 0.005, fx: 'highpass=f=180,equalizer=f=3000:t=q:w=0.7:g=3', loud: -22.5, pan: -0.1, verb: 0.25 },
  toll: { play: pitched(`${VCSL}/Idiophones/Struck Idiophones/Tubular Bells 1`, /_([A-G]#?\d)_(f+|p+)_/, ['p', 'pp', 'f', 'ff', 'fff'], 12), off: 2, jitter: 0.004, fx: 'highpass=f=120', loud: -26, pan: 0.25, verb: 0.4 },
  glass: { play: pitched(`${VCSL}/Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow`, /_([A-G]#?\d)_()/, [''], 12), off: 0.9, jitter: 0.02, ahead: 0.25, fx: 'highpass=f=300', loud: -28, pan: -0.35, verb: 0.5, echo: 0.15 },
  tremolo: { ...ROCK.tremolo, loud: -27 },
  rock: { ...ROCK.rock, loud: -22 },
};
const SMALL = `${SAMPLES}/${VCSL}/Idiophones/Struck Idiophones`, BODY = 'body_percussion/Samples/body',
  body = (re) => ({ pick: (() => { let all; return () => all ??= files(BODY).filter((f) => re.test(f)).map((f) => ({ mics: [[f, 1]], rate: 1 })); })() }), hits = (...names) => ({ pick: () => names.map((n) => ({ mics: [[`${SMALL}/${n}.wav`, 1]], rate: 1 })) });

// Electronic instruments, for the one song that is electronic. Two takes a note, so a repeated note is never a copy.
const synth = (name, seconds, voice) => ({ pick: (midi) => [0, 1].map((take) => {
  const key = `${name}-${midi}-${take}`;
  if (!loaded.has(key)) {
    const n = Math.round(seconds * SR), x = new Float32Array(n * 2), at = voice(440 * 2 ** ((midi - 69) / 12));
    let peak = 0;
    for (let i = 0; i < n; i++) { const [l, r] = at(i / SR); x[2 * i] = l; x[2 * i + 1] = r; peak = Math.max(peak, Math.abs(l), Math.abs(r)); }
    loaded.set(key, { x, peak });
  }
  return { mics: [[key, 1]], rate: 1 };
}) });
/** A saw wave from phase and step, its corner rounded so high notes do not alias. */
const saw = (p, d) => { const v = 2 * p - 1; if (p < d) { const t = p / d; return v - (2 * t - t * t - 1); } if (p > 1 - d) { const t = (p - 1) / d; return v - (t * t + 2 * t + 1); } return v; };
const wave = (f, start = rand()) => { let p = start; const d = f / SR; return () => { p = (p + d) % 1; return saw(p, d); }; };
const dark = () => { let a = 0, b = 0; return (x, hz) => { const k = 1 - Math.exp((-2 * Math.PI * hz) / SR); a += k * (x - a); b += k * (a - b); return b; }; };
const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
const SAWS = synth('saws', 2.4, (f) => {
  const all = [-0.16, -0.1, -0.045, 0, 0.05, 0.095, 0.155].map((cents, i) => ({ w: wave(f * 2 ** (cents / 12)), pan: ((i * 5) % 7) / 6 })), l = dark(), r = dark();
  return (t) => { let a = 0, b = 0; for (const { w, pan } of all) { const v = w(); a += v * (1 - pan * 0.8); b += v * (0.2 + pan * 0.8); } const hz = 1500 + 4200 * Math.exp(-4 * t), e = Math.min(1, t / 0.008); return [l(a, hz) * e, r(b, hz) * e]; };
});
const PLUCK = synth('pluck', 1.4, (f) => { const start = rand(), w = wave(f, start), w2 = wave(f, (start + 0.3) % 1), v = wave(f * 1.004), lp = dark(); return (t) => { const y = (lp(w() - w2() + 0.6 * v(), 900 + 6500 * Math.exp(-13 * t)) + 0.35 * sine(2 * f, t) * Math.exp(-9 * t)) * Math.exp(-3.6 * t) * Math.min(1, t / 0.002); return [y, y]; }; });
const SING = synth('sing', 3, (f) => { const w = wave(f), v = wave(f * 1.005), l = dark(), r = dark(); return (t) => { const a = w(), b = v(), hz = 1100 + 2600 * Math.min(1, t * 6), e = Math.min(1, t / 0.03); return [l(a + 0.5 * b, hz) * e, r(0.5 * a + b, hz) * e]; }; });
const KEYS = synth('keys', 3, (f) => (t) => { const y = (sine(f, t) + 0.4 * sine(2 * f, t) * Math.exp(-2.5 * t) + 0.16 * sine(4 * f, t) * Math.exp(-9 * t)) * Math.exp(-1.5 * t) * Math.min(1, t / 0.006), sway = 0.22 * sine(4.6, t); return [y * (1 + sway), y * (1 - sway)]; });
const SUB = synth('sub', 2.4, (f) => (t) => { const y = Math.tanh(1.6 * (sine(f, t) + 0.3 * sine(2 * f, t) + 0.14 * sine(3 * f, t))) * Math.min(1, t / 0.006); return [y, y]; });
const THUMP = synth('thump', 0.5, () => (t) => { const y = Math.tanh(2 * Math.sin(2 * Math.PI * (47 * t + (150 / 34) * (1 - Math.exp(-34 * t)))) * Math.exp(-8 * t)) + 0.25 * (rand() * 2 - 1) * Math.exp(-420 * t); return [y, y]; });
/** Old tape: it wavers a little and has lost its top. */
const tape = (hz) => `vibrato=f=0.8:d=0.16,asoftclip=type=tanh:oversample=2,lowpass=f=${hz}`;
const KAWAII = {
  ...COSY,
  kick: { ...kit, jitter: 0, play: THUMP, fx: 'highpass=f=38,equalizer=f=3000:t=q:w=0.8:g=4', loud: -22, verb: 0 },
  snare: { ...ROCK.snare, jitter: 0.004, fx: 'highpass=f=220,lowpass=f=8000', loud: -31, verb: 0.2 },
  clap: { ...kit, jitter: 0.007, play: [body(/handclap_vl2/), body(/handclap_vl1|fingerclap_vl2/)], double: true, fx: 'highpass=f=350,equalizer=f=1500:t=q:w=0.8:g=3', loud: -23, verb: 0.2 },
  snap: { ...kit, jitter: 0.007, play: body(/\/snap_/), fx: 'highpass=f=500', loud: -29, pan: 0.3, verb: 0.2 },
  tap: { ...COSY.tap, jitter: 0.005, loud: -32 },
  open: { ...ROCK.open, jitter: 0.004, tight: 0.16, fx: 'highpass=f=2500,lowpass=f=11000', loud: -31, verb: 0.03, stem: 'hype' },
  crash: { ...ROCK.crash, fx: 'highpass=f=300,lowpass=f=9000', loud: -35 },
  shake: { ...kit, jitter: 0.005, play: hits(...['Up', 'Down'].flatMap((d) => [1, 2].map((n) => `Shaker, Small/Mid_ShakerHighFaster_${d}_rr${n}`))), fx: 'highpass=f=1500,lowpass=f=9000', loud: -34, pan: -0.3, verb: 0.08, stem: 'hype' },
  bass: { play: SUB, off: 0.05, jitter: 0, fx: 'highpass=f=38,equalizer=f=180:t=q:w=0.8:g=4,lowpass=f=1200', loud: -23.5, pump: 0.85 },
  keys: { play: KEYS, off: 0.2, jitter: 0.008, strum: 0.008, feel: 0.1, fx: tape(3600), loud: -21.5, verb: 0.18, pump: 0.45 },
  saws: { play: SAWS, off: 0.09, jitter: 0.002, fx: 'highpass=f=170,' + tape(9500), loud: -17, verb: 0.16, pump: 0.8 },
  pluck: { play: PLUCK, off: 0.12, jitter: 0.004, feel: 0.1, fx: tape(9000), loud: -18.5, pan: 0.05, verb: 0.2, echo: 0.22, pump: 0.25 },
  sing: { play: SING, off: 0.12, jitter: 0.006, vibrato: 0.22, fx: tape(6500), loud: -19, verb: 0.26, echo: 0.16, pump: 0.3 },
  vibes: { play: pitched(`${VCSL}/Idiophones/Struck Idiophones/Vibraphone/Soft Mallets`, /_([A-G]#?\d)_(v\d)_/, ['v1', 'v2'], 12), off: 0.5, jitter: 0.008, fx: 'highpass=f=200', loud: -27, pan: -0.3, verb: 0.3, stem: 'hype' },
  lick: { ...COSY.lick, jitter: 0.012, feel: 0.12, vibrato: 0.15, quiet: 0.85, fx: `${COSY.lick.fx},${tape(4200)}`, loud: -20.5, pan: -0.1 },
  chop: { ...COSY.chop, loud: -28, stem: 'hype' },
  swell: { ...ROCK.swell, loud: -32 },
};
const PEAK = {
  ...METAL,
  // Less click and more room than the metal of the dangers: a kit in a hall, not a machine.
  kick: { ...METAL.kick, jitter: 0.005, tight: 0.25, fx: METAL.kick.fx.replace('g=14', 'g=7'), loud: -22, verb: 0.05 },
  snare: { ...METAL.snare, jitter: 0.006, loud: -19.5, verb: 0.22 },
  heavy: { ...METAL.heavy, jitter: 0.009, fx: amp(24, 7200) + ',equalizer=f=3600:t=q:w=0.8:g=3', loud: -18.5, verb: 0.06 },
  chug: { ...METAL.chug, jitter: 0.007, fx: amp(24, 6800) + ',equalizer=f=3600:t=q:w=0.8:g=3', loud: -19 },
  wall: { ...METAL.heavy, jitter: 0.012, fx: amp(16, 6200), loud: -22, verb: 0.12, stem: 'hype' },
  lowBass: { ...METAL.lowBass, loud: -20.5 },
  lead: { ...METAL.lead, vibrato: 0.3, fx: amp(20, 5200) + ',highpass=f=130', loud: -21.5, verb: 0.2 },
  lead2: { ...METAL.lead2, vibrato: 0.3, fx: amp(18, 5200) + ',highpass=f=130', loud: -23.5 },
};
const BANDS = {
  menu: { desk: COSY, room: 2.2, loud: -15 },
  hirafu: { desk: ROCK, room: 1.5, loud: -13.8 }, furano: { desk: BRIGHT, room: 1.5, loud: -13.8 }, rusutsu: { desk: ROCK, room: 1.4, loud: -13.8 }, midnight: { desk: NIGHT, room: 1.8, loud: -13.8 },
  teine: { desk: HAUNTED, room: 2.6, loud: -13.8 },
  tomamu: { desk: KAWAII, room: 1.9, loud: -13.8 }, kurodake: { desk: PEAK, room: 1.6, loud: -13.8 },
  avalanche: { desk: METAL, room: 1.3, loud: -13.8 }, escape: { desk: METAL, room: 2.4, loud: -14 },
};

// Playing ---------------------------------------------------------------------------------------------------------
const loaded = new Map();
/** One recorded hit, all microphones summed, from just before the attack. */
function hit(mics) {
  const key = mics[0][0];
  let s = loaded.get(key);
  if (s) return s;
  const takes = mics.map(([f, gain]) => { const x = floats(ffmpeg(['-i', f, '-t', '7', ...pcm, '-'])); for (let i = 0; i < x.length; i++) x[i] *= gain; return x; });
  const x = takes.reduce((a, b) => { const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) a[i] += b[i]; return a.subarray(0, n); });
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  let on = 0;
  while (Math.abs(x[on]) < peak * 0.03) on++;
  s = { x: x.slice(Math.max(0, (on >> 1) - 60) * 2), peak };
  loaded.set(key, s);
  return s;
}
/** Adds a note, resampled with a cubic so it keeps its top end, faded in over 1 ms and out over `off` seconds. */
function strike(track, { x }, at, rate, gain, pan, len, off, vibrato = 0) {
  const start = Math.max(0, Math.round(at * SR)), n = x.length >> 1, total = Math.min(Math.floor((n - 3) / rate) - (vibrato ? 200 : 0), Math.round((len + off) * SR), (track.length >> 1) - start);
  const hold = len * SR, fade = off * SR, l = gain * Math.min(1, 1 - pan), r = gain * Math.min(1, 1 + pan);
  // The finger starts to shake the string once the note is held.
  const turn = (2 * Math.PI * 5.4) / SR, sway = (vibrato * Math.log(2)) / 12 / turn;
  for (let i = 0; i < total; i++) {
    const p = Math.max(1, (i + (sway ? sway * Math.min(1, Math.max(0, i / SR - 0.16) * 5) * Math.sin(i * turn) : 0)) * rate + 1), k = Math.floor(p), t = p - k;
    const env = Math.min(1, i / 44, (total - i) / 400) * (i > hold ? (1 - (i - hold) / fade) ** 2 : 1);
    for (let c = 0; c < 2; c++) {
      const a = x[2 * k - 2 + c], b = x[2 * k + c], d = x[2 * k + 2 + c], e = x[2 * k + 4 + c];
      track[2 * (start + i) + c] += env * (c ? r : l) * (b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))));
    }
  }
}

const lastTake = new Map();
/** The recording for this note: the layer its strength falls in, and never the same take twice running. */
function choose(play, midi, vel) {
  const takes = play.pick(midi, Math.min(0.999, Math.max(0, vel))), last = lastTake.get(play) ?? '';
  const fresh = takes.filter((t) => t.mics[0][0] !== last), take = (fresh.length ? fresh : takes)[Math.floor(rand() * (fresh.length || takes.length))];
  lastTake.set(play, take.mics[0][0]);
  return { sample: hit(take.mics), rate: take.rate, id: take.mics[0][0] };
}

function perform(voice, desk, notes, beat, samples, report) {
  const passes = desk.double ? [-0.9, 0.9] : [desk.pan ?? 0];
  const out = new Float32Array(samples * 2);
  let previous = '', repeats = 0;
  passes.forEach((pan, side) => {
    const play = Array.isArray(desk.play) ? desk.play[side] : desk.play, track = new Float32Array(samples * 2), chords = Map.groupBy(notes, (n) => n.at);
    for (const chord of chords.values()) {
      const late = desk.jitter * wobble(), feel = (desk.feel ?? 0.05) * wobble();
      chord.sort((a, b) => (a.stroke === 'up' ? b.midi - a.midi : a.midi - b.midi)).forEach((n, k) => {
        const vel = (n.vel + feel + 0.03 * wobble()) * (desk.quiet ?? 1), { sample, rate, id } = choose(play, n.midi, vel);
        if (id === previous) repeats++;
        previous = id;
        const at = 0.05 + n.at * beat + late + k * (desk.strum ?? 0) - (desk.ahead ?? 0) + 0.0015 * wobble();
        const ring = desk.choke ? (n.cut ? (n.cut - n.at) * beat : 1.5) : desk.tight ?? 6, len = desk.kit ? ring : Math.min(desk.short ?? 99, n.len * beat);
        // Layers were recorded at their real loudness; meet halfway so soft notes stay in the mix.
        strike(track, sample, Math.max(0, at), rate, (0.45 + 0.55 * vel) * (0.35 / Math.max(0.08, sample.peak)) ** 0.6, desk.double || !pan ? 0 : pan, len + (desk.ahead ?? 0), desk.off, desk.vibrato);
      });
    }
    // Each amp gets its own chord: the strings distort together, as they do through a real one.
    const wet = effect(track, desk.double ? `${desk.fx},pan=stereo|c0=${pan < 0 ? 1 : 0.1}*c0|c1=${pan < 0 ? 0.1 : 1}*c1` : desk.fx);
    for (let i = 0; i < out.length; i++) out[i] += wet[i];
  });
  report.push(`${voice}: ${notes.length} notes, ${repeats} repeated takes`);
  return out;
}
/** A hat only has one pair of cymbals: each hit cuts the one before. */
function choke(notes, desk) {
  const hats = notes.filter((n) => desk[n.voice]?.choke).sort((a, b) => a.at - b.at);
  hats.forEach((n, i) => { n.cut = hats[i + 1]?.at; });
}

// Mixing ----------------------------------------------------------------------------------------------------------
const effect = (x, chain) => { const y = floats(ffmpeg([...pcm, '-i', `${TMP}/in.f32`, '-af', chain, ...pcm, '-'], Buffer.from(x.buffer))), z = new Float32Array(x.length); z.set(y.subarray(0, z.length)); return z; };
function loudness(x) {
  writeFileSync(`${TMP}/l.f32`, Buffer.from(x.buffer));
  const log = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostdin -f f32le -ar ${SR} -ac 2 -i "${TMP}/l.f32" -af ebur128=peak=true -f null - 2>&1 | tail -20`]).toString();
  return { lufs: +/I:\s+(-?[\d.]+) LUFS/.exec(log)[1], peak: +/Peak:\s+(-?[\d.]+)/.exec(log)[1] };
}
const db = (x) => 10 ** (x / 20);
const mixIn = (to, x, g) => { for (let i = 0; i < to.length; i++) to[i] += x[i] * g; };

/** Steps back under every kick and swells up again behind it. */
function duck(x, kicks, beat, depth) {
  for (const k of kicks) for (let i = 0, from = Math.round((0.05 + k.at * beat) * SR); i < 0.34 * SR && 2 * (from + i) < x.length; i++) {
    const t = i / SR, g = 1 - depth * Math.min(1, t / 0.004) * (1 - t / 0.34) ** 1.5;
    x[2 * (from + i)] *= g; x[2 * (from + i) + 1] *= g;
  }
}

/** A small wooden room: decorrelated noise that darkens as it dies. */
function room(seconds) {
  const n = Math.round(seconds * SR), ir = new Float32Array(n * 2);
  for (let c = 0; c < 2; c++) for (let i = 0, lp = 0; i < n; i++) { const t = i / n; lp += (0.7 - 0.55 * t) * (rand() * 2 - 1 - lp); ir[2 * i + c] = lp * Math.exp(-6.5 * t) * Math.min(1, i / 600); }
  let sum = 0;
  for (const v of ir) sum += v * v;
  for (let i = 0; i < ir.length; i++) ir[i] *= 1 / Math.sqrt(sum / 2);
  writeFileSync(`${TMP}/ir.wav`, ffmpeg([...pcm, '-i', `${TMP}/in.f32`, '-c:a', 'pcm_f32le', '-f', 'wav', '-'], Buffer.from(ir.buffer)));
}
/** AAC for the game. Both stems of a song together stay under 1.6 MB. */
const ship = (name, rate, channels = 2) => execFileSync('ffmpeg', ['-hide_banner', '-nostdin', '-v', 'error', '-y', '-i', `${OUT}/${name}.wav`, '-c:a', 'aac_at', ...rate, '-ac', String(channels), '-map_metadata', '-1', '-movflags', '+faststart', `${SHIP}${name}.m4a`]);
const save = (name, x) => ffmpeg([...pcm, '-i', `${TMP}/in.f32`, '-c:a', 'pcm_s16le', `${OUT}/${name}.wav`], Buffer.from(x.buffer));

for (const [name, { desk, room: size, loud }] of Object.entries(BANDS)) {
  if (ONLY && ONLY !== name) continue;
  seed = 7;
  const song = SONGS[name], { notes, beats } = arrange(song, GROOVES), beat = 60 / song.bpm, loop = beats * beat, samples = Math.round((loop + TAIL) * SR), report = [];
  choke(notes, desk);
  room(size);
  const stems = { band: new Float32Array(samples * 2), hype: new Float32Array(samples * 2) }, sends = { band: new Float32Array(samples * 2), hype: new Float32Array(samples * 2) }, echoes = new Float32Array(samples * 2);
  for (const [voice, part] of Object.entries(desk)) {
    const mine = notes.filter((n) => n.voice === voice);
    if (!mine.length) continue;
    const x = perform(voice, part, mine, beat, samples, report);
    if (part.pump) duck(x, notes.filter((n) => n.voice === 'kick'), beat, part.pump);
    const stem = part.stem ?? 'band', gain = db(part.loud - loudness(x).lufs);
    mixIn(stems[stem], x, gain);
    if (part.verb) mixIn(sends[stem], x, gain * part.verb);
    if (part.echo) mixIn(echoes, x, gain * part.echo);
    if (SOLO) { for (let i = 0; i < x.length; i++) x[i] *= gain * 2; save(`${name}-solo-${voice}`, x); }
  }
  const missing = new Set(notes.map((n) => n.voice).filter((v) => !desk[v]));
  if (missing.size) throw new Error(`${name}: nobody plays ${[...missing]}`);
  const ms = beat * 750;
  mixIn(sends.hype, effect(echoes, `highpass=f=350,lowpass=f=3200,aecho=1:1:${ms}|${ms * 2}:0.6|0.3,volume=1.6`), 1);
  for (const s of ['band', 'hype']) mixIn(stems[s], floats(ffmpeg([...pcm, '-i', `${TMP}/in.f32`, '-i', `${TMP}/ir.wav`, '-filter_complex', '[0:a]highpass=f=220[a];[a][1:a]afir=gtype=none', ...pcm, '-'], Buffer.from(sends[s].buffer))).subarray(0, samples * 2), 1);
  // Gentle glue on the band, then one gain for both stems so together they hit the target.
  stems.band = effect(stems.band, 'acompressor=threshold=0.2:ratio=2:attack=25:release=160:knee=6,equalizer=f=9000:t=h:w=6000:g=2');
  const mix = stems.band.slice();
  mixIn(mix, stems.hype, 1);
  const gain = loud - loudness(mix).lufs, limit = (g) => `volume=${g.toFixed(2)}dB:precision=float,alimiter=limit=0.84:attack=3:release=60:level=disabled:latency=1`;
  for (const s of ['band', 'hype']) { save(`${name}-${s}`, effect(stems[s], limit(gain))); ship(`${name}-${s}`, s === 'band' ? ['-b:a', loop > 100 ? '64k' : '72k'] : ['-aac_at_mode', 'vbr', '-q:a', '14']); }
  const master = effect(mix, limit(gain));
  save(name, master);
  console.log(`${name}: loop ${loop.toFixed(3)} s, ${JSON.stringify(loudness(master))}\n  ${report.join('\n  ')}`);
}

// One-shots for the effects, one every SLOT seconds in this order. src/audio/oneshots.ts cuts them apart again.
if (!ONLY || ONLY === 'oneshots') {
  seed = 7;
  const SLOT = 1.5, shots = [...[84, 91, 96, 103, 108].map((m) => [COSY.bells, m, 0.8]), ...[60, 64, 67, 71, 74, 78, 81, 85, 88, 92].map((m) => [ROCK.pianoTop, m, 0.75]), [ROCK.crash, 0, 0.9], [ROCK.snare, 0, 0.8], [ROCK.kick, 0, 0.9]];
  const all = new Float32Array(Math.round(shots.length * SLOT * SR) * 2);
  shots.forEach(([desk, midi, vel], i) => {
    const x = new Float32Array(Math.round(SLOT * SR) * 2), { sample, rate } = choose(desk.play, midi, vel);
    strike(x, sample, 0.02, rate, 1, 0, SLOT - 0.35, 0.3);
    const y = effect(x, desk.fx), peak = y.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    all.set(y.map((v) => (v * 0.8) / peak), i * x.length);
  });
  save('oneshots', all);
  ship('oneshots', ['-b:a', '64k'], 1);
}
rmSync(TMP, { recursive: true });
