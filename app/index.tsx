import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuthStore } from '@/stores/auth.store';
import { supabase } from '@/lib/supabase';

/**
 * Root entry. Acts as the auth + onboarding gate. Renders nothing of its own —
 * just decides which navigator to redirect into based on session + onboarding
 * state. Uses declarative `<Redirect>` so React re-evaluates on every state
 * change (no useEffect race conditions like Closet Heritage's pattern).
 */
export default function Index() {
  const { session, isLoading } = useAuthStore();
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);

  useEffect(() => {
    if (!session) {
      // No session — mark checked so we can redirect to auth.
      // Skip while session is still restoring on cold start.
      if (!isLoading) {
        setOnboardingChecked(true);
      }
      return;
    }

    // Session arrived — query onboarding status
    setOnboardingChecked(false);
    setHasCompletedOnboarding(false);

    const checkOnboarding = async () => {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('onboarding_completed')
          .eq('id', session.user.id)
          .maybeSingle();
        setHasCompletedOnboarding(data?.onboarding_completed ?? false);
      } catch {
        // Real error (network, RLS, etc.) — assume completed (better than
        // wrongly re-onboarding a returning user)
        setHasCompletedOnboarding(true);
      } finally {
        setOnboardingChecked(true);
      }
    };

    checkOnboarding();
  }, [session, isLoading]);

  // Still resolving — show a centered loading spinner instead of redirecting
  if (isLoading || !onboardingChecked) {
    return (
      <View className="flex-1 items-center justify-center bg-surface">
        <ActivityIndicator size="large" color="#C7CEA1" />
      </View>
    );
  }

  // Authenticated → tabs (or back into setup if not onboarded)
  if (session) {
    return <Redirect href={hasCompletedOnboarding ? '/(tabs)' : '/setup/name'} />;
  }

  // Not authenticated → onboarding carousel
  return <Redirect href="/(auth)/onboarding" />;
}
