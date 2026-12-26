/** Height of a haul rope between two tower tops, t = 0..1: a parabola is close enough to a catenary. */
export function ropeHeight(y0: number, y1: number, t: number, sag: number): number {
  return y0 + (y1 - y0) * t - sag * 4 * t * (1 - t);
}

/**
 * Chairs are numbered for the whole endless line, so none pop when chunks stream.
 * `at` is measured in spans (span i runs from tower i to tower i + 1). Visits every chair inside [first, end).
 */
export function chairsIn(first: number, end: number, perSpan: number, travel: number, visit: (chair: number, span: number, t: number) => void): void {
  for (let c = Math.ceil((first - travel) * perSpan); (c / perSpan) + travel < end; c++) {
    const at = c / perSpan + travel, span = Math.floor(at);
    visit(c, span, at - span);
  }
}

/**
 * How big a coin is drawn, 0..1: one the skier has passed shrinks away before it can fill the lens.
 * `passed` is metres behind the skier. A coin within reach of a flying skier is on its way to them, so it keeps its size.
 */
export function coinSize(passed: number, pulled: boolean): number {
  if (pulled) return 1;
  const t = Math.min(1, Math.max(0, (passed - 0.3) / 1.5));
  return 1 - t * t * (3 - 2 * t);
}
