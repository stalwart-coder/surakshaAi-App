const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { MongoAdapter } = require('./mongoAdapter');

const DB_DIR = path.join(__dirname, '../../data');
const DB_FILE = path.join(DB_DIR, 'suraksha_db.json');

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const ALLOW_JSON_DEV_DB = process.env.ALLOW_JSON_DEV_DB === 'true' || !IS_PRODUCTION;

// Ensure DB directory exists only when local JSON dev fallback is allowed
if (ALLOW_JSON_DEV_DB && !fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

// Initial DB schema
const initialSchema = {
  users: [],
  auth_sessions: [],
  scans: [],
  analysis_results: [],
  evidence: [],
  audio_transcripts: [],
  threat_reports: [],
  assistant_chats: [],
  user_preferences: [],
  audit_logs: [],
  phone_reports: [],
  upi_reports: [],
  family_members: [],
  family_alerts: [],
  otp_codes: [],
  complaints: [],
};

class Database {
  constructor() {
    this.mongo = new MongoAdapter();
    this.storageMode = this.mongo.isConfigured()
      ? 'mongodb_pending'
      : ALLOW_JSON_DEV_DB
      ? 'json_dev'
      : 'unconfigured_production';
    this.data = this.load();
  }

  async initPersistentStorage() {
    if (!this.mongo.isConfigured()) {
      if (IS_PRODUCTION && !ALLOW_JSON_DEV_DB) {
        this.storageMode = 'unconfigured_production';
        console.error(
          '[DB] CRITICAL: MONGODB_URI is not set in production. Ephemeral JSON writes are disabled.'
        );
      } else {
        this.storageMode = 'json_dev';
      }
      return this.getStorageStatus();
    }

    const connected = await this.mongo.connect();
    if (!connected) {
      this.storageMode = 'mongodb_error';
      console.error('[DB] CRITICAL: MongoDB connection failed:', this.mongo.getStatus().error);
      return this.getStorageStatus();
    }

    const loaded = await this.mongo.loadAllCollections();
    if (loaded) {
      this.data = { ...JSON.parse(JSON.stringify(initialSchema)), ...loaded };
    }
    this.storageMode = 'mongodb_atlas';
    console.log(`[DB] Connected to MongoDB Atlas (db: ${this.mongo.dbName})`);
    return this.getStorageStatus();
  }

  getStorageStatus() {
    return {
      mode: this.storageMode,
      persistent: this.storageMode === 'mongodb_atlas',
      ephemeralBlocked: this.storageMode === 'unconfigured_production',
      mongo: this.mongo.getStatus(),
    };
  }

  async flush() {
    if (this.mongo && this.mongo.connected) {
      await this.mongo.flush();
    }
  }

  load() {
    if (ALLOW_JSON_DEV_DB) {
      try {
        if (fs.existsSync(DB_FILE)) {
          const raw = fs.readFileSync(DB_FILE, 'utf8');
          const parsed = JSON.parse(raw);
          // Non-destructive schema migration: preserve existing data and ensure new collections exist
          return { ...JSON.parse(JSON.stringify(initialSchema)), ...parsed };
        }
      } catch (e) {
        console.error('Error loading DB, creating fresh state', e);
      }
      this.save(initialSchema);
    }
    return JSON.parse(JSON.stringify(initialSchema));
  }

  save(dataToSave = this.data) {
    if (this.mongo && this.mongo.connected) {
      this.mongo.enqueueSync(dataToSave);
      return;
    }

    // Never silently write production data to an ephemeral JSON file
    if (!ALLOW_JSON_DEV_DB) {
      console.warn('[DB] Skipping ephemeral JSON write because NODE_ENV=production and MongoDB is not connected.');
      return;
    }

    try {
      const tmpFile = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(dataToSave, null, 2), 'utf8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch (e) {
      try {
        fs.writeFileSync(DB_FILE, JSON.stringify(dataToSave, null, 2), 'utf8');
      } catch (innerErr) {
        console.error('Error saving DB to disk', innerErr);
      }
    }
  }

  sanitizeUser(user) {
    if (!user) return null;
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  }

  // --- Users & Sessions ---
  createUser({ name, email, phone, passwordHash, authMethod = 'EMAIL', isVerified = true }) {
    const user = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      name: name.trim(),
      email: email ? email.trim().toLowerCase() : null,
      phone: phone ? phone.trim() : null,
      passwordHash: passwordHash || null,
      authMethod,
      isVerified,
      biometricEnabled: false,
      createdAt: new Date().toISOString(),
    };
    this.data.users.push(user);
    this.save();
    return user;
  }

  findUserByEmail(email) {
    if (!email) return null;
    return this.data.users.find((u) => u.email === email.trim().toLowerCase()) || null;
  }

  findUserByPhone(phone) {
    if (!phone) return null;
    return this.data.users.find((u) => u.phone === phone.trim()) || null;
  }

  findUserById(id) {
    return this.data.users.find((u) => u.id === id) || null;
  }

  updateUser(id, updates) {
    const idx = this.data.users.findIndex((u) => u.id === id);
    if (idx !== -1) {
      this.data.users[idx] = { ...this.data.users[idx], ...updates };
      this.save();
      return this.data.users[idx];
    }
    return null;
  }

  // --- Scans & Analysis Results ---
  createScan({ userId, type, privacyPreference = 'SAVE_HISTORY', originalFileName = null, fileSize = 0, storageReference = null }) {
    const scan = {
      id: `scan_${crypto.randomBytes(8).toString('hex')}`,
      userId,
      type, // TEXT, LINK, SCREENSHOT, PHONE, AUDIO
      status: 'PROCESSING', // PROCESSING, COMPLETE, FAILED
      privacyPreference, // SAVE_HISTORY, DELETE_AFTER_PROCESS, SAVE_VAULT
      originalFileName,
      fileSize,
      storageReference,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    this.data.scans.push(scan);
    this.save();
    return scan;
  }

  updateScanStatus(scanId, status, completedAt = new Date().toISOString()) {
    const scan = this.data.scans.find((s) => s.id === scanId);
    if (scan) {
      scan.status = status;
      scan.completedAt = completedAt;
      this.save();
      return scan;
    }
    return null;
  }

  getScanById(scanId, userId) {
    const scan = this.data.scans.find((s) => s.id === scanId && (s.userId === userId || userId === 'ADMIN'));
    if (!scan) return null;
    const analysis = this.data.analysis_results.find((a) => a.scanId === scanId) || null;
    const transcript = this.data.audio_transcripts.find((t) => t.scanId === scanId) || null;
    return { ...scan, analysis, transcript };
  }

  getUserScans(userId, { type, search, riskLevel } = {}) {
    let scans = this.data.scans.filter((s) => s.userId === userId);
    if (type && type !== 'ALL') {
      scans = scans.filter((s) => s.type === type);
    }
    return scans
      .map((s) => {
        const analysis = this.data.analysis_results.find((a) => a.scanId === s.id) || null;
        return { ...s, analysis };
      })
      .filter((s) => {
        if (riskLevel && riskLevel !== 'ALL' && s.analysis?.riskLevel !== riskLevel) {
          return false;
        }
        if (search) {
          const q = search.toLowerCase();
          const matchCat = s.analysis?.scamCategory?.toLowerCase().includes(q);
          const matchExpl = s.analysis?.explanation?.toLowerCase().includes(q);
          const matchFile = s.originalFileName?.toLowerCase().includes(q);
          return matchCat || matchExpl || matchFile;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  deleteScan(scanId, userId) {
    const scanIdx = this.data.scans.findIndex((s) => s.id === scanId && s.userId === userId);
    if (scanIdx === -1) return false;
    this.data.scans.splice(scanIdx, 1);
    this.data.analysis_results = this.data.analysis_results.filter((a) => a.scanId !== scanId);
    this.data.audio_transcripts = this.data.audio_transcripts.filter((t) => t.scanId !== scanId);
    this.save();
    return true;
  }

  saveAnalysisResult(analysisData) {
    const result = {
      id: `res_${crypto.randomBytes(8).toString('hex')}`,
      ...analysisData,
      createdAt: new Date().toISOString(),
    };
    this.data.analysis_results.push(result);
    this.save();
    return result;
  }

  // --- Audio Transcripts ---
  saveAudioTranscript({ scanId, userId, rawAudioRef, transcriptText, confidence = 0.95, durationSeconds = 30, language = 'Hinglish' }) {
    const transcript = {
      id: `tr_${crypto.randomBytes(8).toString('hex')}`,
      scanId,
      userId,
      rawAudioRef,
      transcriptText,
      confidence,
      wordCount: transcriptText.split(/\s+/).length,
      durationSeconds,
      language,
      isUserEdited: false,
      createdAt: new Date().toISOString(),
    };
    this.data.audio_transcripts.push(transcript);
    this.save();
    return transcript;
  }

  // --- Evidence Vault ---
  createEvidence({ userId, scanId = null, title, scamCategory, type, content, storageReference = null, fileSize = 0, riskLevel, notes = '', tags = [] }) {
    if (!this.data.evidence) this.data.evidence = [];
    const fingerprintSource = (content || storageReference || title || '').trim().toLowerCase();
    const sha256Fingerprint = crypto.createHash('sha256').update(fingerprintSource || Date.now().toString()).digest('hex');

    // SHA-256 deduplication per user
    const duplicate = this.data.evidence.find(
      (e) => e.userId === userId && e.sha256Fingerprint === sha256Fingerprint
    );
    if (duplicate) {
      return { ...duplicate, isDuplicate: true };
    }

    const caseReferenceId = `SAI-EV-${Math.floor(10000 + Math.random() * 90000)}`;

    const item = {
      id: `ev_${crypto.randomBytes(8).toString('hex')}`,
      userId,
      scanId,
      caseReferenceId,
      title,
      scamCategory,
      type,
      content,
      storageReference,
      fileSize,
      riskLevel,
      notes,
      tags,
      sha256Fingerprint,
      isReported: false,
      dateAdded: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
    };
    this.data.evidence.push(item);
    this.save();
    return item;
  }

  getUserEvidence(userId) {
    return this.data.evidence
      .filter((e) => e.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getEvidenceById(id, userId) {
    return this.data.evidence.find((e) => e.id === id && e.userId === userId) || null;
  }

  deleteEvidence(id, userId) {
    const idx = this.data.evidence.findIndex((e) => e.id === id && e.userId === userId);
    if (idx === -1) return false;
    this.data.evidence.splice(idx, 1);
    this.save();
    return true;
  }

  // --- Assistant Chats ---
  saveAssistantMessage({ userId, sessionId = 'default', message, sender, isUrgent = false, recommendedHelpline = null, actionSteps = [] }) {
    const chat = {
      id: `chat_${crypto.randomBytes(8).toString('hex')}`,
      userId,
      sessionId,
      message,
      sender, // 'user' | 'assistant'
      isUrgent,
      recommendedHelpline,
      actionSteps,
      createdAt: new Date().toISOString(),
    };
    this.data.assistant_chats.push(chat);
    this.save();
    return chat;
  }

  getUserChatHistory(userId, sessionId = 'default') {
    return this.data.assistant_chats
      .filter((c) => c.userId === userId && c.sessionId === sessionId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  clearUserChatHistory(userId, sessionId = 'default') {
    this.data.assistant_chats = this.data.assistant_chats.filter(
      (c) => !(c.userId === userId && c.sessionId === sessionId)
    );
    this.save();
    return true;
  }

  // --- Community Threat Reports ---
  createThreatReport({ userId, scanId = null, category, details, anonymous = false }) {
    const report = {
      id: `rep_${crypto.randomBytes(8).toString('hex')}`,
      userId: anonymous ? 'ANONYMOUS' : userId,
      scanId,
      category,
      details,
      status: 'VERIFIED',
      createdAt: new Date().toISOString(),
    };
    this.data.threat_reports.push(report);
    this.save();
    return report;
  }

  getThreatReports() {
    return this.data.threat_reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // --- User Preferences ---
  getUserPreferences(userId) {
    let pref = this.data.user_preferences.find((p) => p.userId === userId);
    if (!pref) {
      pref = {
        userId,
        saveScanHistory: true,
        saveEvidenceOriginals: false,
        enableNotifications: true,
        language: 'en',
        themeMode: 'dark',
      };
      this.data.user_preferences.push(pref);
      this.save();
    }
    return pref;
  }

  updateUserPreferences(userId, updates) {
    const pref = this.getUserPreferences(userId);
    Object.assign(pref, updates);
    this.save();
    return pref;
  }

  // --- Audit Logging ---
  logAudit({ userId, action, resourceType, resourceId, ip = '127.0.0.1' }) {
    const log = {
      id: `aud_${crypto.randomBytes(6).toString('hex')}`,
      userId,
      action,
      resourceType,
      resourceId,
      ip,
      timestamp: new Date().toISOString(),
    };
    this.data.audit_logs.push(log);
    this.save();
    return log;
  }
  // --- Phone Number Community Reports ---
  addPhoneReport({ number, category, description = '', carrier = null, region = null, reporterIp = '127.0.0.1', anonymous = true }) {
    if (!this.data.phone_reports) this.data.phone_reports = [];
    const report = {
      id: `ph_${crypto.randomBytes(8).toString('hex')}`,
      number, // normalized 10-digit
      category,
      description,
      carrier,
      region,
      reporterIp: anonymous ? 'ANONYMOUS' : reporterIp,
      anonymous,
      createdAt: new Date().toISOString(),
    };
    this.data.phone_reports.push(report);
    this.save();
    return report;
  }

  getPhoneReports(normalizedNumber) {
    if (!this.data.phone_reports) return [];
    return this.data.phone_reports
      .filter((r) => r.number === normalizedNumber)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // --- UPI ID Community Reports ---
  addUpiReport({ upiId, category, description = '', reporterIp = '127.0.0.1', anonymous = true }) {
    if (!this.data.upi_reports) this.data.upi_reports = [];
    const report = {
      id: `upi_${crypto.randomBytes(8).toString('hex')}`,
      upiId, // normalized lowercase
      category,
      description,
      reporterIp: anonymous ? 'ANONYMOUS' : reporterIp,
      anonymous,
      createdAt: new Date().toISOString(),
    };
    this.data.upi_reports.push(report);
    this.save();
    return report;
  }

  getUpiReports(normalizedUpiId) {
    if (!this.data.upi_reports) return [];
    return this.data.upi_reports
      .filter((r) => r.upiId === normalizedUpiId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // --- Family Circle Management ---
  getFamilyMembers(userId) {
    if (!this.data.family_members) return [];
    return this.data.family_members
      .filter((m) => m.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  addFamilyMember({ userId, name, relation, phone, sharingLevel = 'ALERT_ONLY' }) {
    if (!this.data.family_members) this.data.family_members = [];
    const existing = this.data.family_members.find(
      (m) => m.userId === userId && m.phone === phone
    );
    if (existing) {
      return { duplicate: true, member: existing };
    }
    const member = {
      id: `fam_${crypto.randomBytes(6).toString('hex')}`,
      userId,
      name: name.trim(),
      relation: (relation || 'Family').trim(),
      phone: phone.trim(),
      avatarBg: 'bg-blue-600',
      protectionEnabled: true,
      sharingLevel,
      lastActive: 'Active',
      recentAlertCount: 0,
      createdAt: new Date().toISOString(),
    };
    this.data.family_members.push(member);
    this.save();
    return { duplicate: false, member };
  }

  updateFamilyMember(id, userId, updates) {
    if (!this.data.family_members) return null;
    const member = this.data.family_members.find((m) => m.id === id && m.userId === userId);
    if (!member) return null;
    Object.assign(member, updates);
    this.save();
    return member;
  }

  removeFamilyMember(id, userId) {
    if (!this.data.family_members) return false;
    const idx = this.data.family_members.findIndex((m) => m.id === id && m.userId === userId);
    if (idx === -1) return false;
    this.data.family_members.splice(idx, 1);
    this.save();
    return true;
  }

  createFamilyAlert({ userId, scamCategory, riskLevel, summary = '' }) {
    if (!this.data.family_alerts) this.data.family_alerts = [];
    const protectedMembers = this.getFamilyMembers(userId).filter((m) => m.protectionEnabled);
    const notifiedMemberIds = protectedMembers.map((m) => m.id);
    protectedMembers.forEach((m) => {
      m.recentAlertCount = (m.recentAlertCount || 0) + 1;
      m.lastActive = 'Alert dispatched';
    });
    const alertLog = {
      id: `famal_${crypto.randomBytes(6).toString('hex')}`,
      userId,
      scamCategory,
      riskLevel,
      summary,
      notifiedMemberIds,
      notifiedCount: notifiedMemberIds.length,
      createdAt: new Date().toISOString(),
    };
    this.data.family_alerts.push(alertLog);
    this.save();
    return alertLog;
  }

  getFamilyAlerts(userId) {
    if (!this.data.family_alerts) return [];
    return this.data.family_alerts
      .filter((a) => a.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // --- OTP Management ---
  saveOtp(phone, codeHash, expiresAt) {
    if (!this.data.otp_codes) this.data.otp_codes = [];
    this.data.otp_codes = this.data.otp_codes.filter((o) => o.phone !== phone);
    this.data.otp_codes.push({ phone, codeHash, expiresAt, attempts: 0, createdAt: Date.now() });
    this.save();
  }

  verifyOtp(phone, codeHash) {
    if (!this.data.otp_codes) return { valid: false, reason: 'No OTP requested for this number.' };
    const entry = this.data.otp_codes.find((o) => o.phone === phone);
    if (!entry) return { valid: false, reason: 'No OTP requested for this number.' };
    if (Date.now() > entry.expiresAt) {
      this.data.otp_codes = this.data.otp_codes.filter((o) => o.phone !== phone);
      this.save();
      return { valid: false, reason: 'OTP has expired. Please request a new code.' };
    }
    entry.attempts += 1;
    if (entry.attempts > 5) {
      this.data.otp_codes = this.data.otp_codes.filter((o) => o.phone !== phone);
      this.save();
      return { valid: false, reason: 'Too many invalid attempts. Request a new OTP.' };
    }
    if (entry.codeHash !== codeHash) {
      this.save();
      return { valid: false, reason: 'Incorrect 6-digit OTP.' };
    }
    this.data.otp_codes = this.data.otp_codes.filter((o) => o.phone !== phone);
    this.save();
    return { valid: true };
  }

  // --- Cybercrime Complaint Drafts & Lifecycle ---
  createComplaintDraft(payload) {
    if (!this.data.complaints) this.data.complaints = [];
    const draft = {
      id: `cmp_${crypto.randomBytes(8).toString('hex')}`,
      ...payload,
      status: 'DRAFT_READY',
      acknowledgementNumber: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.complaints.push(draft);
    this.save();
    return draft;
  }

  getUserComplaints(userId) {
    if (!this.data.complaints) return [];
    return this.data.complaints
      .filter((c) => c.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  updateComplaint(id, userId, updates) {
    if (!this.data.complaints) return null;
    const item = this.data.complaints.find((c) => c.id === id && c.userId === userId);
    if (!item) return null;
    Object.assign(item, updates, { updatedAt: new Date().toISOString() });
    this.save();
    return item;
  }
}

const db = new Database();
module.exports = db;
