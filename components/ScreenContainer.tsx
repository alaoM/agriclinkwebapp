import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

type ScreenContainerProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * A reusable container component that constrains the width of its children
 * on large screens, ensuring content remains readable.
 */
const ScreenContainer: React.FC<ScreenContainerProps> = ({ children, style }) => {
  return (
    // Use StyleSheet.compose to merge the base styles with any custom styles passed in
    <View style={[styles.container, style]}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 1280, // Set your desired max-width here
    marginHorizontal: 'auto', // Center the container horizontally
    paddingHorizontal: 20, // Add some padding so content doesn't touch the edges
  },
});

export default ScreenContainer;