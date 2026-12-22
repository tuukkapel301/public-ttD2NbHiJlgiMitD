#include "AudioEngine.h"
#include <cmath>
#include <algorithm>
#include <iostream>

// ── Apufunktiot ──────────────────────────────────────────────────────────────

int AudioEngine::freqToMidi(float freq)
{
    return (int)std::round(69.0f + 12.0f * std::log2(freq / 440.0f));
}

float AudioEngine::freqToCents(float freq, int nearestMidi)
{
    float exactMidi = 69.0f + 12.0f * std::log2(freq / 440.0f);
    return (exactMidi - nearestMidi) * 100.0f;  // –50 … +50
}

// ── Konstruktori / destruktori ────────────────────────────────────────────────

AudioEngine::AudioEngine()
{
    soundFontPath = "C:/Users/tuukk/source/repos/StarMusicApp/StarMap/resources/GeneralUser-GS.sf2";
    m_instrumentPrograms.fill(0);
}

AudioEngine::~AudioEngine()
{
    m_running = false;
    m_cv.notify_all();
    if (m_thread.joinable())
        m_thread.join();

    if (m_driver)   { delete_fluid_audio_driver(m_driver);   m_driver   = nullptr; }
    if (m_synth)    { delete_fluid_synth(m_synth);           m_synth    = nullptr; }
    if (m_settings) { delete_fluid_settings(m_settings);     m_settings = nullptr; }
}

// ── start ─────────────────────────────────────────────────────────────────────

void AudioEngine::start()
{
    if (m_started) return;
    m_started = true;

    m_settings = new_fluid_settings();
    fluid_settings_setstr(m_settings, "audio.driver", "dsound");

    m_synth = new_fluid_synth(m_settings);
    if (!m_synth)
    {
        std::cerr << "AudioEngine: fluid_synth luonti epäonnistui\n";
        return;
    }

    m_driver = new_fluid_audio_driver(m_settings, m_synth);
    if (!m_driver)
    {
        std::cerr << "AudioEngine: audioajurin luonti epäonnistui\n";
        return;
    }

    m_sfontId = fluid_synth_sfload(m_synth, soundFontPath.c_str(), 1);
    if (m_sfontId == FLUID_FAILED)
        std::cerr << "AudioEngine: SoundFont lataus epäonnistui: " << soundFontPath << "\n";

    // Alusta viritys jokaiselle kanavalle (tasavireinen lähtöarvo)
    double pitches[128];
    for (int i = 0; i < 128; ++i)
        pitches[i] = i * 100.0;

    // JÄLKEEN
    for (int ch = 0; ch < 16; ++ch)
    {
        fluid_synth_activate_key_tuning(m_synth, 0, ch, "default", pitches, 0);
        fluid_synth_activate_tuning(m_synth, ch, 0, ch, 0);
        m_slots[ch].instrumentProg = 0;
        m_slots[ch].activeNotes.clear();   // ← korvaa
    }

    m_running = true;
    m_thread  = std::thread(&AudioEngine::threadLoop, this);
}

// ── acquireChannel ────────────────────────────────────────────────────────────
int AudioEngine::acquireChannel(int preferredProg, int note,
                                std::chrono::steady_clock::time_point startAt,
                                std::chrono::steady_clock::time_point endAt)
{
    std::lock_guard<std::mutex> lock(m_poolMutex);

    // 1. Oikea instrumentti, eikä sama nuotti jo soi
    for (int ch = 0; ch < 16; ++ch)
    {
        if (ch == 9) continue;
        if (!m_slots[ch].hasNote(note) &&
            m_slots[ch].instrumentProg == preferredProg)
        {
            m_slots[ch].activeNotes.insert(note);
            m_slots[ch].earliestFree = endAt;
            return ch;
        }
    }

    // 2. Mikä tahansa kanava jolla sama nuotti ei soi
    for (int ch = 0; ch < 16; ++ch)
    {
        if (ch == 9) continue;
        if (!m_slots[ch].hasNote(note))
        {
            m_slots[ch].activeNotes.insert(note);
            m_slots[ch].earliestFree = endAt;
            return ch;
        }
    }

    // 3. Kaikilla kanavilla jo sama nuotti – varasta kanavalta
    //    joka vapautuu soonest (vähiten ääniä tai lyhyin jäljellä)
    int  best     = -1;
    auto earliest = std::chrono::steady_clock::time_point::max();
    for (int ch = 0; ch < 16; ++ch)
    {
        if (ch == 9) continue;
        if (m_slots[ch].earliestFree < earliest)
        {
            earliest = m_slots[ch].earliestFree;
            best     = ch;
        }
    }

    fluid_synth_noteoff(m_synth, best, note);   // keskeytä törmäävä nuotti
    m_slots[best].activeNotes.erase(note);
    m_slots[best].activeNotes.insert(note);
    m_slots[best].earliestFree = endAt;
    return best;
}

void AudioEngine::releaseAllChannels()
{
    std::lock_guard<std::mutex> lock(m_poolMutex);
    for (auto& slot : m_slots)
        slot.activeNotes.clear();
}

// ── scheduleEvent ─────────────────────────────────────────────────────────────

void AudioEngine::scheduleEvent(std::chrono::steady_clock::time_point when,
                                MidiEvent ev)
{
    ev.sendAt = when;
    {
        std::lock_guard<std::mutex> lock(m_mutex);
        m_queue.push(ev);
    }
    m_cv.notify_one();
}

// ── sendNow ───────────────────────────────────────────────────────────────────

