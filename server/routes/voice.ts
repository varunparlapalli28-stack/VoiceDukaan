import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { isGeminiConfigured } from '../services/geminiParser.js';
import {
  executeConfirmedDraft,
  listVoiceLogs,
  processVoiceInput,
} from '../services/voiceExecutor.js';

const ProcessVoiceSchema = z.object({
  transcript: z.string().min(1).max(500),
  editedTranscript: z.string().max(500).optional(),
  language: z.enum(['te', 'en', 'hi']).optional(),
  pendingDraft: z.any().nullable().optional(),
});

const ConfirmVoiceSchema = z.object({
  draft: z.any(),
  language: z.enum(['te', 'en', 'hi']).optional(),
  idempotencyKey: z.string().max(128).optional(),
});

export function createVoiceRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/capabilities', (_req, res) => {
    res.json({
      ruleBasedParser: true,
      geminiEnabled: isGeminiConfigured(),
      supportedLanguages: ['te', 'en', 'hi'],
    });
  });

  router.get('/logs', (_req, res) => {
    res.json({ logs: listVoiceLogs(db) });
  });

  router.post('/parse', async (req, res, next) => {
    try {
      const parsed = ProcessVoiceSchema.parse(req.body);
      const response = await processVoiceInput(db, parsed);
      res.json(response);
    } catch (err) {
      next(err);
    }
  });

  router.post('/confirm', (req, res, next) => {
    try {
      const parsed = ConfirmVoiceSchema.parse(req.body);
      const idempotencyKey =
        parsed.idempotencyKey ||
        (typeof req.headers['x-idempotency-key'] === 'string'
          ? req.headers['x-idempotency-key']
          : undefined);
      const response = executeConfirmedDraft(db, {
        draft: parsed.draft,
        language: parsed.language,
        idempotencyKey,
      });
      res.json(response);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
