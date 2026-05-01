import { useEffect } from 'react';
import { View, Text, ScrollView, Image, BackHandler } from 'react-native';
import { useRouter, useNavigation } from 'expo-router';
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
  const navigation = useNavigation();

  // Whether there's a previous screen WITHIN the setup stack to go back to.
  // - For Apple/Google users, /index.tsx redirects directly here so the setup
  //   stack starts at this screen (routes.length === 1) — back would pop into
  //   /(auth)/onboarding which is wrong for an authenticated user.
  // - For email users coming via /setup/name, the stack is [name, connect-device]
  //   and back returns them to the name step (correct).
  // - For users editing from /setup/review, the stack is [..., review, connect-device]
  //   and back returns them to review (correct).
  // We use `routes.length > 1` over `canGoBack()` because the latter returns
  // true for any parent navigator history (e.g. /(auth)/onboarding), which is
  // exactly the back destination we want to suppress.
  const hasInternalBack = (navigation.getState()?.routes?.length ?? 0) > 1;

  // Disable the iOS swipe-back gesture when there's no internal back target,
  // for the same reason as hiding the BackButton — otherwise the user could
  // swipe-right and slip out of the setup stack into /(auth)/onboarding.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: hasInternalBack });
  }, [navigation, hasInternalBack]);

  // Same protection for Android's hardware back button: when there's no
  // valid back target, intercept and no-op rather than letting RN pop the
  // setup stack into /(auth)/onboarding.
  useEffect(() => {
    if (hasInternalBack) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [hasInternalBack]);

  // "Continue" advances to scan-devices, where the OS Bluetooth permission
  // dialog is triggered. App Store Guideline 5.1.1(iv) requires that the
  // user always proceed to the OS permission request from this screen — no
  // "skip" button can short-circuit that. Users who don't have a device
  // yet can skip from the *post-permission* "no devices found" state in
  // the device scanner.
  const handleContinue = () => {
    router.push('/setup/scan-devices');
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
        {/* Fixed top — back button + progress bar. Stays put when content scrolls.
            Back button is hidden when this screen is the first entry in the
            setup stack (Apple/Google users who skipped the name step). */}
        <View className="px-[24px] pt-[18px] md:max-w-[480px] md:self-center md:w-full">
          <View className="flex-row items-center gap-[8px]">
            {hasInternalBack ? <BackButton /> : null}
            <View className="flex-1">
              <ProgressBar progress={2 / 5} />
            </View>
          </View>
        </View>

        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {/* Spacer for the hero region (the absolute hero is 360px tall;
              we leave room here so the content card starts below it) */}
          <View className="h-[280px]" />

          {/* iPad: cap content width to match the constrained header above. */}
          <View className="px-[24px] md:max-w-[480px] md:self-center md:w-full">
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
        <View className="items-center pb-[40px] pt-[16px]">
          <Button title="Continue" onPress={handleContinue} />
        </View>
      </SafeAreaView>
    </View>
  );
}
