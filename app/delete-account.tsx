import { useState } from 'react';
import { View, Text } from 'react-native';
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
      // Call backend to fully delete auth user (admin API)
      const res = await apiFetch('/api/v1/account', { method: 'DELETE' });
      if (!res.success) {
        // Fallback: at least delete profile data client-side
        await supabase.from('profiles').delete().eq('id', user.id);
      }
      await supabase.auth.signOut();
      // Reset the auth store synchronously so the next screen mounts with
      // session=null and the auth-only navigator can take over.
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
      {/* Hero gradient */}
      <View className="h-[297px] w-full absolute top-0">
        <LinearGradient
          colors={['rgba(0,0,0,0.5)', '#000000']}
          locations={[0, 1]}
          className="absolute inset-0"
        />
      </View>

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-1 px-[24px]">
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
        <View className="flex-row gap-[8px] px-[24px] pb-[40px]">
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
