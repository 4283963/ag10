import { useSpectrumStore } from '@/store/spectrumStore';
import { useShallow } from 'zustand/react/shallow';

export default function HarmonicList() {
  const harmonics = useSpectrumStore(useShallow((s) => s.harmonics));

  if (harmonics.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 text-sm">
        等待数据...
      </div>
    );
  }

  const maxRatio = Math.max(...harmonics.map((h) => h.ratio), 1);

  return (
    <div className="space-y-3">
      {harmonics.map((h) => {
        const isHigh = h.ratio > 30;
        const ratioPct = (h.ratio / maxRatio) * 100;
        return (
          <div key={h.order} className="group">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-mono text-slate-400">
                {h.order === 1 ? '基波' : `${h.order} 次谐波`}
              </span>
              <span
                className={`text-xs font-mono font-bold ${
                  isHigh ? 'text-amber-400' : 'text-cyan-400'
                }`}
              >
                {h.ratio.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-100 ${
                  isHigh
                    ? 'bg-gradient-to-r from-amber-600 to-amber-400'
                    : 'bg-gradient-to-r from-cyan-600 to-cyan-400'
                }`}
                style={{ width: `${Math.min(ratioPct, 100)}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-0.5 text-[10px] text-slate-500 font-mono">
              <span>{h.freq.toFixed(0)} Hz</span>
              <span>{h.amplitude.toFixed(2)} A</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}