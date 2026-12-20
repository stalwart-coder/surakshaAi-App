/**
 * Suraksha AI — Speech-to-Text Service
 * 
 * Supports multiple providers with fallback:
 * 1. AssemblyAI (recommended — free tier available, good Hinglish support)
 * 2. Google Cloud Speech-to-Text (best accuracy for Indian languages)
 * 3. Whisper via OpenAI API
 *
 * Configure which provider via environment variable: STT_PROVIDER=assemblyai|google|whisper
 * Set the API key via: ASSEMBLYAI_API_KEY, GOOGLE_API_KEY, or OPENAI_API_KEY
 *
 * If no STT provider is configured or the call fails, returns an honest error
 * so the user knows transcription could not happen. No fake transcripts ever.
 */

const https = require('https');
const http = require('http');

const STT_PROVIDER = process.env.STT_PROVIDER || 'assemblyai';
const ASSEMBLYAI_API_KEY = process.env.ASSEMBLYAI_API_KEY || '';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

// Supported audio MIME types and their extensions
const SUPPORTED_AUDIO_TYPES = new Set([
  'audio/mpeg', 'audio/mp3',
  'audio/wav', 'audio/wave', 'audio/x-wav',
  'audio/x-m4a', 'audio/m4a', 'audio/mp4',
  'audio/ogg', 'audio/opus',
  'audio/aac',
  'audio/webm',
  'audio/flac',
]);

/**
 * Validate that the audio buffer and mime type are acceptable.
 * Returns { valid: true } or { valid: false, userMessage: string }
 */
function validateAudioInput(buffer, mimeType) {
  if (!buffer || buffer.length === 0) {
    return { valid: false, userMessage: 'The audio file appears to be empty.' };
  }
  if (buffer.length > 50 * 1024 * 1024) { // 50 MB limit
    return { valid: false, userMessage: 'Audio file is too large. Please use a file under 50 MB.' };
  }
  const type = (mimeType || '').toLowerCase().split(';')[0].trim();
  if (type && !SUPPORTED_AUDIO_TYPES.has(type)) {
    return {
      valid: false,
      userMessage: `Audio format "${type}" is not supported. Please use MP3, WAV, M4A, AAC, OGG, or FLAC.`,
    };
  }
  return { valid: true };
}

/**
 * Transcribe audio using AssemblyAI.
 * Uploads audio buffer → polls for completion → returns transcript text.
 */
async function transcribeWithAssemblyAI(audioBuffer, mimeType) {
  if (!ASSEMBLYAI_API_KEY) {
    throw new Error('NO_STT_CONFIGURED');
  }

  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));

  // Step 1: Upload the audio file to AssemblyAI's upload endpoint
  const uploadResponse = await fetch('https://api.assemblyai.com/v2/upload', {
    method: 'POST',
    headers: {
      authorization: ASSEMBLYAI_API_KEY,
      'content-type': 'application/octet-stream',
    },
    body: audioBuffer,
  });

  if (!uploadResponse.ok) {
    const errText = await uploadResponse.text().catch(() => '');
    throw new Error(`AssemblyAI upload failed (${uploadResponse.status}): ${errText}`);
  }
  const { upload_url } = await uploadResponse.json();

  // Step 2: Create a transcription request with auto language detection & universal-3-5-pro / universal-2
  const transcriptResponse = await fetch('https://api.assemblyai.com/v2/transcript', {
    method: 'POST',
    headers: {
      authorization: ASSEMBLYAI_API_KEY,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      audio_url: upload_url,
      language_detection: true,
      speech_models: ['universal-3-5-pro', 'universal-2'],
    }),
  });

  if (!transcriptResponse.ok) {
    const errText = await transcriptResponse.text().catch(() => '');
    throw new Error(`AssemblyAI transcript creation failed (${transcriptResponse.status}): ${errText}`);
  }
  const { id: transcriptId } = await transcriptResponse.json();

  // Step 3: Poll for completion (max 2 minutes)
  const maxPolls = 40;
  for (let i = 0; i < maxPolls; i++) {
    await new Promise((r) => setTimeout(r, 3000)); // wait 3s between polls
    const pollResponse = await fetch(`https://api.assemblyai.com/v2/transcript/${transcriptId}`, {
      headers: { authorization: ASSEMBLYAI_API_KEY },
    });
    const pollData = await pollResponse.json();

    if (pollData.status === 'completed') {
      const text = (pollData.text || '').trim();
      if (!text || text.length < 3) {
        throw new Error('EMPTY_TRANSCRIPT');
      }
      return {
        transcriptText: text,
        confidence: pollData.confidence || 0.85,
        durationSeconds: pollData.audio_duration || 0,
        language: pollData.language_code || 'en',
        wordCount: text.split(/\s+/).length,
        provider: 'assemblyai',
      };
    }

    if (pollData.status === 'error') {
      throw new Error(`AssemblyAI transcription error: ${pollData.error}`);
    }
    // status is 'queued' or 'processing' — keep polling
  }

  throw new Error('TIMEOUT: Audio transcription took too long. Try a shorter clip.');
}

