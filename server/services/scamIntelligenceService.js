/**
 * Suraksha AI — Versioned Scam Intelligence & Advisory Service (Layer A Cloud)
 *
 * Prioritizes official Indian cybersecurity & financial authorities:
 * - cybercrime.gov.in / I4C (Indian Cyber Crime Coordination Centre)
 * - cert-in.org.in (CERT-In)
 * - rbi.org.in (Reserve Bank of India)
 * - npci.org.in (NPCI UPI Safety)
 * - sancharsaathi.gov.in (Department of Telecommunications)
 *
 * Supports:
 * - Versioned intelligence snapshots with SHA-256 deduplication
 * - Periodic advisory source checks (respecting access policies & timeouts)
 * - Rollback to previous verified snapshot
 * - Honest lastUpdated & source metadata (never claims real-time when periodic)
 */

const crypto = require('crypto');

const OFFICIAL_SOURCES = [
  { id: 'i4c', name: 'I4C / National Cybercrime Portal', url: 'https://cybercrime.gov.in/' },
  { id: 'certin', name: 'CERT-In', url: 'https://www.cert-in.org.in/' },
  { id: 'rbi', name: 'Reserve Bank of India (Be(A)Ware)', url: 'https://www.rbi.org.in/' },
  { id: 'npci', name: 'NPCI UPI Safety', url: 'https://www.npci.org.in/' },
  { id: 'sanchar', name: 'Sanchar Saathi (DoT)', url: 'https://sancharsaathi.gov.in/' },
];

const BASELINE_INTELLIGENCE_ITEMS = [
  {
    id: 'intel_digital_arrest_2026',
    title: 'Digital Arrest Video-Call Extortion',
    category: 'DIGITAL_ARREST',
    severity: 'CRITICAL',
    confidence: 96,
    sourceName: 'I4C / cybercrime.gov.in',
    sourceUrl: 'https://cybercrime.gov.in/',
    publishedAt: '2026-10-01',
    techniques: ['Fake CBI/Police/NCB video calls', 'Victim isolation ("do not hang up")', 'Fake RBI/Supreme Court clearance deposit'],
    indicators: ['digital arrest', 'skype verification', 'narcotics parcel', 'security deposit clearance'],
    recommendation: 'Hang up immediately. Indian law enforcement never conducts digital arrests or bail settlements on video calls. Dial 1930.',
  },
  {
    id: 'intel_apk_bank_2026',
    title: 'Malicious Banking / RTO / PM-Kisan APK Distribution',
    category: 'MALICIOUS_APK',
    severity: 'CRITICAL',
    confidence: 95,
    sourceName: 'CERT-In',
    sourceUrl: 'https://www.cert-in.org.in/',
    publishedAt: '2026-11-12',
    techniques: ['WhatsApp `.apk` delivery disguised as bank KYC, traffic challan, or wedding invite', 'SMS-forwarding spyware stealing OTPs'],
    indicators: ['.apk', 'rto-challan.apk', 'sbi-kyc.apk', 'pmkisan.apk'],
    recommendation: 'Never install `.apk` files shared over WhatsApp or SMS. Enable Google Play Protect.',
  },
  {
    id: 'intel_upi_qr_collect_2026',
    title: 'QR Code & UPI Collect Fraud (Refund / Marketplace Trap)',
    category: 'QR_UPI_FRAUD',
    severity: 'HIGH',
    confidence: 94,
    sourceName: 'NPCI UPI Safety',
    sourceUrl: 'https://www.npci.org.in/',
    publishedAt: '2026-09-18',
    techniques: ['Pre-filled payment QR sent to seller on OLX/Quikr', 'Claiming UPI PIN is needed to receive refund'],
    indicators: ['scan qr to receive', 'enter upi pin for refund', 'upi://pay?pa='],
    recommendation: 'Scanning a QR code or entering a UPI PIN ONLY sends money—never receives funds.',
  },
  {
    id: 'intel_remote_access_2026',
    title: 'Screen-Sharing / Remote Access Customer Care Scam',
    category: 'REMOTE_ACCESS',
    severity: 'CRITICAL',
    confidence: 95,
    sourceName: 'Reserve Bank of India (RBI)',
    sourceUrl: 'https://www.rbi.org.in/',
    publishedAt: '2026-08-25',
    techniques: ['Fake customer-care helpline found via search ads', 'Coercing user to install AnyDesk/QuickSupport/TeamViewer'],
    indicators: ['anydesk', 'quicksupport', 'teamviewer', '9-digit code'],
    recommendation: 'Never install screen-sharing apps on a caller instruction. Only use verified official bank helplines.',
  },
  {
    id: 'intel_sim_trai_2026',
    title: 'TRAI / DoT SIM Deactivation & Chakshu Impersonation',
    category: 'GOVERNMENT_IMPERSONATION',
    severity: 'HIGH',
    confidence: 92,
    sourceName: 'Sanchar Saathi (DoT)',
    sourceUrl: 'https://sancharsaathi.gov.in/',
    publishedAt: '2026-10-15',
    techniques: ['Automated IVR claiming mobile number will disconnect in 2 hours', 'Escalation to fake police station'],
    indicators: ['trai disconnection', 'sim block in 2 hours', 'press 9 for officer'],
    recommendation: 'DoT/TRAI does not disconnect numbers via automated IVR or ask for Aadhaar over calls. Report on Sanchar Saathi Chakshu.',
  },
  {
    id: 'intel_electricity_2026',
    title: 'Nighttime Electricity Disconnection SMS Fraud',
    category: 'UTILITY_FRAUD',
    severity: 'HIGH',
    confidence: 93,
    sourceName: 'CyberDost (MHA)',
    sourceUrl: 'https://cybercrime.gov.in/',
    publishedAt: '2026-07-30',
    techniques: ['SMS from 10-digit personal number threatening 9:30 PM power cut', 'Directs user to call scammer or install remote tool'],
    indicators: ['power cut 9:30 pm', 'electricity officer', 'bijli bill unpaid'],
    recommendation: 'Verify bills only inside official DISCOM portals or trusted UPI billers.',
  },
];

