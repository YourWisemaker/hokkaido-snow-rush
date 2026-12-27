import * as THREE from 'three';
import type { LocationDef, LocationId } from '../../contracts';
import { clamp, lerp, noise2, smoothstep } from '@snow/sim/math';

/**
 * One lighting state. Colours are sRGB hex. `snow` is what sunlit snow on the open slope looks like; the key light is solved from it,
 * so snow stays white however the shadows are tinted. Angles are degrees, azimuth 0 = straight downhill, + = right.
 */
interface Mood { zenith: string; horizon: string; fog: string; fogSun: string; shadow: string; snow: string; az: number; el: number }
interface Day { night: number; start: Mood; later: Mood; cover: number; exposure: number }

/** Each location opens on `start` and eases to `later` over HOURS game hours, then holds: the sun never has to swap with the moon. */
const HOURS = 2;
const DAYS: Record<LocationId, Day> = {
  hirafu: {
    night: 0, cover: 0.12, exposure: 0.75, // groomed lines and tracks wash out any brighter
    start: { zenith: '#0f55ac', horizon: '#a9cdea', fog: '#b3cee8', fogSun: '#fff0da', shadow: '#87a3cf', snow: '#ffffff', az: 21, el: 11.5 },
    later: { zenith: '#1159b6', horizon: '#b2d4ee', fog: '#bcd5ec', fogSun: '#fff6e8', shadow: '#84a4d4', snow: '#ffffff', az: 24, el: 15 },
  },
  furano: {
    night: 0, cover: 0.62, exposure: 1,
    start: { zenith: '#648cbb', horizon: '#dae4ee', fog: '#cddaea', fogSun: '#fff3df', shadow: '#97b0d3', snow: '#ffffff', az: -17, el: 12 },
    later: { zenith: '#6485b2', horizon: '#e4dfda', fog: '#d3dae3', fogSun: '#ffe9cb', shadow: '#8fa6cc', snow: '#fffaf2', az: -21, el: 9.5 },
  },
  rusutsu: {
    night: 0, cover: 0.3, exposure: 1,
    start: { zenith: '#386cb6', horizon: '#f4dabb', fog: '#c6c0ca', fogSun: '#ffcf8f', shadow: '#7e86b2', snow: '#ffefe6', az: -15, el: 9 },
    later: { zenith: '#364e8c', horizon: '#f2b88c', fog: '#b3a0ac', fogSun: '#ffb276', shadow: '#666fa2', snow: '#ffe0c4', az: -17, el: 6.5 },
  },
  tomamu: {
    night: 0, cover: 0.4, exposure: 0.82,
    start: { zenith: '#2f74c6', horizon: '#c6dcf0', fog: '#c3d6ea', fogSun: '#fff4e2', shadow: '#8dabd6', snow: '#ffffff', az: -24, el: 17 },
    later: { zenith: '#3a7dcb', horizon: '#d2e2f0', fog: '#cbdbeb', fogSun: '#fff8ec', shadow: '#90afd9', snow: '#ffffff', az: -20, el: 20 },
  },
  kurodake: {
    night: 0, cover: 0.16, exposure: 0.8,
    start: { zenith: '#0a3f98', horizon: '#93bce4', fog: '#a3c1e2', fogSun: '#fff0d8', shadow: '#7c98c9', snow: '#ffffff', az: 20, el: 14 },
    later: { zenith: '#164488', horizon: '#c3cfdd', fog: '#a9bbd4', fogSun: '#ffe6c2', shadow: '#7389b8', snow: '#fff6ea', az: 24, el: 10 },
  },
  teine: { // no moon: the key light is the aurora, high enough to stay out of the picture and slanted enough to show the bumps
    night: 1, cover: 0.38, exposure: 1.05,
    start: { zenith: '#050c1c', horizon: '#1b3349', fog: '#192e45', fogSun: '#1f3a4c', shadow: '#1a2d48', snow: '#7093a3', az: 27, el: 36 },
    later: { zenith: '#040a18', horizon: '#172c41', fog: '#16283d', fogSun: '#1c3547', shadow: '#182943', snow: '#7093a3', az: 24, el: 38 },
  },
  midnight: {
    night: 1, cover: 0.3, exposure: 1,
    start: { zenith: '#060d22', horizon: '#1c3054', fog: '#1b2d4e', fogSun: '#435c84', shadow: '#1c2c4c', snow: '#6a82ac', az: -17, el: 10.5 },
    later: { zenith: '#050b1e', horizon: '#192b4d', fog: '#182947', fogSun: '#3e567d', shadow: '#1a2947', snow: '#6a82ac', az: -10, el: 13 },
  },
};

