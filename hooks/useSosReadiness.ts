import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import { useFocusEffect } from '@react-navigation/native';

import { useGuardians } from '@/hooks/useGuardians';

export interface SosReadiness {
  /** True ONLY when every prereq is satisfied. */
  isReady: boolean;
  /** True while we don't yet know — used to avoid flashing the setup UI on first paint. */
  isLoading: boolean;
  /** Foreground location permission has not been granted (or was revoked in OS settings). */
  missingPermission: boolean;
  /** Location services (GPS) are turned off at the OS level. */
  locationServicesOff: boolean;
  /**
   * Convenience: true when EITHER permission is missing OR services
   * are off. The setup card shows different messaging for each case
   * but the SOS button gating treats both as "location not available".
   */
  missingLocation: boolean;
  /** User has zero guardians saved. */
  missingGuardians: boolean;
  /**
   * Re-prompts the OS for foreground location permission. If the user
   * already permanently denied (canAskAgain = false), opens the platform
   * Settings app with an explanation Alert.
   */
  requestLocationPermission: () => Promise<void>;
  /**
   * Opens the OS location-services settings so the user can turn GPS on.
   * Separate from requestLocationPermission because the fix is different:
   *   - Permission denied → app settings (toggle the AeChai switch)
   *   - Services off → system settings (toggle the master GPS switch)
   */
  openLocationSettings: () => void;
}

/**
 * Single source of truth for "can the user actually trigger SOS?"
 *
 * SOS has THREE hard prerequisites:
 *
 *   1. **Foreground location permission** — the app must be allowed to
 *      access location. Without it, `getCurrentPositionAsync` throws.
 *
 *   2. **Location services enabled** — GPS must be turned on at the OS
 *      level. A user can grant the app permission but then disable
 *      location services entirely in Settings. Without this check, the
 *      SOS button looks "ready" but `getCurrentSosLocation()` fails at
 *      trigger time — during an emergency. We check both via
 *      `getForegroundPermissionsAsync()` (permission) and
 *      `hasServicesEnabledAsync()` (services).
 *
 *   3. **At least one guardian** — without one, the SOS HTTP call would
 *      succeed but the backend would dispatch zero SMS messages.
 *
 * Both location checks re-run on screen focus AND on app-foreground
 * (AppState change) so toggling switches in OS Settings is reflected
 * immediately on return.
 */
export function useSosReadiness(): SosReadiness {
  const { guardians, isLoading: guardiansLoading } = useGuardians();
  const [permissionStatus, setPermissionStatus] =
    useState<Location.PermissionStatus | null>(null);
  const [servicesEnabled, setServicesEnabled] = useState<boolean | null>(null);

  const refreshLocation = useCallback(async () => {
    try {
      const [permResult, servicesResult] = await Promise.all([
        Location.getForegroundPermissionsAsync(),
        Location.hasServicesEnabledAsync(),
      ]);
      setPermissionStatus(permResult.status);
      setServicesEnabled(servicesResult);
    } catch {
      // If the API itself fails (extremely rare) treat as unavailable
      // so the setup UI is shown rather than silently allowing a
      // broken SOS.
      setPermissionStatus(Location.PermissionStatus.DENIED);
      setServicesEnabled(false);
    }
  }, []);

  // Re-check on every focus so toggling the OS Settings switch is
  // reflected immediately when the user returns.
  useFocusEffect(
    useCallback(() => {
      refreshLocation();
    }, [refreshLocation]),
  );

  // ALSO re-check whenever the app comes back to the foreground.
  // When the user is sent to OS Settings via Linking.openSettings(),
  // the React Navigation focus event doesn't fire on return because
  // the React screen never lost focus from RN's perspective.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshLocation();
      }
    });
    return () => subscription.remove();
  }, [refreshLocation]);

  const requestLocationPermission = useCallback(async () => {
    try {
      const { status, canAskAgain } =
        await Location.requestForegroundPermissionsAsync();
      setPermissionStatus(status);
      // Also re-check services in case they were turned on while the
      // permission dialog was showing.
      setServicesEnabled(await Location.hasServicesEnabledAsync());

      if (status !== Location.PermissionStatus.GRANTED) {
        if (!canAskAgain) {
          Alert.alert(
            'Location permission needed',
            'AeChai needs location access to share your position with guardians during emergencies. Enable it in Settings.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ],
          );
        }
      }
    } catch {
      setPermissionStatus(Location.PermissionStatus.DENIED);
    }
  }, []);

  const openLocationSettings = useCallback(() => {
    if (Platform.OS === 'ios') {
      // Apple provides NO public API to deep-link to the system Location
      // Services page. All `App-Prefs:` URL schemes are undocumented,
      // break between iOS versions (iOS 26 broke &path= parameters),
      // and risk App Store rejection. `Linking.openSettings()` opens
      // the AeChai app settings — wrong destination entirely.
      //
      // The only honest approach: tell the user exactly where to go.
      Alert.alert(
        'Turn on Location Services',
        'Open Settings → Privacy & Security → Location Services and turn the toggle on at the top of the page.',
        [{ text: 'Got it' }],
      );
    } else {
      // Android has a reliable public intent for this.
      Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS').catch(
        () => {
          Alert.alert(
            'Turn on Location',
            'Open Settings → Location and turn the toggle on.',
            [{ text: 'Got it' }],
          );
        },
      );
    }
  }, []);

  const locationServicesOff = servicesEnabled === false;
  // Only flag permission as missing when services ARE on. When services
  // are off, iOS reports getForegroundPermissionsAsync() as 'denied'
  // even if the app-level toggle is still set to "While Using" — it's a
  // false positive caused by the service being disabled, not by the user
  // revoking permission. Showing both rows ("allow access" + "turn on
  // GPS") would confuse the user — the services row alone is the fix.
  // Once they turn services back on, the permission check instantly
  // returns 'granted' again.
  const missingPermission =
    !locationServicesOff &&
    permissionStatus !== Location.PermissionStatus.GRANTED;
  const missingLocation = missingPermission || locationServicesOff;
  const missingGuardians = !guardiansLoading && guardians.length === 0;
  const isLoading =
    guardiansLoading || permissionStatus === null || servicesEnabled === null;

  return {
    isReady: !isLoading && !missingLocation && !missingGuardians,
    isLoading,
    missingPermission,
    locationServicesOff,
    missingLocation,
    missingGuardians,
    requestLocationPermission,
    openLocationSettings,
  };
}
