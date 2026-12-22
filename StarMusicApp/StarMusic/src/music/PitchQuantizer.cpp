// PitchQuantizer.cpp

#include "PitchQuantizer.h"
#include <cmath>
#include <algorithm>
#include <map>

float PitchQuantizer::mapRawFreq(float pos, float minFreq, float maxFreq)
{
    float ratio = pow(maxFreq / minFreq, pos);
    return minFreq * ratio;
}

float PitchQuantizer::midiToFreq(int midi)
{
    return 440.0f * pow(2.0f, (midi - 69) / 12.0f);
}

int PitchQuantizer::quantizeScaleNote(float pitchPos, int minMidi, int maxMidi,
    int root, ScaleType type, const std::vector<int>& customIntervals)
{
    auto scaleNotes = StarMapper::getScaleMidiNotes(root, type, minMidi, maxMidi, customIntervals);
    if (scaleNotes.empty()) return minMidi;

    int range = maxMidi - minMidi;
    if (range <= 0) return scaleNotes[0];

    int chromaticMidi = minMidi + std::clamp(
        (int)std::floor(pitchPos * (range + 1)), 0, range);

    int bestMidi = scaleNotes[0];
    int bestDist = std::abs(chromaticMidi - scaleNotes[0]);
    for (int midi : scaleNotes)
    {
        int dist = std::abs(chromaticMidi - midi);
        if (dist < bestDist) { bestDist = dist; bestMidi = midi; }
    }
    return bestMidi;
}

// ── PitchSegment-resoluutio ───────────────────────────────────────────────────
std::tuple<float, const PitchSegment*, int>
PitchQuantizer::resolvePitchSegment(float pitchPos,
    const std::vector<PitchSegment>& pitchSegs)
{
    static const PitchSegment fallback{ 0.f, 1.f, 0, 127, 20.f, 20000.f };
    if (pitchSegs.empty())
        return { pitchPos, &fallback, 0 };

    float rulerFrac = 1.0f - pitchPos;

    int   foundIdx = (int)pitchSegs.size() - 1;
    const PitchSegment* seg = &pitchSegs.back();

    for (int i = 0; i < (int)pitchSegs.size(); ++i)
    {
        if (rulerFrac < pitchSegs[i].endFrac)
        {
            seg = &pitchSegs[i];
            foundIdx = i;
            break;
        }
    }

    float segHeight = seg->endFrac - seg->startFrac;
    float localFrac = (segHeight > 0.0f)
        ? (rulerFrac - seg->startFrac) / segHeight : 0.0f;
    float localPitchPos = 1.0f - localFrac;

    return { localPitchPos, seg, foundIdx };
}

// ── Yksittäinen mapper, EI pitch-segmenttejä ─────────────────────────────────
std::vector<NoteEvent> PitchQuantizer::quantize(
    const std::vector<RawStarEvent>& raw,
    const StarMapper& mapper)
{
    // Luo yksi PitchSegment joka kattaa koko alueen – ei jaottelua
    PitchSegment whole;
    whole.startFrac = 0.0f;
    whole.endFrac = 1.0f;
    whole.minPitch = mapper.grid.minPitch;
    whole.maxPitch = mapper.grid.maxPitch;
    whole.minFreq = mapper.minFreq;
    whole.maxFreq = mapper.maxFreq;

    return quantize(raw, mapper, { whole });
}

