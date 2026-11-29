import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import cors from 'cors';
import express, { type Express } from 'express';
import { createDatabase } from './db/database.js';
import { seedDemoData } from './db/seed.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createCreditRouter } from './routes/credit.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createExpensesRouter } from './routes/expenses.js';
import { createInventoryRouter } from './routes/inventory.js';
import { createReportsRouter } from './routes/reports.js';
import { createSalesRouter } from './routes/sales.js';
import { createSettingsRouter } from './routes/settings.js';
import { createVoiceRouter } from './routes/voice.js';
import { isGeminiConfigured } from './services/geminiParser.js';

export function createApp(options?: { db?: DatabaseSync; dbPath?: string }): {
  app: Express;
  db: DatabaseSync;
} {
  const db = options?.db ?? createDatabase(options?.dbPath);
  seedDemoData(db, false);

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    try {
      const row = db.prepare('SELECT 1 AS ok').get() as { ok: number };
      res.json({
        status: 'ok',
        service: 'voicedukaan',
        database: row.ok === 1 ? 'connected' : 'error',
        geminiConfigured: isGeminiConfigured(),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Database check failed',
      });
    }
  });

  app.use('/api', createDashboardRouter(db));
  app.use('/api/sales', createSalesRouter(db));
  app.use('/api/expenses', createExpensesRouter(db));
  app.use('/api/credit', createCreditRouter(db));
  app.use('/api/inventory', createInventoryRouter(db));
  app.use('/api/reports', createReportsRouter(db));
  app.use('/api/settings', createSettingsRouter(db));
  app.use('/api/voice', createVoiceRouter(db));

  // Serve built Vite client in production / Docker
  const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return { app, db };
}
