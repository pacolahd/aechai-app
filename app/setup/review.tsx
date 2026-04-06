import { useState } from 'react';
import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { User, Heart, Smartphone, MapPin } from 'lucide-react-native';
import Toast from 'react-native-toast-message';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { useOnboardingStore } from '@/stores/onboarding.store';
import { useAuthStore } from '@/stores/auth.store';
import { supabase } from '@/lib/supabase';

const CONDITION_LABELS: Record<string, string> = {
  asthma: 'Asthma',
  copd: 'COPD',
  lung_cancer: 'Lung cancer',
  tuberculosis: 'Tuberculosis',
  other: 'Other',
};

function ReviewRow({
  icon: Icon,
  label,
  value,
  isLast = false,
}: {
  icon: typeof User;
  label: string;
  value: string;
  isLast?: boolean;
}) {
  return (
    <>
      <View className="flex-row gap-[8px] items-start">
        <View className="bg-surface-secondary rounded-full p-[4px]">
          <Icon size={16} color="#FDFDFD" />
        </View>
        <View className="flex-1 gap-[4px]">
          <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
            {label}
          </Text>
          <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground">
            {value}
          </Text>
        </View>
      </View>
      {!isLast && <View className="h-[0.5px] bg-app-border" />}
    </>
  );
}

export default function SetupReview() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { fullName, healthCondition, deviceConnected, locationAllowed, reset } =
    useOnboardingStore();
  const [saving, setSaving] = useState(false);

  const handleComplete = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          full_name: fullName,
          health_condition: healthCondition,
          onboarding_completed: true,
          location_enabled: locationAllowed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      );
      if (error) throw error;

      reset();
      router.replace('/(tabs)');
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Failed to save profile',
        text2: error.message || 'Please try again',
      });
    } finally {
      setSaving(false);
    }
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
              <ProgressBar progress={1} />
            </View>
          </View>

          {/* Header */}
          <View className="gap-[12px] mt-[24px]">
            <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
              Review your information
            </Text>
            <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary">
              Check your condition, device, contacts, and permissions before confirming.
            </Text>
          </View>

          {/* Summary card */}
          <View className="border border-app-border rounded-[16px] p-[12px] gap-[16px] mt-[48px]">
            <ReviewRow
              icon={User}
              label="Name"
              value={fullName || '—'}
            />
            <ReviewRow
              icon={Heart}
              label="Health condition"
              value={healthCondition ? CONDITION_LABELS[healthCondition] : '—'}
            />
            <ReviewRow
              icon={Smartphone}
              label="Device status"
              value={deviceConnected ? 'Connected' : 'Not connected'}
            />
            <ReviewRow
              icon={MapPin}
              label="Location access"
              value={locationAllowed ? 'Allowed' : 'Not allowed'}
              isLast
            />
          </View>
        </View>

        {/* CTA */}
        <View className="items-center pb-[40px]">
          <Button title="Complete" onPress={handleComplete} loading={saving} />
        </View>
      </SafeAreaView>
    </View>
  );
}
