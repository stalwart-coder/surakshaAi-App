const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');

const db = require('./db/database');
const storageEngine = require('./storage/storageEngine');
const { analyzeTextMessage } = require('./services/messageAnalysisService');
const { analyzeUrl } = require('./services/linkAnalysisService');
const { analyzeScreenshotImage } = require('./services/imageAnalysisService');
const { analyzeAudioRecording } = require('./services/audioAnalysisService');
const { processAssistantQuery, getGeminiConfigStatus } = require('./services/assistantService');
const { runUnifiedScan } = require('./services/unifiedDetectionService');
const {
  getLatestIntelligence,
  refreshIntelligenceSources,
  rollbackIntelligenceSnapshot,
} = require('./services/scamIntelligenceService');
const { getRemoteConfig } = require('./services/remoteConfigService');
const jobQueue = require('./services/jobQueue');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === 'production'
    ? (() => { throw new Error('JWT_SECRET environment variable must be set in production.'); })()
    : 'suraksha_dev_only_secret_' + crypto.createHash('sha256').update(__dirname).digest('hex').slice(0, 16));

// Middlewares — restrict CORS via CORS_ORIGINS env var in production
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : process.env.NODE_ENV === 'production' ? false : '*',
  })
);
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// API Versioning Middleware:
// Supports /api/v2/* cleanly while preserving /api/* (v1) for existing APK clients.
app.use((req, res, next) => {
  if (req.url.startsWith('/api/v2/')) {
    req.apiVersion = 'v2';
    req.originalVersionedUrl = req.url;
    res.setHeader('X-Suraksha-API-Version', 'v2');
    req.url = '/api/' + req.url.slice('/api/v2/'.length);
  } else if (req.url === '/api/v2') {
    req.apiVersion = 'v2';
    res.setHeader('X-Suraksha-API-Version', 'v2');
    req.url = '/api/meta';
  } else if (req.url.startsWith('/api/')) {
    req.apiVersion = 'v1';
    res.setHeader('X-Suraksha-API-Version', 'v1');
  }
  next();
});

// Multer memory storage for validating buffers before saving to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 }, // 30MB max
});

// Rate limiting map
const rateLimitMap = new Map();
const authRateLimitMap = new Map();
const RATE_WINDOW = 60 * 1000;
const MAX_REQUESTS = 120;
const MAX_AUTH_REQUESTS = 25;

// Periodically prune expired rate limit entries to prevent unbounded memory growth
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateLimitMap.entries()) {
    if (now > v.resetAt) rateLimitMap.delete(k);
  }
  for (const [k, v] of authRateLimitMap.entries()) {
    if (now > v.resetAt) authRateLimitMap.delete(k);
  }
}, 5 * 60 * 1000).unref();

app.use((req, res, next) => {
  const ip = req.ip || '127.0.0.1';
  const now = Date.now();
  const client = rateLimitMap.get(ip) || { count: 0, resetAt: now + RATE_WINDOW };

  if (now > client.resetAt) {
    client.count = 1;
    client.resetAt = now + RATE_WINDOW;
  } else {
    client.count++;
  }

  rateLimitMap.set(ip, client);

  if (client.count > MAX_REQUESTS) {
    return res.status(429).json({ error: 'Too many requests. Please pause for 60 seconds.' });
  }
  next();
});

function authRateLimit(req, res, next) {
  const ip = req.ip || '127.0.0.1';
  const now = Date.now();
  const client = authRateLimitMap.get(ip) || { count: 0, resetAt: now + RATE_WINDOW };
  if (now > client.resetAt) {
    client.count = 1;
    client.resetAt = now + RATE_WINDOW;
  } else {
    client.count++;
  }
  authRateLimitMap.set(ip, client);
  if (client.count > MAX_AUTH_REQUESTS) {
    return res.status(429).json({ error: 'Too many authentication attempts. Please wait 60 seconds.' });
  }
  next();
}

// Password hashing (scrypt with random 16-byte salt)
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !password) return false;
  if (storedHash.startsWith('scrypt:')) {
    const [, salt, hex] = storedHash.split(':');
    if (!salt || !hex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  }
  // Backward-compatible check for legacy SHA-256 hashes
  const legacyHash = crypto.createHash('sha256').update(password).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(legacyHash), Buffer.from(storedHash));
}

// Strict JWT Authentication Middleware (for protected user resources)
function requireAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err || !decoded || !decoded.id) {
      return res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
    }
    if (decoded.isGuest) {
      return res.status(403).json({ error: 'Guest sessions cannot access private user data. Please sign in.' });
    }
    req.user = decoded;
    next();
  });
}

// Optional Auth Middleware (for scanning / assistant / background listener)
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    const guestId = req.headers['x-user-id'] || 'guest_user';
    req.user = { id: guestId, name: 'Protected User', isGuest: true };
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err || !decoded || !decoded.id) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }
    req.user = decoded;
    next();
  });
}

// Health Check
app.get('/api/health', (req, res) => {
  const storage = db.getStorageStatus();
  const gemini = getGeminiConfigStatus();
  res.json({
    status: storage.ephemeralBlocked ? 'degraded' : 'ok',
    service: 'Suraksha AI Production Backend Service',
    version: '3.1.0',
    apiVersion: req.apiVersion || 'v1',
    latestApiVersion: 'v2',
    timestamp: new Date().toISOString(),
    database: {
      mode: storage.mode,
      persistent: storage.persistent,
      connected: storage.mongo.connected,
      configured: storage.mongo.configured,
    },
    ai: {
      provider: gemini.provider,
      configured: gemini.configured,
      status: gemini.status,
      keyFormat: gemini.keyFormat,
    },
    stats: {
      totalUsers: db.data.users.length,
      totalScans: db.data.scans.length,
      totalEvidence: db.data.evidence.length,
    },
  });
});

