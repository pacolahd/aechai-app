import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import Toast from 'react-native-toast-message';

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
      Toast.show({ type: 'error', text1: 'Sign up failed', text2: error.message });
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
      Toast.show({ type: 'error', text1: 'Login failed', text2: error.message });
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
      Toast.show({ type: 'error', text1: 'Failed to resend code', text2: error.message });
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
      Toast.show({ type: 'error', text1: 'Reset failed', text2: error.message });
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
      Toast.show({ type: 'error', text1: 'Update failed', text2: error.message });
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

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Sign out failed', text2: error.message });
    }
  };

  return {
    loading,
    signUpWithEmail,
    signInWithEmail,
    verifyOtp,
    resendOtp,
    resetPasswordForEmail,
    updatePassword,
    checkOnboardingStatus,
    signOut,
  };
}