let versionCounter = 1;
const snapshots = [
  {
    version: '2026.12.1',
    createdAt: new Date().toISOString(),
    updateType: 'baseline',
    sourceStatus: OFFICIAL_SOURCES.map((s) => ({ ...s, lastChecked: null, status: 'CONFIGURED' })),
    items: BASELINE_INTELLIGENCE_ITEMS.map((item) => ({
      ...item,
      hash: crypto.createHash('sha256').update(`${item.id}:${item.title}:${item.indicators.join('|')}`).digest('hex'),
    })),
  },
];

function getLatestIntelligence() {
  const current = snapshots[snapshots.length - 1];
  return {
    version: current.version,
    totalVersions: snapshots.length,
    lastUpdated: current.createdAt,
    cadence: 'Periodic cloud advisory checks (not real-time scraping)',
    officialSources: OFFICIAL_SOURCES,
    sourceStatus: current.sourceStatus,
    items: current.items,
  };
}

/**
 * Periodically checks reachability of official Indian advisory portals
 * without violating terms or scraping arbitrary social media.
 */
async function refreshIntelligenceSources() {
  const current = snapshots[snapshots.length - 1];
  const checkedAt = new Date().toISOString();
  const statusResults = await Promise.all(
    OFFICIAL_SOURCES.map(async (src) => {
      try {
        const res = await fetch(src.url, {
          method: 'HEAD',
          signal: AbortSignal.timeout(4500),
          headers: { 'User-Agent': 'SurakshaAI-AdvisoryChecker/1.0' },
        });
        return {
          ...src,
          lastChecked: checkedAt,
          status: res.ok ? 'REACHABLE' : `HTTP_${res.status}`,
        };
      } catch {
        return {
          ...src,
          lastChecked: checkedAt,
          status: 'UNREACHABLE',
        };
      }
    })
  );

  // Deduplicate existing + baseline items via SHA-256
  const seen = new Set();
  const deduped = [];
  for (const item of current.items) {
    if (!seen.has(item.hash)) {
      seen.add(item.hash);
      deduped.push(item);
    }
  }

  versionCounter += 1;
  const newSnapshot = {
    version: `2026.12.${versionCounter}`,
    createdAt: checkedAt,
    updateType: 'periodic_source_check',
    sourceStatus: statusResults,
    items: deduped,
  };
  snapshots.push(newSnapshot);
  if (snapshots.length > 10) snapshots.shift();

  return getLatestIntelligence();
}

function rollbackIntelligenceSnapshot() {
  if (snapshots.length <= 1) {
    return { rolledBack: false, reason: 'Already at baseline snapshot.', current: getLatestIntelligence() };
  }
  snapshots.pop();
  return { rolledBack: true, current: getLatestIntelligence() };
}

module.exports = {
  getLatestIntelligence,
  refreshIntelligenceSources,
  rollbackIntelligenceSnapshot,
};