void AudioEngine::sendNow(const MidiEvent& ev)
{
    if (!m_synth) return;

    switch (ev.type)
    {
    case MidiEvent::Type::NoteOn:
    {
        // Jos instrumentti on vaihtunut kanavalle, lataa se ensin
        if (m_slots[ev.channel].instrumentProg != ev.program)
        {
            fluid_synth_program_change(m_synth, ev.channel, ev.program);
            m_slots[ev.channel].instrumentProg = ev.program;
        }

        // Päivitä viritys tälle nuotille — ei vaikuta muihin kanaviin
        int    key    = ev.note;
        double tuning = ev.note * 100.0 + (double)ev.pitchBendCents;

        //fluid_synth_activate_key_tuning(m_synth, 0, ev.channel,
        //                                "default", nullptr, 0);
        fluid_synth_tune_notes(m_synth, 0, ev.channel,
                               1, &key, &tuning, 1);

        fluid_synth_noteon(m_synth, ev.channel, ev.note, ev.velocity);
        m_slots[ev.channel].activeNotes.insert(ev.note);   // ← korvaa
        break;
    }

    case MidiEvent::Type::NoteOff:
        fluid_synth_noteoff(m_synth, ev.channel, ev.note);
        {
            std::lock_guard<std::mutex> lock(m_poolMutex);
            m_slots[ev.channel].activeNotes.erase(ev.note);
        }
        break;

    case MidiEvent::Type::ProgramChange:
        // Tallennetaan looginen ohjelma — fyysinen kanava päivitetään
        // kun kanava seuraavan kerran varataan
        m_instrumentPrograms[ev.channel] = ev.program;
        break;

    case MidiEvent::Type::AllNotesOff:
        fluid_synth_all_notes_off(m_synth, ev.channel);
        break;
    }
}

// ── play ──────────────────────────────────────────────────────────────────────

void AudioEngine::play(float freq, float velocity, float duration, int channel)
{
    int   note  = std::clamp(freqToMidi(freq), 0, 127);
    int   vel   = std::clamp((int)(velocity * 127), 1, 127);
    float cents = freqToCents(freq, note);
    int   prog  = m_instrumentPrograms[std::clamp(channel, 0, 15)];

    auto now     = std::chrono::steady_clock::now();
    auto offTime = now + std::chrono::milliseconds((int)(duration * 1000));

    int physCh = acquireChannel(prog, note, now, offTime);

    MidiEvent on{};
    on.type           = MidiEvent::Type::NoteOn;
    on.channel        = physCh;
    on.note           = note;
    on.velocity       = vel;
    on.pitchBendCents = cents;
    on.program        = prog;
    scheduleEvent(now, on);

    MidiEvent off{};
    off.type    = MidiEvent::Type::NoteOff;
    off.channel = physCh;
    off.note    = note;
    scheduleEvent(offTime, off);
}

// ── schedulePlay ──────────────────────────────────────────────────────────────

void AudioEngine::schedulePlay(float freq, float velocity, float duration,
                               int channel,
                               std::chrono::steady_clock::time_point startAt)
{
    int   note  = std::clamp(freqToMidi(freq), 0, 127);
    int   vel   = std::clamp((int)(velocity * 127), 1, 127);
    float cents = freqToCents(freq, note);
    int   prog  = m_instrumentPrograms[std::clamp(channel, 0, 15)];

    auto offTime = startAt + std::chrono::milliseconds((int)(duration * 1000));

    // Kanava varataan heti — ei soittohetkellä
    int physCh = acquireChannel(prog, note, startAt, offTime);

    MidiEvent on{};
    on.type           = MidiEvent::Type::NoteOn;
    on.channel        = physCh;
    on.note           = note;
    on.velocity       = vel;
    on.pitchBendCents = cents;
    on.program        = prog;
    scheduleEvent(startAt, on);

    MidiEvent off{};
    off.type    = MidiEvent::Type::NoteOff;
    off.channel = physCh;
    off.note    = note;
    scheduleEvent(offTime, off);
}

// ── stopAllNotes ──────────────────────────────────────────────────────────────

void AudioEngine::stopAllNotes()
{
    {
        std::lock_guard<std::mutex> lock(m_mutex);
        while (!m_queue.empty())
            m_queue.pop();
    }

    releaseAllChannels();

    auto now = std::chrono::steady_clock::now();
    for (int ch = 0; ch < 16; ++ch)
    {
        MidiEvent ev{};
        ev.type    = MidiEvent::Type::AllNotesOff;
        ev.channel = ch;
        scheduleEvent(now, ev);
    }
}

// ── setInstrument ─────────────────────────────────────────────────────────────

void AudioEngine::setInstrument(int channel, int programNumber)
{
    channel       = std::clamp(channel, 0, 15);
    programNumber = std::clamp(programNumber, 0, 127);

    // Tallennetaan looginen ohjelma
    m_instrumentPrograms[channel] = programNumber;

    // Lähetetään ProgramChange jonoon
    MidiEvent ev{};
    ev.type    = MidiEvent::Type::ProgramChange;
    ev.channel = channel;
    ev.program = programNumber;
    scheduleEvent(std::chrono::steady_clock::now(), ev);
}

// ── threadLoop ────────────────────────────────────────────────────────────────

void AudioEngine::threadLoop()
{
    std::unique_lock<std::mutex> lock(m_mutex);

    while (m_running)
    {
        if (m_queue.empty())
        {
            m_cv.wait(lock, [this] {
                return !m_queue.empty() || !m_running;
            });
            continue;
        }

        auto& next = m_queue.top();
        auto  now  = std::chrono::steady_clock::now();

        if (next.sendAt > now)
        {
            m_cv.wait_until(lock, next.sendAt, [this] {
                return (!m_queue.empty() &&
                        m_queue.top().sendAt <= std::chrono::steady_clock::now())
                       || !m_running;
            });
            continue;
        }

        auto ev = next;
        m_queue.pop();

        lock.unlock();
        sendNow(ev);
        lock.lock();
    }
}
