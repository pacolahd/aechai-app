import { useCallback } from 'react';
import { View, Text, Pressable, Vibration, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
  withSpring,
  cancelAnimation,
  runOnJS,
  Easing,
} from 'react-native-reanimated';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 140;
// Outer ring sits *outside* the filled disc, so the inner content area stays
// the same size as the old static button (140 - 2*6 = 128).
const RING_STROKE = 6;
const RADIUS = (SIZE - RING_STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type Props = {
  /** Hold duration in ms before action fires. */
  duration: number;
  /** Fired once the ring fills completely (already vibrated by then). */
  onComplete: () => void;
  disabled?: boolean;
  /** Solid disc color. */
  fillColor: string;
  /** The always-visible thin background ring. */
  trackColor: string;
  /** The animated arc that grows as the user holds. */
  progressColor: string;
  label: string;
};

/**
 * Hold-to-confirm button with a circular progress ring.
 *
 * UX rationale:
 *  - SOS uses a 1.5s hold to prevent accidental panic-fires from a stray tap.
 *  - "I'm fine" uses a 5s hold so a guardian-monitored emergency can't be
 *    dismissed without deliberate intent.
 *  - We rewind the ring on release rather than snapping it back, so an
 *    almost-complete hold gives clear visual feedback before resetting.
 *  - We avoid expo-haptics on purpose to skip another native rebuild — the
 *    built-in `Vibration` API ships with React Native and is enough here.
 */
export function HoldButton({
  duration,
  onComplete,
  disabled,
  fillColor,
  trackColor,
  progressColor,
  label,
}: Props) {
  const progress = useSharedValue(0);
  const scale = useSharedValue(1);

  const fireComplete = useCallback(() => {
    // Success pattern: short-pause-longer pulse so it feels like a confirmation,
    // not just a regular tap. Vibration accepts [wait, on, wait, on, …].
    Vibration.vibrate([0, 80, 60, 140]);
    onComplete();
  }, [onComplete]);

  const handlePressIn = () => {
    if (disabled) return;
    Vibration.vibrate(15); // light tap so the user knows the hold registered
    scale.value = withSpring(0.95, { damping: 15, stiffness: 200 });
    progress.value = withTiming(
      1,
      { duration, easing: Easing.linear },
      (finished) => {
        if (finished) {
          runOnJS(fireComplete)();
          // Snap (no animation) so the user doesn't see the ring rewind
          // backwards after the action has already fired. The next press
          // starts cleanly from 0.
          progress.value = 0;
        }
      },
    );
  };

  const handlePressOut = () => {
    cancelAnimation(progress);
    scale.value = withSpring(1, { damping: 15, stiffness: 200 });
    // Rewind proportionally — a quick release rewinds fast, an almost-complete
    // hold rewinds a bit slower so the cancel reads visually.
    const remaining = Math.max(150, progress.value * 350);
    progress.value = withTiming(0, { duration: remaining });
  };

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - progress.value),
  }));

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={12}
      style={{ opacity: disabled ? 0.6 : 1 }}
    >
      <Animated.View
        style={[
          {
            width: SIZE,
            height: SIZE,
            alignItems: 'center',
            justifyContent: 'center',
          },
          containerStyle,
        ]}
      >
        {/* Solid disc — slightly inset so the ring track is visible around it */}
        <View
          style={{
            position: 'absolute',
            width: SIZE - RING_STROKE * 2,
            height: SIZE - RING_STROKE * 2,
            borderRadius: (SIZE - RING_STROKE * 2) / 2,
            backgroundColor: fillColor,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text className="font-inter-semibold text-[24px] leading-[30px] tracking-[-0.15px] text-white text-center">
            {label}
          </Text>
        </View>

        {/* SVG progress ring — rotated so the arc starts at 12 o'clock */}
        <Svg
          width={SIZE}
          height={SIZE}
          style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}
        >
          {/* Always-visible track */}
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            stroke={trackColor}
            strokeWidth={RING_STROKE}
            fill="transparent"
          />
          {/* Animated fill */}
          <AnimatedCircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            stroke={progressColor}
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            fill="transparent"
            strokeDasharray={CIRCUMFERENCE}
            animatedProps={animatedProps}
          />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}
