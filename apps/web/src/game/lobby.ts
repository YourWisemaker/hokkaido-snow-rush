import type { CameraRig } from '../render/camera';

export const PLACES = 6;
const GAP = 1.5; // metres
const WIDE = [-0.5, 0.5, -1.5, 1.5, -2.5, 2.5]; // you and the first friend in the middle, the others outwards
/** An upright phone. */
export const isTall = (aspect: number): boolean => aspect < 0.8;

/** How many places are in the picture. An upright phone shows one free place only, so that people stay large. */
export const placesFor = (people: number, aspect: number): number => (isTall(aspect) ? Math.min(PLACES, Math.max(2, people) + 1) : PLACES);

/** Where the i-th person stands, in metres from you. close: many people on a phone, shoulder to shoulder with every second one a step back. */
export function place(i: number, close = false): { x: number; z: number } {
  const x = WIDE[i] - WIDE[0], back = Math.abs(x) % 2;
  return close ? { x: x * 0.95, z: back && -0.6 } : { x: x * GAP, z: (0.5 - Math.abs(WIDE[i])) * 0.35 };
}
export const isClose = (places: number, aspect: number): boolean => isTall(aspect) && places > 4;

/** From one foot to the other, everybody in their own time. */
export const idle = (id: number, time: number): number => 0.07 * Math.sin(time * 0.9 + id * 2.1) + 0.03 * Math.sin(time * 2.3 + id);

/** A camera in front of them that gets every place in, whatever the shape of the window, with the valley behind. face: which way they look, in the skier's yaw. */
export function frameLobby(aspect: number, places = PLACES): { photo: CameraRig['photo']; face: number } {
  const at = Array.from({ length: places }, (_, i) => place(i, isClose(places, aspect)).x), left = Math.min(...at), right = Math.max(...at), fov = 42;
  const high = Math.max((right - left + 1.9) / aspect, 5.3); // metres to see
  // How far down the window the skis are. On a phone the chat and the buttons cover the rest, which is about as high as the phone is wide.
  const feet = isTall(aspect) ? Math.max(0.5, 1 - 0.86 * aspect) : 0;
  return { face: Math.PI, photo: { yaw: 0, pitch: 0.06, fov, dist: high / 2 / Math.tan((fov * Math.PI) / 360), aim: { x: (left + right) / 2, y: feet ? (feet - 0.5) * high - 0.86 : 0.1, z: 0 } } };
}
