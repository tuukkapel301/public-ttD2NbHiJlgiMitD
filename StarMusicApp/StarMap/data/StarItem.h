// StarItem.h

#pragma once

#include <QGraphicsItem>
#include <vector>
#include "../../StarMusic/src/data/Star.h"

class StarItem : public QGraphicsItem
{
public:
    void setStars(const std::vector<Star>& stars);

    QRectF boundingRect() const override;
    void paint(QPainter* painter,
               const QStyleOptionGraphicsItem*,
               QWidget*) override;

private:
    std::vector<Star> stars;
    static constexpr int SIZE_BUCKETS = 5;
    std::array<QPainterPath, SIZE_BUCKETS> m_paths;

    QRectF m_boundingRect{0, 0, 800, 600};
};