// ── Yksittäinen mapper + pitch-segmentit ─────────────────────────────────────
std::vector<NoteEvent> PitchQuantizer::quantize(
    const std::vector<RawStarEvent>& raw,
    const StarMapper& mapper,
    const std::vector<PitchSegment>& pitchSegs)
{
    std::vector<NoteEvent> notes;
    notes.reserve(raw.size());

    // Laske skaalanotit kerran per segmentti, ei per tähti
    struct SegmentCache
    {
        std::vector<int> scaleNotes;
    };

    std::vector<SegmentCache> segCache(pitchSegs.size());
    if (mapper.mode == PitchMode::Scale)
    {
        for (int i = 0; i < (int)pitchSegs.size(); ++i)
        {
            segCache[i].scaleNotes = StarMapper::getScaleMidiNotes(
                mapper.scaleRoot,
                mapper.scaleType,
                pitchSegs[i].minPitch,
                pitchSegs[i].maxPitch,
                mapper.customIntervals);
        }
    }

    for (const RawStarEvent& r : raw)
    {
        NoteEvent n{};
        n.time = r.time;

        auto [localPitchPos, pitchSeg, segIdx] =
            resolvePitchSegment(r.pitchPos, pitchSegs);

        n.channel = segIdx % 16;
        if (n.channel == 9) n.channel = 15;

        if (mapper.mode == PitchMode::RawFrequency)
        {
            n.freq = mapRawFreq(localPitchPos, pitchSeg->minFreq, pitchSeg->maxFreq);
        }
        else if (mapper.mode == PitchMode::NoteGrid)
        {
            int range = pitchSeg->maxPitch - pitchSeg->minPitch;
            int noteIndex = std::clamp(
                (int)std::floor(localPitchPos * (range + 1)), 0, range);
            n.freq = midiToFreq(pitchSeg->minPitch + noteIndex);
        }
        else if (mapper.mode == PitchMode::Scale)
        {
            // ← käytetään esirakennettua listaa
            const auto& scaleNotes = segCache[segIdx].scaleNotes;

            int midi = pitchSeg->minPitch;
            if (!scaleNotes.empty())
            {
                int range = pitchSeg->maxPitch - pitchSeg->minPitch;
                int chromaticMidi = pitchSeg->minPitch + std::clamp(
                    (int)std::floor(localPitchPos * (range + 1)), 0, range);

                int bestMidi = scaleNotes[0];
                int bestDist = std::abs(chromaticMidi - scaleNotes[0]);
                for (int sn : scaleNotes)
                {
                    int dist = std::abs(chromaticMidi - sn);
                    if (dist < bestDist) { bestDist = dist; bestMidi = sn; }
                }
                midi = bestMidi;
            }
            n.freq = midiToFreq(midi);
        }

        // Jälkeen:
        float raw = 0.8f * (1.0f - mapper.dynamicsAmount)
            + r.brightness * mapper.dynamicsAmount;
        n.velocity = 0.15f + raw * 0.85f;
        //n.duration = 0.2f + n.velocity * 0.8f;
        n.duration = 2.0f;
        notes.push_back(n);
    }

    {
        std::map<std::pair<int, int>, int> lastIndex; // avain → indeksi deduped-vektorissa
        std::vector<NoteEvent> deduped;
        const float GAP = 0.05f; // 50ms hengähdystauko nuottien välissä

        for (const auto& n : notes)
        {
            int freqKey = (int)std::round(n.freq * 10);
            auto key = std::make_pair(n.channel, freqKey);
            auto it = lastIndex.find(key);

            if (it != lastIndex.end())
            {
                // Lyhennä edellisen nuotin kesto loppumaan juuri ennen tätä
                NoteEvent& prev = deduped[it->second];
                float maxDur = (n.time - prev.time) - GAP;
                if (maxDur > 0.0f)
                    prev.duration = std::min(prev.duration, maxDur);
            }

            lastIndex[key] = (int)deduped.size();
            deduped.push_back(n);
        }
        notes = std::move(deduped);
    }

    return notes;
}

