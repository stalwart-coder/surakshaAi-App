// Real URL & Phishing Inspector Service
const url = require('url');

const KNOWN_LEGIT_DOMAINS = [
  'onlinesbi.sbi', 'sbi.co.in', 'hdfcbank.com', 'icicibank.com',
  'axisbank.com', 'pnbindia.in', 'incometax.gov.in', 'cybercrime.gov.in', 'uidai.gov.in',
  'epfindia.gov.in', 'gov.in', 'npci.org.in'
];

const URL_SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'rb.gy', 'cutt.ly', 'ow.ly'];

const SUSPICIOUS_KEYWORDS = ['kyc', 'update', 'yono', 'netbanking', 'login', 'secure', 'verify', 'reward', 'pan-card', 'apk', 'claim', 'lottery'];

const SUSPICIOUS_TLDS = ['.top', '.xyz', '.site', '.club', '.online', '.buzz', '.vip', '.info', '.cc', '.live', '.icu', '.work'];

function analyzeUrl(urlString) {
  const rawInput = (urlString || '').trim();
  const hasExplicitHttp = rawInput.toLowerCase().startsWith('http://');
  let formatted = rawInput;
  if (!/^https?:\/\//i.test(formatted)) {
    formatted = 'https://' + formatted;
  }

  let parsed;
  try {
    parsed = new url.URL(formatted);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      throw new Error('Invalid hostname');
    }
  } catch (e) {
    return {
      isValidUrl: false,
      riskLevel: 'CRITICAL',
      riskScore: 92,
      isScam: true,
      scamCategory: 'MALFORMED_DECEPTIVE_URL',
      detectedLanguages: [{ name: 'English', percentage: 100, scriptType: 'Latin' }],
      indicators: ['Malformed URL syntax', 'Missing valid domain extension'],
      manipulationTactics: [{ id: 't-url', name: 'URL Obfuscation', intensity: 'HIGH', description: 'Malformed domain hiding real destination.' }],
      urlAnalysis: {
        domain: rawInput,
        isBrandMismatch: false,
        isShortened: false,
        hasPunycode: false,
        suspiciousSubdomains: [],
        safePreviewUrl: rawInput,
      },
      explanation: 'The provided URL contains malformed syntax or lacks a valid registered domain.',
      immediateAction: 'Do NOT open this link in your browser.',
      stepByStepPlaybook: ['Do not click or paste this URL into your browser.', 'Block the sender.'],
      officialSourceWarning: 'CERT-In Advisory: "Never access banking portals through unverified web links."',
      source: 'offline_heuristic',
      modelVersion: 'SurakshaLink-Inspector-v2.0',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname.toLowerCase();

  const isLegit = KNOWN_LEGIT_DOMAINS.some((d) => hostname === d || hostname.endsWith('.' + d));
  if (isLegit && !hasExplicitHttp) {
    return {
      isValidUrl: true,
      riskLevel: 'SAFE',
      riskScore: 5,
      isScam: false,
      scamCategory: 'VERIFIED_LEGITIMATE_DOMAIN',
      detectedLanguages: [{ name: 'English', percentage: 100, scriptType: 'Latin' }],
      indicators: ['Verified domain signature: ' + hostname],
      manipulationTactics: [],
      urlAnalysis: {
        domain: hostname,
        isBrandMismatch: false,
        isShortened: false,
        hasPunycode: false,
        suspiciousSubdomains: [],
        safePreviewUrl: `https://${hostname}`,
      },
      explanation: `The domain "${hostname}" matches a verified authentic Indian banking or government portal.`,
      immediateAction: 'Safe to proceed. Verify HTTPS lock in your browser address bar.',
      stepByStepPlaybook: ['Check for https:// in address bar.', 'Proceed normally.'],
      officialSourceWarning: null,
      source: 'offline_heuristic',
      modelVersion: 'SurakshaLink-Inspector-v2.0',
    };
  }

  const triggers = [];
  let riskScore = 10;
  let isBrandMismatch = false;
  let isShortened = false;
  let hasPunycode = false;
  const suspiciousSubdomains = [];

  if (URL_SHORTENERS.some((s) => hostname === s || hostname.endsWith('.' + s))) {
    isShortened = true;
    triggers.push('URL Shortener Detected: Conceals true destination domain.');
    riskScore += 35;
  }

  if (SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld))) {
    triggers.push(`High-Risk TLD (${hostname.slice(hostname.lastIndexOf('.'))}): Frequently used in disposable phishing campaigns.`);
    riskScore += 30;
  }

  const brands = {
    sbi: 'onlinesbi.sbi',
    yono: 'onlinesbi.sbi',
    hdfc: 'hdfcbank.com',
    icici: 'icicibank.com',
    axis: 'axisbank.com',
    pnb: 'pnbindia.in',
    incometax: 'incometax.gov.in',
    uidai: 'uidai.gov.in',
    epfo: 'epfindia.gov.in',
  };
  for (const [b, official] of Object.entries(brands)) {
    if (hostname.includes(b) && hostname !== official && !hostname.endsWith('.' + official)) {
      isBrandMismatch = true;
      triggers.push(`Brand Impersonation: Contains "${b.toUpperCase()}" but is NOT official domain "${official}".`);
      riskScore += 55;
      break;
    }
  }

  if (hostname.includes('xn--')) {
    hasPunycode = true;
    triggers.push('Homograph Punycode Trap (xn--): Disguised non-ASCII characters mimicking legitimate brands.');
    riskScore += 45;
  }

  const matchedKw = SUSPICIOUS_KEYWORDS.filter((kw) => pathname.includes(kw) || hostname.includes(kw));
  if (matchedKw.length > 0) {
    triggers.push(`Suspicious credential/action keywords in URL: ${matchedKw.join(', ')}`);
    riskScore += 15;
  }

  if (hasExplicitHttp && (isBrandMismatch || matchedKw.length > 0)) {
    triggers.push('Insecure HTTP protocol used for sensitive credential or banking request.');
    riskScore += 15;
  }

  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
    triggers.push('Raw IP address host instead of registered domain name.');
    riskScore += 35;
  }

  const parts = hostname.split('.');
  if (parts.length > 3) {
    suspiciousSubdomains.push(...parts.slice(0, -2));
    triggers.push(`Deep subdomain nesting (${parts.length - 2} levels) often used to hide real domain.`);
    riskScore += 15;
  }

  riskScore = Math.min(98, Math.max(10, riskScore));

  let riskLevel = 'LOW';
  if (riskScore >= 80) riskLevel = 'CRITICAL';
  else if (riskScore >= 60) riskLevel = 'HIGH';
  else if (riskScore >= 35) riskLevel = 'MEDIUM';
  else if (riskScore >= 20) riskLevel = 'LOW';

  const isScam = riskLevel === 'CRITICAL' || riskLevel === 'HIGH' || riskLevel === 'MEDIUM';

  return {
    isValidUrl: true,
    riskLevel,
    riskScore,
    confidence: 68, // Heuristic-only without external threat-intel verification
    isScam,
    scamCategory: isBrandMismatch
      ? 'BRAND_IMPERSONATION_PHISHING'
      : hasPunycode
      ? 'HOMOGRAPH_PUNYCODE_TRAP'
      : isShortened
      ? 'SHORTENED_OBFUSCATED_LINK'
      : isScam
      ? 'SUSPICIOUS_PHISHING_URL'
      : 'UNVERIFIED_DOMAIN',
    detectedLanguages: [{ name: 'English', percentage: 100, scriptType: 'Latin' }],
    indicators: triggers.length > 0 ? triggers : ['No high-risk phishing markers found locally; external reputation not verified.'],
    manipulationTactics: isScam
      ? [{ id: 't-link', name: 'Deceptive Domain Spoofing', intensity: riskScore >= 75 ? 'EXTREME' : 'HIGH', description: 'URL uses spoofing, suspicious TLD, or obfuscation.' }]
      : [],
    urlAnalysis: {
      domain: hostname,
      isBrandMismatch,
      isShortened,
      hasPunycode,
      hasRawIp: /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname),
      suspiciousSubdomains,
      safePreviewUrl: `https://${hostname}`,
      redirectChain: [],
      finalUrl: formatted,
      threatIntel: {
        checked: false,
        verdict: 'UNAVAILABLE',
        note: 'External threat-intelligence API is not configured. Domain is treated as LOW (unverified), not SAFE.',
      },
    },
    explanation:
      triggers.length > 0
        ? `Link inspection flagged ${triggers.length} risk indicator(s): ${triggers[0]}`
        : `No high-risk phishing indicators detected for "${hostname}", but external threat intelligence was unavailable so this URL is NOT guaranteed safe.`,
    immediateAction: isScam
      ? 'Do NOT open this link or enter any personal/banking information.'
      : 'Proceed with caution and verify the website authenticity before entering credentials.',
    stepByStepPlaybook: isScam
      ? [
          'Do not open the URL in your browser.',
          'Never download APK files from unverified links.',
          'Use your official banking app or type the official domain manually.',
        ]
      : ['Verify the SSL certificate and exact domain spelling before entering credentials.'],
    officialSourceWarning: isBrandMismatch
      ? 'CERT-In Advisory: "Verify exact domain names. Official Indian banks use .sbi, .co.in, or verified .com domains."'
      : null,
    source: 'offline_heuristic',
    modelVersion: 'SurakshaLink-Inspector-v2.1',
  };
}

