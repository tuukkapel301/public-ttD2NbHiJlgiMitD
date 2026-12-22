// PitchSegment.h

#pragma once

struct PitchSegment {
    float startFrac = 0.0f;  // 0 = rulerin yläreuna (korkea sävel)
    float endFrac = 1.0f;  // 1 = rulerin alareuna (matala sävel)

    // NoteGrid / Scale -moodiin
    int   minPitch = 48;
    int   maxPitch = 84;

    // RawFrequency-moodiin
    float minFreq = 200.0f;
    float maxFreq = 1000.0f;

    int instrumentProgram = 0;
    int midiChannel = 0;
};