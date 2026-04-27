import { useEffect } from 'react';
import { View, Alert } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  QueryClient,
  QueryClientProvider,
  QueryCache,
  MutationCache,
} from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import { toastConfig } from '@/components/ui/ToastConfig';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { OfflineBanner } from '@/components/OfflineBanner';
import { useAppStateFocusManager } from '@/hooks/useNetworkStatus';
import { useAuthStore } from '@/stores/auth.store';
import { useOnboardingStore } from '@/stores/onboarding.store';
import { supabase } from '@/lib/supabase';
import { isAuthError, isNetworkError, safeErrorMessage } from '@/lib/errors';
import { useUpdateChecker } from '@/hooks/useUpdateChecker';
import '@/global.css';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 2,
    },
  },
  queryCache: new QueryCache({
    onError: (error) => {
      // Suppress errors during sign-out (queries fail when auth token is cleared)
      if (!useAuthStore.getState().session) return;

      if (isAuthError(error)) {
        supabase.auth.signOut();
        Toast.show({ type: 'error', text1: 'Session expired', text2: 'Please sign in again.' });
        return;
      }

      // Don't toast network errors — OfflineBanner handles that
      if (isNetworkError(error)) return;

      Toast.show({ type: 'error', text1: 'Error', text2: safeErrorMessage(error) });
    },
  }),
  mutationCache: new MutationCache({
    onError: (error) => {
      // Suppress errors during sign-out
      if (!useAuthStore.getState().session) return;

      if (isAuthError(error)) {
        supabase.auth.signOut();
        Toast.show({ type: 'error', text1: 'Session expired', text2: 'Please sign in again.' });
        return;
      }

      if (isNetworkError(error)) {
        Toast.show({
          type: 'error',
          text1: 'No connection',
          text2: 'Please check your network.',
        });
        return;
      }

      Toast.show({ type: 'error', text1: 'Error', text2: safeErrorMessage(error) });
    },
  }),
});

export default function RootLayout() {
  const setSession = useAuthStore((s) => s.setSession);

  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // React Query focus manager — auto-refetch stale queries when app returns from background
  // Note: useNetworkStatus() is called by OfflineBanner — not needed here
  useAppStateFocusManager();

  // EAS OTA update checker — shows a native Alert when a new JS bundle
  // has been downloaded and is ready to apply. User taps "Restart" →
  // app reloads with the new bundle. Only fires in production builds.
  const { updateReady, restart } = useUpdateChecker();
  useEffect(() => {
    if (updateReady) {
      Alert.alert(
        'Update Available',
        'A new version is ready. Restart now to get the latest improvements.',
        [
          { text: 'Later', style: 'cancel' },
          { text: 'Restart', onPress: restart },
        ],
      );
    }
  }, [updateReady, restart]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);

      // Clear per-user state on sign-out so the next user (e.g. shared
      // device) doesn't see stale data. Onboarding store can be populated
      // by Apple sign-in's name pre-fill even before the user completes
      // onboarding, so reset it alongside the React Query cache.
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
        useOnboardingStore.getState().reset();
      }
    });

    // Safety timeout: if auth state never resolves (e.g. network failure),
    // stop loading after 10 seconds so the app doesn't hang on splash
    const timeout = setTimeout(() => {
      if (useAuthStore.getState().isLoading) {
        useAuthStore.getState().setLoading(false);
      }
    }, 10000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, [setSession]);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <GestureHandlerRootView className="flex-1">
          <BottomSheetModalProvider>
            <GluestackUIProvider>
              <ErrorBoundary>
                <OfflineBanner />
                <View className="flex-1 bg-surface">
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      animation: 'slide_from_right',
                      contentStyle: { backgroundColor: 'transparent' },
                    }}
                  >
                    <Stack.Screen name="index" />
                    <Stack.Screen name="(auth)" />
                    <Stack.Screen name="setup" />
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="monitor-history" />
                    <Stack.Screen name="edit-profile" />
                    <Stack.Screen name="change-password" />
                    <Stack.Screen name="delete-account" />
                    <Stack.Screen name="guardian-tracking" />
                  </Stack>
                </View>
              </ErrorBoundary>
              <StatusBar style="light" />
            </GluestackUIProvider>
          </BottomSheetModalProvider>
          {/* Toast is rendered OUTSIDE BottomSheetModalProvider on purpose.
              gorhom portals every BottomSheetModal (and its backdrop) into a
              container that lives at the root of the provider's subtree, so
              anything mounted INSIDE the provider — even as a sibling rendered
              after the sheets — paints below the sheet's portal layer. Moving
              Toast out to be a sibling of the provider (still inside
              GestureHandlerRootView so it inherits the correct gesture
              context) puts it above the sheet portal in the React tree, which
              is what makes toasts visible while a sheet is open. */}
          <Toast topOffset={60} config={toastConfig} />
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
