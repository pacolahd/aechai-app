import { create } from 'zustand';

export type AqiLevel = 'good' | 'moderate' | 'unhealthy' | 'hazardous';
export type SprayMode = 'auto' | 'turbo' | 'eco' | 'pulse';

interface DeviceState {
  pm25: number | null;
  aqiLevel: AqiLevel;
  mistRemainingMl: number | null;
  autoMode: boolean;
  sprayMode: SprayMode;
  isMisting: boolean;
  lastUpdated: string | null;

  setPm25: (value: number) => void;
  setMistRemaining: (value: number) => void;
  setAutoMode: (value: boolean) => void;
  setSprayMode: (mode: SprayMode) => void;
  setIsMisting: (value: boolean) => void;
  reset: () => void;
}

function classifyAqi(pm25: number): AqiLevel {
  if (pm25 <= 12) return 'good';
  if (pm25 <= 35.4) return 'moderate';
  if (pm25 <= 55.4) return 'unhealthy';
  return 'hazardous';
}

export const useDeviceStore = create<DeviceState>((set) => ({
  pm25: null,
  aqiLevel: 'good',
  mistRemainingMl: null,
  autoMode: false,
  sprayMode: 'auto',
  isMisting: false,
  lastUpdated: null,

  setPm25: (pm25) =>
    set({
      pm25,
      aqiLevel: classifyAqi(pm25),
      lastUpdated: new Date().toISOString(),
    }),

  setMistRemaining: (mistRemainingMl) => set({ mistRemainingMl }),
  setAutoMode: (autoMode) => set({ autoMode }),
  setSprayMode: (sprayMode) => set({ sprayMode }),
  setIsMisting: (isMisting) => set({ isMisting }),

  reset: () =>
    set({
      pm25: null,
      aqiLevel: 'good',
      mistRemainingMl: null,
      autoMode: false,
      sprayMode: 'auto',
      isMisting: false,
      lastUpdated: null,
    }),
}));
