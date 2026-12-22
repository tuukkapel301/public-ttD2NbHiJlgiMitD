// StarLoader.cpp

#include "StarLoader.h"
#include <fstream>
#include <sstream>
#include <iostream>

std::vector<Star> loadAllStars(const std::string& path)
{
    std::vector<Star> stars;
    std::ifstream file(path);

    if (!file.is_open())
    {
        std::cerr << "Could not open file: " << path << std::endl;
        return stars;
    }

    std::string line;
    std::getline(file, line); // skip header

    while (std::getline(file, line))
    {
        std::stringstream ss(line);
        std::string item;

        Star s;
        std::getline(ss, item, ','); s.x = std::stof(item);
        std::getline(ss, item, ','); s.y = std::stof(item);
        std::getline(ss, item, ','); s.magnitude = std::stof(item);

        stars.push_back(s);
    }

    std::cout << "Loaded stars: " << stars.size() << std::endl;
    return stars;
}