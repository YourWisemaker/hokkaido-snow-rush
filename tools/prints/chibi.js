// Snow Friends: a red fox, long-tailed tits and an ezo squirrel as stickers on blue.
const GROUND = '#3f86b8', LINE = '#3b2433', FOX = '#f08a3c', FOX_SHADE = '#c95f2c', CREAM = '#fff6ea', CREAM_SHADE = '#e3cfd2', SOCK = '#5a3440', RED = '#e64a3c', RED_SHADE = '#a82c3a', FUR = '#a57a62', FUR_SHADE = '#7d5449', PINK = 'rgba(255,120,130,.5)';

/** Draws `art` as a sticker: a white rim and a soft shadow under it. `art` fits in a circle of radius 190. */
function sticker(x, y, scale, turn, art) {
  const sheet = g, size = 800, layer = () => { const c = new OffscreenCanvas(size, size); g = c.getContext('2d'); return c; };
  const art1 = layer(); g.translate(400, 400); g.scale(2, 2); art();
  const rim = layer(); for (let i = 0; i < 40; i++) g.drawImage(art1, 15 * Math.cos(i * 0.157), 15 * Math.sin(i * 0.157)); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  const shade = layer(); g.drawImage(rim, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#275f8a'; g.fillRect(0, 0, size, size);
  g = sheet;
  put(x, y, scale / 2, turn, () => { g.drawImage(shade, -392, -386); g.drawImage(rim, -400, -400); g.drawImage(art1, -400, -400); });
}
const oval = (x, y, a, b, c, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); };
/** Big wet eye with a lash line and two lights. */
function eye(x, y, a, b, colour, side) {
  oval(x, y, a, b, LINE); oval(x, y + b * 0.18, a * 0.76, b * 0.72, colour); oval(x, y + b * 0.02, a * 0.5, b * 0.5, '#1d1018'); oval(x, y + b * 0.62, a * 0.5, b * 0.2, 'rgba(255,255,255,.4)');
  oval(x - a * 0.34, y - b * 0.42, a * 0.4, b * 0.3, '#fff'); oval(x + a * 0.4, y + b * 0.34, a * 0.18, b * 0.14, '#fff');
  if (side) pen([[x - side * a * 0.9, y - b * 0.55], [x, y - b * 1.12], [x + side * a * 1.1, y - b * 0.5], [x + side * a * 1.5, y - b * 0.6]], 5, LINE, 0.55);
}
const mouth = (x, y, w) => { pen([[x, y], [x - w * 0.4, y + w * 0.5], [x - w, y + w * 0.2]], 3.6, LINE); pen([[x, y], [x + w * 0.4, y + w * 0.5], [x + w, y + w * 0.2]], 3.6, LINE); };
function scarf(y, w, side) {
  form([[side * 14, y + 8], [side * 40, y + 14], [side * 50, y + 54, 1], [side * 22, y + 58, 1]], RED, 4, () => fill([[side * 14, y, 1], [side * 26, y + 60, 1], [side * 14, y + 70, 1], [0, y, 1]], RED_SHADE), LINE);
  form([[-w, y - 8], [0, y + 6], [w, y - 8], [w + 2, y + 12], [0, y + 27], [-w - 2, y + 12]], RED, 4.5, () => fill([[-w - 10, y + 10, 1], [0, y + 20], [w + 10, y + 6, 1], [w, y + 40, 1], [-w, y + 40, 1]], RED_SHADE), LINE);
}

