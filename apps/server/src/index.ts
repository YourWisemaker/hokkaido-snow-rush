import { createApp } from './app';
import { saver } from './save';

const origins = (process.env.ORIGINS ?? 'http://localhost:5173').split(',');
const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
const save = SUPABASE_URL && SUPABASE_SECRET_KEY ? saver(SUPABASE_URL, SUPABASE_SECRET_KEY) : undefined; // without them races are played and forgotten
const app = createApp(origins, save).listen(Number(process.env.PORT ?? 3000));
console.log(`listening on ${app.server?.url}, ${save ? 'saves races' : 'saves nothing'}`);

// Render sends SIGTERM before it replaces the server.
process.on('SIGTERM', async () => { await app.stop(true); process.exit(0); });
