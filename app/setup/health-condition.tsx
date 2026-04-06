import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Toast from 'react-native-toast-message';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { useOnboardingStore, type HealthCondition } from '@/stores/onboarding.store';

const CONDITIONS: { label: string; value: HealthCondition }[] = [
  { label: 'Asthma', value: 'asthma' },
  { label: 'COPD', value: 'copd' },
  { label: 'Lung cancer', value: 'lung_cancer' },
  { label: 'Tuberculosis', value: 'tuberculosis' },
  { label: 'Other', value: 'other' },
];

export default function SetupHealthCondition() {
  const router = useRouter();
  const { healthCondition, setHealthCondition } = useOnboardingStore();
  const [selected, setSelected] = useState<HealthCondition | null>(healthCondition);

  const handleContinue = () => {
    if (!selected) {
      Toast.show({ type: 'error', text1: 'Please select a condition' });
      return;
    }
    setHealthCondition(selected);
    router.push('/setup/connect-device');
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
              <ProgressBar progress={2 / 6} />
            </View>
          </View>

          {/* Content */}
          <View className="mt-[24px] gap-[24px]">
            {/* Header */}
            <View className="gap-[12px]">
              <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
                Tell us about your health
              </Text>
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary">
                Select your condition so we can provide personalized air-quality alerts and guidance.
              </Text>
            </View>

            {/* Condition options */}
            <View className="gap-[16px]">
              {CONDITIONS.map(({ label, value }) => (
                <Pressable
                  key={value}
                  onPress={() => setSelected(value)}
                  className={`flex-row items-center gap-[8px] h-[48px] px-[14px] rounded-[50px] bg-surface-secondary ${
                    selected === value ? 'border border-btn-primary' : ''
                  }`}
                >
                  {/* Radio circle */}
                  <View
                    className={`size-[12px] rounded-full border ${
                      selected === value
                        ? 'border-btn-primary bg-btn-primary'
                        : 'border-foreground-muted'
                    }`}
                  />
                  <Text
                    className={`font-inter text-[14px] leading-[20px] tracking-[-0.16px] ${
                      selected === value ? 'text-foreground' : 'text-foreground-muted'
                    }`}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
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
