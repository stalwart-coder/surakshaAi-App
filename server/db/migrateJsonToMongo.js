/**
 * SURAKSHA AI — Idempotent JSON -> MongoDB Atlas Migration Script
 *
 * Usage:
 *   MONGODB_URI="<your-atlas-uri>" node server/db/migrateJsonToMongo.js
 *
 * - Reads existing data/suraksha_db.json.
 * - Upserts every collection without duplicating users (email/phone) or evidence (sha256Fingerprint).
 * - Never prints MONGODB_URI or password hashes.
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config();

const { MongoAdapter, COLLECTIONS } = require('./mongoAdapter');

const DB_FILE = path.join(__dirname, '../../data/suraksha_db.json');

async function migrate() {
  if (!fs.existsSync(DB_FILE)) {
    console.log('[MIGRATE] No data/suraksha_db.json found. Nothing to migrate.');
    return;
  }

  const adapter = new MongoAdapter();
  if (!adapter.isConfigured()) {
    console.error('[MIGRATE] MONGODB_URI is not set in environment.');
    process.exitCode = 1;
    return;
  }

  const ok = await adapter.connect();
  if (!ok) {
    console.error('[MIGRATE] Failed to connect to MongoDB:', adapter.getStatus().error);
    process.exitCode = 1;
    return;
  }

  const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  const summary = {};

  for (const name of COLLECTIONS) {
    const rows = Array.isArray(raw[name]) ? raw[name] : [];
    const col = adapter.db.collection(name);
    let insertedOrUpdated = 0;
    let skipped = 0;

    for (const doc of rows) {
      if (!doc || typeof doc !== 'object') {
        skipped++;
        continue;
      }

      if (name === 'users') {
        const exists = await col.findOne({
          $or: [
            ...(doc.id ? [{ id: doc.id }] : []),
            ...(doc.email ? [{ email: String(doc.email).toLowerCase() }] : []),
            ...(doc.phone ? [{ phone: doc.phone }] : []),
          ],
        });
        if (exists) {
          skipped++;
          continue;
        }
        await col.insertOne({ ...doc });
        insertedOrUpdated++;
        continue;
      }

      if (name === 'evidence' && doc.userId && doc.sha256Fingerprint) {
        const exists = await col.findOne({
          userId: doc.userId,
          sha256Fingerprint: doc.sha256Fingerprint,
        });
        if (exists) {
          skipped++;
          continue;
        }
        await col.insertOne({ ...doc });
        insertedOrUpdated++;
        continue;
      }

      const keyField = name === 'user_preferences' ? 'userId' : name === 'otp_codes' ? 'phone' : 'id';
      if (!doc[keyField]) {
        skipped++;
        continue;
      }

      await col.replaceOne({ [keyField]: doc[keyField] }, { ...doc }, { upsert: true });
      insertedOrUpdated++;
    }

    summary[name] = { total: rows.length, migrated: insertedOrUpdated, skipped };
  }

  await adapter.close();
  console.log('[MIGRATE] Complete:', JSON.stringify(summary, null, 2));
}

migrate().catch((err) => {
  console.error('[MIGRATE] Unexpected error:', err.message);
  process.exit(1);
});
