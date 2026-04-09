import { Platform, PermissionsAndroid } from 'react-native';
import { BleManager, Device, BleError, Subscription } from 'react-native-ble-plx';
import { Buffer } from 'buffer';
import Toast from 'react-native-toast-message';

import {
  BLE_SERVICE_UUID,
  BLE_SENSOR_CHAR_UUID,
  BLE_COMMAND_CHAR_UUID,
  BLE_DEVICE_NAME_PREFIXES,
  BLE_SCAN_TIMEOUT_MS,
  BLE_CONNECT_TIMEOUT_MS,
  BLE_MAX_RECONNECT_ATTEMPTS,
  BLE_RECONNECT_BACKOFF_MS,
} from '@/constants/ble';

// Matches the firmware's notify payload exactly:
//   "PM25:0.123,PM10:0.456"
// Tolerates extra whitespace and trailing newline. Captures groups for
// PM2.5 and PM10 as decimal numbers (signed/unsigned, integer or decimal).
const SENSOR_PAYLOAD_RE = /PM25:\s*(-?\d+(?:\.\d+)?)\s*,\s*PM10:\s*(-?\d+(?:\.\d+)?)/i;
import { useBluetoothStore } from '@/stores/bluetooth.store';
import { useDeviceStore } from '@/stores/device.store';

// Singleton BLE manager
let manager: BleManager | null = null;

function getManager(): BleManager {
  if (!manager) {
    manager = new BleManager();
  }
  return manager;
}

// Active subscriptions for cleanup
let sensorSubscription: Subscription | null = null;
let disconnectSubscription: Subscription | null = null;
let scanTimeout: ReturnType<typeof setTimeout> | null = null;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

// ─── Adapter Monitoring ─────────────────────────────────────────────

let bleMonitoringInitialized = false;

export function initBleMonitoring() {
  if (bleMonitoringInitialized) return;
  bleMonitoringInitialized = true;

  const mgr = getManager();
  const store = useBluetoothStore.getState();

  mgr.onStateChange((state) => {
    const stateMap: Record<string, typeof store.adapterState> = {
      PoweredOn: 'on',
      PoweredOff: 'off',
      Unauthorized: 'unauthorized',
      Unsupported: 'unsupported',
      Resetting: 'resetting',
      Unknown: 'unknown',
    };
    useBluetoothStore.getState().setAdapterState(stateMap[state] ?? 'unknown');

    // If bluetooth turned off while scanning/connecting, stop
    if (state !== 'PoweredOn') {
      stopScan();
      if (useBluetoothStore.getState().status === 'reconnecting') {
        cancelReconnect();
        Toast.show({ type: 'error', text1: 'Bluetooth turned off', text2: 'Reconnection cancelled.' });
      }
    }
  }, true);
}

// ─── Permissions ─────────────────────────────────────────────────────

export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS === 'ios') return true;

  if (Number(Platform.Version) >= 31) {
    const result = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    ]);
    return Object.values(result).every(
      (v) => v === PermissionsAndroid.RESULTS.GRANTED,
    );
  }

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

// ─── Scanning ────────────────────────────────────────────────────────

export function startScan() {
  const mgr = getManager();
  const store = useBluetoothStore.getState();

  if (store.adapterState !== 'on') {
    useBluetoothStore.getState().setError('Bluetooth is turned off.');
    return;
  }

  useBluetoothStore.getState().setStatus('scanning');
  useBluetoothStore.getState().clearScannedDevices();
  useBluetoothStore.getState().setError(null);

  mgr.startDeviceScan(null, { allowDuplicates: true }, (error, device) => {
    if (error) {
      useBluetoothStore.getState().setError(friendlyError(error));
      useBluetoothStore.getState().setStatus('error');
      return;
    }

    if (!device?.name && !device?.localName) return;

    const name = device.name || device.localName || '';
    const matches = BLE_DEVICE_NAME_PREFIXES.some((prefix) =>
      name.startsWith(prefix),
    );
    if (!matches) return;

    useBluetoothStore.getState().addScannedDevice({
      id: device.id,
      name,
      rssi: device.rssi ?? -100,
    });
  });

  // Auto-stop after timeout
  scanTimeout = setTimeout(() => {
    stopScan();
  }, BLE_SCAN_TIMEOUT_MS);
}

