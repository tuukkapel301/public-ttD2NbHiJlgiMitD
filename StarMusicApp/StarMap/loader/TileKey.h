// TileKey.h
#pragma once
#include <functional>

struct TileKey
{
    int tx, ty;

    bool operator==(const TileKey& o) const
    {
        return tx == o.tx && ty == o.ty;
    }
};

// Tarvitaan QSet:iä ja unordered_map:ia varten
namespace std
{
    template<>
    struct hash<TileKey>
    {
        size_t operator()(const TileKey& k) const
        {
            return std::hash<int>()(k.tx) ^ (std::hash<int>()(k.ty) << 16);
        }
    };
}