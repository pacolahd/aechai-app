import { useState, useEffect } from 'react';
import { View, Text, Pressable, KeyboardAvoidingView, Platform, Keyboard, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import Toast from 'react-native-toast-message';

import { BackButton } from '@/components/ui/BackButton';
import { TextInput } from '@/components/ui/TextInput';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/auth.store';
import { supabase } from '@/lib/supabase';
import type { HealthCondition } from '@/stores/onboarding.store';

const CONDITIONS: { label: string; value: HealthCondition }[] = [
  { label: 'Asthma', value: 'asthma' },
  { label: 'COPD', value: 'copd' },
  { label: 'Lung cancer', value: 'lung_cancer' },
  { label: 'Tuberculosis', value: 'tuberculosis' },
  { label: 'Other', value: 'other' },
];

export default function EditProfile() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [name, setName] = useState('');
  const [condition, setCondition] = useState<HealthCondition | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    if (!user) return;
    const loadProfile = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('full_name, health_condition')
          .eq('id', user.id)
          .maybeSingle();
        if (error) throw error;
        if (data) {
          setName(data.full_name || '');
          setCondition(data.health_condition as HealthCondition | null);
        }
      } catch (error: any) {
        Toast.show({ type: 'error', text1: 'Failed to load profile', text2: error.message });
      } finally {
        setLoadingProfile(false);
      }
    };
    loadProfile();
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    const trimmed = name.trim();
    if (!trimmed) {
      Toast.show({ type: 'error', text1: 'Name is required' });
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').update({
        full_name: trimmed,
        health_condition: condition,
        updated_at: new Date().toISOString(),
      }).eq('id', user.id);
      if (error) throw error;
      Toast.show({ type: 'success', text1: 'Profile updated' });
      router.back();
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Failed to update', text2: error.message });
    } finally {
      setSaving(false);
    }
  };

  if (loadingProfile) {
    return (
      <SafeAreaView className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator size="large" color="#C7CEA1" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <Pressable className="flex-1" onPress={Keyboard.dismiss}>
          <View className="flex-1 px-[24px]">
            {/* Header */}
            <View className="flex-row items-center pt-[8px] pb-[16px]">
              <BackButton />
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-white ml-[16px]">
                Edit Profile
              </Text>
            </View>

            {/* Name input */}
            <View className="gap-[24px] mt-[16px]">
              <TextInput
                placeholder="Your full name"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />

              {/* Change password link */}
              <Pressable
                onPress={() => router.push('/change-password')}
                className="bg-surface-secondary h-[48px] flex-row items-center justify-between px-[14px] rounded-[18px]"
              >
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                  Password
                </Text>
                <ChevronRight size={16} color="#A4A7AE" />
              </Pressable>

              {/* Health condition selector */}
              <View className="gap-[16px]">
                {CONDITIONS.map(({ label, value }) => (
                  <Pressable
                    key={value}
                    onPress={() => setCondition(condition === value ? null : value)}
                    className={`flex-row items-center gap-[8px] h-[48px] px-[14px] rounded-[18px] bg-surface-secondary ${
                      condition === value ? 'border border-btn-primary' : ''
                    }`}
                  >
                    <View
                      className={`size-[12px] rounded-full border ${
                        condition === value
                          ? 'border-btn-primary bg-btn-primary'
                          : 'border-foreground-muted'
                      }`}
                    />
                    <Text
                      className={`font-inter text-[14px] leading-[20px] tracking-[-0.16px] ${
                        condition === value ? 'text-foreground' : 'text-foreground-muted'
                      }`}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {/* Save CTA */}
          <View className="items-center pb-[40px]">
            <Button title="Save changes" onPress={handleSave} loading={saving} />
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
