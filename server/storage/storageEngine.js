const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BASE_VAULT = path.join(__dirname, '../../storage_vault');
const TEMP_VAULT = path.join(BASE_VAULT, 'temp');
const EVIDENCE_VAULT = path.join(BASE_VAULT, 'evidence');

// Ensure storage paths exist
[BASE_VAULT, TEMP_VAULT, EVIDENCE_VAULT].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// In-memory signed tokens for secure file retrieval
const signedTokens = new Map();

// Periodic cleanup of expired signed download tokens and orphaned temp uploads (>1h)
setInterval(() => {
  const now = Date.now();
  for (const [tok, data] of signedTokens.entries()) {
    if (now > data.expiresAt) signedTokens.delete(tok);
  }
  try {
    if (fs.existsSync(TEMP_VAULT)) {
      for (const file of fs.readdirSync(TEMP_VAULT)) {
        const full = path.join(TEMP_VAULT, file);
        const st = fs.statSync(full);
        if (st.isFile() && now - st.mtimeMs > 60 * 60 * 1000) {
          fs.unlinkSync(full);
        }
      }
    }
  } catch {}
}, 15 * 60 * 1000).unref();

class StorageEngine {
  constructor() {
    this.allowedImageMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    this.allowedAudioMimes = [
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/wave',
      'audio/x-wav',
      'audio/mp4',
      'audio/x-m4a',
      'audio/m4a',
      'audio/ogg',
      'audio/opus',
      'audio/aac',
      'audio/webm',
      'audio/flac',
      'audio/3gpp',
      'application/octet-stream',
    ];
  }

  validateFile(file, type) {
    if (!file) {
      return { valid: false, error: 'No file was provided in request.' };
    }

    if (type === 'IMAGE') {
      if (!this.allowedImageMimes.includes(file.mimetype) && !file.originalname.match(/\.(jpg|jpeg|png|webp)$/i)) {
        return { valid: false, error: 'Unsupported image format. Allowed: JPG, PNG, WEBP.' };
      }
      if (file.size > 10 * 1024 * 1024) {
        return { valid: false, error: 'Image exceeds maximum 10MB upload limit.' };
      }
    } else if (type === 'AUDIO') {
      const cleanMime = (file.mimetype || '').toLowerCase().split(';')[0].trim();
      if (!this.allowedAudioMimes.includes(cleanMime) && !file.originalname.match(/\.(mp3|wav|m4a|ogg|aac|webm|flac|opus|3gp)$/i)) {
        return { valid: false, error: 'Unsupported audio format. Allowed: MP3, WAV, M4A, AAC, OGG, FLAC.' };
      }
      if (file.size > 50 * 1024 * 1024) {
        return { valid: false, error: 'Audio recording exceeds maximum 50MB upload limit.' };
      }
    }

    return { valid: true };
  }

  saveTempFile(buffer, originalName, mimeType) {
    const ext = path.extname(originalName) || (mimeType.includes('audio') ? '.mp3' : '.png');
    const fileId = `tmp_${crypto.randomBytes(12).toString('hex')}${ext}`;
    const targetPath = path.join(TEMP_VAULT, fileId);

    fs.writeFileSync(targetPath, buffer);

    return {
      storageReference: fileId,
      fullPath: targetPath,
      fileSize: buffer.length,
      mimeType,
    };
  }

  promoteToEvidenceVault(tempStorageRef) {
    const sourcePath = path.join(TEMP_VAULT, tempStorageRef);
    if (!fs.existsSync(sourcePath)) {
      return null;
    }

    const evidenceRef = tempStorageRef.replace('tmp_', 'ev_');
    const targetPath = path.join(EVIDENCE_VAULT, evidenceRef);

    fs.copyFileSync(sourcePath, targetPath);

    return {
      storageReference: evidenceRef,
      fullPath: targetPath,
    };
  }

  deleteFile(storageReference) {
    try {
      const tempPath = path.join(TEMP_VAULT, storageReference);
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);

      const evPath = path.join(EVIDENCE_VAULT, storageReference);
      if (fs.existsSync(evPath)) fs.unlinkSync(evPath);

      return true;
    } catch (e) {
      console.warn('Error deleting storage file', e);
      return false;
    }
  }

  generateSignedUrl(storageReference, userId, expiresInSeconds = 3600) {
    const token = crypto.randomBytes(24).toString('hex');
    const expiresAt = Date.now() + expiresInSeconds * 1000;

    signedTokens.set(token, {
      storageReference,
      userId,
      expiresAt,
    });

    return `/api/storage/file/${storageReference}?token=${token}`;
  }

  verifySignedToken(storageReference, token, userId) {
    if (!signedTokens.has(token)) return false;
    const data = signedTokens.get(token);

    if (Date.now() > data.expiresAt) {
      signedTokens.delete(token);
      return false;
    }

    if (data.storageReference !== storageReference) return false;
    if (userId && data.userId !== userId) return false;

    return true;
  }

  getFilePath(storageReference) {
    const evPath = path.join(EVIDENCE_VAULT, storageReference);
    if (fs.existsSync(evPath)) return evPath;

    const tempPath = path.join(TEMP_VAULT, storageReference);
    if (fs.existsSync(tempPath)) return tempPath;

    return null;
  }
}

const storageEngine = new StorageEngine();
module.exports = storageEngine;
