import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { getConfig } from './config.js';
import { store, storageEngine } from './db.js';
import apiRouter from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const config = getConfig();
const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use('/api', apiRouter);

app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));

// Serve the built React app when running in production (npm run build && npm start)
const distDir = path.resolve(__dirname, '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error('[server]', err);
  res.status(500).json({ error: 'Internal server error.', detail: err.message });
});

const server = app.listen(config.port, () => {
  console.log(`\n  ChatAI jaff API running at http://localhost:${config.port}`);
  console.log(`  Provider : ${config.provider} (${config.model})`);
  console.log(`  API key  : ${config.hasKey ? 'configured' : 'MISSING — check .env'}`);
  console.log(`  Storage  : ${storageEngine} (${config.dbPath})`);
  if (!config.hasKey) {
    console.log(`  Tip      : set ${config.keyEnv || 'API_KEY'} in .env and restart the server.\n`);
  } else {
    console.log('');
  }
  void store;
});

process.on('SIGINT', () => server.close(() => process.exit(0)));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
