import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import apiRouter from './routes/api.ts';
import { db } from './services/store.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.BACKEND_PORT) || 4000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

// Strict CORS allowlist for standalone backend mode
const allowedOrigins = new Set(
  [process.env.APP_URL, 'http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173'].filter(
    (v): v is string => Boolean(v)
  )
);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

app.get('/', (_req, res) => {
  res.json({
    service: 'WinterCare AI REST API',
    docs: '/api/docs',
    health: '/api/health',
  });
});

app.use('/api', apiRouter);

void db.tryHydrateFromDynamo();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`WinterCare AI standalone backend listening on http://0.0.0.0:${PORT}`);
});
