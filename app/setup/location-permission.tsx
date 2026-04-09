import { useState, useRef, useEffect } from 'react';
import { View, Text, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView from 'react-native-maps';
import * as Location from 'expo-location';
import Toast from 'react-native-toast-message';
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
  const [address, setAddress] = useState<string | null>(null);
  const mapRef = useRef<MapView>(null);
  const mounted = useRef(true);

  useEffect(() => {
    return () => {
      mounted.current = false;
    };
  }, []);

  const goToReview = () => {
    if (mounted.current) router.push('/setup/review');
  };

  const handleAllow = async () => {
    setRequesting(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!mounted.current) return;

      const granted = status === 'granted';
      setLocationAllowed(granted);

      if (!granted) {
        Toast.show({
          type: 'info',
          text1: 'Location not granted',
          text2: 'You can enable it later in Settings.',
        });
        setRequesting(false);
        return;
      }

      // Get position with timeout so a stuck GPS doesn't hang the screen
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

      // Animate map zoom to user's actual location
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

      // Reverse-geocode for a pretty address label. This is best-effort.
      let resolvedAddress = 'Your current location';
      try {
        const results = await Location.reverseGeocodeAsync({ latitude, longitude });
        if (!mounted.current) return;
        const place = results[0];
        if (place) {
          // Build a sensible label: prefer "neighbourhood, city" or fall back to country
          const parts = [place.name, place.city || place.subregion, place.country].filter(
            Boolean,
          );
          // De-dup consecutive identical parts (e.g. when name === city)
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
      // Persist the address to onboarding store so the review screen can show it.
      setLocationAllowed(true, resolvedAddress);

      setRequesting(false);
    } catch {
      if (!mounted.current) return;
      setLocationAllowed(false);
      setRequesting(false);
    }
  };

  const handleSkip = () => {
    setLocationAllowed(false);
    goToReview();
  };

  return (
    <View className="flex-1 bg-surface">
      <SetupHero />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-1 px-[24px]">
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

          {/* Text — switches between "request access" and "location confirmed" */}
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

        {/* Buttons — Allow + Skip BEFORE permission, single Continue AFTER */}
        <View className="items-center gap-[16px] pb-[40px]">
          {permissionGranted ? (
            <Button title="Continue" onPress={goToReview} />
          ) : (
            <>
              <Button title="Allow location" onPress={handleAllow} loading={requesting} />
              <Button
                title="Skip for now"
                variant="secondary"
                onPress={handleSkip}
                disabled={requesting}
              />
            </>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}
