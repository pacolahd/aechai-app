import { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { DeviceScanner } from '@/components/bluetooth/DeviceScanner';
import { useBluetooth } from '@/hooks/useBluetooth';

export default function SetupScanDevices() {
  const router = useRouter();
  const { scan, adapterState } = useBluetooth();

  // Start scanning when screen loads (if bluetooth is ready)
  useEffect(() => {
    if (adapterState === 'on') {
      scan();
    }
  }, [adapterState]);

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
        <View className="flex-1 px-[24px]">
          {/* Back button + Progress bar */}
          <View className="flex-row items-center gap-[8px] pt-[18px] mb-[24px]">
            <BackButton />
            <View className="flex-1">
              <ProgressBar progress={3 / 6} />
            </View>
          </View>

          {/* Device scanner handles all states.
              `onSkip` is only passed in this onboarding context — dashboard
              reconnect flows omit it so users can't bail out of pairing there. */}
          <DeviceScanner onDeviceConnected={handleDeviceConnected} onSkip={handleSkip} />
        </View>
      </SafeAreaView>
    </View>
  );
}
