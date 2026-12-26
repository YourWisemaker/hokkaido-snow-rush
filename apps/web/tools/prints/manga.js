// Manga Page: three panels of a ski chase in black ink, one red.
const PAPER = '#f4f2ec', RED = '#e8372c';
const poly = (pts) => pts.map(([x, y]) => [x, y, 1]);

/** One panel: what `draw` puts inside, then a heavy frame. */
function panel(corners, draw, ground = PAPER) {
  const p = poly(corners);
  fill(p, ground); inside(p, draw);
  trace(p); g.closePath(); g.lineWidth = 8; g.lineJoin = 'miter'; g.strokeStyle = INK; g.stroke();
}

// Sound effects are drawn, not typed. Each stroke: points in a 100 unit box, width at its start and end.
const KANA = {
  za: [[[2, 36], [96, 28], 20, 14], [[28, 6], [31, 66], 20, 9], [[70, 0], [68, 48], [36, 100], 21, 5], [[80, -12], [89, 4], 9, 13], [[97, -18], [106, -2], 9, 13]],
  tsu: [[[6, 42], [18, 64], 11, 17], [[36, 34], [47, 56], 11, 17], [[92, 26], [80, 66], [34, 98], 21, 4]],
  shi: [[[10, 10], [34, 24], 11, 19], [[2, 40], [26, 54], 11, 19], [[6, 98], [58, 78], [98, 20], 24, 5]],
  yu: [[[18, 44], [68, 40], [62, 88], 15, 15], [[2, 90], [98, 86], 17, 13]],
};
/** Writes `kana` as [name, x, y, size, turn] with a paper rim and an ink edge. */
function shout(kana, colour, edge = 9, rim = 8) {
  for (const [extra, c] of [[edge + rim, PAPER], [edge, INK], [0, colour]]) for (const [name, x, y, size, turn = 0] of kana) put(x, y, size / 100, turn, () => {
    for (const s of KANA[name]) {
      const pts = s.slice(0, -2), [a, b] = s.slice(-2), e = (extra * 2 * 100) / size;
      const line = curve(pts), n = line.length, dir = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; }, s0 = dir(line[2], line[0]), s1 = dir(line[n - 3], line[n - 1]), o = e / 2;
      trace(ribbon([[line[0][0] + s0[0] * o, line[0][1] + s0[1] * o], ...line, [line[n - 1][0] + s1[0] * o, line[n - 1][1] + s1[1] * o]], (t) => a + (b - a) * t + e)); g.closePath(); g.fillStyle = c; g.fill();
    }
  });
}
/** A burst of thrown snow: round lobes along a curve, each with a crescent of shade. */
function spray(lobes) {
  for (const [x, y, r] of lobes) { g.fillStyle = INK; g.beginPath(); g.arc(x, y, r + 4, 0, 7); g.fill(); }
  for (const [x, y, r] of lobes) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  for (const [x, y, r] of lobes) if (r > 10) { g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x - r * 0.3, y - r * 0.34, r * 1.02, 0, 7, true); g.clip('evenodd'); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); dots(x - r, y - r, x + r, y + r, 6, () => 0.62); g.restore(); }
}

/** A racer laid far over in a turn. Feet near the origin, about 100 units tall. */
function racer() {
  for (const [dx, dy] of [[0, 0], [12, 9]]) form([[-78 + dx, 22 + dy, 1], [-70 + dx, 14 + dy], [40 + dx, -2 + dy], [66 + dx, -14 + dy], [72 + dx, -13 + dy, 1], [48 + dx, 4 + dy], [-66 + dx, 24 + dy, 1]], INK, 0);
  const limb = (pts, a, b, c) => { const l = curve(pts); trace(ribbon(l, (t) => a + (b - a) * t + 5)); g.closePath(); g.fillStyle = INK; g.fill(); if (c) { trace(ribbon(l, (t) => a + (b - a) * t)); g.closePath(); g.fillStyle = c; g.fill(); } };
  pen([[-30, -62], [-62, -40], [-104, -30]], 4); pen([[62, -52], [40, -20], [10, 20]], 4);
  limb([[34, -52], [52, -40], [64, -54]], 13, 8, RED);
  limb([[4, -34], [30, -28], [12, -2]], 19, 11); limb([[-4, -38], [14, -24], [-6, 4]], 20, 12);
  limb([[-6, -36], [10, -58], [32, -72]], 26, 30, RED);
  limb([[24, -70], [0, -72], [-26, -62]], 14, 9, RED);
  form([[30, -92], [44, -104], [58, -98], [62, -84], [54, -74], [38, -76]], PAPER, 3); form([[28, -92], [36, -108], [54, -108], [64, -94, 1], [46, -94], [30, -82, 1]], INK, 0);
  form([[48, -94, 1], [64, -92, 1], [63, -83, 1], [48, -84, 1]], INK, 0); pen([[52, -91], [58, -91], [61, -90]], 2.5, PAPER);
  pen([[-2, -44], [10, -58], [26, -64]], 3);
}

