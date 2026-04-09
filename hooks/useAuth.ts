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
import { importSsoAvatar } from '@/lib/avatars';
import { useAuthStore } from '@/stores/auth.store';
import Toast from 'react-native-toast-message';

// Configure Google Sign-In once at module load.
// webClientId is REQUIRED for signInWithIdToken — it's what Supabase validates against.
GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
});

// All operations the auth hook can be running. Used for fine-grained per-button
// loading indicators on screens that have multiple auth actions (login/signup).
export type AuthLoadingMethod =
  | 'signUp'
  | 'signIn'
  | 'verifyOtp'
  | 'resetPasswordForEmail'
  | 'updatePassword'
  | 'google'
  | 'apple'
  | null;

export function useAuth() {
  const [loadingMethod, setLoadingMethod] = useState<AuthLoadingMethod>(null);
  // Backward-compat boolean — true while ANY operation is in flight. Existing
  // single-button screens (verify-email, forgot-password, reset-password, etc.)
  // can keep using `loading` without changes.
  const loading = loadingMethod !== null;

  // Tiny wrapper so each method's start/finish is symmetric.
  const setLoading = (method: AuthLoadingMethod) => setLoadingMethod(method);

  const signUpWithEmail = async (email: string, password: string) => {
    setLoading('signUp');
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
      setLoading(null);
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setLoading('signIn');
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
      setLoading(null);
    }
  };

  const verifyOtp = async (
    email: string,
    token: string,
    type: 'email' | 'recovery' = 'email',
  ) => {
    setLoading('verifyOtp');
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
      setLoading(null);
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
    setLoading('resetPasswordForEmail');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) throw error;
      return { success: true };
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Reset failed', text2: safeErrorMessage(error) });
      return { success: false, error: error.message };
    } finally {
      setLoading(null);
    }
  };

  /**
   * Used by the password RESET flow (forgot password → email OTP → set new).
   * After OTP verification, Supabase grants a temporary recovery session and
   * `updateUser({ password })` works without needing the old password.
   */
  const updatePassword = async (newPassword: string) => {
    setLoading('updatePassword');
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
      setLoading(null);
    }
  };

  /**
   * In-app CHANGE password flow (Settings → Edit profile → Password).
   *
   * Two-step Pattern B (per Supabase docs + auth-js source review):
   *   1. signInWithPassword(currentPassword) — verifies the current password
   *      AND refreshes session.created_at server-side, satisfying both:
   *        a) "Require current password when updating" toggle
   *        b) "Secure password change" 24h freshness window
   *      (refreshSession() does NOT work — GoTrue checks created_at, not token freshness)
   *   2. updateUser({ password: newPassword })
   *
   * Side effects to be aware of:
   *   - signInWithPassword fires SIGNED_IN on onAuthStateChange. In this app's
   *     _layout.tsx the handler only acts on SIGNED_OUT, so no behavioral impact.
   *   - updateUser({password}) invalidates the user's OTHER device sessions
   *     (per gotrue#1579). Current session is preserved.
   *
   * SSO-only users (Google/Apple) have no password set, so signInWithPassword
   * returns invalid_credentials. We surface this as "no password set" and the
   * UI should ideally hide the change-password link for these users entirely.
   */
  const changePassword = async (currentPassword: string, newPassword: string) => {
    setLoading('updatePassword');
    try {
      // Get the user's email from the current session
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.email) {
        Toast.show({ type: 'error', text1: 'Not signed in' });
        return { success: false, error: 'Not signed in' };
      }

      // Step 1: verify current password (also refreshes session.created_at)
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (signInError) {
        // Detect SSO-only users — they have no password to verify against
        const hasPasswordIdentity = user.identities?.some(
          (i) => i.provider === 'email',
        );
        if (!hasPasswordIdentity) {
          Toast.show({
            type: 'error',
            text1: 'No password set',
            text2: 'You signed in via Google/Apple. Manage your password there.',
          });
        } else {
          Toast.show({
            type: 'error',
            text1: 'Current password is incorrect',
          });
        }
        return { success: false, error: signInError.message };
      }

      // Step 2: update to the new password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) {
        // Map known GoTrue error codes to friendlier messages
        const code = (updateError as any).code || '';
        const msg = updateError.message || '';
        if (code === 'same_password' || msg.toLowerCase().includes('should be different')) {
          Toast.show({
            type: 'error',
            text1: 'New password must be different',
            text2: 'Please choose a different password from your current one.',
          });
        } else if (code === 'weak_password') {
          Toast.show({
            type: 'error',
            text1: 'Password too weak',
            text2: 'Try a longer password with a mix of letters, numbers, and symbols.',
          });
        } else {
          Toast.show({
            type: 'error',
            text1: 'Update failed',
            text2: safeErrorMessage(updateError),
          });
        }
        return { success: false, error: updateError.message };
      }

      Toast.show({
        type: 'success',
        text1: 'Password updated',
        text2: 'Other devices will be signed out.',
      });
      return { success: true };
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Update failed',
        text2: safeErrorMessage(error),
      });
      return { success: false, error: error.message };
    } finally {
      setLoading(null);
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
    setLoading('google');
    try {
      // NOTE on nonce handling:
      // @react-native-google-signin/google-signin v16 doesn't expose a `nonce`
      // parameter, but the underlying GIDSignIn iOS SDK auto-generates one and
      // embeds it in the idToken. Since we can't read that nonce, we can't pass
      // a matching one to supabase.auth.signInWithIdToken. The Supabase-recommended
      // workaround is to enable "Skip nonce check" for the Google provider in the
      // Supabase dashboard (Authentication → Providers → Google). The native SDK
      // already cryptographically validates the token, so this is safe.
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
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });
      if (error) throw error;
      // Fire-and-forget: copy Google's profile picture into our own bucket
      // on first sign-in. The function bails out if the user already has an
      // avatar, so it's safe to call on every sign-in. We deliberately don't
      // await — sign-in must not be blocked on a Google CDN download.
      if (data.user) void importSsoAvatar(data.user);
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
      setLoading(null);
    }
  };

  const signInWithApple = async () => {
    if (Platform.OS !== 'ios') {
      Toast.show({ type: 'error', text1: 'Apple Sign-In is only available on iOS' });
      return { success: false };
    }
    setLoading('apple');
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
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
      });
      if (error) throw error;
      // Apple doesn't return a profile picture, so this is effectively a
      // no-op for Apple users — but we call it for symmetry with Google in
      // case Apple ever changes that behavior.
      if (data.user) void importSsoAvatar(data.user);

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
      setLoading(null);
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
    } finally {
      // CRITICAL: reset the auth store SYNCHRONOUSLY so callers can immediately
      // navigate to an auth screen without waiting for `onAuthStateChange` to
      // fire (which is async and can lag behind the navigation, causing the
      // user to be bounced right back into the protected area).
      useAuthStore.getState().reset();
    }
  };

  return {
    loading,        // boolean — true while ANY operation is in flight (backward compat)
    loadingMethod,  // string | null — name of the in-flight operation, for fine-grained UI
    signUpWithEmail,
    signInWithEmail,
    signInWithGoogle,
    signInWithApple,
    verifyOtp,
    resendOtp,
    resetPasswordForEmail,
    updatePassword,  // for password RESET flow (after OTP verification)
    changePassword,  // for in-app CHANGE password flow (verifies current first)
    checkOnboardingStatus,
    signOut,
  };
}
