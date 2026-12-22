// ViewportMapper.cpp
#include "ViewportMapper.h"

#include <algorithm>
#include <cmath>
#include <iostream>

std::vector<RawStarEvent> ViewportMapper::toRawEvents(
    const std::vector<Star>& inView,
    const QRectF& vis,
    float songDuration,
    float magFloor,
    float velMin)
{
    if (inView.empty()) return {};

    // Laske min/max silmukan ULKOPUOLELLA
    magFloor = 0.0f;
    float magMin = magFloor; // alaraja on nyt säädettävä
    float magMax = inView[0].magnitude;
    for (const auto& s : inView)
        magMax = std::max(magMax, s.magnitude);

    float magRange = (magMax - magMin) > 0.01f ? (magMax - magMin) : 1.0f;

    std::vector<RawStarEvent> events;
    for (const auto& s : inView)
    {
        float sx = s.x * 800.0f;
        float sy = (1.0f - s.y) * 600.0f;

        RawStarEvent e{};
        e.time     = ((sx - vis.left()) / vis.width()) * songDuration;
        e.pitchPos = 1.0f - (float)((sy - vis.top()) / vis.height());
        e.pitchPos = std::clamp(e.pitchPos, 0.0f, 1.0f);

        float t = (s.magnitude - magMin) / magRange;
        velMin = 0.02f;
        e.brightness = std::clamp(1.0f - t * (1.0f - velMin), velMin, 1.0f);

        events.push_back(e);
    }

    std::sort(events.begin(), events.end(),
              [](const RawStarEvent& a, const RawStarEvent& b)
              { return a.time < b.time; });

    return events;
}