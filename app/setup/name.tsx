import { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, Pressable, Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Toast from 'react-native-toast-message';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { TextInput } from '@/components/ui/TextInput';
import { Button } from '@/components/ui/Button';
import { useOnboardingStore } from '@/stores/onboarding.store';

export default function SetupName() {
  const router = useRouter();
  const { fullName, setFullName } = useOnboardingStore();
  const [name, setName] = useState(fullName);

  const handleContinue = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Toast.show({ type: 'error', text1: 'Please enter your name' });
      return;
    }
    setFullName(trimmed);
    router.push('/setup/health-condition');
  };

  return (
    <View className="flex-1 bg-surface">
      {/* Hero gradient background */}
      <View className="h-[360px] w-full absolute top-0">
        <LinearGradient
          colors={['rgba(0,0,0,0.5)', '#000000']}
          locations={[0, 1]}
          className="absolute inset-0"
        />
      </View>

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          <Pressable className="flex-1" onPress={Keyboard.dismiss}>
            <View className="flex-1 px-[24px]">
              {/* Back button + Progress bar */}
              <View className="flex-row items-center gap-[8px] pt-[18px]">
                <BackButton />
                <View className="flex-1">
                  <ProgressBar progress={1 / 6} />
                </View>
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
