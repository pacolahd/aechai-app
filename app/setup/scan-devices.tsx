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

          {/* Device scanner handles all states */}
          <DeviceScanner onDeviceConnected={handleDeviceConnected} />
        </View>
      </SafeAreaView>
    </View>
  );
}
