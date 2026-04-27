import { View, Text, Pressable, ActivityIndicator, Linking, Platform } from 'react-native';
import { Bluetooth, BluetoothOff, RefreshCw } from 'lucide-react-native';
import { useBluetooth } from '@/hooks/useBluetooth';
import { SignalBars } from './SignalBars';
import type { ScannedDevice } from '@/stores/bluetooth.store';

interface DeviceScannerProps {
  onDeviceConnected?: () => void;
  /**
   * Optional skip handler. When provided, an "I'll do this later" link is
   * rendered in the post-permission failure states (no devices found,
   * Bluetooth off, permission denied, BLE unsupported) so onboarding users
   * without a device can still proceed. NOT passed by the dashboard
   * reconnect flow (no valid skip target there). Skip is intentionally
   * NOT shown pre-permission — App Store 5.1.1(iv) requires the OS
   * Bluetooth dialog to always be presented from the upstream screen.
   */
  onSkip?: () => void;
  /**
   * Hide the internal "Still scanning..." / "Rescan" toggle that lives at the
   * top of the device-list state. Used by `DeviceScannerSheet` which renders
   * the same toggle as `titleRight` on the sheet header instead, so the toggle
   * sits next to "Connect Device" rather than below it.
   */
  hideStatusToggle?: boolean;
}

export function DeviceScanner({ onDeviceConnected, onSkip, hideStatusToggle }: DeviceScannerProps) {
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

  // When permission is denied, we want the AeChai app's permissions page (where the
  // user can toggle Bluetooth access on). When the adapter is OFF, we want the
  // general iOS Settings app so the user can navigate to Settings → Bluetooth themselves.
  // Note: iOS no longer reliably honors `App-Prefs:Bluetooth` deep links from
  // App Store builds, so the best we can do for "off" is the general Settings root.
  const handleOpenAppPermissions = () => {
    Linking.openSettings();
  };

  const handleOpenSystemSettings = () => {
    if (Platform.OS === 'ios') {
      // App-Prefs:root opens the iOS Settings app at the top level on most builds.
      // If it fails (App Store-signed builds may block it), fall back to app-specific.
      Linking.openURL('App-Prefs:root=Bluetooth').catch(() => {
        Linking.openURL('App-Prefs:').catch(() => Linking.openSettings());
      });
    } else {
      Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => {
        Linking.openSettings();
      });
    }
  };

  // ─── Bluetooth Off / Unauthorized ───────────────────────────────
  // Both states are POST-permission: the OS Bluetooth dialog has already
  // run by the time we render here. Surfacing a "I'll do this later" link
  // is therefore App Store 5.1.1(iv)-compliant — it's a post-permission
  // skip, not a pre-permission bypass.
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
          onPress={
            adapterState === 'off' ? handleOpenSystemSettings : handleOpenAppPermissions
          }
          className="mt-[24px] bg-btn-primary rounded-[24px] px-[24px] py-[14px]"
        >
          <Text className="font-inter-semibold text-[14px] text-btn-primary-text">
            {adapterState === 'off' ? 'Open Settings' : 'Grant Permission'}
          </Text>
        </Pressable>
        {onSkip && (
          <Pressable
            onPress={onSkip}
            className="mt-[12px] h-[48px] items-center justify-center rounded-[18px] px-[32px]"
          >
            <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
              I'll do this later
            </Text>
          </Pressable>
        )}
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
        {onSkip && (
          <Pressable
            onPress={onSkip}
            className="mt-[24px] h-[48px] items-center justify-center rounded-[18px] px-[32px]"
          >
            <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
              Continue without device
            </Text>
          </Pressable>
        )}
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
          Make sure your AeChai air quality monitor is powered on and nearby.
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
          Make sure your AeChai air quality monitor is powered on and nearby, then try again.
        </Text>
        <Pressable
          onPress={scan}
          className="mt-[24px] bg-btn-primary rounded-[18px] px-[24px] py-[14px] flex-row items-center gap-[8px]"
        >
          <RefreshCw size={16} color="#252B37" />
          <Text className="font-inter-semibold text-[14px] text-btn-primary-text">
            Scan Again
          </Text>
        </Pressable>
        {onSkip && (
          <Pressable
            onPress={onSkip}
            className="mt-[12px] h-[48px] items-center justify-center rounded-[18px] px-[32px]"
          >
            <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
              I'll do this later
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  // ─── Device list ────────────────────────────────────────────────
  return (
    <View className="flex-1">
      {/* Top-right action — toggles between "Still scanning..." (in flight)
          and "Rescan" (when complete). Hidden when used in `DeviceScannerSheet`,
          which renders the same toggle in the sheet title row instead. */}
      {!hideStatusToggle && (
        <View className="flex-row items-center justify-end mb-[12px] h-[20px]">
          {isScanning ? (
            <View className="flex-row items-center gap-[6px]">
              <ActivityIndicator size="small" color="#A4A7AE" />
              <Text className="font-inter text-[12px] text-foreground-muted">
                Still scanning...
              </Text>
            </View>
          ) : (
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

      {/* Bottom hint */}
      <Text className="font-inter text-[12px] text-foreground-muted text-center mt-[16px]">
        Select a device to connect
      </Text>
    </View>
  );
}
