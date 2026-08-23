import { RiskLevel } from '../../types/security';
import { DEMO_PRESET_NUMBERS } from '../../constants/scamDatabase';

export interface PhoneIntelligenceReport {
  number: string;
  formattedNumber: string;
  carrier: string;
  telecomCircle: string;
  isVoIP: boolean;
  spamScore: number; // 0 to 100
  riskLevel: RiskLevel;
  communityReportsCount: number;
  topCategories: { category: string; count: number }[];
  recentTags: string[];
  lastReported: string;
  verifiedOfficialEntity?: string;
  summary: string;
}

export function lookupPhoneNumber(input: string): PhoneIntelligenceReport {
  const clean = input.replace(/[^\d+]/g, '');

  const matchedPreset = DEMO_PRESET_NUMBERS.find((p) => clean.includes(p.number.replace(/[^\d]/g, '')) || p.number.includes(clean));

  if (matchedPreset) {
    let riskLevel: RiskLevel = matchedPreset.risk;
    return {
      number: clean,
      formattedNumber: matchedPreset.number,
      carrier: matchedPreset.carrier,
      telecomCircle: matchedPreset.location,
      isVoIP: matchedPreset.spamScore > 80,
      spamScore: matchedPreset.spamScore,
      riskLevel,
      communityReportsCount: matchedPreset.reportedCount,
      topCategories: [
        { category: matchedPreset.category, count: matchedPreset.reportedCount },
        { category: 'Urgent Impersonation', count: Math.round(matchedPreset.reportedCount * 0.4) }
      ],
      recentTags: ['Police Impersonation', 'Fake Officer', 'Extortion Threat', 'Cyber Fraud'],
      lastReported: '12 minutes ago',
      verifiedOfficialEntity: matchedPreset.spamScore === 0 ? 'Government of India (DoT / I4C)' : undefined,
      summary: matchedPreset.summary
    };
  }

  // If number looks like helpline 1930 or 112
  if (clean === '1930' || clean === '112' || clean === '100') {
    return {
      number: clean,
      formattedNumber: clean,
      carrier: 'Emergency Communications Network',
      telecomCircle: 'National',
      isVoIP: false,
      spamScore: 0,
      riskLevel: 'SAFE',
      communityReportsCount: 0,
      topCategories: [],
      recentTags: ['Official Helpline', 'Verified Government'],
      lastReported: 'Never',
      verifiedOfficialEntity: 'Official National Emergency Service',
      summary: 'Verified authentic Indian National Helpline.'
    };
  }

  // Dynamic analysis for any arbitrary 10-digit number
  const isSuspiciousPattern = /(8890|9825|7001|9112|8008)/.test(clean);
  const spamScore = isSuspiciousPattern ? 78 : 22;
  const riskLevel: RiskLevel = isSuspiciousPattern ? 'HIGH' : 'LOW';

  return {
    number: clean,
    formattedNumber: clean.length === 10 ? `+91 ${clean.slice(0, 5)} ${clean.slice(5)}` : clean,
    carrier: isSuspiciousPattern ? 'Prepaid Mobile (Unknown Telecom Circle)' : 'National Telecom Operator',
    telecomCircle: 'India',
    isVoIP: isSuspiciousPattern,
    spamScore,
    riskLevel,
    communityReportsCount: isSuspiciousPattern ? 47 : 1,
    topCategories: isSuspiciousPattern
      ? [
          { category: 'Unsolicited Financial Offer', count: 32 },
          { category: 'Suspected Impersonator', count: 15 }
        ]
      : [{ category: 'General Inquiry', count: 1 }],
    recentTags: isSuspiciousPattern ? ['Robocall', 'Urgent Demands', 'Spam Blast'] : ['No Malicious Flags'],
    lastReported: isSuspiciousPattern ? '2 hours ago' : 'No recent reports',
    summary: isSuspiciousPattern
      ? 'This number has multiple community spam flags reporting unsolicited financial demands.'
      : 'No widespread malicious activity reported for this identifier. Always verify unknown callers.'
  };
}
