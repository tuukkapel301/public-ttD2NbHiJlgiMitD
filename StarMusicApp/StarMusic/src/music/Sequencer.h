// Sequencer.h

#pragma once

#include <vector>
#include "NoteEvent.h"
#include "../audio/AudioEngine.h"
#include <thread>
#include <atomic>
#include "../mapping/PitchSegment.h"
#include <mutex>
#include <condition_variable>


class Sequencer
{
public:
    ~Sequencer() { stop(); }

    void play(const std::vector<NoteEvent>& notes, float songDuration, const std::vector<PitchSegment>& pitchSegs);
    void stop();
    bool isPlaying() const { return playing.load(); }

    float getElapsedSeconds() const;

    void setInstrument(int channel, int programNumber)
    {
        audio.start();   // varmistaa että MIDI on auki
        audio.setInstrument(channel, programNumber);
    }

private:
    std::mutex              m_mutex;
    std::condition_variable m_cv;
    AudioEngine         audio;
    std::thread         thread;
    std::atomic<bool>   playing{ false };
    std::chrono::steady_clock::time_point playStart;
};