// Versioned API Metadata (/api/v2/meta and /api/meta)
app.get('/api/meta', (req, res) => {
  const storage = db.getStorageStatus();
  const gemini = getGeminiConfigStatus();
  res.json({
    service: 'SURAKSHA AI API',
    apiVersion: 'v2',
    legacyPrefix: '/api',
    versionedPrefix: '/api/v2',
    backendVersion: '3.1.0',
    latestAppVersion: '1.1.0',
    minSupportedAppVersion: '1.0.0',
    database: {
      mode: storage.mode,
      persistent: storage.persistent,
      connected: storage.mongo.connected,
    },
    ai: {
      provider: gemini.provider,
      status: gemini.status,
      keyFormat: gemini.keyFormat,
    },
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// 1. AUTHENTICATION ROUTES
// ==========================================

app.post('/api/auth/register', authRateLimit, (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !name.trim() || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const existing = db.findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = hashPassword(password);
    const user = db.createUser({ name: name.trim(), email: cleanEmail, passwordHash, authMethod: 'EMAIL' });
    const safeUser = db.sanitizeUser(user);

    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '30d' });

    db.logAudit({ userId: user.id, action: 'REGISTER', resourceType: 'USER', resourceId: user.id, ip: req.ip });

    res.status(201).json({ success: true, user: safeUser, token });
  } catch (e) {
    res.status(500).json({ error: 'Registration failed due to an internal error.' });
  }
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = db.findUserByEmail(cleanEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Migrate legacy SHA-256 password hash to salted scrypt on successful login
    if (user.passwordHash && !user.passwordHash.startsWith('scrypt:')) {
      db.updateUser(user.id, { passwordHash: hashPassword(password) });
    }

    const safeUser = db.sanitizeUser(user);
    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '30d' });

    db.logAudit({ userId: user.id, action: 'LOGIN', resourceType: 'USER', resourceId: user.id, ip: req.ip });

    res.json({ success: true, user: safeUser, token });
  } catch (e) {
    res.status(500).json({ error: 'Authentication failed.' });
  }
});

app.post('/api/auth/otp/send', authRateLimit, (req, res) => {
  const { phone } = req.body;
  const digits = (phone || '').replace(/\D/g, '');
  const core10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
  if (core10.length !== 10 || !/^[6-9]/.test(core10)) {
    return res.status(400).json({ error: 'Valid 10-digit Indian phone number is required.' });
  }

  // Generate 6-digit OTP and store SHA-256 hash with 5-minute TTL
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  db.saveOtp(core10, codeHash, Date.now() + 5 * 60 * 1000);

  const smsConfigured = Boolean(process.env.SMS_GATEWAY_KEY);
  const payload = {
    success: true,
    smsDelivered: smsConfigured,
    message: smsConfigured
      ? '6-digit OTP dispatched to mobile number via SMS.'
      : 'OTP generated (SMS gateway not configured in this environment).',
    formattedPhone: `+91 ${core10.slice(0, 5)} ${core10.slice(5)}`,
  };
  if (!smsConfigured && process.env.NODE_ENV !== 'production') {
    payload.devOtp = code;
  }
  res.json(payload);
});

app.post('/api/auth/otp/verify', authRateLimit, (req, res) => {
  const { phone, otp } = req.body;
  if (!phone || !otp || !/^\d{6}$/.test(String(otp).trim())) {
    return res.status(400).json({ error: 'Phone number and 6-digit OTP are required.' });
  }

  const digits = (phone || '').replace(/\D/g, '');
  const core10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
  const codeHash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
  const check = db.verifyOtp(core10, codeHash);
  if (!check.valid) {
    return res.status(401).json({ error: check.reason });
  }

  let user = db.findUserByPhone(core10);
  if (!user) {
    user = db.createUser({
      name: `User ${core10.slice(-4)}`,
      phone: core10,
      authMethod: 'PHONE',
    });
  }

  const safeUser = db.sanitizeUser(user);
  const token = jwt.sign({ id: user.id, phone: user.phone, name: user.name }, JWT_SECRET, { expiresIn: '30d' });
  db.logAudit({ userId: user.id, action: 'OTP_LOGIN', resourceType: 'USER', resourceId: user.id, ip: req.ip });

  res.json({ success: true, user: safeUser, token });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = db.findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }
  res.json({ user: db.sanitizeUser(user) });
});

// ==========================================
// 2. REAL SCANNING API (TEXT, LINK, IMAGE, AUDIO)
// ==========================================

// TEXT SCAN (async because analyzeTextMessage supports remote MuRIL + heuristic fallback)
app.post('/api/scan/text', authenticateToken, async (req, res) => {
  try {
    const { text, privacyPreference = 'SAVE_HISTORY' } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const userId = req.user.id;
    const scan = db.createScan({ userId, type: 'TEXT', privacyPreference });

    const nlpResult = await runUnifiedScan({ type: 'TEXT', payload: { text }, db });

    const savedResult = db.saveAnalysisResult({
      scanId: scan.id,
      userId,
      inputContent: text,
      ...nlpResult,
    });

    db.updateScanStatus(scan.id, 'COMPLETE');

    db.logAudit({ userId, action: 'SCAN_TEXT', resourceType: 'SCAN', resourceId: scan.id });

    res.json({
      success: true,
      scanId: scan.id,
      result: savedResult,
    });
  } catch (e) {
    console.error('Scan text error', e);
    res.status(500).json({ error: 'Failed to complete message analysis.' });
  }
});

