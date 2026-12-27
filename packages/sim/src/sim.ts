import type { AvalancheState, Charger, ChunkContent, GameEvents, InputState, LocationDef, NpcState, Obstacle, RunSetup, SkierState, SnowBlock } from './types';
import { Emitter } from './events';
import { clamp, hash, lerp } from './math';
import { clear, glide, LAG } from './npc';
import { CRASH_SECONDS, EDGE, finishLine, friendsOf, lineUp, MARKS, MAX_FALLS, PRIZE, ranked, rivalPace, seat, stumble, tumble, type Standing, MAX_RIVALS } from './race';
import { Ragdoll } from './ragdoll';
import { BASE_STATS, G, createSkier, launch, stepSkier, type SimSkier, type SkierSignal, type SkiStats } from './skier';
import { callHuri, stepHuri } from './huri';
import { befall, face, gather, haste, knock, outlast, RIVAL_BOOST, steer, tell, upright } from './share';
import { Terrain } from './terrain';
import { scoreTrick } from './tricks';
import { CHUNK, generateChunk } from './worldgen';
import { bearHits, callBear, createBear, createGhost, snowmanHits, stepBear, stepGhost, stepSnowman } from './wild';
import { callSanta, createSanta, SANTA_EVERY, stepSanta } from './santa';
import { callYeti, createYeti, stepYeti, yetiHits } from './yeti';

const MAGNET = 8; // m, how far a flying skier pulls coins from
export const DT = 1 / 120;
export const CHUNKS_AHEAD = 16;
export const CHUNKS_BEHIND = 2;
export const MOST_LEFT = 5; // falls in hand, however many hearts were found
const PACK = 480; // m with snowmen on them once they turn up
export const SHIELD_TIME = 15; // seconds
const OFF = 2; // m past the edge of the piste where a shield still holds
const BLOCKS = 6, FLIGHT = 1.5; // snow blocks in play, and seconds one is in the air
const GUST = 3.2, PUSH = 4.5; // seconds one gust of the snow storm lasts, and how fast it shoves the skier at its height, m/s
const RACE_FILL = 0.04; // boost a second that comes by itself in a race, where no coins fill the bar
const DODGED = { bear: 'bearsDodged', oni: 'onisDodged', wolf: 'wolvesDodged', huri: 'hurisDodged' } as const;
const WOLF_EVERY = 8000; // m between two visits of the wolf spirit, on the one hill he haunts
const ONI_EVERY = 5000, ONI_ROOM = 600; // m between two visits of the oni in an endless run, and before one where nothing else turns up
const RACE_LAST = 350; // m before the line where nothing new turns up
const GATE = 1.6; // m from the edge of the piste to a post of the finish arch
const DUELS = [500, 1400]; // m between two rivals' races against the Yeti: with a finish line, without
const COAST = 2.4; // seconds the skier glides on after the line
const BRAKE: InputState = { steer: 0, accel: false, brake: true, jump: false, boost: false };

export interface RunStats {
  time: number; distance: number; score: number; coins: number; topSpeed: number; tricks: number; flips: number; bestTrick: number;
  nearMisses: number; shortcuts: number; avalanchesSurvived: number; stormsSurvived: number; yetisBeaten: number; onnasBeaten: number; bearsDodged: number; onisDodged: number; wolvesDodged: number; hurisDodged: number; sweeps: number; snowmenDodged: number; santaPhotos: number; falls: number; airTime: number; combo: number; comboTime: number; cleanDistance: number;
}

/** The whole game without a renderer: fixed step, no Three, no DOM. Tests and autopilot run this directly. */
export class Sim {
  readonly terrain: Terrain;
  readonly events: Emitter<GameEvents>;
  readonly skier: SimSkier = createSkier();
  readonly prev: SkierState = createSkier();
  readonly ragdoll = new Ragdoll();
  readonly npcs: NpcState[] = [];
  readonly avalanche: AvalancheState = { active: false, storm: false, gust: 0, s: 0, speed: 0, intensity: 0, time: 0, blocks: Array.from({ length: BLOCKS }, () => ({ active: false, landed: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 1 })) };
  readonly stats: RunStats = {
    time: 0, distance: 0, score: 0, coins: 0, topSpeed: 0, tricks: 0, flips: 0, bestTrick: 0, nearMisses: 0, shortcuts: 0,
    avalanchesSurvived: 0, stormsSurvived: 0, yetisBeaten: 0, onnasBeaten: 0, bearsDodged: 0, onisDodged: 0, wolvesDodged: 0, hurisDodged: 0, sweeps: 0, snowmenDodged: 0, santaPhotos: 0, falls: 0, airTime: 0, combo: 1, comboTime: 0, cleanDistance: 0,
  };
  readonly yeti = createYeti();
  readonly bear = createBear();
  readonly phantom = createGhost();
  readonly santa = createSanta();
  readonly finish: number; // m down the hill, 0 = the run has no end
  place = 0; // over the line in this place, 0 = not yet
  prize = 0;
  private finishTime = 0;
  chunks = new Map<number, ChunkContent>();
  over = false;
  lives = MAX_FALLS; // falls this run can take in all
  shield = 0; // seconds left
  dangers = 0; // so far
  private nextDuel: number;
  private duels = 0;
  private nextBlock = 0;
  private stat: SkiStats;
  private nextEvent: number;
  private nextOni = ONI_EVERY;
  private nextWolf = Infinity;
  private nextSanta = SANTA_EVERY;
  private turn: number; // whose it is among the dangers
  private packEnd = 0; // s where the snowmen end
  private packHit = false;
  private maxS = 0;
  private cleanFrom = 0;
  private shortcutDone = -1;
  private shortcutTime = 0;
  private passed = new Set<Obstacle>();
  private stillS = 0;
  private stillTime = 0;
  private ghost = 0; // seconds of passing through obstacles to get unstuck

