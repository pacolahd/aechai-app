import { useEffect, useRef } from 'react';
import * as Location from 'expo-location';

import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/auth.store';
import { useBluetoothStore } from '@/stores/bluetooth.store';
import { useDeviceStore } from '@/stores/device.store';

const PERSIST_INTERVAL_MS = 30_000;

/**
 * Periodic persistence of the live PM2.5 reading from the connected
 * AeChai device into `aqi_readings`. Mounted once at the dashboard
 * level — runs while the app is in the foreground AND the device is
 * connected AND we have at least one valid reading.
 *
 * Cadence: every 30 seconds. Reasoning:
 *
 *   - The mobile RECEIVES live data from the device every ~1s (firmware
 *     loop with delay(1000)). Persisting at the same rate would store
 *     86,400 rows/day per active user — wasteful and overkill since
 *     PM2.5 doesn't usually change that fast in stable indoor air.
 *
 *   - 30s gives 2,880 rows/day (~3 MB at ~1KB/row), which is comfortable
 *     for Supabase free tier and gives the monitor-history charts plenty
 *     of resolution.
 *
 *   - 30s also keeps the SOS payload fresh: when a user triggers SOS,
 *     the most recent persisted reading is at most 30 seconds old, so
 *     `pm25_at_alert` reflects current conditions.
 *
 * The location fields are best-effort — if the user has location
 * permission granted, we attach the cached last-known position. If
 * not, the row is saved with null lat/lng/address.
 *
 * Errors are logged and swallowed. Data persistence isn't critical to
 * the live dashboard experience, and we don't want a Supabase outage
 * to spam the user with toasts.
 */
export function useAqiPersistence() {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const tick = async () => {
      const user = useAuthStore.getState().user;
      const status = useBluetoothStore.getState().status;
      const { pm25, aqiLevel } = useDeviceStore.getState();

      // Bail if any prereq isn't satisfied. We want to PERSIST a row
      // only when there's an authenticated user, an active device
      // connection, and a real reading. Skip silently in any other case.
      if (!user) return;
      if (status !== 'connected') return;
      if (pm25 == null) return;

      // Best-effort location attach. We don't await a fresh GPS fix —
      // that would block the persistence tick for several seconds. We
      // use the cached last-known position only.
      let lat: number | null = null;
      let lng: number | null = null;
      let address: string | null = null;
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          const pos = await Location.getLastKnownPositionAsync();
          if (pos) {
            lat = pos.coords.latitude;
            lng = pos.coords.longitude;
            // Reverse geocode is also best-effort and short-circuits
            // on any failure. The row is still useful without an address.
            try {
              const results = await Location.reverseGeocodeAsync(pos.coords);
              const place = results[0];
              if (place) {
                const parts = [place.name, place.city, place.region]
                  .filter(Boolean)
                  .slice(0, 3) as string[];
                address = parts.join(', ') || null;
              }
            } catch {
              /* leave address null */
            }
          }
        }
      } catch {
        /* leave lat/lng/address null */
      }

      const { error } = await supabase.from('aqi_readings').insert({
        user_id: user.id,
        pm25,
        aqi_level: aqiLevel,
        location_lat: lat,
        location_lng: lng,
        location_address: address,
        // device_id is intentionally not set yet — the current device
        // store doesn't track which guardians/devices row this maps to.
        // Once the dashboard knows the device's DB id, set it here.
      });
      if (error) {
        // Log but don't toast — persistence is background work and the
        // user shouldn't see noise about it. If errors become common
        // we'll surface them through a different channel.
        // eslint-disable-next-line no-console
        console.warn('[useAqiPersistence] insert failed:', error.message);
      }
    };

    intervalRef.current = setInterval(tick, PERSIST_INTERVAL_MS);
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);
}
