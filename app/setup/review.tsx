import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  User,
  Heart,
  Smartphone,
  MapPin,
  ChevronRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react-native';
import Toast from 'react-native-toast-message';

import { BackButton } from '@/components/ui/BackButton';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Button } from '@/components/ui/Button';
import { SetupHero } from '@/components/ui/SetupHero';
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

interface ReviewRowProps {
  icon: typeof User;
  iconAccentColor: string; // hex
  label: string;
  value: string;
  status?: 'set' | 'unset' | null; // for fields with binary set/unset state (device, location)
  statusLabel?: string;
  onEdit: () => void;
  isLast?: boolean;
}

function ReviewRow({
  icon: Icon,
  iconAccentColor,
  label,
  value,
  status,
  statusLabel,
  onEdit,
  isLast = false,
}: ReviewRowProps) {
  return (
    <>
      <Pressable
        onPress={onEdit}
        className="flex-row items-center gap-[12px] py-[4px]"
        android_ripple={{ color: '#FFFFFF10' }}
      >
        {/* Icon in tinted dark pill */}
        <View
          className="size-[40px] rounded-full items-center justify-center"
          style={{ backgroundColor: `${iconAccentColor}22` }}
        >
          <Icon size={18} color={iconAccentColor} fill={iconAccentColor} />
        </View>

        {/* Label + value */}
        <View className="flex-1 gap-[2px]">
          <Text className="font-inter text-[11px] uppercase tracking-[0.6px] text-foreground-muted">
            {label}
          </Text>
          <Text
            className="font-inter-medium text-[15px] leading-[20px] tracking-[-0.16px] text-foreground"
            numberOfLines={2}
          >
            {value}
          </Text>
        </View>

        {/* Status pill (for device/location) OR chevron */}
        {status ? (
          <View
            className={`flex-row items-center gap-[4px] px-[8px] py-[4px] rounded-full ${
              status === 'set' ? 'bg-device-connected/15' : 'bg-foreground-muted/15'
            }`}
          >
            {status === 'set' ? (
              <CheckCircle2 size={12} color="#85E13A" fill="#85E13A" />
            ) : (
              <XCircle size={12} color="#A4A7AE" />
            )}
            <Text
              className={`font-inter-medium text-[10px] uppercase tracking-[0.4px] ${
                status === 'set' ? 'text-device-connected' : 'text-foreground-muted'
              }`}
            >
              {statusLabel}
            </Text>
          </View>
        ) : (
          <ChevronRight size={16} color="#A4A7AE" />
        )}
      </Pressable>
      {!isLast && <View className="h-[0.5px] bg-app-border ml-[52px]" />}
    </>
  );
}

export default function SetupReview() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const {
    fullName,
    healthCondition,
    deviceConnected,
    locationAllowed,
    locationAddress,
    reset,
  } = useOnboardingStore();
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
      <SetupHero />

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
              Tap any item to edit before confirming.
            </Text>
          </View>

          {/* Summary card */}
          <View className="border border-app-border rounded-[18px] p-[16px] gap-[12px] mt-[40px] bg-surface-secondary/40">
            <ReviewRow
              icon={User}
              iconAccentColor="#60A5FA"
              label="Name"
              value={fullName || 'Not set'}
              onEdit={() => router.push('/setup/name')}
            />
            <ReviewRow
              icon={Heart}
              iconAccentColor="#F472B6"
              label="Health condition"
              value={
                healthCondition ? CONDITION_LABELS[healthCondition] : 'Not selected'
              }
              onEdit={() => router.push('/setup/health-condition')}
            />
            <ReviewRow
              icon={Smartphone}
              iconAccentColor="#85E13A"
              label="Device"
              value={deviceConnected ? 'AeChai monitor paired' : 'No device paired'}
              status={deviceConnected ? 'set' : 'unset'}
              statusLabel={deviceConnected ? 'Connected' : 'Skipped'}
              onEdit={() => router.push('/setup/connect-device')}
            />
            <ReviewRow
              icon={MapPin}
              iconAccentColor="#FBBF24"
              label="Location"
              value={
                locationAllowed
                  ? locationAddress || 'Location enabled'
                  : 'Not allowed'
              }
              onEdit={() => router.push('/setup/location-permission')}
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
