// Prints the bone matrices of every pose the layer test looks at. Called by skier_costume.py.
import { createServer } from 'vite';

const vite = await createServer({ root: new URL('../..', import.meta.url).pathname, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const { eachPose } = await vite.ssrLoadModule('/tests/poses.ts'), { BONES } = await vite.ssrLoadModule('/src/render/skier/model.ts'), poses = [];
eachPose((rig) => poses.push(Object.fromEntries(rig.skeleton.bones.map((b, i) => [BONES[i], b.matrixWorld.elements.map((e) => +e.toFixed(5))]))));
process.stdout.write(JSON.stringify(poses));
await vite.close();
