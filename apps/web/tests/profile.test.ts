import { beforeEach, expect, it } from 'vitest';
import { CHALLENGES, TOUR } from '../src/config/challenges';
import { GEAR } from '../src/config/gear';
import { LOCATION_IDS } from '@snow/sim/locations';
import { addPlayTime, buy, equip, gearLook, isOpen, parseProfile, profile, recordRace, recordRun, updateChallenges, gearIds, lookOf } from '../src/state/profile';
import type { RunStats } from '@snow/sim/sim';

const stats = (p: Partial<RunStats> = {}): RunStats => ({
  time: 0, distance: 0, score: 0, coins: 0, topSpeed: 0, tricks: 0, flips: 0, bestTrick: 0, nearMisses: 0, shortcuts: 0,
  avalanchesSurvived: 0, stormsSurvived: 0, yetisBeaten: 0, onnasBeaten: 0, bearsDodged: 0, onisDodged: 0, wolvesDodged: 0, hurisDodged: 0, sweeps: 0, snowmenDodged: 0, santaPhotos: 0, falls: 0, airTime: 0, combo: 1, comboTime: 0, cleanDistance: 0, ...p,
});
beforeEach(() => profile.set(parseProfile(null)));

it('survives garbage', () => {
  for (const raw of ['', 'x{', 'null', '42', '[]', '{"owned":7,"equipped":3,"challenges":"a","leaderboard":{},"settings":null}']) {
    expect(parseProfile(raw)).toEqual(parseProfile(null));
  }
  const p = parseProfile(JSON.stringify({
    name: {}, coins: -5, runs: 1e99, owned: ['nope', 4, 'fit-mustard'], equipped: { skis: 'fit-mustard' },
    leaderboard: [null, { name: {}, loc: 'mars', score: 1, distance: 1, topSpeed: 1 }, { name: {}, loc: 'hirafu', score: 1, distance: 1, topSpeed: 1, at: 'x' }],
    challenges: { 'speed-120': { best: 1e9, done: true } },
  }));
  expect(p.coins).toBe(0);
  expect(p.equipped.skis).toBe('ski-rental');
  expect(p.leaderboard).toEqual([{ name: 'Skier', loc: 'hirafu', score: 1, distance: 1, topSpeed: 1, at: 0 }]);
  expect(p.challenges['speed-120'].best).toBe(120);
  expect(p.owned).toContain('ski-race'); // a finished challenge keeps its reward
});

it('buys and equips only what the rules allow', () => {
  expect(buy('ski-carver')).toBe(false);
  profile.set({ coins: 7000 });
  expect(equip('ski-carver')).toBe(false);
  expect(buy('ski-race')).toBe(false);
  expect(buy('ski-carver')).toBe(true);
  expect(buy('ski-carver')).toBe(false);
  expect(equip('ski-carver')).toBe(true);
  expect(profile.get().coins).toBe(1000);
});

