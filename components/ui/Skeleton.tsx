import { createContext, useContext, useEffect, useRef } from 'react';
import { Animated, Easing, type ViewStyle } from 'react-native';

// Wraps Skeleton bones so they pulse in sync (shared opacity)
const SkeletonContext = createContext<Animated.Value | null>(null);

export function SkeletonGroup({ children }: { children: React.ReactNode }) {
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <SkeletonContext.Provider value={opacity}>
      {children}
    </SkeletonContext.Provider>
  );
}

interface SkeletonProps {
  width: number | `${number}%`;
  height: number | `${number}%`;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({ width, height, borderRadius = 8, style }: SkeletonProps) {
  const groupOpacity = useContext(SkeletonContext);

  const standaloneOpacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (groupOpacity) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(standaloneOpacity, {
          toValue: 1,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(standaloneOpacity, {
          toValue: 0.5,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [groupOpacity, standaloneOpacity]);

  return (
    <Animated.View
      className="bg-surface-secondary"
      style={[{ width, height, borderRadius, opacity: groupOpacity ?? standaloneOpacity }, style]}
    />
  );
}
