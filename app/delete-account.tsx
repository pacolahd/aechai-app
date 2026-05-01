import { useState } from 'react';
import { View, Text, ImageBackground, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Trash2 } from 'lucide-react-native';
import Toast from 'react-native-toast-message';

import { BackButton } from '@/components/ui/BackButton';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/profile/ConfirmModal';
import { useAuthStore } from '@/stores/auth.store';
import { supabase } from '@/lib/supabase';
import { apiFetch } from '@/lib/api';

export default function DeleteAccount() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!user) return;
    setConfirmOpen(false);
    setDeleting(true);
    try {
      // Backend uses the service role to call supabase.auth.admin.deleteUser().
      // This deletes auth.users → cascades to public.profiles → cascades to all
      // child tables (devices, guardians, aqi_readings, sos_alerts, user_push_tokens)
      // in one Postgres transaction. Verified via Supabase MCP that all FKs
      // have ON DELETE CASCADE.
      const res = await apiFetch('/api/v1/account', { method: 'DELETE' });
      if (!res.success) {
        Toast.show({
          type: 'error',
          text1: 'Failed to delete account',
          text2: res.error?.message || 'Please try again',
        });
        return;
      }
      // Account is fully gone server-side. Now clear local session state and
      // navigate out. Reset the store synchronously so the auth screen can
      // mount with session=null without racing onAuthStateChange.
      await supabase.auth.signOut();
      useAuthStore.getState().reset();
      Toast.show({ type: 'success', text1: 'Account deleted' });
      router.replace('/(auth)/onboarding');
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Failed to delete', text2: error.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View className="flex-1 bg-surface">
      {/* Background image + same darkening gradient used on guardians/profile.
          pointerEvents:none on both layers so the bg never intercepts touches. */}
      <ImageBackground
        source={require('@/assets/images/others-bg.png')}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
        imageStyle={bgStyles.image}
      />
      <LinearGradient
        colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.7)']}
        locations={[0, 0.5, 1]}
        style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
      />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-1 px-[24px] md:max-w-[480px] md:self-center md:w-full">
          {/* Back button */}
          <View className="pt-[8px] pb-[16px]">
            <BackButton />
          </View>

          {/* Content */}
          <View className="mt-[48px] gap-[48px]">
            <Trash2 size={64} color="#F04438" />
            <View className="gap-[24px]">
              <Text className="font-inter-medium text-[20px] leading-[24px] text-white">
                Delete Account
              </Text>
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-muted">
                Permanently remove your account and all associated data. This action can't be undone. If you continue, you'll lose your profile, history, and settings.
              </Text>
            </View>
          </View>
        </View>

        {/* Buttons — side by side */}
        <View className="flex-row gap-[8px] px-[24px] pb-[40px] md:max-w-[480px] md:self-center md:w-full">
          <View className="flex-1">
            <Button title="Cancel" variant="cancel" onPress={() => router.back()} fullWidth />
          </View>
          <View className="flex-1">
            <Button
              title="Delete account"
              variant="destructive"
              onPress={() => setConfirmOpen(true)}
              loading={deleting}
              fullWidth
              className="rounded-[18px]"
            />
          </View>
        </View>
      </SafeAreaView>

      {/* Confirmation modal */}
      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        icon={Trash2}
        title="Are you sure?"
        body="This will permanently delete your profile, history, and settings. This cannot be undone."
        confirmLabel="Delete forever"
        confirmVariant="destructive"
        onConfirm={handleDelete}
      />
    </View>
  );
}

// Critical for Android: ImageBackground's inner <Image> needs explicit
// width/height in `imageStyle`, otherwise it measures to 0×0 and renders nothing.
const bgStyles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
