// Susukino Neon: a made-up neon sign for a winter night out in Sapporo. A bearded winter king lifts a cup of hot cocoa.
const NIGHT = '#0d1030', RED_ = '#ff3b4e', GOLD = '#ffc23d', ICE = '#7fe3ff', PINK_ = '#ff8fc4', WHITE = '#fff6e6', FACE = '#f6c7a0', FACE_SHADE = '#d98f74', BEARD = '#eef4ff', BEARD_SHADE = '#a9c3ea', FONT = '"Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif';

/** Lit glass: a wide glow, the coloured tube, a white core. `path` leaves the outline in g. */
function lit(path, colour, w) {
  g.lineCap = g.lineJoin = 'round';
  for (const [k, a, c] of [[5, 0.1, colour], [3, 0.2, colour], [1.7, 0.35, colour], [1, 1, colour], [0.32, 0.9, '#fff']]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w * k; path(); g.stroke(); }
  g.globalAlpha = 1;
}
const tube = (pts, colour, w = 7, closed = false) => lit(() => { trace(curve(pts, closed)); if (closed) g.closePath(); }, colour, w);
const ring = (x, y, r, colour, w = 7) => lit(() => { g.beginPath(); g.arc(x, y, r, 0, 7); }, colour, w);
function sign(text, x, y, size, colour, w = size * 0.05) {
  g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [k, a] of [[6, 0.12], [3.4, 0.22], [1.6, 0.9]]) { g.globalAlpha = a; g.strokeStyle = colour; g.lineJoin = 'round'; g.lineWidth = w * k; g.strokeText(text, x, y); }
  g.globalAlpha = 1; g.fillStyle = WHITE; g.fillText(text, x, y);
}
const bulb = (x, y, r, colour) => { for (const [k, a, c] of [[2.6, 0.18, colour], [1.5, 0.4, colour], [1, 1, colour], [0.5, 1, '#fff']]) { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fill(); } g.globalAlpha = 1; };
const both = (pts) => [...pts, ...pts.slice().reverse().filter(([x]) => x).map(([x, y, s]) => [-x, y, s])];
/** Breaks what is drawn inside a circle into small glazed tiles with dark grout between them. */
function mosaic(x, y, r, size) {
  const k = 2, x0 = (x - r) * k, y0 = (y - r) * k, n = 2 * r * k, step = size * k, cells = Math.ceil(n / step) + 2, pic = g.getImageData(x0, y0, n, n), d = pic.data, roll = dice(12); // k: the canvas is drawn at twice the size
  const seeds = Array.from({ length: cells * cells }, (_, i) => [((i % cells) - 1 + 0.15 + roll() * 0.7) * step, (Math.floor(i / cells) - 1 + 0.15 + roll() * 0.7) * step, 0.8 + roll() * 0.4]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (Math.hypot(i - n / 2, j - n / 2) > n / 2) continue;
    const cx = Math.floor(i / step) + 1, cy = Math.floor(j / step) + 1; let a = 1e9, b = 1e9, shine = 1;
    for (let v = cy - 1; v <= cy + 1; v++) for (let u = cx - 1; u <= cx + 1; u++) { const q = seeds[v * cells + u]; if (!q) continue; const e = Math.hypot(q[0] - i, q[1] - j); if (e < a) { b = a; a = e; shine = q[2]; } else if (e < b) b = e; }
    const o = (j * n + i) * 4, grout = Math.min(1, Math.max(0, (b - a - 1.5) / 3)) * 0.68 + 0.32;
    for (let c = 0; c < 3; c++) d[o + c] *= shine * grout;
  }
  g.putImageData(pic, x0, y0);
}

