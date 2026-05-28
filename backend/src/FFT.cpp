#include "FFT.h"
#include <algorithm>
#include <numeric>
#include <iostream>

namespace physics {

constexpr double PI = 3.14159265358979323846;

int FFT::reverseBits(int num, int log2n) {
    int reversed = 0;
    for (int i = 0; i < log2n; ++i) {
        reversed = (reversed << 1) | (num & 1);
        num >>= 1;
    }
    return reversed;
}

void FFT::bitReversalPermutation(std::vector<Complex>& data, int log2n) {
    int n = data.size();
    for (int i = 0; i < n; ++i) {
        int j = reverseBits(i, log2n);
        if (j > i) {
            std::swap(data[i], data[j]);
        }
    }
}

void FFT::bitReversalPermutation(std::vector<std::complex<double>>& data, int log2n) {
    int n = data.size();
    for (int i = 0; i < n; ++i) {
        int j = reverseBits(i, log2n);
        if (j > i) {
            std::swap(data[i], data[j]);
        }
    }
}

void FFT::transform(std::vector<Complex>& data, bool invert) {
    int n = data.size();
    if (n <= 1) return;

    int log2n = 0;
    while ((1 << log2n) < n) ++log2n;

    bitReversalPermutation(data, log2n);

    for (int len = 2; len <= n; len <<= 1) {
        double ang = 2 * PI / len * (invert ? 1 : -1);
        Complex wlen(std::cos(ang), std::sin(ang));

        for (int i = 0; i < n; i += len) {
            Complex w(1, 0);
            for (int j = 0; j < len / 2; ++j) {
                Complex u = data[i + j];
                Complex v = data[i + j + len / 2] * w;
                data[i + j] = u + v;
                data[i + j + len / 2] = u - v;
                w = w * wlen;
            }
        }
    }

    if (invert) {
        for (auto& x : data) {
            x.real /= n;
            x.imag /= n;
        }
    }
}

void FFT::transform(std::vector<std::complex<double>>& data, bool invert) {
    int n = data.size();
    if (n <= 1) return;

    int log2n = 0;
    while ((1 << log2n) < n) ++log2n;

    bitReversalPermutation(data, log2n);

    for (int len = 2; len <= n; len <<= 1) {
        double ang = 2 * PI / len * (invert ? 1 : -1);
        std::complex<double> wlen(std::cos(ang), std::sin(ang));

        for (int i = 0; i < n; i += len) {
            std::complex<double> w(1, 0);
            for (int j = 0; j < len / 2; ++j) {
                auto u = data[i + j];
                auto v = data[i + j + len / 2] * w;
                data[i + j] = u + v;
                data[i + j + len / 2] = u - v;
                w *= wlen;
            }
        }
    }

    if (invert) {
        for (auto& x : data) {
            x /= n;
        }
    }
}

int FFT::findNextPowerOf2(int n) {
    int power = 1;
    while (power < n) power <<= 1;
    return power;
}

std::vector<FFT::Harmonic> FFT::extractHarmonics(
    const std::vector<double>& frequencies,
    const std::vector<double>& amplitudes,
    double fundamentalFreq
) {
    std::vector<Harmonic> harmonics;
    int orders[] = {1, 3, 5, 7};

    double maxAmp = 0;
    for (size_t i = 1; i < amplitudes.size() && i < 50; ++i) {
        if (amplitudes[i] > maxAmp) {
            maxAmp = amplitudes[i];
        }
    }

    double baseAmp = maxAmp > 0 ? maxAmp : 1.0;

    for (int order : orders) {
        double targetFreq = fundamentalFreq * order;
        int closestIdx = 0;
        double minDiff = 1e9;

        for (size_t i = 0; i < frequencies.size(); ++i) {
            double diff = std::abs(frequencies[i] - targetFreq);
            if (diff < minDiff) {
                minDiff = diff;
                closestIdx = i;
            }
        }

        if (closestIdx < (int)amplitudes.size()) {
            Harmonic h;
            h.order = order;
            h.freq = frequencies[closestIdx];
            h.amplitude = amplitudes[closestIdx];
            h.ratio = (h.amplitude / baseAmp) * 100.0;
            harmonics.push_back(h);
        }
    }

    return harmonics;
}

FFT::SpectrumResult FFT::computeSpectrum(
    const std::vector<double>& samples,
    int sampleRate,
    int fftSize,
    double fundamentalFreq
) {
    int n = findNextPowerOf2(fftSize);
    std::vector<std::complex<double>> data(n, 0);

    size_t copySize = std::min((size_t)n, samples.size());
    for (size_t i = 0; i < copySize; ++i) {
        double window = 0.54 - 0.46 * std::cos(2 * PI * i / (copySize - 1));
        data[i] = samples[i] * window;
    }

    transform(data, false);

    SpectrumResult result;
    int halfSize = n / 2;
    double freqStep = static_cast<double>(sampleRate) / n;

    result.frequencies.reserve(halfSize);
    result.amplitudes.reserve(halfSize);

    for (int i = 0; i < halfSize; ++i) {
        result.frequencies.push_back(i * freqStep);
        double magnitude = std::abs(data[i]);
        magnitude = (magnitude * 2.0) / n;
        result.amplitudes.push_back(magnitude);
    }

    result.harmonics = extractHarmonics(result.frequencies, result.amplitudes, fundamentalFreq);

    return result;
}

HarmonicSurgeDetector::HarmonicSurgeDetector(
    int windowSizeMs,
    double surgeThreshold,
    double minAmplitude
) : windowSizeMs_(windowSizeMs),
    surgeThreshold_(surgeThreshold),
    minAmplitude_(minAmplitude),
    baselineAmplitude_(0),
    lastSurgeRatio_(1.0),
    tripped_(false),
    hasBaseline_(false) {
}

void HarmonicSurgeDetector::updateBaseline(double amplitude, int64_t timestamp) {
    history_.push_back({timestamp, amplitude});

    while (!history_.empty()) {
        auto& oldest = history_.front();
        if (timestamp - oldest.first > windowSizeMs_) {
            history_.pop_front();
        } else {
            break;
        }
    }

    if (history_.size() >= 5) {
        double sum = 0;
        int count = 0;
        for (auto& entry : history_) {
            sum += entry.second;
            count++;
        }
        baselineAmplitude_ = sum / count;
        hasBaseline_ = true;
    }
}

FFT::AlertEvent HarmonicSurgeDetector::process(
    const FFT::Harmonic& harmonic3,
    int64_t timestampMs
) {
    FFT::AlertEvent event;
    event.level = FFT::AlertLevel::NORMAL;
    event.message = "Normal operation";
    event.harmonic3Amplitude = harmonic3.amplitude;
    event.baselineAmplitude = baselineAmplitude_;
    event.surgeRatio = 1.0;
    event.timestamp = timestampMs;

    if (tripped_) {
        event.level = FFT::AlertLevel::DANGER;
        event.message = "EMERGENCY: Power relay tripped - 3rd harmonic surge detected";
        return event;
    }

    double currentAmp = harmonic3.amplitude;

    if (currentAmp < minAmplitude_) {
        return event;
    }

    updateBaseline(currentAmp, timestampMs);

    if (!hasBaseline_) {
        return event;
    }

    double surgeRatio = currentAmp / std::max(baselineAmplitude_, minAmplitude_);
    lastSurgeRatio_ = surgeRatio;
    event.surgeRatio = surgeRatio;

    if (surgeRatio >= surgeThreshold_) {
        tripped_ = true;
        event.level = FFT::AlertLevel::DANGER;
        char buf[256];
        snprintf(buf, sizeof(buf),
            "EMERGENCY: 3rd harmonic surged %.2fx in %dms! "
            "Baseline: %.4f, Current: %.4f. Inlet blockage suspected (small stone/debris).",
            surgeRatio, windowSizeMs_, baselineAmplitude_, currentAmp);
        event.message = buf;
    } else if (surgeRatio >= surgeThreshold_ * 0.7) {
        event.level = FFT::AlertLevel::CRITICAL;
        event.message = "High 3rd harmonic detected - monitoring closely";
    } else if (surgeRatio >= surgeThreshold_ * 0.5) {
        event.level = FFT::AlertLevel::WARNING;
        event.message = "3rd harmonic rising - watch for surge";
    }

    return event;
}

void HarmonicSurgeDetector::reset() {
    tripped_ = false;
    hasBaseline_ = false;
    baselineAmplitude_ = 0;
    lastSurgeRatio_ = 1.0;
    history_.clear();
}

} // namespace physics