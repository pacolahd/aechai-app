import { useState, useRef, useEffect } from 'react';
import { View, Text, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import MapView from 'react-native-maps';
import * as Location from 'expo-location';
import Toast from 'react-native-toast-message';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { useOnboardingStore } from '@/stores/onboarding.store';

// Default region (zoomed out)
const DEFAULT_REGION = {
  latitude: 6.5244,
  longitude: 3.3792,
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
  const [loading, setLoading] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const mapRef = useRef<MapView>(null);
  const navTimeout = useRef<ReturnType<typeof setTimeout>>(null);
  const mounted = useRef(true);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      mounted.current = false;
      if (navTimeout.current) clearTimeout(navTimeout.current);
    };
  }, []);

  const navigateToReview = () => {
    if (mounted.current) router.push('/setup/review');
  };

  const handleAllow = async () => {
    setLoading(true);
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
        setLoading(false);
        navigateToReview();
        return;
      }

      // Permission granted — get position with timeout
      setPermissionGranted(true);

      let position: Location.LocationObject;
      try {
        position = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), 8000),
          ),
        ]);
      } catch {
        // GPS timed out — still granted, just skip animation
        setLoading(false);
        navigateToReview();
        return;
      }

      if (!mounted.current) return;

      const { latitude, longitude } = position.coords;

      // Animate map zoom
      mapRef.current?.animateToRegion(
        {
          latitude,
          longitude,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        },
        1200,
      );

      // Navigate after animation completes — keep loading true to prevent double-tap
      navTimeout.current = setTimeout(() => {
        if (mounted.current) {
          setLoading(false);
          navigateToReview();
        }
      }, 1800);
    } catch {
      if (!mounted.current) return;
      setLocationAllowed(false);
      setLoading(false);
      navigateToReview();
    }
  };

  const handleSkip = () => {
    setLocationAllowed(false);
    navigateToReview();
  };

  return (
    <View className="flex-1 bg-surface">
      {/* Hero gradient */}
      <View className="h-[360px] w-full absolute top-0">
        <LinearGradient
          colors={['rgba(0,0,0,0.5)', '#000000']}
          locations={[0, 1]}
          className="absolute inset-0"
        />
      </View>

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-1 px-[24px]">
          {/* Back button + Progress bar */}
          <View className="flex-row items-center gap-[8px] pt-[18px]">
            <BackButton />
            <View className="flex-1">
              <ProgressBar progress={5 / 6} />
            </View>
          </View>

          {/* Map in rounded pill container */}
          <View className="items-center mt-[24px]">
            <View className="w-full h-[305px] rounded-[500px] overflow-hidden">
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

          {/* Text — centered */}
          <View className="gap-[12px] mt-[24px]">
            <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground text-center">
              Enable location access
            </Text>
            <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-muted text-center">
              We use your live location to monitor air quality around you and alert you when levels become unsafe.
            </Text>
          </View>
        </View>

        {/* Buttons */}
        <View className="items-center gap-[16px] pb-[40px]">
          <Button title="Allow location" onPress={handleAllow} loading={loading} />
          <Button
            title="Skip for now"
            variant="secondary"
            onPress={handleSkip}
            disabled={loading}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}
