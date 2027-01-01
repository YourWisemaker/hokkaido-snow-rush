import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
const open = async (hash: string, kept: string | null) => {
  vi.stubGlobal('location', { hash, pathname: '/', search: '' });
  vi.stubGlobal('history', { replaceState: () => {} });
  vi.stubGlobal('localStorage', { getItem: () => kept, removeItem: () => {} });
  return import('../src/net/google');
};

it('takes a login only with our own state, and hands it out once', async () => {
  const g = await open('#state=a&id_token=t', 'a');
  expect([g.cameBack, g.takeLogin(), g.takeLogin()]).toEqual([true, 't', undefined]);
});

it.each([['another browser', '#state=a&id_token=t', null], ['a slipped in link', '#state=evil&id_token=t', 'a'], ['cancelled at Google', '#state=a&error=access_denied', 'a']])('says so when no login arrives: %s', async (_, hash, kept) => {
  const g = await open(hash, kept);
  expect([g.cameBack, g.takeLogin()]).toEqual([true, null]);
});

it('stays quiet on a normal visit', async () => {
  const g = await open('', null);
  expect([g.cameBack, g.takeLogin()]).toEqual([false, undefined]);
});

it('puts the invitation to a room back into the address, only with our own state', async () => {
  for (const [kept, times] of [['a.ABC234', 2], ['b', 1]] as const) {
    vi.resetModules();
    const put = vi.fn();
    vi.stubGlobal('location', { hash: '#state=a.ABC234&id_token=t', pathname: '/', search: '' });
    vi.stubGlobal('history', { replaceState: put });
    vi.stubGlobal('localStorage', { getItem: () => kept, removeItem: () => {} });
    await import('../src/net/google');
    expect(put).toHaveBeenCalledTimes(times);
    if (times === 2) expect(put).toHaveBeenLastCalledWith(null, '', '/?room=ABC234');
  }
});

it('on PlayerTwo takes the login only from its own window, its own page and with its own state', async () => {
  const HOME = 'https://hokkaido-snow-rush.biz.id', win = {}, open = vi.fn((_: string) => win as object | null);
  let hear = (_: unknown) => {};
  vi.stubGlobal('PlayerTwo', {});
  vi.stubGlobal('location', { hash: '', pathname: '/', search: '' });
  vi.stubGlobal('open', open); vi.stubGlobal('window', { open });
  vi.stubGlobal('addEventListener', (_: string, f: typeof hear) => { hear = f; }); vi.stubGlobal('removeEventListener', () => {});
  const g = await import('../src/net/google');
  g.askGoogle();
  const ask = new URL(open.mock.calls[0]![0]).searchParams, good = { origin: HOME, source: win, data: { state: ask.get('state'), login: 't' } };
  expect(ask.get('redirect_uri')).toBe(`${HOME}/login.html`);
  for (const bad of [{ ...good, origin: 'https://evil.example' }, { ...good, source: {} }, { ...good, data: { state: 'x', login: 't' } }]) { hear(bad); expect(g.takeLogin()).toBeUndefined(); }
  hear(good);
  expect([g.takeLogin(), g.takeLogin()]).toEqual(['t', undefined]);
  open.mockReturnValue(null); // the browser blocked the window
  g.askGoogle();
  expect(g.takeLogin()).toBeNull();
});
