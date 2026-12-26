import { expect, it } from 'vitest';
import { climbed, expFor, standOf } from '../src/rank';

it('pays by place, and the winner a little more', () => {
  expect([5, 4, 3, 2, 1, 0].map((beaten) => expFor(beaten, 5 - beaten))).toEqual([60, 30, 10, -10, -30, -50]);
  expect([expFor(1, 0), expFor(0, 1)]).toEqual([20, -10]);
});
it('three steps make a rank, and the last rank has no end', () => {
  expect([0, 99, 100, 299, 300, 1799, 1800, 5000].map((e) => standOf(e).en)).toEqual(['Snowflake III', 'Snowflake III', 'Snowflake II', 'Snowflake I', 'Hare III', 'Bear I', 'Aurora', 'Aurora']);
  expect([standOf(250).into, standOf(2000).into]).toEqual([50, 200]);
});
it('tells a step up from more of the same', () => {
  expect([climbed(110, 20), climbed(60, 20), climbed(90, -20), climbed(1900, 60)]).toEqual([true, false, false, false]);
});
