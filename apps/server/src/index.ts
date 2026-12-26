import { createApp } from './app';

const origins = (process.env.ORIGINS ?? 'http://localhost:5173').split(',');
const app = createApp(origins).listen(Number(process.env.PORT ?? 3000));
console.log(`listening on ${app.server?.url}`);

// Render sends SIGTERM before it replaces the server.
process.on('SIGTERM', async () => { await app.stop(true); process.exit(0); });