function foxHead() {
  for (const s of [-1, 1]) form([[s * 88, -26, 1], [s * 98, -122, 1], [s * 58, -104], [s * 18, -66, 1]], FOX, 5, () => { fill([[s * 110, -130, 1], [s * 100, -88, 1], [s * 84, -84], [s * 66, -98, 1], [s * 60, -130, 1]], SOCK); fill([[s * 76, -34, 1], [s * 86, -84], [s * 60, -82], [s * 38, -50, 1]], CREAM_SHADE); }, LINE);
  form([[0, -76], [54, -66], [92, -30], [102, 10], [122, 36, 1], [96, 46], [100, 62, 1], [56, 74], [0, 84], [-56, 74], [-100, 62, 1], [-96, 46], [-122, 36, 1], [-102, 10], [-92, -30], [-54, -66]], FOX, 5, () => {
    fill([[60, -80, 1], [80, -20], [70, 40], [40, 90, 1], [130, 90, 1], [130, -40, 1]], FOX_SHADE);
    fill([[0, 14], [26, -6], [58, 6], [84, 24], [130, 34, 1], [110, 90, 1], [-110, 90, 1], [-130, 34, 1], [-84, 24], [-58, 6], [-26, -6]], CREAM); fill([[96, 30, 1], [70, 56], [30, 74], [0, 78, 1], [0, 95, 1], [130, 95, 1], [130, 30, 1]], CREAM_SHADE);
    for (const s of [-1, 1]) oval(s * 34, -34, 10, 7, CREAM, s * -0.4);
    oval(-68, 42, 17, 10, PINK); oval(68, 42, 17, 10, PINK);
  }, LINE);
  pen([[-14, -74], [-6, -58], [4, -46]], 4, LINE, 0.4); pen([[12, -74], [10, -62], [4, -52]], 4, LINE, 0.4);
  eye(-44, 14, 16, 22, '#8a4a2c', -1); eye(44, 14, 16, 22, '#8a4a2c', 1);
  fill([[-9, 34], [0, 31], [9, 34], [0, 43]], LINE); mouth(0, 43, 12);
}
function foxSitting() {
  form([[34, 120], [90, 142], [142, 110], [158, 40], [140, -34], [114, -70, 1], [104, -20], [92, 40], [56, 80]], FOX, 5, () => { fill([[170, -40, 1], [140, 60], [90, 120], [40, 130, 1], [60, 160, 1], [180, 140, 1]], FOX_SHADE); fill([[80, -10, 1], [100, 6], [116, -8], [130, 10], [160, 0, 1], [150, -90, 1], [90, -90, 1]], CREAM); }, LINE);
  form([[-44, 60], [-62, 116], [-54, 164], [0, 170], [54, 164], [62, 116], [44, 60]], FOX, 5, () => { fill([[20, 60, 1], [40, 110], [30, 180, 1], [80, 180, 1], [80, 60, 1]], FOX_SHADE); fill([[-34, 70, 1], [-30, 112], [-16, 104], [-8, 128, 1], [2, 110], [16, 126, 1], [22, 104], [34, 70, 1]], CREAM); }, LINE);
  for (const s of [-1, 1]) form([[s * 8, 130], [s * 34, 128], [s * 40, 160], [s * 30, 174], [s * 6, 172]], SOCK, 4.5, null, LINE);
  scarf(72, 50, -1); foxHead();
}
function foxAsleep() {
  form([[-126, 34], [-112, -36], [-40, -70], [50, -66], [118, -24], [132, 34], [90, 76], [0, 88], [-90, 78]], FOX, 5, () => { fill([[130, -40, 1], [100, 30], [20, 60], [-120, 56, 1], [-120, 110, 1], [160, 110, 1]], FOX_SHADE); }, LINE);
  form([[-6, 82], [70, 90], [132, 50], [120, -4], [96, -12, 1], [88, 24], [30, 40], [-30, 34], [-66, 46, 1], [-46, 72]], FOX, 5, () => { fill([[-90, 30, 1], [-24, 20, 1], [-34, 50], [-18, 64], [-28, 100, 1], [-90, 90, 1]], CREAM); fill([[0, 96, 1], [70, 74], [110, 30], [140, 0, 1], [150, 100, 1]], FOX_SHADE); }, LINE);
  put(-52, 2, 0.62, -0.12, () => {
    for (const s of [-1, 1]) form([[s * 88, -26, 1], [s * 98, -116, 1], [s * 20, -66, 1]], FOX, 7, () => fill([[s * 110, -130, 1], [s * 98, -84, 1], [s * 66, -92, 1], [s * 60, -130, 1]], SOCK), LINE);
    form([[0, -76], [54, -66], [96, -20], [118, 36, 1], [60, 70], [0, 84], [-60, 70], [-118, 36, 1], [-96, -20], [-54, -66]], FOX, 7, () => { fill([[0, 14], [58, 6], [130, 34, 1], [110, 90, 1], [-110, 90, 1], [-130, 34, 1], [-58, 6]], CREAM); oval(-66, 40, 18, 11, PINK); oval(66, 40, 18, 11, PINK); }, LINE);
    for (const s of [-1, 1]) pen([[s * 24, 8], [s * 44, 22], [s * 66, 8]], 8, LINE); fill([[-10, 32], [0, 29], [10, 32], [0, 43]], LINE); mouth(0, 43, 13);
  });
}
/** Shima-enaga, a snowball with a long tail. `wings` up when it flies. */
function tit(wings) {
  form([[40, 20, 1], [120, -66], [134, -96, 1], [146, -84, 1], [130, -40], [66, 50, 1]], LINE, 4, () => pen([[60, 26], [110, -34], [138, -84]], 7, '#fff'), LINE);
  if (wings) for (const s of [-1, 1]) form([[s * 56, 4, 1], [s * 100, -62], [s * 136, -70, 1], [s * 128, -36, 1], [s * 118, -10, 1], [s * 96, 14, 1], [s * 66, 30, 1]], '#8a6670', 5, () => { fill([[s * 56, 4, 1], [s * 90, -30], [s * 104, -10], [s * 66, 34, 1]], '#fff'); for (const [x, y] of [[128, -40], [116, -14]]) pen([[s * 82, y + 26], [s * x, y]], 4, LINE); }, LINE);
  form([[0, -78], [50, -64], [80, -18], [82, 28], [54, 68], [0, 80], [-54, 68], [-82, 28], [-80, -18], [-50, -64]], '#fff', 5, () => fill([[60, -70, 1], [62, 0], [30, 50], [-60, 60, 1], [-40, 100, 1], [110, 100, 1], [110, -60, 1]], '#cddcf0'), LINE);
  if (!wings) for (const s of [-1, 1]) form([[s * 74, -6, 1], [s * 88, 20], [s * 72, 60, 1], [s * 54, 40], [s * 58, 10]], '#8a6670', 4.5, () => fill([[s * 60, 10, 1], [s * 72, 30], [s * 60, 50, 1], [s * 40, 30, 1]], LINE), LINE);
  oval(-46, 10, 13, 8, PINK); oval(46, 10, 13, 8, PINK);
  for (const s of [-1, 1]) { oval(s * 28, -8, 9, 11, '#1d1018'); oval(s * 28 - 3, -12, 3.4, 3.8, '#fff'); }
  fill([[-7, -1], [0, -5], [7, -1], [0, 9, 1]], LINE);
  for (const s of [-1, 1]) pen([[s * 16, 76], [s * 18, 88], [s * 24, 94]], 5, LINE, 0.3);
}
function squirrel() {
  form([[24, 120], [84, 136], [128, 96], [126, 30], [150, -30], [132, -92], [88, -112], [58, -84, 1], [84, -54], [70, 10], [40, 60]], FUR, 5, () => { fill([[150, -100, 1], [112, -40], [100, 40], [60, 110], [30, 130, 1], [80, 160, 1], [170, 100, 1]], FUR_SHADE); pen([[96, -92], [112, -40], [92, 40], [70, 92]], 10, '#c9a48c', 0.3); }, LINE);
  form([[-40, 40], [-62, 100], [-50, 148], [0, 156], [50, 148], [62, 100], [40, 40]], FUR, 5, () => { fill([[-30, 60], [-40, 110], [-26, 160, 1], [26, 160, 1], [40, 110], [30, 60]], CREAM); fill([[40, 60, 1], [50, 110], [36, 160, 1], [80, 160, 1], [80, 60, 1]], FUR_SHADE); }, LINE);
  for (const s of [-1, 1]) {
    form([[s * 66, -34, 1], [s * 74, -78], [s * 86, -124, 1], [s * 66, -106], [s * 50, -110, 1], [s * 30, -86], [s * 18, -62, 1]], FUR, 5, () => { fill([[s * 58, -40, 1], [s * 60, -78], [s * 44, -78], [s * 34, -54, 1]], CREAM_SHADE); fill([[s * 110, -140, 1], [s * 84, -92, 1], [s * 66, -96], [s * 50, -100, 1], [s * 40, -140, 1]], FUR_SHADE); }, LINE);
    form([[s * 12, 142], [s * 50, 136], [s * 58, 156], [s * 14, 162]], FUR_SHADE, 4.5, null, LINE);
  }
  form([[0, -72], [54, -58], [86, -10], [84, 30], [50, 62], [0, 70], [-50, 62], [-84, 30], [-86, -10], [-54, -58]], FUR, 5, () => { fill([[60, -70, 1], [64, 0], [40, 80, 1], [110, 80, 1], [110, -60, 1]], FUR_SHADE); fill([[0, 14], [40, 16], [72, 34], [60, 80, 1], [-60, 80, 1], [-72, 34], [-40, 16]], CREAM); oval(-58, 30, 15, 9, PINK); oval(58, 30, 15, 9, PINK); }, LINE);
  eye(-38, 4, 16, 21, '#4a2c30', -1); eye(38, 4, 16, 21, '#4a2c30', 1);
  fill([[-7, 22], [0, 20], [7, 22], [0, 29]], LINE); mouth(0, 29, 9);
  // Acorn held in both paws.
  form([[-22, 84], [0, 78], [22, 84], [18, 112], [0, 128, 1], [-18, 112]], '#d99a4e', 4.5, () => fill([[8, 70, 1], [12, 110], [0, 130, 1], [40, 130, 1], [40, 70, 1]], '#a86a34'), LINE); form([[-27, 88], [-20, 72], [0, 66], [20, 72], [27, 88], [0, 94]], FUR_SHADE, 4.5, null, LINE);
  for (const s of [-1, 1]) form([[s * 46, 76], [s * 26, 88], [s * 14, 102], [s * 26, 112], [s * 50, 104]], FUR, 4.5, null, LINE);
}