/** Extreme close-up of a grinning skier: beanie, mountain in the goggles. About 440 wide, 380 high, origin between the lenses. */
function rival() {
  const face = [[-196, -150, 1], [-200, -20], [-184, 70], [-140, 150], [-66, 214], [0, 232], [66, 214], [140, 150], [184, 70], [200, -20], [196, -150, 1]];
  form(face, '#fff', 9, () => {
    dots(-210, -160, 210, 240, 9, (x, y) => (x > 118 - 26 * Math.sin((y + 60) / 60) ? 0.62 : y < -84 ? 0.5 : 0));
    fill([[210, -10, 1], [172, 60], [140, 120], [70, 190], [20, 240, 1], [220, 240, 1]], INK);
    for (let i = 0; i < 7; i++) pen([[-190 + i * 9, 66 + i * 7], [-164 + i * 9, 92 + i * 9], [-150 + i * 9, 122 + i * 10]], 5, INK, 0.3);
  });
  // Goggles: strap, heavy frame, red lens with the mountain in it.
  fill(poly([[-214, -62], [-150, -74], [-150, 10], [-210, 4]]), INK); fill(poly([[214, -62], [150, -74], [150, 10], [210, 4]]), INK);
  for (const s of [-1, 1]) for (const y of [-44, -18]) pen([[s * 208, y], [s * 184, y - 3], [s * 160, y - 4]], 6, PAPER);
  const frame = [[-176, -30], [-160, -88], [-84, -112], [0, -106], [84, -112], [160, -88], [176, -30], [152, 40], [92, 62], [40, 46], [0, 6], [-40, 46], [-92, 62], [-152, 40]];
  form(frame, PAPER, 11); const lens = frame.map(([x, y]) => [x * 0.88, -26 + (y + 26) * 0.8]);
  form(lens, RED, 9, () => {
    fill(poly([[-190, 40], [-104, -52], [-90, -66], [-66, -66], [-52, -52], [-4, 10], [-40, 60], [-150, 60]]), PAPER); fill(poly([[-74, -68], [-86, -40], [-66, -22], [-76, 2], [-52, 60], [-20, 60], [0, 14], [-50, -54]]), INK);
    fill([[-170, 34, 1], [-90, 24], [40, 30], [170, 4, 1], [170, 80, 1], [-170, 80, 1]], PAPER);
    put(92, 12, 0.62, -0.2, racer);
    for (const x of [-128, 52]) fill(poly([[x, -130], [x + 26, -130], [x - 20, 60], [x - 46, 60]]), 'rgba(255,255,255,.8)');
  });
  // Nose.
  pen([[-10, 66], [-20, 92], [4, 98]], 7, INK, 0.6);
  // A crooked, closed smile.
  pen([[-52, 140], [-8, 150], [44, 142], [88, 112]], 11, INK, 0.62); pen([[82, 98], [98, 112], [94, 128]], 7); pen([[-18, 174], [8, 179], [34, 172]], 6);
  // Beanie pulled low, hair pushed out under it.
  for (const [x, y, tx, ty, w] of [[-190, -120, -232, 30, 44], [-168, -116, -196, 72, 40], [186, -120, 236, 20, 44], [160, -116, 198, 66, 38], [-120, -116, -146, -50, 46], [-70, -116, -60, -56, 48], [-10, -116, -34, -62, 40], [50, -116, 66, -52, 50], [110, -116, 132, -56, 44]]) fill([[x - w / 2, y, 1], [x - w * 0.42 + (tx - x) * 0.4, (y + ty) / 2], [tx, ty, 1], [x + w * 0.42 + (tx - x) * 0.5, (y + ty) / 2], [x + w / 2, y, 1]], INK);
  form([[-214, -108, 1], [-206, -170, 1], [0, -192], [206, -170, 1], [214, -108, 1], [0, -132]], PAPER, 9, () => { for (let i = 0; i < 25; i++) pen([[-208 + i * 17.4, -196], [-212 + i * 17.7, -100]], 5, INK); });
  fill([[-206, -174, 1], [0, -196], [206, -174, 1], [200, -300, 1], [-200, -300, 1]], INK);
}

