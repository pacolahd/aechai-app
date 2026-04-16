import { useState, useEffect, useRef, useCallback } from 'react';
import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { apiFetch } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import Toast from 'react-native-toast-message';
import { safeErrorMessage } from '@/lib/errors';

interface SosResult {
  alertId: string;
  shareToken: string;
  smsResults: Array<{ guardian: string; sent: boolean }>;
}

// Key used to persist the active SOS state across app restarts.
// Written on trigger, cleared on resolve, read on mount.
const SOS_STORAGE_KEY = 'active-sos';

interface PersistedSos {
  alertId: string;
  shareToken: string;
}

async function persistSos(data: PersistedSos): Promise<void> {
  try {
    await SecureStore.setItemAsync(SOS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Best-effort — if SecureStore fails (rare), the SOS still works,
    // it just won't survive a restart.
  }
}

async function clearPersistedSos(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(SOS_STORAGE_KEY);
  } catch {
    // Best-effort
  }
}

async function readPersistedSos(): Promise<PersistedSos | null> {
  try {
    const raw = await SecureStore.getItemAsync(SOS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.alertId && parsed?.shareToken) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function useSos() {
  const [loading, setLoading] = useState(false);
  const [activeAlertId, setActiveAlertId] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(true);
  const locationWatchRef = useRef<Location.LocationSubscription | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // ─── Restore persisted SOS state on mount ─────────────────────
  // If the app was killed while an SOS was active, the alertId +
  // shareToken are in SecureStore. Restore them so the dashboard
  // shows "I'm fine" and the streaming useEffect restarts the
  // broadcast channel + location watch automatically.
  //
  // After restoring, we background-verify with the backend that the
  // alert is still active. If it's been resolved externally (e.g.
  // manually in the DB), we clear the stale state silently.
  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      const persisted = await readPersistedSos();
      if (cancelled || !persisted) {
        setRestoring(false);
        return;
      }

      // Optimistically restore — dashboard shows "I'm fine" immediately.
      setActiveAlertId(persisted.alertId);
      setShareToken(persisted.shareToken);
      setRestoring(false);

      // Background verify: is the alert still active on the server?
      // Uses the public track endpoint (no auth needed).
      try {
        const res = await fetch(
          `${process.env.EXPO_PUBLIC_API_URL}/api/v1/track/${persisted.shareToken}`,
        );
        if (res.ok) {
          const json = await res.json();
          if (json?.data?.status === 'resolved') {
            // Alert was resolved while the app was closed. Clear state.
            if (!cancelled) {
              setActiveAlertId(null);
              setShareToken(null);
              await clearPersistedSos();
            }
          }
        }
        // If the fetch fails (offline, server down), keep the restored
        // state. Conservative — better to show "I'm fine" than to
        // allow a duplicate SOS when we can't confirm the status.
      } catch {
        // Keep restored state
      }
    };

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  // ─── Live location streaming while SOS is active ──────────────
  // Starts watchPositionAsync when the SOS is triggered (or restored
  // from storage), broadcasts each GPS update to the
  // `track:<shareToken>` broadcast channel so the guardian's website
  // map shows a live-moving marker. Stops on resolve or unmount.
  useEffect(() => {
    if (!activeAlertId || !shareToken) {
      // SOS not active — clean up any lingering watch/channel
      locationWatchRef.current?.remove();
      locationWatchRef.current = null;
      channelRef.current?.unsubscribe();
      channelRef.current = null;
      return;
    }

    let cancelled = false;

    const startStreaming = async () => {
      // Open the broadcast channel and subscribe (required before sending)
      const channel = supabase.channel(`track:${shareToken}`, {
        config: { broadcast: { self: false } },
      });
      await channel.subscribe();
      channelRef.current = channel;

      if (cancelled) {
        channel.unsubscribe();
        return;
      }

      // Start watching position at the OS's natural GPS cadence (~1-5s
      // in foreground with Balanced accuracy). Each update is broadcast
      // to the channel — the website's TrackMap client component picks
      // them up and moves the marker in real time.
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 0,
        },
        (loc) => {
          if (cancelled || !channelRef.current) return;
          channelRef.current.send({
            type: 'broadcast',
            event: 'location',
            payload: {
              lat: loc.coords.latitude,
              lng: loc.coords.longitude,
            },
          });
        },
      );
      locationWatchRef.current = sub;
    };

    startStreaming().catch((err) => {
      console.warn('[useSos] Location streaming failed:', err?.message);
    });

    return () => {
      cancelled = true;
      locationWatchRef.current?.remove();
      locationWatchRef.current = null;
      channelRef.current?.unsubscribe();
      channelRef.current = null;
    };
  }, [activeAlertId, shareToken]);

  // ─── Trigger SOS ──────────────────────────────────────────────
  const triggerSos = useCallback(
    async (location: {
      lat: number;
      lng: number;
      address: string;
      pm25?: number;
    }) => {
      setLoading(true);
      try {
        const res = await apiFetch<SosResult>('/api/v1/sos', {
          method: 'POST',
          body: JSON.stringify({
            location_lat: location.lat,
            location_lng: location.lng,
            location_address: location.address,
            pm25_at_alert: location.pm25,
          }),
        });

        if (res.success && res.data) {
          setActiveAlertId(res.data.alertId);
          setShareToken(res.data.shareToken);

          // Persist so the SOS survives an app restart. The streaming
          // useEffect will pick up the restored state on next mount
          // and reconnect to the same broadcast channel automatically.
          await persistSos({
            alertId: res.data.alertId,
            shareToken: res.data.shareToken,
          });

          const sentCount = res.data.smsResults.filter((r) => r.sent).length;
          Toast.show({
            type: 'success',
            text1: 'SOS sent',
            text2: `${sentCount} guardian${sentCount !== 1 ? 's' : ''} notified`,
          });
          return res.data;
        } else {
          Toast.show({
            type: 'error',
            text1: 'SOS failed',
            text2: safeErrorMessage(res.error),
          });
          return null;
        }
      } catch (error) {
        Toast.show({
          type: 'error',
          text1: 'SOS failed',
          text2: 'Could not send alert. Check your connection.',
        });
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // ─── Resolve ("I'm fine") ─────────────────────────────────────
  const resolveAlert = useCallback(async () => {
    if (!activeAlertId) return;
    try {
      const res = await apiFetch(`/api/v1/sos/${activeAlertId}/resolve`, {
        method: 'POST',
      });
      if (res.success) {
        // Broadcast the resolved status to the guardian's website BEFORE
        // cleaning up local state.
        if (channelRef.current) {
          try {
            await channelRef.current.send({
              type: 'broadcast',
              event: 'status',
              payload: {
                status: 'resolved',
                resolvedAt: new Date().toISOString(),
              },
            });
          } catch {
            // Best-effort — the website will pick up the resolved status
            // on next page load via the backend's fresh SSR fetch.
          }
        }

        // Clear persisted state + in-memory state. The streaming
        // useEffect will handle stopping the location watch and closing
        // the channel when activeAlertId flips to null.
        await clearPersistedSos();
        setActiveAlertId(null);
        setShareToken(null);
        Toast.show({ type: 'success', text1: 'Alert resolved' });
      } else {
        Toast.show({
          type: 'error',
          text1: 'Failed to resolve',
          text2: safeErrorMessage(res.error),
        });
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to resolve alert' });
    }
  }, [activeAlertId]);

  return {
    loading,
    activeAlertId,
    isActive: activeAlertId !== null,
    // True while reading SecureStore on mount — the dashboard can
    // show a brief loading state instead of flashing the SOS button
    // before the restore completes.
    restoring,
    triggerSos,
    resolveAlert,
  };
}
