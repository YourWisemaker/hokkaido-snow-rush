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
const app = createApp(origins, db && { save: saver(SUPABASE_URL!, SUPABASE_SECRET_KEY!), owner: owner(SUPABASE_URL!, SUPABASE_SECRET_KEY!), won: (id) => db('race_won', { p_id: id }) });
if (db) app.use(players(origins, db, googleLogin(GOOGLE_CLIENT))).use(chat(origins, db, app.roomOf));
app.listen(Number(process.env.PORT ?? 3000));
console.log(`listening on ${app.server?.url}, ${db ? 'with' : 'without'} a database`);

// Render sends SIGTERM before it replaces the server.
process.on('SIGTERM', async () => { await app.stop(true); process.exit(0); });
