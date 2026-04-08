import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager, focusManager } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';

/**
 * Monitors network connectivity.
 * Wires React Query's onlineManager using the recommended setEventListener pattern.
 * See: https://tanstack.com/query/latest/docs/framework/react/react-native
 */
export function useNetworkStatus() {
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    // Wire React Query's online manager with NetInfo (official recommended pattern)
    onlineManager.setEventListener((setOnline) => {
      return NetInfo.addEventListener((state) => {
        const connected = !!state.isConnected;
        setIsConnected(connected);
        setOnline(connected);
      });
    });
  }, []);

  return { isConnected };
}

/**
 * Connects AppState to React Query focusManager.
 * When app returns from background, stale queries auto-refetch.
 */
export function useAppStateFocusManager() {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
      focusManager.setFocused(status === 'active');
    });
    return () => subscription.remove();
  }, []);
}
