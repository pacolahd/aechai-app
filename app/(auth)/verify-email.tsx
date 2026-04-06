import { useState, useEffect } from 'react';
import { View, Text, Pressable, Keyboard } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Mail } from 'lucide-react-native';
import Toast from 'react-native-toast-message';

import { Button } from '@/components/ui/Button';
import { OTPInput } from '@/components/ui/OTPInput';
import { BackButton } from '@/components/ui/BackButton';
import { useAuth } from '@/hooks/useAuth';

const RESEND_COOLDOWN = 60;

export default function VerifyEmail() {
  const router = useRouter();
  const { email, flow } = useLocalSearchParams<{ email?: string; flow?: 'signup' | 'reset' }>();
  const { verifyOtp, resendOtp, loading } = useAuth();
  const [otpCode, setOtpCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(RESEND_COOLDOWN);

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleVerify = async (code: string) => {
    setOtpCode(code);
    Keyboard.dismiss();
    if (!email) return;

    const otpType = flow === 'reset' ? 'recovery' : 'email';
    const result = await verifyOtp(email, code, otpType);
    if (result.success) {
      if (flow === 'reset') {
        // After recovery verification, Supabase creates a session
        // with PASSWORD_RECOVERY event — user can now call updatePassword
        router.replace('/(auth)/reset-password');
      } else {
        // After signup verification, onAuthStateChange fires with a new session.
        // Navigate to root — index.tsx checks onboarding and routes accordingly.
        router.replace('/');
      }
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || !email) return;
    const result = await resendOtp(email);
    if (result.success) {
      setResendCooldown(RESEND_COOLDOWN);
      Toast.show({ type: 'success', text1: 'Code resent', text2: 'Check your email' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom']}>
      <Pressable className="flex-1" onPress={Keyboard.dismiss}>
        <View className="px-[24px] pt-[26px]">
          <BackButton />
        </View>
        <View className="flex-1 items-center justify-center px-[24px]">
          <View className="w-full items-center gap-[32px]">
            {/* Envelope illustration + text */}
            <View className="items-center gap-[18px]">
              <View className="w-[196px] h-[205px] items-center justify-center">
                <Mail size={80} color="#A4A7AE" strokeWidth={1} />
              </View>

              <View className="gap-[12px] w-full">
                <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground text-center">
                  Check your email
                </Text>
                <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary text-center">
                  We've sent a one-time code to{' '}
                  {email ? (
                    <Text className="font-inter-medium text-foreground">{email}</Text>
                  ) : (
                    'your inbox'
                  )}
                  . Enter it below to verify your account.
                </Text>
              </View>
            </View>

            {/* OTP Input */}
            <OTPInput
              length={4}
              onComplete={handleVerify}
              onCodeChange={setOtpCode}
            />

            {/* Actions */}
            <View className="items-center gap-[12px]">
              <Button
                title="Verify"
                onPress={() => otpCode.length === 4 && handleVerify(otpCode)}
                loading={loading}
              />
              <Pressable
                onPress={handleResend}
                disabled={resendCooldown > 0}
                className="items-center justify-center px-[24px] py-[13px] rounded-[16px]"
              >
                <Text className="font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                  {resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : 'Resend'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Pressable>
    </SafeAreaView>
  );
}
