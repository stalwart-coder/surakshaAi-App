import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, useWindowDimensions, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';
import { RADIUS, SPACING } from '../../theme/tokens';

interface MobileFrameProps {
  children: React.ReactNode;
}

export const MobileFrame: React.FC<MobileFrameProps> = ({ children }) => {
  const { width, height } = useWindowDimensions();
  const { isDark, mode, setThemeMode, colors } = useTheme();

  const [currentTime, setCurrentTime] = useState('09:41');
  const [deviceFrameEnabled, setDeviceFrameEnabled] = useState(true);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, '0');
      const minutes = now.getMinutes().toString().padStart(2, '0');
      setCurrentTime(`${hours}:${minutes}`);
    };
    updateClock();
    const interval = setInterval(updateClock, 10000);
    return () => clearInterval(interval);
  }, []);

  const isLargeScreen = width > 520;
  const shouldRenderFrame = isLargeScreen && deviceFrameEnabled;

  if (!shouldRenderFrame) {
    return (
      <View style={[styles.fullScreenRoot, { backgroundColor: colors.background }]}>
        {/* On native or small screens, just render children directly */}
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.desktopContainer, { backgroundColor: isDark ? '#04070e' : '#e2e8f0' }]}>
      {/* Top Floating Utility Bar on Desktop */}
      <View style={styles.topControlBar}>
        <View style={styles.appTitleBrand}>
          <View style={[styles.brandDot, { backgroundColor: colors.primary }]} />
          <Text style={[styles.brandTitleText, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
            Suraksha AI <Text style={{ color: colors.primaryLight, fontSize: 11 }}>PROD MOBILE</Text>
          </Text>
        </View>

        <View style={styles.controlPills}>
          {/* Theme Switcher */}
          <TouchableOpacity
            onPress={() => setThemeMode(isDark ? 'light' : 'dark')}
            style={[
              styles.controlBtn,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)',
              },
            ]}
          >
            <Ionicons name={isDark ? 'sunny' : 'moon'} size={14} color={isDark ? '#fbbf24' : '#6366f1'} />
            <Text style={[styles.controlText, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
              {isDark ? 'Light' : 'Dark'}
            </Text>
          </TouchableOpacity>

          {/* Device Frame Toggle */}
          <TouchableOpacity
            onPress={() => setDeviceFrameEnabled(false)}
            style={[
              styles.controlBtn,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                borderColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)',
              },
            ]}
          >
            <Ionicons name="expand-outline" size={14} color={isDark ? '#38bdf8' : '#0284c7'} />
            <Text style={[styles.controlText, { color: isDark ? '#f8fafc' : '#0f172a' }]}>
              Full Screen
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Realistic Smartphone Shell */}
      <View
        style={[
          styles.deviceBezel,
          {
            borderColor: isDark ? '#1e293b' : '#94a3b8',
            shadowColor: isDark ? '#000000' : '#64748b',
          },
        ]}
      >
        {/* Device Inner Screen */}
        <View style={[styles.phoneInnerScreen, { backgroundColor: colors.background }]}>
          {/* Native Mobile Status Bar */}
          <View style={[styles.nativeStatusBar, { backgroundColor: colors.background }]}>
            {/* Time on Left */}
            <Text style={[styles.statusTime, { color: colors.text }]}>
              {currentTime}
            </Text>

            {/* Dynamic Island / Camera Pill */}
            <View style={styles.dynamicIsland}>
              <View style={styles.cameraLens} />
              <View style={styles.sensorDot} />
            </View>

            {/* Network & Battery on Right */}
            <View style={styles.statusIconsRight}>
              <Text style={[styles.carrierText, { color: colors.textMuted }]}>5G</Text>
              <Ionicons name="cellular" size={12} color={colors.text} />
              <Ionicons name="wifi" size={12} color={colors.text} style={{ marginLeft: 2 }} />
              <View style={styles.batteryContainer}>
                <View style={[styles.batteryLevel, { backgroundColor: colors.primaryLight }]} />
              </View>
            </View>
          </View>

          {/* Mobile Screen Body Content */}
          <View style={styles.screenContentArea}>
            {children}
          </View>

          {/* Bottom Home Indicator Bar */}
          <View style={[styles.homeIndicatorContainer, { backgroundColor: colors.background }]}>
            <View style={[styles.homeIndicatorBar, { backgroundColor: colors.textMuted }]} />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fullScreenRoot: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  desktopContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  topControlBar: {
    position: 'absolute',
    top: 10,
    left: 24,
    right: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 100,
  },
  appTitleBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  brandTitleText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  controlPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  controlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  controlText: {
    fontSize: 11,
    fontWeight: '600',
  },
  deviceBezel: {
    width: 420,
    maxWidth: '96%',
    height: 870,
    maxHeight: '94%',
    borderRadius: 48,
    borderWidth: 8,
    overflow: 'hidden',
    elevation: 24,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.45,
    shadowRadius: 36,
    position: 'relative',
  },
  phoneInnerScreen: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
  },
  nativeStatusBar: {
    height: 38,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  statusTime: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
    width: 45,
  },
  dynamicIsland: {
    width: 90,
    height: 22,
    borderRadius: 12,
    backgroundColor: '#000000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
  },
  cameraLens: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0c1a2e',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  sensorDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#1e293b',
  },
  statusIconsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    width: 55,
    justifyContent: 'flex-end',
  },
  carrierText: {
    fontSize: 9,
    fontWeight: '800',
    marginRight: 2,
  },
  batteryContainer: {
    width: 18,
    height: 10,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#94a3b8',
    padding: 1,
    justifyContent: 'center',
  },
  batteryLevel: {
    height: '100%',
    width: '80%',
    borderRadius: 1.5,
  },
  screenContentArea: {
    flex: 1,
    position: 'relative',
  },
  homeIndicatorContainer: {
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeIndicatorBar: {
    width: 120,
    height: 4,
    borderRadius: 2,
    opacity: 0.5,
  },
});
