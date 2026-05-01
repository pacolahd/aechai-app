import { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, Pressable, Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { ProgressBar } from '@/components/ui/ProgressBar';
import { TextInput } from '@/components/ui/TextInput';
import { Button } from '@/components/ui/Button';
import { SetupHero } from '@/components/ui/SetupHero';
import { useOnboardingStore } from '@/stores/onboarding.store';

export default function SetupName() {
  const router = useRouter();
  const { fullName, setFullName } = useOnboardingStore();
  const [name, setName] = useState(fullName);

  const handleContinue = () => {
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      Toast.show({ type: 'error', text1: 'Please enter your name' });
      return;
    }
    // Require at least two name parts (first + last). Each part must be ≥2 chars
    // to reject things like "R K" or single-letter padding.
    const parts = trimmed.split(' ').filter((p) => p.length >= 2);
    if (parts.length < 2) {
      Toast.show({
        type: 'error',
        text1: 'Enter your full name',
        text2: 'Please include both your first and last name.',
      });
      return;
    }
    setFullName(trimmed);
    router.push('/setup/connect-device');
  };

  return (
    <View className="flex-1 bg-surface">
      <SetupHero />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          <Pressable className="flex-1" onPress={Keyboard.dismiss}>
            <View className="flex-1 px-[24px] md:max-w-[480px] md:self-center md:w-full">
              {/* Progress bar (no back — name is the first onboarding step) */}
              <View className="pt-[18px]">
                <ProgressBar progress={1 / 5} />
              </View>

              {/* Content */}
              <View className="mt-[24px] gap-[24px]">
                {/* Header */}
                <View className="gap-[12px]">
                  <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
                    What's your name?
                  </Text>
                  <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary">
                    Tell us your full name so we can set up your profile.
                  </Text>
                </View>

                {/* Input */}
                <TextInput
                  placeholder="Your full name"
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                  autoComplete="name"
                  autoFocus
                />
              </View>
            </View>

            {/* CTA pinned to bottom */}
            <View className="items-center pb-[40px]">
              <Button title="Continue" onPress={handleContinue} />
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
