import { useEffect, useRef, useCallback } from 'react';
import { globalSpectrumBuffer } from '@/utils/SpectrumRingBuffer';
import { useSpectrumStore } from '@/store/spectrumStore';
import type { AlertEvent } from '@/types';

export function useSpectrumWebSocket(url: string) {
  const wsRef = useRef<WebSocket | null>(null);
  const frameCountRef = useRef(0);
  const lastRateTimeRef = useRef(Date.now());
  const harmonicUpdateTimerRef = useRef<number>(0);
  const setStatus = useSpectrumStore((s) => s.setStatus);
  const setHarmonics = useSpectrumStore((s) => s.setHarmonics);
  const setAlert = useSpectrumStore((s) => s.setAlert);

  const connect = useCallback(() => {
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus({ connected: true });
      frameCountRef.current = 0;
      lastRateTimeRef.current = Date.now();

      const msg = {
        type: 'subscribe',
        sampleRate: 6000,
        fftSize: 256,
      };
      ws.send(JSON.stringify(msg));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.type === 'alert') {
          const alert = data as AlertEvent;
          setAlert(
            alert.level,
            alert.message,
            alert.relayTripped,
            alert.surgeRatio
          );
          return;
        }

        if (data.type === 'spectrum') {
          globalSpectrumBuffer.write(
            data.frequencies,
            data.amplitudes,
            data.harmonics,
            data.timestamp
          );

          if (data.alertLevel !== undefined && data.alertLevel > 0) {
            setStatus({
              alertLevel: data.alertLevel,
              relayTripped: data.relayTripped,
            });
          }

          frameCountRef.current++;

          const now = Date.now();
          const elapsed = now - lastRateTimeRef.current;

          if (elapsed >= 500) {
            const rate = Math.round((frameCountRef.current * 1000) / elapsed);
            setStatus({
              dataRate: rate,
              frameCount: frameCountRef.current,
              lastUpdate: now,
            });
            frameCountRef.current = 0;
            lastRateTimeRef.current = now;
          }

          const now2 = Date.now();
          if (now2 - harmonicUpdateTimerRef.current >= 100) {
            setHarmonics(globalSpectrumBuffer.getLatestHarmonics());
            harmonicUpdateTimerRef.current = now2;
          }
        }
      } catch (e) {
        // Silently ignore parse errors for high-frequency data
      }
    };

    ws.onclose = () => {
      setStatus({ connected: false, dataRate: 0 });
      setTimeout(connect, 3000);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [url, setStatus, setHarmonics, setAlert]);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [connect]);
}