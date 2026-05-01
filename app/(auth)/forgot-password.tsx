import { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform, Pressable, Keyboard } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { BackButton } from '@/components/ui/BackButton';
import { useAuth } from '@/hooks/useAuth';

export default function ForgotPassword() {
  const router = useRouter();
  const { email: prefillEmail } = useLocalSearchParams<{ email?: string }>();
  const { resetPasswordForEmail, loading } = useAuth();
  const [email, setEmail] = useState(prefillEmail ?? '');

  const handleSendOTP = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      Toast.show({ type: 'error', text1: 'Please enter your email' });
      return;
    }
    const result = await resetPasswordForEmail(trimmed);
    if (result.success) {
      Toast.show({ type: 'success', text1: 'Code sent', text2: 'Check your email for a reset code' });
      router.push({ pathname: '/(auth)/verify-email', params: { email: trimmed, flow: 'reset' } });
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
                  Forgot Your Password?
                </Text>
                <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary">
                  Enter your email address and we'll send a verification code to reset your password.
                </Text>
              </View>

              {/* Form */}
              <View className="gap-[32px]">
                <TextInput
                  placeholder="Your email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                />
                <View className="items-center">
                  <Button title="Send OTP" onPress={handleSendOTP} loading={loading} />
                </View>
              </View>
            </View>
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
