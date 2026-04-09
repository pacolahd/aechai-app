import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import * as Location from 'expo-location';
import { useFocusEffect } from '@react-navigation/native';

import { useGuardians } from '@/hooks/useGuardians';

export interface SosReadiness {
  /** True ONLY when every prereq is satisfied. */
  isReady: boolean;
  /** True while we don't yet know — used to avoid flashing the setup UI on first paint. */
  isLoading: boolean;
  /** Foreground location permission has not been granted (or was revoked in OS settings). */
  missingLocation: boolean;
  /** User has zero guardians saved. */
  missingGuardians: boolean;
  /**
   * Re-prompts the OS for foreground location permission. If the user already
   * permanently denied (canAskAgain = false), opens the platform Settings app
   * with an explanation Alert so they can flip it back on manually.
   */
  requestLocationPermission: () => Promise<void>;
}

/**
 * Single source of truth for "can the user actually trigger SOS?"
 *
 * SOS has two hard prerequisites that the rest of the app must enforce
 * EVERYWHERE the trigger is exposed:
 *
 *   1. **Foreground location permission** — without it we can't share the
 *      user's coordinates with their guardians, which is the entire point
 *      of an SOS alert. We re-check on every screen focus so a user who
 *      flipped the toggle in OS Settings sees the dashboard update on
 *      return without an app restart.
 *
 *   2. **At least one guardian** — without one, the SOS HTTP call would
 *      succeed but the backend would dispatch zero SMS messages. The user
 *      would think they sent an alert that nobody received. This is the
 *      worst possible failure mode for a safety app, so we hard-block the
 *      trigger here rather than letting the request go through.
 *
 * Why a hook (vs a context):
 *   - The guardian count comes from React Query, which is already a global
 *     cache that auto-invalidates on add/remove. Wrapping it in a context
 *     would just add a layer.
 *   - Location permission is screen-local: each screen that cares re-reads
 *     it on focus. There's nothing to share between screens.
 */
export function useSosReadiness(): SosReadiness {
  const { guardians, isLoading: guardiansLoading } = useGuardians();
  const [locationStatus, setLocationStatus] = useState<Location.PermissionStatus | null>(
    null,
  );

  const refreshLocationPermission = useCallback(async () => {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      setLocationStatus(status);
    } catch {
      // If the API itself fails (extremely rare) treat as denied so the
      // setup UI is shown rather than silently allowing a broken SOS.
      setLocationStatus(Location.PermissionStatus.DENIED);
    }
  }, []);

  // Re-check on every focus so toggling the OS Settings switch is reflected
  // immediately when the user returns to whichever screen owns this hook.
  useFocusEffect(
    useCallback(() => {
      refreshLocationPermission();
    }, [refreshLocationPermission]),
  );

  // ALSO re-check whenever the app comes back to the foreground. This is
  // distinct from the focus effect above: when the user is sent to the OS
  // Settings app via Linking.openSettings(), the React Navigation focus
  // event doesn't fire on return because the React screen never lost focus
  // from RN's perspective — only the entire app moved to background. Without
  // this listener, the user comes back from Settings with the toggle now
  // ON, but our cached `locationStatus` is still DENIED until they manually
  // tap something that re-runs the check.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshLocationPermission();
      }
    });
    return () => subscription.remove();
  }, [refreshLocationPermission]);

  const requestLocationPermission = useCallback(async () => {
    try {
      const { status, canAskAgain } = await Location.requestForegroundPermissionsAsync();
      setLocationStatus(status);
      if (status !== Location.PermissionStatus.GRANTED) {
        if (!canAskAgain) {
          // Permanently denied — the OS won't show its prompt again, so
          // route the user to the platform Settings page where they CAN
          // flip the toggle. We use a native Alert so it presents above
          // any open bottom sheet.
          Alert.alert(
            'Location permission needed',
            'AeChai needs location access to share your position with guardians during emergencies. Enable it in Settings.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ],
          );
        }
        // If `canAskAgain` is still true, the OS already showed its prompt
        // and the user dismissed it — they'll see the setup UI prompting
        // them to try again, no need for an extra Alert.
      }
    } catch {
      // Same fail-safe as above.
      setLocationStatus(Location.PermissionStatus.DENIED);
    }
  }, []);

  const missingLocation = locationStatus !== Location.PermissionStatus.GRANTED;
  const missingGuardians = !guardiansLoading && guardians.length === 0;
  // We're "loading" until we know BOTH things. Until then, the dashboard
  // should not flash the setup UI — we'd rather show a brief blank than
  // a setup card that immediately disappears.
  const isLoading = guardiansLoading || locationStatus === null;

  return {
    isReady: !isLoading && !missingLocation && !missingGuardians,
    isLoading,
    missingLocation,
    missingGuardians,
    requestLocationPermission,
  };
}
