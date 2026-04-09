import { useEffect, useRef } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { RefreshCw, KeyRound } from 'lucide-react-native';

import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { DeviceScanner } from './DeviceScanner';
import { useBluetooth } from '@/hooks/useBluetooth';
import { BLE_PAIRING_PASSKEY } from '@/constants/ble';

interface DeviceScannerSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DeviceScannerSheet({ isOpen, onClose }: DeviceScannerSheetProps) {
  const {
    isConnected,
    isConnecting,
    isScanning,
    scan,
    adapterState,
    scannedDevices,
  } = useBluetooth();
  const hasDevices = scannedDevices.length > 0;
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

  // Right side of the sheet title row. Only renders when there's an actual
  // device list visible (hasDevices) — otherwise the centered "Looking for
  // devices..." / "No devices found" card has its own affordances and a
  // top-right toggle would be redundant.
  let titleRight: React.ReactNode = null;
  if (!isConnecting && hasDevices) {
    titleRight = isScanning ? (
      <View className="flex-row items-center gap-[6px]">
        <ActivityIndicator size="small" color="#A4A7AE" />
        <Text className="font-inter text-[12px] text-foreground-muted">
          Still scanning...
        </Text>
      </View>
    ) : (
      <Pressable onPress={scan} className="flex-row items-center gap-[4px]">
        <RefreshCw size={14} color="#C7CEA1" />
        <Text className="font-inter-medium text-[12px] text-btn-primary">
          Rescan
        </Text>
      </Pressable>
    );
  }

  return (
    <AppBottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={isConnecting ? 'Connecting...' : 'Connect Device'}
      titleRight={titleRight}
      // Fixed 50% snap — variable scanner content needs a stable container size
      snapPoints={['50%']}
      // Don't let users swipe-down close mid-connection
      enablePanDownToClose={!isConnecting}
      closeOnBackdropPress={!isConnecting}
    >
      <View style={{ height: 320 }}>
        <DeviceScanner onDeviceConnected={onClose} hideStatusToggle />
      </View>

      {/* Pairing passkey hint. The firmware bonds with MITM and a fixed
          6-digit passkey set in code (BLE_PAIRING_PASSKEY). When the user
          taps Connect, iOS / Android shows a NATIVE pairing dialog asking
          for the passkey — we don't drive pairing programmatically because
          react-native-ble-plx intentionally hands that off to the OS. We
          surface the passkey here so users know what to type if/when the
          system prompt appears. The hint stays visible during scanning,
          connecting, and after; it's a low-stakes always-on reminder. */}
      <View
        className="flex-row items-center gap-[8px] mt-[12px] px-[12px] py-[10px] rounded-[12px]"
        style={{
          backgroundColor: 'rgba(199, 206, 161, 0.10)',
          borderWidth: 0.5,
          borderColor: 'rgba(199, 206, 161, 0.4)',
        }}
      >
        <KeyRound size={14} color="#C7CEA1" />
        <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted flex-1">
          If your phone asks for a pairing code, enter{' '}
          <Text className="font-inter-semibold text-foreground">{BLE_PAIRING_PASSKEY}</Text>
        </Text>
      </View>
    </AppBottomSheet>
  );
}
