import { useRef, useEffect, useCallback } from 'react';
import { globalSpectrumBuffer } from '@/utils/SpectrumRingBuffer';
import { useSpectrumStore } from '@/store/spectrumStore';
import { useShallow } from 'zustand/react/shallow';

interface SpectrumCanvasProps {
  maxFreq?: number;
  barCount?: number;
  maxAmplitude?: number;
}

export default function SpectrumCanvas({
  maxFreq = 3000,
  barCount = 128,
  maxAmplitude = 100,
}: SpectrumCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const amplitudeData = useRef<Float64Array>(new Float64Array(barCount));
  const displayedAmplitudes = useRef<Float64Array>(new Float64Array(barCount));
  const flashPhase = useRef(0);

  const { alertLevel, relayTripped } = useSpectrumStore(
    useShallow((s) => ({
      alertLevel: s.status.alertLevel,
      relayTripped: s.status.relayTripped,
    }))
  );

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    if (canvas.width !== width * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
    }

    globalSpectrumBuffer.readLatest(amplitudeData.current);

    const isDanger = alertLevel === 3 || relayTripped;
    const isWarning = alertLevel === 2;

    if (isDanger) {
      flashPhase.current += 0.15;
      const flash = (Math.sin(flashPhase.current) + 1) / 2;
      const r = Math.round(127 + flash * 128);
      ctx.fillStyle = `rgb(${r}, 20, 20)`;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = `rgba(255, 200, 200, ${0.15 + flash * 0.15})`;
      ctx.lineWidth = 4 + flash * 4;
      ctx.strokeRect(2, 2, width - 4, height - 4);
      ctx.lineWidth = 1;

      if (flash > 0.5) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.font = 'bold 28px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ DANGER ⚠', width / 2, height / 2 - 20);
        ctx.font = 'bold 18px ui-monospace, monospace';
        ctx.fillText('RELAY TRIPPED - POWER OFF', width / 2, height / 2 + 15);
        ctx.textAlign = 'left';
      }
    } else if (isWarning) {
      flashPhase.current += 0.08;
      const flash = (Math.sin(flashPhase.current) + 1) / 2;
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, `rgb(${Math.round(60 + flash * 40)}, ${Math.round(30 + flash * 20)}, 20)`);
      bg.addColorStop(1, `rgb(${Math.round(80 + flash * 40)}, ${Math.round(40 + flash * 20)}, 20)`);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
    } else {
      flashPhase.current = 0;
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#1e293b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
    }

    const gridAlpha = isDanger ? 0.15 : 0.08;
    ctx.strokeStyle = `rgba(148, 163, 184, ${gridAlpha})`;
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = (height / 5) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = `rgba(148, 163, 184, ${isDanger ? 0.2 : 0.12})`;
    for (let i = 1; i < 10; i++) {
      const x = (width / 10) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    const barWidth = (width - 40) / barCount;
    const gap = Math.max(1, barWidth * 0.15);
    const actualBarWidth = barWidth - gap;

    for (let i = 0; i < barCount; i++) {
      const targetAmp = amplitudeData.current[i] || 0;
      const currentAmp = displayedAmplitudes.current[i] || 0;
      const easedAmp = currentAmp + (targetAmp - currentAmp) * 0.25;
      displayedAmplitudes.current[i] = easedAmp;

      const normalized = Math.min(easedAmp / maxAmplitude, 1);
      const barHeight = normalized * (height - 60);

      const x = 20 + i * barWidth;
      const y = height - 30 - barHeight;

      let color: string;
      if (isDanger) {
        color = `rgb(${Math.round(200 + Math.random() * 55)}, 200, 200)`;
      } else {
        const ratio = i / barCount;
        const r = Math.round(14 + ratio * 241);
        const g = Math.round(165 + ratio * (158 - 165));
        const b = Math.round(233 + ratio * (11 - 233));
        color = `rgb(${r}, ${g}, ${b})`;
      }

      const grad = ctx.createLinearGradient(0, y, 0, height - 30);
      if (isDanger) {
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(255, 100, 100, 0.3)');
      } else {
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(14, 165, 233, 0.2)');
      }
      ctx.fillStyle = grad;

      const radius = Math.min(actualBarWidth / 2, 3);
      ctx.beginPath();
      ctx.moveTo(x, y + radius);
      ctx.lineTo(x, height - 30);
      ctx.lineTo(x + actualBarWidth, height - 30);
      ctx.lineTo(x + actualBarWidth, y + radius);
      ctx.quadraticCurveTo(x + actualBarWidth / 2, y - 2, x, y + radius);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.globalAlpha = 0.4;
      ctx.fillRect(x, height - 30, actualBarWidth, 3);
      ctx.globalAlpha = 1;
    }

    const labelColor = isDanger ? 'rgba(255, 220, 220, 0.8)' : 'rgba(148, 163, 184, 0.6)';
    ctx.fillStyle = labelColor;
    ctx.font = '11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i <= 10; i++) {
      const freq = (i * maxFreq) / 10;
      const x = 20 + (i * (width - 40)) / 10;
      ctx.fillText(`${freq}`, x, height - 10);
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const amp = ((4 - i) * maxAmplitude) / 4;
      const y = 30 + (i * (height - 60)) / 4;
      ctx.fillText(`${amp.toFixed(0)}`, 18, y);
    }
    ctx.textBaseline = 'alphabetic';

    const accentColor = isDanger ? 'rgba(255, 200, 200, 0.95)' : 'rgba(14, 165, 233, 0.9)';
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('Frequency (Hz)', width - 80, height - 10);

    ctx.save();
    ctx.translate(15, 12);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Amplitude (A)', 0, 0);
    ctx.restore();

    animationRef.current = requestAnimationFrame(draw);
  }, [barCount, maxAmplitude, maxFreq, alertLevel, relayTripped]);

  useEffect(() => {
    animationRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animationRef.current);
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full rounded-lg"
      style={{ display: 'block' }}
    />
  );
}