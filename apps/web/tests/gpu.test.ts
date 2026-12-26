import { expect, test } from 'vitest';
import { strongGpu } from '../src/game/gpu';

const angle = (s: string) => `ANGLE (Maker, ${s} (0x00002882) Direct3D11 vs_5_0 ps_5_0, D3D11)`;
test('auto quality is high from an RTX 4060 up', () => {
  for (const s of ['NVIDIA GeForce RTX 4060', 'NVIDIA GeForce RTX 4060 Laptop GPU', 'NVIDIA GeForce RTX 5090', 'NVIDIA GeForce RTX 3060 Ti', 'NVIDIA GeForce RTX 3070', 'NVIDIA GeForce RTX 2080 SUPER', 'AMD Radeon RX 7600', 'AMD Radeon RX 6700 XT', 'AMD Radeon RX 9070 XT', 'Intel(R) Arc(TM) B580 Graphics', 'ANGLE Metal Renderer: Apple M3 Max', 'ANGLE Metal Renderer: Apple M1 Ultra']) expect(strongGpu(angle(s)), s).toBe(true);
});
test('and low below it, or when the card is unknown', () => {
  for (const s of ['NVIDIA GeForce RTX 3060', 'NVIDIA GeForce RTX 4050 Laptop GPU', 'NVIDIA GeForce RTX 2070', 'NVIDIA GeForce GTX 1660 Ti', 'AMD Radeon RX 6600', 'AMD Radeon RX 580', 'AMD Radeon(TM) Graphics', 'Intel(R) Iris(R) Xe Graphics', 'ANGLE Metal Renderer: Apple M3', 'Apple GPU', '']) expect(strongGpu(angle(s)), s).toBe(false);
});
