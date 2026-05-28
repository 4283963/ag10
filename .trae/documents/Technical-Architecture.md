## 1. 架构设计

```mermaid
flowchart TD
    "变频器（60Hz 电流波形）" -- "TCP/网口" --> "C++ Crow WebSocket 服务器"
    "C++ Crow WebSocket 服务器" -- "原始采样数据" --> "FFT 物理模块"
    "FFT 物理模块" -- "频谱 + 谐波" --> "C++ Crow WebSocket 服务器"
    "C++ Crow WebSocket 服务器" -- "JSON over WS" --> "React Canvas 前端"
    "C++ Crow WebSocket 服务器" -- "HTTP 静态服务" --> "React 前端资源"
```

## 2. 技术说明
- 前端：React@18 + TypeScript + Vite + TailwindCSS + zustand
- 前端可视化：原生 Canvas 2D API 绘制频谱柱状图
- 后端：C++17 + Crow 框架（header-only HTTP + WebSocket）
- 数学库：自研 FFT（Cooley-Tukey 基2 时域抽取算法）
- 通信：WebSocket 双工通道（二进制裸数据入 → JSON 结果出）
- 构建：前端 Vite + 后端 CMake

## 3. 路由定义
| 路由 | 用途 |
|------|------|
| `/` | 实时监控主页 |
| `/ws` | WebSocket 端点，接收裸数据并推送频谱 |

## 4. API 定义（WebSocket 消息格式）

### 后端 → 前端（频谱结果推送）
```json
{
  "type": "spectrum",
  "timestamp": 1716700000000,
  "frequencies": [0, 50, 100, 150, 200, ...],
  "amplitudes":  [12.3, 45.2, 8.1, 15.7, 3.2, ...],
  "harmonics": [
    {"order": 1, "freq": 50,  "amplitude": 45.2, "ratio": 100.0},
    {"order": 3, "freq": 150, "amplitude": 15.7, "ratio": 34.7},
    {"order": 5, "freq": 250, "amplitude": 3.2,  "ratio": 7.1},
    {"order": 7, "freq": 350, "amplitude": 1.8,  "ratio": 4.0}
  ]
}
```

### 前端 → 后端（订阅/控制）
```json
{"type": "subscribe", "sampleRate": 6000, "fftSize": 256}
```

## 5. 数据流架构
- 变频器 → 原始波形（60 帧/秒，每帧 N 点采样）→ C++ WebSocket 入站
- C++ FFT 模块 → 计算频率幅值、识别谐波
- C++ WebSocket 出站 → 每秒 60 次 JSON 推送
- 前端 Canvas 60fps 重绘频谱柱状图

## 6. 数据模型

### 6.1 FFT 输入
| 字段 | 类型 | 说明 |
|------|------|------|
| samples | double[] | 电流时域采样值 |
| sampleRate | int | 采样频率（Hz） |

### 6.2 FFT 输出
| 字段 | 类型 | 说明 |
|------|------|------|
| frequencies | double[] | 频率数组 |
| magnitudes | double[] | 各频率幅值 |
| harmonics | Harmonic[] | 谐波信息 |

### 6.3 Harmonic 结构
| 字段 | 类型 | 说明 |
|------|------|------|
| order | int | 谐波次数 |
| freq | double | 频率（Hz） |
| amplitude | double | 幅值 |
| ratio | double | 相对基波百分比 |