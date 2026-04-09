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

  // Only set Content-Type when there's actually a body to send. Setting it on
  // empty DELETE/GET requests trips Fastify's "Body cannot be empty when
  // content-type is set to 'application/json'" 400 error.
  const hasBody = options.body != null;

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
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
