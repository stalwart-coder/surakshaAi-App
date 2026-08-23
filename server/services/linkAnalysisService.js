// Real URL & Phishing Inspector Service
const url = require('url');

const KNOWN_LEGIT_DOMAINS = ['onlinesbi.sbi', 'sbi.co.in', 'hdfcbank.com', 'icicibank.com', 'incometax.gov.in', 'cybercrime.gov.in', 'uidai.gov.in'];

const SUSPICIOUS_KEYWORDS = ['kyc', 'update', 'yono', 'netbanking', 'login', 'secure', 'verify', 'reward', 'pan-card', 'apk', 'claim', 'lottery'];

const SUSPICIOUS_TLDS = ['.top', '.xyz', '.site', '.club', '.online', '.buzz', '.vip', '.info', '.cc', '.live'];

function analyzeUrl(urlString) {
  let formatted = urlString.trim();
  if (!formatted.startsWith('http://') && !formatted.startsWith('https://')) {
    formatted = 'https://' + formatted;
  }

  let parsed;
  try {
    parsed = new url.URL(formatted);
  } catch (e) {
    return {
      isValidUrl: false,
      riskLevel: 'CRITICAL',
      riskScore: 92,
      isScam: true,
      scamCategory: 'MALFORMED_DECEPTIVE_URL',
      detectedLanguages: [{ name: 'English', percentage: 100, scriptType: 'Latin' }],
      indicators: ['Malformed URL syntax', 'Potential exploit injection'],
      manipulationTactics: [{ id: 't-url', name: 'URL Obfuscation', intensity: 'HIGH', description: 'Malformed domain hiding real destination.' }],
      explanation: 'The provided URL contains malformed or obfuscated characters intended to bypass security filters.',
      immediateAction: 'Do NOT open this link in your browser.',
      stepByStepPlaybook: ['Do not click or paste this URL into your browser.', 'Block the sender.'],
      officialSourceWarning: 'CERT-In Advisory: "Never access banking portals through unverified web links."',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  // Check if genuine domain
  const isLegit = KNOWN_LEGIT_DOMAINS.some((d) => hostname === d || hostname.endsWith('.' + d));
  if (isLegit) {
    return {
      isValidUrl: true,
      riskLevel: 'SAFE',
      riskScore: 5,
      isScam: false,
      scamCategory: 'VERIFIED_LEGITIMATE_DOMAIN',
      detectedLanguages: [{ name: 'English', percentage: 100, scriptType: 'Latin' }],
      indicators: ['Verified domain signature: ' + hostname],
      manipulationTactics: [],
      explanation: `The domain "${hostname}" is a verified authentic Indian banking / government portal.`,
      immediateAction: 'Safe to proceed. Verify SSL certificate lock in browser address bar.',
      stepByStepPlaybook: ['Check for https:// in address bar.', 'Proceed normally.'],
      officialSourceWarning: null,
    };
  }

  // Phishing heuristics
  const triggers = [];
  let riskScore = 40;

  // 1. TLD risk
  if (SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld))) {
    triggers.push('High-risk cheap TLD often abused for disposable phishing campaigns.');
    riskScore += 25;
  }

  // 2. Brand impersonation
  const brands = ['sbi', 'hdfc', 'icici', 'axis', 'yono', 'incometax', 'uidai'];
  for (const b of brands) {
    if (hostname.includes(b) && !hostname.endsWith(`.${b}.com`) && !hostname.endsWith(`.${b}.co.in`) && !hostname.endsWith(`.${b}.sbi`)) {
      triggers.push(`Brand Impersonation: Domain contains "${b}" but is not official.`);
      riskScore += 35;
      break;
    }
  }

  // 3. Keywords in path or subdomain
  for (const kw of SUSPICIOUS_KEYWORDS) {
    if (path.includes(kw) || hostname.includes(kw)) {
      triggers.push(`Suspicious credential extraction keyword: "${kw}"`);
      riskScore += 15;
      break;
    }
  }

  // 4. IP address as host
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
    triggers.push('Raw IP address host instead of registered domain name.');
    riskScore += 30;
  }

  riskScore = Math.min(99, riskScore);
  const isScam = riskScore >= 50;
  const riskLevel = riskScore >= 80 ? 'CRITICAL' : riskScore >= 60 ? 'HIGH' : riskScore >= 40 ? 'SUSPICIOUS' : 'LOW';

  return {
    isValidUrl: true,
    riskLevel,
    riskScore,
    isScam,
    scamCategory: isScam ? 'PHISHING_LINK_IMPERSONATION' : 'UNVERIFIED_EXTERNAL_LINK',
    detectedLanguages: [{ name: 'English', percentage: 100, scriptType: 'Latin' }],
    indicators: triggers,
    manipulationTactics: isScam
      ? [{ id: 't-phish', name: 'Homograph Domain Spoofing', intensity: 'HIGH', description: 'Imitating reputable institutions to deceive citizens.' }]
      : [],
    explanation: isScam
      ? `This URL displays strong indicators of a malicious phishing clone designed to capture banking or personal credentials.`
      : 'This link is an external unverified domain. Exercise caution.',
    immediateAction: isScam
      ? 'DO NOT OPEN THIS LINK. It is a fraudulent phishing site.'
      : 'Verify sender before clicking.',
    stepByStepPlaybook: [
      'Do not tap or submit credentials on this website.',
      'Check your genuine account details on the bank official mobile app.',
      'Report phishing URL to CERT-In (incident@cert-in.org.in).',
    ],
    officialSourceWarning: 'Reserve Bank of India: "Never access net banking through search engine links or SMS URLs."',
  };
}

module.exports = {
  analyzeUrl,
};
