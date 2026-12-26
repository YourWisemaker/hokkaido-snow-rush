const KEYS = 'https://www.googleapis.com/oauth2/v3/certs';
const KEEP = 60 * 60_000; // ms

type Key = { kid?: string; kty?: string; n?: string; e?: string };
/** The account number behind a login, or null when Google did not sign it for this app. */
export type Whose = (token: string) => Promise<string | null>;

const read = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString());

export function googleLogin(client: string, fetchKeys = async (): Promise<Key[]> => (await (await fetch(KEYS, { signal: AbortSignal.timeout(5000) })).json() as { keys: Key[] }).keys, now: () => number = Date.now): Whose {
  let keys: Key[] = [], at = -Infinity;
  return async (token) => {
    try {
      const [head, body, seal] = token.split('.') as [string, string, string], { alg, kid } = read(head), claims = read(body);
      if (!client || alg !== 'RS256' || claims.aud !== client || !['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) || !(claims.exp * 1000 > now()) || !claims.sub) return null;
      if (now() - at > KEEP) { keys = await fetchKeys(); at = now(); }
      const jwk = keys.find((k) => k.kid === kid);
      if (!jwk) return null;
      const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, key = await crypto.subtle.importKey('jwk', jwk, rsa, false, ['verify']);
      return await crypto.subtle.verify(rsa, key, Buffer.from(seal, 'base64url'), new TextEncoder().encode(`${head}.${body}`)) ? String(claims.sub) : null;
    } catch { return null; }
  };
}
