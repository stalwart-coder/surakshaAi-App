const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_DIR = path.join(__dirname, '../../data');
const DB_FILE = path.join(DB_DIR, 'suraksha_db.json');

// Ensure DB directory exists
if (!fs.existsSync(DB_DIR)) {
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
};

class Database {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        return JSON.parse(raw);
      }
    } catch (e) {
      console.error('Error loading DB, creating fresh state', e);
    }
    this.save(initialSchema);
    return JSON.parse(JSON.stringify(initialSchema));
  }

  save(dataToSave = this.data) {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(dataToSave, null, 2), 'utf8');
    } catch (e) {
      console.error('Error saving DB to disk', e);
    }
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
    const sha256Fingerprint = crypto.createHash('sha256').update(content || storageReference || Date.now().toString()).digest('hex');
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
}

const db = new Database();
module.exports = db;