// ── Aika-segmentit + pitch-segmentit ─────────────────────────────────────────
std::vector<NoteEvent> PitchQuantizer::quantize(
    const std::vector<RawStarEvent>& raw,
    const std::vector<TimeSegment>& segments,
    const std::vector<PitchSegment>& pitchSegs,
    float songDuration)
{
    if (segments.empty()) return {};

    // ── Esirakennetaan skaalanotit ────────────────────────────────────────────
    struct SegmentCache { std::vector<int> scaleNotes; };
    struct TimeSegCache { std::vector<SegmentCache> pitchCache; };

    std::vector<TimeSegCache> timeCache(segments.size());
    for (int ti = 0; ti < (int)segments.size(); ++ti)
    {
        const StarMapper& m = segments[ti].mapper;
        timeCache[ti].pitchCache.resize(pitchSegs.size());

        if (m.mode == PitchMode::Scale)
        {
            for (int pi = 0; pi < (int)pitchSegs.size(); ++pi)
            {
                timeCache[ti].pitchCache[pi].scaleNotes =
                    StarMapper::getScaleMidiNotes(
                        m.scaleRoot, m.scaleType,
                        pitchSegs[pi].minPitch,
                        pitchSegs[pi].maxPitch,
                        m.customIntervals);
            }
        }
    }

    // ── Käsittele tähdet ──────────────────────────────────────────────────────
    std::vector<NoteEvent> notes;
    notes.reserve(raw.size());

    for (const RawStarEvent& r : raw)
    {
        // Etsi oikea aikasegmentti
        float tf = (songDuration > 0.0f)
            ? std::clamp(r.time / songDuration, 0.0f, 1.0f)
            : 0.0f;

        int ti = (int)segments.size() - 1;
        for (int i = 0; i < (int)segments.size(); ++i)
            if (tf < segments[i].endFrac) { ti = i; break; }

        const StarMapper& mapper = segments[ti].mapper;

        // Etsi oikea pitch-segmentti
        auto [localPitchPos, pitchSeg, pi] =
            resolvePitchSegment(r.pitchPos, pitchSegs);

        NoteEvent n{};
        n.time = r.time;
        n.channel = pi % 16;
        if (n.channel == 9) n.channel = 15;

        if (mapper.mode == PitchMode::RawFrequency)
        {
            n.freq = mapRawFreq(localPitchPos, pitchSeg->minFreq, pitchSeg->maxFreq);
        }
        else if (mapper.mode == PitchMode::NoteGrid)
        {
            int range = pitchSeg->maxPitch - pitchSeg->minPitch;
            int noteIndex = std::clamp(
                (int)std::floor(localPitchPos * (range + 1)), 0, range);
            n.freq = midiToFreq(pitchSeg->minPitch + noteIndex);
        }
        else if (mapper.mode == PitchMode::Scale)
        {
            // ← välimuistista, ei lasketa uudelleen
            const auto& scaleNotes = timeCache[ti].pitchCache[pi].scaleNotes;

            int midi = pitchSeg->minPitch;
            if (!scaleNotes.empty())
            {
                int range = pitchSeg->maxPitch - pitchSeg->minPitch;
                int chromaticMidi = pitchSeg->minPitch + std::clamp(
                    (int)std::floor(localPitchPos * (range + 1)), 0, range);

                int bestMidi = scaleNotes[0];
                int bestDist = std::abs(chromaticMidi - scaleNotes[0]);
                for (int sn : scaleNotes)
                {
                    int dist = std::abs(chromaticMidi - sn);
                    if (dist < bestDist) { bestDist = dist; bestMidi = sn; }
                }
                midi = bestMidi;
            }
            n.freq = midiToFreq(midi);
        }

        // Jälkeen:
        float raw = 0.8f * (1.0f - mapper.dynamicsAmount)
            + r.brightness * mapper.dynamicsAmount;
        n.velocity = 0.15f + raw * 0.85f;
        //n.duration = 0.2f + n.velocity * 0.8f;
        n.duration = 2.0f;
        notes.push_back(n);
    }

    {
        std::map<std::pair<int, int>, int> lastIndex; // avain → indeksi deduped-vektorissa
        std::vector<NoteEvent> deduped;
        const float GAP = 0.05f; // 50ms hengähdystauko nuottien välissä

        for (const auto& n : notes)
        {
            int freqKey = (int)std::round(n.freq * 10);
            auto key = std::make_pair(n.channel, freqKey);
            auto it = lastIndex.find(key);

            if (it != lastIndex.end())
            {
                // Lyhennä edellisen nuotin kesto loppumaan juuri ennen tätä
                NoteEvent& prev = deduped[it->second];
                float maxDur = (n.time - prev.time) - GAP;
                if (maxDur > 0.0f)
                    prev.duration = std::min(prev.duration, maxDur);
            }

            lastIndex[key] = (int)deduped.size();
            deduped.push_back(n);
        }
        notes = std::move(deduped);
    }

    return notes;
}