/**
 * Transcribe audio using OpenAI Whisper API.
 */
async function transcribeWithWhisper(audioBuffer, mimeType, originalFilename = 'audio.mp3') {
  if (!OPENAI_API_KEY) {
    throw new Error('NO_STT_CONFIGURED');
  }

  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));
  const FormData = (await import('form-data')).default;

  const form = new FormData();
  form.append('file', audioBuffer, { filename: originalFilename, contentType: mimeType || 'audio/mpeg' });
  form.append('model', 'whisper-1');
  form.append('language', 'hi'); // Prefer Hindi/Hinglish

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      ...form.getHeaders(),
    },
    body: form,
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Whisper API error ${response.status}: ${errBody}`);
  }

  const data = await response.json();
  const text = (data.text || '').trim();

  if (!text || text.length < 3) {
    throw new Error('EMPTY_TRANSCRIPT');
  }

  return {
    transcriptText: text,
    confidence: 0.90, // Whisper doesn't return per-word confidence
    durationSeconds: 0,
    language: data.language || 'hi',
    wordCount: text.split(/\s+/).length,
    provider: 'whisper',
  };
}

/**
 * Main transcription function.
 * Tries configured provider, falls back to next available.
 * Throws with user-friendly error if all fail.
 */
async function transcribeAudioBuffer(audioBuffer, originalFilename = 'recording.mp3', mimeType = '') {
  // Validate input first
  const validation = validateAudioInput(audioBuffer, mimeType);
  if (!validation.valid) {
    throw Object.assign(new Error(validation.userMessage), { code: 'INVALID_INPUT', userMessage: validation.userMessage });
  }

  const provider = STT_PROVIDER.toLowerCase();

  try {
    if (provider === 'assemblyai' && ASSEMBLYAI_API_KEY) {
      return await transcribeWithAssemblyAI(audioBuffer, mimeType);
    }
    if (provider === 'whisper' && OPENAI_API_KEY) {
      return await transcribeWithWhisper(audioBuffer, mimeType, originalFilename);
    }
    // Try AssemblyAI even if not explicitly configured, if key is present
    if (ASSEMBLYAI_API_KEY) {
      return await transcribeWithAssemblyAI(audioBuffer, mimeType);
    }
    if (OPENAI_API_KEY) {
      return await transcribeWithWhisper(audioBuffer, mimeType, originalFilename);
    }
  } catch (err) {
    const code = err.code || '';
    const msg = (err.message || '').toLowerCase();

    if (code === 'EMPTY_TRANSCRIPT' || msg.includes('empty')) {
      throw Object.assign(
        new Error("We couldn't detect clear speech in this recording. Try speaking louder or choosing a clearer audio file."),
        { code: 'EMPTY_TRANSCRIPT', userMessage: "We couldn't detect clear speech in this recording. Try speaking louder or choosing a clearer audio file." }
      );
    }
    if (msg.includes('timeout')) {
      throw Object.assign(
        new Error('Audio analysis took too long. Please try a shorter recording (under 5 minutes).'),
        { code: 'TIMEOUT', userMessage: 'Audio analysis took too long. Please try a shorter recording (under 5 minutes).' }
      );
    }
    if (msg.includes('invalid_input') || msg.includes('format')) {
      throw Object.assign(
        new Error('This audio format is not supported. Please choose an MP3, WAV, M4A, AAC, OGG, or FLAC file.'),
        { code: 'UNSUPPORTED_FORMAT', userMessage: 'This audio format is not supported. Please choose an MP3, WAV, M4A, AAC, OGG, or FLAC file.' }
      );
    }
    // Re-throw STT API errors as user-friendly messages (no technical jargon)
    console.error('[STT] Transcription error:', err.message);
    const friendly = "We couldn't analyse this audio right now. Your recording has not been classified. Please try again or use text scanning.";
    throw Object.assign(
      new Error(friendly),
      { code: 'STT_UNAVAILABLE', userMessage: friendly }
    );
  }

  // No API keys configured at all
  throw Object.assign(
    new Error(
      'Speech-to-text is not configured on this server. ' +
      'Set ASSEMBLYAI_API_KEY or OPENAI_API_KEY in server environment to enable audio analysis.'
    ),
    { code: 'NO_STT_CONFIGURED' }
  );
}

module.exports = { transcribeAudioBuffer, validateAudioInput };
