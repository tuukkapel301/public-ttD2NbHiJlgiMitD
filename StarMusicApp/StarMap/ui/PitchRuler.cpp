// ui/PitchRuler.cpp
#include "PitchRuler.h"
#include <QPainter>
#include <cmath>
#include <QWheelEvent>
#include <QMouseEvent>

PitchRuler::PitchRuler(QWidget* parent)
    : QWidget(parent)
{
    setFixedWidth(64);
    setMouseTracking(true);  // hover-kursori jakajille

    PitchSegment s;
    s.startFrac = 0.0f;  s.endFrac  = 1.0f;
    s.minPitch  = 48;    s.maxPitch = 84;
    s.minFreq   = 200.f; s.maxFreq  = 1000.f;
    m_segs.push_back(s);
}

// ── Koordinaattimuunnokset ────────────────────────────────

int   PitchRuler::fracToY(float f) const { return (int)std::round(f * height()); }
float PitchRuler::yToFrac(int y)   const {
    return std::clamp((float)y / (float)std::max(height(), 1), 0.0f, 1.0f);
}

int PitchRuler::dividerAt(int y) const {
    for (int i = 0; i + 1 < (int)m_segs.size(); ++i)
        if (std::abs(y - fracToY(m_segs[i].endFrac)) <= HIT_PX)
            return i;
    return -1;
}

int PitchRuler::segmentAt(int y) const {
    float f = yToFrac(y);
    for (int i = 0; i < (int)m_segs.size(); ++i)
        if (f >= m_segs[i].startFrac && f < m_segs[i].endFrac)
            return i;
    return (int)m_segs.size() - 1;
}

// ── update – luo entries jokaiselle segmentille ──────────

void PitchRuler::update(const StarMapper& mapper, const QRectF& /*vis*/)
{
    entries.clear();
    currentMode      = mapper.mode;
    currentScaleRoot = mapper.scaleRoot;
    currentScaleType = mapper.scaleType;

    for (int si = 0; si < (int)m_segs.size(); ++si)
    {
        const PitchSegment& seg = m_segs[si];
        float segH = seg.endFrac - seg.startFrac;
        if (segH <= 0.0f) continue;

        // localPitchPos 1.0=ylös → rulerFrac=seg.startFrac (yläreuna)
        // localPitchPos 0.0=alas → rulerFrac=seg.endFrac   (alareuna)
        auto toYPos = [&](float localPitchPos) -> float {
            return seg.startFrac + (1.0f - localPitchPos) * segH;
        };

        if (mapper.mode == PitchMode::Scale)
        {
            auto scaleNotes = StarMapper::getScaleMidiNotes(
                mapper.scaleRoot, mapper.scaleType,
                seg.minPitch, seg.maxPitch, mapper.customIntervals);

            int range = seg.maxPitch - seg.minPitch;
            if (range <= 0) continue;

            int step = (range > 48) ? 4 : (range > 24) ? 2 : 1;

            for (int midi = seg.minPitch; midi <= seg.maxPitch; midi += step)
            {
                float lp = (float)(midi - seg.minPitch) / (float)(range + 1);
                bool inScale = std::find(scaleNotes.begin(), scaleNotes.end(), midi)
                               != scaleNotes.end();
                RulerEntry e;
                e.yPos         = toYPos(lp);
                e.midi         = midi;
                e.freq         = midiToFreq(midi);
                e.isRoot       = (midi % 12) == (mapper.scaleRoot % 12);
                e.isScaleNote  = inScale;
                e.showNoteName = inScale;
                entries.push_back(e);
            }
        }
        else if (mapper.mode == PitchMode::NoteGrid)
        {
            int range = seg.maxPitch - seg.minPitch;

            if (range == 0)
            {
                RulerEntry e;
                e.yPos         = toYPos(0.0f);
                e.midi         = seg.minPitch;
                e.freq         = midiToFreq(seg.minPitch);
                e.isRoot       = (seg.minPitch % 12) == 0;
                e.showNoteName = true;
                entries.push_back(e);
                continue;
            }

            int step = (range > 48) ? 4 : (range > 24) ? 2 : 1;

            for (int midi = seg.minPitch; midi <= seg.maxPitch; midi += step)
            {
                float lp = (float)(midi - seg.minPitch) / (float)(range + 1);
                RulerEntry e;
                e.yPos         = toYPos(lp);
                e.midi         = midi;
                e.freq         = midiToFreq(midi);
                e.isRoot       = (midi % 12) == 0;
                e.showNoteName = true;
                entries.push_back(e);
            }
        }
        else if (mapper.mode == PitchMode::RawFrequency)
        {
            int midiBottom = (int)std::floor(69 + 12 * std::log2(seg.minFreq / 440.f));
            int midiTop    = (int)std::ceil (69 + 12 * std::log2(seg.maxFreq / 440.f));
            int midiRange  = midiTop - midiBottom;
            int step = (midiRange > 36) ? 4 : (midiRange > 24) ? 3 : (midiRange > 12) ? 2 : 1;

            for (int midi = midiBottom; midi <= midiTop; midi += step)
            {
                float freq = 440.f * std::pow(2.f, (midi - 69) / 12.f);
                if (freq < seg.minFreq || freq > seg.maxFreq) continue;

                float lp = std::clamp(
                    std::log(freq / seg.minFreq) / std::log(seg.maxFreq / seg.minFreq),
                    0.f, 1.f);

                RulerEntry e;
                e.yPos         = toYPos(lp);
                e.freq         = freq;
                e.midi         = midi;
                e.isRoot       = (midi % 12) == (mapper.scaleRoot % 12);
                e.showNoteName = true;

                QString name = midiToNoteName(midi);
                e.label = (freq >= 1000.f)
                              ? name + " · " + QString::number(freq / 1000.f, 'f', 1) + " kHz"
                              : name + " · " + QString::number((int)std::round(freq)) + " Hz";
                entries.push_back(e);
            }
        }
    }

    QWidget::update();
}

