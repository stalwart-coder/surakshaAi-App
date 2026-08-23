import { StyleSheet, TextStyle, Platform } from 'react-native';

export const FONT_FAMILY = {
  regular: Platform.select({ ios: 'System', android: 'Roboto', default: 'sans-serif' }),
  medium: Platform.select({ ios: 'System', android: 'Roboto-Medium', default: 'sans-serif' }),
  bold: Platform.select({ ios: 'System', android: 'Roboto-Bold', default: 'sans-serif' }),
  mono: Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' }),
};

export const TYPOGRAPHY = {
  // Display & Screen Titles
  displayHero: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '900' as TextStyle['fontWeight'],
    letterSpacing: -0.5,
  },
  screenTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: 1.0,
    textTransform: 'uppercase' as TextStyle['textTransform'],
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700' as TextStyle['fontWeight'],
  },
  cardTitleSemibold: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600' as TextStyle['fontWeight'],
  },

  // Body Content
  bodyRegular: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '400' as TextStyle['fontWeight'],
  },
  bodyMedium: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500' as TextStyle['fontWeight'],
  },
  bodyBold: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700' as TextStyle['fontWeight'],
  },

  // Secondary & Supporting
  subText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '400' as TextStyle['fontWeight'],
  },
  subTextMedium: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600' as TextStyle['fontWeight'],
  },
  caption: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '500' as TextStyle['fontWeight'],
  },

  // Action & Buttons
  buttonPrimary: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: 0.2,
  },
  buttonSecondary: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700' as TextStyle['fontWeight'],
  },

  // Indicators & Reference
  riskLabel: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: 0.6,
    textTransform: 'uppercase' as TextStyle['textTransform'],
  },
  statNumber: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '900' as TextStyle['fontWeight'],
  },
  codeSnippet: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: FONT_FAMILY.mono,
  },
};
