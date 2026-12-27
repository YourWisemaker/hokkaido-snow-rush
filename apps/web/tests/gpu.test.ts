import { expect, test } from 'vitest';
import { isSoftware, strongGpu } from '../src/game/gpu';

const angle = (s: string) => `ANGLE (Maker, ${s} (0x00002882) Direct3D11 vs_5_0 ps_5_0, D3D11)`;
test('auto quality is high from an RTX 4060 up', () => {
  for (const s of ['NVIDIA GeForce RTX 4060', 'NVIDIA GeForce RTX 4060 Laptop GPU', 'NVIDIA GeForce RTX 5090', 'NVIDIA GeForce RTX 3060 Ti', 'NVIDIA GeForce RTX 3070', 'NVIDIA GeForce RTX 2080 SUPER', 'AMD Radeon RX 7600', 'AMD Radeon RX 6700 XT', 'AMD Radeon RX 9070 XT', 'Intel(R) Arc(TM) B580 Graphics', 'ANGLE Metal Renderer: Apple M3 Max', 'ANGLE Metal Renderer: Apple M1 Ultra']) expect(strongGpu(angle(s)), s).toBe(true);
});
test('and low below it, or when the card is unknown', () => {
  for (const s of ['NVIDIA GeForce RTX 3060', 'NVIDIA GeForce RTX 4050 Laptop GPU', 'NVIDIA GeForce RTX 2070', 'NVIDIA GeForce GTX 1660 Ti', 'AMD Radeon RX 6600', 'AMD Radeon RX 580', 'AMD Radeon(TM) Graphics', 'Intel(R) Iris(R) Xe Graphics', 'ANGLE Metal Renderer: Apple M3', 'Apple GPU', '']) expect(strongGpu(angle(s)), s).toBe(false);
});
test('a processor that draws by itself is told from a card', () => {
  for (const s of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 19.1.1, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)', 'Apple Software Renderer']) expect(isSoftware(s), s).toBe(true);
  for (const s of [angle('NVIDIA GeForce GTX 1050'), angle('Intel(R) UHD Graphics 620'), 'Mesa Intel(R) UHD Graphics', 'ANGLE Metal Renderer: Apple M1', 'Apple GPU', 'Adreno (TM) 650', 'Mali-G78', '']) expect(isSoftware(s), s).toBe(false);
});
