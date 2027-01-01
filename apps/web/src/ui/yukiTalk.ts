import type { Pulled } from '../config/gacha';
import { PITY, PULL_COST } from '../config/gacha';
import { LINES, type Line, type Topic } from '../config/yukiLines';
import type { LocationId } from '../contracts';
import type { RunStats } from '@snow/sim/sim';
import type { GameState } from '../state/game';
import { poolComplete, type Profile } from '../state/profile';
import { hasOnline } from '../net/server';
import { rankOf } from './meta';

/** What Yuki should talk about. A new object means a new line, even on the same topic. */
export type Cue = { topic: Topic } | { line: Line };

const MEMORY = 12;
const recent: Line[] = [];
/** A fitting line that was not said lately. With one line left to choose from it may come again, but never straight after itself if there is another. */
export function pick(topic: Topic, touch: boolean, rand = Math.random, said = recent): Line {
  const fits = (LINES[topic] as Line[]).filter((x) => !x.only || (x.only === 'online' ? hasOnline : x.only === (touch ? 'touch' : 'keys')));
  const fresh = fits.filter((x) => !said.includes(x)), other = fits.filter((x) => x !== said[said.length - 1]);
  const from = fresh.length ? fresh : other.length ? other : fits;
  const line = from[Math.floor(rand() * from.length)];
  said.push(line);
  if (said.length > MEMORY) said.shift();
  return line;
}

const oneOf = <T,>(list: T[], rand: () => number) => list[Math.floor(rand() * list.length)];
/** The player's own clock. */
export const hourTopic = (hour: number): Topic => (hour < 5 || hour >= 23 ? 'late' : hour < 11 ? 'morning' : hour < 17 ? 'day' : 'evening');
export function homeTopic(runs: number, greeted: boolean, loc: LocationId, hour: number, rand = Math.random): Topic {
  const now = hourTopic(hour);
  if (greeted) return oneOf<Topic>(['tips', loc, 'idle', now], rand);
  return runs === 0 ? 'first' : now === 'late' ? now : oneOf<Topic>(['back', now, now], rand);
}

export const LONG_STREAK = 10; // pulls in a row with nothing new
export function gachaTopic(p: Profile, streak: number): Topic {
  if (poolComplete(p)) return 'complete';
  if (streak >= LONG_STREAK) return 'streak';
  if (PITY - p.pity <= 10) return 'pityNear';
  return p.coins >= PULL_COST[10] ? 'canTen' : p.coins >= PULL_COST[1] ? 'canPull' : 'notYet';
}
export function pullTopic(pulled: Pulled[]): Topic {
  const won = pulled.filter((x) => x.isNew).map((x) => x.item.rarity);
  return won.includes('ssr') ? 'gotSSR' : won.includes('sr') ? 'gotSR' : won.includes('r') ? 'gotR' : 'dupe';
}
export const streakAfter = (streak: number, pulled: Pulled[]) => {
  const last = pulled.map((x) => x.isNew).lastIndexOf(true);
  return last < 0 ? streak + pulled.length : pulled.length - 1 - last;
};

export const raceTopic = (place: number, field: number): Topic => (place === 0 ? 'raceOut' : field === 1 ? 'raceSolo' : place === 1 ? 'raceWon' : place <= 3 ? 'racePodium' : 'raceLow');
export function resultTopic(stats: Pick<RunStats, 'score' | 'avalanchesSurvived'>, record: boolean, firstChallenge: boolean): Topic {
  if (firstChallenge) return 'firstChallenge';
  if (stats.avalanchesSurvived > 0) return 'avalanche';
  if (rankOf(stats.score) === 'C') return 'badRun';
  return record ? 'record' : 'goodRun';
}

const PLACE_TALK: Record<LocationId, Topic> = { hirafu: 'runHirafu', furano: 'runFurano', rusutsu: 'runRusutsu', midnight: 'runMidnight', tomamu: 'runTomamu', teine: 'runTeine', kurodake: 'runKurodake' };
/** Small talk while nothing happens: now and then about this very mountain. */
export const quietTopic = (loc: LocationId, rand = Math.random): Topic => (rand() < 0.3 ? PLACE_TALK[loc] : 'runQuiet');

const BIG_TRICK = 300, COMBO = 3, BIG_COMBO = 5, TOP_COMBO = 8;
/** What just happened in a run that is worth a word. The most serious first. */
export function runTopic(was: GameState, now: GameState): Topic | null {
  if (now.shield > 0 !== was.shield > 0) return now.shield ? 'runShield' : 'runShieldGone';
  if (now.fallsLeft > was.fallsLeft) return 'runHeart';
  if (now.fallsLeft < was.fallsLeft) return now.fallsLeft === 1 ? 'runLastFall' : 'runFell';
  if (now.avalanche > 0 !== was.avalanche > 0) return now.avalanche > 0 ? (now.storm ? 'stormComing' : 'slideComing') : was.storm ? 'stormGone' : 'slideGone';
  if (now.bears > was.bears) return 'bearGone';
  if (now.onis > was.onis) return 'oniGone';
  if (now.wolves > was.wolves) return 'wolfGone';
  if (now.huris > was.huris) return 'huriGone';
  if (now.bear > 0 && was.bear === 0) return `${now.charger}Coming`;
  if (now.yetis > was.yetis) return 'yetiGone';
  if (now.onnas > was.onnas) return 'onnaGone';
  if (now.yeti > 0 && was.yeti === 0) return now.onna ? 'onnaComing' : 'yetiComing';
  if (now.santa && !was.santa) return 'santaComing';
  if (now.place === 1 && was.place > 1) return 'runLead';
  if (now.combo > was.combo && now.combo >= COMBO) return now.combo === TOP_COMBO ? 'runComboMax' : now.combo >= BIG_COMBO ? 'runComboBig' : 'runCombo';
  const last = was.toasts.at(-1)?.id ?? 0, fresh = now.toasts.filter((t) => t.id > last);
  if (fresh.some((t) => t.kind === 'challenge')) return 'runChallenge';
  if (fresh.some((t) => t.kind === 'shortcut')) return 'runTrail';
  if (fresh.some((t) => t.kind === 'trick' && (t.points ?? 0) >= BIG_TRICK)) return 'runTrick';
  if (now.combo === 1 && was.combo >= BIG_COMBO) return 'runComboLost';
  if (was.place && now.place && now.place !== was.place) return now.place < was.place ? 'runGain' : 'runPassed';
  if (Math.floor(now.distance / 1000) > Math.floor(was.distance / 1000)) return 'runFar';
  if (was.kmh < 100 && now.kmh >= 100) return 'runFast';
  if (was.boost <= 0.99 && now.boost > 0.99) return 'runBoost';
  return null;
}
