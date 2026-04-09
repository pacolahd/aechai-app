import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { DeviceScanner } from './DeviceScanner';
import { useBluetooth } from '@/hooks/useBluetooth';

interface DeviceScannerSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DeviceScannerSheet({ isOpen, onClose }: DeviceScannerSheetProps) {
  const { isConnected, isConnecting, scan, adapterState } = useBluetooth();
  // Ref guard: ensures `scan()` fires AT MOST ONCE per open cycle even if the
  // effect re-runs (e.g. when adapterState flips). Without this, on iOS the
  // BLE permission dialog gets requested multiple times and the touch system
  // locks up.
  const hasScannedRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      if (adapterState === 'on' && !hasScannedRef.current) {
        hasScannedRef.current = true;
        scan();
      }
    } else {
      // Reset on close so the next open triggers a fresh scan.
      hasScannedRef.current = false;
    }
  }, [isOpen, adapterState, scan]);

  // Auto-close on successful connection
  useEffect(() => {
    if (isConnected && isOpen) {
      onClose();
    }
  }, [isConnected, isOpen, onClose]);

  return (
    <AppBottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={isConnecting ? 'Connecting...' : 'Connect Device'}
      // Fixed 50% snap — variable scanner content needs a stable container size
      snapPoints={['50%']}
      // Don't let users swipe-down close mid-connection
      enablePanDownToClose={!isConnecting}
      closeOnBackdropPress={!isConnecting}
    >
      <View style={{ height: 320 }}>
        <DeviceScanner onDeviceConnected={onClose} />
      </View>
    </AppBottomSheet>
  );
}
