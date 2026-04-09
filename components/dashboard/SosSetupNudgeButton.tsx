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
// Halo max scale tuned down from 2.2 → 1.6 (~73% of the original) and the
// max opacity tuned down from 0.55 → 0.4 in the useEffect below. The
// original ping was loud enough to keep grabbing the eye every cycle on
// the dashboard, which started feeling pushy in long-running sessions.
// At 1.6× the halo extends to 38 × 1.6 = ~61px from a 38px button — still
// a clearly visible "I'm here" pulse but it doesn't crowd neighbouring
// header elements (the date/location text on the left).
const HALO_MAX_SCALE = 1.6;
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
  // Lowered from 0.55 → 0.4 to match the smaller HALO_MAX_SCALE — a
  // tighter halo with slightly less starting opacity reads as a calmer
  // ping, less "alarming notification" and more "passive reminder".
  const haloOpacity = useSharedValue(0.4);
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
        // Reset to 0.4 at the top of every loop (matching the
        // useSharedValue initial value above) so the ring restarts
        // cleanly. Lowered from 0.55 → 0.4 to match the calmer pulse.
        withTiming(0.4, { duration: 0 }),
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
            button. Color is the AeChai brand primary `#C7CEA1` (sage),
            which is deliberately NOT in the WHO AQI palette (the WHO
            `good` color is the vivid emerald `#22C55E`, visually
            distinct from this desaturated sage), so the affordance
            stays brand-aligned without colliding semantically with
            any air-quality status. */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: SIZE / 2,
              backgroundColor: '#C7CEA1',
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
              backgroundColor: '#C7CEA1',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1.5,
              borderColor: '#0A0A0A',
              // iOS shadow + Android elevation so the button visibly lifts
              // off the dashboard background image. Shadow color matches
              // the button so the glow looks like a soft sage halo.
              shadowColor: '#C7CEA1',
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.6,
              shadowRadius: 8,
              elevation: 4,
            },
            buttonStyle,
          ]}
        >
          {/* Icon color is orange-600 (#EA580C), one shade deeper than
              the AQI `unhealthy` color #F97316 (orange-500). Going one
              step deeper avoids the cross-talk where a small orange
              icon on the dashboard could subliminally read as an
              air-quality warning. The contrast against the sage
              background is strong enough that the warning intent
              comes through immediately. */}
          <ShieldAlert size={20} color="#EA580C" />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
