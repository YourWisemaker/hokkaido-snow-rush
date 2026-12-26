// Huri, the red giant bird of Ainu stories, diving over a winter mountain with her wings spread across the back.
const DARK = '#1b1a22', FLAME = '#e2412b', DEEP = '#a31d22', SOOT = '#3a0f17', AMBER = '#f59a2c', SUN = '#f4e3c2', SNOW_ = '#f3f1ea', SHADE_ = '#8fa3c4', HORN_ = '#2a2024';

/** A feather from the origin towards -y. */
function plume(long, wide, colour, tip, w = 4) {
  const shape = [[0, 0], [-wide * 0.42, -long * 0.22], [-wide * 0.5, -long * 0.66], [-wide * 0.2, -long * 0.94], [0, -long, 1], [wide * 0.36, -long * 0.86], [wide * 0.5, -long * 0.6], [wide * 0.38, -long * 0.2]];
  form(shape, colour, w, () => {
    if (tip) fill([[-wide, -long * 0.72], [0, -long * 0.6], [wide, -long * 0.74], [wide, -long * 1.1, 1], [-wide, -long * 1.1, 1]], tip);
    for (let i = 1; i < 7; i++) for (const s of [-1, 1]) pen([[0, -long * (0.1 + i * 0.1)], [s * wide * 0.5, -long * (0.2 + i * 0.1)]], 1.6, 'rgba(20,8,14,.35)');
  });
  pen([[0, 0], [wide * 0.03, -long * 0.5], [0, -long * 0.93]], wide * 0.09, AMBER, 0.2);
}
/** One wing, spread to the right of the origin and raised. Drawn from the longest feathers to the shortest. */
function wing() {
  const bone = curve([[0, 0], [70, -62], [150, -96], [226, -170]]), at = (t) => bone[Math.min(bone.length - 1, Math.floor(t * (bone.length - 1)))];
  const fan = (n, from, to, long, wide, a0, a1, colour, tip, w) => { for (let i = 0; i < n; i++) { const t = from + ((to - from) * i) / (n - 1), [x, y] = at(t); put(x, y, 1, a0 + (a1 - a0) * (i / (n - 1)) ** 1.25, () => plume(long(i / (n - 1)), wide, colour, tip, w)); } };
  fan(10, 0.06, 0.62, (t) => 176 + 20 * t, 44, 2.95, 2.45, DEEP, SOOT);
  fan(9, 0.64, 1, (t) => 200 + 40 * Math.sin(t * 2.6), 40, 2.36, 0.22, DEEP, SOOT);
  fan(12, 0.03, 0.96, () => 112, 38, 2.95, 0.95, FLAME, null);
  fan(13, 0.02, 0.98, () => 70, 32, 2.9, 0.85, AMBER, null, 3);
  fan(14, 0, 1, () => 42, 27, 2.85, 0.75, FLAME, null, 3);
  pen([[-8, 8], [70, -66], [150, -100], [232, -178]], 26, DEEP, 0.4);
}
function bird() {
  for (const i of [-3, 3, -2, 2, -1, 1, 0]) put(i * 9, 118, 1, Math.PI + i * -0.17, () => plume(236 - Math.abs(i) * 14, 46, DEEP, SOOT));
  for (const i of [-2, 2, -1, 1, 0]) put(i * 11, 104, 1, Math.PI + i * -0.2, () => plume(106, 40, AMBER, null, 3));
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.translate(44, -34); wing(); g.restore(); }
  // Claws thrust forward.
  for (const s of [-1, 1]) {
    form([[s * 20, 80], [s * 74, 74], [s * 82, 124], [s * 60, 158], [s * 34, 140]], FLAME, 6);
    for (const [dx, dy] of [[-30, 44], [0, 56], [30, 42]]) { pen([[s * 60, 146], [s * 60 + dx * 0.7, 166 + dy * 0.4], [s * 60 + dx, 168 + dy * 0.7]], 17, AMBER, 0.3); pen([[s * 60 + dx * 0.95, 160 + dy * 0.7], [s * 60 + dx * 1.15, 176 + dy], [s * 60 + dx * 0.8, 192 + dy * 1.15]], 12, HORN_, 0.25); }
  }
  // Body, tiled with feathers from the tail up.
  form([[0, -96], [44, -70], [66, -10], [58, 66], [30, 122], [0, 138], [-30, 122], [-58, 66], [-66, -10], [-44, -70]], FLAME, 7);
  for (let r = 7; r >= 0; r--) { const n = [3, 4, 5, 5, 5, 4, 3, 2][r]; for (let i = 0; i < n; i++) put((i - (n - 1) / 2) * 25, -84 + r * 24, 1, Math.PI, () => plume(44, 31, r < 2 ? DEEP : r < 5 ? AMBER : FLAME, null, 2.6)); }
  // Head in profile, beak open in a scream.
  g.save(); g.translate(2, -14); g.scale(0.88, 0.88);
  for (const [a, l] of [[-1.72, 74], [-1.42, 88], [-1.12, 96], [-0.82, 90]]) put(-16, -138, 1, a, () => plume(l, 23, FLAME, SOOT, 3));
  form([[-34, -84], [-46, -126], [-30, -164], [6, -176], [38, -162], [46, -138], [36, -112], [40, -80], [0, -62]], FLAME, 7, () => { fill([[-60, -60, 1], [-60, -120], [-20, -104], [10, -60, 1]], DEEP); });
  form([[30, -166], [70, -168], [100, -146], [108, -106, 1], [88, -128], [60, -134], [38, -136]], AMBER, 6, () => fill([[74, -176, 1], [120, -176, 1], [120, -90, 1], [92, -128]], HORN_));
  form([[36, -128], [62, -122], [82, -100, 1], [54, -102], [34, -110]], AMBER, 5);
  form([[2, -148], [20, -156], [34, -146], [18, -138]], '#ffe58a', 4); g.fillStyle = INK; g.beginPath(); g.arc(20, -147, 4.6, 0, 7); g.fill();
  pen([[-10, -168], [14, -164], [44, -146]], 15, SOOT, 0.6); // a brow that slants down: she is angry
  g.restore();
}

