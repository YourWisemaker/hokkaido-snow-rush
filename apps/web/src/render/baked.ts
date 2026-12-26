import bear from '../assets/bear.bin?url';
import forest from '../assets/forest.webp?url';
import gear from '../assets/gear.bin?url';
import oni from '../assets/oni.bin?url';
import onna from '../assets/onna.bin?url';
import riders from '../assets/riders.bin?url';
import rockSkin from '../assets/forest-rocks.webp?url';
import rocks from '../assets/forest-rocks.bin?url';
import skier from '../assets/skier.bin?url';
import sleigh from '../assets/sleigh.bin?url';
import wolf from '../assets/wolf.bin?url';
import yeti from '../assets/yeti.bin?url';

async function load(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

/** Everything baked that a run needs, fetched at once before the game starts: nothing is loaded in the middle of a run. Files of their own, so an update of the code does not download them again. */
export const [BEAR, FOREST, GEAR, ONI, ONNA, RIDERS, ROCK_SKIN, ROCKS, SKIER, SLEIGH, WOLF, YETI] =
  await Promise.all([bear, forest, gear, oni, onna, riders, rockSkin, rocks, skier, sleigh, wolf, yeti].map(load));
