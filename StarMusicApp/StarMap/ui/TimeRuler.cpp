// TimeRuler.cpp

#include "TimeRuler.h"
#include <QPainter>
#include <QMouseEvent>
#include <QContextMenuEvent>
#include <QMenu>
#include <algorithm>
#include <cmath>

TimeRuler::TimeRuler(QWidget* parent)
    : QWidget(parent)
{
    setFixedHeight(18);
    setCursor(Qt::ArrowCursor);
    setMouseTracking(true);

    TimeSegment s;
    m_segs.push_back(s);
}

void TimeRuler::setSegments(const std::vector<TimeSegment>& segs)
{
    m_segs    = segs;
    m_selected = std::clamp(m_selected, 0, (int)m_segs.size() - 1);
    QWidget::update();
}

void TimeRuler::setSelectedIndex(int idx)
{
    m_selected = std::clamp(idx, 0, (int)m_segs.size() - 1);
    QWidget::update();
}

// ── Apufunktiot ──────────────────────────────────────────

int TimeRuler::fracToX(float f) const
{
    return (int)std::round(f * std::max(width(), 1));
}

float TimeRuler::xToFrac(int x) const
{
    return std::clamp((float)x / (float)std::max(width(), 1), 0.0f, 1.0f);
}

int TimeRuler::dividerAt(int x) const
{
    for (int i = 0; i + 1 < (int)m_segs.size(); ++i)
        if (std::abs(x - fracToX(m_segs[i].endFrac)) <= HIT_PX)
            return i;
    return -1;
}

int TimeRuler::segmentAt(int x) const
{
    float f = xToFrac(x);
    for (int i = 0; i < (int)m_segs.size(); ++i)
        if (f >= m_segs[i].startFrac && f < m_segs[i].endFrac)
            return i;
    return (int)m_segs.size() - 1;
}

QString TimeRuler::modeName(PitchMode m)
{
    switch (m)
    {
    case PitchMode::RawFrequency: return "Raw Hz";
    case PitchMode::NoteGrid:     return "Note Grid";
    case PitchMode::Scale:        return "Scale";
    }
    return {};
}

QColor TimeRuler::modeFill(PitchMode m, bool selected)
{
    int L = selected ? 85 : 45;
    switch (m)
    {
    case PitchMode::RawFrequency: return QColor(20, L + 15, 20);
    case PitchMode::NoteGrid:     return QColor(20, 20, L + 30);
    case PitchMode::Scale:        return QColor(L + 15, 20, L + 15);
    }
    return QColor(35, 35, 35);
}

// ── Piirto ───────────────────────────────────────────────

void TimeRuler::paintEvent(QPaintEvent*)
{
    QPainter p(this);
    p.fillRect(rect(), QColor(12, 12, 22));

    static const char* noteNames[] =
        {"C","C#","D","D#","E","F","F#","G","G#","A","A#","B"};

    for (int i = 0; i < (int)m_segs.size(); ++i)
    {
        const auto& s  = m_segs[i];
        int  x0  = fracToX(s.startFrac) + 1;
        int  x1  = fracToX(s.endFrac)   - 1;
        bool sel = (i == m_selected);
        if (x1 <= x0) continue;

        // Tausta
        p.fillRect(x0, 1, x1 - x0, height() - 2, modeFill(s.mapper.mode, sel));

        // Valintakehys
        if (sel)
        {
            p.setPen(QPen(QColor(160, 210, 255, 200), 1));
            p.setBrush(Qt::NoBrush);
            p.drawRect(x0, 1, x1 - x0 - 1, height() - 3);
        }

        // Teksti
        QString label = modeName(s.mapper.mode);
        if (s.mapper.mode == PitchMode::Scale)
            label += " · " + QString(noteNames[s.mapper.scaleRoot % 12]);

        p.setPen(sel ? Qt::white : QColor(170, 170, 170));
        p.setFont(QFont("Arial", 7));
        p.drawText(QRect(x0 + 4, 0, x1 - x0 - 8, height()),
                   Qt::AlignVCenter | Qt::AlignLeft, label);
    }

    // Jakajat
    p.setPen(QPen(QColor(150, 150, 180, 210), 2));
    for (int i = 0; i + 1 < (int)m_segs.size(); ++i)
    {
        int dx = fracToX(m_segs[i].endFrac);
        p.drawLine(dx, 0, dx, height());
    }
}

