import type { ChunkContent, Coin, Landmark, Obstacle, Pickup, Snowman } from './types';
import { hash, lerp, rng } from './math';
import type { Terrain } from './terrain';

export const CHUNK = 64; // metres of descent per chunk
const FOREST = 95; // metres of forest generated either side of the course
const VILLAGE_EVERY = 14; // chunks
export const SNOWMEN = 6; // places for one in every chunk, about 27 in a pack
const HEART = 0.065, SHIELD = 0.075, BOOST = 0.08, PICKUPS_FROM = 4; // chance per chunk: a find about every 300 m
const TORII = 0.4, TORII_POST = 4.5; // share of the hidden trails on the wild mountain with a gate, and how far its posts stand from the middle

/** Deterministic contents of one 64 m slice of hill: hazards, coins and scenery. */
export function generateChunk(terrain: Terrain, index: number): ChunkContent {
  const { loc, seed } = terrain;
  const r = rng(Math.floor(hash(index, 91, seed) * 2 ** 31));
  const obstacles: Obstacle[] = [];
  const coins: Coin[] = [];
  const landmarks: Landmark[] = [];
  const s0 = index * CHUNK;
  const y = (x: number, z: number) => terrain.height(x, z);
  const free = (x: number, z: number, rad: number) =>
    obstacles.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > (o.r + rad) ** 2);
  const put = (kind: Obstacle['kind'], x: number, z: number, rad: number, h: number, scale: number) =>
    obstacles.push({ kind, x, z, y: y(x, z), r: rad, h, rot: r() * 6.283, scale, variant: Math.floor(r() * 4) });
  const land = (kind: Landmark['kind'], x: number, z: number, rot: number, scale: number, collide: number, h: number) => {
    // Anything solid keeps clear of the piste and the hidden trail along its whole footprint.
    if (collide > 0.5) {
      const out = x < terrain.center(-z) ? -1 : 1;
      const tight = () => [-collide, 0, collide].some((d) => terrain.offPiste(x, -z + d) < collide + 1.5);
      for (let i = 0; i < 12 && tight(); i++) x += out * 6;
    }
    const ly = y(x, z);
    const variant = Math.floor(r() * 4);
    landmarks.push({ kind, x, y: ly, z, rot, scale, variant });
    if (collide > 0) obstacles.push({ kind: 'prop', x, y: ly, z, r: collide, h, rot, scale, variant });
  };

  // Village: a cluster of houses, an onsen and a shrine beside the run. The wild mountain has only a big shrine there, among lanterns, the alpine one a single hut.
  const village = index >= 3 && (index - 4) % VILLAGE_EVERY < 2;
  const villageSide = hash(Math.floor((index - 4) / VILLAGE_EVERY), 51, seed) < 0.5 ? -1 : 1;
  if (village) {
    if (loc.wild && (index - 4) % VILLAGE_EVERY === 0) {
      const s = s0 + 32;
      land('shrine', terrain.center(s) + villageSide * (terrain.halfWidth(s) + 8), -s, villageSide > 0 ? -Math.PI / 2 : Math.PI / 2, 1.6, 6, 11);
    }
    for (let i = 0; i < (loc.wild ? 0 : loc.alpine ? 1 : 5); i++) {
      const s = s0 + 6 + i * 11.5;
      const row = i % 2;
      const x = terrain.center(s) + villageSide * (terrain.halfWidth(s) + 13 + row * 15 + r() * 3);
      const kind = i === 2 && (index - 4) % VILLAGE_EVERY === 0 ? 'onsen' : i === 3 && (index - 4) % VILLAGE_EVERY === 1 ? 'shrine' : 'house';
      land(kind, x, -s, villageSide > 0 ? -Math.PI / 2 : Math.PI / 2, 1, 5.2, 7);
    }
    for (let i = 0; i < 5; i++) {
      const s = s0 + 4 + i * 13;
      const x = terrain.center(s) + villageSide * (terrain.halfWidth(s) + 3.5);
      if (!loc.alpine && terrain.offPiste(x, s) > 1.5) land('lantern', x, -s, 0, 1, 0.3, 2.6);
    }
  } else if (index > 1 && hash(index, 52, seed) < 0.1) {
    const s = s0 + 30;
    const side = r() < 0.5 ? -1 : 1;
    land('cabin', terrain.center(s) + side * (terrain.halfWidth(s) + 12), -s, side > 0 ? -Math.PI / 2 : Math.PI / 2, 1, 4.2, 5);
  }

  // A pair of signs marks the mouth of a hidden trail.
  for (let s = s0; s < s0 + CHUNK; s += 2) {
    const a = terrain.shortcutAt(s), b = terrain.shortcutAt(s + 2);
    if (a && b && a.t <= 0.24 && b.t > 0.24) {
      [-4.4, 4.4].forEach((side, variant) => {
        const x = terrain.shortcutCenter(s)! + side;
        landmarks.push({ kind: 'sign', x, y: y(x, -s), z: -s, rot: 0, scale: 1, variant });
        obstacles.push({ kind: 'prop', x, y: y(x, -s), z: -s, r: 0.2, h: 2.6, rot: 0, scale: 1, variant });
      });
    }
  }

  // Now and then a gate stands over the middle of a hidden trail, with room to pass between its posts.
  const mid = [...Array(CHUNK).keys()].map((i) => s0 + i).find((s) => { const a = terrain.shortcutAt(s), b = terrain.shortcutAt(s + 1); return a && b && a.t <= 0.5 && b.t > 0.5; });
  if (loc.wild && mid !== undefined && hash(terrain.shortcutAt(mid)!.index, 103, seed) < TORII) {
    const x = terrain.shortcutCenter(mid)!, z = -mid;
    landmarks.push({ kind: 'torii', x, y: y(x, z), z, rot: 0, scale: TORII_POST / 3.1, variant: 0 });
    for (const side of [-TORII_POST, TORII_POST]) obstacles.push({ kind: 'prop', x: x + side, y: y(x + side, z), z, r: 0.38, h: 7, rot: 0, scale: 1, variant: 0 });
  }

  // Chairlift line down the skier's left, one tower per chunk so spans join up.
  if (loc.terrain.groom > 0.5 || loc.alpine) {
    const s = s0 + 32;
    land('liftTower', terrain.center(s) - terrain.halfWidth(s) - 9, -s, 0, 1, 0.7, 12);
  }
  if (loc.lanterns) {
    for (let s = s0 + 8; s < s0 + CHUNK; s += 16) {
      for (const side of [-1, 1]) {
        const x = terrain.center(s) + side * (terrain.halfWidth(s) + 1.2);
        if (terrain.offPiste(x, s) > 0.5) land('lantern', x, -s, 0, 1, 0.3, 2.6);
      }
    }
  }

  // Crags break through the snow beside the piste.
  if (loc.alpine) for (let i = 0; i < 9; i++) {
    const scale = lerp(2.4, 4.6, r()), s = s0 + r() * CHUNK, side = r() < 0.5 ? -1 : 1, x = terrain.center(s) + side * (terrain.halfWidth(s) + 2 + scale + r() ** 2 * 26);
    if (terrain.offPiste(x, s) > scale + 1.5 && Math.abs(x - (terrain.center(s) - terrain.halfWidth(s) - 9)) > scale + 3) put('rock', x, -s, 0.9 * scale, 1.5 * scale, scale);
  }

  // Forest.
  const tries = Math.round(330 * (loc.density.pine + loc.density.birch) * 0.75);
  const pineShare = loc.density.pine / (loc.density.pine + loc.density.birch);
  for (let i = 0; i < tries; i++) {
    const s = s0 + r() * CHUNK;
    const c = terrain.center(s), w = terrain.halfWidth(s);
    const side = r() < 0.5 ? -1 : 1;
    const x = c + side * (w + 2 + r() ** 1.35 * FOREST);
    const d = terrain.offPiste(x, s);
    if (d < 2 || !free(x, -s, 1.6)) continue;
    if (village && side === villageSide && d < 40) continue;
    if ((loc.terrain.groom > 0.5 || loc.alpine) && Math.abs(x - (c - w - 9)) < 4) continue;
    const birch = r() > pineShare;
    const scale = birch ? lerp(0.8, 1.35, r()) : lerp(0.7, 1.7, r() ** 1.4);
    if (birch) put('birch', x, -s, 0.28 * scale, 9 * scale, scale);
    else put('pine', x, -s, 0.55 * scale, 9 * scale, scale);
  }

  // Hazards on open ground. The first stretch stays clear so the run starts gently.
  if (s0 >= 128) {
    const ramp = Math.min(1, s0 / 2500) * 0.6 + 0.4;
    const hazard = (kind: Obstacle['kind'], n: number, rad: number, h: number) => {
      const count = Math.floor(n * ramp + r());
      for (let i = 0; i < count; i++) {
        const scale = lerp(0.7, 1.4, r());
        const size = rad * scale;
        // Kept inside the chunk, so coins never have to look next door.
        const s = s0 + size + 0.8 + r() * (CHUNK - 2 * size - 1.6);
        const x = terrain.center(s) + (r() * 2 - 1) * (terrain.halfWidth(s) - 1);
        const trail = terrain.shortcutCenter(s);
        const inLane = Math.abs(x - terrain.lane(s)) < size + 2.2 || (trail !== null && Math.abs(x - trail) < size + 2.5);
        const nearJump = terrain.kickersIn(s - 75, s + 59).some((k) => {
          const d = s - k.s;
          return d > -45 && d < 75 && (Math.abs(x - terrain.jumpX(k, s)) < k.w + 2 + size || (d < 30 && Math.abs(x - k.x) < k.w + 2 + size));
        });
        if (!inLane && !nearJump && free(x, -s, size + 1.4)) put(kind, x, -s, size, h * scale, scale);
      }
    };
    hazard('rock', loc.density.rock * 3, 0.9, 1.1);
    hazard('snowbank', loc.density.bank * 2, 1.5, 0.8);
    hazard(pineShare > 0.5 ? 'pine' : 'birch', loc.density.courseTree * 7, 0.5, 9);
  }

  // Coins: gentle lines down the course, arcs over kickers, a rich vein in the hidden trail.
  const drop = (x: number, s: number, lift: number, value: number) => {
    if (free(x, -s, 0.8)) coins.push({ x, y: y(x, -s) + lift, z: -s, value, taken: false });
  };
  if (index > 0 && r() < 0.62 * loc.density.coin) {
    const from = s0 + r() * 20, amp = 2 + r() * 5, ph = r() * 6, off = (r() * 2 - 1) * terrain.halfWidth(from) * 0.45;
    const value = r() < 0.15 ? 300 : 80;
    for (let i = 0; i < 6; i++) {
      const s = from + i * 4.2;
      drop(terrain.center(s) + off + amp * Math.sin(ph + i * 0.45), s, 0.95, value);
    }
  }
  for (const k of terrain.kickersIn(s0, s0 + CHUNK)) {
    if (k.s < s0 || k.s >= s0 + CHUNK) continue;
    const base = y(k.x, -k.s);
    const rise = base - y(terrain.jumpX(k, k.s - 1), -(k.s - 1)); // launch slope off the lip
    for (let i = 0; i < 5; i++) {
      const t = i * 4;
      coins.push({ x: terrain.jumpX(k, k.s + 2 + t), y: base + 0.9 + rise * (t + 2) - (9.81 * (t + 2) ** 2) / (2 * 20 * 20), z: -(k.s + 2 + t), value: 80, taken: false });
    }
  }
  for (let s = Math.ceil(s0 / 5) * 5; s < s0 + CHUNK; s += 5) {
    const sc = terrain.shortcutAt(s);
    // The line starts well before the signs, to lead the eye into the trail.
    if (sc && sc.t > 0.08 && sc.t < 0.74) drop(terrain.shortcutCenter(s)!, s, 0.95, sc.t > 0.48 && sc.t < 0.52 ? 300 : 80);
  }

  // Drawn from its own hash, so the rest of the hill does not depend on it.
  const pickups: Pickup[] = [], luck = hash(index, 97, seed);
  if (index >= PICKUPS_FROM && luck < HEART + SHIELD + BOOST) {
    const s = s0 + CHUNK / 2;
    const spots = [0, 0.7, -0.7, 1.4, -1.4, 2, -2].map((d) => terrain.center(s) + d); // the middle of the piste, or as near to it as is free
    const x = spots.find((at) => free(at, -s, 1.8));
    if (x !== undefined) pickups.push({ kind: luck < HEART ? 'heart' : luck < HEART + SHIELD ? 'shield' : 'boost', x, y: y(x, -s) + 1.2, z: -s, taken: false });
  }

  // One to each stretch of the chunk, so there is always a way through. Out of sight until it is their turn among the dangers.
  const snowmen: Snowman[] = [];
  for (let i = 0; index > 3 && i < SNOWMEN; i++) {
    const luck = (n: number) => hash(index * SNOWMEN + i, n, seed), step = CHUNK / SNOWMEN;
    const s = s0 + step * (i + 0.2 + 0.6 * luck(99)), x = terrain.center(s) + (luck(100) * 2 - 1) * (terrain.halfWidth(s) - 2);
    if (free(x, -s, 2) && !terrain.kickersIn(s - 60, s + 15).length) snowmen.push({ active: false, x, y: y(x, -s), z: -s, yaw: 0, wake: 0, hop: 0, r: 0.7 + 0.15 * luck(101), beat: 0, home: x });
  }

  obstacles.sort((a, b) => a.z - b.z); // Sim.near binary searches this
  return { index, obstacles, coins, pickups, landmarks, snowmen };
}
