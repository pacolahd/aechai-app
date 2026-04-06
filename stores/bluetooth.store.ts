import { create } from 'zustand';

export type AdapterState =
  | 'unknown'
  | 'on'
  | 'off'
  | 'unauthorized'
  | 'unsupported'
  | 'resetting';

export type ConnectionStatus =
  | 'disconnected'
  | 'scanning'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface ScannedDevice {
  id: string;
  name: string;
  rssi: number;
}

interface BluetoothState {
  adapterState: AdapterState;
  status: ConnectionStatus;
  device: { id: string; name: string } | null;
  error: string | null;
  scannedDevices: ScannedDevice[];
  lastDeviceId: string | null;
  isUserDisconnect: boolean;

  setAdapterState: (state: AdapterState) => void;
  setStatus: (status: ConnectionStatus) => void;
  setDevice: (device: { id: string; name: string } | null) => void;
  setError: (error: string | null) => void;
  addScannedDevice: (device: ScannedDevice) => void;
  clearScannedDevices: () => void;
  setLastDeviceId: (id: string | null) => void;
  setIsUserDisconnect: (value: boolean) => void;
  reset: () => void;
}

export const useBluetoothStore = create<BluetoothState>((set) => ({
  adapterState: 'unknown',
  status: 'disconnected',
  device: null,
  error: null,
  scannedDevices: [],
  lastDeviceId: null,
  isUserDisconnect: false,

  setAdapterState: (adapterState) => set({ adapterState }),
  setStatus: (status) => set({ status }),
  setDevice: (device) => set({ device }),
  setError: (error) => set({ error }),
  addScannedDevice: (device) =>
    set((state) => {
      const existing = state.scannedDevices.findIndex((d) => d.id === device.id);
      if (existing >= 0) {
        const updated = [...state.scannedDevices];
        updated[existing] = device;
        return { scannedDevices: updated };
      }
      return { scannedDevices: [...state.scannedDevices, device] };
    }),
  clearScannedDevices: () => set({ scannedDevices: [] }),
  setLastDeviceId: (lastDeviceId) => set({ lastDeviceId }),
  setIsUserDisconnect: (isUserDisconnect) => set({ isUserDisconnect }),
  reset: () =>
    set({
      status: 'disconnected',
      device: null,
      error: null,
      scannedDevices: [],
      isUserDisconnect: false,
    }),
}));
