import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  getShopSettings,
  resetDemoData,
  updateShopSettings,
} from '../services/settingsService.js';

const UpdateSettingsSchema = z.object({
  shopName: z.string().trim().min(1).max(120).optional(),
  ownerName: z.string().trim().min(1).max(120).optional(),
  preferredLanguage: z.enum(['te', 'en', 'hi']).optional(),
  voiceResponseEnabled: z.boolean().optional(),
  theme: z.enum(['light', 'high-contrast']).optional(),
});

export function createSettingsRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ settings: getShopSettings(db) });
  });

  router.put('/', (req, res, next) => {
    try {
      const parsed = UpdateSettingsSchema.parse(req.body);
      const settings = updateShopSettings(db, parsed);
      res.json({ settings });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reset-demo', (req, res) => {
    const confirmed = req.body?.confirm === true;
    if (!confirmed) {
      res.status(400).json({
        error: {
          code: 'CONFIRMATION_REQUIRED',
          message: 'Please pass { confirm: true } to reset demonstration data.',
        },
      });
      return;
    }
    const settings = resetDemoData(db);
    res.json({ settings, message: 'Demo data reset successfully.' });
  });

  return router;
}