// ── paintEvent ───────────────────────────────────────────

void PitchRuler::paintEvent(QPaintEvent*)
{
    QPainter p(this);
    p.fillRect(rect(), QColor(20, 20, 40, 255));

    // Valitun segmentin tausta
    if (m_selectedSeg < (int)m_segs.size())
    {
        int sy0 = fracToY(m_segs[m_selectedSeg].startFrac);
        int sy1 = fracToY(m_segs[m_selectedSeg].endFrac);
        p.fillRect(1, sy0, width() - 2, sy1 - sy0, QColor(40, 50, 80, 80));
    }

    // Nuottiviivat ja labelit
    const int MIN_PX   = 10;
    int       lastLabelY = -MIN_PX * 2;

    for (const auto& e : entries)
    {
        int y = (int)(e.yPos * height());

        QColor lineColor;
        float  lineWidth;
        if (e.isRoot)           { lineColor = QColor(255, 200,  80, 220); lineWidth = 1.5f; }
        else if (e.isScaleNote) { lineColor = QColor(120, 180, 255, 180); lineWidth = 1.0f; }
        else                    { lineColor = QColor( 80,  80,  80,  80); lineWidth = 0.5f; }

        p.setPen(QPen(lineColor, lineWidth));
        p.drawLine(0, y, width(), y);

        if (e.showNoteName && std::abs(y - lastLabelY) >= MIN_PX)
        {
            p.setPen(e.isRoot ? QColor(255, 220, 100, 230) : QColor(160, 210, 255, 200));
            p.setFont(QFont("Arial", e.isRoot ? 8 : 7));
            QString text = e.label.isEmpty() ? midiToNoteName(e.midi) : e.label;
            p.drawText(2, y - 2, text);
            lastLabelY = y;
        }
    }

    // Segmenttien jakajat
    p.setPen(QPen(QColor(150, 150, 200, 200), 1, Qt::DashLine));
    for (int i = 0; i + 1 < (int)m_segs.size(); ++i)
        p.drawLine(0, fracToY(m_segs[i].endFrac), width(), fracToY(m_segs[i].endFrac));

    // Valitun segmentin kehys
    if (m_selectedSeg < (int)m_segs.size())
    {
        int sy0 = fracToY(m_segs[m_selectedSeg].startFrac);
        int sy1 = fracToY(m_segs[m_selectedSeg].endFrac);
        p.setPen(QPen(QColor(160, 210, 255, 180), 1));
        p.setBrush(Qt::NoBrush);
        p.drawRect(1, sy0, width() - 2, sy1 - sy0 - 1);
    }
}

