import { create } from 'zustand';
import type { Harmonic, DeviceStatus, AlertLevel } from '@/types';

interface SpectrumState {
  harmonics: Harmonic[];
  status: DeviceStatus;
  maxAmplitude: number;
  setHarmonics: (h: Harmonic[]) => void;
  setStatus: (status: Partial<DeviceStatus>) => void;
  setMaxAmplitude: (val: number) => void;
  setAlert: (level: AlertLevel, message: string, relayTripped: boolean, surgeRatio: number) => void;
  clearAlert: () => void;
}

export const useSpectrumStore = create<SpectrumState>((set) => ({
  harmonics: [],
  status: {
    connected: false,
    dataRate: 0,
    frameCount: 0,
    lastUpdate: 0,
    alertLevel: 0,
    relayTripped: false,
    alertMessage: '',
    surgeRatio: 1.0,
  },
  maxAmplitude: 100,
  setHarmonics: (h) => set({ harmonics: h }),
  setStatus: (partial) =>
    set((state) => ({ status: { ...state.status, ...partial } })),
  setMaxAmplitude: (val) => set({ maxAmplitude: val }),
  setAlert: (level, message, relayTripped, surgeRatio) =>
    set((state) => ({
      status: {
        ...state.status,
        alertLevel: level,
        alertMessage: message,
        relayTripped,
        surgeRatio,
      },
    })),
  clearAlert: () =>
    set((state) => ({
      status: {
        ...state.status,
        alertLevel: 0,
        alertMessage: '',
        relayTripped: false,
        surgeRatio: 1.0,
      },
    })),
}));