/**
 * Safely follows HTTP redirects with strict limits (max 3 hops, 3.5s timeout, HEAD/GET without downloading body).
 * Blocks localhost / private IP SSRF targets.
 */
function isPrivateHostname(hostname) {
  const h = (hostname || '').toLowerCase();
  if (h === 'localhost' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

async function inspectRedirects(startUrl, maxHops = 3) {
  const chain = [startUrl];
  let current = startUrl;

  for (let hop = 0; hop < maxHops; hop++) {
    let parsed;
    try {
      parsed = new url.URL(current);
    } catch {
      break;
    }
    if (!['http:', 'https:'].includes(parsed.protocol) || isPrivateHostname(parsed.hostname)) {
      break;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(current, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'SurakshaAI-LinkInspector/2.1' },
      });
      clearTimeout(timeoutId);

      const location = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && location) {
        const nextUrl = new url.URL(location, current).toString();
        if (chain.includes(nextUrl)) break;
        chain.push(nextUrl);
        current = nextUrl;
      } else {
        break;
      }
    } catch {
      break;
    }
  }

  return { chain, finalUrl: current };
}

/**
 * Optional Google Safe Browsing v4 lookup (only when GOOGLE_SAFE_BROWSING_KEY is set).
 */
async function checkGoogleSafeBrowsing(targetUrl) {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_KEY || '';
  if (!apiKey) {
    return { checked: false, verdict: 'NOT_CONFIGURED' };
  }
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          client: { clientId: 'suraksha-ai', clientVersion: '2.1.0' },
          threatInfo: {
            threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
            platformTypes: ['ANY_PLATFORM'],
            threatEntryTypes: ['URL'],
            threatEntries: [{ url: targetUrl }],
          },
        }),
      }
    );
    clearTimeout(timeoutId);

    if (!res.ok) {
      return { checked: false, provider: 'Google Safe Browsing', verdict: 'ERROR', note: `HTTP ${res.status}` };
    }
    const data = await res.json();
    const matches = Array.isArray(data.matches) ? data.matches : [];
    if (matches.length > 0) {
      return {
        checked: true,
        provider: 'Google Safe Browsing',
        verdict: 'MALICIOUS',
        threatTypes: matches.map((m) => m.threatType),
      };
    }
    return { checked: true, provider: 'Google Safe Browsing', verdict: 'CLEAN' };
  } catch (e) {
    return { checked: false, provider: 'Google Safe Browsing', verdict: 'UNAVAILABLE', note: e.message };
  }
}

