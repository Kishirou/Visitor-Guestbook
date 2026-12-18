import 'dotenv/config';
import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { buildApp } from './app.js';
import { migrate } from '../scripts/migrate.js';
import { startRetentionSchedule } from './jobs/retention.js';

const config = loadConfig();
const pool = createPool(config.db);
await migrate(pool);
const app = buildApp({ config, pool });
app.listen(config.port, () => console.log(`Visitor Guestbook listening on port ${config.port} (${config.publicUrl})`));
startRetentionSchedule(pool, config);