// ── Hiiritapahtumat ──────────────────────────────────────

void TimeRuler::mousePressEvent(QMouseEvent* event)
{
    if (event->button() != Qt::LeftButton) return;

    int div = dividerAt(event->pos().x());
    if (div >= 0)
    {
        m_dragDiv = div;
        setCursor(Qt::SizeHorCursor);
    }
    else
    {
        int seg = segmentAt(event->pos().x());
        if (seg != m_selected)
        {
            m_selected = seg;
            QWidget::update();
            emit segmentSelected(m_selected);
        }
    }
    event->accept();
}

void TimeRuler::mouseMoveEvent(QMouseEvent* event)
{
    if (m_dragDiv >= 0)
    {
        const float MIN_SEG = 0.02f;
        float f = std::clamp(xToFrac(event->pos().x()),
                             m_segs[m_dragDiv].startFrac     + MIN_SEG,
                             m_segs[m_dragDiv + 1].endFrac   - MIN_SEG);

        m_segs[m_dragDiv].endFrac       = f;
        m_segs[m_dragDiv + 1].startFrac = f;
        QWidget::update();
        event->accept();
        return;
    }

    setCursor(dividerAt(event->pos().x()) >= 0 ? Qt::SizeHorCursor : Qt::ArrowCursor);
}

void TimeRuler::mouseReleaseEvent(QMouseEvent* event)
{
    if (event->button() == Qt::LeftButton && m_dragDiv >= 0)
    {
        m_dragDiv = -1;
        setCursor(Qt::ArrowCursor);
        emit segmentsChanged(m_segs);
        event->accept();
    }
}

void TimeRuler::mouseDoubleClickEvent(QMouseEvent* event)
{
    if (event->button() != Qt::LeftButton) return;

    int div = dividerAt(event->pos().x());
    if (div >= 0)
    {
        // Tuplaklikkaus jakajalla → poista jako, vasen mapper jää
        mergeAt(div);
    }
    else
    {
        // Tuplaklikkaus tyhjällä alueella → jaa segmentti
        splitAt(segmentAt(event->pos().x()), xToFrac(event->pos().x()));
    }
    event->accept();
}

void TimeRuler::contextMenuEvent(QContextMenuEvent* event)
{
    int div = dividerAt(event->pos().x());
    QMenu menu(this);

    if (div >= 0)
    {
        auto* act = menu.addAction("Poista jako");
        if (menu.exec(event->globalPos()) == act)
            mergeAt(div);
    }
    else
    {
        auto* act = menu.addAction("Jaa tästä kohdasta");
        if (menu.exec(event->globalPos()) == act)
            splitAt(segmentAt(event->pos().x()), xToFrac(event->pos().x()));
    }
    event->accept();
}

// ── Segmenttien muokkaus ──────────────────────────────────

void TimeRuler::splitAt(int idx, float frac)
{
    if (idx < 0 || idx >= (int)m_segs.size()) return;

    const float MIN_SEG = 0.02f;
    auto& orig = m_segs[idx];
    if (frac < orig.startFrac + MIN_SEG || frac > orig.endFrac - MIN_SEG) return;

    // Oikea puoli perii vasemman mappen (käyttäjä muuttaa sen erikseen)
    TimeSegment right = orig;
    right.startFrac   = frac;
    orig.endFrac      = frac;

    m_segs.insert(m_segs.begin() + idx + 1, right);
    m_selected = idx + 1;

    QWidget::update();
    emit segmentsChanged(m_segs);
    emit segmentSelected(m_selected);
}

void TimeRuler::mergeAt(int div)
{
    if (div < 0 || div + 1 >= (int)m_segs.size()) return;

    // Vasen segmentti nielaisee oikean - oikean mapper menetetään
    m_segs[div].endFrac = m_segs[div + 1].endFrac;
    m_segs.erase(m_segs.begin() + div + 1);
    m_selected = std::clamp(m_selected, 0, (int)m_segs.size() - 1);

    QWidget::update();
    emit segmentsChanged(m_segs);
    emit segmentSelected(m_selected);
}