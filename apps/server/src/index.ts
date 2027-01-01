import { createApp } from './app';
import { chat } from './chat';
import { rpc, seen } from './db';
import { GOOGLE_CLIENT, type Tally } from '@snow/sim/wire';
import { googleLogin } from './google';
import { players } from './players';
import { saver } from './save';
import { site } from './site';

const origins = (process.env.ORIGINS ?? 'https://hokkaido-snow-rush.biz.id,https://hokkaido-snow-rush.click,https://hokkaido-snow-rush.vercel.app,https://hokkaido-snow-rush.playertwo.cc,http://localhost:5173').split(','); // our own game and its dev server, unless told otherwise
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
const db = SUPABASE_URL && SUPABASE_SECRET_KEY ? rpc(SUPABASE_URL, SUPABASE_SECRET_KEY) : undefined; // without them races are played and forgotten
let talk: ReturnType<typeof chat> | undefined;
// Three reports, in a room or in the chat, silence somebody in both.
const report = async (by: string, about: string, text: string) => { const yes = await db!<boolean>('chat_report', { p_by: by, p_about: about, p_text: text }); if (yes) talk?.silence(about); return yes; };
const app = createApp(origins, db && { report, save: saver(SUPABASE_URL!, SUPABASE_SECRET_KEY!), owner: seen(db), pay: (id, btc) => db('race_paid', { p_id: id, p_btc: btc, p_win: false }), rank: async ({ account, btc, exp, win }) => (await db<(Tally & { btc: number; gain: number })[]>('race_ranked', { p_id: account, p_btc: btc, p_exp: exp, p_win: win }))[0]! });
if (db) { talk = chat(origins, db, app.roomOf, undefined, app.silence, app.racers); app.use(players(origins, db, googleLogin(GOOGLE_CLIENT), undefined, talk.online)).use(talk); }
if (process.env.SITE) app.use(site(process.env.SITE)); // only in the Docker image: online the game is on Vercel
app.listen(Number(process.env.PORT ?? 3000));
console.log(`listening on ${app.server?.url}, ${db ? 'with' : 'without'} a database`);

// Render sends SIGTERM before it replaces the server, Ctrl+C in Docker SIGINT.
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, async () => { await app.stop(true); process.exit(0); });
