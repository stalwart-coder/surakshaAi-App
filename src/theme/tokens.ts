import { Ionicons } from '@expo/vector-icons';
import { RiskLevel } from '../types/security';

export interface ThemeColors {
  // Brand
  primary: string;
  primaryAccent: string;
  primaryHover: string;
  primaryLight: string;
  primaryMuted: string;

  // Backgrounds & Surfaces
  background: string;
  card: string;
  surface: string;
  surfaceMuted: string;
  overlay: string;

  // Borders
  border: string;
  borderSubtle: string;
  borderStrong: string;

  // Typography
  text: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;

  // Accents
  accentBlue: string;
  accentPurple: string;
  accentAmber: string;
  accentRose: string;

  // Status & Danger
  danger: string;
  dangerSurface: string;
  dangerBorder: string;
  dangerText: string;

  success: string;
  successSurface: string;
  successBorder: string;
  warning: string;
  warningSurface: string;
  warningBorder: string;

  // Inputs
  inputBg: string;
  inputBorder: string;
  inputText: string;
  inputPlaceholder: string;

  // Semantic & UI aliases
  primarySoft: string;
  successSoft: string;
  warningSoft: string;
  dangerSoft: string;
  navy: string;
  modalBackdrop: string;
}

export const LIGHT_THEME: ThemeColors = {
  primary: '#0B1F3A',
  primaryAccent: '#1D5FD6',
  primaryHover: '#164BB0',
  primaryLight: '#1D5FD6',
  primaryMuted: '#EDF3FC',

  background: '#F6F8FB',
  card: '#FFFFFF',
  surface: '#F1F5F9',
  surfaceMuted: '#E2E8F0',
  overlay: 'rgba(11, 31, 58, 0.45)',

  border: '#E2E8F0',
  borderSubtle: '#EDF2F7',
  borderStrong: '#CBD5E1',

  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',

  accentBlue: '#1D5FD6',
  accentPurple: '#4F46E5',
  accentAmber: '#B45309',
  accentRose: '#BE123C',

  danger: '#B91C1C',
  dangerSurface: '#FEF2F2',
  dangerBorder: '#FECACA',
  dangerText: '#991B1B',

  success: '#15803D',
  successSurface: '#ECFDF5',
  successBorder: '#BBF7D0',
  warning: '#B45309',
  warningSurface: '#FFFBEB',
  warningBorder: '#FDE68A',

  inputBg: '#FFFFFF',
  inputBorder: '#CBD5E1',
  inputText: '#0F172A',
  inputPlaceholder: '#94A3B8',

  primarySoft: '#EDF3FC',
  successSoft: '#ECFDF5',
  warningSoft: '#FFFBEB',
  dangerSoft: '#FEF2F2',
  navy: '#0B1F3A',
  modalBackdrop: 'rgba(11, 31, 58, 0.45)',
};

export const DARK_THEME: ThemeColors = {
  primary: '#2563EB',
  primaryAccent: '#3B82F6',
  primaryHover: '#1D4ED8',
  primaryLight: '#60A5FA',
  primaryMuted: 'rgba(37, 99, 235, 0.16)',

  background: '#0B1220',
  card: '#131C2E',
  surface: '#1A2538',
  surfaceMuted: '#0E1726',
  overlay: 'rgba(2, 6, 23, 0.72)',

  border: '#1E293B',
  borderSubtle: '#172033',
  borderStrong: '#334155',

  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  textInverse: '#0B1220',

  accentBlue: '#60A5FA',
  accentPurple: '#818CF8',
  accentAmber: '#FBBF24',
  accentRose: '#FB7185',

  danger: '#EF4444',
  dangerSurface: 'rgba(239, 68, 68, 0.14)',
  dangerBorder: 'rgba(239, 68, 68, 0.32)',
  dangerText: '#FCA5A5',

  success: '#22C55E',
  successSurface: 'rgba(34, 197, 94, 0.14)',
  successBorder: 'rgba(34, 197, 94, 0.30)',
  warning: '#F59E0B',
  warningSurface: 'rgba(245, 158, 11, 0.14)',
  warningBorder: 'rgba(245, 158, 11, 0.30)',

  inputBg: '#0E1726',
  inputBorder: '#283548',
  inputText: '#F8FAFC',
  inputPlaceholder: '#64748B',

  primarySoft: 'rgba(37, 99, 235, 0.16)',
  successSoft: 'rgba(34, 197, 94, 0.14)',
  warningSoft: 'rgba(245, 158, 11, 0.14)',
  dangerSoft: 'rgba(239, 68, 68, 0.14)',
  navy: '#13284A',
  modalBackdrop: 'rgba(2, 6, 23, 0.72)',
};

export interface RiskVisualToken {
  level: RiskLevel;
  label: string;
  color: string;
  surfaceColor: string;
  borderColor: string;
  iconName: keyof typeof Ionicons.glyphMap;
  description: string;
}

export const RISK_TOKENS: Record<RiskLevel, RiskVisualToken> = {
  SAFE: {
    level: 'SAFE',
    label: 'Safe',
    color: '#15803D',
    surfaceColor: '#ECFDF5',
    borderColor: '#BBF7D0',
    iconName: 'shield-checkmark-outline',
    description: 'No scam patterns or coercive language were found in this content.',
  },
  LOW: {
    level: 'LOW',
    label: 'Low Risk',
    color: '#1D5FD6',
    surfaceColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    iconName: 'information-circle-outline',
    description: 'Standard message with no clear indicators of fraud.',
  },
  MEDIUM: {
    level: 'MEDIUM',
    label: 'Medium Risk',
    color: '#B45309',
    surfaceColor: '#FFFBEB',
    borderColor: '#FDE68A',
    iconName: 'alert-circle-outline',
    description: 'Contains unverified links or urgent requests. Verify before acting.',
  },
  SUSPICIOUS: {
    level: 'SUSPICIOUS',
    label: 'Medium Risk',
    color: '#B45309',
    surfaceColor: '#FFFBEB',
    borderColor: '#FDE68A',
    iconName: 'alert-circle-outline',
    description: 'Contains unverified links or urgent requests. Verify before acting.',
  },
  HIGH: {
    level: 'HIGH',
    label: 'High Risk',
    color: '#C2410C',
    surfaceColor: '#FFF7ED',
    borderColor: '#FED7AA',
    iconName: 'warning-outline',
    description: 'Matches common impersonation or phishing indicators. Do not respond.',
  },
  CRITICAL: {
    level: 'CRITICAL',
    label: 'Critical Risk',
    color: '#B91C1C',
    surfaceColor: '#FEF2F2',
    borderColor: '#FECACA',
    iconName: 'close-circle-outline',
    description: 'Strong indicators of digital arrest, extortion, or financial fraud.',
  },
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const RADIUS = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 14,
  xl: 16,
  full: 9999,
};

export const SHADOWS = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  subtle: {
    shadowColor: '#0B1F3A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  card: {
    shadowColor: '#0B1F3A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
};

export const ICON_SIZE = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 22,
  xl: 26,
};

export const TOUCH_TARGET = {
  minHeight: 48,
  minWidth: 48,
  inputHeight: 48,
};
