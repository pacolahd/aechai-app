// BLE UUIDs — must match ESP32 NimBLE firmware
export const BLE_SERVICE_UUID = '12345678-1234-1234-1234-1234567890ab';
export const BLE_SENSOR_CHAR_UUID = '12345678-1234-1234-1234-1234567890ac';
export const BLE_COMMAND_CHAR_UUID = '12345678-1234-1234-1234-1234567890ad';

// Device name prefixes to filter during scan
export const BLE_DEVICE_NAME_PREFIXES = ['AQM', 'APM', 'Nim', 'AeChai'];

// Timeouts
export const BLE_SCAN_TIMEOUT_MS = 15_000;
export const BLE_CONNECT_TIMEOUT_MS = 10_000;

// Reconnection
export const BLE_MAX_RECONNECT_ATTEMPTS = 5;
export const BLE_RECONNECT_BACKOFF_MS = [0, 1000, 2000, 4000, 8000];

// Commands (sent as Base64-encoded strings)
export const BLE_COMMANDS = {
  MIST_SMALL: 'MIST_S\n',
  MIST_MEDIUM: 'MIST_M\n',
  MIST_LARGE: 'MIST_L\n',
  AUTO_ON: 'AUTO_ON\n',
  AUTO_OFF: 'AUTO_OFF\n',
  MODE_TURBO: 'MODE_TURBO\n',
  MODE_ECO: 'MODE_ECO\n',
  MODE_PULSE: 'MODE_PULSE\n',
} as const;