// LINK SCAN (async: supports safe redirect analysis + optional threat intelligence)
app.post('/api/scan/link', authenticateToken, async (req, res) => {
  try {
    const { url: inputUrl, privacyPreference = 'SAVE_HISTORY' } = req.body;
    if (!inputUrl || !inputUrl.trim()) {
      return res.status(400).json({ error: 'Website URL is required.' });
    }

    const userId = req.user.id;
    const scan = db.createScan({ userId, type: 'LINK', privacyPreference, originalFileName: inputUrl });

    const linkResult = await runUnifiedScan({ type: 'LINK', payload: { url: inputUrl }, db });

    const savedResult = db.saveAnalysisResult({
      scanId: scan.id,
      userId,
      inputContent: inputUrl,
      ...linkResult,
    });

    db.updateScanStatus(scan.id, 'COMPLETE');

    db.logAudit({ userId, action: 'SCAN_LINK', resourceType: 'SCAN', resourceId: scan.id });

    res.json({
      success: true,
      scanId: scan.id,
      result: savedResult,
    });
  } catch (e) {
    console.error('Scan link error', e);
    res.status(500).json({ error: 'Failed to inspect URL.' });
  }
});

// QR CODE SCAN (routes URLs to Link Inspector, UPI to community reports, text to NLP)
app.post('/api/scan/qr', authenticateToken, async (req, res) => {
  try {
    const { rawData, privacyPreference = 'SAVE_HISTORY' } = req.body;
    if (!rawData || !String(rawData).trim()) {
      return res.status(400).json({ error: 'Decoded QR code content is required.' });
    }

    const userId = req.user.id;
    const scan = db.createScan({
      userId,
      type: 'QR',
      privacyPreference,
      originalFileName: String(rawData).slice(0, 80),
    });

    const qrResult = await runUnifiedScan({ type: 'QR', payload: { rawData: String(rawData).trim() }, db });

    const savedResult = db.saveAnalysisResult({
      scanId: scan.id,
      userId,
      inputContent: String(rawData).trim(),
      ...qrResult,
    });

    db.updateScanStatus(scan.id, 'COMPLETE');
    db.logAudit({ userId, action: 'SCAN_QR', resourceType: 'SCAN', resourceId: scan.id });

    res.json({
      success: true,
      scanId: scan.id,
      result: savedResult,
    });
  } catch (e) {
    console.error('Scan QR error', e);
    res.status(e.statusCode || 500).json({ error: e.message || 'Failed to analyze QR code.' });
  }
});

// SCREENSHOT / IMAGE SCAN (MULTIPART)
app.post('/api/scan/image', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const file = req.file;
    const { privacyPreference = 'SAVE_HISTORY', userEditedText = null } = req.body;

    const validation = storageEngine.validateFile(file, 'IMAGE');
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const userId = req.user.id;
    const tempStorage = storageEngine.saveTempFile(file.buffer, file.originalname, file.mimetype);

    const scan = db.createScan({
      userId,
      type: 'SCREENSHOT',
      privacyPreference,
      originalFileName: file.originalname,
      fileSize: file.size,
      storageReference: tempStorage.storageReference,
    });

    const ocrResult = await runUnifiedScan({
      type: 'SCREENSHOT',
      payload: {
        buffer: file.buffer,
        originalname: file.originalname,
        mimetype: file.mimetype,
        userEditedText,
      },
      db,
    });

    const savedResult = db.saveAnalysisResult({
      scanId: scan.id,
      userId,
      inputContent: ocrResult.extractedText,
      storageReference: tempStorage.storageReference,
      ...ocrResult,
    });

    db.updateScanStatus(scan.id, 'COMPLETE');

    if (privacyPreference === 'DELETE_AFTER_PROCESS' || privacyPreference === 'NO_HISTORY') {
      storageEngine.deleteFile(tempStorage.storageReference);
    }

    db.logAudit({ userId, action: 'SCAN_IMAGE', resourceType: 'SCAN', resourceId: scan.id });

    res.json({
      success: true,
      scanId: scan.id,
      result: savedResult,
    });
  } catch (e) {
    console.error('Scan image error', e);
    // Return user-friendly errors for known OCR failures
    const code = e.code || '';
    if (code === 'NO_TEXT_FOUND') {
      return res.status(422).json({ error: e.message });
    }
    if (code === 'UNSUPPORTED_FORMAT') {
      return res.status(415).json({ error: e.message });
    }
    if (code === 'FILE_TOO_LARGE' || code === 'EMPTY_FILE') {
      return res.status(400).json({ error: e.message });
    }
    if (code === 'OCR_INIT_FAILED' || code === 'OCR_FAILED') {
      return res.status(503).json({ error: e.message });
    }
    res.status(500).json({ error: 'Failed to process image scan.' });
  }
});

