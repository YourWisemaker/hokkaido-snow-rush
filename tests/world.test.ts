import { describe, expect, it } from 'vitest';
import { LOCATIONS, LOCATION_IDS } from '../src/config/locations';
import { Terrain } from '../src/sim/terrain';
import { CHUNK, generateChunk } from '../src/sim/worldgen';

const CHUNKS = 200, CELL = 0.5;

describe('worldgen is fair', () => {
  for (const id of LOCATION_IDS) {
    it(`${id}: a rideable line, clear landings, clear trails and free coins`, () => {
      for (const seed of [1, 5, 11]) {
        const t = new Terrain(LOCATIONS[id], seed);
        const bad: string[] = [];
        let reach = new Set<number>([Math.round(t.center(0) / CELL)]);
        for (let i = 0; i < CHUNKS; i++) {
          const c = generateChunk(t, i);
          for (const o of c.obstacles) {
            const s = -o.z;
            if (o.kind === 'prop' && o.r > 1 && t.offPiste(o.x, s) < o.r) bad.push(`building on course at ${s | 0}`);
            const sc = t.shortcutCenter(s);
            if (sc !== null && Math.abs(o.x - sc) < o.r + 2) bad.push(`blocked trail at ${s | 0}`);
            // Nothing solid in the flight path of a kicker.
            for (const k of t.kickersIn(s - 60, s + 10)) {
              if (s > k.s && s < k.s + 55 && Math.abs(o.x - t.jumpX(k, s)) < o.r + 1.5) bad.push(`${o.kind} behind kicker at ${s | 0}`);
            }
          }
          for (const coin of c.coins) if (c.obstacles.some((o) => (o.x - coin.x) ** 2 + (o.z - coin.z) ** 2 < o.r ** 2)) bad.push(`coin inside obstacle at ${-coin.z | 0}`);
          // Flood fill down the course: at most 1.5 m sideways per metre, with skier clearance.
          const solid = c.obstacles.filter((o) => o.kind !== 'snowbank');
          for (let s = i * CHUNK; s < (i + 1) * CHUNK; s++) {
            const mid = t.center(s), half = t.halfWidth(s);
            const close = solid.filter((o) => Math.abs(-o.z - s) < o.r + 1);
            const next = new Set<number>();
            for (const cell of reach) for (let d = -3; d <= 3; d++) {
              const x = (cell + d) * CELL;
              if (next.has(cell + d) || Math.abs(x - mid) > half) continue;
              if (!close.some((o) => (o.x - x) ** 2 + (o.z + s) ** 2 < (o.r + 0.5) ** 2)) next.add(cell + d);
            }
            if (!next.size) { bad.push(`no gap at ${s}`); next.add(Math.round(mid / CELL)); }
            reach = next;
          }
        }
        expect(bad.slice(0, 5), `seed ${seed}, ${bad.length} problems`).toEqual([]);
      }
    }, 120_000);
  }
});