// ── wheelEvent ───────────────────────────────────────────

void PitchRuler::wheelEvent(QWheelEvent* event)
{
    int segIdx = segmentAt((int)event->position().y());
    PitchSegment& s = m_segs[segIdx];
    const double steps = event->angleDelta().y() / 120.0;

    if (currentMode == PitchMode::NoteGrid || currentMode == PitchMode::Scale)
    {
        int range  = s.maxPitch - s.minPitch;
        int center = (s.minPitch + s.maxPitch) / 2;

        float factor   = (float)std::pow(0.90, steps);
        int   newRange = (int)std::round(range * factor);

        if (steps > 0 && newRange >= range) newRange = range - 1;
        if (steps < 0 && newRange <= range) newRange = range + 1;
        newRange = std::max(0, newRange);

        int newMin = center - newRange / 2;
        int newMax = newMin + newRange;
        if (newMin < 0)   { newMax -= newMin; newMin = 0; }
        if (newMax > 127) { newMin -= (newMax - 127); newMax = 127; }

        s.minPitch = std::clamp(newMin, 0, 127);
        s.maxPitch = std::clamp(newMax, 0, 127);

        if (segIdx == m_selectedSeg)
            emit pitchRangeChanged(s.minPitch, s.maxPitch);
    }
    else  // RawFrequency
    {
        const double factor = std::pow(1.05, -steps);
        float center = std::sqrt(s.minFreq * s.maxFreq);
        float newMin = center / (float)(center / s.minFreq * factor);
        float newMax = center * (float)(s.maxFreq  / center * factor);

        newMin = std::clamp(newMin, 20.f, 10000.f);
        newMax = std::clamp(newMax, 40.f, 20000.f);
        if (newMin >= newMax) { event->accept(); return; }

        s.minFreq = newMin;
        s.maxFreq = newMax;

        if (segIdx == m_selectedSeg)
            emit freqRangeChanged(s.minFreq, s.maxFreq);
    }

    emit pitchSegmentsChanged(m_segs);
    event->accept();
}

// ── mousePressEvent ──────────────────────────────────────

void PitchRuler::mousePressEvent(QMouseEvent* event)
{
    if (event->button() != Qt::LeftButton) return;

    // Jakajan veto – palaa heti, ei aloita pitch-draglia
    int div = dividerAt(event->pos().y());
    if (div >= 0)
    {
        m_dragDiv = div;
        setCursor(Qt::SizeVerCursor);
        event->accept();
        return;
    }

    // Vaihda aktiivinen segmentti tarvittaessa
    int seg = segmentAt(event->pos().y());
    if (seg != m_selectedSeg)
    {
        m_selectedSeg = seg;
        const PitchSegment& s = m_segs[m_selectedSeg];
        emit pitchRangeChanged(s.minPitch, s.maxPitch);
        emit freqRangeChanged(s.minFreq,  s.maxFreq);
        QWidget::update();
    }
    emit selectedSegmentChanged(m_selectedSeg);

    // Aloita pitch-drag valitulle segmentille
    dragging          = true;
    dragStartY        = event->pos().y();
    dragStartMinPitch = m_segs[m_selectedSeg].minPitch;
    dragStartMaxPitch = m_segs[m_selectedSeg].maxPitch;
    dragStartMinFreq  = m_segs[m_selectedSeg].minFreq;
    dragStartMaxFreq  = m_segs[m_selectedSeg].maxFreq;
    setCursor(Qt::ClosedHandCursor);
    event->accept();
}

