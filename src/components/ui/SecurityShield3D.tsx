import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, AppState, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Path, Circle, Ellipse } from 'react-native-svg';

export type ShieldVisualState = 'active' | 'attention' | 'paused';

interface SecurityShield3DProps {
  state: ShieldVisualState;
  size?: number;
}

const PALETTES: Record<ShieldVisualState, { outerTop: string; outerBottom: string; core: string; rim: string; glow: string }> = {
  active: {
    outerTop: '#16A34A',
    outerBottom: '#0F4C29',
    core: '#22C55E',
    rim: '#BBF7D0',
    glow: '#22C55E',
  },
  attention: {
    outerTop: '#D97706',
    outerBottom: '#78350F',
    core: '#F59E0B',
    rim: '#FDE68A',
    glow: '#F59E0B',
  },
  paused: {
    outerTop: '#334155',
    outerBottom: '#0F172A',
    core: '#64748B',
    rim: '#CBD5E1',
    glow: '#475569',
  },
};

export const SecurityShield3D: React.FC<SecurityShield3DProps> = ({ state, size = 56 }) => {
  const pulse = useRef(new Animated.Value(1)).current;
  const p = PALETTES[state];

  useEffect(() => {
    let mounted = true;
    let loop: Animated.CompositeAnimation | null = null;
    let reduceMotion = false;

    const startIfAllowed = () => {
      if (!mounted || state !== 'active' || reduceMotion || AppState.currentState !== 'active') {
        pulse.setValue(1);
        return;
      }
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.045, duration: 2200, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 2200, useNativeDriver: true }),
        ])
      );
      loop.start();
    };

    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        reduceMotion = enabled;
        startIfAllowed();
      })
      .catch(() => startIfAllowed());

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        startIfAllowed();
      } else {
        loop?.stop();
        pulse.setValue(1);
      }
    });

    return () => {
      mounted = false;
      loop?.stop();
      sub.remove();
    };
  }, [state, pulse]);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          <Defs>
            <RadialGradient id={`sg_glow_${state}`} cx="50%" cy="48%" r="50%">
              <Stop offset="0%" stopColor={p.glow} stopOpacity="0.34" />
              <Stop offset="100%" stopColor={p.glow} stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id={`sg_body_${state}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={p.outerTop} />
              <Stop offset="100%" stopColor={p.outerBottom} />
            </LinearGradient>
            <LinearGradient id={`sg_gloss_${state}`} x1="20%" y1="0%" x2="80%" y2="75%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
              <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.08" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </LinearGradient>
          </Defs>

          {/* Soft dimensional ambient glow */}
          <Circle cx="32" cy="32" r="30" fill={`url(#sg_glow_${state})`} />

          {/* Ground shadow for depth */}
          <Ellipse cx="32" cy="57" rx="14" ry="2.8" fill="#000000" opacity="0.18" />

          {/* Outer beveled shield silhouette */}
          <Path
            d="M32 6 L52 14.5 C52 33 44.5 47.5 32 56 C19.5 47.5 12 33 12 14.5 Z"
            fill={`url(#sg_body_${state})`}
            stroke={p.rim}
            strokeWidth="1.2"
          />

          {/* Top-left specular facet */}
          <Path
            d="M32 8 L50 15.6 C50 23 48.5 30 46 35.5 L18 22.5 L14 15.6 Z"
            fill={`url(#sg_gloss_${state})`}
          />

          {/* Inner raised core shield */}
          <Path
            d="M32 14 L45 19.6 C45 31.8 40 42 32 48.2 C24 42 19 31.8 19 19.6 Z"
            fill="#0B1F3A"
            opacity="0.22"
          />

          {/* Status Glyph */}
          {state === 'active' ? (
            <Path
              d="M24.5 31.5 L29.6 36.8 L40 25.5"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : state === 'attention' ? (
            <>
              <Path d="M32 23.5 L32 34.5" stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round" />
              <Circle cx="32" cy="40.5" r="2.1" fill="#FFFFFF" />
            </>
          ) : (
            <>
              <Path d="M28 25 L28 38" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
              <Path d="M36 25 L36 38" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
            </>
          )}
        </Svg>
      </Animated.View>
    </View>
  );
};