export function stopScan() {
  const mgr = getManager();
  mgr.stopDeviceScan();

  if (scanTimeout) {
    clearTimeout(scanTimeout);
    scanTimeout = null;
  }

  const { status } = useBluetoothStore.getState();
  if (status === 'scanning') {
    useBluetoothStore.getState().setStatus('disconnected');
  }
}

// ─── Connect ─────────────────────────────────────────────────────────

export async function connectToDevice(deviceId: string): Promise<boolean> {
  const mgr = getManager();

  stopScan();
  useBluetoothStore.getState().setIsUserDisconnect(false);
  useBluetoothStore.getState().setStatus('connecting');
  useBluetoothStore.getState().setError(null);

  try {
    // Connect with timeout
    const device = await mgr.connectToDevice(deviceId, {
      timeout: BLE_CONNECT_TIMEOUT_MS,
    });

    // Discover services
    await device.discoverAllServicesAndCharacteristics();

    // Get device info
    const name = device.name || device.localName || 'AeChai Device';

    // Subscribe to sensor data
    subscribeToSensor(device);

    // Register disconnect handler
    registerDisconnectHandler(device);

    // Update stores
    useBluetoothStore.getState().setDevice({ id: device.id, name });
    useBluetoothStore.getState().setLastDeviceId(device.id);
    useBluetoothStore.getState().setStatus('connected');

    Toast.show({ type: 'success', text1: 'Device Connected', text2: `Connected to ${name}` });
    return true;
  } catch (error: any) {
    const msg = friendlyError(error);
    useBluetoothStore.getState().setError(msg);
    useBluetoothStore.getState().setStatus('error');
    Toast.show({ type: 'error', text1: 'Connection Failed', text2: msg });
    return false;
  }
}

// ─── Disconnect ──────────────────────────────────────────────────────

export async function disconnectDevice() {
  const mgr = getManager();
  const { device } = useBluetoothStore.getState();

  useBluetoothStore.getState().setIsUserDisconnect(true);

  // Clean up subscriptions
  sensorSubscription?.remove();
  sensorSubscription = null;
  disconnectSubscription?.remove();
  disconnectSubscription = null;

  if (device) {
    try {
      await mgr.cancelDeviceConnection(device.id);
    } catch {
      // Already disconnected
    }
  }

  useBluetoothStore.getState().reset();
  useDeviceStore.getState().reset();
  Toast.show({ type: 'info', text1: 'Disconnected from device.' });
}

// ─── Sensor Subscription ─────────────────────────────────────────────

function subscribeToSensor(device: Device) {
  sensorSubscription?.remove();

  sensorSubscription = device.monitorCharacteristicForService(
    BLE_SERVICE_UUID,
    BLE_SENSOR_CHAR_UUID,
    (error, characteristic) => {
      if (error) return;
      if (!characteristic?.value) return;

      // The firmware notifies a UTF-8 string of the form:
      //   "PM25:0.123,PM10:0.456"
      // (NOT JSON — earlier iterations of this app expected JSON because
      // the prototype documented it that way. The actual ESP32 firmware
      // builds the payload via snprintf so we parse with a regex.)
      //
      // Values are pre-scaled by the firmware (raw SPS30 µg/m³ divided
      // by FIRMWARE_PM_DISPLAY_SCALE = 2500) for compact OLED display.
      // We DO NOT undo that scaling on receipt — the dashboard displays
      // the same numbers the OLED does so the two stay consistent.
      // The AQI classifier in stores/device.store.ts compensates by
      // dividing its standard µg/m³ thresholds by the same factor.
      try {
        const decoded = Buffer.from(characteristic.value, 'base64').toString('utf-8');
        const match = decoded.match(SENSOR_PAYLOAD_RE);
        if (!match) {
          // Unrecognized payload — log and skip. Don't crash; the
          // device might be in a startup/calibration phase.
          return;
        }
        const pm25 = parseFloat(match[1]);
        const pm10 = parseFloat(match[2]);
        if (Number.isFinite(pm25)) {
          useDeviceStore.getState().setPm25(pm25);
        }
        if (Number.isFinite(pm10)) {
          useDeviceStore.getState().setPm10(pm10);
        }
      } catch {
        // Base64 decode failure or other unexpected error — skip silently.
      }
    },
  );
}

// ─── Disconnect Handler ──────────────────────────────────────────────

