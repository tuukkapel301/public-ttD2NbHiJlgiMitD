#pragma once
#include "StarMapper.h"

struct TimeSegment {
    float startFrac = 0.0f;   // 0..1 kappaleen kestosta
    float endFrac = 1.0f;
    StarMapper mapper;         // tämän segmentin kaikki asetukset
};