// NoteEvent.h

#pragma once

struct NoteEvent
{
    float time;      // seconds
    float freq;      // Hz
    float velocity;  // 0–1
    float duration;
    int   channel = 0;
};