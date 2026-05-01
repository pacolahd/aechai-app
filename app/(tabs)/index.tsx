import { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, ScrollView, ImageBackground, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import Toast from 'react-native-toast-message';
import {
  MapPin,
  RefreshCw,
  Bluetooth,
  Wind,
  ShieldAlert,
} from 'lucide-react-native';

import { useBluetooth } from '@/hooks/useBluetooth';
import { useDeviceData } from '@/hooks/useDeviceData';
import { useSos } from '@/hooks/useSos';
import { useSosReadiness } from '@/hooks/useSosReadiness';
import { useAqiPersistence } from '@/hooks/useAqiPersistence';
import { getCurrentSosLocation } from '@/lib/location';
import { DeviceScannerSheet } from '@/components/bluetooth/DeviceScannerSheet';
import { BluetoothDetailSheet } from '@/components/bluetooth/BluetoothDetailSheet';
import { HoldButton } from '@/components/dashboard/HoldButton';
import { SosNotReadySheet } from '@/components/dashboard/SosNotReadySheet';
import { SosSetupNudgeButton } from '@/components/dashboard/SosSetupNudgeButton';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function useCurrentDate() {
  const now = new Date();
  return {
    dayName: DAYS[now.getDay()],
    monthDay: `${MONTHS[now.getMonth()]} ${now.getDate()}`,
  };
}

function formatTimeAgo(isoString: string): string {
  const diff = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diff < 10) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}

// Six-bucket WHO 2021 ladder. Colors deliberately follow the US EPA AQI
// convention because that's what users instinctively read worldwide:
//   good            green   — AQG met
//   fair            lime    — IT-4 (close to target)
//   moderate        amber   — IT-3
//   unhealthy       orange  — IT-2
//   very_unhealthy  purple  — IT-1
//   hazardous       maroon  — beyond IT-1
// Purple + maroon at the top end is the standard EPA color choice for
// "this is significantly worse than orange-red, pay attention".
const AQI_COLORS: Record<string, { badge: string; text: string }> = {
  good:           { badge: '#22C55E', text: '#22C55E' }, // green-500
  fair:           { badge: '#84CC16', text: '#84CC16' }, // lime-500
  moderate:       { badge: '#F6BC2F', text: '#F6BC2F' }, // amber
  unhealthy:      { badge: '#F97316', text: '#F97316' }, // orange-500
  very_unhealthy: { badge: '#A855F7', text: '#A855F7' }, // purple-500
  hazardous:      { badge: '#7F1D1D', text: '#B91C1C' }, // maroon (text slightly brighter for contrast)
};

const AQI_LABELS: Record<string, string> = {
  good: 'Good',
  fair: 'Fair',
  moderate: 'Moderate',
  unhealthy: 'Unhealthy',
  very_unhealthy: 'Very Unhealthy',
  hazardous: 'Hazardous',
};

function StatusBar({
  icon: Icon,
  label,
  value,
  valueColor,
  percentage,
  barColor,
}: {
  icon: typeof Bluetooth;
  label: string;
  value: string;
  valueColor: string;
  percentage?: number;
  barColor?: string;
}) {
  return (
    <View className="gap-[8px]">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-[4px]">
          <Icon size={16} color="#E9EAEB" />
          <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-light">
            {label}
          </Text>
        </View>
        <Text
          className="font-inter-medium text-[12px] leading-[16px] tracking-[-0.12px]"
          style={{ color: valueColor }}
        >
          {value}
        </Text>
      </View>
      {percentage != null && (
        <View className="h-[6px] bg-foreground-light rounded-[2px] overflow-hidden">
          <View
            className="h-[6px] rounded-[2px]"
            style={{ width: `${percentage}%`, backgroundColor: barColor }}
          />
        </View>
      )}
    </View>
  );
}