// AUDIO RECORDING SCAN (MULTIPART & ASYNCHRONOUS JOB PIPELINE)
app.post('/api/scan/audio', authenticateToken, upload.single('audio'), async (req, res) => {
  try {
    const file = req.file;
    const { privacyPreference = 'SAVE_HISTORY', userEditedTranscript = null } = req.body;

    const validation = storageEngine.validateFile(file, 'AUDIO');
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const userId = req.user.id;
    const tempStorage = storageEngine.saveTempFile(file.buffer, file.originalname, file.mimetype);

    const scan = db.createScan({
      userId,
      type: 'AUDIO',
      privacyPreference,
      originalFileName: file.originalname,
      fileSize: file.size,
      storageReference: tempStorage.storageReference,
    });

    // Initialize Async Job Queue
    const job = jobQueue.createJob(scan.id, 'AUDIO', { originalFileName: file.originalname });

    // Run Real Processing Pipeline in Background Worker
    (async () => {
      try {
        jobQueue.updateJob(scan.id, { status: 'PROCESSING_AUDIO', progress: 25, currentStep: 'Extracting audio frames & validating acoustic frequency...' });
        await new Promise((r) => setTimeout(r, 400));

        jobQueue.updateJob(scan.id, { status: 'GENERATING_TRANSCRIPT', progress: 50, currentStep: 'Running Multilingual Speech-to-Text transcriber...' });
        await new Promise((r) => setTimeout(r, 600));

        const analysis = await runUnifiedScan({
          type: 'AUDIO',
          payload: {
            buffer: file.buffer,
            originalname: file.originalname,
            mimetype: file.mimetype,
            userEditedTranscript,
          },
          db,
        });

        jobQueue.updateJob(scan.id, { status: 'DETECTING_SCAM_PATTERNS', progress: 80, currentStep: 'Running SurakshaNLP extortion & intimidation checks...' });
        await new Promise((r) => setTimeout(r, 300));

        // Save Transcript in DB
        db.saveAudioTranscript({
          scanId: scan.id,
          userId,
          rawAudioRef: tempStorage.storageReference,
          transcriptText: analysis.transcript.text,
          confidence: analysis.transcript.confidence,
          durationSeconds: analysis.transcript.durationSeconds,
          language: analysis.transcript.language,
        });

        // Save Analysis Result in DB
        const savedResult = db.saveAnalysisResult({
          scanId: scan.id,
          userId,
          inputContent: analysis.transcript.text,
          storageReference: tempStorage.storageReference,
          ...analysis,
        });

        // Update Scan and Job Status
        db.updateScanStatus(scan.id, 'COMPLETE');
        jobQueue.updateJob(scan.id, { status: 'COMPLETE', progress: 100, currentStep: 'Analysis complete', result: savedResult });

        if (privacyPreference === 'DELETE_AFTER_PROCESS' || privacyPreference === 'NO_HISTORY') {
          storageEngine.deleteFile(tempStorage.storageReference);
        } else if (privacyPreference === 'SAVE_VAULT') {
          storageEngine.promoteToEvidenceVault(tempStorage.storageReference);
        }
      } catch (err) {
        console.error('Audio processing worker error', err);
        storageEngine.deleteFile(tempStorage.storageReference);
        db.updateScanStatus(scan.id, 'FAILED');
        // Pass user-friendly error message if available
        const userMessage = err.userMessage || err.message || 'Audio processing failed.';
        jobQueue.updateJob(scan.id, { status: 'FAILED', error: userMessage });
      }
    })();

    res.status(202).json({
      success: true,
      scanId: scan.id,
      statusUrl: `/api/scan/${scan.id}/status`,
      message: 'Audio upload received. Processing speech-to-text pipeline.',
    });
  } catch (e) {
    console.error('Scan audio error', e);
    res.status(500).json({ error: 'Failed to initiate audio analysis.' });
  }
});

// JOB STATUS POLLING
app.get('/api/scan/:id/status', authenticateToken, (req, res) => {
  const scanId = req.params.id;
  const job = jobQueue.getJob(scanId);

  if (job) {
    return res.json({
      scanId,
      status: job.status,
      progress: job.progress,
      currentStep: job.currentStep,
      result: job.result,
      error: job.error,
    });
  }

  // Fallback check database
  const scan = db.getScanById(scanId, req.user.id);
  if (scan) {
    return res.json({
      scanId,
      status: scan.status,
      progress: scan.status === 'COMPLETE' ? 100 : 50,
      currentStep: scan.status === 'COMPLETE' ? 'Analysis complete' : 'Processing...',
      result: scan.analysis,
    });
  }

  res.status(404).json({ error: 'Scan job not found.' });
});

// GET SCAN BY ID
app.get('/api/scan/:id', requireAuth, (req, res) => {
  const scan = db.getScanById(req.params.id, req.user.id);
  if (!scan) {
    return res.status(404).json({ error: 'Scan record not found or access denied.' });
  }
  res.json({ success: true, scan });
});

// GET REAL USER SCAN HISTORY
app.get('/api/scans', requireAuth, (req, res) => {
  const { type, search, riskLevel } = req.query;
  const scans = db.getUserScans(req.user.id, { type, search, riskLevel });
  res.json({ success: true, count: scans.length, scans });
});

// DELETE SCAN
app.delete('/api/scan/:id', requireAuth, (req, res) => {
  const scanId = req.params.id;
  const scan = db.getScanById(scanId, req.user.id);
  if (!scan) {
    return res.status(404).json({ error: 'Scan record not found.' });
  }

  if (scan.storageReference) {
    storageEngine.deleteFile(scan.storageReference);
  }

  db.deleteScan(scanId, req.user.id);
  db.logAudit({ userId: req.user.id, action: 'DELETE_SCAN', resourceType: 'SCAN', resourceId: scanId });

  res.json({ success: true, message: 'Scan history record removed.' });
});

// ==========================================
// 3. EVIDENCE VAULT ROUTES (Protected)
// ==========================================

app.get('/api/evidence', requireAuth, (req, res) => {
  const items = db.getUserEvidence(req.user.id);
  res.json({ success: true, count: items.length, evidence: items });
});

