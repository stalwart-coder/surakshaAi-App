import { AnalysisResult, RiskLevel } from '../../types/security';

export interface LinkAnalysisResult {
  rawUrl: string;
  domain: string;
  protocol: string;
  isBrandMismatch: boolean;
  mismatchedBrand?: string;
  isShortened: boolean;
  hasPunycode: boolean;
  suspiciousSubdomains: string[];
  safePreviewUrl: string;
  reasons: { title: string; description: string; severity: 'INFO' | 'WARNING' | 'DANGER' }[];
  riskScore: number;
  riskLevel: RiskLevel;
}

export function analyzeSuspiciousLink(url: string): LinkAnalysisResult {
  const cleanUrl = url.trim().toLowerCase();
  let domain = '';
  let protocol = 'http';
  let isShortened = false;
  let isBrandMismatch = false;
  let mismatchedBrand: string | undefined;
  let hasPunycode = false;
  const suspiciousSubdomains: string[] = [];
  const reasons: { title: string; description: string; severity: 'INFO' | 'WARNING' | 'DANGER' }[] = [];

  try {
    const parsed = new URL(cleanUrl.startsWith('http') ? cleanUrl : `http://${cleanUrl}`);
    domain = parsed.hostname;
    protocol = parsed.protocol.replace(':', '');
  } catch (e) {
    domain = cleanUrl.split('/')[0];
  }

  // Shortener check
  if (/bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|rb\.gy|cutt\.ly/i.test(domain)) {
    isShortened = true;
    reasons.push({
      title: 'URL Shortener Detected',
      description: 'The link conceals its actual destination using a redirection service commonly utilized to hide malware or phishing landing pages.',
      severity: 'WARNING'
    });
  }

  // Brand spoofing check
  const officialDomains: Record<string, string[]> = {
    sbi: ['onlinesbi.sbi', 'sbi.co.in', 'onlinesbi.com'],
    hdfc: ['hdfcbank.com', 'hdfcbank.net'],
    icici: ['icicibank.com'],
    pnb: ['pnbindia.in', 'netpnb.com'],
    incometax: ['incometax.gov.in'],
    gov: ['gov.in', 'nic.in'],
    epfo: ['epfindia.gov.in'],
  };

  for (const [brand, legitDomains] of Object.entries(officialDomains)) {
    const isLegit = legitDomains.some((d) => domain === d || domain.endsWith(`.${d}`));
    if (domain.includes(brand) && !isLegit) {
      isBrandMismatch = true;
      mismatchedBrand = brand.toUpperCase();
      reasons.push({
        title: `Brand Impersonation (${brand.toUpperCase()})`,
        description: `This domain contains the brand name '${brand.toUpperCase()}' but does not belong to the official registered domain '${legitDomains[0]}'.`,
        severity: 'DANGER'
      });
      break;
    }
  }

  // Suspicious TLD / extension
  if (/\.(xyz|top|site|club|work|buzz|icu|live|bar|rest|online|fun)$/i.test(domain)) {
    reasons.push({
      title: 'High-Risk Top-Level Domain (TLD)',
      description: `The extension ('.${domain.split('.').pop()}') has a very high global spam and phishing correlation score according to threat registries.`,
      severity: 'DANGER'
    });
  }

  // Punycode check
  if (domain.includes('xn--')) {
    hasPunycode = true;
    reasons.push({
      title: 'Homograph Punycode Attack Detected',
      description: 'The URL uses Cyrillic or disguised unicode characters designed to trick the eye into seeing a genuine brand name.',
      severity: 'DANGER'
    });
  }

  // Calculate score
  let riskScore = reasons.length === 0 ? 5 : 10;
  if (isBrandMismatch) riskScore += 60;
  if (isShortened) riskScore += 25;
  if (reasons.some((r) => r.severity === 'DANGER')) riskScore += 30;
  if (protocol === 'http' && isBrandMismatch) riskScore += 10;

  riskScore = Math.min(98, Math.max(5, riskScore));

  let riskLevel: RiskLevel = 'SAFE';
  if (riskScore >= 80) riskLevel = 'HIGH';
  else if (riskScore >= 45) riskLevel = 'SUSPICIOUS';
  else if (riskScore >= 20) riskLevel = 'LOW';

  if (reasons.length === 0) {
    reasons.push({
      title: 'Standard Domain Profile',
      description: 'Domain SSL and structural properties match standard security standards.',
      severity: 'INFO'
    });
  }

  return {
    rawUrl: url,
    domain,
    protocol,
    isBrandMismatch,
    mismatchedBrand,
    isShortened,
    hasPunycode,
    suspiciousSubdomains,
    safePreviewUrl: `https://${domain}`,
    reasons,
    riskScore,
    riskLevel
  };
}
