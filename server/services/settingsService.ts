import type { DatabaseSync } from 'node:sqlite';
import type { AppLanguage, ShopSettings } from '../../shared/types.js';
import { getNowIso, getTodayDateString } from '../db/database.js';
import { seedDemoData } from '../db/seed.js';

interface SettingsRow {
  id: number;
  shop_name: string;
  owner_name: string;
  preferred_language: AppLanguage;
  voice_response_enabled: number;
  theme: 'light' | 'high-contrast';
  business_date: string;
  updated_at: string;
}

export function getShopSettings(db: DatabaseSync): ShopSettings {
  let row = db.prepare('SELECT * FROM shop_settings WHERE id = 1').get() as SettingsRow | undefined;
  if (!row) {
    const now = getNowIso();
    const today = getTodayDateString(0);
    db.prepare(`
      INSERT INTO shop_settings (
        id, shop_name, owner_name, preferred_language, voice_response_enabled, theme, business_date, updated_at
      ) VALUES (1, 'Sri Lakshmi Kirana & General Store', 'Ramesh Rao', 'te', 1, 'light', ?, ?)
    `).run(today, now);
    row = db.prepare('SELECT * FROM shop_settings WHERE id = 1').get() as unknown as SettingsRow;
  }

  return {
    id: row.id,
    shopName: row.shop_name,
    ownerName: row.owner_name,
    preferredLanguage: row.preferred_language,
    voiceResponseEnabled: Boolean(row.voice_response_enabled),
    theme: row.theme,
    businessDate: getTodayDateString(0),
    updatedAt: row.updated_at,
  };
}

export function updateShopSettings(
  db: DatabaseSync,
  input: Partial<{
    shopName: string;
    ownerName: string;
    preferredLanguage: AppLanguage;
    voiceResponseEnabled: boolean;
    theme: 'light' | 'high-contrast';
  }>,
): ShopSettings {
  const current = getShopSettings(db);
  const now = getNowIso();
  db.prepare(`
    UPDATE shop_settings
    SET shop_name = ?,
        owner_name = ?,
        preferred_language = ?,
        voice_response_enabled = ?,
        theme = ?,
        business_date = ?,
        updated_at = ?
    WHERE id = 1
  `).run(
    input.shopName?.trim() || current.shopName,
    input.ownerName?.trim() || current.ownerName,
    input.preferredLanguage ?? current.preferredLanguage,
    input.voiceResponseEnabled !== undefined
      ? Number(input.voiceResponseEnabled)
      : Number(current.voiceResponseEnabled),
    input.theme ?? current.theme,
    getTodayDateString(0),
    now,
  );
  return getShopSettings(db);
}

export function resetDemoData(db: DatabaseSync): ShopSettings {
  seedDemoData(db, true);
  return getShopSettings(db);
}