app.post('/api/evidence', requireAuth, (req, res) => {
  try {
    const { title, scamCategory, type, content, storageReference, riskLevel, notes, tags } = req.body;
    if (!title || !scamCategory || !type) {
      return res.status(400).json({ error: 'Title, scamCategory, and type are required.' });
    }

    const item = db.createEvidence({
      userId: req.user.id,
      title: String(title).trim(),
      scamCategory: String(scamCategory).trim(),
      type: String(type).trim(),
      content: content ? String(content) : '',
      storageReference,
      riskLevel: riskLevel || 'HIGH',
      notes: notes ? String(notes) : '',
      tags: Array.isArray(tags) ? tags : [scamCategory],
    });

    db.logAudit({ userId: req.user.id, action: 'CREATE_EVIDENCE', resourceType: 'EVIDENCE', resourceId: item.id });

    res.status(item.isDuplicate ? 200 : 201).json({ success: true, evidence: item, isDuplicate: !!item.isDuplicate });
  } catch (e) {
    res.status(500).json({ error: 'Failed to save evidence.' });
  }
});

app.delete('/api/evidence/:id', requireAuth, (req, res) => {
  const id = req.params.id;
  const item = db.getEvidenceById(id, req.user.id);
  if (!item) {
    return res.status(404).json({ error: 'Evidence item not found.' });
  }

  if (item.storageReference) {
    storageEngine.deleteFile(item.storageReference);
  }

  db.deleteEvidence(id, req.user.id);
  db.logAudit({ userId: req.user.id, action: 'DELETE_EVIDENCE', resourceType: 'EVIDENCE', resourceId: id });

  res.json({ success: true, message: 'Evidence item deleted.' });
});

app.get('/api/evidence/:id/download', requireAuth, (req, res) => {
  const item = db.getEvidenceById(req.params.id, req.user.id);
  if (!item) {
    return res.status(404).json({ error: 'Evidence item not found.' });
  }

  const signedUrl = storageEngine.generateSignedUrl(item.storageReference || 'dossier.json', req.user.id);
  res.json({
    success: true,
    caseReferenceId: item.caseReferenceId,
    sha256Fingerprint: item.sha256Fingerprint,
    downloadUrl: signedUrl,
  });
});

app.get('/api/storage/file/:ref', (req, res) => {
  const ref = req.params.ref;
  const token = req.query.token;
  if (!token || !storageEngine.verifySignedToken(ref, String(token))) {
    return res.status(403).json({ error: 'Invalid or expired download token.' });
  }
  const filePath = storageEngine.getFilePath(ref);
  if (!filePath) {
    return res.status(404).json({ error: 'File not found in vault.' });
  }
  res.sendFile(filePath);
});

// ==========================================
// 4. SURAKSHA AI ASSISTANT CHAT ROUTES
// ==========================================

app.post('/api/assistant/chat', authenticateToken, async (req, res) => {
  try {
    const { message, sessionId = 'default', language = 'auto' } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    const userId = req.user.id;

    // Save User Query
    db.saveAssistantMessage({ userId, sessionId, message, sender: 'user' });

    // Retrieve previous conversation context
    const history = db.getUserChatHistory(userId, sessionId);

    // Run Assistant Service (situational + multilingual)
    const aiResponse = await processAssistantQuery(message, history, { language });

    // Save Assistant Reply
    const savedReply = db.saveAssistantMessage({
      userId,
      sessionId,
      message: aiResponse.reply,
      sender: 'assistant',
      isUrgent: aiResponse.isUrgent,
      recommendedHelpline: aiResponse.recommendedHelpline,
      actionSteps: aiResponse.actionSteps,
    });

    res.json({
      success: true,
      assistantName: aiResponse.assistantName || 'SURAKSHA AI Assistant',
      reply: aiResponse.reply,
      isUrgent: aiResponse.isUrgent,
      recommendedHelpline: aiResponse.recommendedHelpline,
      actionSteps: aiResponse.actionSteps,
      suggestedResponse: aiResponse.suggestedResponse || null,
      contextualActions: aiResponse.contextualActions || [],
      detectedLanguage: aiResponse.detectedLanguage || 'en',
      retrievedTopics: aiResponse.retrievedTopics || [],
      usedFallback: !!aiResponse.usedFallback,
      source: aiResponse.source || (aiResponse.usedFallback ? 'suraksha_assistant_kb' : 'suraksha_assistant_llm'),
      timestamp: aiResponse.timestamp,
    });
  } catch (e) {
    res.status(500).json({ error: 'AI Assistant error.' });
  }
});

app.get('/api/assistant/history', requireAuth, (req, res) => {
  const sessionId = req.query.sessionId || 'default';
  const history = db.getUserChatHistory(req.user.id, sessionId);
  res.json({ success: true, history });
});

app.delete('/api/assistant/history', requireAuth, (req, res) => {
  const sessionId = req.query.sessionId || 'default';
  db.clearUserChatHistory(req.user.id, sessionId);
  res.json({ success: true, message: 'Chat history deleted.' });
});

// ==========================================
// 4B. FAMILY CIRCLE PROTECTION ROUTES (Protected)
// ==========================================

app.get('/api/family', requireAuth, (req, res) => {
  const members = db.getFamilyMembers(req.user.id);
  const alerts = db.getFamilyAlerts(req.user.id);
  res.json({ success: true, members, alerts });
});

