import * as Location from 'expo-location';

export interface SosLocation {
  lat: number;
  lng: number;
  /** Best-effort human-readable address. Falls back to the lat/lng string. */
  address: string;
}

/**
 * Resolve the user's current position for an SOS alert.
 *
 * Speed > accuracy is the right tradeoff here. In a real emergency, we'd
 * rather send a slightly-stale position immediately than make the user wait
 * 10–30 seconds for a fresh GPS lock. So:
 *
 *   1. Try `getLastKnownPositionAsync()` first — returns instantly with the
 *      OS's most recent cached fix. Most apps that use location at all keep
 *      this cache reasonably fresh.
 *   2. If there's no cached position (cold start, GPS off until just now),
 *      fall back to `getCurrentPositionAsync({ accuracy: Lowest })` which
 *      uses cell tower / WiFi triangulation rather than waiting for satellites.
 *   3. Reverse-geocode the result for a friendly address. If geocoding fails
 *      (offline, OS limits) we fall back to the raw lat/lng formatted as
 *      decimal degrees so the SMS still has something machine-readable.
 *
 * Returns null when we couldn't get any position at all — caller should
 * surface a clear error and abort the SOS rather than sending a bogus alert.
 *
 * Note: this function does NOT request permission. The caller is responsible
 * for ensuring `Location.getForegroundPermissionsAsync()` returned `granted`
 * before calling — see `useSosReadiness`.
 */
export async function getCurrentSosLocation(): Promise<SosLocation | null> {
  let pos: Location.LocationObject | null = null;
  try {
    pos = await Location.getLastKnownPositionAsync();
    if (!pos) {
      pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Lowest,
      });
    }
  } catch {
    return null;
  }
  if (!pos) return null;

  const { latitude, longitude } = pos.coords;
  // Default address: raw decimal degrees so the SMS payload is never empty.
  let address = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  try {
    const results = await Location.reverseGeocodeAsync({ latitude, longitude });
    const place = results[0];
    if (place) {
      // Build a compact address from whatever fields are populated. The
      // exact set varies by platform / region — be liberal in accepting.
      const parts = [
        place.name,
        place.street,
        place.city || place.subregion,
        place.region,
        place.country,
      ].filter(Boolean) as string[];
      // Dedupe — Expo's geocoder sometimes returns the city in both `name`
      // and `city` for landmarks, which produces "Accra, Accra, Ghana".
      const seen = new Set<string>();
      const dedup: string[] = [];
      for (const p of parts) {
        if (!seen.has(p)) {
          seen.add(p);
          dedup.push(p);
        }
      }
      // Cap at 3 segments — anything longer doesn't fit nicely in an SMS.
      const built = dedup.slice(0, 3).join(', ');
      if (built.length > 0) address = built;
    }
  } catch {
    // Reverse-geocode failed (offline, throttled). Stick with lat/lng.
  }

  return { lat: latitude, lng: longitude, address };
}
