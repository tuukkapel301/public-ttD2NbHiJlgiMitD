// main.cpp

#include <iostream>
#include <vector>
#include <chrono>
#include <thread>

#include "data/Star.h"
#include "mapping/StarMapper.h"
#include "music/NoteEvent.h"
#include "music/Sequencer.h"
#include "debug/PianoRollASCII.h"
#include "music/PitchQuantizer.h"

std::vector<Star> createTestStars();

int main()
{
    auto stars = createTestStars();

    StarMapper mapper;
    Sequencer seq;

    //mapper.mode = PitchMode::RawFrequency; // liukuva hertsi
    // tai
    //mapper.mode = PitchMode::NoteGrid;     // grid
    // tai 
    mapper.mode = PitchMode::Scale; // scale

    mapper.grid.minPitch = 50; // scrollattu ylös
    mapper.grid.maxPitch = 74;
    mapper.songDuration = 5.0f;

    // Skaala-asetukset
    mapper.scaleRoot = 60;              // C4
    mapper.scaleType = ScaleType::Major; // esim. major, minor, pentatonic jne.


    auto raw = mapper.mapStarsRaw(stars);
    auto notes = PitchQuantizer::quantize(raw, mapper);

    std::cout << "\n=== ASCII Piano Roll ===\n";

    printPianoRoll(
        notes,
        mapper.grid.minPitch,
        mapper.grid.maxPitch,
        mapper.songDuration,
        mapper
    );

    // Tulostetaan nuotit
    std::cout << "\n=== Note Events ===\n";
    for (const auto& n : notes)
    {
        std::cout
            << "time: " << n.time
            << " freq: " << n.freq
            << " vel: " << n.velocity
            << std::endl;
    }

    // 1Laske, milloin viimeinen nuotti loppuu
    float endTime = 0.0f;
    for (const auto& n : notes)
        endTime = std::max(endTime, n.time + n.duration);

    // Käynnistä sequencer
    seq.play(notes);

    // Pidä pääsäie hereillä, jotta viimeinen nuotti kuuluu
    std::this_thread::sleep_for(
        std::chrono::milliseconds((int)(endTime * 1000))
    );

    return 0;
}