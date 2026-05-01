import { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, Platform, Linking, Pressable, AppState } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView from 'react-native-maps';
import * as Location from 'expo-location';
import { MapPin } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { SetupHero } from '@/components/ui/SetupHero';
import { useOnboardingStore } from '@/stores/onboarding.store';

// Default region (zoomed out, Accra fallback)
const DEFAULT_REGION = {
  latitude: 5.6037,
  longitude: -0.187,
  latitudeDelta: 0.5,
  longitudeDelta: 0.5,
};

// Dark style for Google Maps on Android
// (iOS Apple Maps uses userInterfaceStyle="dark" natively)
const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#212121' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#383838' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

export default function SetupLocationPermission() {
  const router = useRouter();
  const { setLocationAllowed } = useOnboardingStore();
  const [requesting, setRequesting] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const mapRef = useRef<MapView>(null);
  const mounted = useRef(true);

  // Refs mirror the latest values so the AppState listener (set up once
  // with empty deps) always reads current state without stale closures.
  const permissionDeniedRef = useRef(permissionDenied);
  const permissionGrantedRef = useRef(permissionGranted);
  useEffect(() => { permissionDeniedRef.current = permissionDenied; }, [permissionDenied]);
  useEffect(() => { permissionGrantedRef.current = permissionGranted; }, [permissionGranted]);

  useEffect(() => {
    return () => {
      mounted.current = false;
    };
  }, []);

  const goToReview = () => {
    if (mounted.current) router.push('/setup/review');
  };

  // After permission is granted, fetch position + reverse-geocode and
  // transition the screen to the success state. Extracted so the AppState
  // listener (post-Settings round trip) can reach the same end state as
  // tapping the in-screen Continue.
  const proceedAsGranted = useCallback(async () => {
    let position: Location.LocationObject;
    try {
      position = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 8000),
        ),
      ]);
    } catch {
      // GPS timed out — still mark as granted, show map at default region
      if (!mounted.current) return;
      setPermissionGranted(true);
      setAddress('Location enabled');
      setLocationAllowed(true, 'Location enabled');
      setRequesting(false);
      return;
    }

    if (!mounted.current) return;

    const { latitude, longitude } = position.coords;

    mapRef.current?.animateToRegion(
      {
        latitude,
        longitude,
        latitudeDelta: 0.008,
        longitudeDelta: 0.008,
      },
      1200,
    );

    setPermissionGranted(true);

    let resolvedAddress = 'Your current location';
    try {
      const results = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (!mounted.current) return;
      const place = results[0];
      if (place) {
        const parts = [place.name, place.city || place.subregion, place.country].filter(
          Boolean,
        );
        const dedup: string[] = [];
        for (const p of parts) {
          if (!dedup.includes(p as string)) dedup.push(p as string);
        }
        resolvedAddress = dedup.slice(0, 2).join(', ') || 'Your current location';
      }
    } catch {
      // fall back to default
    }

    setAddress(resolvedAddress);
    setLocationAllowed(true, resolvedAddress);
    setRequesting(false);
  }, [setLocationAllowed]);

  // "Continue" triggers the OS permission dialog. App Store Guideline
  // 5.1.1(iv) requires the user always proceed to the OS request — no
  // "Skip for now" can short-circuit that. After denial we surface an
  // "Open Settings" affordance + a Continue button so the user can still
  // finish onboarding without location.
  const handleContinue = async () => {
    setRequesting(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return;

      if (status !== 'granted') {
        // User denied (in dialog) or iOS auto-rejected (previously denied).
        // Surface "Open Settings" + "Continue" so they can recover.
        setLocationAllowed(false);
        setPermissionDenied(true);
        setRequesting(false);
        return;
      }

      setLocationAllowed(true);
      setPermissionDenied(false);
      await proceedAsGranted();
    } catch {
      if (!mounted.current) return;
      setLocationAllowed(false);
      setRequesting(false);
    }
  };

  // Re-check permission when the app returns from background. If the user
  // granted permission via Settings (after we showed them the "Open Settings"
  // link in the denied state), transition to the granted state automatically
  // instead of leaving them with a stale "Location is turned off" screen.
  // We use getForegroundPermissionsAsync (status check, no prompt) so we
  // never re-show the OS dialog here.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextState) => {
      if (nextState !== 'active') return;
      if (!mounted.current) return;
      // Only act when we're sitting in the denied state — don't disturb
      // a user who's already on the success screen or hasn't asked yet.
      if (!permissionDeniedRef.current) return;
      if (permissionGrantedRef.current) return;

      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (!mounted.current) return;
        if (status !== 'granted') return;

        setPermissionDenied(false);
        setLocationAllowed(true);
        setRequesting(true);
        await proceedAsGranted();
      } catch {
        // Status check failed — leave state as-is; user can still tap
        // Continue or Open Settings manually.
      }
    });
    return () => subscription.remove();
  }, [proceedAsGranted, setLocationAllowed]);

  const handleOpenSettings = () => {
    Linking.openSettings();
  };

  return (
    <View className="flex-1 bg-surface">
      <SetupHero />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-1 px-[24px] md:max-w-[480px] md:self-center md:w-full">
          {/* Back button + Progress bar */}
          <View className="flex-row items-center gap-[8px] pt-[18px]">
            <BackButton />
            <View className="flex-1">
              <ProgressBar progress={4 / 5} />
            </View>
          </View>

          {/* Map in rounded pill container */}
          <View className="items-center mt-[34px]">
            <View className="w-full h-[305px] rounded-full overflow-hidden">
              <MapView
                ref={mapRef}
                style={{ width: '100%', height: '100%' }}
                initialRegion={DEFAULT_REGION}
                userInterfaceStyle="dark"
                customMapStyle={Platform.OS === 'android' ? DARK_MAP_STYLE : undefined}
                showsUserLocation={permissionGranted}
                showsMyLocationButton={false}
                showsCompass={false}
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
              />
            </View>
          </View>

          {/* Text — three states: pre-request, granted+address, denied */}
          {permissionGranted && address ? (
            <View className="gap-[12px] mt-[24px] items-center">
              <View className="flex-row items-center gap-[6px]">
                <MapPin size={16} color="#C7CEA1" />
                <Text className="font-inter-medium text-[12px] uppercase tracking-[1px] text-btn-primary">
                  Location enabled
                </Text>
              </View>
              <Text className="font-inter-semibold text-[24px] leading-[30px] text-foreground text-center">
                {address}
              </Text>
              <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted text-center">
                We'll use this to monitor air quality around you.
              </Text>
            </View>
          ) : permissionDenied ? (
            <View className="gap-[12px] mt-[24px]">
              <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground text-center">
                Location is turned off
              </Text>
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-muted text-center">
                AeChai needs location access to monitor air quality around you and to attach your position to SOS alerts. You can enable it in Settings, or continue without it.
              </Text>
            </View>
          ) : (
            <View className="gap-[12px] mt-[24px]">
              <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground text-center">
                Enable location access
              </Text>
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-muted text-center">
                We use your live location to monitor air quality around you and alert you when levels become unsafe.
              </Text>
            </View>
          )}
        </View>

        {/* CTA — Continue is the only pre-permission action (Apple 5.1.1(iv)).
            Post-permission states surface Settings + Continue when denied. */}
        <View className="items-center gap-[12px] pb-[40px]">
          {permissionGranted ? (
            <Button title="Continue" onPress={goToReview} />
          ) : permissionDenied ? (
            <>
              <Button title="Continue" onPress={goToReview} />
              <Pressable
                onPress={handleOpenSettings}
                className="h-[48px] items-center justify-center rounded-[18px] px-[32px]"
              >
                <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-btn-primary">
                  Open Settings
                </Text>
              </Pressable>
            </>
          ) : (
            <Button title="Continue" onPress={handleContinue} loading={requesting} />
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}
