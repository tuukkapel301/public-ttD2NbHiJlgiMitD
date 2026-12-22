// ui/PitchRuler.h
#pragma once
#include <QWidget>
#include <vector>
#include "../../StarMusic/src/mapping/StarMapper.h"
#include "../../StarMusic/src/mapping/PitchSegment.h"

class PitchRuler : public QWidget
{
    Q_OBJECT
public:
    explicit PitchRuler(QWidget* parent = nullptr);

    void update(const StarMapper& mapper, const QRectF& vis);

    const std::vector<PitchSegment>& pitchSegments() const { return m_segs; }
    int selectedSegment() const { return m_selectedSeg; }

    struct RulerEntry {
        float   yPos         = 0.f;
        int     midi         = 0;
        float   freq         = 0.f;
        bool    isRoot       = false;
        bool    isScaleNote  = false;
        bool    showNoteName = false;
        QString label;
    };
    std::vector<RulerEntry> entries;

signals:
    void freqRangeChanged(float minFreq, float maxFreq);
    void pitchRangeChanged(int minPitch, int maxPitch);
    void pitchSegmentsChanged(const std::vector<PitchSegment>&);
    void selectedSegmentChanged(int segIdx);

protected:
    void paintEvent(QPaintEvent*) override;
    void wheelEvent(QWheelEvent* event) override;
    void mousePressEvent(QMouseEvent* event) override;
    void mouseMoveEvent(QMouseEvent* event) override;
    void mouseReleaseEvent(QMouseEvent* event) override;
    void mouseDoubleClickEvent(QMouseEvent* event) override;

private:
    std::vector<PitchSegment> m_segs;
    int  m_selectedSeg = 0;
    int  m_dragDiv     = -1;

    static constexpr int HIT_PX = 6;

    // Mode-tieto mapper-kutsuja varten
    PitchMode  currentMode      = PitchMode::RawFrequency;
    int        currentScaleRoot = 60;
    ScaleType  currentScaleType = ScaleType::Major;

    // Pitch-drag
    bool  dragging        = false;
    int   dragStartY      = 0;
    float dragStartMinFreq  = 0.f;
    float dragStartMaxFreq  = 0.f;
    int   dragStartMinPitch = 0;
    int   dragStartMaxPitch = 0;

    int   fracToY(float f)  const;
    float yToFrac(int y)    const;
    int   dividerAt(int y)  const;
    int   segmentAt(int y)  const;

    void splitAt(int segIdx, float frac);
    void mergeAt(int divIdx);

    static float midiToFreq(int midi) {
        return 440.f * std::pow(2.f, (midi - 69) / 12.f);
    }
    static QString midiToNoteName(int midi) {
        static const char* names[] =
            {"C","C#","D","D#","E","F","F#","G","G#","A","A#","B"};
        return QString("%1%2").arg(names[midi % 12]).arg(midi / 12 - 1);
    }

    void setSegmentInstrument(int idx, int program);
};