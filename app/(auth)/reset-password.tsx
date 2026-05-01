import { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, Pressable, Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { BackButton } from '@/components/ui/BackButton';
import { useAuth } from '@/hooks/useAuth';
import Toast from 'react-native-toast-message';
import { supabase } from '@/lib/supabase';

export default function ResetPassword() {
  const router = useRouter();
  const { updatePassword, loading } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleReset = async () => {
    if (!password || !confirmPassword) {
      Toast.show({ type: 'error', text1: 'All fields are required' });
      return;
    }
    if (password.length < 6) {
      Toast.show({ type: 'error', text1: 'Password must be at least 6 characters' });
      return;
    }
    if (password !== confirmPassword) {
      Toast.show({ type: 'error', text1: 'Passwords do not match' });
      return;
    }
    const result = await updatePassword(password);
    if (result.success) {
      // Sign out the recovery session. onAuthStateChange will fire with null session,
      // and index.tsx will navigate to onboarding. We go there via root.
      await supabase.auth.signOut();
      router.replace('/');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <Pressable className="flex-1" onPress={Keyboard.dismiss}>
          <View className="flex-1 px-[24px] md:max-w-[480px] md:self-center md:w-full">
            {/* Back button */}
            <View className="pt-[26px] pb-[24px]">
              <BackButton />
            </View>

            {/* Content */}
            <View className="gap-[24px]">
              {/* Header */}
              <View className="gap-[16px]">
                <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
                  Set a New Password
                </Text>
                <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary">
                  Enter a strong new password and confirm it below to secure your account.
                </Text>
              </View>

              {/* Form */}
              <View className="gap-[32px]">
                <View className="gap-[12px]">
                  <TextInput
                    placeholder="Create password"
                    value={password}
                    onChangeText={setPassword}
                    isPassword
                  />
                  <TextInput
                    placeholder="Confirm password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    isPassword
                  />
                </View>
                <View className="items-center">
                  <Button title="Reset Password" onPress={handleReset} loading={loading} />
                </View>
              </View>
            </View>
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
