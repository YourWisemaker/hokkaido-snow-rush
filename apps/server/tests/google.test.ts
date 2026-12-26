import { expect, test } from 'bun:test';
import { googleLogin } from '../src/google';

const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
const pair = () => crypto.subtle.generateKey(rsa, true, ['sign', 'verify']) as Promise<CryptoKeyPair>;
const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url');
const sign = async (key: CryptoKey, claims: object, head = { alg: 'RS256', kid: 'k' }) => {
  const text = `${b64(head)}.${b64(claims)}`;
  return `${text}.${Buffer.from(await crypto.subtle.sign(rsa.name, key, new TextEncoder().encode(text))).toString('base64url')}`;
};

test('only a login Google signed for this app, and not an old one', async () => {
  const google = await pair(), thief = await pair(), jwk = { ...await crypto.subtle.exportKey('jwk', google.publicKey), kid: 'k' };
  const whose = googleLogin('us', async () => [jwk], () => 1000_000), good = { iss: 'https://accounts.google.com', aud: 'us', exp: 2000, sub: '42' };
  expect(await whose(await sign(google.privateKey, good))).toBe('42');
  for (const bad of [{ ...good, aud: 'them' }, { ...good, iss: 'https://evil.example' }, { ...good, exp: 999 }, { ...good, sub: undefined }]) expect(await whose(await sign(google.privateKey, bad))).toBeNull();
  expect(await whose(await sign(thief.privateKey, good))).toBeNull();
  expect(await whose(await sign(google.privateKey, good, { alg: 'none', kid: 'k' }))).toBeNull();
  expect(await whose(`${b64({ alg: 'RS256', kid: 'k' })}.${b64({ ...good, sub: '43' })}.${(await sign(google.privateKey, good)).split('.')[2]}`)).toBeNull();
  for (const junk of ['', 'a.b.c', 'x']) expect(await whose(junk)).toBeNull();
  expect(await googleLogin('', async () => [jwk], () => 1000_000)(await sign(google.privateKey, { ...good, aud: '' }))).toBeNull();
});
