import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { ShieldAlert } from 'lucide-react-native';

interface Props {
  onPress: () => void;
}

const SIZE = 38;
const HALO_MAX_SCALE = 2.2;
const PULSE_DURATION = 1600;
const BREATH_DURATION = 1200;

/**
 * Glowing "your SOS isn't ready" nudge button.
 *
 * Two layered animations make it read as "tap me":
 *   1. **Halo ping** — a yellow disc behind the button scales from 1 → 2.2x
 *      and fades 0.55 → 0 over 1.6s, on infinite repeat. The radar-style
 *      ping is a culturally-loaded "alert" pattern (notification badges,
 *      panic buttons, the iOS Find My app) so users instinctively read it
 *      as "important and waiting for me".
 *   2. **Button breath** — the button itself scales 1 → 1.06 → 1 over 1.2s,
 *      a slower yo-yo that makes the icon look "alive" between pings.
 *
 * Both animations run on the UI thread (Reanimated worklets) so they don't
 * compete with the JS bundle and stay smooth even while React is busy.
 *
 * Why a pulsing icon button rather than a giant inline card:
 *   - The card variant pushed dashboard content around and overlapped the
 *     connect-device empty state.
 *   - This 38px button slots into the existing header row with zero layout
 *     impact, so the rest of the dashboard stays untouched.
 *   - Tapping it (or the dimmed SOS button) opens the same SosNotReadySheet,
 *     so users have two redundant entry points to the same fix flow.
 */
export function SosSetupNudgeButton({ onPress }: Props) {
  const haloScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0.55);
  const buttonScale = useSharedValue(1);

  useEffect(() => {
    // Halo ping — withSequence resets to (1, 0.55) at the top of every loop
    // so the ring restarts cleanly after fading out, instead of staying
    // stuck at the final scale value.
    haloScale.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 0 }),
        withTiming(HALO_MAX_SCALE, {
          duration: PULSE_DURATION,
          easing: Easing.out(Easing.cubic),
        }),
      ),
      -1, // infinite
    );
    haloOpacity.value = withRepeat(
      withSequence(
        withTiming(0.55, { duration: 0 }),
        withTiming(0, {
          duration: PULSE_DURATION,
          easing: Easing.out(Easing.cubic),
        }),
      ),
      -1,
    );

    // Subtle breath on the button itself — yo-yo via reverse=true.
    buttonScale.value = withRepeat(
      withTiming(1.06, {
        duration: BREATH_DURATION,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true, // reverse on each iteration → yo-yo
    );

    return () => {
      cancelAnimation(haloScale);
      cancelAnimation(haloOpacity);
      cancelAnimation(buttonScale);
    };
  }, [haloScale, haloOpacity, buttonScale]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
    opacity: haloOpacity.value,
  }));

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  return (
    <Pressable onPress={onPress} hitSlop={12}>
      {/* Outer wrapper sized to the button — keeps the halo centered without
          affecting parent layout when the halo grows past the button. The
          halo overflows visually but doesn't push siblings around because
          it's absolutely positioned relative to this fixed-size box. */}
      <Animated.View
        style={{
          width: SIZE,
          height: SIZE,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Halo ping — absolutely positioned so its scale doesn't push the
            button. backgroundColor in yellow at 0.55 max opacity. */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: SIZE / 2,
              backgroundColor: '#F6BC2F',
            },
            haloStyle,
          ]}
          pointerEvents="none"
        />
        {/* Solid button */}
        <Animated.View
          style={[
            {
              width: SIZE,
              height: SIZE,
              borderRadius: SIZE / 2,
              backgroundColor: '#F6BC2F',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1.5,
              borderColor: '#0A0A0A',
              // iOS shadow + Android elevation so the button visibly lifts
              // off the dashboard background image
              shadowColor: '#F6BC2F',
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.6,
              shadowRadius: 8,
              elevation: 4,
            },
            buttonStyle,
          ]}
        >
          <ShieldAlert size={20} color="#252B37" />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