// ── mouseMoveEvent ───────────────────────────────────────

void PitchRuler::mouseMoveEvent(QMouseEvent* event)
{
    // ── Jakajan veto ──────────────────────────────────────
    if (m_dragDiv >= 0)
    {
        const float MIN_SEG = 0.03f;
        float f = std::clamp(
            yToFrac(event->pos().y()),
            m_segs[m_dragDiv].startFrac   + MIN_SEG,
            m_segs[m_dragDiv + 1].endFrac - MIN_SEG);

        m_segs[m_dragDiv].endFrac       = f;
        m_segs[m_dragDiv + 1].startFrac = f;
        QWidget::update();
        event->accept();
        return;
    }

    // ── Hover-kursori (ei drag) ───────────────────────────
    if (!dragging)
    {
        setCursor(dividerAt(event->pos().y()) >= 0 ? Qt::SizeVerCursor : Qt::ArrowCursor);
        return;
    }

    // ── Pitch-drag aktiiviselle segmentille ───────────────
    PitchSegment& s = m_segs[m_selectedSeg];
    float segH      = s.endFrac - s.startFrac;
    if (segH <= 0.0f) return;

    int   dy        = event->pos().y() - dragStartY;
    float segPixels = segH * height();   // vain segmentin osuus skaalaa

    if (currentMode == PitchMode::NoteGrid || currentMode == PitchMode::Scale)
    {
        int range = dragStartMaxPitch - dragStartMinPitch;

        if (range == 0)
        {
            const int pxPerSemitone = 30;
            int iShift   = -(int)std::round((float)dy / pxPerSemitone);
            int newPitch = std::clamp(dragStartMinPitch + iShift, 0, 127);
            s.minPitch   = newPitch;
            s.maxPitch   = newPitch;
        }
        else
        {
            int iShift = (int)std::round((float)dy / segPixels * range);
            int newMin = dragStartMinPitch + iShift;
            int newMax = dragStartMaxPitch + iShift;

            if (newMin < 0)   { newMax -= newMin; newMin = 0; }
            if (newMax > 127) { newMin -= (newMax - 127); newMax = 127; }
            s.minPitch = newMin;
            s.maxPitch = newMax;
        }
        emit pitchRangeChanged(s.minPitch, s.maxPitch);
    }
    else  // RawFrequency
    {
        float logMin   = std::log2(dragStartMinFreq);
        float logMax   = std::log2(dragStartMaxFreq);
        float shift    = (float)dy / segPixels * (logMax - logMin);

        float newLogMin = logMin + shift;
        float newLogMax = logMax + shift;

        const float logLimitMin = std::log2(20.f);
        const float logLimitMax = std::log2(20000.f);
        if (newLogMin < logLimitMin) { newLogMax += logLimitMin - newLogMin; newLogMin = logLimitMin; }
        if (newLogMax > logLimitMax) { newLogMin -= newLogMax - logLimitMax; newLogMax = logLimitMax; }

        s.minFreq = std::pow(2.f, newLogMin);
        s.maxFreq = std::pow(2.f, newLogMax);
        emit freqRangeChanged(s.minFreq, s.maxFreq);
    }

    emit pitchSegmentsChanged(m_segs);
    event->accept();
}

// ── mouseReleaseEvent ────────────────────────────────────

