import { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, Pressable, Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { BackButton } from '@/components/ui/BackButton';
import { TextInput } from '@/components/ui/TextInput';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';

export default function ChangePassword() {
  const router = useRouter();
  const { changePassword, loading } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleChange = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Toast.show({ type: 'error', text1: 'All fields are required' });
      return;
    }
    if (newPassword.length < 6) {
      Toast.show({ type: 'error', text1: 'Password must be at least 6 characters' });
      return;
    }
    if (newPassword === currentPassword) {
      Toast.show({
        type: 'error',
        text1: 'New password must be different from the current one',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      Toast.show({ type: 'error', text1: 'New passwords do not match' });
      return;
    }
    const result = await changePassword(currentPassword, newPassword);
    if (result.success) {
      router.back();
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
            {/* Header */}
            <View className="flex-row items-center pt-[8px] pb-[16px]">
              <BackButton />
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-white ml-[16px]">
                Change Password
              </Text>
            </View>

            {/* Inputs — labels above each so users know what each field is for */}
            <View className="gap-[20px] mt-[16px]">
              <View className="gap-[6px]">
                <Text className="font-inter-medium text-[13px] leading-[18px] tracking-[-0.14px] text-foreground-light">
                  Current password
                </Text>
                <TextInput
                  placeholder="Enter your current password"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  isPassword
                  autoComplete="current-password"
                  textContentType="password"
                />
              </View>

              <View className="gap-[6px]">
                <Text className="font-inter-medium text-[13px] leading-[18px] tracking-[-0.14px] text-foreground-light">
                  New password
                </Text>
                <TextInput
                  placeholder="Enter a new password"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  isPassword
                  autoComplete="new-password"
                  textContentType="newPassword"
                />
              </View>

              <View className="gap-[6px]">
                <Text className="font-inter-medium text-[13px] leading-[18px] tracking-[-0.14px] text-foreground-light">
                  Confirm new password
                </Text>
                <TextInput
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  isPassword
                  autoComplete="new-password"
                  textContentType="newPassword"
                />
              </View>
            </View>

            {/* Note about other devices */}
            <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted mt-[16px]">
              For your security, you'll be signed out on other devices after changing your password.
            </Text>
          </View>

          {/* CTA */}
          <View className="items-center pb-[40px]">
            <Button title="Change password" onPress={handleChange} loading={loading} />
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
