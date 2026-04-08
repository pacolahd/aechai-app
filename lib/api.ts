import { supabase } from './supabase';
import { API_BASE_URL } from '@/constants/api';

/**
 * Makes authenticated API calls to the AeChai backend.
 * Automatically injects the Supabase JWT token.
 */
export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<{ success: boolean; data?: T; error?: { code: string; message: string } }> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    const json = await res.json();
    return json;
  } catch {
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: 'Could not reach the server' },
    };
  }
}
