import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { CheckCircle } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { useOnboardingStore } from '@/stores/onboarding.store';
import { useBluetoothStore } from '@/stores/bluetooth.store';

export default function SetupDeviceConnected() {
  const router = useRouter();
  const { setDeviceConnected } = useOnboardingStore();
  const bleDevice = useBluetoothStore((s) => s.device);

  const handleContinue = () => {
    setDeviceConnected(
      true,
      bleDevice?.name ?? 'AeChai Device',
      bleDevice?.id ?? '',
    );
    router.push('/setup/location-permission');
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
              <ProgressBar progress={4 / 6} />
            </View>
          </View>

          {/* Header */}
          <View className="gap-[12px] mt-[24px]">
            <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
              Device connected
            </Text>
            <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary">
              Your AeChai device is now paired and ready to monitor air quality in real time.
            </Text>
          </View>

          {/* Device illustration placeholder with green glow */}
          <View className="flex-1 items-center justify-center">
            <View className="items-center">
              <View className="absolute size-[200px] rounded-full bg-device-connected/20" />
              <View className="size-[140px] rounded-full bg-surface-secondary items-center justify-center">
                <CheckCircle size={64} color="#85E13A" />
              </View>
            </View>
          </View>
        </View>

        {/* CTA */}
        <View className="items-center pb-[40px]">
          <Button title="Continue" onPress={handleContinue} />
        </View>
      </SafeAreaView>
    </View>
  );
}
