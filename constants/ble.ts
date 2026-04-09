// ─── BLE protocol — must match ESP32 NimBLE firmware ───────────────────
//
// The firmware (`AeChai` device, NimBLE) advertises:
//   - Service UUID:        ABCD       → expanded to 0000abcd-0000-1000-8000-00805f9b34fb
//   - Characteristic UUID: 1234       → expanded to 00001234-0000-1000-8000-00805f9b34fb
//                                       (READ + NOTIFY only — no write)
//   - Device name:         "AeChai"   exactly
//   - Pairing:             bonding + MITM, passkey "123456", DISPLAY_ONLY IO
//
// 16-bit short UUIDs in BLE expand to the full 128-bit form by inserting
// them into the standard Bluetooth Base UUID `0000XXXX-0000-1000-8000-00805f9b34fb`.
// react-native-ble-plx requires the full 128-bit form when discovering
// services and characteristics — passing `'ABCD'` directly will not match.
//
// See firmware: pPmCharacteristic notify payload is a UTF-8 string of the
// form "PM25:0.123,PM10:0.456" (NOT JSON). Parser lives in lib/bluetooth.ts.
export const BLE_SERVICE_UUID = '0000abcd-0000-1000-8000-00805f9b34fb';
export const BLE_SENSOR_CHAR_UUID = '00001234-0000-1000-8000-00805f9b34fb';

// No command write characteristic exists on the current firmware. The
// mobile app's spray-mode/turbo/eco UI is gated by a runtime capability
// check (see useBluetoothStore.supportsCommands) and disabled until the
// firmware adds a writable characteristic. When that happens, set
// BLE_COMMAND_CHAR_UUID below + flip the capability detection in
// lib/bluetooth.ts:connectToDevice. Until then this stays null.
export const BLE_COMMAND_CHAR_UUID: string | null = null;

// Pairing passkey shown by the firmware on the OLED. We don't drive
// pairing programmatically — the OS shows its own native pairing dialog
// and the user enters this number. We surface it in the device scanner
// sheet so users know what to type.
export const BLE_PAIRING_PASSKEY = '123456';

// Device name prefixes to filter during scan. The current firmware
// advertises as exactly "AeChai" but we keep the prototype prefixes for
// backwards compatibility with older test units.
export const BLE_DEVICE_NAME_PREFIXES = ['AeChai'];

// Timeouts
export const BLE_SCAN_TIMEOUT_MS = 15_000;
export const BLE_CONNECT_TIMEOUT_MS = 10_000;

// Reconnection
export const BLE_MAX_RECONNECT_ATTEMPTS = 5;
export const BLE_RECONNECT_BACKOFF_MS = [0, 1000, 2000, 4000, 8000];

// Firmware compact-display scale. The firmware divides raw SPS30 PM
// values by 2500 before sending so they fit nicely on the OLED's narrow
// columns ("PM2.5: 0.234"). We do NOT multiply on the mobile side —
// the dashboard shows the same scaled values the OLED shows so the two
// stay consistent for debugging. The constant is kept here as the
// single source of truth for the scaling, used ONLY for AQI threshold
// translation in the device store (since the standard 12/35.4/55.4 µg/m³
// thresholds need to be divided by the same factor to classify scaled
// values correctly).
export const FIRMWARE_PM_DISPLAY_SCALE = 2500;

// Commands (sent as Base64-encoded strings) — DEFINED but NOT WIRED.
// The current firmware has no write characteristic, so sendCommand()
// will short-circuit before any of these reach the device. Kept here so
// the protocol is documented in one place for whenever the firmware
// adds command support.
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
