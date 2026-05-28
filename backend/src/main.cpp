#define CROW_ENABLE_SSL 0
#include "crow_all.h"

#include "FFT.h"
#include <iostream>
#include <vector>
#include <string>
#include <chrono>
#include <thread>
#include <atomic>
#include <mutex>
#include <deque>
#include <random>

struct ServerState {
    std::atomic<int> sampleRate{6000};
    std::atomic<int> fftSize{256};
    std::atomic<int64_t> frameCount{0};
    std::atomic<double> fundamentalFreq{50.0};
    std::atomic<bool> relayTripped{false};
    std::atomic<bool> simulateFault{false};
    std::atomic<double> surgeMultiplier{1.0};
};

ServerState g_state;
std::mutex g_connectionsMutex;
std::deque<crow::websocket::connection*> g_clients;
physics::HarmonicSurgeDetector g_surgeDetector(500, 3.0, 0.005);
std::atomic<bool> g_dangerBroadcasted{false};
std::atomic<int64_t> g_dangerTimestamp{0};

void triggerRelayTrip() {
    g_state.relayTripped = true;
    std::cout << "\n" << std::string(80, '=') << std::endl;
    std::cout << "  !!! EMERGENCY RELAY TRIPPED !!!" << std::endl;
    std::cout << "  Inverter power disconnected to prevent motor damage" << std::endl;
    std::cout << "  Reason: 3rd harmonic surge detected (inlet blockage suspected)" << std::endl;
    std::cout << std::string(80, '=') << "\n" << std::endl;
}

std::string alertToJson(
    const physics::FFT::AlertEvent& alert,
    bool relayTripped
) {
    int level = static_cast<int>(alert.level);
    std::string json = "{";
    json += "\"type\":\"alert\",";
    json += "\"level\":" + std::to_string(level) + ",";
    json += "\"relayTripped\":" + std::string(relayTripped ? "true" : "false") + ",";
    json += "\"message\":\"" + alert.message + "\",";
    char buf[128];
    snprintf(buf, sizeof(buf),
        "\"harmonic3Amplitude\":%.6f,"
        "\"baselineAmplitude\":%.6f,"
        "\"surgeRatio\":%.4f,",
        alert.harmonic3Amplitude * 50.0,
        alert.baselineAmplitude * 50.0,
        alert.surgeRatio);
    json += buf;
    json += "\"timestamp\":" + std::to_string(alert.timestamp);
    json += "}";
    return json;
}

std::vector<double> generateWaveform(
    int sampleRate,
    int fftSize,
    double fundamentalFreq,
    double noiseLevel = 0.05,
    double distortionLevel = 0.25
) {
    std::vector<double> samples(fftSize);
    static std::mt19937 rng(std::random_device{}());
    static std::normal_distribution<double> noise(0, 1);

    static double phase = 0;
    double dt = 1.0 / sampleRate;

    double surgeMult = g_state.surgeMultiplier.load();
    double actualDistortion = distortionLevel * surgeMult;

    for (int i = 0; i < fftSize; ++i) {
        double t = i * dt;
        double value = std::sin(2 * M_PI * fundamentalFreq * t + phase);
        value += actualDistortion * 0.33 * std::sin(2 * M_PI * 3 * fundamentalFreq * t + phase * 0.5);
        value += actualDistortion * 0.15 * std::sin(2 * M_PI * 5 * fundamentalFreq * t + phase * 0.3);
        value += actualDistortion * 0.08 * std::sin(2 * M_PI * 7 * fundamentalFreq * t + phase * 0.2);
        value += noiseLevel * noise(rng);

        if (surgeMult > 1.0) {
            double vibrationFreq = 250.0;
            double vibration = 0.15 * surgeMult * std::sin(2 * M_PI * vibrationFreq * t);
            value += vibration;
        }

        samples[i] = value;
    }

    phase += 2 * M_PI * fundamentalFreq * (fftSize * dt);
    if (phase > 2 * M_PI) phase -= 2 * M_PI;

    return samples;
}

