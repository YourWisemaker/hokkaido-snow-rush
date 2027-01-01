import type { LocationId } from '../contracts';
import { game, type GameState } from '../state/game';
import { profile, type Profile } from '../state/profile';
import { inviteLink, inviteTo, links } from './room';

/** What we use of the SDK that playertwo.plus puts into the page itself. Everywhere else it is missing and nothing here runs. */
interface P2 {
  params: Record<string, string> | null;
  invite(params: { room: string }): Promise<string>;
  loading: { done(): void };
  gameplay: { start(): void; stop(): void };
  trophies: { list(): Promise<{ trophies: { key: string; earned: unknown }[] }>; unlock(key: string): Promise<unknown> };
  scores: { submit(board: string, value: number, more: { tags: { track: LocationId } }): Promise<unknown> };
}
interface Sdk { init(): Promise<P2>; on(what: 'ready', then: (p2: P2) => void): void }

/** Every finished challenge is a trophy of the same name. */
export const owed = (p: Pick<Profile, 'challenges'>, had: Set<string>): string[] => Object.keys(p.challenges).filter((id) => p.challenges[id].done && !had.has(id));

/** The board a finished run belongs on. Null for a race that never reached the line, and a run without points. */
export function entry(result: GameState['result']): { board: 'score' | 'finish-time'; value: number } | null {
  if (!result) return null;
  const { race, stats } = result, time = race?.place ? race.standings.find((r) => r.you)?.time : 0;
  const value = Math.round(race ? (time ?? 0) * 1000 : stats.score);
  return value > 0 ? { board: race ? 'finish-time' : 'score', value } : null;
}

function play(p2: P2): void {
  if (p2.params?.room) inviteTo(p2.params.room);
  links.make = (code) => p2.invite({ room: code }).catch(() => inviteLink(code));
  const had = new Set<string>();
  let busy = true, loaded = false, screen: GameState['screen'] = 'menu';
  /** One that is refused (offline, too soon, too many at once) is tried again at the next change of screen. */
  const award = async () => {
    if (busy) return;
    busy = true;
    for (const id of owed(profile.get(), had)) try { await p2.trophies.unlock(id); had.add(id); } catch { /* next time */ }
    busy = false;
  };
  const look = () => {
    const now = game.get();
    if (now.ready && !loaded) { loaded = true; p2.loading.done(); }
    if (now.screen === screen) return;
    const was = screen;
    screen = now.screen;
    if (screen === 'playing') p2.gameplay.start(); else if (was === 'playing') p2.gameplay.stop();
    const run = screen === 'over' ? entry(now.result) : null;
    if (run) p2.scores.submit(run.board, run.value, { tags: { track: now.loc } }).catch(() => {}); // the run is on the player's own board either way
    void award();
  };
  game.subscribe(look); look();
  profile.subscribe(() => void award());
  p2.trophies.list().then(({ trophies }) => { for (const t of trophies) if (t.earned) had.add(t.key); }, () => {}).then(() => { busy = false; void award(); });
}

export function startPlayerTwo(sdk = (globalThis as { PlayerTwo?: Sdk }).PlayerTwo): void {
  if (!sdk) return;
  sdk.init().then(play, () => {}); // refused or too slow: the game plays on without it
  sdk.on('ready', play); // found after init gave up, never both
}
