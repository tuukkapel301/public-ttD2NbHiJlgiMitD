// PitchQuantizer.h
#pragma once

#include <vector>
#include <utility>
#include "../data/RawStarEvent.h"
#include "NoteEvent.h"
#include "../mapping/StarMapper.h"
#include "../mapping/TimeSegment.h"
#include "../mapping/PitchSegment.h"   // ← uusi

class PitchQuantizer
{
public:
    // Vanhat – toimivat edelleen ilman pitch-segmenttejä
    static std::vector<NoteEvent> quantize(
        const std::vector<RawStarEvent>& raw,
        const StarMapper& mapper);

    // Uusi: mapper + pitch-segmentit
    static std::vector<NoteEvent> quantize(
        const std::vector<RawStarEvent>& raw,
        const StarMapper& mapper,
        const std::vector<PitchSegment>& pitchSegs);

    // Uusi: aika- ja pitch-segmentit yhdessä
    static std::vector<NoteEvent> quantize(
        const std::vector<RawStarEvent>& raw,
        const std::vector<TimeSegment>& segments,
        const std::vector<PitchSegment>& pitchSegs,
        float songDuration);

    // Vanha 3-arg versio säilyy takaisinyhteensopivuuden vuoksi
    static std::vector<NoteEvent> quantize(
        const std::vector<RawStarEvent>& raw,
        const std::vector<TimeSegment>& segments,
        float songDuration);

    static std::tuple<float, const PitchSegment*, int>
        resolvePitchSegment(float pitchPos,
            const std::vector<PitchSegment>& pitchSegs);

private:
    static float mapRawFreq(float pos, float minFreq, float maxFreq);
    static float midiToFreq(int midi);
    static int   quantizeScaleNote(float pitchPos, int minMidi, int maxMidi,
        int root, ScaleType type,
        const std::vector<int>& customIntervals = {});
};