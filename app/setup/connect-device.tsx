import { View, Text, ScrollView, Pressable, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bluetooth } from 'lucide-react-native';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { SetupHero } from '@/components/ui/SetupHero';

interface Step {
  icon?: React.ComponentType<{ size: number; color: string }>;
  iconImage?: number; // require() asset id
  title: string;
  description: string;
}

const STEPS: Step[] = [
  {
    icon: Bluetooth,
    title: 'Enable bluetooth',
    description: 'Turn on Bluetooth so your phone can detect your device.',
  },
  {
    iconImage: require('@/assets/images/search-device-icon.png'),
    title: 'Search for device',
    description: 'The app searches for nearby AeChai devices.',
  },
  {
    iconImage: require('@/assets/images/select-device-icon.png'),
    title: 'Select your device',
    description: 'Tap your AeChai device in the list to pair.',
  },
];

export default function SetupConnectDevice() {
  const router = useRouter();

  const handleConnect = () => {
    router.push('/setup/scan-devices');
  };

  const handleSkip = () => {
    // User doesn't have the device yet — they can pair from the dashboard later.
    // Onboarding store's deviceConnected stays false, review screen handles it.
    router.push('/setup/location-permission');
  };

  return (
    <View className="flex-1 bg-surface">
      {/* Mountain hero with the device illustration cropped at the hero's bottom edge.
          Per Figma node 32:558 (Frame 1000003771): device frame at x=62, y=86, w=251, h=340.
          The frame extends to y=426 — past the 360 hero bottom — so the device's bottom
          ~66px is clipped by the hero's overflow-hidden. */}
      <SetupHero>
        <View
          className="absolute left-0 right-0 items-center"
          style={{ top: 86 }}
        >
          <Image
            source={require('@/assets/images/device-illustration-connect.png')}
            style={{ width: 251, height: 230 }}
            resizeMode="contain"
          />
        </View>
      </SetupHero>

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        {/* Fixed top — back button + progress bar. Stays put when content scrolls. */}
        <View className="px-[24px] pt-[18px]">
          <View className="flex-row items-center gap-[8px]">
            <BackButton />
            <View className="flex-1">
              <ProgressBar progress={3 / 6} />
            </View>
          </View>
        </View>

        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {/* Spacer for the hero region (the absolute hero is 360px tall;
              we leave room here so the content card starts below it) */}
          <View className="h-[280px]" />

          {/* Content card */}
          <View className="px-[24px]">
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
                  <View className="flex-row gap-[10px] items-center">
                    {/* Icon — wrapped in the same circular bg as the Lucide variant */}
                    <View className="bg-surface-secondary rounded-full p-[6px] items-center justify-center">
                      {step.iconImage ? (
                        <Image
                          source={step.iconImage}
                          className="w-[20px] h-[20px]"
                          resizeMode="contain"
                        />
                      ) : step.icon ? (
                        <step.icon size={20} color="#FDFDFD" />
                      ) : null}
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
        <View className="items-center pb-[40px] pt-[16px] gap-[12px]">
          <Button title="Connect" onPress={handleConnect} />
          <Pressable
            onPress={handleSkip}
            className="h-[48px] items-center justify-center rounded-[18px] px-[32px]"
          >
            <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
              I'll do this later
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
