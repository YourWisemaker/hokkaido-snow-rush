// Pen and brush for the jacket pictures. Runs in a page, see render.mjs. A point is [x, y] or [x, y, 1] for a sharp corner.
// The picture is 1024 px square, cut in three pieces. Same numbers in src/render/skier/print.ts.
const BACK = [0, 0, 704, 1024], SLEEVE = [704, 0, 320, 480], FRONT = [704, 480, 320, 544];
let g;

/** Points of a smooth line through `pts`, about 2 px apart. */
function curve(pts, closed) {
  const out = [], n = pts.length, at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = at(i), q = at(i + 1), a = p[2] ? p : at(i - 1), b = q[2] ? q : at(i + 2);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]), steps = Math.max(2, Math.ceil(len / 2));
    // Tangents as long as this piece, so points at uneven gaps do not overshoot.
    const slope = (u, v, w) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) + Math.hypot(w[0] - v[0], w[1] - v[1]) || 1; return [((w[0] - u[0]) / l) * len, ((w[1] - u[1]) / l) * len]; };
    const s = p[2] ? [q[0] - p[0], q[1] - p[1]] : slope(a, p, q), e = q[2] ? [q[0] - p[0], q[1] - p[1]] : slope(p, q, b);
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
      out.push([0, 1].map((c) => h[0] * p[c] + h[1] * s[c] + h[2] * q[c] + h[3] * e[c]));
    }
  }
  if (!closed) out.push(pts[n - 1].slice(0, 2));
  return out;
}
const trace = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
/** Flat colour inside a closed smooth outline. */
function fill(pts, colour) { trace(curve(pts, true)); g.closePath(); g.fillStyle = colour; g.fill(); }
/** Draws only inside an outline. */
function inside(pts, draw) { g.save(); trace(curve(pts, true)); g.closePath(); g.clip(); draw(); g.restore(); }

/** A ribbon along `line`; `width(t)` is its full width from start (0) to end (1). */
function ribbon(line, width) {
  const n = line.length, l = [], r = [];
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = width(i / (n - 1)) / 2;
    const nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    l.push([line[i][0] + nx * w, line[i][1] + ny * w]); r.push([line[i][0] - nx * w, line[i][1] - ny * w]);
  }
  return [...l, ...r.reverse()];
}
/** A pen stroke that swells to `w` and thins to nothing at both ends. `peak` is where it is thickest. */
function pen(pts, w, colour = INK, peak = 0.45) {
  trace(ribbon(curve(pts), (t) => w * Math.sin(Math.PI * Math.pow(t, Math.log(0.5) / Math.log(peak))) ** 0.7)); g.closePath();
  g.fillStyle = colour; g.fill();
}
/** Outline of a shape, heavier on the side away from the light at the upper left. */
function outline(pts, w, colour = INK, closed = true) {
  const line = curve(pts, closed);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = colour; g.lineWidth = w * 0.78;
  for (const k of [0, 0.24]) { trace(line.map(([x, y]) => [x + w * k, y + w * k])); if (closed) g.closePath(); g.stroke(); }
}
/** Filled shape with its outline. `shade` draws inside it before the line goes on. */
function form(pts, colour, w, shade, line = INK) { fill(pts, colour); if (shade) inside(pts, shade); if (w) outline(pts, w, line); }

const INK = '#14142b';
/** Small repeatable random numbers. */
function dice(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; }
/** Works in one piece of the picture, origin at its top left. */
function piece([x, y, w, h], draw) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); }
/** Moves, turns and scales what `draw` draws round its own origin. */
function put(x, y, scale, turn, draw) { g.save(); g.translate(x, y); g.rotate(turn); g.scale(scale, scale); draw(); g.restore(); }
/** Six-armed snow crystal of radius r. `kind` picks one of three growths: ferns, plates at the tips, a star. */
function crystal(x, y, r, colour, { turn = 0, w = 0.09, kind = 0 } = {}) {
  const hexagon = (cy, k) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(k * Math.sin(i * Math.PI / 3), cy + k * Math.cos(i * Math.PI / 3)); g.closePath(); };
  const twigs = [[[0.34, 0.2], [0.56, 0.3], [0.78, 0.18]], [[0.4, 0.24], [0.6, 0.16]], [[0.62, 0.34]]][kind];
  put(x, y, r, turn, () => {
    g.strokeStyle = g.fillStyle = colour; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(Math.PI / 3); g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, kind === 1 ? -0.8 : -1); g.stroke();
      g.lineWidth = w * 0.72; g.beginPath();
      for (const [at, len] of twigs) { g.moveTo(-len * 0.86, -at - len * 0.5); g.lineTo(0, -at); g.lineTo(len * 0.86, -at - len * 0.5); }
      g.stroke();
      if (kind === 1) { hexagon(-0.88, 0.13); g.fill(); }
      if (kind === 2) { g.beginPath(); g.moveTo(0, -0.1); g.lineTo(0.1, -0.3); g.lineTo(0, -0.62); g.lineTo(-0.1, -0.3); g.fill(); }
    }
    g.lineWidth = w * 0.72; hexagon(0, 0.22); g.stroke();
  });
}

/** Halftone: rows of dots at 45 degrees. `size(x, y)` is the share of its cell a dot fills. */
function dots(x0, y0, x1, y1, step, size, colour = INK) {
  g.fillStyle = colour;
  for (let j = 0, y = y0; y < y1; j++, y += step / 2) for (let x = x0 + (j % 2) * step / 2; x < x1; x += step) { const r = size(x, y) * step * 0.62; if (r > 0.4) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }
}
/** Speed lines that run in towards (x, y) and stop somewhere past `near`. */
function rays(x, y, near, far, n, w, seed, colour = INK, from = 0, to = Math.PI * 2) {
  const r = dice(seed); g.fillStyle = colour;
  for (let i = 0; i < n; i++) {
    const a = from + (to - from) * (i + r() * 0.9) / n, k = near * (1 + r() * 0.45), b = (w * (0.35 + r())) / far;
    g.beginPath(); g.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); g.lineTo(x + Math.cos(a - b) * far, y + Math.sin(a - b) * far); g.lineTo(x + Math.cos(a + b) * far, y + Math.sin(a + b) * far); g.fill();
  }
}