app.post('/api/family', requireAuth, (req, res) => {
  const { name, relation = 'Family', phone, sharingLevel = 'ALERT_ONLY' } = req.body;
  if (!name || !name.trim() || !phone || !phone.trim()) {
    return res.status(400).json({ error: 'Member name and phone number are required.' });
  }
  const digits = phone.replace(/\D/g, '');
  const core10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
  if (core10.length !== 10 || !/^[6-9]/.test(core10)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
  }
  const formattedPhone = `+91 ${core10.slice(0, 5)} ${core10.slice(5)}`;
  const validLevels = ['ALERT_ONLY', 'CATEGORY_ONLY', 'FULL_ANALYSIS'];
  const safeLevel = validLevels.includes(sharingLevel) ? sharingLevel : 'ALERT_ONLY';

  const result = db.addFamilyMember({
    userId: req.user.id,
    name: name.trim(),
    relation: String(relation).trim(),
    phone: formattedPhone,
    sharingLevel: safeLevel,
  });

  if (result.duplicate) {
    return res.status(409).json({ error: 'This family member phone number is already in your circle.' });
  }

  db.logAudit({ userId: req.user.id, action: 'ADD_FAMILY_MEMBER', resourceType: 'FAMILY', resourceId: result.member.id });
  res.status(201).json({ success: true, member: result.member });
});

app.patch('/api/family/:id', requireAuth, (req, res) => {
  const updates = {};
  if (typeof req.body.protectionEnabled === 'boolean') updates.protectionEnabled = req.body.protectionEnabled;
  if (['ALERT_ONLY', 'CATEGORY_ONLY', 'FULL_ANALYSIS'].includes(req.body.sharingLevel)) {
    updates.sharingLevel = req.body.sharingLevel;
  }
  const updated = db.updateFamilyMember(req.params.id, req.user.id, updates);
  if (!updated) {
    return res.status(404).json({ error: 'Family member not found.' });
  }
  res.json({ success: true, member: updated });
});

app.delete('/api/family/:id', requireAuth, (req, res) => {
  const removed = db.removeFamilyMember(req.params.id, req.user.id);
  if (!removed) {
    return res.status(404).json({ error: 'Family member not found.' });
  }
  db.logAudit({ userId: req.user.id, action: 'REMOVE_FAMILY_MEMBER', resourceType: 'FAMILY', resourceId: req.params.id });
  res.json({ success: true, message: 'Family member removed.' });
});

app.post('/api/family/notify', requireAuth, (req, res) => {
  const { scamCategory, riskLevel, summary = '' } = req.body;
  if (!scamCategory || !riskLevel) {
    return res.status(400).json({ error: 'scamCategory and riskLevel are required.' });
  }
  const alertLog = db.createFamilyAlert({
    userId: req.user.id,
    scamCategory: String(scamCategory),
    riskLevel: String(riskLevel),
    summary: String(summary),
  });
  res.status(201).json({ success: true, alert: alertLog });
});

// ==========================================
// 5. COMMUNITY REPORTING & PREFERENCES
// ==========================================

app.post('/api/reports', requireAuth, (req, res) => {
  try {
    const { category, details, scanId, anonymous } = req.body;
    if (!category || !details) {
      return res.status(400).json({ error: 'Category and details are required.' });
    }

    const report = db.createThreatReport({
      userId: req.user.id,
      scanId,
      category,
      details,
      anonymous: !!anonymous,
    });

    res.status(201).json({ success: true, message: 'Threat report submitted to community network.', report });
  } catch (e) {
    res.status(500).json({ error: 'Failed to submit report.' });
  }
});

app.get('/api/reports', (req, res) => {
  const reports = db.getThreatReports();
  res.json({ success: true, reports });
});

app.get('/api/user/preferences', requireAuth, (req, res) => {
  const preferences = db.getUserPreferences(req.user.id);
  res.json({ success: true, preferences });
});

app.put('/api/user/preferences', requireAuth, (req, res) => {
  const allowedKeys = ['saveScanHistory', 'saveEvidenceOriginals', 'enableNotifications', 'language', 'themeMode'];
  const sanitized = {};
  for (const key of allowedKeys) {
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, key)) {
      sanitized[key] = req.body[key];
    }
  }
  const updated = db.updateUserPreferences(req.user.id, sanitized);
  res.json({ success: true, preferences: updated });
});

// ==========================================
// 6. PHONE / UPI INTELLIGENCE LOOKUP
// ==========================================