/**
 * Full async URL analysis:
 * 1. Structural heuristic inspection
 * 2. Safe redirect resolution (max 3 hops, SSRF-protected)
 * 3. Re-inspect final destination if redirected
 * 4. Optional threat-intelligence check (Google Safe Browsing)
 */
async function analyzeUrlAsync(urlString, options = { followRedirects: true }) {
  const base = analyzeUrl(urlString);
  if (!base.isValidUrl) return base;

  const formatted = /^https?:\/\//i.test((urlString || '').trim())
    ? urlString.trim()
    : `https://${urlString.trim()}`;

  let redirectChain = [formatted];
  let finalUrl = formatted;

  if (options.followRedirects !== false) {
    const redir = await inspectRedirects(formatted, 3);
    redirectChain = redir.chain;
    finalUrl = redir.finalUrl;

    if (redirectChain.length > 1) {
      const destCheck = analyzeUrl(finalUrl);
      base.indicators = Array.from(
        new Set([
          ...base.indicators,
          `Redirect detected (${redirectChain.length - 1} hop${redirectChain.length > 2 ? 's' : ''}) → ${destCheck.urlAnalysis?.domain || finalUrl}`,
          ...(destCheck.riskScore > base.riskScore ? destCheck.indicators : []),
        ])
      );
      if (destCheck.riskScore > base.riskScore) {
        base.riskScore = destCheck.riskScore;
        base.riskLevel = destCheck.riskLevel;
        base.isScam = destCheck.isScam;
        base.scamCategory = destCheck.scamCategory;
      } else if (base.urlAnalysis?.isShortened && destCheck.urlAnalysis?.isBrandMismatch) {
        base.riskScore = Math.max(base.riskScore, 90);
        base.riskLevel = 'CRITICAL';
        base.isScam = true;
      }
    }
  }

  const ti = await checkGoogleSafeBrowsing(finalUrl);
  if (ti.checked && ti.verdict === 'MALICIOUS') {
    base.riskScore = 98;
    base.riskLevel = 'CRITICAL';
    base.confidence = 95;
    base.isScam = true;
    base.scamCategory = 'CONFIRMED_MALICIOUS_URL';
    base.indicators = [`Google Safe Browsing flagged this URL: ${(ti.threatTypes || []).join(', ')}`, ...base.indicators];
    base.explanation = `Threat intelligence confirmed this URL is malicious (${(ti.threatTypes || []).join(', ')}). Do NOT open it.`;
  } else if (ti.checked && ti.verdict === 'CLEAN' && base.riskScore < 20) {
    base.confidence = 88;
  }

  base.urlAnalysis = {
    ...base.urlAnalysis,
    redirectChain,
    finalUrl,
    threatIntel: ti,
  };

  return base;
}

module.exports = {
  analyzeUrl,
  analyzeUrlAsync,
};
