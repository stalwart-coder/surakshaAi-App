/**
 * SURAKSHA AI — Persistent MongoDB Atlas Adapter
 *
 * - Reads MONGODB_URI exclusively from process.env (never hardcoded or logged).
 * - Creates unique & lookup indexes for all 16 SURAKSHA collections.
 * - Keeps the synchronous Database API compatible by hydrating on boot and
 *   mirroring every mutation to MongoDB Atlas via an ordered async write queue.
 */

const { MongoClient } = require('mongodb');

const COLLECTIONS = [
  'users',
  'auth_sessions',
  'scans',
  'analysis_results',
  'evidence',
  'audio_transcripts',
  'threat_reports',
  'assistant_chats',
  'user_preferences',
  'audit_logs',
  'phone_reports',
  'upi_reports',
  'family_members',
  'family_alerts',
  'otp_codes',
  'complaints',
];

function extractDbName(uri) {
  if (!uri) return 'suraksha_ai';
  try {
    const parsed = new URL(uri);
    const name = (parsed.pathname || '').replace(/^\//, '').split('?')[0].trim();
    return name || 'suraksha_ai';
  } catch {
    return 'suraksha_ai';
  }
}

class MongoAdapter {
  constructor() {
    this.client = null;
    this.db = null;
    this.connected = false;
    this.lastError = null;
    this.writeQueue = Promise.resolve();
    this.dbName = process.env.MONGODB_DB_NAME || extractDbName(process.env.MONGODB_URI);
  }

  isConfigured() {
    return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
  }

  getStatus() {
    return {
      configured: this.isConfigured(),
      connected: this.connected,
      dbName: this.isConfigured() ? this.dbName : null,
      error: this.lastError ? String(this.lastError).slice(0, 160) : null,
    };
  }

  async connect() {
    const uri = (process.env.MONGODB_URI || '').trim();
    if (!uri) {
      this.connected = false;
      this.lastError = 'MONGODB_URI is not configured';
      return false;
    }

    try {
      this.client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
        maxPoolSize: 10,
      });
      await this.client.connect();
      this.dbName = process.env.MONGODB_DB_NAME || extractDbName(uri);
      this.db = this.client.db(this.dbName);
      await this.db.command({ ping: 1 });
      await this.ensureIndexes();
      this.connected = true;
      this.lastError = null;
      return true;
    } catch (err) {
      this.connected = false;
      this.lastError = err && err.message ? err.message : 'MongoDB connection failed';
      return false;
    }
  }

  async ensureIndexes() {
    if (!this.db) return;
    await Promise.all([
      this.db.collection('users').createIndex({ id: 1 }, { unique: true }),
      this.db.collection('users').createIndex({ email: 1 }, { unique: true, sparse: true }),
      this.db.collection('users').createIndex({ phone: 1 }, { unique: true, sparse: true }),
      this.db.collection('scans').createIndex({ id: 1 }, { unique: true }),
      this.db.collection('scans').createIndex({ userId: 1, createdAt: -1 }),
      this.db.collection('analysis_results').createIndex({ id: 1 }, { unique: true }),
      this.db.collection('analysis_results').createIndex({ scanId: 1 }),
      this.db.collection('evidence').createIndex({ id: 1 }, { unique: true }),
      this.db.collection('evidence').createIndex({ userId: 1, sha256Fingerprint: 1 }, { unique: true }),
      this.db.collection('audio_transcripts').createIndex({ id: 1 }, { unique: true }),
      this.db.collection('audio_transcripts').createIndex({ scanId: 1 }),
      this.db.collection('assistant_chats').createIndex({ id: 1 }, { unique: true }),
      this.db.collection('assistant_chats').createIndex({ userId: 1, sessionId: 1, createdAt: 1 }),
      this.db.collection('user_preferences').createIndex({ userId: 1 }, { unique: true }),
      this.db.collection('phone_reports').createIndex({ number: 1, createdAt: -1 }),
      this.db.collection('upi_reports').createIndex({ upiId: 1, createdAt: -1 }),
      this.db.collection('family_members').createIndex({ userId: 1 }),
      this.db.collection('family_alerts').createIndex({ userId: 1, createdAt: -1 }),
      this.db.collection('otp_codes').createIndex({ phone: 1 }, { unique: true }),
      this.db.collection('complaints').createIndex({ id: 1 }, { unique: true }),
      this.db.collection('complaints').createIndex({ userId: 1, updatedAt: -1 }),
    ]);
  }

  async loadAllCollections() {
    if (!this.connected || !this.db) return null;
    const out = {};
    for (const name of COLLECTIONS) {
      const docs = await this.db.collection(name).find({}, { projection: { _id: 0 } }).toArray();
      out[name] = docs;
    }
    return out;
  }

  /**
   * Queue an atomic full-collection sync (replace-by-key upsert + prune)
   * so mutations remain ordered and never block the event loop.
   */
  enqueueSync(snapshot) {
    if (!this.connected || !this.db) return;
    this.writeQueue = this.writeQueue
      .then(() => this.syncAllCollections(snapshot))
      .catch((err) => {
        this.lastError = err && err.message ? err.message : 'MongoDB sync failed';
        console.error('[MongoDB] Background sync error:', this.lastError);
      });
  }

  async syncAllCollections(snapshot) {
    if (!this.connected || !this.db) return;
    for (const name of COLLECTIONS) {
      const rows = Array.isArray(snapshot[name]) ? snapshot[name] : [];
      const keyField = name === 'user_preferences' ? 'userId' : name === 'otp_codes' ? 'phone' : 'id';
      const col = this.db.collection(name);

      if (rows.length === 0) {
        await col.deleteMany({});
        continue;
      }

      const ops = rows
        .filter((doc) => doc && doc[keyField] !== undefined && doc[keyField] !== null)
        .map((doc) => ({
          replaceOne: {
            filter: { [keyField]: doc[keyField] },
            replacement: { ...doc },
            upsert: true,
          },
        }));

      if (ops.length > 0) {
        await col.bulkWrite(ops, { ordered: false });
        const activeKeys = rows.map((d) => d[keyField]).filter((k) => k !== undefined && k !== null);
        await col.deleteMany({ [keyField]: { $nin: activeKeys } });
      }
    }
  }

  async flush() {
    await this.writeQueue;
  }

  async close() {
    await this.flush();
    if (this.client) {
      await this.client.close();
      this.client = null;
    }
    this.connected = false;
  }
}

module.exports = { MongoAdapter, COLLECTIONS };