void PitchRuler::mouseReleaseEvent(QMouseEvent* event)
{
    if (event->button() != Qt::LeftButton) return;

    if (m_dragDiv >= 0)
    {
        m_dragDiv = -1;
        emit pitchSegmentsChanged(m_segs);  // lopullinen arvo vasta tässä
        setCursor(Qt::ArrowCursor);
        event->accept();
        return;
    }

    if (dragging)
    {
        dragging = false;
        setCursor(Qt::ArrowCursor);
        event->accept();
    }
}

// ── mouseDoubleClickEvent ────────────────────────────────

void PitchRuler::mouseDoubleClickEvent(QMouseEvent* event)
{
    if (event->button() != Qt::LeftButton) return;

    int div = dividerAt(event->pos().y());
    if (div >= 0)
        mergeAt(div);
    else
        splitAt(segmentAt(event->pos().y()), yToFrac(event->pos().y()));
    event->accept();
}

// ── splitAt ──────────────────────────────────────────────

void PitchRuler::splitAt(int idx, float frac)
{
    if (idx < 0 || idx >= (int)m_segs.size()) return;

    const float MIN_SEG = 0.05f;
    PitchSegment orig = m_segs[idx];   // kopio ennen muutoksia
    if (frac < orig.startFrac + MIN_SEG || frac > orig.endFrac - MIN_SEG) return;

    // splitFrac: 0=ylös/korkea, 1=alas/matala
    float splitFrac = (frac - orig.startFrac) / (orig.endFrac - orig.startFrac);

    // Yläosa (indeksi idx)  → korkeammat sävelet (pitchPos lähempänä 1.0)
    // Alaosa (indeksi idx+1) → matalammat sävelet (pitchPos lähempänä 0.0)

    // MIDI: minPitch=alas, maxPitch=ylös
    int totalRange = orig.maxPitch - orig.minPitch;
    int splitMidi  = orig.minPitch + (int)std::round((1.0f - splitFrac) * totalRange);
    splitMidi = std::clamp(splitMidi, orig.minPitch + 1, orig.maxPitch - 1);

    // Taajuus: logaritminen jako
    float logMin    = std::log2(orig.minFreq);
    float logMax    = std::log2(orig.maxFreq);
    float splitFreq = std::pow(2.f, logMin + (1.0f - splitFrac) * (logMax - logMin));

    // Yläosa: splitMidi..maxPitch, splitFreq..maxFreq
    PitchSegment upper = orig;
    upper.endFrac  = frac;
    upper.minPitch = splitMidi;
    upper.minFreq  = splitFreq;

    // Alaosa: minPitch..splitMidi-1, minFreq..splitFreq
    PitchSegment lower = orig;
    lower.startFrac = frac;
    lower.maxPitch  = splitMidi - 1;
    lower.maxFreq   = splitFreq;

    m_segs[idx] = upper;
    m_segs.insert(m_segs.begin() + idx + 1, lower);
    m_selectedSeg = idx + 1;

    QWidget::update();
    emit pitchSegmentsChanged(m_segs);
}

// ── mergeAt ──────────────────────────────────────────────

void PitchRuler::mergeAt(int div)
{
    if (div < 0 || div + 1 >= (int)m_segs.size()) return;

    // Yläosa nielee alaosan: yläosa säilyttää maxPitch/maxFreq,
    // alaosalta otetaan minPitch/minFreq ja endFrac
    m_segs[div].endFrac  = m_segs[div + 1].endFrac;
    m_segs[div].minPitch = m_segs[div + 1].minPitch;
    m_segs[div].minFreq  = m_segs[div + 1].minFreq;
    m_segs.erase(m_segs.begin() + div + 1);

    m_selectedSeg = std::clamp(m_selectedSeg, 0, (int)m_segs.size() - 1);
    QWidget::update();
    emit pitchSegmentsChanged(m_segs);
}

void PitchRuler::setSegmentInstrument(int idx, int program)
{
    if (idx >= 0 && idx < (int)m_segs.size())
        m_segs[idx].instrumentProgram = program;
}