import { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/stores/auth.store';
import { supabase } from '@/lib/supabase';

export default function Index() {
  const router = useRouter();
  const { session, isLoading } = useAuthStore();

  useEffect(() => {
    if (isLoading) return;

    if (!session) {
      router.replace('/(auth)/onboarding');
      return;
    }

    // Check onboarding status
    const checkOnboarding = async () => {
      try {
        // maybeSingle returns null data (no error) when no rows found
        const { data, error } = await supabase
          .from('profiles')
          .select('onboarding_completed')
          .eq('id', session.user.id)
          .maybeSingle();

        if (error) {
          // Real error (network, RLS, etc.) — go to tabs rather than
          // sending an already-onboarded user back to setup
          router.replace('/(tabs)');
          return;
        }

        if (!data || !data.onboarding_completed) {
          router.replace('/setup/name');
        } else {
          router.replace('/(tabs)');
        }
      } catch {
        router.replace('/(tabs)');
      }
    };

    checkOnboarding();
  }, [session, isLoading, router]);

  return (
    <View className="flex-1 items-center justify-center bg-surface">
      <ActivityIndicator size="large" color="#C7CEA1" />
    </View>
  );
}
