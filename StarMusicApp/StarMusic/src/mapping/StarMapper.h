// StarMapper.h

#pragma once

#include <vector>
#include "../data/Star.h"
#include "../music/NoteEvent.h"
#include "../data/Grid.h"
#include "../data/RawStarEvent.h"

enum class PitchMode
{
    RawFrequency,
    NoteGrid,
    Scale
};

enum class ScaleType
{
    Major,
    Minor,
    PentatonicMajor,
    PentatonicMinor,
    HarmonicMinor,
    MelodicMinor,
    HarmonicMajor,
    Custom
};

class StarMapper
{
public:
    PitchMode mode = PitchMode::RawFrequency;

    float songDuration = 5.0f;

    float minFreq = 200.0f;
    float maxFreq = 1000.0f;

    Grid grid; // grid-parametrit

    // Scale-asetukset
    int scaleRoot = 60; // C4 oletuksena
    ScaleType scaleType = ScaleType::Major;
    std::vector<int> customIntervals;

    float dynamicsAmount = 0.0f;

    std::vector<RawStarEvent> mapStarsRaw(const std::vector<Star>& stars);

    // Lisätty: hakee skaalan nuotit MIDI-muodossa
    static std::vector<int> getScaleMidiNotes(int root, ScaleType type, int minPitch, int maxPitch, const std::vector<int>& customIntervals = {});


};