  constructor(loc: LocationDef, seed: number, events: Emitter<GameEvents>, stat: SkiStats = BASE_STATS, setup: RunSetup = { finish: false, rivals: 0 }) {
    this.terrain = new Terrain(loc, seed);
    this.events = events;
    this.stat = stat;
    this.nextEvent = setup.finish ? 250 + hash(1, 71, seed) * 150 : 1100 + hash(1, 71, seed) * 700;
    this.nextDuel = this.nextEvent + 300;
    this.turn = Math.floor(hash(2, 71, seed) * 12);
    this.finish = setup.finish ? finishLine(this.terrain) : 0;
    if (loc.wolf && !setup.finish) this.nextWolf = WOLF_EVERY;
    const k = this.skier;
    const { friends } = setup;
    k.x = friends ? seat(this.terrain, friends.you, friends.names.length) : this.terrain.center(8); k.z = -8; k.y = this.terrain.height(k.x, k.z);
    k.vz = -5; k.speed = 5;
    Object.assign(this.prev, k);
    if (friends) this.npcs.push(...friendsOf(this.terrain, friends));
    if (setup.rivals) this.npcs.push(...lineUp(this.terrain, setup.rivals));
    for (let i = 0; i < Math.round(6 * loc.density.npc); i++) { // the hill stays open to everybody else, race or not
      const p: NpcState = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, speed: 0, variant: i % 6, phase: hash(i, 72, seed) * 6.28, laneBias: hash(i, 73, seed) * 1.4 - 0.7, active: true };
      this.placeNpc(p, 120 + i * 85);
      this.npcs.push(p);
    }
    this.stream();
  }

  get s(): number { return -this.skier.z; }

  private stream(): void {
    const c = Math.floor(this.s / CHUNK);
    for (let i = Math.max(-1, c - CHUNKS_BEHIND); i <= c + CHUNKS_AHEAD; i++) {
      if (!this.chunks.has(i)) this.chunks.set(i, this.finish ? this.raceChunk(i) : generateChunk(this.terrain, i));
    }
    for (const i of this.chunks.keys()) if (i < c - CHUNKS_BEHIND) this.chunks.delete(i);
  }

  /** A race is about the prize, so there are no coins. The line is kept clear, and its posts are as solid as they look. */
  private raceChunk(i: number): ChunkContent {
    const c = generateChunk(this.terrain, i), s = this.finish;
    c.coins = [];
    if (Math.abs(s - (i + 0.5) * CHUNK) > CHUNK) return c;
    c.snowmen = [];
    c.obstacles = c.obstacles.filter((o) => o.kind === 'prop' || Math.abs(o.z + s) > 9 || this.terrain.offPiste(o.x, s) > 6);
    if (Math.floor(s / CHUNK) === i) for (const x of this.gate()) c.obstacles.push({ kind: 'prop', x, y: this.terrain.height(x, -s), z: -s, r: 0.45, h: 6, rot: 0, scale: 1, variant: 0 });
    c.obstacles.sort((a, b) => a.z - b.z);
    return c;
  }
  /** Where the two posts of the finish arch stand. */
  gate(): [number, number] {
    const c = this.terrain.center(this.finish), w = this.terrain.halfWidth(this.finish) + GATE;
    return [c - w, c + w];
  }

  step(input: InputState): void {
    if (this.over) return;
    if (this.place) input = BRAKE;
    const k = this.skier, st = this.stats;
    Object.assign(this.prev, k);
    st.time += DT;
    if (k.mode === 'crash') this.stepCrash();
    else {
      stepSkier(k, input, this.terrain, this.stat, DT, this.onSignal);
      if (k.mode === 'air') st.airTime += DT;
      this.keepInside();
      if (this.skier.mode !== ('crash' as string)) { this.unstick(input); this.collide(input); }
      this.collect();
      this.guard();
      this.shortcut();
    }
    // Whatever was earned counts double in a race.
    if (this.finish && k.mode !== 'crash') k.boost = Math.min(1, k.boost + Math.max(0, k.boost - this.prev.boost) + (k.boosting ? 0 : RACE_FILL * DT));
    this.stepNpcs();
    this.callEvent();
    this.callDuel();
    this.stepYeti();
    this.stepWild();
    if (!this.finish && this.s >= this.nextSanta && !this.hunted) this.startSanta(); // after the oni, who comes at the same mark: a photo needs a quiet moment
    stepSanta(this, DT);
    this.stepAvalanche();
    this.stepBlocks();
    if (this.s > this.maxS) {
      st.score += (this.s - this.maxS) * (1 + k.speed / 40) * this.terrain.loc.scoreMul;
      this.maxS = this.s;
      st.distance = this.maxS - 8;
    }
    st.cleanDistance = Math.max(st.cleanDistance, this.maxS - this.cleanFrom);
    st.topSpeed = Math.max(st.topSpeed, k.speed);
    st.comboTime = Math.max(0, st.comboTime - DT);
    if (st.comboTime === 0) st.combo = 1;
    this.stream();
    if (this.finish) this.race();
  }

  private bumpCombo(): void {
    this.stats.combo = Math.min(8, this.stats.combo + 1);
    this.stats.comboTime = 6;
  }

  private onSignal = (s: SkierSignal): void => {
    const k = this.skier, st = this.stats;
    if (s.type === 'jump') this.events.emit('jump', { power: s.power });
    else if (s.type === 'takeoff') this.events.emit('takeoff', { speed: k.speed });
    else if (s.type === 'crash') this.crash(s.kind);
    else {
      this.events.emit('land', { impact: s.impact, airTime: s.airTime, clean: s.impact < 7 });
      const trick = scoreTrick(s);
      if (!trick) return;
      const points = Math.round(trick.points * st.combo * this.terrain.loc.scoreMul);
      st.score += points; st.tricks++; st.flips += trick.flips; st.bestTrick = Math.max(st.bestTrick, points);
      k.boost = Math.min(1, k.boost + trick.points / 1500);
      this.bumpCombo();
      this.events.emit('trick', { nameEn: trick.nameEn, nameJp: trick.nameJp, points });
    }
  };

  crash(kind: string): void {
    const k = this.skier;
    if (k.mode === 'crash' || this.shield || this.place) return;
    this.events.emit('crash', { speed: k.speed, kind });
    this.ragdoll.start(k, DT, clamp(k.speed / 5, 0.8, 3.2));
    k.mode = 'crash'; k.crashTime = 0; k.boosting = false; k.crouch = 0;
    this.stats.falls++; this.stats.combo = 1;
    this.cleanFrom = this.maxS;
  }

  private stepCrash(): void {
    const k = this.skier;
    k.crashTime += DT;
    this.ragdoll.step(DT, this.terrain);
    const p = { x: 0, y: 0, z: 0 };
    this.ragdoll.get('pelvis', p);
    k.vx = (p.x - k.x) / DT; k.vy = 0; k.vz = (p.z - k.z) / DT;
    if (k.crashTime <= DT * 1.5) { k.vx = 0; k.vz = 0; } // first step jumps from the feet to the pelvis
    k.x = p.x; k.z = p.z; k.y = this.terrain.height(p.x, p.z);
    k.speed = Math.hypot(k.vx, k.vz);
    if (k.crashTime < CRASH_SECONDS) return;
    if (this.stats.falls >= this.lives) { this.end('falls'); return; }
    if (this.yeti.mode === 'chase' && !this.yeti.who) this.endYeti(false);
    if (this.bear.mode !== 'off' && this.bear.mode !== 'leaving') this.endBear(false);
    if (this.avalanche.active) this.endAvalanche(false); // one fall, not a second one on standing up
    const s = this.s;
    this.stillS = s; this.stillTime = 0;
    Object.assign(k, createSkier(), { boost: Math.max(0.25, k.boost), invuln: 3 });
    k.x = this.terrain.center(s); k.z = -s; k.y = this.terrain.height(k.x, k.z);
    k.vz = -7; k.speed = 7;
    Object.assign(this.prev, k);
    this.events.emit('respawn', {});
  }

  end(reason: 'falls' | 'quit'): void {
    if (this.over) return;
    this.over = true;
    this.events.emit('runEnd', { reason: this.place ? 'finish' : reason });
  }

  /** The valley walls lean the skier back towards the course rather than stopping them dead. */
  private keepInside(): void {
    const k = this.skier;
    const u = k.x - this.terrain.center(this.s);
    const over = Math.abs(u) - 88;
    if (over > 0) {
      k.vx -= Math.sign(u) * Math.min(over, 12) * 2.2 * DT;
      k.yaw -= Math.sign(u) * Math.min(over, 12) * 0.12 * DT;
    }
  }

  /** Solid things near a point. Rendering and autopilot use this too. Chunk obstacles are sorted by z. */
  near(x: number, z: number, range: number): Obstacle[] {
    const out: Obstacle[] = [];
    for (let i = Math.floor((-z - range) / CHUNK), last = Math.floor((-z + range) / CHUNK); i <= last; i++) {
      const list = this.chunks.get(i)?.obstacles;
      if (!list) continue;
      let lo = 0, hi = list.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].z <= z - range) lo = m + 1; else hi = m; }
      for (; lo < list.length && list[lo].z < z + range; lo++) if (Math.abs(list[lo].x - x) < range) out.push(list[lo]);
    }
    return out;
  }

  /** Wedged against something and going nowhere: slip through it, back towards the course. */
  private unstick(input: InputState): void {
    const k = this.skier;
    if (input.brake || this.s > this.stillS + 1.5) { this.stillS = this.s; this.stillTime = 0; }
    else if ((this.stillTime += DT) > 1.5) { this.ghost = 1.2; this.stillTime = 0; }
    if (this.ghost <= 0) return;
    this.ghost -= DT;
    k.vx += clamp(this.terrain.center(this.s) - k.x, -1, 1) * 4 * DT;
    k.vz -= 5 * DT;
  }

  private collide(input: InputState): void {
    const k = this.skier;
    for (const o of this.near(k.x, k.z, 4)) {
      const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz), min = o.r + 0.32;
      if (k.y > o.y + o.h) continue;
      if (d < min) {
        const ux = dx / (d || 1), uz = dz / (d || 1);
        const hit = -(k.vx * ux + k.vz * uz);
        if (o.kind === 'snowbank') {
          if (hit > 3 && k.mode === 'ground') { k.vy += 2.2 + hit * 0.12; k.vx *= 0.93; k.vz *= 0.93; launch(k, input, true); }
          continue;
        }
        if (this.ghost > 0) continue;
        if (hit > 4.5 && k.invuln <= 0 && !this.shield) {
          k.vx += ux * hit * 1.25; k.vz += uz * hit * 1.25;
          this.crash(o.kind);
          return;
        }
        k.x = o.x + ux * min; k.z = o.z + uz * min;
        if (hit > 0) {
          k.vx += ux * hit; k.vz += uz * hit;
          // Glance off towards the downhill side rather than stopping dead.
          const way = ux > 0 ? 1 : -1;
          const tx = -uz * way, tz = ux * way;
          const along = k.vx * tx + k.vz * tz;
          if (along < 2) { k.vx += tx * (2 - along); k.vz += tz * (2 - along); }
          k.yaw = clamp(k.yaw + Math.sign(tx) * 2 * DT, -1.45, 1.45);
        }
      } else if (d < min + 1.1 && k.speed > 12 && dz < 0 && !this.passed.has(o) && o.kind !== 'snowbank') this.nearMiss(o);
    }
    if (this.passed.size > 200) this.passed.clear();
    for (const p of this.npcs) {
      if (p.rival?.fell || p.rival?.friend) continue; // a friend is a few metres off by the time they are drawn
      const dx = k.x - p.x, dz = k.z - p.z, d = Math.hypot(dx, dz);
      if (d >= 0.95 || Math.abs(k.y - p.y) >= 1.6 || k.invuln > 0) continue;
      // Only a real collision floors you. A brush just shoves you aside.
      if (!p.rival && Math.hypot(k.vx - Math.tan(p.yaw) * p.speed, k.vz + p.speed) > 5 && !this.shield) { this.crash('skier'); return; }
      k.x = p.x + (dx / (d || 1)) * 0.95; k.z = p.z + (dz / (d || 1)) * 0.95;
    }
  }

  private nearMiss(o: Obstacle): void {
    this.passed.add(o);
    const points = Math.round(40 * this.stats.combo * this.terrain.loc.scoreMul);
    this.stats.nearMisses++; this.stats.score += points;
    this.skier.boost = Math.min(1, this.skier.boost + 0.05);
    this.bumpCombo();
    this.events.emit('nearMiss', { points });
  }

  private collect(): void {
    const k = this.skier, c = Math.floor(this.s / CHUNK);
    for (let i = c - 1; i <= c + 1; i++) {
      for (const coin of this.chunks.get(i)?.coins ?? []) {
        if (coin.taken) continue;
        // In the air, and for coins hanging out of reach, near is good enough: they fly to the skier.
        const lift = coin.y - (k.y + 0.9), away = Math.hypot(coin.x - k.x, lift, coin.z - k.z);
        if (away < MAGNET && away > 0.5 && (k.mode === 'air' || lift > 1.3)) {
          const pull = Math.min(1, ((k.speed + 16) * DT) / away);
          coin.x += (k.x - coin.x) * pull; coin.y -= lift * pull; coin.z += (k.z - coin.z) * pull;
        }
        const dy = coin.y - (k.y + 0.9);
        if ((coin.x - k.x) ** 2 + (coin.z - k.z) ** 2 < 2 && dy * dy < 3.4) {
          coin.taken = true;
          this.stats.coins += coin.value;
          this.stats.score += coin.value / 4;
          k.boost = Math.min(1, k.boost + 0.025);
          this.events.emit('coin', { value: coin.value, x: coin.x, y: coin.y, z: coin.z });
        }
      }
    }
  }

  /** Hearts, shields and boosts are picked up like coins, and the shield is lost with time or off the piste. */
  private guard(): void {
    const k = this.skier, left = this.lives - this.stats.falls;
    for (const p of this.chunks.get(Math.floor(this.s / CHUNK))?.pickups ?? []) {
      if (p.taken || Math.hypot(p.x - k.x, p.z - k.z) > 1.9 || Math.abs(p.y - k.y - 0.9) > 2.4) continue;
      p.taken = true;
      if (p.kind === 'shield') this.shield = SHIELD_TIME;
      else if (p.kind === 'boost') k.boost = 1;
      else if (left < MOST_LEFT) this.lives++;
      this.events.emit('pickup', { kind: p.kind, x: p.x, y: p.y, z: p.z });
    }
    if (!this.shield) return;
    this.shield = Math.max(0, this.shield - DT);
    if (!this.shield || Math.abs(k.x - this.terrain.center(this.s)) > this.terrain.halfWidth(this.s) + OFF) {
      this.shield = 0;
      k.invuln = Math.max(k.invuln, 0.6); // not straight into the first tree
      this.events.emit('shieldEnd', {});
    }
  }

  /** Reward for riding most of a hidden trail. */
  private shortcut(): void {
    const sc = this.terrain.shortcutAt(this.s);
    if (!sc || sc.index === this.shortcutDone || sc.t < 0.25 || sc.t > 0.75) { if (!sc) this.shortcutTime = 0; return; }
    if (Math.abs(this.skier.x - this.terrain.shortcutCenter(this.s)!) < 7) this.shortcutTime += DT * this.skier.speed;
    if (this.shortcutTime > 75) {
      this.shortcutDone = sc.index;
      const points = Math.round(800 * this.terrain.loc.scoreMul);
      this.stats.shortcuts++; this.stats.score += points;
      this.skier.boost = 1;
      this.events.emit('shortcut', { points });
    }
  }

  private placeNpc(p: NpcState, ahead: number): void {
    p.z = this.skier.z - ahead;
    p.x = 0; // unplaced: the next step drops it straight onto its line
    p.speed = (8 + 5 * hash(Math.floor(p.z), 74, this.terrain.seed)) * (1 + Math.min(0.45, -p.z / 8000));
  }

  private stepNpcs(): void {
    const k = this.skier, t = this.terrain;
    for (const p of this.npcs) {
      if (p.rival?.friend) { if (p.rival.fell) tumble(p, t, DT); continue; }
      if (!p.rival && p.z - k.z > 45) this.placeNpc(p, 380 + 220 * hash(Math.floor(p.z), 75, t.seed));
      if (p.rival) {
        if (stumble(p, t, DT)) continue;
        gather(this, p, DT);
        if (!p.rival.time) befall(this, p);
        if (p.rival.fell) continue;
      }
      p.phase += DT * 0.95;
      const s = -p.z, w = t.halfWidth(s), gap = p.z - k.z;
      let x = t.center(s) + w * (p.laneBias * 0.6 + 0.32 * Math.sin(p.phase));
      if (p.rival) x = steer(this, p, x);
      x = clear(x, this.near(x, p.z - 6, 7), 2);
      if (p.rival) p.speed += (rivalPace(p, -gap, this.finish ? 0.08 : 0.25, t) * (p.rival.time ? 0.4 : haste(this, p)) - p.speed) * DT * (p.rival.boost ? 1.5 : 0.5);
      let speed = p.speed;
      // Give the player and each other room.
      if (Math.abs(gap) < 10 && Math.abs(x - k.x) < 3) {
        x = k.x + (p.x < k.x ? -3 : 3);
        if (gap > 0 && !p.rival) speed = Math.min(speed, Math.max(2, -k.vz - 1)); // coming from behind: ease off
      }
      for (const q of this.npcs) if (q !== p && Math.abs(q.z - p.z) < 6 && Math.abs(x - q.x) < 2.5) x = q.x + (p.x < q.x ? -2.5 : 2.5);
      // Nobody leaves the piste. In a bend part of their speed goes sideways, and they turn in with it rather than after it.
      const bend = (t.center(s + 3) - t.center(s - 3)) / 6;
      speed /= Math.hypot(1, bend);
      x = clamp(x, t.center(s) - w + EDGE, t.center(s) + w - EDGE) + (bend * speed) / LAG;
      glide(p, x, speed, t, DT, 20);
      if (p.rival) for (const q of this.npcs) if (!q.rival && Math.hypot(p.x - q.x, p.z - q.z) < 0.95) p.x = q.x + (p.x < q.x ? -1 : 1) * Math.sqrt(0.95 ** 2 - (p.z - q.z) ** 2); // round them, not through
      p.x = clamp(p.x, t.center(-p.z) - t.halfWidth(-p.z) + EDGE, t.center(-p.z) + t.halfWidth(-p.z) - EDGE);
    }
  }

  /** Everybody in the race, first to last. */
  standings(): Standing[] {
    const you: Standing = { name: '', you: true, s: this.s, time: this.finishTime, hearts: Math.max(0, this.lives - this.stats.falls), coins: this.stats.coins, mark: '' };
    return ranked([you, ...this.npcs.flatMap((p, i) => (p.rival ? [{ name: p.rival.name, you: false, s: -p.z, time: p.rival.time, hearts: p.rival.hearts, coins: p.rival.coins, mark: MARKS[i] }] : []))]);
  }

  private race(): void {
    const { time } = this.stats;
    for (const { rival, z } of this.npcs) if (rival && !rival.friend && !rival.time && -z >= this.finish) rival.time = time;
    if (!this.place && this.s >= this.finish) {
      this.finishTime = time;
      this.place = this.standings().findIndex((r) => r.you) + 1;
      const beaten = this.npcs.filter((p) => p.rival && !p.rival.friend && !p.rival.time).length;
      this.prize = PRIZE[beaten];
      if (beaten === MAX_RIVALS) this.stats.sweeps++;
      this.events.emit('finish', { place: this.place, prize: this.prize });
    } else if (this.place && time > this.finishTime + COAST) this.end('quit');
  }

  /** One danger at a time. */
  private get hunted(): boolean { return this.avalanche.active || (this.yeti.active && !this.yeti.who) || this.bear.mode !== 'off' || this.s < this.packEnd; }

  /** Something is after the skier right now, and can still be got away from. */
  get chased(): boolean { return this.avalanche.active || (!this.yeti.who && (this.yeti.mode === 'coming' || this.yeti.mode === 'chase')) || (this.bear.mode !== 'off' && this.bear.mode !== 'leaving') || this.s < this.packEnd; }

  /** The dangers take turns, so each is as likely as the next. A race is short, so there they follow close on each other. */
  private callEvent(): void {
    const k = this.skier;
    if (this.hunted || k.mode === 'crash' || k.invuln > 0) return;
    if (!this.finish && this.s >= this.nextOni) {
      this.startOni();
      this.nextOni += ONI_EVERY;
      this.nextEvent = Math.max(this.nextEvent, this.s + 1000);
      return;
    }
    if (this.s >= this.nextWolf) {
      this.startWolf();
      this.nextWolf += WOLF_EVERY;
      this.nextEvent = Math.max(this.nextEvent, this.s + 1000);
      return;
    }
    if (this.s < this.nextEvent || (this.finish ? this.s > this.finish - RACE_LAST : this.s > Math.min(this.nextOni, this.nextWolf) - ONI_ROOM)) return;
    const kinds = [this.startYeti, this.startAvalanche, this.startSnowmen, this.startBear, ...(this.terrain.loc.alpine ? [this.startStorm] : []), ...(this.terrain.loc.wild ? [this.startOnna] : []), ...(this.finish ? [this.startHuri] : [])];
    const start = kinds[this.turn % kinds.length];
    if (this.yeti.active && (start === this.startYeti || start === this.startOnna)) return; // he is busy with a rival
    this.turn++;
    start.call(this);
    this.nextEvent = this.s + (this.finish ? 450 + 150 * hash(Math.floor(this.s), 76, this.terrain.seed) : 1500 + 1000 * hash(Math.floor(this.s), 76, this.terrain.seed));
  }

  /** The Yeti and the Yuki-onna race one person at a time, and every rival near the player gets a turn. */
  private callDuel(): void {
    if (this.s < this.nextDuel || this.hunted || this.yeti.active || (this.finish && this.s > this.finish - RACE_LAST)) return;
    const { length } = this.npcs;
    for (let i = 0; i < length; i++) {
      const p = this.npcs[(this.duels + i) % length], ahead = this.skier.z - p.z;
      if (!upright(p) || ahead < -30 || ahead > 60) continue;
      this.duels += i + 1; this.dangers++;
      this.nextDuel = this.s + DUELS[this.finish ? 0 : 1];
      callYeti(this, !!this.terrain.loc.wild && this.duels % 2 === 0, p);
      tell(this, p, this.yeti.onna ? 'onna' : 'yeti');
      return;
    }
  }

  startSanta(): void {
    this.nextSanta += SANTA_EVERY;
    callSanta(this);
    this.events.emit('santaStart', {});
  }
  startYeti(): void { this.startDuel(false); }
  startOnna(): void { this.startDuel(true); }
  private startDuel(onna: boolean): void {
    if (this.hunted || this.yeti.active) return;
    callYeti(this, onna, null);
    this.events.emit('yetiStart', { onna });
  }

  private stepYeti(): void {
    const k = this.skier, y = this.yeti, { who } = y;
    if (who && y.mode === 'chase' && (!who.rival!.hearts || who.rival!.time)) y.mode = 'won';
    const end = stepYeti(this, DT);
    if (who && end) {
      tell(this, who, end === 'passed' ? 'won' : 'lost');
      if (end === 'passed') who.rival!.boost = RIVAL_BOOST; else { y.mode = 'won'; knock(this, who); }
      return;
    }
    if (end === 'passed') { this.endYeti(true); return; }
    const kind = y.onna ? 'onna' : 'yeti';
    if (end === 'late') { this.crash(kind); this.endYeti(false); return; }
    if (k.mode === 'crash' || k.invuln > 0 || !yetiHits(this)) return;
    // Running into him while he can be overtaken hurts. Otherwise he only shoulders the skier aside.
    if (y.mode === 'chase' && !this.shield && !who) this.crash(kind); else k.x += Math.sign(k.x - y.x || 1) * 3 * DT;
  }

  startBear(): void { this.startCharges('bear'); }
  startOni(): void { this.startCharges('oni'); }
  startWolf(): void { this.startCharges('wolf'); }
  startHuri(): void { this.startCharges('huri'); }
  private startCharges(kind: Charger): void {
    if (this.hunted) return;
    if (kind === 'huri') callHuri(this); else callBear(this, kind);
    this.dangers++; face(this, this.s - 60);
    this.events.emit('bearStart', { kind });
  }

  startSnowmen(): void {
    if (this.hunted) return;
    this.packEnd = this.finish ? Math.min(this.s + PACK, this.finish - 10) : this.s + PACK; // settled before the line
    this.packHit = false;
    this.dangers++; face(this, this.s - 60);
    for (let i = Math.floor(this.s / CHUNK) + 2; i * CHUNK < this.packEnd; i++) for (const m of this.chunks.get(i)?.snowmen ?? []) m.active = true;
    this.events.emit('snowmenStart', {});
  }

  private stepWild(): void {
    const k = this.skier, up = k.mode !== 'crash' && k.invuln <= 0;
    if ((this.bear.kind === 'huri' ? stepHuri : stepBear)(this, DT)) { if (k.mode !== 'crash') this.endBear(true); }
    else if (up && bearHits(this.bear, k)) this.crash(this.bear.kind);
    if (this.terrain.loc.wild) stepGhost(this, DT);
    if (this.packEnd && this.s >= this.packEnd && k.mode !== 'crash') this.endSnowmen();
    for (const c of this.chunks.values()) for (const m of c.snowmen) {
      stepSnowman(m, this, DT);
      if (!up || !snowmanHits(m, this)) continue;
      m.active = false; // it falls apart, shield or not
      this.events.emit('blockLand', { x: m.x, y: m.y, z: m.z, r: 1.2 });
      if (!this.shield) this.packHit = true;
      this.crash('snowman');
    }
  }

  private endSnowmen(): void {
    const dodged = !this.packHit;
    this.packEnd = 0;
    outlast(this);
    if (dodged) {
      this.stats.snowmenDodged++;
      this.stats.score += Math.round(1500 * this.terrain.loc.scoreMul);
      this.skier.boost = 1;
    }
    this.events.emit('snowmenEnd', { dodged });
  }

  private endBear(escaped: boolean): void {
    this.bear.mode = 'leaving'; this.bear.time = 0; this.bear.left = 0;
    outlast(this);
    if (escaped) {
      this.stats[DODGED[this.bear.kind]]++;
      this.stats.score += Math.round(1500 * this.terrain.loc.scoreMul);
      this.skier.boost = 1;
    }
    this.events.emit('bearEnd', { escaped, kind: this.bear.kind });
  }

  private endYeti(passed: boolean): void {
    if (this.yeti.mode === 'chase') this.yeti.mode = 'won';
    if (passed) {
      if (this.yeti.onna) this.stats.onnasBeaten++; else this.stats.yetisBeaten++;
      this.stats.score += Math.round(1500 * this.terrain.loc.scoreMul);
      this.skier.boost = 1;
    }
    this.events.emit('yetiEnd', { passed, onna: this.yeti.onna });
  }

  startAvalanche(): void { this.startSlide(false); }
  startStorm(): void { this.startSlide(true); }
  private startSlide(storm: boolean): void {
    if (this.hunted) return;
    Object.assign(this.avalanche, { active: true, storm, gust: 0, s: this.s - 85, speed: 16, intensity: 0, time: 0 });
    this.nextBlock = 0;
    this.dangers++; face(this, this.avalanche.s + 3);
    this.events.emit('avalancheStart', { storm });
  }

  private stepAvalanche(): void {
    const a = this.avalanche, k = this.skier;
    if (!a.active) return;
    a.time += DT;
    a.intensity = a.time < 24 ? Math.min(1, a.intensity + DT / 2) : Math.max(0, a.intensity - DT / 3);
    // Rubber-banded: it hunts at a pace a clean run just beats, and never falls out of sight.
    const gap = this.s - a.s;
    const pace = 13.5 + 4 * this.terrain.loc.terrain.groom; // powder is slow going for both
    a.speed = lerp(a.speed, a.time < 24 ? clamp(pace + gap * 0.09, pace - 1.5, 34) : 5, DT * 1.5);
    a.s += a.speed * DT;
    if (k.mode === 'crash') return; // settled when the skier stands up
    if (a.storm) this.blow();
    if (gap < 3 && k.invuln <= 0 && !this.shield && a.time < 24) {
      this.crash(a.storm ? 'storm' : 'avalanche');
      this.endAvalanche(false);
    } else if (a.intensity <= 0 && a.time > 24) this.endAvalanche(true);
  }

  /** A gust swells and dies in GUST seconds, from either side. A shield keeps it off. */
  private blow(): void {
    const a = this.avalanche, n = Math.floor(a.time / GUST), side = hash(n + this.dangers * 31, 82, this.terrain.seed) < 0.5 ? -1 : 1;
    a.gust = side * PUSH * a.intensity * Math.sin((a.time / GUST - n) * Math.PI) ** 2;
    if (!this.shield) this.skier.x += a.gust * DT;
  }

  /** Lobbed over the skier to land well ahead, then slower than them: there are about two seconds to steer round it. */
  private throwBlock(b: SnowBlock): void {
    const k = this.skier, t = this.terrain, n = Math.floor(this.s), rnd = (i: number) => hash(n, i, t.seed);
    const s = this.s + k.speed * FLIGHT + 26 + 10 * rnd(77), w = t.halfWidth(s) - 1.5;
    const x = t.center(s) + clamp(k.x - t.center(this.s) + (rnd(78) * 2 - 1) * 5, -w, w);
    b.x = k.x + (x - k.x) * 0.2; b.z = k.z + 14; b.y = t.height(b.x, b.z) + 9;
    b.vx = (x - b.x) / FLIGHT; b.vz = (-s - b.z) / FLIGHT;
    b.r = Math.min(0.75 + 0.4 * rnd(79), t.halfWidth(s) * 0.08); // smaller where there is less room to pass
    b.vy = (t.height(x, -s) + b.r * 0.7 - b.y) / FLIGHT + (G * FLIGHT) / 2;
    b.active = true; b.landed = false;
  }

  private stepBlocks(): void {
    const a = this.avalanche, k = this.skier, t = this.terrain;
    if (a.active && !a.storm && a.intensity === 1 && a.time < 22 && k.mode !== 'crash' && a.time > this.nextBlock) {
      const b = a.blocks.find((q) => !q.active);
      if (b) this.throwBlock(b);
      this.nextBlock = a.time + 2.2 + 1.6 * hash(Math.floor(this.s), 80, t.seed);
    }
    for (const b of a.blocks) {
      if (!b.active) continue;
      b.x += b.vx * DT; b.z += b.vz * DT;
      const ground = t.height(b.x, b.z) + b.r * 0.7;
      if (!b.landed) {
        b.vy -= G * DT; b.y += b.vy * DT;
        if (b.y > ground || k.z - b.z < 18) { b.y = Math.max(b.y, ground); continue; } // a roller in its way must not drop it on the skier
        b.landed = true;
        b.vx *= 0.1; b.vz = -Math.max(5, k.speed * 0.45); // rolls on, but the skier is faster
        this.events.emit('blockLand', { x: b.x, y: ground, z: b.z, r: b.r });
      }
      b.y = ground;
      b.vz += b.vz < -3 ? 1.5 * DT : 0;
      if (b.z - k.z > 25) { b.active = false; continue; }
      if (k.mode !== 'crash' && k.invuln <= 0 && Math.hypot(b.x - k.x, b.z - k.z) < b.r + 0.35 && k.y < b.y + b.r * 0.7) {
        b.active = false; // it bursts, shield or not
        this.events.emit('blockLand', { x: b.x, y: b.y, z: b.z, r: b.r });
        this.crash('block');
      }
    }
  }

  private endAvalanche(survived: boolean): void {
    const { storm } = this.avalanche;
    this.avalanche.active = false; this.avalanche.intensity = this.avalanche.gust = 0;
    outlast(this);
    if (survived) {
      this.stats[storm ? 'stormsSurvived' : 'avalanchesSurvived']++;
      this.stats.score += Math.round(1500 * this.terrain.loc.scoreMul);
    }
    this.events.emit('avalancheEnd', { survived, storm });
  }
}