std::string spectrumToJson(
    const physics::FFT::SpectrumResult& result,
    int64_t timestamp,
    const physics::FFT::AlertEvent& alert
) {
    int alertLevel = static_cast<int>(alert.level);
    std::string json = "{";
    json += "\"type\":\"spectrum\",";
    json += "\"timestamp\":" + std::to_string(timestamp) + ",";
    json += "\"alertLevel\":" + std::to_string(alertLevel) + ",";
    json += "\"relayTripped\":" + std::string(g_state.relayTripped ? "true" : "false") + ",";

    json += "\"frequencies\":[";
    for (size_t i = 0; i < result.frequencies.size(); ++i) {
        if (i > 0) json += ",";
        char buf[32];
        snprintf(buf, sizeof(buf), "%.2f", result.frequencies[i]);
        json += buf;
    }
    json += "],";

    json += "\"amplitudes\":[";
    for (size_t i = 0; i < result.amplitudes.size(); ++i) {
        if (i > 0) json += ",";
        char buf[32];
        snprintf(buf, sizeof(buf), "%.4f", result.amplitudes[i] * 50.0);
        json += buf;
    }
    json += "],";

    json += "\"harmonics\":[";
    for (size_t i = 0; i < result.harmonics.size(); ++i) {
        if (i > 0) json += ",";
        const auto& h = result.harmonics[i];
        char buf[128];
        snprintf(buf, sizeof(buf),
            "{\"order\":%d,\"freq\":%.2f,\"amplitude\":%.4f,\"ratio\":%.2f}",
            h.order, h.freq, h.amplitude * 50.0, h.ratio);
        json += buf;
    }
    json += "]";

    json += "}";
    return json;
}

void broadcastToClients(const std::string& message) {
    std::lock_guard<std::mutex> lock(g_connectionsMutex);
    for (auto it = g_clients.begin(); it != g_clients.end();) {
        try {
            (*it)->send_text(message);
            ++it;
        } catch (...) {
            it = g_clients.erase(it);
        }
    }
}

void faultSimulationThread() {
    using namespace std::chrono;

    std::this_thread::sleep_for(seconds(15));

    std::cout << "\n[SIM] Simulating inlet blockage (small stone caught in pump impeller)..." << std::endl;
    std::cout << "[SIM] 3rd harmonic will surge over next 0.5 seconds\n" << std::endl;

    g_state.simulateFault = true;

    for (int step = 1; step <= 20; ++step) {
        double multiplier = 1.0 + step * 0.35;
        g_state.surgeMultiplier = multiplier;
        std::this_thread::sleep_for(milliseconds(25));
    }

    g_state.surgeMultiplier = 8.0;

    std::this_thread::sleep_for(seconds(10));

    g_state.surgeMultiplier = 1.0;
    g_state.simulateFault = false;
    g_surgeDetector.reset();
    g_state.relayTripped = false;
    g_dangerBroadcasted = false;
    std::cout << "\n[SIM] Fault cleared, system reset\n" << std::endl;
}

void simulationThread() {
    using namespace std::chrono;

    int frameIntervalUs = 1000000 / 60;

    std::thread faultThread(faultSimulationThread);
    faultThread.detach();

    while (true) {
        auto startTime = high_resolution_clock::now();

        auto samples = generateWaveform(
            g_state.sampleRate,
            g_state.fftSize,
            g_state.fundamentalFreq
        );

        auto result = physics::FFT::computeSpectrum(
            samples,
            g_state.sampleRate,
            g_state.fftSize,
            g_state.fundamentalFreq
        );

        auto now = duration_cast<milliseconds>(
            system_clock::now().time_since_epoch()
        ).count();

        physics::FFT::Harmonic harmonic3;
        for (const auto& h : result.harmonics) {
            if (h.order == 3) {
                harmonic3 = h;
                break;
            }
        }

        auto alert = g_surgeDetector.process(harmonic3, now);

        if (alert.level == physics::FFT::AlertLevel::DANGER && !g_dangerBroadcasted) {
            g_dangerBroadcasted = true;
            g_dangerTimestamp = now;
            triggerRelayTrip();

            std::string alertJson = alertToJson(alert, true);
            for (int i = 0; i < 5; ++i) {
                broadcastToClients(alertJson);
                std::this_thread::sleep_for(milliseconds(10));
            }
        }

        std::string json = spectrumToJson(result, now, alert);
        broadcastToClients(json);

        g_state.frameCount++;

        auto elapsed = duration_cast<microseconds>(
            high_resolution_clock::now() - startTime
        ).count();

        int sleepUs = frameIntervalUs - static_cast<int>(elapsed);
        if (sleepUs > 0) {
            std::this_thread::sleep_for(microseconds(sleepUs));
        }
    }
}

