#include "SkyMiniMap.h"

#include <QGraphicsView>
#include <QPainter>
#include <QPainterPath>
#include <QMouseEvent>
#include <cmath>
#include <algorithm>

SkyMiniMap::SkyMiniMap(QGraphicsView* view, QWidget* parent)
    : QWidget(parent)
    , m_view(view)
{
    // Ei enää täysin läpinäkyvä hiiritapahtumille –
    // käsitellään resize itse, muu kulkee ohi koska
    // minimap on nurkkassa eikä peitä tähtikenttää merkittävästi.
    setAttribute(Qt::WA_NoSystemBackground);
    setAutoFillBackground(false);

    resize(192, 100); // oletuskoko
    rescaleImage();
}

void SkyMiniMap::rescaleImage()
{
    QImage raw(":/maps/NE1_50M_SR_W.jpg");
    if (!raw.isNull())
        m_mapImage = raw.scaled(mapW(), mapH(),
                                Qt::IgnoreAspectRatio,
                                Qt::SmoothTransformation);
}

void SkyMiniMap::updateFromView()
{
    if (!m_view) return;

    QRect vp = m_view->viewport()->rect();

    m_viewPoly.clear();
    for (const QPoint& corner : { vp.topLeft(), vp.topRight(),
                                 vp.bottomRight(), vp.bottomLeft() })
    {
        QPointF s = m_view->mapToScene(corner);
        m_viewPoly << QPointF(s.x() / 800.0, s.y() / 600.0);
    }

    QPointF c = m_view->mapToScene(vp.center());
    m_cx = c.x() / 800.0;
    m_cy = c.y() / 600.0;

    update();
}

bool SkyMiniMap::inResizeHandle(const QPoint& pos) const
{
    // Vasen alakulma
    QRect handle(0, height() - HANDLE_SIZE, HANDLE_SIZE, HANDLE_SIZE);
    return handle.contains(pos);
}

void SkyMiniMap::mousePressEvent(QMouseEvent* event)
{
    if (event->button() == Qt::LeftButton && inResizeHandle(event->pos()))
    {
        m_resizing    = true;
        m_resizeStart = event->globalPosition().toPoint();
        m_startW      = width();
        m_startH      = height();
        setCursor(Qt::SizeBDiagCursor);
        event->accept();
        return;
    }
    QWidget::mousePressEvent(event);
}

void SkyMiniMap::mouseMoveEvent(QMouseEvent* event)
{
    if (m_resizing)
    {
        QPoint delta = event->globalPosition().toPoint() - m_resizeStart;

        // Maksimi = vanhemman koko miinus pieni marginaali
        int maxW = m_view ? m_view->viewport()->width() - 20 : 800;
        int maxH = m_view ? m_view->viewport()->height() - 75 : 400;

        int newW = std::clamp(m_startW - delta.x(), MIN_W, maxW);
        int newH = std::clamp(m_startH + delta.y(), MIN_H, maxH);

        resize(newW, newH);
        rescaleImage();

        if (parentWidget())
            parentWidget()->update();

        emit sizeChanged();
        event->accept();
        return;
    }

    // Näytä resize-kursori kun hover käyttäen tarkistusta
    if (inResizeHandle(event->pos()))
        setCursor(Qt::SizeBDiagCursor);
    else
        unsetCursor();

    QWidget::mouseMoveEvent(event);
}

void SkyMiniMap::mouseReleaseEvent(QMouseEvent* event)
{
    if (m_resizing)
    {
        m_resizing = false;
        unsetCursor();
        event->accept();
        return;
    }
    QWidget::mouseReleaseEvent(event);
}

void SkyMiniMap::drawViewport(QPainter& p) const
{
    auto toPixels = [&](const QPolygonF& poly) -> QPolygonF
    {
        QPolygonF px;
        for (const QPointF& pt : poly)
            px << QPointF(toMapX(pt.x()), toMapY(pt.y()));
        return px;
    };

    auto drawPoly = [&](const QPolygonF& poly)
    {
        p.setPen(QPen(QColor(220, 60, 60, 230), 1.5));
        p.setBrush(QColor(220, 60, 60, 25));
        p.drawPolygon(poly);
    };

    drawPoly(toPixels(m_viewPoly));

    bool needsRight = false, needsLeft = false;
    for (const QPointF& pt : m_viewPoly)
    {
        if (pt.x() > 1.0) needsRight = true;
        if (pt.x() < 0.0) needsLeft  = true;
    }
    if (needsRight)
    {
        QPolygonF w = m_viewPoly;
        for (QPointF& pt : w) pt.rx() -= 1.0;
        drawPoly(toPixels(w));
    }
    if (needsLeft)
    {
        QPolygonF w = m_viewPoly;
        for (QPointF& pt : w) pt.rx() += 1.0;
        drawPoly(toPixels(w));
    }

    // Crosshair
    double cxPx = toMapX(std::fmod(m_cx + 1.0, 1.0));
    double cyPx = toMapY(std::clamp(m_cy, 0.0, 1.0));
    p.setPen(QPen(QColor(220, 60, 60, 230), 1.5));
    p.drawLine(QPointF(cxPx - 5, cyPx), QPointF(cxPx + 5, cyPx));
    p.drawLine(QPointF(cxPx, cyPx - 5), QPointF(cxPx, cyPx + 5));
}

void SkyMiniMap::paintEvent(QPaintEvent*)
{
    QPainter p(this);
    p.setRenderHint(QPainter::Antialiasing);

    // Pyöristetty kehys
    QPainterPath bg;
    bg.addRoundedRect(QRectF(0, 0, width(), height()), 6, 6);
    p.fillPath(bg, QColor(0, 0, 0, 160));
    p.setPen(QPen(QColor(80, 100, 140, 120), 1));
    p.drawPath(bg);

    // Kartta
    p.setClipRect(QRect(MAP_X, MAP_Y, mapW(), mapH()));
    if (!m_mapImage.isNull())
        p.drawImage(MAP_X, MAP_Y, m_mapImage);
    else
        p.fillRect(QRect(MAP_X, MAP_Y, mapW(), mapH()), QColor(0, 10, 30));

    drawViewport(p);
    p.setClipping(false);

    // Resize-kahva vasemmassa alakulmassa – pieni kolmio
    p.setPen(Qt::NoPen);
    p.setBrush(QColor(160, 180, 220, 120));
    QPolygonF handle;
    handle << QPointF(0,            height())
           << QPointF(HANDLE_SIZE,  height())
           << QPointF(0,            height() - HANDLE_SIZE);
    p.drawPolygon(handle);
}