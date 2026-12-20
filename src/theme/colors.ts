// Legacy color exports kept mapped to the unified Suraksha AI Navy & Security Blue palette
// so older style imports render cohesively alongside ThemeContext tokens.

export const COLORS = {
  background: '#F6F8FB',
  surface: '#FFFFFF',
  surfaceLight: '#F1F5F9',
  surfaceHighlight: '#E2E8F0',

  primary: '#0B1F3A',
  primaryLight: '#1D5FD6',
  primaryDark: '#071529',
  primaryAccent: '#1D5FD6',

  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',

  border: '#E2E8F0',
  borderLight: '#CBD5E1',

  riskSafe: '#15803D',
  riskSafeBg: '#ECFDF5',

  riskLow: '#1D5FD6',
  riskLowBg: '#EFF6FF',

  riskSuspicious: '#B45309',
  riskSuspiciousBg: '#FFFBEB',

  riskHigh: '#C2410C',
  riskHighBg: '#FFF7ED',

  riskCritical: '#B91C1C',
  riskCriticalBg: '#FEF2F2',
};

export type RiskColorSet = {
  color: string;
  bg: string;
  border: string;
  label: string;
};

export const getRiskColors = (level: string): RiskColorSet => {
  switch (level) {
    case 'SAFE':
      return { color: COLORS.riskSafe, bg: COLORS.riskSafeBg, border: '#BBF7D0', label: 'Safe' };
    case 'LOW':
      return { color: COLORS.riskLow, bg: COLORS.riskLowBg, border: '#BFDBFE', label: 'Low Risk' };
    case 'MEDIUM':
    case 'SUSPICIOUS':
      return { color: COLORS.riskSuspicious, bg: COLORS.riskSuspiciousBg, border: '#FDE68A', label: 'Medium Risk' };
    case 'HIGH':
      return { color: COLORS.riskHigh, bg: COLORS.riskHighBg, border: '#FED7AA', label: 'High Risk' };
    case 'CRITICAL':
      return { color: COLORS.riskCritical, bg: COLORS.riskCriticalBg, border: '#FECACA', label: 'Critical Risk' };
    default:
      return { color: COLORS.textMuted, bg: COLORS.surfaceLight, border: COLORS.border, label: 'Unknown' };
  }
};
