// Regenerates the location card pictures from the running game, always with the same framing:
//   node src/ui/art/capture.mjs <dev server port>
import { spawnSync } from 'node:child_process';

const SHOTS = [ // location, seconds into the seed 5 run, camera yaw,pitch,dist,fov
  ['hirafu', 9, '14,3,5,58'],
  ['furano', 16, '14,8,5.5,55'],
  ['rusutsu', 9, '14,3,5,58'],
  ['midnight', 10, '8,4,5,58'],
  ['tomamu', 5, '-5,4,6,46'],
  ['kurodake', 26, '-6,3,6,58'],
  ['teine', 14, '8,4,5,58'],
];
for (const [loc, sec, cam] of SHOTS) {
  const { status } = spawnSync('node', ['scripts/shot.mjs', '--port', process.argv[2] ?? '5173', '--loc', loc, '--sec', sec, '--cam', cam, '--w', 600, '--h', 800, '--out', `src/ui/art/${loc}.jpg`].map(String), { stdio: 'inherit' });
  if (status !== 0) { console.error(`${loc}: no picture taken, the old one is still there`); process.exitCode = 1; }
}
