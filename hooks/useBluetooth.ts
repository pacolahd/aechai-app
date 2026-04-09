import { useCallback, useEffect } from 'react';
import { useBluetoothStore } from '@/stores/bluetooth.store';
import {
  initBleMonitoring,
  requestPermissions,
  startScan,
  stopScan,
  connectToDevice,
  disconnectDevice,
  cancelReconnect,
  sendCommand,
} from '@/lib/bluetooth';
import { BLE_COMMANDS } from '@/constants/ble';
import Toast from 'react-native-toast-message';

export function useBluetooth() {
  const adapterState = useBluetoothStore((s) => s.adapterState);
  const status = useBluetoothStore((s) => s.status);
  const device = useBluetoothStore((s) => s.device);
  const error = useBluetoothStore((s) => s.error);
  const scannedDevices = useBluetoothStore((s) => s.scannedDevices);

  // Initialize BLE monitoring (library-level guard prevents double init)
  useEffect(() => {
    initBleMonitoring();
  }, []);

  // Stable function references via useCallback. Without these, every consumer
  // that includes `scan`/`connect`/etc. in a dep array would re-run their effects
  // on every render — and on iOS, calling `scan()` repeatedly triggers multiple
  // permission dialogs which can lock up the touch system on physical devices.
  const scan = useCallback(async () => {
    const granted = await requestPermissions();
    if (!granted) {
      Toast.show({
        type: 'error',
        text1: 'Permission Required',
        text2: 'Bluetooth permissions are needed to scan for devices.',
      });
      return;
    }
    startScan();
  }, []);

  const connect = useCallback(async (deviceId: string) => {
    return connectToDevice(deviceId);
  }, []);

  const disconnect = useCallback(async () => {
    return disconnectDevice();
  }, []);

  const sendMistCommand = useCallback(async (size: 'S' | 'M' | 'L') => {
    const cmd = size === 'S' ? BLE_COMMANDS.MIST_SMALL
      : size === 'M' ? BLE_COMMANDS.MIST_MEDIUM
      : BLE_COMMANDS.MIST_LARGE;
    return sendCommand(cmd);
  }, []);

  const sendSprayModeCommand = useCallback(async (mode: 'auto' | 'turbo' | 'eco' | 'pulse') => {
    const cmds: Record<string, string> = {
      auto: BLE_COMMANDS.AUTO_ON,
      turbo: BLE_COMMANDS.MODE_TURBO,
      eco: BLE_COMMANDS.MODE_ECO,
      pulse: BLE_COMMANDS.MODE_PULSE,
    };
    return sendCommand(cmds[mode]);
  }, []);

  return {
    adapterState,
    status,
    device,
    error,
    scannedDevices,
    isConnected: status === 'connected',
    isScanning: status === 'scanning',
    isConnecting: status === 'connecting',
    isReconnecting: status === 'reconnecting',
    scan,
    stopScan,
    connect,
    disconnect,
    cancelReconnect,
    sendMistCommand,
    sendSprayModeCommand,
  };
}
