/**
 * Suraksha AI — Audio Analysis Pipeline
 * 
 * Real pipeline:
 * 1. Validate audio file (format, size)
 * 2. Transcribe speech to text via STT service (AssemblyAI / Whisper)
 * 3. Run SurakshaNLP / ML threat analysis on transcript
 * 4. Extract voice-specific threat indicators (digital arrest patterns, etc.)
 *
 * IMPORTANT: No fake transcripts. If STT is not configured or fails, the
 * caller receives an honest error, not a fabricated "CBI arrest" script.
 */

const { analyzeTextMessage } = require('./messageAnalysisService');
const { transcribeAudioBuffer, validateAudioInput } = require('./sttService');

/**
 * Analyze an audio recording for scam/extortion content.
 *
 * @param {Buffer} audioBuffer - Raw audio bytes
 * @param {string} originalFilename - Original filename (for format detection)
 * @param {string} mimeType - MIME type of the audio (e.g. 'audio/mpeg')
 * @param {string|null} userEditedTranscript - If user manually typed/corrected transcript
 * @returns {object} Full analysis result including transcript and threat indicators
 */
async function analyzeAudioRecording(audioBuffer, originalFilename, mimeType = '', userEditedTranscript = null) {
  // If user provided a manual transcript, skip STT (use their text directly)
  if (userEditedTranscript && userEditedTranscript.trim().length > 5) {
    const sttData = {
      transcriptText: userEditedTranscript.trim(),
      confidence: 1.0, // User-provided = 100% confidence
      durationSeconds: 0,
      language: 'user-provided',
      wordCount: userEditedTranscript.trim().split(/\s+/).length,
      provider: 'manual',
    };
    return await buildAnalysisResult(sttData, userEditedTranscript.trim());
  }

  // Step 1: Validate audio before sending to STT
  const validation = validateAudioInput(audioBuffer, mimeType);
  if (!validation.valid) {
    throw Object.assign(new Error(validation.userMessage), { code: 'INVALID_INPUT' });
  }

  // Step 2: Real speech-to-text transcription
  // This will throw with a user-friendly error if:
  // - No STT API key configured
  // - Audio format unsupported
  // - Empty speech / silence
  // - API unavailable
  // - Timeout
  const sttData = await transcribeAudioBuffer(audioBuffer, originalFilename, mimeType);

  return await buildAnalysisResult(sttData, sttData.transcriptText);
}

/**
 * Build the full analysis result from STT output.
 */
async function buildAnalysisResult(sttData, transcriptText) {
  // Step 3: NLP / ML threat analysis on the transcript text
  const nlpResult = await analyzeTextMessage(transcriptText);

  // Step 4: Extract voice-modality-specific threat indicators
  const lower = transcriptText.toLowerCase();
  const voiceIndicators = [];

  // Digital Arrest threat
  if (/digital arrest|skype|supreme court|virtual hearing/i.test(lower)) {
    voiceIndicators.push('Digital Arrest extortion script pattern detected');
  }
  // Isolation tactic
  if (/call disconnect mat karna|kisi ko phone mat|don't tell anyone|family ko mat batana/i.test(lower)) {
    voiceIndicators.push('Isolation tactic: caller instructing victim not to contact family');
  }
  // Distress injection
  if (/bachao|sobbing|crying|rona|help me|mujhe bachao/i.test(lower)) {
    voiceIndicators.push('Emotional distress sound / voice mimicry pattern detected');
  }
  // Fake authority indicators
  if (/cbi|ncb|crime branch|narcotics|dcp|custom|courier|contraband/i.test(lower)) {
    voiceIndicators.push('Fake law enforcement / authority impersonation');
  }
  // OTP / payment urgency
  if (/otp|upi pin|account band|emergency transfer|security deposit/i.test(lower)) {
    voiceIndicators.push('Financial coercion: immediate payment or OTP demand');
  }
  // Aadhaar/PAN abuse
  if (/aadhaar|pan card|passport|kyc|biometric/i.test(lower)) {
    voiceIndicators.push('Identity document exploitation attempt');
  }

  return {
    ...nlpResult,
    sourceType: 'AUDIO',
    transcript: {
      text: transcriptText,
      confidence: sttData.confidence,
      durationSeconds: sttData.durationSeconds || 0,
      language: sttData.language || 'unknown',
      wordCount: sttData.wordCount || transcriptText.split(/\s+/).length,
      provider: sttData.provider || 'unknown',
      isUserEdited: sttData.provider === 'manual',
    },
    voiceIndicators,
  };
}

module.exports = {
  analyzeAudioRecording,
};
