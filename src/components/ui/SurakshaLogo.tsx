import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { View } from 'react-native';

interface SurakshaLogoProps {
  size?: number;
}

/**
 * Minimalist geometric Suraksha AI shield-check vector emblem.
 * Matches assets/icon.png and assets/adaptive-icon.png 1:1.
 */
export const SurakshaLogo: React.FC<SurakshaLogoProps> = ({ size = 32 }) => {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Outer Security Blue Rim */}
        <Path
          d="M50 8 L86 21 V52 C86 76 64 89 50 94 C36 89 14 76 14 52 V21 Z"
          fill="#1D5FD6"
        />
        {/* Inner Deep Navy Core with crisp subtle outline */}
        <Path
          d="M50 15 L79 25.5 V52 C79 71.5 61 82.5 50 87 C39 82.5 21 71.5 21 52 V25.5 Z"
          fill="#0B1F3A"
          stroke="#60A5FA"
          strokeWidth={2.5}
        />
        {/* Precision Verified Checkmark */}
        <Path
          d="M36 51.5 L46 61.5 L65 40.5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={7.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
};
