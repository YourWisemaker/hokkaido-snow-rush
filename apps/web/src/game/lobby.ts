import type { CameraRig } from '../render/camera';

export const PLACES = 6;
const GAP = 1.5, ROW = 3.2; // metres
const WIDE = [-0.5, 0.5, -1.5, 1.5, -2.5, 2.5]; // you and the first friend in the middle, the others outwards
const TALL = [0, 1, -1];
/** An upright phone shows two rows of three. */
export const isTall = (aspect: number): boolean => aspect < 0.8;

/** Where the i-th person stands, in metres from you. */
export function place(i: number, tall: boolean): { x: number; z: number } {
  if (tall) return { x: TALL[i % 3] * GAP, z: Math.floor(i / 3) * ROW };
  return { x: (WIDE[i] - WIDE[0]) * GAP, z: (0.5 - Math.abs(WIDE[i])) * 0.35 };
}

/** A camera in front of them that gets everybody in, whatever the shape of the window. face: which way they look, in the skier's yaw.
 *  The line has the valley behind it. Two rows look downhill, so that the second one stands higher and is seen. */
export function frameLobby(aspect: number): { photo: CameraRig['photo']; face: number } {
  const tall = isTall(aspect), fov = tall ? 30 : 42, high = tall ? Math.max(4.7 / aspect, 8.4) : Math.max(9.4 / aspect, 5.3); // high: metres to see
  return { face: tall ? 0 : Math.PI, photo: { yaw: tall ? Math.PI : 0, pitch: tall ? 0.34 : 0.06, fov, dist: high / 2 / Math.tan((fov * Math.PI) / 360), aim: tall ? { x: 0, y: -0.5, z: ROW / 2 } : { x: GAP / 2, y: 0.1, z: 0 } } };
}