/**
 * "Reading the air around you…" placeholder shown in place of the
 * PM2.5 big number while the device is connected but the sensor
 * hasn't reported its first packet yet.
 *
 * Visual: an 88px circular surface with a Wind icon centered, wrapped
 * in a yellow-green pinging halo that scales 1 → 1.6x and fades 0.35
 * → 0 over 1.8s on infinite repeat. The halo + breath pattern matches
 * `SosSetupNudgeButton` so the dashboard's animation language stays
 * consistent across all "the system is waiting for something" affordances.
 *
 * Why not just show the dash:
 *   - A blank 72px height where the big number used to be is jarring
 *   - Users might think the device is broken
 *   - This makes "warming up" feel intentional and active, not stuck
 */
function WaitingForReadingOrb() {
  const haloScale = useSharedValue(1);
  const haloOpacity = useSharedValue(0.35);

  useEffect(() => {
    // Halo ping — withSequence resets to (1, 0.35) at the top of every
    // loop so the ring restarts cleanly after fading out, instead of
    // staying stuck at the final scale.
    haloScale.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 0 }),
        withTiming(1.25, {
          duration: 1800,
          easing: Easing.out(Easing.cubic),
        }),
      ),
      -1,
    );
    haloOpacity.value = withRepeat(
      withSequence(
        withTiming(0.35, { duration: 0 }),
        withTiming(0, {
          duration: 1800,
          easing: Easing.out(Easing.cubic),
        }),
      ),
      -1,
    );
    return () => {
      cancelAnimation(haloScale);
      cancelAnimation(haloOpacity);
    };
  }, [haloScale, haloOpacity]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloScale.value }],
    opacity: haloOpacity.value,
  }));

  return (
    <View className="items-center justify-center py-[16px]">
      <View className="size-[120px] items-center justify-center">
        {/* Halo ping — absolutely positioned so its scale doesn't push
            anything around */}
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: 120,
              height: 120,
              borderRadius: 60,
              backgroundColor: '#C7CEA1',
            },
            haloStyle,
          ]}
          pointerEvents="none"
        />
        {/* Solid orb */}
        <View
          className="size-[88px] rounded-full bg-surface-secondary items-center justify-center border border-app-border"
        >
          <Wind size={36} color="#C7CEA1" />
        </View>
      </View>
      <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground text-center mt-[16px]">
        Reading the air around you…
      </Text>
      <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted text-center mt-[4px]">
        First reading should arrive shortly
      </Text>
    </View>
  );
}