function draw() {
  g.fillStyle = PAPER; g.fillRect(0, 0, 1024, 1024);
  piece(BACK, () => {
    panel([[-20, -20], [724, -20], [724, 214], [-20, 190]], () => { dots(0, 0, 704, 220, 11, (x, y) => 0.25 + y / 420); });
    panel([[-20, 208], [724, 232], [724, 404], [-20, 470]], () => {
      dots(0, 200, 704, 420, 10, (x, y) => Math.max(0, 0.95 - (y - 200) / 190));
      form(poly([[40, 480], [180, 330], [246, 262], [262, 256], [286, 256], [302, 264], [380, 330], [560, 480]]), '#fff', 5, () => {
        fill(poly([[276, 250], [262, 300], [290, 340], [272, 372], [320, 420], [300, 500], [600, 500], [300, 250]]), INK);
        for (const p of [[[236, 280], [196, 340], [120, 420]], [[250, 300], [230, 350], [180, 430]]]) pen(p, 6, INK, 0.3);
      });
      form([[-20, 478, 1], [-20, 440], [120, 424], [300, 432], [480, 408], [724, 350], [724, 480, 1]], '#fff', 5);
      rays(560, 330, 170, 760, 26, 7, 3, INK, 2.75, 3.5);
      put(520, 398, 1.18, -0.1, racer);
      spray([[402, 420, 16], [424, 404, 22], [380, 410, 11], [444, 426, 18], [364, 392, 7], [396, 386, 8], [470, 430, 12]]);
    });
    panel([[-20, 488], [724, 420], [724, 836], [-20, 800]], () => {
      rays(270, 640, 200, 900, 96, 11, 8);
      put(262, 640, 1.04, 0.07, rival);
      shout([['za', 446, 508, 170, -0.12], ['tsu', 540, 690, 92, -0.1]], RED, 8, 8);
    });
    panel([[-20, 818], [724, 854], [724, 1040], [-20, 1040]], () => {
      g.fillStyle = INK; g.fillRect(-20, 800, 760, 240);
      const r = dice(5); for (let i = 0; i < 60; i++) { const y = 820 + r() * 200, x = r() * 700, l = 60 + r() * 260; pen([[x - l, y + l * 0.05], [x, y], [x + l, y - l * 0.05]], 2 + r() * 6, PAPER, 0.8); }
      shout([['shi', 96, 850, 104, -0.08], ['yu', 214, 866, 78, -0.05], ['tsu', 306, 862, 74, -0.04]], PAPER, 8, 0);
      form([[420, 956, 1], [640, 884], [690, 858], [712, 864], [690, 886], [430, 980, 1]], RED, 6); 
      spray([[430, 966, 26], [396, 950, 16], [466, 984, 20], [404, 984, 20], [376, 972, 9]]);
    });
  });
  piece(SLEEVE, (w, h) => {
    panel([[-20, -20], [340, -20], [340, 170], [-20, 130]], () => { rays(160, 60, 40, 420, 60, 9, 4); shout([['za', 104, 16, 104, -0.1], ['tsu', 206, 60, 62, -0.1]], RED, 6, 6); });
    panel([[-20, 146], [340, 186], [340, 330], [-20, 360]], () => { dots(0, 140, 320, 360, 11, (x, y) => (y - 140) / 260); crystal(166, 254, 74, INK, { w: 0.2, kind: 1 }); crystal(166, 254, 72, '#fff', { w: 0.1, kind: 1 }); });
    panel([[-20, 376], [340, 346], [340, 500], [-20, 500]], () => { const r = dice(7); for (let i = 0; i < 34; i++) { const y = 340 + r() * 160, x = r() * 320; pen([[x - 160, y + 6], [x, y], [x + 160, y - 6]], 2 + r() * 6, PAPER, 0.8); } }, INK);
  });
  piece(FRONT, () => {
    panel([[-20, -20], [146, -20], [146, 226], [-20, 250]], () => { dots(0, 0, 160, 250, 11, (x, y) => 1 - y / 230); crystal(84, 150, 44, INK, { w: 0.22, kind: 2 }); crystal(84, 150, 42, '#fff', { w: 0.1, kind: 2 }); });
    panel([[172, -20], [340, -20], [340, 210], [172, 236]], () => { rays(236, 150, 34, 320, 46, 9, 6); put(238, 150, 1, 0, () => { shout([['za', -44, -40, 72, -0.1], ['tsu', 22, 0, 44, -0.1]], RED, 5, 6); }); });
    panel([[-20, 268], [146, 244], [146, 420], [-20, 400]], () => { rays(20, 330, 20, 300, 40, 8, 9, PAPER); }, INK);
    panel([[172, 254], [340, 228], [340, 440], [172, 424]], () => { dots(170, 220, 330, 450, 11, (x, y) => (y - 220) / 240); shout([['shi', 196, 262, 60, -0.1], ['yu', 250, 320, 44], ['tsu', 206, 360, 44]], '#fff', 6, 0); });
    panel([[-20, 418], [146, 438], [146, 560], [-20, 560]], () => dots(0, 410, 160, 560, 12, () => 0.55));
    panel([[172, 442], [340, 458], [340, 560], [172, 560]], () => { rays(250, 640, 90, 300, 40, 7, 3); });
  });
}
