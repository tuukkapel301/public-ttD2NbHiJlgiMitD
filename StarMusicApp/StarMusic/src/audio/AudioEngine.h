#pragma once

#include <fluidsynth.h>
#include <vector>
#include <array>
#include <thread>
#include <mutex>
#include <condition_variable>
#include <queue>
#include <chrono>
#include <atomic>
#include <string>
#include <set>

struct MidiEvent {
    std::chrono::steady_clock::time_point sendAt;

    enum class Type { NoteOn, NoteOff, ProgramChange, AllNotesOff };
    Type type;

    int   channel         = 0;
    int   note            = 0;
    int   velocity        = 0;
    int   program         = 0;
    float pitchBendCents  = 0.0f;  // –50 … +50

    bool operator>(const MidiEvent& o) const {
        return sendAt > o.sendAt;
    }
};

class AudioEngine
{
public:
    AudioEngine();
    ~AudioEngine();

    void start();
    void play(float freq, float velocity, float duration, int channel = 0);
    void stopAllNotes();
    void setInstrument(int channel, int programNumber);
    void schedulePlay(float freq, float velocity, float duration, int channel,
                      std::chrono::steady_clock::time_point startAt);

    std::string soundFontPath;

private:
    // ── FluidSynth ───────────────────────────────────────────────────────────
    fluid_settings_t*     m_settings = nullptr;
    fluid_synth_t*        m_synth    = nullptr;
    fluid_audio_driver_t* m_driver   = nullptr;
    int                   m_sfontId  = -1;
    bool                  m_started  = false;

    // ── Kanavapooli ──────────────────────────────────────────────────────────
    struct ChannelSlot {
        std::set<int> activeNotes;          // samanaikaisesti soivat MIDI-numerot
        int           instrumentProg = 0;
        std::chrono::steady_clock::time_point earliestFree;  // varhainen vapautushetki (stealing varten)

        bool hasNote(int note) const { return activeNotes.count(note) > 0; }
        bool isEmpty()         const { return activeNotes.empty(); }
    };

    std::array<ChannelSlot, 16> m_slots;
    std::mutex m_poolMutex;

    // Muistetaan mitä instrumenttia kukin looginen kanava (pitch-segmentti) haluaa
    std::array<int, 16> m_instrumentPrograms{};

    // Varaa fyysinen kanava ajanjaksolle startAt…endAt
    // preferredProg: yritetään löytää kanava jolla instrumentti on jo ladattuna
    int acquireChannel(int preferredProg, int note,
                       std::chrono::steady_clock::time_point startAt,
                       std::chrono::steady_clock::time_point endAt);

    void releaseAllChannels();

    // ── Ajastusjono ──────────────────────────────────────────────────────────
    std::priority_queue<
        MidiEvent,
        std::vector<MidiEvent>,
        std::greater<MidiEvent>
    > m_queue;

    std::mutex              m_mutex;
    std::condition_variable m_cv;
    std::thread             m_thread;
    std::atomic<bool>       m_running{ false };

    void threadLoop();
    void sendNow(const MidiEvent& ev);
    void scheduleEvent(std::chrono::steady_clock::time_point when, MidiEvent ev);

    static int   freqToMidi(float freq);
    static float freqToCents(float freq, int nearestMidi);
};
