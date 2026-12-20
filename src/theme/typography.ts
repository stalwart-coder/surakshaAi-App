import { TextStyle, Platform } from 'react-native';

export const FONT_FAMILY = {
  regular: Platform.select({ ios: 'System', android: 'Roboto', default: 'sans-serif' }),
  medium: Platform.select({ ios: 'System', android: 'Roboto-Medium', default: 'sans-serif' }),
  bold: Platform.select({ ios: 'System', android: 'Roboto-Bold', default: 'sans-serif' }),
  mono: Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' }),
};

export const TYPOGRAPHY = {
  // Display & Screen Headings
  displayHero: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700' as TextStyle['fontWeight'],
    letterSpacing: -0.4,
  },
  screenTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700' as TextStyle['fontWeight'],
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600' as TextStyle['fontWeight'],
    letterSpacing: -0.1,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600' as TextStyle['fontWeight'],
  },
  cardTitleSemibold: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600' as TextStyle['fontWeight'],
  },

  // Body & Supporting Text
  bodyRegular: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400' as TextStyle['fontWeight'],
  },
  bodyMedium: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500' as TextStyle['fontWeight'],
  },
  bodyBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600' as TextStyle['fontWeight'],
  },

  subText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as TextStyle['fontWeight'],
  },
  subTextMedium: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as TextStyle['fontWeight'],
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500' as TextStyle['fontWeight'],
  },

  // Controls & Badges
  buttonPrimary: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600' as TextStyle['fontWeight'],
  },
  buttonSecondary: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600' as TextStyle['fontWeight'],
  },
  riskLabel: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600' as TextStyle['fontWeight'],
    letterSpacing: 0.25,
  },
  statNumber: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '700' as TextStyle['fontWeight'],
    fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
    letterSpacing: -0.3,
  },
  monoCode: {
    fontFamily: FONT_FAMILY.mono,
    fontSize: 12,
    lineHeight: 16,
  },
  codeSnippet: {
    fontFamily: FONT_FAMILY.mono,
    fontSize: 12,
    lineHeight: 18,
  },
  heroTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700' as TextStyle['fontWeight'],
    letterSpacing: -0.4,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600' as TextStyle['fontWeight'],
  },
};
