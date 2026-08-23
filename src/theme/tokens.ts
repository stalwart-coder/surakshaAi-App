import { Ionicons } from '@expo/vector-icons';
import { RiskLevel } from '../types/security';

export interface ThemeColors {
  // Brand
  primary: string;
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
  warning: string;
  warningSurface: string;

  // Inputs
  inputBg: string;
  inputBorder: string;
  inputText: string;
  inputPlaceholder: string;
}

export const DARK_THEME: ThemeColors = {
  primary: '#059669',
  primaryHover: '#047857',
  primaryLight: '#10b981',
  primaryMuted: 'rgba(5, 150, 105, 0.18)',

  background: '#060a12',
  card: '#0f172a',
  surface: '#1e293b',
  surfaceMuted: '#0b1120',
  overlay: 'rgba(0, 0, 0, 0.75)',

  border: '#1e293b',
  borderSubtle: '#172033',
  borderStrong: '#334155',

  text: '#f8fafc',
  textSecondary: '#94a3b8',
  textMuted: '#64748b',
  textInverse: '#060a12',

  accentBlue: '#0ea5e9',
  accentPurple: '#8b5cf6',
  accentAmber: '#f59e0b',
  accentRose: '#f43f5e',

  danger: '#ef4444',
  dangerSurface: 'rgba(239, 68, 68, 0.12)',
  dangerBorder: 'rgba(239, 68, 68, 0.35)',
  dangerText: '#fca5a5',

  success: '#10b981',
  successSurface: 'rgba(16, 185, 129, 0.12)',
  warning: '#f59e0b',
  warningSurface: 'rgba(245, 158, 11, 0.12)',

  inputBg: '#0b1222',
  inputBorder: '#1e293b',
  inputText: '#f8fafc',
  inputPlaceholder: '#64748b',
};

export const LIGHT_THEME: ThemeColors = {
  primary: '#059669',
  primaryHover: '#047857',
  primaryLight: '#0d9488',
  primaryMuted: 'rgba(5, 150, 105, 0.1)',

  background: '#f8fafc',
  card: '#ffffff',
  surface: '#f1f5f9',
  surfaceMuted: '#e2e8f0',
  overlay: 'rgba(15, 23, 42, 0.45)',

  border: '#e2e8f0',
  borderSubtle: '#edf2f7',
  borderStrong: '#cbd5e1',

  text: '#0f172a',
  textSecondary: '#475569',
  textMuted: '#64748b',
  textInverse: '#ffffff',

  accentBlue: '#0284c7',
  accentPurple: '#7c3aed',
  accentAmber: '#d97706',
  accentRose: '#e11d48',

  danger: '#dc2626',
  dangerSurface: 'rgba(220, 38, 38, 0.08)',
  dangerBorder: 'rgba(220, 38, 38, 0.25)',
  dangerText: '#b91c1c',

  success: '#16a34a',
  successSurface: 'rgba(22, 163, 74, 0.08)',
  warning: '#d97706',
  warningSurface: 'rgba(217, 119, 6, 0.08)',

  inputBg: '#ffffff',
  inputBorder: '#cbd5e1',
  inputText: '#0f172a',
  inputPlaceholder: '#94a3b8',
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
    label: 'SAFE & VERIFIED',
    color: '#10b981',
    surfaceColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
    iconName: 'shield-checkmark',
    description: 'No known threat indicators or psychological pressure triggers found.',
  },
  LOW: {
    level: 'LOW',
    label: 'LOW RISK',
    color: '#3b82f6',
    surfaceColor: 'rgba(59, 130, 246, 0.12)',
    borderColor: 'rgba(59, 130, 246, 0.35)',
    iconName: 'information-circle',
    description: 'General communication with minor promotional tone. No immediate danger.',
  },
  SUSPICIOUS: {
    level: 'SUSPICIOUS',
    label: 'SUSPICIOUS ACTIVITY',
    color: '#f59e0b',
    surfaceColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.4)',
    iconName: 'warning',
    description: 'Contains urgency or unverified links. Do not send money or share OTPs.',
  },
  HIGH: {
    level: 'HIGH',
    label: 'HIGH THREAT DETECTED',
    color: '#f97316',
    surfaceColor: 'rgba(249, 115, 22, 0.14)',
    borderColor: 'rgba(249, 115, 22, 0.4)',
    iconName: 'alert-circle',
    description: 'Matches active phishing or impersonation scams. Exercise extreme caution.',
  },
  CRITICAL: {
    level: 'CRITICAL',
    label: 'CRITICAL DANGER — EXTORTION',
    color: '#ef4444',
    surfaceColor: 'rgba(239, 68, 68, 0.18)',
    borderColor: 'rgba(239, 68, 68, 0.5)',
    iconName: 'flame',
    description: 'High-coercion Digital Arrest or financial extortion threat. Disconnect immediately.',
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
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
};

export const TOUCH_TARGET = {
  minHeight: 48,
  minWidth: 48,
};