function registerDisconnectHandler(device: Device) {
  disconnectSubscription?.remove();

  disconnectSubscription = device.onDisconnected((error, disconnectedDevice) => {
    // Clean up sensor subscription
    sensorSubscription?.remove();
    sensorSubscription = null;

    const { isUserDisconnect } = useBluetoothStore.getState();
    if (isUserDisconnect) return; // User initiated — already handled

    // Unexpected disconnect — attempt reconnection
    Toast.show({
      type: 'error',
      text1: 'Connection Lost',
      text2: 'Trying to reconnect...',
    });

    useDeviceStore.getState().reset();
    attemptReconnect();
  });
}

// ─── Reconnection ────────────────────────────────────────────────────

let reconnectAttempt = 0;

function attemptReconnect() {
  const { lastDeviceId, adapterState, isUserDisconnect } =
    useBluetoothStore.getState();

  if (isUserDisconnect || !lastDeviceId || adapterState !== 'on') {
    useBluetoothStore.getState().setStatus('disconnected');
    return;
  }

  if (reconnectAttempt >= BLE_MAX_RECONNECT_ATTEMPTS) {
    useBluetoothStore.getState().setStatus('error');
    useBluetoothStore.getState().setError('Could not reconnect after multiple attempts.');
    Toast.show({ type: 'error', text1: 'Reconnection Failed', text2: 'Please reconnect manually.' });
    reconnectAttempt = 0;
    return;
  }

  useBluetoothStore.getState().setStatus('reconnecting');

  const delay = BLE_RECONNECT_BACKOFF_MS[reconnectAttempt] ?? 8000;
  reconnectAttempt++;

  reconnectTimeout = setTimeout(async () => {
    const { adapterState: currentState, isUserDisconnect: currentUserDisconnect } =
      useBluetoothStore.getState();
    if (currentUserDisconnect || currentState !== 'on') {
      reconnectAttempt = 0;
      useBluetoothStore.getState().setStatus('disconnected');
      return;
    }

    const success = await connectToDevice(lastDeviceId);
    if (success) {
      reconnectAttempt = 0;
      // connectToDevice already shows "Device Connected" toast — no double toast needed
    } else {
      attemptReconnect(); // Try again
    }
  }, delay);
}

export function cancelReconnect() {
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }
  reconnectAttempt = 0;
  useBluetoothStore.getState().setStatus('disconnected');
}

// ─── Commands ────────────────────────────────────────────────────────

export async function sendCommand(command: string): Promise<boolean> {
  const mgr = getManager();
  const { device, status } = useBluetoothStore.getState();

  if (!device || status !== 'connected') return false;

  // The current firmware exposes only ONE characteristic (READ + NOTIFY,
  // no WRITE). When BLE_COMMAND_CHAR_UUID is null, command writes are
  // not supported by the connected device. We surface this as a toast
  // rather than a silent failure so callers (spray mode sheet, etc.)
  // know nothing happened. Once the firmware adds a write characteristic,
  // populate BLE_COMMAND_CHAR_UUID in constants/ble.ts and this branch
  // becomes a no-op.
  if (!BLE_COMMAND_CHAR_UUID) {
    Toast.show({
      type: 'info',
      text1: 'Not supported',
      text2: 'This device firmware doesn\'t accept commands yet.',
    });
    return false;
  }

  try {
    const encoded = Buffer.from(command, 'utf-8').toString('base64');
    await mgr.writeCharacteristicWithResponseForDevice(
      device.id,
      BLE_SERVICE_UUID,
      BLE_COMMAND_CHAR_UUID,
      encoded,
    );
    return true;
  } catch (error: any) {
    Toast.show({ type: 'error', text1: 'Command Failed', text2: friendlyError(error) });
    return false;
  }
}

// ─── Error Mapping ───────────────────────────────────────────────────

function friendlyError(error: BleError | Error | any): string {
  const msg = error?.message || '';
  const reason = error?.reason || '';

  if (msg.includes('powered off') || reason.includes('powered off')) {
    return 'Bluetooth is turned off. Please enable it in your device settings.';
  }
  if (msg.includes('unauthorized') || msg.includes('permission')) {
    return 'Bluetooth permission is required. Please allow access in Settings.';
  }
  if (msg.includes('timeout') || msg.includes('Timeout')) {
    return 'Connection timed out. Make sure your device is nearby and try again.';
  }
  if (msg.includes('disconnect') || msg.includes('Disconnect')) {
    return 'The device disconnected unexpectedly. Please try again.';
  }
  if (msg.includes('cancelled') || msg.includes('Cancelled')) {
    return 'Connection was cancelled.';
  }

  return msg || 'An unexpected Bluetooth error occurred.';
}
