import { create } from 'zustand';
import { FIRMWARE_PM_DISPLAY_SCALE } from '@/constants/ble';

export type AqiLevel = 'good' | 'moderate' | 'unhealthy' | 'hazardous';
export type SprayMode = 'auto' | 'turbo' | 'eco' | 'pulse';

interface DeviceState {
  // Sensor readings — both pre-scaled by the firmware (raw µg/m³ / 2500
  // for compact OLED display). The dashboard renders these as-is so the
  // app and the OLED show identical numbers, useful for debugging.
  pm25: number | null;
  pm10: number | null;
  aqiLevel: AqiLevel;
  pm10Level: AqiLevel;
  lastUpdated: string | null;

  // ─── Mist / spray / autoMode ───────────────────────────────────────
  // The current firmware does not broadcast any of these. They're kept
  // in the store so older UI components that import them don't crash,
  // but their values stay null/false forever. Any UI that depends on
  // them is hidden in the dashboard. Once the firmware adds the fields
  // (and exposes a write characteristic), populate from the parser.
  mistRemainingMl: number | null;
  autoMode: boolean;
  sprayMode: SprayMode;
  isMisting: boolean;

  setPm25: (value: number) => void;
  setPm10: (value: number) => void;
  setMistRemaining: (value: number) => void;
  setAutoMode: (value: boolean) => void;
  setSprayMode: (mode: SprayMode) => void;
  setIsMisting: (value: boolean) => void;
  reset: () => void;
}

// Standard 24-hour PM2.5 µg/m³ thresholds (US EPA NowCast simplified):
//   ≤12     good
//   ≤35.4   moderate
//   ≤55.4   unhealthy
//   >55.4   hazardous
//
// The firmware divides raw SPS30 values by FIRMWARE_PM_DISPLAY_SCALE (2500)
// before sending. We classify SCALED values, so we have to divide the
// thresholds by the same factor. Without this, every reading would
// classify as "good" (since scaled values fall in 0–1 range, well below
// the 12 µg/m³ "good" cutoff) and the AQI badge would be useless.
const PM25_GOOD_SCALED = 12 / FIRMWARE_PM_DISPLAY_SCALE;
const PM25_MODERATE_SCALED = 35.4 / FIRMWARE_PM_DISPLAY_SCALE;
const PM25_UNHEALTHY_SCALED = 55.4 / FIRMWARE_PM_DISPLAY_SCALE;

function classifyPm25Scaled(scaledPm25: number): AqiLevel {
  if (scaledPm25 <= PM25_GOOD_SCALED) return 'good';
  if (scaledPm25 <= PM25_MODERATE_SCALED) return 'moderate';
  if (scaledPm25 <= PM25_UNHEALTHY_SCALED) return 'unhealthy';
  return 'hazardous';
}

// PM10 24-hour standard thresholds:
//   ≤54     good
//   ≤154    moderate
//   ≤254    unhealthy
//   >254    hazardous
const PM10_GOOD_SCALED = 54 / FIRMWARE_PM_DISPLAY_SCALE;
const PM10_MODERATE_SCALED = 154 / FIRMWARE_PM_DISPLAY_SCALE;
const PM10_UNHEALTHY_SCALED = 254 / FIRMWARE_PM_DISPLAY_SCALE;

function classifyPm10Scaled(scaledPm10: number): AqiLevel {
  if (scaledPm10 <= PM10_GOOD_SCALED) return 'good';
  if (scaledPm10 <= PM10_MODERATE_SCALED) return 'moderate';
  if (scaledPm10 <= PM10_UNHEALTHY_SCALED) return 'unhealthy';
  return 'hazardous';
}

export const useDeviceStore = create<DeviceState>((set) => ({
  pm25: null,
  pm10: null,
  aqiLevel: 'good',
  pm10Level: 'good',
  lastUpdated: null,
  mistRemainingMl: null,
  autoMode: false,
  sprayMode: 'auto',
  isMisting: false,

  setPm25: (pm25) =>
    set({
      pm25,
      aqiLevel: classifyPm25Scaled(pm25),
      lastUpdated: new Date().toISOString(),
    }),

  setPm10: (pm10) =>
    set({
      pm10,
      pm10Level: classifyPm10Scaled(pm10),
      // We don't bump lastUpdated here because PM10 always arrives in
      // the same notify packet as PM25 — bumping it twice per packet
      // would just be redundant work.
    }),

  // No-op setters kept so legacy callers compile. The firmware doesn't
  // broadcast any of these fields, and the UI that displayed them has
  // been removed. Setting them does nothing.
  setMistRemaining: () => {},
  setAutoMode: () => {},
  setSprayMode: () => {},
  setIsMisting: () => {},

  reset: () =>
    set({
      pm25: null,
      pm10: null,
      aqiLevel: 'good',
      pm10Level: 'good',
      lastUpdated: null,
      mistRemainingMl: null,
      autoMode: false,
      sprayMode: 'auto',
      isMisting: false,
    }),
}));
