// shared/ViewportMapper.h
#pragma once

#include <vector>
#include <QRectF>
#include "../../StarMusic/src/data/Star.h"
#include "../../StarMusic/src/data/RawStarEvent.h"

class ViewportMapper
{
public:
    static std::vector<RawStarEvent> toRawEvents(
        const std::vector<Star>& inView,
        const QRectF& vis,
        float songDuration = 5.0f,
        float magFloor = 0.0f,
        float velMin = 0.1f);
};