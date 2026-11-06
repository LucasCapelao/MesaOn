import cors from 'cors';
import express from 'express';
import { env } from './config/env';

export function criarApp() {
  const app = express();

  app.use(cors({ origin: env.WEB_URL }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  return app;
}
