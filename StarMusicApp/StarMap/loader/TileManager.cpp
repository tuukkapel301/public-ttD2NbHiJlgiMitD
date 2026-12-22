// TileManager.cpp
#include "TileManager.h"
#include <iostream>

TileManager::TileManager(const std::string& tilesDir, QObject* parent)
    : QObject(parent)
    , cache(100)
    , loader(tilesDir)
{}

void TileManager::requestTiles(const QSet<TileKey>& needed, int cx, int cy)
{
    for (const auto& key : needed)
    {
        // Tarkista ensin lukkolukolla — ei blokkaa muita lukijoita
        {
            QReadLocker readLock(&m_lock);
            if (cache.has(key) || loading.contains(key))
                continue;
        }

        // Kirjoituslukko vain insertin ajaksi
        {
            QWriteLocker writeLock(&m_lock);
            // Tarkista uudelleen — toinen säie on voinut ehtia välissä
            if (cache.has(key) || loading.contains(key))
                continue;
            loading.insert(key);
        }

        QtConcurrent::run([this, key, cx, cy]() {
            loadTile(key, cx, cy);
        });
    }
}

void TileManager::loadTile(TileKey key, int cx, int cy)
{
    // Tiedoston luku tapahtuu kokonaan ilman lukkoa
    auto stars = loader.load(key);

    {
        QWriteLocker writeLock(&m_lock);
        cache.insert(key, std::move(stars));
        cache.evictFarFrom(cx, cy, 6, 32);
        loading.remove(key);
    }

    emit tilesReady();
}

std::vector<Star> TileManager::getStars(const QSet<TileKey>& tiles)
{
    QReadLocker readLock(&m_lock);  // ← lukkolukko, ei eksklusiivinen

    std::vector<Star> result;
    for (const auto& key : tiles)
    {
        if (cache.has(key))
        {
            const auto& stars = cache.get(key);
            result.insert(result.end(), stars.begin(), stars.end());
        }
    }
    return result;
}

std::vector<Star> TileManager::getStarsTile(const TileKey& key)
{
    QReadLocker readLock(&m_lock);  // ← lukkolukko
    if (!cache.has(key)) return {};
    return cache.get(key);
}