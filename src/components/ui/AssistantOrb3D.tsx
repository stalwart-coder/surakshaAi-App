import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, AppState, View } from 'react-native';
import Svg, { Defs, RadialGradient, LinearGradient, Stop, Circle, Ellipse } from 'react-native-svg';

interface AssistantOrb3DProps {
  size?: number;
  active?: boolean;
}

export const AssistantOrb3D: React.FC<AssistantOrb3DProps> = ({ size = 40, active = true }) => {
  const breathe = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let mounted = true;
    let loop: Animated.CompositeAnimation | null = null;
    let reduceMotion = false;

    const startIfAllowed = () => {
      if (!mounted || !active || reduceMotion || AppState.currentState !== 'active') {
        breathe.setValue(1);
        return;
      }
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(breathe, { toValue: 1.05, duration: 2400, useNativeDriver: true }),
          Animated.timing(breathe, { toValue: 1, duration: 2400, useNativeDriver: true }),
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
        breathe.setValue(1);
      }
    });

    return () => {
      mounted = false;
      loop?.stop();
      sub.remove();
    };
  }, [active, breathe]);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ transform: [{ scale: breathe }] }}>
        <Svg width={size} height={size} viewBox="0 0 48 48">
          <Defs>
            <RadialGradient id="orb_glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#1D5FD6" stopOpacity="0.38" />
              <Stop offset="100%" stopColor="#1D5FD6" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="orb_core" cx="35%" cy="30%" r="70%">
              <Stop offset="0%" stopColor="#60A5FA" />
              <Stop offset="55%" stopColor="#1D5FD6" />
              <Stop offset="100%" stopColor="#0B1F3A" />
            </RadialGradient>
            <LinearGradient id="orb_ring" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#93C5FD" stopOpacity="0.7" />
              <Stop offset="100%" stopColor="#1D5FD6" stopOpacity="0.1" />
            </LinearGradient>
          </Defs>
          <Circle cx="24" cy="24" r="22" fill="url(#orb_glow)" />
          <Circle cx="24" cy="24" r="14.5" fill="url(#orb_core)" />
          <Ellipse cx="24" cy="24" rx="19" ry="7.2" fill="none" stroke="url(#orb_ring)" strokeWidth="1.2" transform="rotate(-18 24 24)" />
          <Ellipse cx="19" cy="17.5" rx="4.2" ry="2.2" fill="#FFFFFF" opacity="0.55" transform="rotate(-28 19 17.5)" />
        </Svg>
      </Animated.View>
    </View>
  );
};
