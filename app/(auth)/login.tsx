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

export default function Login() {
  const router = useRouter();
  const { signInWithEmail, signInWithGoogle, signInWithApple, loading, loadingMethod } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleGoogleSignIn = async () => {
    const result = await signInWithGoogle();
    if (result.success) router.replace('/');
  };

  const handleAppleSignIn = async () => {
    const result = await signInWithApple();
    if (result.success) router.replace('/');
  };

  const handleLogin = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      Toast.show({ type: 'error', text1: 'Please fill in all fields' });
      return;
    }

    const result = await signInWithEmail(trimmedEmail, password);

    if (result.emailNotConfirmed) {
      Toast.show({ type: 'info', text1: 'Email not verified', text2: 'Please verify your email to continue' });
      router.push({ pathname: '/(auth)/verify-email', params: { email: trimmedEmail, flow: 'signup' } });
      return;
    }

    if (result.success) {
      // onAuthStateChange in _layout.tsx will set the session,
      // which triggers index.tsx to check onboarding and navigate.
      // No manual navigation needed — avoids race condition.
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
                Welcome back
              </Text>
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-secondary text-center">
                Log in to continue monitoring your air quality.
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
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  isPassword
                />
              </View>

              {/* Log in CTA + Forgot password */}
              <View className="items-center gap-[12px]">
                <Button
                  title="Log in"
                  onPress={handleLogin}
                  loading={loadingMethod === 'signIn'}
                  disabled={loading && loadingMethod !== 'signIn'}
                />
                <Pressable
                  onPress={() => router.push({
                    pathname: '/(auth)/forgot-password',
                    params: email.trim() ? { email: email.trim() } : undefined,
                  })}
                  className="h-[48px] items-center justify-center rounded-[18px] px-[32px]"
                >
                  <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                    Forgot password?
                  </Text>
                </Pressable>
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

              {/* Sign up link */}
              <Pressable
                onPress={() => router.replace('/(auth)/signup')}
                className="w-full h-[48px] items-center justify-center rounded-[18px]"
              >
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                  New user?{' '}
                  <Text className="text-btn-primary">Sign up</Text>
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