int main() {
    crow::SimpleApp app;

    CROW_ROUTE(app, "/")([](){
        std::string body = "Car Washer Equipment Fault Warning System - FFT Server\n";
        body += "WebSocket endpoint: ws://localhost:18080/ws\n";
        body += "Relay Status: " + std::string(g_state.relayTripped ? "TRIPPED" : "NORMAL") + "\n";
        body += "Fault Simulation: " + std::string(g_state.simulateFault ? "ACTIVE" : "INACTIVE") + "\n";
        return crow::response(200, "text/plain", body);
    });

    CROW_ROUTE(app, "/reset")([](){
        g_surgeDetector.reset();
        g_state.relayTripped = false;
        g_dangerBroadcasted = false;
        g_state.surgeMultiplier = 1.0;
        g_state.simulateFault = false;
        return crow::response(200, "text/plain", "System reset completed\n");
    });

    CROW_ROUTE(app, "/trigger")([](){
        g_state.surgeMultiplier = 6.0;
        g_state.simulateFault = true;
        return crow::response(200, "text/plain", "Fault simulation triggered\n");
    });

    CROW_WEBSOCKET_ROUTE(app, "/ws")
    .onopen([](crow::websocket::connection& conn){
        std::cout << "[WS] Client connected: " << &conn << std::endl;
        std::lock_guard<std::mutex> lock(g_connectionsMutex);
        g_clients.push_back(&conn);

        if (g_dangerBroadcasted) {
            physics::FFT::AlertEvent event;
            event.level = physics::FFT::AlertLevel::DANGER;
            event.message = "EMERGENCY: Power relay tripped - 3rd harmonic surge detected";
            event.timestamp = g_dangerTimestamp;
            event.surgeRatio = g_surgeDetector.getSurgeRatio();
            event.baselineAmplitude = g_surgeDetector.getBaseline();
            event.harmonic3Amplitude = 0;

            std::string alertJson = alertToJson(event, true);
            try {
                conn.send_text(alertJson);
            } catch (...) {}
        }
    })
    .onclose([](crow::websocket::connection& conn, const std::string& reason, uint16_t code){
        (void)code;
        std::cout << "[WS] Client disconnected: " << &conn << " (" << reason << ")" << std::endl;
        std::lock_guard<std::mutex> lock(g_connectionsMutex);
        for (auto it = g_clients.begin(); it != g_clients.end(); ++it) {
            if (*it == &conn) {
                g_clients.erase(it);
                break;
            }
        }
    })
    .onmessage([](crow::websocket::connection& conn, const std::string& data, bool is_binary){
        (void)conn;
        if (is_binary) {
            std::cout << "[WS] Received binary data: " << data.size() << " bytes" << std::endl;
            if (data.size() >= 4) {
                const float* samples = reinterpret_cast<const float*>(data.data());
                int count = data.size() / sizeof(float);
                std::vector<double> doubleSamples(samples, samples + count);

                auto result = physics::FFT::computeSpectrum(
                    doubleSamples,
                    g_state.sampleRate,
                    g_state.fftSize,
                    g_state.fundamentalFreq
                );

                auto now = std::chrono::duration_cast<std::chrono::milliseconds>(
                    std::chrono::system_clock::now().time_since_epoch()
                ).count();

                physics::FFT::Harmonic harmonic3;
                for (const auto& h : result.harmonics) {
                    if (h.order == 3) {
                        harmonic3 = h;
                        break;
                    }
                }

                auto alert = g_surgeDetector.process(harmonic3, now);

                if (alert.level == physics::FFT::AlertLevel::DANGER && !g_dangerBroadcasted) {
                    g_dangerBroadcasted = true;
                    g_dangerTimestamp = now;
                    triggerRelayTrip();

                    std::string alertJson = alertToJson(alert, true);
                    broadcastToClients(alertJson);
                }

                std::string json = spectrumToJson(result, now, alert);
                broadcastToClients(json);
                g_state.frameCount++;
            }
        } else {
            std::cout << "[WS] Received text: " << data << std::endl;
        }
    });

    std::cout << "============================================" << std::endl;
    std::cout << "  Car Washer FFT Fault Warning Server" << std::endl;
    std::cout << "============================================" << std::endl;
    std::cout << "Port: 18080" << std::endl;
    std::cout << "Sample Rate: " << g_state.sampleRate << " Hz" << std::endl;
    std::cout << "FFT Size: " << g_state.fftSize << std::endl;
    std::cout << "Fundamental Freq: " << g_state.fundamentalFreq << " Hz" << std::endl;
    std::cout << "Simulation: 60 frames/sec" << std::endl;
    std::cout << "Harmonic Surge Threshold: 3.0x in 500ms" << std::endl;
    std::cout << "Auto fault simulation: 15 seconds after start" << std::endl;
    std::cout << "============================================" << std::endl;
    std::cout << "WebSocket: ws://localhost:18080/ws" << std::endl;
    std::cout << "Manual trigger: curl http://localhost:18080/trigger" << std::endl;
    std::cout << "Reset: curl http://localhost:18080/reset" << std::endl;
    std::cout << "============================================" << std::endl;

    std::thread simThread(simulationThread);

    app.port(18080)
       .multithreaded()
       .run();

    simThread.join();

    return 0;
}