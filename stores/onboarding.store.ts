import { create } from 'zustand';

export type HealthCondition = 'asthma' | 'copd' | 'lung_cancer' | 'tuberculosis' | 'other';

interface OnboardingState {
  fullName: string;
  healthCondition: HealthCondition | null;
  deviceConnected: boolean;
  deviceName: string | null;
  deviceBleId: string | null;
  locationAllowed: boolean;
  locationAddress: string | null;

  setFullName: (name: string) => void;
  setHealthCondition: (condition: HealthCondition) => void;
  setDeviceConnected: (connected: boolean, name?: string, bleId?: string) => void;
  setLocationAllowed: (allowed: boolean, address?: string | null) => void;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  fullName: '',
  healthCondition: null,
  deviceConnected: false,
  deviceName: null,
  deviceBleId: null,
  locationAllowed: false,
  locationAddress: null,

  setFullName: (fullName) => set({ fullName }),
  setHealthCondition: (healthCondition) => set({ healthCondition }),
  setDeviceConnected: (deviceConnected, deviceName, deviceBleId) =>
    set({ deviceConnected, deviceName: deviceName ?? null, deviceBleId: deviceBleId ?? null }),
  setLocationAllowed: (locationAllowed, locationAddress = null) =>
    set({ locationAllowed, locationAddress }),
  reset: () =>
    set({
      fullName: '',
      healthCondition: null,
      deviceConnected: false,
      deviceName: null,
      deviceBleId: null,
      locationAllowed: false,
      locationAddress: null,
    }),
}));
