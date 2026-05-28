#pragma once

#include <vector>
#include <complex>
#include <cmath>
#include <deque>
#include <chrono>

namespace physics {

class FFT {
public:
    struct Complex {
        double real;
        double imag;
        Complex() : real(0), imag(0) {}
        Complex(double r, double i) : real(r), imag(i) {}
        Complex operator+(const Complex& other) const {
            return Complex(real + other.real, imag + other.imag);
        }
        Complex operator-(const Complex& other) const {
            return Complex(real - other.real, imag - other.imag);
        }
        Complex operator*(const Complex& other) const {
            return Complex(
                real * other.real - imag * other.imag,
                real * other.imag + imag * other.real
            );
        }
        Complex conjugate() const {
            return Complex(real, -imag);
        }
        double magnitude() const {
            return std::sqrt(real * real + imag * imag);
        }
    };

    struct Harmonic {
        int order;
        double freq;
        double amplitude;
        double ratio;
    };

    struct SpectrumResult {
        std::vector<double> frequencies;
        std::vector<double> amplitudes;
        std::vector<Harmonic> harmonics;
    };

    enum class AlertLevel {
        NORMAL = 0,
        WARNING = 1,
        CRITICAL = 2,
        DANGER = 3
    };

    struct AlertEvent {
        AlertLevel level;
        std::string message;
        double harmonic3Amplitude;
        double baselineAmplitude;
        double surgeRatio;
        int64_t timestamp;
    };

    static void transform(std::vector<Complex>& data, bool invert);
    static void transform(std::vector<std::complex<double>>& data, bool invert);
    static SpectrumResult computeSpectrum(
        const std::vector<double>& samples,
        int sampleRate,
        int fftSize = 256,
        double fundamentalFreq = 50.0
    );

private:
    static int reverseBits(int num, int log2n);
    static void bitReversalPermutation(std::vector<Complex>& data, int log2n);
    static void bitReversalPermutation(std::vector<std::complex<double>>& data, int log2n);
    static int findNextPowerOf2(int n);
    static std::vector<Harmonic> extractHarmonics(
        const std::vector<double>& frequencies,
        const std::vector<double>& amplitudes,
        double fundamentalFreq
    );
};

class HarmonicSurgeDetector {
public:
    HarmonicSurgeDetector(
        int windowSizeMs = 500,
        double surgeThreshold = 3.0,
        double minAmplitude = 0.01
    );

    FFT::AlertEvent process(
        const FFT::Harmonic& harmonic3,
        int64_t timestampMs
    );

    void reset();
    bool isTripped() const { return tripped_; }
    double getBaseline() const { return baselineAmplitude_; }
    double getSurgeRatio() const { return lastSurgeRatio_; }

private:
    int windowSizeMs_;
    double surgeThreshold_;
    double minAmplitude_;
    double baselineAmplitude_;
    double lastSurgeRatio_;
    bool tripped_;
    bool hasBaseline_;

    std::deque<std::pair<int64_t, double>> history_;

    void updateBaseline(double amplitude, int64_t timestamp);
};

} // namespace physics