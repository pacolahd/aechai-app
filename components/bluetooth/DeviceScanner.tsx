import { View, Text, Pressable, ActivityIndicator, Linking, Platform } from 'react-native';
import { Bluetooth, BluetoothOff, RefreshCw } from 'lucide-react-native';
import { useBluetooth } from '@/hooks/useBluetooth';
import { SignalBars } from './SignalBars';
import type { ScannedDevice } from '@/stores/bluetooth.store';

interface DeviceScannerProps {
  onDeviceConnected?: () => void;
}

export function DeviceScanner({ onDeviceConnected }: DeviceScannerProps) {
  const {
    adapterState,
    status,
    error,
    scannedDevices,
    isScanning,
    isConnecting,
    scan,
    connect,
  } = useBluetooth();

  const sortedDevices = [...scannedDevices].sort((a, b) => b.rssi - a.rssi);
  const hasDevices = sortedDevices.length > 0;
  const scanComplete = !isScanning && !isConnecting;

  const handleConnect = async (device: ScannedDevice) => {
    const success = await connect(device.id);
    if (success) {
      onDeviceConnected?.();
    }
  };

  const handleOpenSettings = () => {
    if (Platform.OS === 'ios') {
      Linking.openURL('app-settings:');
    } else {
      Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => {
        Linking.openSettings();
      });
    }
  };

  // ─── Bluetooth Off / Unauthorized ───────────────────────────────
  if (adapterState === 'off' || adapterState === 'unauthorized') {
    return (
      <View className="flex-1 items-center justify-center px-[24px]">
        <BluetoothOff size={40} color="#A4A7AE" />
        <Text className="font-inter-medium text-[16px] text-foreground mt-[16px] text-center">
          {adapterState === 'off' ? 'Bluetooth is turned off' : 'Bluetooth permission needed'}
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] text-foreground-muted mt-[8px] text-center">
          {adapterState === 'off'
            ? 'Turn on Bluetooth in your device settings to scan for nearby air quality monitors.'
            : 'AeChai needs permission to use Bluetooth. Please enable it in your device settings.'}
        </Text>
        <Pressable
          onPress={handleOpenSettings}
          className="mt-[24px] bg-btn-primary rounded-[24px] px-[24px] py-[14px]"
        >
          <Text className="font-inter-semibold text-[14px] text-btn-primary-text">
            {adapterState === 'off' ? 'Open Settings' : 'Grant Permission'}
          </Text>
        </Pressable>
      </View>
    );
  }

  // ─── Unsupported ────────────────────────────────────────────────
  if (adapterState === 'unsupported') {
    return (
      <View className="flex-1 items-center justify-center px-[24px]">
        <BluetoothOff size={40} color="#A4A7AE" />
        <Text className="font-inter-medium text-[16px] text-foreground mt-[16px] text-center">
          Bluetooth not supported
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] text-foreground-muted mt-[8px] text-center">
          This device does not support Bluetooth Low Energy, which is required to connect.
        </Text>
      </View>
    );
  }

  // ─── Connecting ─────────────────────────────────────────────────
  if (isConnecting) {
    return (
      <View className="flex-1 items-center justify-center px-[24px]">
        <View className="size-[64px] rounded-full bg-btn-primary/15 items-center justify-center">
          <ActivityIndicator size="large" color="#C7CEA1" />
        </View>
        <Text className="font-inter-medium text-[16px] text-foreground mt-[16px] text-center">
          Connecting...
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] text-foreground-muted mt-[8px] text-center">
          Establishing connection with your device.
        </Text>
      </View>
    );
  }

  // ─── Error ──────────────────────────────────────────────────────
  if (status === 'error' && error) {
    return (
      <View className="flex-1 items-center justify-center px-[24px]">
        <BluetoothOff size={40} color="#F04438" />
        <Text className="font-inter-medium text-[16px] text-foreground mt-[16px] text-center">
          Connection failed
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] text-foreground-muted mt-[8px] text-center">
          {error}
        </Text>
        <Pressable
          onPress={scan}
          className="mt-[24px] bg-btn-primary rounded-[24px] px-[24px] py-[14px] flex-row items-center gap-[8px]"
        >
          <RefreshCw size={16} color="#252B37" />
          <Text className="font-inter-semibold text-[14px] text-btn-primary-text">
            Scan Again
          </Text>
        </Pressable>
      </View>
    );
  }

  // ─── Scanning, no devices yet ───────────────────────────────────
  if (isScanning && !hasDevices) {
    return (
      <View className="flex-1 items-center justify-center px-[24px]">
        <View className="size-[64px] rounded-full bg-btn-primary/15 items-center justify-center">
          <ActivityIndicator size="large" color="#C7CEA1" />
        </View>
        <Text className="font-inter-medium text-[16px] text-foreground mt-[16px] text-center">
          Looking for devices...
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] text-foreground-muted mt-[8px] text-center">
          Make sure your air quality monitor is powered on and nearby.
        </Text>
      </View>
    );
  }

  // ─── No devices found (scan complete) ──────────────────────────
  if (scanComplete && !hasDevices && status !== 'connected') {
    return (
      <View className="flex-1 items-center justify-center px-[24px]">
        <Bluetooth size={40} color="#A4A7AE" />
        <Text className="font-inter-medium text-[16px] text-foreground mt-[16px] text-center">
          No devices found
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] text-foreground-muted mt-[8px] text-center">
          Make sure your air quality monitor is powered on and nearby, then try again.
        </Text>
        <Pressable
          onPress={scan}
          className="mt-[24px] bg-btn-primary rounded-[24px] px-[24px] py-[14px] flex-row items-center gap-[8px]"
        >
          <RefreshCw size={16} color="#252B37" />
          <Text className="font-inter-semibold text-[14px] text-btn-primary-text">
            Scan Again
          </Text>
        </Pressable>
      </View>
    );
  }

  // ─── Device list ────────────────────────────────────────────────
  return (
    <View className="flex-1">
      {/* Header */}
      <View className="flex-row items-center justify-between mb-[16px]">
        <Text className="font-inter-medium text-[16px] text-foreground">
          Select a Device
        </Text>
        {scanComplete && (
          <Pressable
            onPress={scan}
            className="flex-row items-center gap-[4px]"
          >
            <RefreshCw size={14} color="#C7CEA1" />
            <Text className="font-inter-medium text-[12px] text-btn-primary">
              Rescan
            </Text>
          </Pressable>
        )}
      </View>

      {/* Still scanning indicator */}
      {isScanning && hasDevices && (
        <View className="flex-row items-center gap-[10px] mb-[12px]">
          <ActivityIndicator size="small" color="#A4A7AE" />
          <Text className="font-inter text-[12px] text-foreground-muted">
            Still scanning...
          </Text>
        </View>
      )}

      {/* Device list */}
      <View className="gap-[8px]">
        {sortedDevices.map((device) => (
          <Pressable
            key={device.id}
            onPress={() => handleConnect(device)}
            className="flex-row items-center border border-app-border rounded-[16px] p-[14px] gap-[12px]"
          >
            <View className="bg-surface-secondary rounded-full p-[8px]">
              <Bluetooth size={18} color="#C7CEA1" />
            </View>
            <View className="flex-1">
              <Text className="font-inter-medium text-[14px] leading-[20px] text-foreground">
                {device.name}
              </Text>
              <Text className="font-inter text-[12px] leading-[16px] text-foreground-muted">
                Tap to connect
              </Text>
            </View>
            <SignalBars rssi={device.rssi} size={20} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
