// StarItem.cpp

#include "StarItem.h"
#include <QPainter>

void StarItem::setStars(const std::vector<Star>& s)
{
    for (auto& path : m_paths)
        path = QPainterPath();

    constexpr float STAR_SIZE_MIN = 0.025f;  // ← SIZE_MIN → STAR_SIZE_MIN
    constexpr float STAR_SIZE_MAX = 0.150f;  // ← SIZE_MAX → STAR_SIZE_MAX

    for (const auto& star : s)
    {
        float x    = star.x * 800.0f;
        float y    = (1.0f - star.y) * 600.0f;
        float size = std::max(STAR_SIZE_MIN, STAR_SIZE_MAX - star.magnitude * 0.012f);

        float t      = (size - STAR_SIZE_MIN) / (STAR_SIZE_MAX - STAR_SIZE_MIN);
        int   bucket = std::clamp((int)(t * SIZE_BUCKETS), 0, SIZE_BUCKETS - 1);

        m_paths[bucket].addEllipse(QPointF(x, y), size, size);
    }

    update();
}

QRectF StarItem::boundingRect() const
{
    // Kattaa monta maailmankopiota molempiin suuntiin
    return QRectF(-800.0f * 50, -600.0f, 800.0f * 100, 600.0f * 3);
}

void StarItem::paint(QPainter* painter,
                     const QStyleOptionGraphicsItem*,
                     QWidget*)
{
    painter->setPen(Qt::NoPen);

    // Kirkkaammat tähdet hieman läpinäkyvämpiä
    const std::array<QColor, 5> colors = {
        QColor(255, 255, 255, 255),  // pienin = kirkkain
        QColor(240, 240, 255, 230),
        QColor(220, 225, 255, 200),
        QColor(200, 210, 255, 170),
        QColor(180, 195, 255, 140),  // suurin = himmeämpi
    };

    for (int i = 0; i < SIZE_BUCKETS; ++i)
    {
        if (m_paths[i].isEmpty()) continue;
        painter->setBrush(colors[i]);
        painter->drawPath(m_paths[i]);  // ← yksi kutsu per luokka
    }
}