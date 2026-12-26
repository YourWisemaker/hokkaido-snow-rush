// Nothing in here is stored or logged: the addresses are in memory only, for a minute or as long as a line is open.
// The numbers are high because many phones of one mobile network share an address.

export const NAME_IT = 10_000; // ms a new line has to say who it is

/** Who counts as one visitor: an address, or for IPv6 the network of one home. */
export function home(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [head = [], tail = []] = ip.split('::').map((s) => s.split(':').filter(Boolean));
  return [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail].slice(0, 4).join(':');
}

/** True as long as an address has asked no more than this often in the running minute. Without an address, so without Cloudflare, nobody is counted. */
export function pace(most: number, now: () => number = Date.now) {
  const asked = new Map<string, number>();
  let minute = 0;
  return (ip: string | null): boolean => {
    if (!ip) return true;
    const m = Math.floor(now() / 60_000), who = home(ip);
    if (m !== minute) { minute = m; asked.clear(); }
    const n = (asked.get(who) ?? 0) + 1;
    asked.set(who, n);
    return n <= most;
  };
}

/** The open lines of one route. each: how many from one address. talk: messages a second on one line. */
export function lines(each: number, talk: number, now: () => number = Date.now) {
  const all = new Map<string, { who: string | null; second: number; count: number }>();
  return {
    /** False when this address has enough of them. */
    open(id: string, ip: string | null): boolean {
      const who = ip && home(ip);
      if (who && [...all.values()].filter((l) => l.who === who).length >= each) return false;
      all.set(id, { who, second: 0, count: 0 });
      return true;
    },
    close: (id: string) => void all.delete(id),
    /** False when a line says too much. */
    says(id: string): boolean {
      const l = all.get(id), second = Math.floor(now() / 1000);
      if (!l) return false;
      if (l.second !== second) { l.second = second; l.count = 0; }
      return ++l.count <= talk;
    },
  };
}
