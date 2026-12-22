// TileManager.h
#pragma once

#include <QObject>
#include <QMutex>
#include <QSet>
#include <QtConcurrent>
#include <vector>
#include "TileKey.h"
#include "TileCache.h"
#include "TileLoader.h"
#include "../../StarMusic/src/data/Star.h"
#include <QReadWriteLock>

class TileManager : public QObject
{
    Q_OBJECT

public:
    explicit TileManager(const std::string& tilesDir, QObject* parent = nullptr);

    // StarView kutsuu tätä aina kun näkymä muuttuu
    void requestTiles(const QSet<TileKey>& needed, int cx, int cy);

    // Palauttaa kaikki cachessa olevat tähdet annetuista tiileistä
    std::vector<Star> getStars(const QSet<TileKey>& tiles);

    std::vector<Star> getStarsTile(const TileKey& key);

signals:
    void tilesReady(); // → StarView päivittää näkymän

private:
    TileCache cache;
    TileLoader loader;
    QReadWriteLock m_lock;

    QSet<TileKey> loading; // lataus käynnissä näille tiileille

    void loadTile(TileKey key, int cx, int cy);
};