function draw() {
  g.fillStyle = GROUND; g.fillRect(0, 0, 1024, 1024);
  const r = dice(11), snow = (w, h, n) => { for (let i = 0; i < n; i++) { const k = 2 + r() * 5; oval(r() * w, r() * h, k, k, r() > 0.3 ? '#cfe8f7' : '#ffd9a0'); } };
  const flake = (x, y, k, kind) => crystal(x, y, k, '#cfe8f7', { kind, turn: x, w: 0.13 });
  piece(BACK, (w, h) => {
    snow(w, h, 110);
    for (const [x, y, k, kind] of [[96, 300, 40, 0], [430, 262, 30, 1], [630, 520, 34, 2], [64, 610, 30, 1], [500, 930, 34, 0], [250, 300, 24, 2], [640, 740, 26, 0], [330, 190, 34, 0], [60, 960, 30, 2]]) flake(x, y, k, kind);
    sticker(148, 456, 0.8, -0.2, () => tit(true));
    sticker(562, 372, 0.72, 0.16, () => tit(false));
    sticker(388, 660, 1.42, 0, foxSitting);
    sticker(376, 460, 0.7, 0.05, () => tit(false));
    sticker(150, 790, 1.05, -0.08, squirrel);
    sticker(596, 876, 0.66, 0.1, foxAsleep);
    sticker(110, 160, 0.7, 0.2, foxAsleep); sticker(590, 140, 0.7, -0.1, squirrel);
  });
  piece(SLEEVE, (w, h) => {
    snow(w, h, 60);
    for (const [x, y, k, kind] of [[50, 60, 30, 0], [276, 210, 34, 1], [44, 318, 28, 2], [180, 456, 26, 0]]) flake(x, y, k, kind);
    sticker(180, 96, 0.62, 0.1, () => tit(false)); sticker(110, 226, 0.62, -0.12, foxSitting); sticker(244, 330, 0.56, 0.1, squirrel); sticker(96, 410, 0.52, -0.1, () => tit(true)); sticker(300, 440, 0.4, 0.2, () => tit(false)); sticker(20, 140, 0.4, 0.2, squirrel);
  });
  piece(FRONT, (w, h) => {
    snow(w, h, 60);
    for (const [x, y, k, kind] of [[40, 60, 24, 0], [264, 232, 28, 1], [50, 262, 24, 2], [120, 420, 28, 1], [280, 470, 24, 0], [216, 60, 20, 2]]) flake(x, y, k, kind);
    sticker(222, 128, 0.5, 0.06, foxHead); sticker(96, 136, 0.5, -0.1, () => tit(false)); sticker(88, 340, 0.48, -0.08, squirrel); sticker(236, 370, 0.46, 0.1, foxAsleep); sticker(80, 492, 0.42, 0.1, () => tit(true)); sticker(210, 498, 0.4, -0.1, () => tit(false));
  });
}
