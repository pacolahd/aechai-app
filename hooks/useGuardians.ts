import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/auth.store';
import Toast from 'react-native-toast-message';
import { safeErrorMessage } from '@/lib/errors';
import { formatGhanaPhone } from '@/lib/guardianPhone';

/**
 * Defense-in-depth: re-validate any phone number that's about to be written
 * to the `guardians` table. The form layer (`GuardianFormSheet.handleSubmit`)
 * already runs `formatGhanaPhone` before calling these mutations, so in the
 * happy path this is just a re-normalization of an already-canonical
 * `+233XXXXXXXXX`. The point is that if ANY future code path skips the form
 * (a future bulk import, a deep link, a programmatic seed), it still can't
 * land bad data in the row that the SOS backend reads to dispatch SMS.
 *
 * Throws so the mutation's `onError` toast surfaces it to the caller.
 */
function ensureValidGhanaPhone(input: string): string {
  const normalized = formatGhanaPhone(input);
  if (!normalized) {
    throw new Error('Phone number is not a valid Ghana mobile number');
  }
  return normalized;
}

export interface Guardian {
  id: string;
  name: string;
  phone_number: string;
  avatar_url: string | null;
  created_at: string;
}

const QUERY_KEY = ['guardians'];

export function useGuardians() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const guardians = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<Guardian[]> => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('guardians')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const addGuardian = useMutation({
    mutationFn: async ({
      name,
      phoneNumber,
      avatarUrl,
    }: {
      name: string;
      phoneNumber: string;
      avatarUrl?: string | null;
    }): Promise<Guardian> => {
      if (!user) throw new Error('Not authenticated');
      const validatedPhone = ensureValidGhanaPhone(phoneNumber);
      const { data, error } = await supabase
        .from('guardians')
        .insert({
          user_id: user.id,
          name: name.trim(),
          phone_number: validatedPhone,
          avatar_url: avatarUrl ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      Toast.show({ type: 'success', text1: 'Guardian added' });
    },
    onError: (error) => {
      Toast.show({ type: 'error', text1: 'Failed to add guardian', text2: safeErrorMessage(error) });
    },
  });

  const updateGuardian = useMutation({
    mutationFn: async ({
      id,
      name,
      phoneNumber,
      avatarUrl,
    }: {
      id: string;
      name: string;
      phoneNumber: string;
      // `undefined` = leave the column as-is. `null` = explicitly clear it.
      avatarUrl?: string | null;
    }): Promise<Guardian> => {
      if (!user) throw new Error('Not authenticated');
      const validatedPhone = ensureValidGhanaPhone(phoneNumber);
      const patch: Record<string, unknown> = {
        name: name.trim(),
        phone_number: validatedPhone,
      };
      if (avatarUrl !== undefined) patch.avatar_url = avatarUrl;
      const { data, error } = await supabase
        .from('guardians')
        .update(patch)
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      Toast.show({ type: 'success', text1: 'Guardian updated' });
    },
    onError: (error) => {
      Toast.show({ type: 'error', text1: 'Failed to update', text2: safeErrorMessage(error) });
    },
  });

  const removeGuardian = useMutation({
    mutationFn: async (guardianId: string) => {
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('guardians')
        .delete()
        .eq('id', guardianId)
        .eq('user_id', user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      Toast.show({ type: 'success', text1: 'Guardian removed' });
    },
    onError: (error) => {
      Toast.show({ type: 'error', text1: 'Failed to remove', text2: safeErrorMessage(error) });
    },
  });

  return {
    guardians: guardians.data ?? [],
    isLoading: guardians.isLoading,
    isError: guardians.isError,
    refetch: guardians.refetch,
    addGuardian,
    updateGuardian,
    removeGuardian,
  };
}
