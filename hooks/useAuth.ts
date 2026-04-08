import { useState } from 'react';
import { Platform } from 'react-native';
import {
  GoogleSignin,
  isSuccessResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '@/lib/supabase';
import { safeErrorMessage } from '@/lib/errors';
import Toast from 'react-native-toast-message';

// Configure Google Sign-In once at module load.
// webClientId is REQUIRED for signInWithIdToken — it's what Supabase validates against.
GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
});

export function useAuth() {
  const [loading, setLoading] = useState(false);

  const signUpWithEmail = async (email: string, password: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      // Supabase returns a fake user with empty identities if email already exists
      if (data.user?.identities?.length === 0) {
        Toast.show({ type: 'error', text1: 'Account already exists', text2: 'Please log in instead.' });
        return { success: false, error: 'Account already exists' };
      }
      return { success: true };
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Sign up failed', text2: safeErrorMessage(error) });
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      return { success: true, emailNotConfirmed: false };
    } catch (error: any) {
      const isUnverified = error.message === 'Email not confirmed';
      if (isUnverified) {
        return { success: false, emailNotConfirmed: true, error: error.message };
      }
      Toast.show({ type: 'error', text1: 'Login failed', text2: safeErrorMessage(error) });
      return { success: false, emailNotConfirmed: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (
    email: string,
    token: string,
    type: 'email' | 'recovery' = 'email',
  ) => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type,
      });
      if (error) throw error;
      return { success: true };
    } catch (error: any) {
      const msg = error.message || '';
      Toast.show({
        type: 'error',
        text1: 'Verification failed',
        text2: msg.includes('Token has expired')
          ? 'Code expired. Please request a new one.'
          : msg || 'Please try again',
      });
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async (email: string) => {
    try {
      // Note: 'signup' is deprecated in newer Supabase docs in favor of 'email',
      // but @supabase/auth-js v2.93 types only accept 'signup' | 'email_change' for resend
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });
      if (error) throw error;
      return { success: true };
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Failed to resend code', text2: safeErrorMessage(error) });
      return { success: false, error: error.message };
    }
  };

  const resetPasswordForEmail = async (email: string) => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) throw error;
      return { success: true };
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Reset failed', text2: safeErrorMessage(error) });
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const updatePassword = async (newPassword: string) => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      Toast.show({ type: 'success', text1: 'Password updated' });
      return { success: true };
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Update failed', text2: safeErrorMessage(error) });
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const checkOnboardingStatus = async (userId: string): Promise<boolean> => {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('onboarding_completed')
        .eq('id', userId)
        .maybeSingle();
      return data?.onboarding_completed ?? false;
    } catch {
      return false;
    }
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      if (!isSuccessResponse(response)) {
        // User cancelled — silent return
        return { success: false, cancelled: true };
      }
      const idToken = response.data.idToken;
      if (!idToken) {
        throw new Error('No idToken returned from Google');
      }
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });
      if (error) throw error;
      return { success: true };
    } catch (error: any) {
      if (isErrorWithCode(error)) {
        if (error.code === statusCodes.SIGN_IN_CANCELLED) {
          return { success: false, cancelled: true };
        }
        if (error.code === statusCodes.IN_PROGRESS) {
          return { success: false };
        }
        if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          Toast.show({ type: 'error', text1: 'Google Play Services unavailable' });
          return { success: false };
        }
      }
      Toast.show({ type: 'error', text1: 'Google sign-in failed', text2: safeErrorMessage(error) });
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const signInWithApple = async () => {
    if (Platform.OS !== 'ios') {
      Toast.show({ type: 'error', text1: 'Apple Sign-In is only available on iOS' });
      return { success: false };
    }
    setLoading(true);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        throw new Error('No identityToken returned from Apple');
      }
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
      });
      if (error) throw error;

      // Apple only provides fullName on the FIRST sign-in.
      // Persist it to user metadata so we can use it during onboarding.
      if (credential.fullName) {
        const nameParts = [
          credential.fullName.givenName,
          credential.fullName.familyName,
        ].filter(Boolean);
        if (nameParts.length > 0) {
          await supabase.auth.updateUser({
            data: { full_name: nameParts.join(' ') },
          });
        }
      }
      return { success: true };
    } catch (error: any) {
      if (error.code === 'ERR_REQUEST_CANCELED') {
        return { success: false, cancelled: true };
      }
      Toast.show({ type: 'error', text1: 'Apple sign-in failed', text2: safeErrorMessage(error) });
      return { success: false, error: error.message };
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      // Revoke Google session if the user signed in with Google
      try {
        await GoogleSignin.signOut();
      } catch {
        // Ignore — user may not have signed in with Google
      }
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Sign out failed', text2: safeErrorMessage(error) });
    }
  };

  return {
    loading,
    signUpWithEmail,
    signInWithEmail,
    signInWithGoogle,
    signInWithApple,
    verifyOtp,
    resendOtp,
    resetPasswordForEmail,
    updatePassword,
    checkOnboardingStatus,
    signOut,
  };
}
