// TileLoader.h
#pragma once

#include <vector>
#include <string>
#include "TileKey.h"
#include "../../StarMusic/src/data/Star.h"

class TileLoader
{
public:
    explicit TileLoader(const std::string& tilesDir) : dir(tilesDir) {}

    // Lataa yhden tiilen tähdet levyltä
    // Palauttaa tyhjän vektorin jos tiedostoa ei ole
    std::vector<Star> load(const TileKey& key) const;

private:
    std::string dir;

    std::string pathFor(const TileKey& key) const;
};