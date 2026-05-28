import { useSpectrumStore } from '@/store/spectrumStore';
import { useShallow } from 'zustand/react/shallow';
import {
  Activity,
  Wifi,
  WifiOff,
  AlertTriangle,
  AlertCircle,
  Gauge,
  Zap,
  ZapOff,
  Power,
} from 'lucide-react';

export default function StatusPanel() {
  const {
    connected,
    dataRate,
    frameCount,
    lastUpdate,
    alertLevel,
    relayTripped,
    alertMessage,
    surgeRatio,
  } = useSpectrumStore(useShallow((s) => s.status));

  const formatTime = (ts: number) => {
    if (!ts) return '--';
    const date = new Date(ts);
    return date.toLocaleTimeString('zh-CN', { hour12: false });
  };

  const getAlertColor = () => {
    switch (alertLevel) {
      case 3:
        return 'text-red-400 bg-red-400/10 border-red-400/30';
      case 2:
        return 'text-amber-400 bg-amber-400/10 border-amber-400/30';
      case 1:
        return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30';
      default:
        return 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30';
    }
  };

  const getAlertText = () => {
    switch (alertLevel) {
      case 3:
        return '危险！';
      case 2:
        return '严重';
      case 1:
        return '警告';
      default:
        return '运行正常';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {connected ? (
            <Wifi className="w-4 h-4 text-cyan-400 animate-pulse" />
          ) : (
            <WifiOff className="w-4 h-4 text-slate-500" />
          )}
          <span
            className={`text-xs font-mono ${
              connected ? 'text-cyan-400' : 'text-slate-500'
            }`}
          >
            {connected ? '已连接' : '连接中...'}
          </span>
        </div>
        <div
          className={`px-2 py-0.5 rounded border text-xs font-mono ${getAlertColor()}`}
        >
          {getAlertText()}
        </div>
      </div>

      {relayTripped && (
        <div className="bg-red-950/80 border-2 border-red-500 rounded-lg p-3 animate-pulse">
          <div className="flex items-center gap-2 text-red-400">
            <Power className="w-5 h-5" />
            <span className="font-bold text-sm">继电器已断开</span>
          </div>
          <div className="text-xs text-red-300 mt-1 font-mono">
            变频器电源已切断
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-1">
            <Activity className="w-3 h-3" />
            <span>数据速率</span>
          </div>
          <div className="text-xl font-mono font-bold text-cyan-400">
            {dataRate}
            <span className="text-xs text-slate-500 ml-1">fps</span>
          </div>
        </div>

        <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-1">
            <Gauge className="w-3 h-3" />
            <span>累计帧</span>
          </div>
          <div className="text-xl font-mono font-bold text-slate-300">
            {frameCount.toLocaleString()}
          </div>
        </div>
      </div>

      {surgeRatio > 1.5 && (
        <div
          className={`rounded-lg p-3 border ${
            alertLevel === 3
              ? 'bg-red-950/50 border-red-500/50'
              : 'bg-amber-950/50 border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Zap className="w-3 h-3 text-amber-400" />
              <span>3次谐波突变</span>
            </div>
            <span
              className={`font-mono font-bold text-sm ${
                alertLevel === 3 ? 'text-red-400' : 'text-amber-400'
              }`}
            >
              ×{surgeRatio.toFixed(1)}
            </span>
          </div>
          <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                alertLevel === 3
                  ? 'bg-gradient-to-r from-red-600 to-red-400'
                  : 'bg-gradient-to-r from-amber-600 to-amber-400'
              }`}
              style={{
                width: `${Math.min((surgeRatio / 8) * 100, 100)}%`,
              }}
            />
          </div>
          <div className="text-[10px] text-slate-500 mt-1 font-mono">
            阈值: ×3.0
          </div>
        </div>
      )}

      <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
        <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-1">
          <Activity className="w-3 h-3" />
          <span>最后更新</span>
        </div>
        <div className="text-sm font-mono text-slate-300">
          {formatTime(lastUpdate)}
        </div>
      </div>

      {alertMessage && alertLevel >= 2 && (
        <div
          className={`rounded-lg p-3 border flex items-start gap-2 ${
            alertLevel === 3
              ? 'bg-red-950/70 border-red-500/50'
              : 'bg-amber-950/50 border-amber-500/50'
          }`}
        >
          {alertLevel === 3 ? (
            <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
          )}
          <div className="text-xs text-slate-300 leading-relaxed">
            {alertMessage}
          </div>
        </div>
      )}

      {!relayTripped && alertLevel < 2 && (
        <div className="flex items-center gap-2 text-xs text-emerald-400">
          <Zap className="w-3.5 h-3.5" />
          <span className="font-mono">继电器: 正常导通</span>
        </div>
      )}

      {relayTripped && (
        <div className="flex items-center gap-2 text-xs text-red-400">
          <ZapOff className="w-3.5 h-3.5" />
          <span className="font-mono">继电器: 紧急断开</span>
        </div>
      )}
    </div>
  );
}