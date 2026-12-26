import {createApp} from './app.js';
import {fromEnv} from './config.js';

let app;
try { app = createApp(fromEnv()); }
catch (e) { console.error(e.message); process.exit(1); }
const {server, config} = app;
if (config.smtpUrl && !config.publicUrl) console.warn('SMTP_URL is ignored until PUBLIC_URL is set, because mails need a full address to link to.');

server.on('error', e => { console.error(e.message); process.exit(1); });
server.listen(config.port, config.host, () => {
  const {address, port} = server.address();
  console.log(`Family archive: ${config.publicUrl || `http://${['0.0.0.0', '::'].includes(address) ? 'localhost' : address.includes(':') ? `[${address}]` : address}:${port}`}`);
});

let stopping = false;
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, async () => {
  if (stopping) process.exit(1);
  stopping = true;
  await app.close();
  process.exit(0);
});
