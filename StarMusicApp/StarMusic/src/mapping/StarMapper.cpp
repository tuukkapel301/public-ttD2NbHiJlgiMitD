// StarMapper.cpp

#include "StarMapper.h"
#include <cmath>
#include <algorithm>

std::vector<RawStarEvent> StarMapper::mapStarsRaw(const std::vector<Star>& stars)
{
    std::vector<RawStarEvent> events;
    if (stars.empty()) return events;

    for (const Star& star : stars)
    {
        RawStarEvent e{};

        // X → time
        e.time = star.x * songDuration;

        // Y → pitch position (ei kvantisointia!)
        e.pitchPos = std::clamp(star.y, 0.0f, 1.0f);

        // magnitude → brightness
        e.brightness = pow(10.0f, -0.4f * star.magnitude);

        events.push_back(e);
    }

    std::sort(events.begin(), events.end(),
        [](const RawStarEvent& a, const RawStarEvent& b)
        {
            return a.time < b.time;
        });

    return events;
}

std::vector<int> StarMapper::getScaleMidiNotes(int root, ScaleType type, int minPitch, int maxPitch, const std::vector<int>& customIntervals)
{
    std::vector<int> intervals;

    switch (type)
    {
        case ScaleType::Major:           intervals = { 0,2,4,5,7,9,11 }; break;
        case ScaleType::Minor:           intervals = { 0,2,3,5,7,8,10 }; break;
        case ScaleType::PentatonicMajor: intervals = { 0,2,4,7,9 };      break;
        case ScaleType::PentatonicMinor: intervals = { 0,3,5,7,10 };     break;
        case ScaleType::HarmonicMinor:   intervals = { 0,2,3,5,7,8,11 }; break;
        case ScaleType::MelodicMinor:    intervals = { 0,2,3,5,7,9,11 }; break;
        case ScaleType::HarmonicMajor:   intervals = { 0,2,4,5,7,8,11 }; break;
        case ScaleType::Custom:          intervals = customIntervals;      break;
    }

    int rootClass = root % 12; // ← pelkkä sävelluokka 0–11, ei oktaavia

    std::vector<int> notes;

    for (int octave = -1; octave < 10; ++octave)
    {
        for (int i : intervals)
        {
            int midi = rootClass + i + 12 * octave; // ← rootClass eikä root
            if (midi >= minPitch && midi <= maxPitch)
                notes.push_back(midi);
        }
    }

    std::sort(notes.begin(), notes.end());
    return notes;
}