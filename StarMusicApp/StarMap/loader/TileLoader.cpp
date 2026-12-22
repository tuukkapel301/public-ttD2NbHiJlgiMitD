// TileLoader.cpp
#include "TileLoader.h"
#include <fstream>
#include <sstream>
#include <iostream>

std::string TileLoader::pathFor(const TileKey& key) const
{
    return dir + "/tile_" + std::to_string(key.tx)
    + "_" + std::to_string(key.ty) + ".csv";
}

std::vector<Star> TileLoader::load(const TileKey& key) const
{
    std::vector<Star> stars;
    std::string path = pathFor(key);

    std::ifstream file(path);
    if (!file.is_open())
    {
        // Tyhjä tiili — ei tähtiä tällä alueella, ei virhe
        return stars;
    }

    std::string line;
    std::getline(file, line); // ohita header

    while (std::getline(file, line))
    {
        std::stringstream ss(line);
        std::string item;

        Star s;
        std::getline(ss, item, ','); s.x         = std::stof(item);
        std::getline(ss, item, ','); s.y         = std::stof(item);
        std::getline(ss, item, ','); s.magnitude = std::stof(item);

        stars.push_back(s);
    }

    return stars;
}