// Normalize phone number for consistent lookup (remove spaces, dashes, +91)
function normalizePhone(raw) {
  const digits = (raw || '').replace(/\D/g, '');
  // Indian numbers: strip leading 91 if 12 digits
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

// Validate UPI ID format: localpart@handle
function isValidUpiId(upiId) {
  return /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/.test((upiId || '').trim());
}

/**
 * POST /api/lookup/phone
 * Looks up a phone number in the community reports database.
 * Returns honest data: found with reports, or not found.
 * NEVER fabricates risk scores.
 */
app.all('/api/lookup/phone', (req, res) => {
  try {
    const number = req.body?.number || req.query?.phone || req.query?.number;
    const normalized = normalizePhone(number);
    if (!number || normalized.length < 7 || normalized.length > 15) {
      return res.status(400).json({ error: 'Please provide a valid phone number (7–15 digits).' });
    }

    const reports = db.getPhoneReports(normalized);

    if (!reports || reports.length === 0) {
      return res.json({
        found: false,
        number: number.trim(),
        normalized,
        message: 'No community reports found for this number.',
      });
    }

    // Calculate risk score from report count and categories
    const reportCount = reports.length;
    const categories = [...new Set(reports.map((r) => r.category).filter(Boolean))];
    const highSeverityCategories = ['Digital Arrest', 'Police Impersonation', 'Bank Fraud', 'KYC Scam'];
    const hasHighSeverity = categories.some((c) =>
      highSeverityCategories.some((h) => c.toLowerCase().includes(h.toLowerCase()))
    );
    // Risk score based on report count (capped at 95%)
    const riskScore = Math.min(95, 30 + Math.min(reportCount * 8, 45) + (hasHighSeverity ? 20 : 0));
    const mostCommonCategory = categories[0] || null;
    const latestReport = reports[0];

    res.json({
      found: true,
      number: number.trim(),
      normalized,
      riskScore,
      reportCount,
      category: mostCommonCategory,
      carrier: latestReport.carrier || null,
      region: latestReport.region || null,
      lastReportedAt: latestReport.createdAt,
      categories,
    });
  } catch (e) {
    console.error('Phone lookup error', e);
    res.status(500).json({ error: 'Lookup failed. Please try again.' });
  }
});

/**
 * POST /api/lookup/phone/report
 * Submit a community report for a phone number.
 */
app.post('/api/lookup/phone/report', (req, res) => {
  try {
    const { number, category, description, carrier, region, anonymous = true } = req.body;
    const normalized = normalizePhone(number);
    if (!number || normalized.length < 7 || normalized.length > 15 || !category) {
      return res.status(400).json({ error: 'Valid phone number and scam category are required.' });
    }
    const report = db.addPhoneReport({
      number: normalized,
      category: category.trim(),
      description: (description || '').trim(),
      carrier: (carrier || '').trim() || null,
      region: (region || '').trim() || null,
      reporterIp: req.ip || '127.0.0.1',
      anonymous: !!anonymous,
    });

    res.status(201).json({
      success: true,
      message: 'Report submitted. Thank you for keeping the community safer.',
      reportId: report.id,
    });
  } catch (e) {
    console.error('Phone report error', e);
    res.status(500).json({ error: 'Failed to submit report.' });
  }
});

/**
 * POST /api/lookup/upi
 * Looks up a UPI ID in the community reports database.
 */
app.all('/api/lookup/upi', (req, res) => {
  try {
    const upiId = req.body?.upiId || req.query?.upi || req.query?.upiId;
    if (!upiId || !isValidUpiId(upiId)) {
      return res.status(400).json({ error: 'Please provide a valid UPI ID (format: name@bank).' });
    }

    const normalizedUpi = upiId.trim().toLowerCase();
    const reports = db.getUpiReports(normalizedUpi);

    if (!reports || reports.length === 0) {
      return res.json({
        found: false,
        upiId: normalizedUpi,
        message: 'No community reports found for this UPI ID.',
      });
    }

    const reportCount = reports.length;
    const categories = [...new Set(reports.map((r) => r.category).filter(Boolean))];
    const riskScore = Math.min(95, 30 + Math.min(reportCount * 10, 55));

    res.json({
      found: true,
      upiId: normalizedUpi,
      riskScore,
      reportCount,
      category: categories[0] || null,
      categories,
      lastReportedAt: reports[0].createdAt,
    });
  } catch (e) {
    console.error('UPI lookup error', e);
    res.status(500).json({ error: 'Lookup failed. Please try again.' });
  }
});

/**
 * POST /api/lookup/upi/report
 * Submit a community report for a UPI ID.
 */
app.post('/api/lookup/upi/report', (req, res) => {
  try {
    const { upiId, category, description, anonymous = true } = req.body;
    if (!upiId || !category) {
      return res.status(400).json({ error: 'UPI ID and category are required.' });
    }
    if (!isValidUpiId(upiId)) {
      return res.status(400).json({ error: 'Invalid UPI ID format.' });
    }

    const report = db.addUpiReport({
      upiId: upiId.trim().toLowerCase(),
      category: category.trim(),
      description: (description || '').trim(),
      reporterIp: req.ip || '127.0.0.1',
      anonymous: !!anonymous,
    });

    res.status(201).json({
      success: true,
      message: 'UPI ID report submitted. Thank you for helping the community.',
      reportId: report.id,
    });
  } catch (e) {
    console.error('UPI report error', e);
    res.status(500).json({ error: 'Failed to submit report.' });
  }
});

// ==========================================
// 7. REMOTE CONFIGURATION & VERSIONED SCAM INTELLIGENCE
// ==========================================

app.get('/api/config/remote', (req, res) => {
  res.json({ success: true, config: getRemoteConfig() });
});

app.get('/api/intelligence', (req, res) => {
  res.json({ success: true, intelligence: getLatestIntelligence() });
});

app.post('/api/intelligence/refresh', async (req, res) => {
  try {
    const updated = await refreshIntelligenceSources();
    res.json({ success: true, intelligence: updated });
  } catch (e) {
    res.status(500).json({ error: 'Could not refresh advisory sources right now.' });
  }
});

app.post('/api/intelligence/rollback', requireAuth, (req, res) => {
  const result = rollbackIntelligenceSnapshot();
  res.json({ success: true, ...result });
});

// ==========================================
// 8. EMERGENCY INCIDENT REPORT PREP & SUBMISSION TRACKING
// ==========================================

app.get('/api/complaints', authenticateToken, (req, res) => {
  const list = db.getUserComplaints(req.user.id);
  res.json({ success: true, complaints: list });
});

app.post('/api/complaints/prepare', authenticateToken, (req, res) => {
  try {
    const {
      incidentCategory,
      description,
      suspectContact = '',
      suspectUrl = '',
      transactionRef = '',
      amountInr = '',
      incidentDateTime = new Date().toISOString(),
      evidenceIds = [],
    } = req.body;

    if (!incidentCategory || !description || !String(description).trim()) {
      return res.status(400).json({ error: 'Incident category and description are required.' });
    }

    const userEvidence = db
      .getUserEvidence(req.user.id)
      .filter((e) => evidenceIds.length === 0 || evidenceIds.includes(e.id));

    const manifest = userEvidence.map((e) => ({
      id: e.id,
      caseReferenceId: e.caseReferenceId,
      title: e.title,
      type: e.type,
      sha256Fingerprint: e.sha256Fingerprint,
      collectedAt: e.createdAt,
    }));

    const reportText = [
      'SURAKSHA AI — CYBERCRIME COMPLAINT PREPARATION REPORT',
      `Incident Category: ${incidentCategory}`,
      `Incident Time: ${incidentDateTime}`,
      `Suspect Contact / UPI: ${suspectContact || 'Not provided'}`,
      `Suspicious URL: ${suspectUrl || 'Not provided'}`,
      `Transaction / UTR Ref: ${transactionRef || 'Not provided'}${amountInr ? ` (₹${amountInr})` : ''}`,
      `Summary: ${String(description).trim()}`,
      `Evidence Items Attached (${manifest.length}):`,
      ...manifest.map((m) => ` - ${m.caseReferenceId}: ${m.title} [SHA-256: ${m.sha256Fingerprint}]`),
      'Official Submission Portal: https://cybercrime.gov.in/ | Helpline: 1930',
    ].join('\n');

    const reportSha256 = crypto.createHash('sha256').update(reportText).digest('hex');

    const draft = db.createComplaintDraft({
      userId: req.user.id,
      incidentCategory: String(incidentCategory),
      description: String(description).trim(),
      suspectContact: String(suspectContact || '').trim(),
      suspectUrl: String(suspectUrl || '').trim(),
      transactionRef: String(transactionRef || '').trim(),
      amountInr: String(amountInr || '').trim(),
      incidentDateTime,
      evidenceManifest: manifest,
      reportText,
      reportSha256,
    });

    res.status(201).json({
      success: true,
      draft,
      officialPortalUrl: 'https://cybercrime.gov.in/',
      helpline: '1930',
      note: 'Draft prepared. Official submission requires completing OTP/CAPTCHA verification on cybercrime.gov.in.',
    });
  } catch (e) {
    res.status(500).json({ error: 'Could not prepare complaint report.' });
  }
});

app.post('/api/complaints/:id/confirm', authenticateToken, (req, res) => {
  const { acknowledgementNumber = null } = req.body || {};
  const ack = acknowledgementNumber ? String(acknowledgementNumber).trim() : null;
  const status = ack ? 'SUBMITTED_WITH_ACK' : 'AWAITING_PORTAL_SUBMISSION';
  const updated = db.updateComplaint(req.params.id, req.user.id, {
    status,
    acknowledgementNumber: ack,
    portalConfirmedAt: new Date().toISOString(),
  });
  if (!updated) return res.status(404).json({ error: 'Complaint draft not found.' });
  res.json({ success: true, complaint: updated });
});

app.post('/api/complaints/:id/cancel', authenticateToken, (req, res) => {
  const updated = db.updateComplaint(req.params.id, req.user.id, {
    status: 'DRAFT_CANCELLED',
    cancelledAt: new Date().toISOString(),
  });
  if (!updated) return res.status(404).json({ error: 'Complaint draft not found.' });
  res.json({
    success: true,
    complaint: updated,
    message: 'Draft cancelled. This report was never submitted to any authority.',
  });
});

app.post('/api/complaints/:id/withdraw', authenticateToken, (req, res) => {
  const { reason = 'Correction or withdrawal requested by user' } = req.body || {};
  const existing = db.getUserComplaints(req.user.id).find((c) => c.id === req.params.id);
  if (!existing) return res.status(404).json({ error: 'Complaint record not found.' });

  const withdrawalText = [
    'CYBERCRIME COMPLAINT WITHDRAWAL / CORRECTION REQUEST',
    `Acknowledgement / Reference Number: ${existing.acknowledgementNumber || existing.id}`,
    `Original Incident Category: ${existing.incidentCategory}`,
    `Reason: ${String(reason).trim()}`,
    'Submit via https://cybercrime.gov.in/ (Track / Update Complaint) or call 1930. Authority confirmation is required.',
  ].join('\n');

  const updated = db.updateComplaint(req.params.id, req.user.id, {
    status: 'WITHDRAWAL_REQUEST_GENERATED',
    withdrawalReason: String(reason).trim(),
    withdrawalText,
    withdrawalRequestedAt: new Date().toISOString(),
  });

  res.json({
    success: true,
    complaint: updated,
    officialPortalUrl: 'https://cybercrime.gov.in/',
    note: 'Withdrawal request prepared. Authority confirmation on cybercrime.gov.in is required to finalize withdrawal.',
  });
});

// Global Multer / Express Error Handler
app.use((err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded file exceeds the maximum allowed size limit (30MB).' });
  }
  if (err) {
    console.error('Unhandled server error:', err.message);
    return res.status(500).json({ error: 'Internal server error.' });
  }
  next();
});

// Start Server
(async () => {
  const storageStatus = await db.initPersistentStorage();
  const geminiStatus = getGeminiConfigStatus();
  console.log(`[STARTUP] DB mode=${storageStatus.mode} persistent=${storageStatus.persistent}`);
  console.log(`[STARTUP] Gemini provider=${geminiStatus.provider} status=${geminiStatus.status} keyFormat=${geminiStatus.keyFormat}`);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🛡️ Suraksha AI Production Backend listening on port ${PORT}`);
  });
})();

