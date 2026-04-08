/**
 * Centralized error handling utilities for the AeChai app.
 *
 * - Classifies errors (network, auth, validation, server)
 * - Provides user-friendly messages (never leaks SQL or technical details)
 * - Used by React Query global caches and individual try/catch blocks
 */

export function isAuthError(error: any): boolean {
  const status = error?.status ?? error?.statusCode;
  if (status === 401 || status === 403) return true;
  const msg = (error?.message ?? '').toLowerCase();
  return msg.includes('jwt expired') ||
    msg.includes('token expired') ||
    msg.includes('not authenticated') ||
    msg.includes('invalid claim') ||
    msg.includes('session_not_found');
}

export function isNetworkError(error: any): boolean {
  const msg = (error?.message ?? '').toLowerCase();
  return msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('network error') ||
    msg.includes('timeout') ||
    msg.includes('aborted');
}

/**
 * Sanitizes error messages before showing to users.
 * Prevents leaking SQL, stack traces, or internal details.
 */
export function safeErrorMessage(error: any): string {
  const msg = error?.message ?? '';

  // Never show these to users
  if (
    msg.includes('relation') ||
    msg.includes('column') ||
    msg.includes('violates') ||
    msg.includes('syntax error') ||
    msg.includes('PGRST') ||
    msg.includes('stack') ||
    msg.includes('undefined is not')
  ) {
    return 'Something went wrong. Please try again.';
  }

  // Supabase-specific friendly messages
  if (msg.includes('Email rate limit exceeded')) return 'Too many attempts. Please wait a moment.';
  if (msg.includes('Invalid login credentials')) return 'Invalid email or password.';
  if (msg.includes('User already registered')) return 'This email is already registered.';
  if (msg.includes('Email not confirmed')) return 'Please verify your email first.';
  if (msg.includes('Password should be')) return msg; // Let password requirement messages through

  // If the message is short and doesn't look technical, pass it through
  if (msg.length > 0 && msg.length < 100 && !msg.includes('Error:')) {
    return msg;
  }

  return 'Something went wrong. Please try again.';
}