export interface Weather { snow: number; fog: number; wind: number; mist: number }

/** Weather `t` seconds into a run: starts at the location's base level, then drifts between clear and heavy around it. Pure. */
export function weatherAt(base: LocationDef['weather'], seed: number, t: number, out: Weather): Weather {
  const ease = smoothstep(10, 80, t);
  const swing = (b: number, n: number, up: number) => clamp(b + ease * (n > 0 ? n * up * (1 - b) : n * b * 1.1), 0, 1);
  const front = noise2(t / 95, 0.5, seed + 71); // one slow front drives everything, so snow, fog and wind arrive together
  const calm = 0.32 * (1 - base.snow); // a bluebird place shrugs off small fronts, so storms there are events
  out.snow = swing(base.snow, front > 0 ? Math.max(0, front - calm) * 2.1 : front * 1.5, 0.8);
  out.fog = swing(base.fog, front * 0.9 + noise2(t / 60, 3.5, seed + 72) * 0.5, 0.6);
  out.wind = swing(base.wind, front * 0.9 + noise2(t / 23, 6.5, seed + 73) * 0.45, 0.7);
  out.mist = ease * smoothstep(0.1, 0.6, noise2(t / 80, 9.5, seed + 74));
  return out;
}

const D2R = Math.PI / 180;
export function skyDir(azDeg: number, elDeg: number, out: THREE.Vector3): THREE.Vector3 {
  const c = Math.cos(elDeg * D2R);
  return out.set(Math.sin(azDeg * D2R) * c, Math.sin(elDeg * D2R), -Math.cos(azDeg * D2R) * c);
}

type ColorKey = 'zenith' | 'horizon' | 'fog' | 'fogSun' | 'shadow' | 'snow';
const COLOR_KEYS: ColorKey[] = ['zenith', 'horizon', 'fog', 'fogSun', 'shadow', 'snow'];
/** Light on a surface facing the sun, per unit of uSunColor: the key light's intensity over pi. The snow material counts on it. */
export const KEY = 4.5 / Math.PI;

/** The palette of a location at a moment of the run. Colours are parsed once so sampling allocates nothing. */
export function createTimeline(loc: LocationDef) {
  const day = DAYS[loc.id];
  const pair = COLOR_KEYS.map((k) => [k, new THREE.Color(day.start[k]), new THREE.Color(day.later[k])] as const);
  const now = {
    ...(Object.fromEntries(COLOR_KEYS.map((k) => [k, new THREE.Color()])) as Record<ColorKey, THREE.Color>),
    sun: new THREE.Color(), sunPower: 1, az: 0, el: 0, sunDir: new THREE.Vector3(),
  };
  const slope = new THREE.Vector3(0, 1, -loc.terrain.grade).normalize();
  return {
    day, now,
    /** One game hour is six real minutes. */
    sample(t: number) {
      const k = smoothstep(0, 1, t / 360 / HOURS), { start: a, later: b } = day;
      for (const [key, from, to] of pair) now[key].lerpColors(from, to, k);
      now.az = lerp(a.az, b.az, k); now.el = lerp(a.el, b.el, k);
      skyDir(now.az, now.el, now.sunDir);
      now.sun.copy(now.snow).sub(now.shadow).multiplyScalar(1 / (KEY * slope.dot(now.sunDir)));
      return now;
    },
  };
}