function draw() {
  g.fillStyle = DARK; g.fillRect(0, 0, 1024, 1024);
  piece(BACK, () => {
    // The sun behind her, and the mountain below.
    g.fillStyle = SUN; g.beginPath(); g.arc(352, 420, 250, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(352, 420, 250, 0, 7); g.clip(); dots(90, 420, 620, 680, 12, (x, y) => (y - 420) / 420, FLAME); g.restore();
    const ridge = [[-20, 1040, 1], [-20, 846], [90, 800], [176, 724], [262, 640], [300, 618, 1], [352, 628], [404, 614, 1], [452, 652], [540, 742], [640, 806], [724, 838], [724, 1040, 1]];
    form(ridge, SNOW_, 7, () => {
      for (const p of [[[300, 610, 1], [330, 690], [300, 740], [350, 820], [310, 900], [360, 1040, 1], [150, 1040, 1], [230, 860], [250, 760]], [[404, 606, 1], [440, 700], [420, 760], [500, 860], [470, 940], [540, 1040, 1], [740, 1040, 1], [740, 800, 1], [560, 740]]]) fill(p, SHADE_);
      const r = dice(9); for (let i = 0; i < 26; i++) { const x = r() * 704, y = 930 + r() * 90; form([[x, y - 46 - r() * 20, 1], [x + 15, y - 8], [x + 4, y - 8, 1], [x + 20, y + 24, 1], [x - 20, y + 24, 1], [x - 4, y - 8, 1], [x - 15, y - 8]], '#22304a', 0); }
    });
    put(352, 424, 0.98, 0.05, bird);
    const r = dice(3); for (let i = 0; i < 60; i++) { g.fillStyle = SNOW_; g.globalAlpha = 0.5 + r() * 0.5; g.beginPath(); g.arc(r() * 704, r() * 1000, 1.5 + r() * 3.5, 0, 7); g.fill(); } g.globalAlpha = 1;
    for (const [x, y, a, l] of [[84, 700, 2.4, 70], [624, 660, -2.2, 80], [150, 880, 1.7, 60]]) put(x, y, 1, a, () => plume(l, 22, FLAME, SOOT, 3)); // feathers she lost
  });
  piece(SLEEVE, () => {
    for (let row = 6; row >= 0; row--) for (let i = -1; i < 7; i++) put(i * 56 + (row % 2) * 28, row * 52 - 30, 1, Math.PI, () => plume(132, 60, [FLAME, DEEP, AMBER][row % 3], row > 4 ? SOOT : null, 4));
  });
  piece(FRONT, () => {
    for (const s of [0, 1]) for (let i = 0; i < 5; i++) put(36 + s * 190 + i * 14, 210 - i * 26, 1, 0.5 + i * 0.16, () => plume(150 - i * 14, 30, i % 2 ? FLAME : DEEP, SOOT, 3));
    for (const [i, c] of [...'フリ'].entries()) for (const s of [0, 1]) { g.font = '900 60px "Hiragino Sans", sans-serif'; g.textAlign = 'center'; g.fillStyle = SUN; g.fillText(c, 76 + s * 168, 310 + i * 64); }
    for (let i = -1; i < 8; i++) put(i * 48, 440, 1, Math.PI, () => plume(110, 50, i % 2 ? DEEP : FLAME, SOOT, 4));
  });
}
