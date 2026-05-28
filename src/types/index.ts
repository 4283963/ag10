export interface Harmonic {
  order: number;
  freq: number;
  amplitude: number;
  ratio: number;
}

export type AlertLevel = 0 | 1 | 2 | 3;

export interface AlertEvent {
  type: string;
  level: AlertLevel;
  relayTripped: boolean;
  message: string;
  harmonic3Amplitude: number;
  baselineAmplitude: number;
  surgeRatio: number;
  timestamp: number;
}

export interface SpectrumFrame {
  timestamp: number;
  frequencies: Float64Array;
  amplitudes: Float64Array;
  harmonics: Harmonic[];
  alertLevel: AlertLevel;
  relayTripped: boolean;
}

export interface DeviceStatus {
  connected: boolean;
  dataRate: number;
  frameCount: number;
  lastUpdate: number;
  alertLevel: AlertLevel;
  relayTripped: boolean;
  alertMessage: string;
  surgeRatio: number;
}