import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';

type BannerState = 'hidden' | 'offline' | 'reconnected';

const BANNER_HEIGHT = 28;

export function OfflineBanner() {
  const { isConnected } = useNetworkStatus();
  const insets = useSafeAreaInsets();
  const [bannerState, setBannerState] = useState<BannerState>('hidden');
  const wasDisconnected = useRef(false);
  const spacerHeight = useSharedValue(0);

  useEffect(() => {
    if (!isConnected) {
      wasDisconnected.current = true;
      setBannerState('offline');
    } else if (wasDisconnected.current) {
      wasDisconnected.current = false;
      setBannerState('reconnected');
      const timer = setTimeout(() => setBannerState('hidden'), 3000);
      return () => clearTimeout(timer);
    }
  }, [isConnected]);

  useEffect(() => {
    spacerHeight.value = withTiming(
      bannerState === 'hidden' ? 0 : BANNER_HEIGHT,
      { duration: 300 },
    );
  }, [bannerState, spacerHeight]);

  const spacerStyle = useAnimatedStyle(() => ({
    height: spacerHeight.value,
  }));

  const isOffline = bannerState === 'offline';
  const isVisible = bannerState !== 'hidden';

  return (
    <>
      {/* Spacer: pushes content down when banner is visible */}
      <Animated.View style={spacerStyle} />

      {/* Banner overlay below status bar */}
      {isVisible && (
        <View
          className={`absolute left-0 right-0 z-50 items-center justify-center ${
            isOffline ? 'bg-yellow-300' : 'bg-device-connected'
          }`}
          style={{ top: insets.top, height: BANNER_HEIGHT }}
        >
          <Text className="font-inter-medium text-[12px] text-surface">
            {isOffline ? 'No internet connection' : 'Back online'}
          </Text>
        </View>
      )}
    </>
  );
}
