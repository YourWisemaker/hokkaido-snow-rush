import { createApp } from './app';
import { chat } from './chat';
import { owner, rpc } from './db';
import { GOOGLE_CLIENT } from '@snow/sim/wire';
import { googleLogin } from './google';
import { players } from './players';
import { saver } from './save';

const origins = (process.env.ORIGINS ?? 'https://hokkaido-snow-rush.vercel.app,http://localhost:5173').split(','); // our own game and its dev server, unless told otherwise
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
const db = SUPABASE_URL && SUPABASE_SECRET_KEY ? rpc(SUPABASE_URL, SUPABASE_SECRET_KEY) : undefined; // without them races are played and forgotten
let talk: ReturnType<typeof chat> | undefined;
// Three reports, in a room or in the chat, silence somebody in both.
const report = async (by: string, about: string, text: string) => { const yes = await db!<boolean>('chat_report', { p_by: by, p_about: about, p_text: text }); if (yes) talk?.silence(about); return yes; };
const app = createApp(origins, db && { report, save: saver(SUPABASE_URL!, SUPABASE_SECRET_KEY!), owner: owner(SUPABASE_URL!, SUPABASE_SECRET_KEY!), pay: (id, btc, win) => db('race_paid', { p_id: id, p_btc: btc, p_win: win }) });
if (db) { talk = chat(origins, db, app.roomOf, undefined, app.silence); app.use(players(origins, db, googleLogin(GOOGLE_CLIENT))).use(talk); }
app.listen(Number(process.env.PORT ?? 3000));
console.log(`listening on ${app.server?.url}, ${db ? 'with' : 'without'} a database`);

// Render sends SIGTERM before it replaces the server.
process.on('SIGTERM', async () => { await app.stop(true); process.exit(0); });
