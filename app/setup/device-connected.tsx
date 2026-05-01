import { View, Text, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { SetupHero } from '@/components/ui/SetupHero';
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
      {/* Mountain hero — top 360px */}
      <SetupHero />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        {/* Top — progress bar + header on top of the hero */}
        <View className="px-[24px] md:max-w-[480px] md:self-center md:w-full">
          <View className="flex-row items-center gap-[8px] pt-[18px]">
            <BackButton />
            <View className="flex-1">
              <ProgressBar progress={3 / 5} />
            </View>
          </View>

          <View className="gap-[12px] mt-[24px]">
            <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
              Device connected
            </Text>
            <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary">
              Your AeChai device is now paired and ready to monitor air quality in real time.
            </Text>
          </View>
        </View>

        {/* Middle — device, anchored toward the top of the body region (closer to
            the header text). resizeMode="contain" preserves aspect ratio. */}
        <View className="flex-1 items-center justify-start w-full pt-[8px]">
          <Image
            source={require('@/assets/images/device-illustration-connected.png')}
            style={{ width: '100%', height: '85%' }}
            resizeMode="contain"
          />
        </View>

        {/* CTA */}
        <View className="items-center pb-[40px]">
          <Button title="Continue" onPress={handleContinue} />
        </View>
      </SafeAreaView>
    </View>
  );
}
