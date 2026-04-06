import React from 'react';
import { config } from './config';
import { View, ViewProps } from 'react-native';

// Note: OverlayProvider and ToastProvider from @gluestack-ui/core are NOT used
// due to known crash issues with Expo SDK 54 + Reanimated v4
// (see: https://github.com/gluestack/gluestack-ui/issues/3200)
// We use react-native-toast-message and @gorhom/bottom-sheet instead.

export function GluestackUIProvider(props: {
  children?: React.ReactNode;
  style?: ViewProps['style'];
}) {
  // AeChai is dark-only — always use the dark config
  return (
    <View
      style={[
        config.dark,
        { flex: 1, height: '100%', width: '100%' },
        props.style,
      ]}
    >
      {props.children}
    </View>
  );
}
