// Sequencer.cpp

#include "Sequencer.h"
#include <iostream>
#include <thread>
#include <chrono>

void Sequencer::play(const std::vector<NoteEvent>& notes, float songDuration, const std::vector<PitchSegment>& pitchSegs)
{
    stop();

    for (int si = 0; si < (int)pitchSegs.size(); ++si)
    {
        int ch = si % 16;
        if (ch == 9) ch = 15;
        audio.setInstrument(ch, pitchSegs[si].instrumentProgram);
    }

    playing = true;
    playStart = std::chrono::steady_clock::now();
    audio.start();

    thread = std::thread([this, notes, songDuration]()
        {
            while (playing)
            {
                auto loopStart = std::chrono::steady_clock::now();

                for (const auto& n : notes)
                {
                    auto noteTime = loopStart +
                        std::chrono::milliseconds((int)(n.time * 1000));
                    audio.schedulePlay(n.freq, n.velocity, n.duration, n.channel, noteTime);
                }

                auto loopEnd = loopStart +
                    std::chrono::milliseconds((int)(songDuration * 1000));

                // Odota loppuun – mutta herää heti jos stop() kutsutaan
                std::unique_lock<std::mutex> lock(m_mutex);
                m_cv.wait_until(lock, loopEnd, [this] { return !playing.load(); });
            }
            playing = false;
        });
}


float Sequencer::getElapsedSeconds() const
{
    if (!playing) return -1.0f;
    auto now = std::chrono::steady_clock::now();
    return std::chrono::duration<float>(now - playStart).count();
}

void Sequencer::stop()
{
    {
        std::lock_guard<std::mutex> lock(m_mutex);
        playing = false;
    }
    m_cv.notify_all();  // herätä nukkunut thread välittömästi

    if (thread.joinable())
        thread.join();

    audio.stopAllNotes();
}

/*
void Sequencer::stop()
{
    playing = false;
    if (thread.joinable())
        thread.join();

    // Hiljennä kaikki äänet
    for (auto& v : audio.voices)
        v.active = false;
}
*/