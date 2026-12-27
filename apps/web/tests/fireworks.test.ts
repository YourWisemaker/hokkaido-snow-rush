import { Scene } from 'three';
import { expect, test } from 'vitest';
import { createAtmosphere } from '../src/render/atmosphere';
import { Fireworks } from '../src/render/fx/fireworks';

test('the fireworks of a won race are gone on the next map', () => {
  const scene = new Scene(), show = new Fireworks(createAtmosphere());
  scene.add(show.mesh);
  show.light({ x: 0, y: 0, z: 0 }, 1);
  show.dispose();
  expect(scene.children).toHaveLength(0);
});
