import { useState, useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { apiFetch } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import Toast from 'react-native-toast-message';
import { safeErrorMessage } from '@/lib/errors';

interface SosResult {
  alertId: string;
  shareToken: string;
  smsResults: Array<{ guardian: string; sent: boolean }>;
}

export function useSos() {
  const [loading, setLoading] = useState(false);
  const [activeAlertId, setActiveAlertId] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const locationWatchRef = useRef<Location.LocationSubscription | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // ─── Live location streaming while SOS is active ──────────────
  // Starts watchPositionAsync when the SOS is triggered, broadcasts
  // each GPS update to the `track:<shareToken>` broadcast channel so
  // the guardian's website map shows a live-moving marker. Stops on
  // resolve or component unmount.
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
          // distanceInterval: 0 means "every update the OS gives us".
          // On iOS this is typically every 1-3 seconds in foreground.
          // On Android it's similar with Balanced accuracy.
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
      // Location permission denied or GPS unavailable during SOS —
      // don't crash, just log. The guardian's map will show the initial
      // snapshot location from the SOS trigger (the backend endpoint
      // always has the first lat/lng even if streaming fails).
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
  const triggerSos = async (location: {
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
        // Store shareToken so the location-streaming effect and
        // resolveAlert can reference the correct channel name.
        setShareToken(res.data.shareToken);

        const sentCount = res.data.smsResults.filter((r) => r.sent).length;
        Toast.show({
          type: 'success',
          text1: 'SOS sent',
          text2: `${sentCount} guardian${sentCount !== 1 ? 's' : ''} notified`,
        });
        return res.data;
      } else {
        Toast.show({ type: 'error', text1: 'SOS failed', text2: safeErrorMessage(res.error) });
        return null;
      }
    } catch (error) {
      Toast.show({ type: 'error', text1: 'SOS failed', text2: 'Could not send alert. Check your connection.' });
      return null;
    } finally {
      setLoading(false);
    }
  };

  // ─── Resolve ("I'm fine") ─────────────────────────────────────
  const resolveAlert = async () => {
    if (!activeAlertId) return;
    try {
      const res = await apiFetch(`/api/v1/sos/${activeAlertId}/resolve`, { method: 'POST' });
      if (res.success) {
        // Broadcast the resolved status to the guardian's website BEFORE
        // cleaning up local state. The subscribe-then-send-then-unsubscribe
        // pattern ensures the message isn't silently dropped.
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
            // Best-effort — if the broadcast fails, the website will
            // still pick up the resolved status on next page load via
            // the backend endpoint's fresh SSR fetch.
          }
        }

        // Clean up — the useEffect will handle stopping the location
        // watch and closing the channel when activeAlertId flips to null.
        setActiveAlertId(null);
        setShareToken(null);
        Toast.show({ type: 'success', text1: 'Alert resolved' });
      } else {
        Toast.show({ type: 'error', text1: 'Failed to resolve', text2: safeErrorMessage(res.error) });
      }
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to resolve alert' });
    }
  };

  return {
    loading,
    activeAlertId,
    isActive: activeAlertId !== null,
    triggerSos,
    resolveAlert,
  };
}
