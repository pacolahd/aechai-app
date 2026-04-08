import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/auth.store';
import Toast from 'react-native-toast-message';
import { safeErrorMessage } from '@/lib/errors';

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
    mutationFn: async ({ name, phoneNumber }: { name: string; phoneNumber: string }) => {
      if (!user) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('guardians')
        .insert({
          user_id: user.id,
          name: name.trim(),
          phone_number: phoneNumber.trim(),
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
    removeGuardian,
  };
}
