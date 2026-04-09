import { create } from 'zustand';
import { FIRMWARE_PM_DISPLAY_SCALE } from '@/constants/ble';

/**
 * Air-quality classification ladder, modeled on the WHO 2021 Global Air
 * Quality Guidelines (Geneva: World Health Organization, 2021). The 6-bucket
 * structure mirrors the WHO Air Quality Guideline (AQG) + four Interim
 * Targets (IT-4 through IT-1) plus a "beyond IT-1" hazardous bucket:
 *
 *   good            → AQG met (recommended target)
 *   fair            → IT-4 (close to target — 2005 WHO AQG level)
 *   moderate        → IT-3
 *   unhealthy       → IT-2
 *   very_unhealthy  → IT-1
 *   hazardous       → above all interim targets
 *
 * Source: WHO global air quality guidelines, Tables 3.6 (PM2.5 24-hour) and
 * 0.1 (executive summary). The 24-hour values are used here because the
 * device sends real-time spot readings — the 24-hour AQG/IT framework is
 * the closest WHO threshold structure for acute "right now" exposure.
 * Annual AQG values (5 µg/m³ for PM2.5) are reserved for the eventual
 * monitor-history screen which can compute true daily/weekly averages.
 */
export type AqiLevel =
  | 'good'
  | 'fair'
  | 'moderate'
  | 'unhealthy'
  | 'very_unhealthy'
  | 'hazardous';

/**
 * Spray-mode enum kept for backward compatibility with the device store
 * shape — the firmware doesn't broadcast or accept spray-mode commands
 * yet, so the field is set to a no-op default and the value is unused
 * by the dashboard.
 */
export type SprayMode = 'auto' | 'turbo' | 'eco' | 'pulse';

interface DeviceState {
  // Sensor readings in µg/m³. The firmware contains a `/2500` divisor
  // that's actually an empirical sensor-output correction (not display
  // compression) — the broadcast value is intended as real µg/m³.
  // See `constants/ble.ts:FIRMWARE_PM_DISPLAY_SCALE` for the full
  // explanation. The dashboard renders these as-is alongside the
  // µg/m³ unit label.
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

// ─── PM2.5 24-hour thresholds (µg/m³) — WHO 2021, Table 3.6 ──────────
//
//   AQG (good)        ≤ 15
//   Interim Target 4  ≤ 25
//   Interim Target 3  ≤ 37.5
//   Interim Target 2  ≤ 50
//   Interim Target 1  ≤ 75
//   above all targets > 75
//
// The dashboard treats the broadcast PM value as raw µg/m³.
// `FIRMWARE_PM_DISPLAY_SCALE` defaults to `1` so the WHO thresholds
// below evaluate at their published µg/m³ values. The
// `threshold / FIRMWARE_PM_DISPLAY_SCALE` pattern is retained as a
// future-proofing seam — see `constants/ble.ts` for the full reasoning
// about the firmware's `/2500` divisor and why we treat the broadcast
// value as µg/m³ rather than trying to undo it.
const PM25_GOOD_SCALED = 15 / FIRMWARE_PM_DISPLAY_SCALE;            // AQG
const PM25_FAIR_SCALED = 25 / FIRMWARE_PM_DISPLAY_SCALE;            // IT-4
const PM25_MODERATE_SCALED = 37.5 / FIRMWARE_PM_DISPLAY_SCALE;      // IT-3
const PM25_UNHEALTHY_SCALED = 50 / FIRMWARE_PM_DISPLAY_SCALE;       // IT-2
const PM25_VERY_UNHEALTHY_SCALED = 75 / FIRMWARE_PM_DISPLAY_SCALE;  // IT-1

function classifyPm25Scaled(scaled: number): AqiLevel {
  if (scaled <= PM25_GOOD_SCALED) return 'good';
  if (scaled <= PM25_FAIR_SCALED) return 'fair';
  if (scaled <= PM25_MODERATE_SCALED) return 'moderate';
  if (scaled <= PM25_UNHEALTHY_SCALED) return 'unhealthy';
  if (scaled <= PM25_VERY_UNHEALTHY_SCALED) return 'very_unhealthy';
  return 'hazardous';
}

// ─── PM10 24-hour thresholds (µg/m³) — WHO 2021, Table 0.1 ───────────
//
//   AQG (good)        ≤ 45
//   Interim Target 4  ≤ 50
//   Interim Target 3  ≤ 75
//   Interim Target 2  ≤ 100
//   Interim Target 1  ≤ 150
//   above all targets > 150
const PM10_GOOD_SCALED = 45 / FIRMWARE_PM_DISPLAY_SCALE;
const PM10_FAIR_SCALED = 50 / FIRMWARE_PM_DISPLAY_SCALE;
const PM10_MODERATE_SCALED = 75 / FIRMWARE_PM_DISPLAY_SCALE;
const PM10_UNHEALTHY_SCALED = 100 / FIRMWARE_PM_DISPLAY_SCALE;
const PM10_VERY_UNHEALTHY_SCALED = 150 / FIRMWARE_PM_DISPLAY_SCALE;

function classifyPm10Scaled(scaled: number): AqiLevel {
  if (scaled <= PM10_GOOD_SCALED) return 'good';
  if (scaled <= PM10_FAIR_SCALED) return 'fair';
  if (scaled <= PM10_MODERATE_SCALED) return 'moderate';
  if (scaled <= PM10_UNHEALTHY_SCALED) return 'unhealthy';
  if (scaled <= PM10_VERY_UNHEALTHY_SCALED) return 'very_unhealthy';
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