it('adds up the bears of every run, and counts none of them twice', () => {
  const first = stats({ bearsDodged: 2 }), second = stats();
  updateChallenges(first, 'hirafu'); updateChallenges(first, 'hirafu');
  expect(profile.get().challenges['bear-5']).toEqual({ best: 2, done: false });
  updateChallenges(second, 'hirafu');
  for (const n of [1, 2]) { second.bearsDodged = n; updateChallenges(second, 'hirafu'); }
  expect(profile.get().challenges['bear-5'].best).toBe(4);
  second.bearsDodged = 3;
  expect(updateChallenges(second, 'hirafu')).toEqual(['bear-5']);
  expect(profile.get().owned).toContain('fit-gakuran');
});
it('the ronin takes five runs of five flips, the chonmage only one', () => {
  profile.set({ owned: [], challenges: {} });
  const run = (flips: number) => { const s = stats(); for (let n = 1; n <= flips; n++) { s.flips = n; updateChallenges(s, 'hirafu'); } };
  run(4); expect(profile.get().owned).toEqual([]);
  run(12); expect(profile.get().owned).toEqual(['hat-chonmage']); // more flips in a run do not count as more runs
  for (let n = 0; n < 3; n++) run(5);
  expect(profile.get().owned).toEqual(['hat-chonmage']);
  run(5); expect(profile.get().owned).toEqual(['hat-chonmage', 'fit-ronin']);
});
it('no topknot under a costume that brings its own headgear', () => {
  const p = parseProfile(null), worn = (outfit: string) => gearLook({ ...p, equipped: { ...p.equipped, hat: 'hat-chonmage', outfit } }).shapes[1];
  expect(['fit-santa', 'fit-gakuran', 'fit-ronin'].map(worn)).toEqual(['pom', 'chonmage', 'chonmage']);
});
const tour = () => { for (const loc of LOCATION_IDS) { recordRun(stats({ distance: 1000 }), loc, 1); recordRace(stats(), loc, 0, { time: 90, place: 3, of: 4, at: 1 }); } };
it('the tour counts every track once each way, and only runs that got somewhere', () => {
  const done = () => { updateChallenges(stats(), 'hirafu'); return profile.get().challenges['grand-tour']?.best ?? 0; };
  recordRun(stats({ distance: 900 }), 'hirafu', 1); recordRace(stats(), 'hirafu', 0, null); expect(done()).toBe(0); // too short, and never reached the line
  for (let n = 0; n < 3; n++) recordRun(stats({ distance: 1200 }), 'hirafu', 1); expect(done()).toBe(1);
  tour(); expect(done()).toBe(2 * TOUR.length);
  expect(profile.get().owned).toContain('fit-chikarkarpe');
});
it('pays every challenge exactly once', () => {
  const full = stats({ distance: 5000, topSpeed: 40, tricks: 9, flips: 5, combo: 8, onisDodged: 1, hurisDodged: 1, sweeps: 1, snowmenDodged: 1, shortcuts: 4, avalanchesSurvived: 2, yetisBeaten: 1, bearsDodged: 5, santaPhotos: 1, coins: 60000, nearMisses: 20, cleanDistance: 5000 });
  expect(updateChallenges(stats(), 'hirafu')).toEqual([]);
  expect(updateChallenges(full, 'hirafu').sort()).toEqual(CHALLENGES.filter((c) => !c.loc && !['salto-5x5', 'sweep-5x3', 'grand-tour', 'all-foes'].includes(c.id)).map((c) => c.id).sort()); // those take many runs
  expect(updateChallenges({ ...full, wolvesDodged: 1 }, 'midnight')).toEqual(['wolf-1', 'midnight-2000']);
  expect(updateChallenges(full, 'midnight')).toEqual([]);
  expect(profile.get().owned).toContain('hat-bear');
  expect(updateChallenges(stats({ onnasBeaten: 1, distance: 500 }), 'teine').sort()).toEqual(['all-foes', 'onna-1', 'teine-500']); // the last of the eight enemies
  expect(updateChallenges(stats({ distance: 2000 }), 'tomamu')).toEqual(['tomamu-2000']);
  expect(updateChallenges(stats({ stormsSurvived: 1, distance: 1000 }), 'kurodake')).toEqual(['kurodake-1000', 'storm-1']);
  for (let n = 0; n < 4; n++) updateChallenges(stats({ flips: 5, sweeps: 1 }), 'hirafu');
  tour(); updateChallenges(stats(), 'hirafu');
  expect(profile.get().coins).toBe(CHALLENGES.reduce((n, c) => n + c.coins, 0));
  for (const g of GEAR.filter((x) => x.challenge)) expect(profile.get().owned).toContain(g.id);
});

it('gives Shounen for a x3 combo, also to a player whose old best was already higher', () => {
  profile.set(parseProfile(JSON.stringify({ challenges: { 'combo-8': { best: 5, done: false } } })));
  expect(updateChallenges(stats({ combo: 2 }), 'hirafu')).toEqual([]);
  expect(updateChallenges(stats({ combo: 3 }), 'hirafu')).toEqual(['combo-8']);
  expect(profile.get().owned).toContain('gog-shounen');
});

it('banks coins and keeps ten runs per location', () => {
  for (let i = 0; i < 14; i++) recordRun(stats({ score: i, coins: 10 }), 'hirafu', i);
  recordRun(stats({ score: 1 }), 'furano', 99);
  const board = profile.get().leaderboard;
  expect(board.filter((r) => r.loc === 'hirafu').map((r) => r.score)).toEqual([13, 12, 11, 10, 9, 8, 7, 6, 5, 4]);
  expect(board.filter((r) => r.loc === 'furano')).toHaveLength(1);
  expect(profile.get().coins).toBe(140);
});

it("Yuki's comments stay on unless switched off", () => {
  expect(parseProfile('{"settings":{"music":0.5}}').settings.yuki).toBe(true);
  expect(parseProfile('{"settings":{"yuki":"no"}}').settings.yuki).toBe(true);
  expect(parseProfile('{"settings":{"yuki":false}}').settings.yuki).toBe(false);
});

