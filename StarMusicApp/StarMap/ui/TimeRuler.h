// TimeRuler.h

#pragma once
#include <QWidget>
#include <vector>
#include "../../StarMusic/src/mapping/TimeSegment.h"

class TimeRuler : public QWidget
{
    Q_OBJECT
public:
    explicit TimeRuler(QWidget* parent = nullptr);

    void setSegments(const std::vector<TimeSegment>& segs);
    const std::vector<TimeSegment>& segments() const { return m_segs; }

    void setSelectedIndex(int idx);
    int  selectedIndex() const { return m_selected; }

signals:
    void segmentSelected(int index);
    void segmentsChanged(const std::vector<TimeSegment>& segs);

protected:
    void paintEvent(QPaintEvent*) override;
    void mousePressEvent(QMouseEvent*) override;
    void mouseMoveEvent(QMouseEvent*) override;
    void mouseReleaseEvent(QMouseEvent*) override;
    void mouseDoubleClickEvent(QMouseEvent*) override;
    void contextMenuEvent(QContextMenuEvent*) override;

private:
    std::vector<TimeSegment> m_segs;
    int m_selected = 0;
    int m_dragDiv  = -1;   // vedetään jakajaa, -1 = ei vetoa

    static constexpr int HIT_PX  = 7;   // osumavyöhyke pikseleinä

    int   fracToX(float f) const;
    float xToFrac(int x)   const;
    int   dividerAt(int x)  const;  // palauttaa jakajan indeksin tai -1
    int   segmentAt(int x)  const;  // palauttaa segmentin indeksin

    static QString modeName(PitchMode m);
    static QColor  modeFill(PitchMode m, bool selected);

    void splitAt(int segIdx, float frac);
    void mergeAt(int divIdx);
};