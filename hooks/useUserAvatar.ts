import { useCallback, useState } from 'react';
import Toast from 'react-native-toast-message';

import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/auth.store';
import {
  uploadAvatar,
  deleteAvatar,
  profileAvatarPath,
  pathFromAvatarUrl,
} from '@/lib/avatars';

/**
 * Hook that owns the upload + remove side of the user's profile picture.
 *
 * The CALLER owns `currentUrl` and the `onUpdated` callback so we don't have
 * to wire a global "current avatar" store — both the profile tab and the
 * edit-profile screen fetch the column themselves and pass it in.
 *
 * Flow on `upload`:
 *   1. Resize + compress + push to Supabase Storage (lib/avatars.ts)
 *   2. Update `profiles.avatar_url` to the cache-busted public URL
 *   3. Notify the caller so it can update local state
 *
 * Flow on `remove`:
 *   1. Clear `profiles.avatar_url` first (DB is the source of truth)
 *   2. Best-effort delete the file from storage. If the storage call fails
 *      we don't surface it — an orphaned 30KB file isn't worth blocking on.
 */
export function useUserAvatar(
  currentUrl: string | null,
  onUpdated: (url: string | null) => void,
) {
  const user = useAuthStore((s) => s.user);
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (localUri: string) => {
      if (!user) return;
      setUploading(true);
      try {
        const path = profileAvatarPath(user.id);
        const url = await uploadAvatar(localUri, path);
        const { error } = await supabase
          .from('profiles')
          .update({
            avatar_url: url,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id);
        if (error) throw error;
        onUpdated(url);
        Toast.show({ type: 'success', text1: 'Profile picture updated' });
      } catch (error: any) {
        Toast.show({
          type: 'error',
          text1: 'Upload failed',
          text2: error.message ?? 'Please try again',
        });
      } finally {
        setUploading(false);
      }
    },
    [user, onUpdated],
  );

  const remove = useCallback(async () => {
    if (!user) return;
    setUploading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          avatar_url: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);
      if (error) throw error;
      onUpdated(null);
      // Best-effort cleanup of the file itself.
      const path = pathFromAvatarUrl(currentUrl) ?? profileAvatarPath(user.id);
      await deleteAvatar(path);
      Toast.show({ type: 'success', text1: 'Profile picture removed' });
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Remove failed',
        text2: error.message ?? 'Please try again',
      });
    } finally {
      setUploading(false);
    }
  }, [user, currentUrl, onUpdated]);

  return { upload, remove, uploading };
}