it('opens Sapporo Teine after a run on each of the other mountains, also for an older save', () => {
  profile.set({ played: [] });
  for (const id of TOUR.filter((x) => x !== 'teine')) { expect(isOpen(profile.get(), 'teine')).toBe(false); recordRace(stats(), id, 0, null); }
  expect(isOpen(profile.get(), 'teine')).toBe(true);
  expect(isOpen(profile.get(), 'tomamu')).toBe(true); expect(isOpen(profile.get(), 'kurodake')).toBe(false);
  recordRun(stats(), 'teine', 1); expect(isOpen(profile.get(), 'kurodake')).toBe(true);
  const run = { name: 'A', score: 1, distance: 1, topSpeed: 1, at: 1 };
  expect(parseProfile(JSON.stringify({ leaderboard: [{ ...run, loc: 'hirafu' }] })).played).toEqual(['hirafu']);
  expect(parseProfile(JSON.stringify({ setup: { finish: true, rivals: 99 } })).setup).toEqual({ finish: true, rivals: 5 });
});
it('banks a race prize once and keeps the race off the board', () => {
  profile.set({ coins: 0, leaderboard: [] });
  recordRace(stats({ score: 9999 }), 'hirafu', 9000, { time: 100, place: 1, of: 6, at: 1 });
  expect(profile.get()).toMatchObject({ coins: 9000, leaderboard: [] });
});
it('keeps wins of the two modes apart, and the hours on the snow, through a reload', () => {
  profile.set({ races: [], wins: { line: 0, free: 0 }, playTime: 0 });
  recordRace(stats(), 'hirafu', 0, { time: 120, place: 1, of: 3, at: 1 });
  recordRace(stats(), 'hirafu', 0, { time: 100, place: 2, of: 3, at: 2 });
  recordRace(stats(), 'hirafu', 0, { time: 110, place: 1, of: 1, at: 3 }); // alone is no win
  recordRace(stats(), 'hirafu', 0, null); // never got there
  recordRun(stats(), 'hirafu', 4, true); recordRun(stats(), 'hirafu', 5);
  addPlayTime(90); addPlayTime(-5);
  const back = parseProfile(JSON.stringify(profile.get()));
  expect(back.wins).toEqual({ line: 1, free: 1 });
  expect(back.races.map((r) => r.time)).toEqual([100, 110, 120]);
  expect(back.playTime).toBe(90);
  const old = parseProfile(JSON.stringify({ coins: 5, races: 'x', wins: null, playTime: 'many' }));
  expect(old).toMatchObject({ coins: 5, races: [], wins: { line: 0, free: 0 }, playTime: 0 });
});

it('gives the Yuki outfit for all eight enemies, beaten in any runs, to old players too', () => {
  const foes = CHALLENGES.find((c) => c.id === 'all-foes')!, done = { best: 1, done: true };
  expect(foes.every!.every((id) => CHALLENGES.some((c) => c.id === id))).toBe(true);
  profile.set(parseProfile(JSON.stringify({ challenges: Object.fromEntries(foes.every!.slice(1).map((id) => [id, done])) })));
  expect(updateChallenges(stats(), 'hirafu')).toEqual([]);
  expect(profile.get().challenges['all-foes']).toEqual({ best: 7, done: false });
  expect(updateChallenges(stats({ avalanchesSurvived: 1 }), 'hirafu')).toEqual(['avalanche-1', 'all-foes']);
  expect(profile.get().owned).toContain('fit-yuki');
});
it('the oni skis take 60,000 yen in a single run', () => {
  profile.set({ owned: [], challenges: {} });
  updateChallenges(stats({ coins: 59_999 }), 'hirafu'); updateChallenges(stats({ coins: 59_999 }), 'hirafu');
  expect(profile.get().owned).not.toContain('ski-oni');
  updateChallenges(stats({ coins: 60_000 }), 'hirafu');
  expect(profile.get().owned).toContain('ski-oni');
});

it('the skier is a man or a woman, also for a friend who gets it as one short line, and Yuki is always Yuki', () => {
  expect(parseProfile('{"coins":5}').body).toBe('man');
  expect(parseProfile('{"body":"robot"}').body).toBe('man');
  const her = parseProfile('{"body":"woman"}');
  expect(her.body).toBe('woman');
  expect(lookOf(gearIds(her))).toEqual(gearLook(her));
  expect(lookOf(gearIds(her)).body).toBe('woman');
  expect(gearIds(her)).toMatch(/^[a-z0-9.-]{1,120}$/); // what the server lets through
  expect(lookOf(gearIds(parseProfile(null))).body).toBeUndefined();
  expect(gearLook({ body: 'woman', equipped: { ...her.equipped, outfit: 'fit-yuki' } }).body).toBeUndefined();
});

it('keeps the brightness between a half and one and a half, and at one for older saves', () => {
  const bright = (settings: object) => parseProfile(JSON.stringify({ settings })).settings.bright;
  expect([bright({}), bright({ bright: 1.2 }), bright({ bright: 0 }), bright({ bright: 9 }), bright({ bright: 'x' })]).toEqual([1, 1.2, 0.5, 1.5, 1]);
});
