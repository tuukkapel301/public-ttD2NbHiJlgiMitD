// RawStarEvent.h
#pragma once

struct RawStarEvent
{
    float time;        // 0..songDuration
    float pitchPos;    // 0..1 jatkuva Y
    float brightness;  // magnitude → brightness
};