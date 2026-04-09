import { create } from 'zustand';

interface OnboardingState {
  fullName: string;
  deviceConnected: boolean;
  deviceName: string | null;
  deviceBleId: string | null;
  locationAllowed: boolean;
  locationAddress: string | null;

  setFullName: (name: string) => void;
  setDeviceConnected: (connected: boolean, name?: string, bleId?: string) => void;
  setLocationAllowed: (allowed: boolean, address?: string | null) => void;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  fullName: '',
  deviceConnected: false,
  deviceName: null,
  deviceBleId: null,
  locationAllowed: false,
  locationAddress: null,

  setFullName: (fullName) => set({ fullName }),
  setDeviceConnected: (deviceConnected, deviceName, deviceBleId) =>
    set({ deviceConnected, deviceName: deviceName ?? null, deviceBleId: deviceBleId ?? null }),
  setLocationAllowed: (locationAllowed, locationAddress = null) =>
    set({ locationAllowed, locationAddress }),
  reset: () =>
    set({
      fullName: '',
      deviceConnected: false,
      deviceName: null,
      deviceBleId: null,
      locationAllowed: false,
      locationAddress: null,
    }),
}));