function NoDeviceEmptyState({
  onConnect,
  disabled,
}: {
  onConnect: () => void;
  disabled?: boolean;
}) {
  return (
    <View className="w-full items-center gap-[32px] mt-[40px]">
      {/* Icon orb */}
      <View className="items-center justify-center">
        <View className="absolute size-[130px] rounded-full bg-btn-primary/15" />
        <View className="size-[88px] rounded-full bg-surface-secondary items-center justify-center border border-app-border">
          <Wind size={36} color="#C7CEA1" />
        </View>
      </View>

      {/* Text */}
      <View className="gap-[8px] items-center px-[16px]">
        <Text className="font-inter-semibold text-[20px] leading-[26px] tracking-[-0.2px] text-foreground text-center">
          No device connected
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted text-center">
          Pair your AeChai air quality monitor to start tracking the air around you in real time.
        </Text>
      </View>

      {/* Connect button. Disabled while the scanner sheet is already open so
          spam-tapping can't queue multiple present() calls at the bottom
          sheet layer (which jams gorhom's modal stack). No visual dim
          because the open sheet covers this button anyway — `disabled`
          alone is enough to block the taps. */}
      <Pressable
        onPress={onConnect}
        disabled={disabled}
        className="flex-row items-center justify-center gap-[8px] bg-btn-primary rounded-[18px] px-[24px] py-[14px]"
      >
        <Bluetooth size={18} color="#252B37" />
        <Text className="font-inter-semibold text-[14px] tracking-[-0.16px] text-btn-primary-text">
          Connect device
        </Text>
      </Pressable>
    </View>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const { isConnected, status } = useBluetooth();
  const { pm25, pm10, aqiLevel, pm10Level, aqiDescription, hasData, lastUpdated } = useDeviceData();
  const { dayName, monthDay } = useCurrentDate();
  const { triggerSos, resolveAlert, isActive: sosActive, loading: sosLoading, restoring: sosRestoring } = useSos();
  const sosReadiness = useSosReadiness();
  // Periodically persist live PM2.5 readings to Supabase aqi_readings.
  // Cadence + rationale lives in the hook itself. Mounted here so it
  // runs as long as the home tab is alive — i.e. for the entire time
  // the user is in the app's foreground main flow.
  useAqiPersistence();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [notReadySheetOpen, setNotReadySheetOpen] = useState(false);

  // Auto-close the "not ready" sheet once all issues are resolved
  useEffect(() => {
    if (sosReadiness.isReady && notReadySheetOpen) {
      setNotReadySheetOpen(false);
    }
  }, [sosReadiness.isReady, notReadySheetOpen]);

  const aqiColor = AQI_COLORS[aqiLevel] ?? AQI_COLORS.good;

  // Real SOS handler — fetches the user's actual coordinates instead of the
  // hardcoded fake Kumasi coordinates that used to live here. Defense in
  // depth: re-checks readiness at trigger time so a race between the
  // hold-button completing and a permission revocation can't slip through.
  const handleTriggerSos = useCallback(async () => {
    if (!sosReadiness.isReady) {
      setNotReadySheetOpen(true);
      return;
    }
    const loc = await getCurrentSosLocation();
    if (!loc) {
      Toast.show({
        type: 'error',
        text1: 'Could not get your location',
        text2: 'Make sure GPS is on and try again.',
        visibilityTime: 5000,
      });
      return;
    }
    await triggerSos({
      lat: loc.lat,
      lng: loc.lng,
      address: loc.address,
      pm25: pm25 ?? undefined,
    });
  }, [sosReadiness.isReady, triggerSos, pm25]);

  // Tap handler for the dimmed SOS button (shown when prereqs aren't met).
  // Pops the blocking sheet so the user can fix what's missing.
  const handleNotReadyTap = useCallback(() => {
    setNotReadySheetOpen(true);
  }, []);

  // Navigate to the guardians tab AND auto-open the add sheet via query
  // param. The guardians screen reads `?openAdd=1` on mount and immediately
  // opens the form, then clears the param via setParams so subsequent visits
  // to the tab don't keep re-opening it.
  const handleAddGuardian = useCallback(() => {
    router.push('/(tabs)/guardians?openAdd=1');
  }, [router]);

  // Fetch the user's current location for the header label. Re-runs whenever
  // SOS-readiness reports that location permission flipped from denied to
  // granted (e.g. user just enabled it via the SOS setup flow). Without this
  // dep, the label would stay empty even after the user enabled location
  // mid-session, because the effect would never re-fire.
  //
  // Uses last-known position (cached, ~instant) so the dashboard isn't slowed
  // down by a fresh GPS fix. Falls back silently if permission isn't granted
  // or geocoding fails — the location row simply doesn't render.
  useEffect(() => {
    if (sosReadiness.missingLocation) {
      // No permission yet — clear any stale label and bail. The effect will
      // re-run automatically once `missingLocation` flips false.
      setLocationLabel(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const pos =
          (await Location.getLastKnownPositionAsync()) ??
          (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Lowest }));
        if (cancelled || !pos) return;
        const results = await Location.reverseGeocodeAsync(pos.coords);
        if (cancelled) return;
        const place = results[0];
        if (!place) return;
        const parts = [place.name, place.city || place.subregion, place.country].filter(Boolean);
        const dedup: string[] = [];
        for (const p of parts) if (!dedup.includes(p as string)) dedup.push(p as string);
        setLocationLabel(dedup.slice(0, 2).join(', ') || null);
      } catch {
        // GPS unavailable or geocoding throttled — leave the label empty.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sosReadiness.missingLocation]);

  return (
    <View className="flex-1 bg-surface">
      {/* Full-screen background image + darkening gradient overlay.
          IMPORTANT: ImageBackground with raw `style` (NOT className) AND
          `imageStyle={{ width:'100%', height:'100%' }}` is the only pattern
          that works on BOTH iOS and Android. The inner <Image> needs explicit
          width/height because Android's ReactImageView doesn't derive size
          from absolute top/right/bottom/left constraints alone. RN's own
          ImageBackground.js works around this internally only when you pass
          dimensions to imageStyle — NativeWind className on ImageBackground
          only styles the wrapper, not the inner Image. */}
      {/* Background image + darkening overlay.
          The image is in ImageBackground (with explicit imageStyle dimensions
          for Android). The gradient is a SIBLING (not a child) so the layers
          are independent and easy to tweak. Gradient values are deliberately
          moderate so the image stays visible — bumping above ~0.65 makes the
          screen look like solid black. */}
      <ImageBackground
        source={require('@/assets/images/home-bg.png')}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
        imageStyle={styles.bgImage}
      />
      <LinearGradient
        colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.8)']}
        locations={[0, 0.5, 1]}
        style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
      />

      <SafeAreaView className="flex-1" edges={['top']}>
        {/* iPad: cap the scrollable content area so the dashboard reads as a
            centered card rather than stretching edge-to-edge. The absolute
            SOS button below stays full-width because it lives in the
            SafeAreaView, not inside the ScrollView. */}
        <ScrollView
          className="flex-1 md:max-w-[640px] md:self-center md:w-full"
          contentContainerClassName="px-[24px] pb-[280px]"
          showsVerticalScrollIndicator={false}
        >
          {/* Date + Location header. Two-column row: date/location on the
              left, the pulsing SOS-setup nudge button on the right when SOS
              prereqs aren't met. The nudge button is the *only* on-page
              affordance for the not-ready state — the dimmed SOS button at
              the bottom is the second redundant entry point. Both fire the
              same SosNotReadySheet. */}
          <View className="gap-[16px] mt-[13px]">
            <View className="flex-row items-start justify-between gap-[12px]">
              <View className="gap-[2px] flex-1">
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                  {dayName}
                </Text>
                <Text className="font-inter-medium text-[24px] leading-[30px] tracking-[-0.15px] text-foreground">
                  {monthDay}
                </Text>
                {locationLabel ? (
                  <View className="flex-row items-center gap-[6px] mt-[4px]">
                    <MapPin size={14} color="#A4A7AE" />
                    <Text
                      className="font-inter text-[13px] leading-[18px] tracking-[-0.14px] text-foreground-muted flex-1"
                      numberOfLines={1}
                    >
                      {locationLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
              {!sosActive && !sosReadiness.isLoading && !sosReadiness.isReady ? (
                <View className="mt-[4px]" pointerEvents={notReadySheetOpen ? 'none' : 'auto'}>
                  <SosSetupNudgeButton onPress={handleNotReadyTap} />
                </View>
              ) : null}
            </View>

            {/* Last updated — only when there's an actual reading to be
                "last updated". When the device is connected but we
                haven't received the first packet yet, this row hides
                entirely so the body's pulsing orb is the single
                source of truth for "waiting for first reading…". */}
            {isConnected && lastUpdated ? (
              <View className="flex-row items-center justify-center gap-[4px]">
                <RefreshCw size={16} color="#A4A7AE" />
                <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
                  Last updated: {formatTimeAgo(lastUpdated)}
                </Text>
              </View>
            ) : null}
          </View>

          {isConnected ? (
            // ─── Connected: PM2.5 (primary) + PM10 (secondary) + connection ──
            <View className="items-center gap-[24px] mt-[16px]">
              {/* PM2.5 — primary big-number card.
                  Two visual modes:
                    - hasData → label + big number + AQI badge + description
                    - !hasData → label + animated WaitingForReadingOrb
                  The "Air Quality Index (PM2.5)" label stays in both
                  modes so the user always knows what's being measured. */}
              <View className="items-center gap-[6px]">
                {/* Two-tier label: "Air Quality Index" at the primary
                    14px size + "(PM2.5)" subordinated at 11px.
                    Implemented as TWO separate Text elements in a
                    baseline-aligned flex-row rather than a nested
                    Text. NativeWind's class cascade collides with
                    RN's intrinsic Text inheritance when you nest:
                    the inner span's size ends up driving the parent's
                    line metrics on iOS, making the outer text
                    visually shrink. Two siblings with their own
                    metrics avoid the issue entirely. */}
                <View className="flex-row items-baseline gap-[4px]">
                  <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-bright">
                    Air Quality Index
                  </Text>
                  <Text className="font-inter-medium text-[11px] leading-[16px] tracking-[-0.12px] text-foreground-bright">
                    (PM2.5)
                  </Text>
                </View>
                {hasData && pm25 != null ? (
                  <View className="items-center gap-[4px]">
                    {/* Big number — the firmware broadcasts the value
                        in real µg/m³ (the `/2500` in the firmware loop
                        is an empirical sensor-output correction, NOT
                        display compression — see constants/ble.ts).
                        We render with one decimal place because real
                        SPS30 readings rarely have meaningful precision
                        beyond ±0.1 µg/m³, and a single-decimal big
                        number reads cleaner than the previous 3
                        decimals. The µg/m³ unit label sits on the
                        baseline next to the number so the user sees
                        what unit they're looking at. */}
                    <View className="flex-row items-baseline">
                      <Text className="font-inter-bold text-[72px] leading-[88px] tracking-[-0.8px] text-foreground">
                        {pm25.toFixed(1)}
                      </Text>
                      <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground-muted ml-[4px]">
                        µg/m³
                      </Text>
                    </View>
                    <View
                      className="flex-row items-center gap-[4px] px-[10px] py-[4px] rounded-[25px]"
                      style={{ backgroundColor: 'rgba(0,0,0,0.1)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.1)' }}
                    >
                      <View
                        className="size-[10px] rounded-full"
                        style={{ backgroundColor: aqiColor.badge }}
                      />
                      <Text
                        className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px]"
                        style={{ color: aqiColor.text }}
                      >
                        {AQI_LABELS[aqiLevel]}
                      </Text>
                    </View>
                    <Text className="font-inter-medium text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted text-center">
                      {aqiDescription}
                    </Text>
                  </View>
                ) : (
                  <WaitingForReadingOrb />
                )}
              </View>

              {/* Device Status — connection + PM10 secondary stat.
                  Battery and Spray Level rows have been removed because
                  the firmware doesn't broadcast those fields and showing
                  hardcoded values in a safety app is misleading. They'll
                  come back automatically once the firmware exposes them
                  and we add them to the parser + device store. */}
              <View className="w-full gap-[16px]">
                <Text className="font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-bright">
                  Device Status
                </Text>

                <View className="gap-[16px]">
                  <StatusBar
                    icon={Bluetooth}
                    label="Connection"
                    value={status === 'reconnecting' ? 'Reconnecting...' : 'Connected'}
                    valueColor={status === 'reconnecting' ? '#F6BC2F' : '#C7CEA1'}
                  />
                  <StatusBar
                    icon={Wind}
                    label="PM 10"
                    value={pm10 != null ? `${pm10.toFixed(1)} µg/m³` : '—'}
                    // Same WHO ladder + EPA-convention colors as the
                    // PM2.5 badge above. Single source of truth via
                    // AQI_COLORS so a future palette change updates
                    // everything in lockstep.
                    //
                    // When there's no reading yet, use a neutral grey
                    // instead of the default 'good' green — same
                    // reasoning as the PM2.5 badge gating above
                    // (`pm10Level` defaults to 'good' in the store
                    // and would otherwise paint a misleading
                    // "everything's fine" color while waiting for
                    // the first sensor reading).
                    valueColor={
                      pm10 != null
                        ? (AQI_COLORS[pm10Level] ?? AQI_COLORS.good).text
                        : '#A4A7AE'
                    }
                  />
                </View>
              </View>
            </View>
          ) : (
            // ─── Not connected: empty state ─────────────────────────
            <NoDeviceEmptyState
              onConnect={() => setScannerOpen(true)}
              disabled={scannerOpen}
            />
          )}
        </ScrollView>

        {/* SOS / I'm fine Button — anchored at the bottom of the screen above
            the tab bar. Same position regardless of connected state.
            Three rendered states:
              - sosActive          → "I'm fine" hold-to-resolve (2.5s)
              - !active && ready   → "SOS" hold-to-trigger (1s)
              - !active && !ready  → dimmed Pressable that opens SosNotReadySheet
            We render the dimmed variant rather than disabling the HoldButton so
            the user gets a clear "tap me to find out why" affordance instead of
            an unresponsive ring that just doesn't fill. */}
        <View
          className="absolute left-0 right-0 items-center gap-[6px]"
          style={{ bottom: 100 }}
          pointerEvents="box-none"
        >
          {sosRestoring ? (
            // Brief placeholder while reading SecureStore on mount.
            // Prevents the SOS button from flashing before we know
            // whether an active alert needs to be restored.
            null
          ) : sosActive ? (
            <HoldButton
              label="I'm fine"
              duration={2500}
              disabled={sosLoading}
              fillColor="#66C61C"
              trackColor="rgba(156, 247, 85, 0.35)"
              progressColor="#9CF755"
              onComplete={resolveAlert}
            />
          ) : sosReadiness.isReady ? (
            <HoldButton
              label="SOS"
              duration={1000}
              disabled={sosLoading}
              fillColor="#FF0000"
              trackColor="rgba(255, 52, 52, 0.35)"
              progressColor="#FF3434"
              onComplete={handleTriggerSos}
            />
          ) : (
            <Pressable
              onPress={handleNotReadyTap}
              disabled={notReadySheetOpen}
              className="size-[140px] rounded-full items-center justify-center"
              style={{
                backgroundColor: 'rgba(255, 0, 0, 0.35)',
                borderWidth: 6,
                borderColor: 'rgba(255, 52, 52, 0.5)',
              }}
            >
              <Text
                className="font-inter-semibold text-[24px] leading-[30px] tracking-[-0.15px] text-white text-center"
                style={{ opacity: 0.7 }}
              >
                SOS
              </Text>
              {/* Warning badge in the upper-right of the button — instantly
                  legible "this isn't ready" signal even at a glance.
                  Uses the same `ShieldAlert` icon AND the same brand
                  primary `#C7CEA1` (sage) background as the
                  SosSetupNudgeButton in the page header so the two
                  affordances read as visually paired. Brand sage is
                  deliberately distinct from the WHO `good` color
                  (vivid emerald `#22C55E`) so users don't mistake it
                  for an air-quality status indicator. */}
              <View
                className="absolute size-[32px] rounded-full items-center justify-center"
                style={{
                  top: 4,
                  right: 4,
                  backgroundColor: '#C7CEA1',
                  borderWidth: 2,
                  borderColor: '#0A0A0A',
                }}
              >
                {/* Icon color matches SosSetupNudgeButton: orange-600
                    (#EA580C) — one shade deeper than the AQI
                    `unhealthy` color (#F97316) so a glance never
                    confuses this structural warning with an
                    air-quality status. */}
                <ShieldAlert size={16} color="#EA580C" />
              </View>
            </Pressable>
          )}
          {!sosRestoring && (
            <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted text-center w-[240px]">
              {sosActive
                ? 'Press and hold to confirm you are feeling fine'
                : sosReadiness.isReady
                  ? 'Press and hold to send an emergency alert with your location to all guardians'
                  : 'Tap to finish setting up SOS'}
            </Text>
          )}
        </View>
      </SafeAreaView>

      {/* Bottom sheets */}
      <DeviceScannerSheet
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
      />
      <BluetoothDetailSheet
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        onSwitchDevice={() => setScannerOpen(true)}
      />
      <SosNotReadySheet
        isOpen={notReadySheetOpen}
        onClose={() => setNotReadySheetOpen(false)}
        missingPermission={sosReadiness.missingPermission}
        locationServicesOff={sosReadiness.locationServicesOff}
        missingGuardians={sosReadiness.missingGuardians}
        onEnablePermission={sosReadiness.requestLocationPermission}
        onEnableServices={sosReadiness.openLocationSettings}
        onAddGuardian={handleAddGuardian}
      />
    </View>
  );
}

// Critical for Android: ImageBackground's inner <Image> needs explicit
// width/height in `imageStyle`, otherwise it measures to 0×0 and renders nothing.
const styles = StyleSheet.create({
  bgImage: { width: '100%', height: '100%' },
});
