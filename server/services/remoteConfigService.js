/**
 * Suraksha AI — Safe Remote Configuration Service (Layer A Cloud)
 *
 * Controls non-native settings that can safely evolve without rebuilding the APK:
 * - Feature availability flags (never activates unsupported native features)
 * - Maintenance notices
 * - Assistant & intelligence version metadata
 * - Recommended user safety banner
 */

const { getLatestIntelligence } = require('./scamIntelligenceService');

function getRemoteConfig() {
  const intel = getLatestIntelligence();
  return {
    configVersion: '2026.12.1',
    minSupportedRuntimeVersion: '1.0.0',
    maintenanceMode: false,
    maintenanceMessage: null,
    assistantVersion: 'suraksha-assistant-v2',
    scamIntelligenceVersion: intel.version,
    scamIntelligenceUpdatedAt: intel.lastUpdated,
    features: {
      textScanner: true,
      linkScanner: true,
      qrScanner: true,
      imageOcrScanner: true,
      audioFileScanner: Boolean(process.env.ASSEMBLYAI_API_KEY || process.env.OPENAI_API_KEY),
      liveCallGuard: Boolean(process.env.ASSEMBLYAI_API_KEY || process.env.OPENAI_API_KEY),
      assistantChat: true,
      scamIntelligenceFeed: true,
      emergencyReportPrep: true,
    },
    safetyNotice:
      'National Cyber Crime Helpline: 1930 | Official Portal: https://cybercrime.gov.in/',
    supportedScanners: ['TEXT', 'LINK', 'SCREENSHOT', 'QR', 'AUDIO', 'CALL_GUARD', 'PHONE', 'UPI'],
  };
}

module.exports = {
  getRemoteConfig,
};
