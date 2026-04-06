import { View, Text, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Bluetooth, Scan, Smartphone } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';

const STEPS = [
  {
    icon: Bluetooth,
    title: 'Enable bluetooth',
    description: 'Turn on Bluetooth so your phone can detect your device.',
  },
  {
    icon: Scan,
    title: 'Search for device',
    description: 'The app searches for nearby AeChai devices.',
  },
  {
    icon: Smartphone,
    title: 'Select your device',
    description: 'Tap your AeChai device in the list to pair.',
  },
];

export default function SetupConnectDevice() {
  const router = useRouter();

  const handleConnect = () => {
    router.push('/setup/scan-devices');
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
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          <View className="px-[24px]">
            {/* Back button + Progress bar */}
            <View className="flex-row items-center gap-[8px] pt-[18px]">
              <BackButton />
              <View className="flex-1">
                <ProgressBar progress={3 / 6} />
              </View>
            </View>
          </View>

          {/* Device illustration placeholder */}
          <View className="h-[180px] items-center justify-center mt-[16px]">
            <View className="size-[120px] rounded-full bg-surface-secondary items-center justify-center">
              <Smartphone size={48} color="#A4A7AE" />
            </View>
          </View>

          {/* Content card */}
          <View className="px-[24px] mt-[16px]">
            {/* Header */}
            <View className="gap-[12px] mb-[24px]">
              <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
                Connect your AeChai device
              </Text>
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary">
                Turn on your APM monitor and pair it to start tracking the air around you.
              </Text>
            </View>

            {/* Steps card */}
            <View className="border border-app-border rounded-[16px] p-[12px] gap-[16px]">
              {STEPS.map((step, index) => (
                <View key={step.title}>
                  <View className="flex-row gap-[8px] items-start">
                    {/* Icon */}
                    <View className="bg-surface-secondary rounded-full p-[5px]">
                      <step.icon size={21} color="#FDFDFD" />
                    </View>
                    {/* Text */}
                    <View className="flex-1 gap-[4px]">
                      <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground">
                        {step.title}
                      </Text>
                      <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
                        {step.description}
                      </Text>
                    </View>
                  </View>
                  {/* Divider (not on last) */}
                  {index < STEPS.length - 1 && (
                    <View className="h-[0.5px] bg-app-border mt-[16px]" />
                  )}
                </View>
              ))}
            </View>
          </View>
        </ScrollView>

        {/* CTA */}
        <View className="items-center pb-[40px] pt-[16px]">
          <Button title="Connect" onPress={handleConnect} />
        </View>
      </SafeAreaView>
    </View>
  );
}
