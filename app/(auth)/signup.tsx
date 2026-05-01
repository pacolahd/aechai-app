import { useState } from 'react';
import {
  View, Text, Pressable, ScrollView,
  KeyboardAvoidingView, Platform, Keyboard, Image, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { Button } from '@/components/ui/Button';
import { TextInput } from '@/components/ui/TextInput';
import { useAuth } from '@/hooks/useAuth';

export default function SignUp() {
  const router = useRouter();
  const { signUpWithEmail, signInWithGoogle, signInWithApple, loading, loadingMethod } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleGoogleSignIn = async () => {
    const result = await signInWithGoogle();
    if (result.success) router.replace('/');
  };

  const handleAppleSignIn = async () => {
    const result = await signInWithApple();
    if (result.success) router.replace('/');
  };

  const handleSignUp = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password || !confirmPassword) {
      Toast.show({ type: 'error', text1: 'Please fill in all fields' });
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
    const result = await signUpWithEmail(trimmedEmail, password);
    if (result.success) {
      Toast.show({ type: 'success', text1: 'Check your email', text2: 'We sent you a verification code' });
      router.push({ pathname: '/(auth)/verify-email', params: { email: trimmedEmail, flow: 'signup' } });
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <Pressable className="flex-1" onPress={Keyboard.dismiss}>
          <ScrollView
            className="flex-1"
            contentContainerClassName="px-[24px] pt-[31px] pb-[24px] items-center"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* iPad: cap content width so the form doesn't span the full
                tablet width. Phone (<md) keeps w-full edge-to-edge. */}
            <View className="w-full items-center md:max-w-[480px]">
            {/* Logo */}
            <Image
              source={require('@/assets/images/logo.png')}
              className="h-[64px] w-[120px] mb-[24px]"
              resizeMode="contain"
            />


            {/* Header */}
            <View className="w-full gap-[16px] items-center mb-[24px]">
              <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground text-center">
                Create your account
              </Text>
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary text-center">
                Start monitoring your air quality and stay protected everywhere you go.
              </Text>
            </View>

            {/* Form */}
            <View className="w-full gap-[32px]">
              {/* Inputs */}
              <View className="w-full gap-[12px]">
                <TextInput
                  placeholder="Your email"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                />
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

              {/* Sign up CTA */}
              <View className="items-center">
                <Button
                  title="Sign up"
                  onPress={handleSignUp}
                  loading={loadingMethod === 'signUp'}
                  disabled={loading && loadingMethod !== 'signUp'}
                />
              </View>
            </View>

            {/* Divider */}
            <View className="w-full flex-row items-center my-[22px]">
              <View className="flex-1 h-[0.5px] bg-foreground-muted" />
              <View className="bg-surface px-[8px]">
                <Text className="font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px] text-white text-center">
                  or
                </Text>
              </View>
              <View className="flex-1 h-[0.5px] bg-foreground-muted" />
            </View>

            {/* SSO Buttons — when this specific button is in flight, swap its
                icon for a spinner. Other buttons stay disabled but visually idle. */}
            <View className="w-full gap-[12px]">
              {Platform.OS === 'ios' && (
                <Pressable
                  onPress={handleAppleSignIn}
                  disabled={loading}
                  className="w-full h-[48px] flex-row items-center justify-center rounded-[18px] gap-[8px] border-[0.5px] border-foreground-muted"
                >
                  {loadingMethod === 'apple' ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Image
                      source={require('@/assets/images/apple-icon.png')}
                      className="w-[18px] h-[18px]"
                      resizeMode="contain"
                    />
                  )}
                  <Text className="font-inter-medium text-[14px] tracking-[-0.16px] text-foreground">
                    Continue with Apple
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={handleGoogleSignIn}
                disabled={loading}
                className="w-full h-[48px] flex-row items-center justify-center rounded-[18px] gap-[8px] border-[0.5px] border-foreground-muted"
              >
                {loadingMethod === 'google' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Image
                    source={require('@/assets/images/google-icon.png')}
                    className="w-[18px] h-[18px]"
                    resizeMode="contain"
                  />
                )}
                <Text className="font-inter-medium text-[14px] tracking-[-0.16px] text-foreground">
                  Continue with Google
                </Text>
              </Pressable>

              {/* Login link */}
              <Pressable
                onPress={() => router.replace('/(auth)/login')}
                className="w-full h-[48px] items-center justify-center rounded-[18px]"
              >
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                  Already have an account?{' '}
                  <Text className="text-btn-primary">Log in</Text>
                </Text>
              </Pressable>
            </View>
            </View>
          </ScrollView>
        </Pressable>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
