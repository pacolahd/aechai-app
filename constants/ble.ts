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

// Firmware-side unit divisor for PM values.
//
// The firmware contains the line `s_mc2p5 = mc2p5 / 2500.0f;` which at
// first glance looks like "compact-display compression". An earlier
// version of this app interpreted it that way and divided the WHO
// thresholds by the same 2500 to compensate. That was wrong.
//
// The /2500 is actually an empirical sensor-output correction the
// firmware author added because the SPS30 driver in their build
// returns raw values around 30,000× the expected µg/m³ scale (likely
// due to a unit mismatch in the SensirionUartSps30 library configured
// for that specific board). After the divisor, the broadcast value is
// in REAL µg/m³ — `PM25:12.000` means "12 µg/m³", and the OLED's
// "PM2.5: 12.00" rendering also reads as µg/m³.
//
// Confirming evidence: the user observed a dashboard reading of `12`
// being misclassified as Hazardous (with the old scaled-threshold
// logic). The only physically plausible interpretation is that the
// broadcast value is µg/m³ and our classifier was applying the wrong
// thresholds. A reading of 12 µg/m³ should classify as Good per WHO
// (24-hour AQG = 15).
//
// Mobile-side fix: this constant is now `1` (no-op divisor). The WHO
// thresholds in `stores/device.store.ts` evaluate at their published
// µg/m³ values directly. We keep the constant + the
// `threshold / FIRMWARE_PM_DISPLAY_SCALE` pattern in the store so
// that if the firmware EVER changes its broadcast unit (e.g. removes
// the /2500 because they fix the library, or starts sending in a
// different scale), only this number needs updating.
export const FIRMWARE_PM_DISPLAY_SCALE = 1;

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
