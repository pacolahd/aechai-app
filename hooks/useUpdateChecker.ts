import { useEffect, useState } from 'react';
import * as Updates from 'expo-updates';

/**
 * Checks for EAS OTA updates on mount. When an update is downloaded
 * and ready, exposes `updateReady: true` so the root layout can show
 * an "Update Available" dialog.
 *
 * Modeled on Closet Heritage's `useUpdateChecker` hook. Only runs in
 * production builds — dev client uses Metro's live reload instead.
 *
 * Usage:
 *   const { updateReady, restart } = useUpdateChecker();
 *   // when updateReady → show dialog → user taps "Restart" → restart()
 */
export function useUpdateChecker() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    // Dev builds use Metro live reload — OTA checks would throw
    if (__DEV__) return;

    const check = async () => {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          setUpdateReady(true);
        }
      } catch {
        // Silent — don't disrupt the user. If the check fails
        // (network, server down), they just stay on the current
        // version until next app open.
      }
    };

    check();
  }, []);

  const restart = async () => {
    await Updates.reloadAsync();
  };

  return { updateReady, restart };
}
