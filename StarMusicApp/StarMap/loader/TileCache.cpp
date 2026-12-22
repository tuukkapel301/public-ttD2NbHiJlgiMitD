// TileCache.cpp
#include "TileCache.h"
#include <cmath>

bool TileCache::has(const TileKey& key) const
{
    return data.count(key) > 0;
}

void TileCache::insert(const TileKey& key, std::vector<Star> stars)
{
    if (data.count(key)) return; // jo cachessa

    if ((int)data.size() >= maxSize)
        evictOne();

    lruList.push_front(key);
    data[key] = { std::move(stars), lruList.begin() };
}

const std::vector<Star>& TileCache::get(const TileKey& key)
{
    // Siirrä listan eteen (viimeksi käytetty)
    auto& entry = data.at(key);
    lruList.erase(entry.lruIt);
    lruList.push_front(key);
    entry.lruIt = lruList.begin();

    return entry.stars;
}

void TileCache::evictOne()
{
    // Poista viimeksi käytetty (listan loppu)
    TileKey oldest = lruList.back();
    lruList.pop_back();
    data.erase(oldest);
}

void TileCache::evictFarFrom(int cx, int cy, int radius, int tileN)
{
    auto it = data.begin();
    while (it != data.end())
    {
        const TileKey& k = it->first;

        int dx = std::abs(k.tx - cx);
        dx = std::min(dx, tileN - dx); // X-wrap
        int dy = std::abs(k.ty - cy);
        dy = std::min(dy, tileN - dy); // Y-wrap

        if (dx > radius || dy > radius)
        {
            lruList.erase(it->second.lruIt);
            it = data.erase(it);
        }
        else ++it;
    }
}