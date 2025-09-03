import React from 'react';
import { Platform } from 'react-native';

// Import the component for web
import Lottie from 'lottie-react';

// Import the component and its props type for mobile
import LottieView, { LottieViewProps } from 'lottie-react-native';

/**
 * Define the props for our universal component.
 * We'll use the props from the mobile `LottieView` as a base,
 * but we'll replace the `source` prop with `animationData` to create a single, unified API.
 */
type UniversalLottieProps = Omit<LottieViewProps, 'source'> & {
  // The Lottie JSON animation object.
  // We accept an object, which is what `require()` returns for a JSON file.
  animationData: object;
};

/**
 * A universal Lottie component that renders the appropriate animation player
 * for the platform (web, iOS, or Android).
 *
 * @param {UniversalLottieProps} { animationData, style, ...props }
 * @returns {React.ReactElement} The rendered Lottie component.
 */
const UniversalLottie: React.FC<UniversalLottieProps> = ({
  animationData,
  style,
  ...props
}) => {
  // Check if the platform is web
  if (Platform.OS === 'web') {
    // For web, use 'lottie-react'.
    // It expects the `animationData` prop and a standard CSS style object.
    // We cast the style prop to prevent a type mismatch.
    return (
      <Lottie
        animationData={animationData}
        style={style as React.CSSProperties}
        {...props}
      />
    );
  }

  // For mobile (iOS/Android), use 'lottie-react-native'.
  // It expects the animation in the `source` prop.
  return (
    <LottieView
      source={animationData}
      style={style}
      {...props}
    />
  );
};

export default UniversalLottie;