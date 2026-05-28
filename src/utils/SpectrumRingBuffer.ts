import type { Harmonic } from '@/types';

export class SpectrumRingBuffer {
  private amplitudeBuffer: Float64Array;
  private frequencyBuffer: Float64Array;
  private bufferSize: number;
  private spectrumSize: number;
  private writeIndex: number;
  private readIndex: number;
  private count: number;
  private latestHarmonics: Harmonic[];
  private latestTimestamp: number;

  constructor(spectrumSize: number = 128, bufferSize: number = 120) {
    this.spectrumSize = spectrumSize;
    this.bufferSize = bufferSize;
    this.amplitudeBuffer = new Float64Array(bufferSize * spectrumSize);
    this.frequencyBuffer = new Float64Array(bufferSize * spectrumSize);
    this.writeIndex = 0;
    this.readIndex = 0;
    this.count = 0;
    this.latestHarmonics = [];
    this.latestTimestamp = 0;
  }

  write(
    frequencies: number[],
    amplitudes: number[],
    harmonics: Harmonic[],
    timestamp: number
  ): void {
    const offset = this.writeIndex * this.spectrumSize;

    for (let i = 0; i < this.spectrumSize && i < frequencies.length; i++) {
      this.frequencyBuffer[offset + i] = frequencies[i];
      this.amplitudeBuffer[offset + i] = amplitudes[i];
    }

    this.latestHarmonics = harmonics;
    this.latestTimestamp = timestamp;

    this.writeIndex = (this.writeIndex + 1) % this.bufferSize;

    if (this.count < this.bufferSize) {
      this.count++;
    } else {
      this.readIndex = (this.readIndex + 1) % this.bufferSize;
    }
  }

  readLatest(target: Float64Array): boolean {
    if (this.count === 0) return false;

    const latestIdx = (this.writeIndex - 1 + this.bufferSize) % this.bufferSize;
    const offset = latestIdx * this.spectrumSize;

    for (let i = 0; i < this.spectrumSize && i < target.length; i++) {
      target[i] = this.amplitudeBuffer[offset + i];
    }

    return true;
  }

  readFrequencies(target: Float64Array): boolean {
    if (this.count === 0) return false;

    const latestIdx = (this.writeIndex - 1 + this.bufferSize) % this.bufferSize;
    const offset = latestIdx * this.spectrumSize;

    for (let i = 0; i < this.spectrumSize && i < target.length; i++) {
      target[i] = this.frequencyBuffer[offset + i];
    }

    return true;
  }

  getLatestHarmonics(): Harmonic[] {
    return this.latestHarmonics;
  }

  getLatestTimestamp(): number {
    return this.latestTimestamp;
  }

  getCount(): number {
    return this.count;
  }

  clear(): void {
    this.writeIndex = 0;
    this.readIndex = 0;
    this.count = 0;
    this.latestHarmonics = [];
    this.latestTimestamp = 0;
  }
}

export const globalSpectrumBuffer = new SpectrumRingBuffer(128, 60);