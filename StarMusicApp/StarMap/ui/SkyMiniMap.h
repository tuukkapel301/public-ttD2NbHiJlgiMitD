#pragma once

#include <QWidget>
#include <QImage>
#include <QPolygonF>
#include <QPoint>

class QGraphicsView;

class SkyMiniMap : public QWidget
{
    Q_OBJECT

public:
    // Marginaalit karttakuvan ympärillä
    static constexpr int MAP_X = 4;
    static constexpr int MAP_Y = 4;

    // Resize-kahvan koko vasemmassa alakulmassa
    static constexpr int HANDLE_SIZE = 14;

    // Koko-rajat
    static constexpr int MIN_W = 100;
    static constexpr int MIN_H =  54;

    explicit SkyMiniMap(QGraphicsView* view, QWidget* parent = nullptr);

    void updateFromView();

    // Kartta-alueen mitat (riippuvat widgetin koosta)
    int mapW() const { return width()  - MAP_X * 2; }
    int mapH() const { return height() - MAP_Y * 2; }

signals:
    // StarView kuuntelee tätä sijoittaakseen widgetin uudelleen
    void sizeChanged();

protected:
    void paintEvent(QPaintEvent* event) override;
    void mousePressEvent(QMouseEvent* event) override;
    void mouseMoveEvent(QMouseEvent* event) override;
    void mouseReleaseEvent(QMouseEvent* event) override;

private:
    QGraphicsView* m_view;
    QImage    m_mapImage;   // skaalattu karttakuva
    QPolygonF m_viewPoly;
    double    m_cx = 0.5;
    double    m_cy = 0.5;

    // Resize-tila
    bool   m_resizing   = false;
    QPoint m_resizeStart;   // hiiren sijainti painalluksen alussa
    int    m_startW = 0;    // widgetin leveys painalluksen alussa
    int    m_startH = 0;

    double toMapX(double xNorm) const { return MAP_X + xNorm * mapW(); }
    double toMapY(double yNorm) const { return MAP_Y + yNorm * mapH(); }

    bool inResizeHandle(const QPoint& pos) const;
    void rescaleImage();
    void drawViewport(QPainter& p) const;
};