function king() {
  // Blue coat with a gold clasp, a scarf, the beard over it.
  form(both([[0, 90], [90, 96], [176, 138], [224, 250, 1], [0, 270, 1]]), '#2456c4', 8, () => fill([[60, 90, 1], [240, 90, 1], [240, 280, 1], [96, 280, 1]], '#173a8f'));
  form(both([[0, 84], [80, 72], [106, 104], [70, 138], [0, 146]]), RED_, 7);
  form(both([[0, -128], [66, -120], [98, -70], [102, 0], [84, 60], [0, 90]]), FACE, 7, () => fill([[52, -140, 1], [130, -140, 1], [130, 80, 1], [70, 60]], FACE_SHADE));
  form(both([[0, 34], [42, 22], [84, -20], [108, -46], [124, 6], [122, 74], [98, 132], [58, 176], [0, 206]]), BEARD, 8, () => {
    fill([[70, -60, 1], [140, -60, 1], [140, 200, 1], [10, 220, 1], [70, 120]], BEARD_SHADE);
    for (const s of [-1, 1]) for (const [x, y, l] of [[22, 70, 92], [50, 48, 100], [78, 20, 92], [100, 0, 74]]) pen([[s * x, y], [s * (x + 9), y + l * 0.5], [s * (x - 10), y + l]], 6, '#5b78b4');
  });
  for (const s of [-1, 1]) {
    form([[0, 26, 1], [s * 34, 10], [s * 76, 24], [s * 96, 4, 1], [s * 84, 48], [s * 44, 58], [s * 6, 44]], BEARD, 6); // moustache
    form([[s * 18, -58], [s * 44, -78], [s * 76, -62], [s * 72, -50], [s * 44, -60]], BEARD, 5);
    pen([[s * 28, -30], [s * 46, -42], [s * 66, -28]], 9, INK, 0.5); // eyes shut in a smile
    g.fillStyle = 'rgba(255,90,90,.55)'; g.beginPath(); g.ellipse(s * 62, -4, 19, 12, 0, 0, 7); g.fill();
  }
  form(both([[0, -34], [14, -10], [20, 8], [0, 20]]), '#f0a184', 6);
  pen([[-18, 62], [0, 72], [18, 62]], 8, '#8a2430', 0.5);
  // A crown of ice on a fur band.
  form([[-104, -104, 1], [-122, -196, 1], [-70, -152, 1], [-46, -226, 1], [0, -160, 1], [46, -226, 1], [70, -152, 1], [122, -196, 1], [104, -104, 1]], ICE, 8, () => { for (const x of [-96, -28, 28, 96]) fill([[x, -230, 1], [x + 30, -100, 1], [x, -100, 1]], '#3fa9e8'); });
  form(both([[0, -136], [100, -128], [116, -106], [100, -84], [0, -92]]), BEARD, 7);
  for (const [x, y] of [[-122, -198], [-46, -228], [46, -228], [122, -198]]) bulb(x, y, 10, GOLD);
  // The cup in a red mitten.
  form([[150, 210, 1], [172, 118], [206, 76], [246, 98], [250, 220, 1]], '#2456c4', 8);
  form([[162, 8], [238, 0], [242, 78], [206, 98], [166, 82]], WHITE, 8, () => { fill([[206, -10, 1], [260, -10, 1], [260, 110, 1], [214, 110, 1]], '#cbd8ee'); });
  form([[158, 6], [200, -8], [242, 2], [202, 18]], '#7a3f22', 6);
  form([[166, 66], [196, 44], [244, 48], [260, 74], [244, 108], [186, 112]], RED_, 7);
}

function draw() {
  g.fillStyle = NIGHT; g.fillRect(0, 0, 1024, 1024);
  piece(BACK, () => {
    const x = 352, y = 468;
    sign('すすきの', x, 100, 116, RED_);
    g.save(); g.beginPath(); g.arc(x, y, 262, 0, 7); g.clip();
    for (let i = 0; i < 24; i++) { g.fillStyle = ['#7d1230', '#35124f'][i % 2]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 300, i * Math.PI / 12, (i + 1.02) * Math.PI / 12); g.fill(); }
    put(x - 18, y + 44, 0.98, 0, king);
    g.restore(); mosaic(x, y, 262, 15);
    for (const [a, b] of [[164, 0], [204, 8]]) tube([[x + a, y + 14], [x + a + 12, y - 14 - b], [x + a - 6, y - 40 - b], [x + a + 10, y - 72 - b]], WHITE, 5);
    ring(x, y, 268, GOLD, 9); ring(x, y, 304, ICE, 5);
    for (let i = 0; i < 40; i++) bulb(x + 286 * Math.cos(i * Math.PI / 20), y + 286 * Math.sin(i * Math.PI / 20), 5.5, i % 2 ? GOLD : PINK_);
    sign('HOT COCOA', x, 838, 62, GOLD);
    tube([[130, 896], [574, 896]], PINK_, 6); sign('SAPPORO', x, 950, 52, ICE);
  });
  piece(SLEEVE, () => {
    for (const [y, c] of [[70, RED_], [100, GOLD], [130, ICE]]) tube([[-20, y], [340, y]], c, 8);
    crystal(160, 270, 92, ICE, { w: 0.17, kind: 1 }); crystal(160, 270, 90, '#fff', { w: 0.05, kind: 1 });
    for (let i = 0; i < 9; i++) bulb(20 + i * 35, 420, 7, i % 2 ? GOLD : PINK_);
  });
  piece(FRONT, () => {
    for (const [i, c] of [...'すすきの'].entries()) sign(c, 74, 96 + i * 82, 66, RED_);
    tube([[26, 48, 1], [122, 48, 1], [122, 386, 1], [26, 386, 1]], GOLD, 5, true);
    put(214, 130, 0.36, 0, () => { form([[-60, -40], [60, -40], [52, 60], [-52, 60]], WHITE, 10); tube([[60, -20], [100, -8], [92, 34], [56, 38]], WHITE, 11); for (const s of [-24, 24]) tube([[s, -60], [s + 12, -86], [s - 8, -112], [s + 8, -140]], PINK_, 9); });
    for (const [i, c] of [...'ココア'].entries()) sign(c, 214, 214 + i * 62, 46, GOLD);
    tube([[-20, 440], [340, 440]], ICE, 7); tube([[-20, 470], [340, 470]], PINK_, 7);
  });
}
