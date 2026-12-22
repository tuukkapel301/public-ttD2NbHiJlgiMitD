// loader/TileCache.h
#pragma once

#include <unordered_map>
#include <list>
#include <vector>
#include "TileKey.h"
#include "../../StarMusic/src/data/Star.h"

class TileCache
{
public:
    explicit TileCache(int maxTiles = 100) : maxSize(maxTiles) {}

    bool has(const TileKey& key) const;
    void insert(const TileKey& key, std::vector<Star> stars);
    const std::vector<Star>& get(const TileKey& key);
    void evictFarFrom(int cx, int cy, int radius, int tileN = 32);

private:
    int maxSize;

    // LRU-järjestys: edessä = viimeksi käytetty
    std::list<TileKey> lruList;

    struct Entry
    {
        std::vector<Star> stars;
        std::list<TileKey>::iterator lruIt;
    };

    std::unordered_map<TileKey, Entry> data;

    void evictOne();
};