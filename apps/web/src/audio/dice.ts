// The gacha's dice are not part of a run, so their sounds come in here and not through the game's events.
import type { DiceSound } from '../render/dice';

let out: ((s: DiceSound) => void) | null = null;
/** The audio engine plugs itself in here, and takes itself out with null. */
export const setDice = (play: typeof out) => { out = play; };
export const rattle = (s: DiceSound) => out?.(s);
