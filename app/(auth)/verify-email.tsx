import { useState, useEffect } from 'react';
import { View, Text, Pressable, Keyboard, Image } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  // Bumping this on each successful resend remounts <OTPInput />, which clears
  // its internal `values` state and re-runs autoFocus on the first box.
  const [otpInputKey, setOtpInputKey] = useState(0);

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleVerify = async (code: string) => {
    setOtpCode(code);
    Keyboard.dismiss();
    if (!email || code.length !== 6) return;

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
      // Clear the OTP boxes — the previous code is now invalid.
      setOtpCode('');
      setOtpInputKey((k) => k + 1);
      Toast.show({ type: 'success', text1: 'Code resent', text2: 'Check your email' });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom']}>
      <Pressable className="flex-1" onPress={Keyboard.dismiss}>
        <View className="px-[24px] pt-[26px]">
          <BackButton />
        </View>
        <View className="flex-1 items-center justify-start px-[24px] pt-10">
          <View className="w-full items-center gap-[32px] md:max-w-[480px]">
            {/* Envelope illustration + text */}
            <View className="items-center gap-[18px]">
              <Image
                source={require('@/assets/images/email-icon.png')}
                className="w-[196px] h-[205px]"
                resizeMode="contain"
              />


              <View className="gap-[12px] w-full items-center">
                <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground text-center">
                  Check your email
                </Text>
                {/* Email rendered on its OWN line — keeps it from wrapping mid-address.
                    `numberOfLines={1}` + middle ellipsize handles very long emails by
                    showing both the start and the @domain (e.g. "verylo…@gmail.com"). */}
                {email ? (
                  <View className="w-full items-center gap-[4px]">
                    <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted text-center">
                      We've sent a one-time code to
                    </Text>
                    <Text
                      className="font-inter-medium text-[16px] leading-[22px] tracking-[-0.18px] text-foreground text-center"
                      numberOfLines={1}
                      ellipsizeMode="middle"
                    >
                      {email}
                    </Text>
                  </View>
                ) : (
                  <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary text-center">
                    We've sent a one-time code to your inbox.
                  </Text>
                )}
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted text-center">
                  Enter it below to verify your account.
                </Text>
              </View>
            </View>

            {/* OTP Input — `key` bumps on resend so the boxes clear */}
            <OTPInput
              key={otpInputKey}
              length={6}
              onComplete={handleVerify}
              onCodeChange={setOtpCode}
            />

            {/* Actions */}
            <View className="items-center gap-[12px]">
              <Button
                title="Verify"
                onPress={() => otpCode.length === 6 && handleVerify(otpCode)}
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
