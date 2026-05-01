import { useEffect, useRef } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RefreshCw } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { DeviceScanner } from '@/components/bluetooth/DeviceScanner';
import { useBluetooth } from '@/hooks/useBluetooth';

export default function SetupScanDevices() {
  const router = useRouter();
  const { scan, adapterState, isScanning, isConnecting, scannedDevices } = useBluetooth();
  const hasDevices = scannedDevices.length > 0;
  // Guard against firing scan() multiple times when adapterState flips. Without
  // this, repeated BLE permission requests on iOS can lock up touch handling.
  const hasScannedRef = useRef(false);

  useEffect(() => {
    if (adapterState === 'on' && !hasScannedRef.current) {
      hasScannedRef.current = true;
      scan();
    }
  }, [adapterState, scan]);

  const handleDeviceConnected = () => {
    router.replace('/setup/device-connected');
  };

  const handleSkip = () => {
    // User can pair from the dashboard later. Onboarding store's deviceConnected
    // stays false; review screen + dashboard handle the un-paired state.
    router.replace('/setup/location-permission');
  };

  return (
    <View className="flex-1 bg-surface">
      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-1 px-[24px] md:max-w-[480px] md:self-center md:w-full">
          {/* Back button + Progress bar */}
          <View className="flex-row items-center gap-[8px] pt-[18px] mb-[24px]">
            <BackButton />
            <View className="flex-1">
              <ProgressBar progress={2 / 5} />
            </View>
          </View>

          {/* Heading row — title on the left, scanning/rescan toggle on the right.
              Title is 16px so it fits comfortably alongside the toggle on every
              screen size; `numberOfLines={1}` is a belt-and-suspenders safety net. */}
          <View className="flex-row items-center justify-between gap-[12px] mb-[24px]">
            <Text
              className="font-inter-medium text-[18px] leading-[20px] text-foreground flex-1"
              numberOfLines={1}
            >
              Connect to a device
            </Text>
            {!isConnecting && hasDevices && (
              isScanning ? (
                <View className="flex-row items-center gap-[6px]">
                  <ActivityIndicator size="small" color="#A4A7AE" />
                  <Text className="font-inter text-[12px] text-foreground-muted">
                    Still scanning...
                  </Text>
                </View>
              ) : (
                <Pressable onPress={scan} className="flex-row items-center gap-[4px]">
                  <RefreshCw size={14} color="#C7CEA1" />
                  <Text className="font-inter-medium text-[12px] text-btn-primary">
                    Rescan
                  </Text>
                </Pressable>
              )
            )}
          </View>

          {/* Device scanner handles all states.
              `onSkip` is only passed in this onboarding context — dashboard
              reconnect flows omit it so users can't bail out of pairing there.
              `hideStatusToggle` because we render it in the heading row above. */}
          <DeviceScanner
            onDeviceConnected={handleDeviceConnected}
            onSkip={handleSkip}
            hideStatusToggle
          />
        </View>
      </SafeAreaView>
    </View>
  );
}
