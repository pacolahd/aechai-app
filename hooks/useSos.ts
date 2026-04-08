import { useState } from 'react';
import { apiFetch } from '@/lib/api';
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

  const resolveAlert = async () => {
    if (!activeAlertId) return;
    try {
      const res = await apiFetch(`/api/v1/sos/${activeAlertId}/resolve`, { method: 'POST' });
      if (res.success) {
        setActiveAlertId(null);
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
