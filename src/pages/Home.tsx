import { useSpectrumWebSocket } from '@/hooks/useSpectrumWebSocket';
import SpectrumCanvas from '@/components/SpectrumCanvas';
import HarmonicList from '@/components/HarmonicList';
import StatusPanel from '@/components/StatusPanel';
import { Cpu, Waves, Activity } from 'lucide-react';

const WS_URL = 'ws://localhost:18080/ws';

export default function Home() {
  useSpectrumWebSocket(WS_URL);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500 to-cyan-700 flex items-center justify-center">
              <Waves className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                洗车设备故障预警系统
              </h1>
              <p className="text-xs text-slate-500 font-mono">
                Car Wash Equipment Fault Warning System
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
              <span>高压水泵 #01</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span>60 Hz 实时采样</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 p-6">
        <div className="max-w-7xl mx-auto h-full">
          <div className="grid grid-cols-12 gap-6 h-[calc(100vh-140px)]">
            <div className="col-span-3 space-y-4">
              <div className="bg-slate-900/80 rounded-xl p-4 border border-slate-800">
                <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-cyan-400" />
                  设备状态
                </h2>
                <StatusPanel />
              </div>

              <div className="bg-slate-900/80 rounded-xl p-4 border border-slate-800">
                <h2 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
                  <Waves className="w-4 h-4 text-cyan-400" />
                  谐波成分分析
                </h2>
                <HarmonicList />
              </div>

              <div className="bg-slate-900/80 rounded-xl p-4 border border-slate-800">
                <h2 className="text-sm font-semibold text-slate-300 mb-2">
                  诊断说明
                </h2>
                <div className="text-xs text-slate-500 leading-relaxed space-y-2">
                  <p>
                    <span className="text-cyan-400">基波 (50Hz)</span>
                    ：电机正常运行的工作频率
                  </p>
                  <p>
                    <span className="text-amber-400">3/5/7 次谐波</span>
                    ：谐波占比升高可能表明电机老化或轴承磨损
                  </p>
                  <p>
                    <span className="text-slate-400">THD &gt; 30%</span>
                    ：建议安排设备检修
                  </p>
                </div>
              </div>
            </div>

            <div className="col-span-9 bg-slate-900/80 rounded-xl border border-slate-800 overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                  <Waves className="w-4 h-4 text-cyan-400" />
                  高频频谱分析
                </h2>
                <div className="flex items-center gap-3 text-xs text-slate-500 font-mono">
                  <span>FFT Size: 256</span>
                  <span className="text-slate-700">|</span>
                  <span>Sample Rate: 6000 Hz</span>
                </div>
              </div>
              <div className="flex-1 p-3">
                <SpectrumCanvas maxFreq={3000} barCount={128} />
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-800 bg-slate-900/50 py-2">
        <div className="max-w-7xl mx-auto px-6 text-xs text-slate-600 font-mono flex items-center justify-between">
          <span>FFT 实时频谱监控 · 傅里叶变换谐波分析</span>
          <span>C++ Crow Backend + React Canvas Frontend</span>
        </div>
      </footer>
    </div>
  );
}