import { expect, it } from 'vitest';
import { riderGeometries } from '../src/render/skier/riders';

it('lift riders keep their triangle budgets and fit the chair', () => {
  const people = riderGeometries();
  expect(people).toHaveLength(3);
  for (const levels of people) {
    levels.forEach((g, l) => {
      expect(g.index!.count / 3).toBeLessThanOrEqual([6000, 1000, 200][l]);
      expect(Math.max(...g.index!.array)).toBeLessThan(g.attributes.position.count);
      const p = g.attributes.position, part = g.attributes.aPart;
      let low = Infinity, back = -Infinity, wide = 0;
      for (let i = 0; i < p.count; i++) {
        if (part.getX(i) > 1) continue; // jacket and trousers
        if (p.getZ(i) > -0.33 && p.getY(i) > -0.08) low = Math.min(low, p.getY(i));
        if (p.getY(i) < 0.5) back = Math.max(back, p.getZ(i));
        wide = Math.max(wide, Math.abs(p.getX(i)));
      }
      expect(Math.abs(low)).toBeLessThan(0.02); // on the seat, not in its slats; cloth may hang below them
      expect(back).toBeLessThan(0.28); // the back rest leans away with height
      expect(wide).toBeLessThan(0.47); // half the distance between two seats
      g.dispose();
    });
  }
});
