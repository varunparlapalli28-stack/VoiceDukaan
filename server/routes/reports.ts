import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { exportReportsCsv, getReports } from '../services/reportsService.js';

export function createReportsRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    res.json(getReports(db, fromDate, toDate));
  });

  router.get('/export.csv', (req, res) => {
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    const csv = exportReportsCsv(db, fromDate, toDate);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="voicedukaan-report.csv"');
    res.send(csv);
  });

  return router;
}
