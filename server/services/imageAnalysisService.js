/**
 * Suraksha AI — Image & Screenshot OCR Analysis Pipeline
 *
 * Real pipeline:
 * 1. Receive image buffer from multipart upload
 * 2. Run Tesseract.js OCR to extract text
 * 3. Run SurakshaNLP threat analysis on extracted text
 *
 * If no text is found in the image, returns a clear error
 * so the user knows OCR could not extract content.
 *
 * No fake OCR text. No hardcoded screenshot transcripts.
 */

const { analyzeTextMessage } = require('./messageAnalysisService');

// Tesseract.js is loaded lazily to avoid startup delay
let tesseractWorker = null;

/**
 * Initialize Tesseract.js worker (lazy, only when first image is processed).
 * Supports English and Hindi (Devanagari).
 */
async function getTesseractWorker() {
  if (tesseractWorker) return tesseractWorker;

  try {
    const Tesseract = require('tesseract.js');
    // Use English + Hindi for best Indian context coverage
    tesseractWorker = await Tesseract.createWorker(['eng', 'hin'], 1, {
      logger: () => {}, // Silence progress logs
    });
    return tesseractWorker;
  } catch (initErr) {
    console.error('[OCR] Tesseract.js initialization failed:', initErr.message);
    throw Object.assign(
      new Error('OCR service initialization failed. Tesseract.js may not be installed.'),
      { code: 'OCR_INIT_FAILED' }
    );
  }
}

/**
 * Extract text from an image buffer using Tesseract.js OCR.
 * Returns { text, confidence } or throws with user-friendly error.
 */
async function extractTextFromImage(fileBuffer, mimeType = 'image/jpeg') {
  if (!fileBuffer || fileBuffer.length === 0) {
    throw Object.assign(new Error('The image file appears to be empty.'), { code: 'EMPTY_FILE' });
  }

  const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
  if (fileBuffer.length > MAX_SIZE) {
    throw Object.assign(
      new Error('Image is too large. Please use an image under 10 MB.'),
      { code: 'FILE_TOO_LARGE' }
    );
  }

  // Validate MIME type
  const supportedTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/tiff']);
  const type = (mimeType || '').toLowerCase().split(';')[0].trim();
  if (type && !supportedTypes.has(type)) {
    throw Object.assign(
      new Error(`Image format "${type}" is not supported. Please use JPEG, PNG, or WebP.`),
      { code: 'UNSUPPORTED_FORMAT' }
    );
  }

  try {
    const worker = await getTesseractWorker();
    const { data } = await worker.recognize(fileBuffer);
    const rawText = (data.text || '').trim();
    const confidence = data.confidence || 0;

    // Tesseract returns low confidence for images with no text
    if (!rawText || rawText.length < 5 || confidence < 10) {
      throw Object.assign(
        new Error("We couldn't find readable text in this image. Try a clearer screenshot, or type the text manually."),
        { code: 'NO_TEXT_FOUND' }
      );
    }

    // Clean up OCR artifacts: multiple spaces, garbled chars
    const cleanedText = rawText
      .replace(/[ \t]{3,}/g, '  ') // Collapse many spaces
      .replace(/\n{3,}/g, '\n\n') // Collapse many newlines
      .trim();

    return { text: cleanedText, confidence: Math.round(confidence) };
  } catch (err) {
    if (err.code) throw err; // Already a user-friendly error
    console.error('[OCR] Tesseract error:', err.message);
    throw Object.assign(
      new Error('OCR processing failed. Please try a different image.'),
      { code: 'OCR_FAILED' }
    );
  }
}

/**
 * Full image analysis pipeline.
 * 
 * @param {Buffer} fileBuffer - Image buffer from multipart upload
 * @param {string} originalFilename - For MIME type fallback
 * @param {string} mimeType - MIME type from upload
 * @param {string|null} userEditedText - If user manually typed/corrected text
 */
async function analyzeScreenshotImage(fileBuffer, originalFilename = '', mimeType = '', userEditedText = null) {
  let extractedText;
  let ocrConfidence = 100; // 100% if user provided text

  if (userEditedText && userEditedText.trim().length >= 5) {
    // User provided text directly — skip OCR
    extractedText = userEditedText.trim();
  } else {
    // Run real OCR
    try {
      const ocrResult = await extractTextFromImage(fileBuffer, mimeType);
      extractedText = ocrResult.text;
      ocrConfidence = ocrResult.confidence;
    } catch (ocrErr) {
      // If no text found, check if user provided any text as fallback
      if (userEditedText && userEditedText.trim()) {
        extractedText = userEditedText.trim();
        ocrConfidence = 100;
      } else {
        // Re-throw the user-friendly OCR error
        throw ocrErr;
      }
    }
  }

  // Run threat analysis on the extracted text
  const nlpResult = await analyzeTextMessage(extractedText);

  return {
    ...nlpResult,
    extractedText,
    ocrConfidence,
    ocrIsUserProvided: !!(userEditedText && userEditedText.trim()),
    sourceType: 'SCREENSHOT',
  };
}

module.exports = {
  extractTextFromImage,
  analyzeScreenshotImage,
};
