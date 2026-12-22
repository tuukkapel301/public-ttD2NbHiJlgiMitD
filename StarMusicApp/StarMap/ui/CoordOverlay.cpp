#include "CoordOverlay.h"

#include <QGraphicsView>
#include <QPainter>
#include <QPainterPath>
#include <QTransform>
#include <QFont>
#include <cmath>
#include <algorithm>

static constexpr int   W        = 160;   // widgetin leveys
static constexpr int   H        = 170;   // widgetin korkeus
static constexpr int   CX       = W / 2; // kompassiruusun keskipiste X
static constexpr int   CY       = 68;    // kompassiruusun keskipiste Y
static constexpr int   R        = 46;    // ruusun säde
static constexpr double RAD     = M_PI / 180.0;

CoordOverlay::CoordOverlay(QGraphicsView* view, QWidget* parent)
    : QWidget(parent)
    , m_view(view)
{
    // Ei vastaanota hiiriklikkauksia – rullaus/drag menee läpi
    setAttribute(Qt::WA_TransparentForMouseEvents);

    // Tausta läpinäkyvä
    setAttribute(Qt::WA_NoSystemBackground);
    setAutoFillBackground(false);

    setFixedSize(W, H);
}

// ──────────────────────────────────────────────────────────────
void CoordOverlay::updateFromView()
{
    if (!m_view) return;

    // Viewport-keskipiste scene-koordinaateissa
    QPointF center = m_view->mapToScene(
        m_view->viewport()->rect().center());

    double xNorm = center.x() / 800.0;
    double yNorm = 1.0 - center.y() / 600.0;

    // Normalisoitukoordinaatit → RA / Dec
    m_ra  = xNorm * 360.0;
    m_dec = yNorm * 180.0 - 90.0;

    // RA wrappaus 0–360
    m_ra = std::fmod(m_ra, 360.0);
    if (m_ra < 0.0) m_ra += 360.0;

    // Dec rajaus
    m_dec = std::clamp(m_dec, -90.0, 90.0);

    // Rotaatiokulma view-transformista
    QTransform t = m_view->transform();
    // m11 = cos(θ)*scaleX, m12 = sin(θ)*scaleX
    // → atan2 antaa rotaatiokulman radiaaneina
    m_rotDeg = std::atan2(t.m12(), t.m11()) * (180.0 / M_PI);

    update(); // pyydä uudelleenpiirto
}

// ──────────────────────────────────────────────────────────────
// Apufunktio: piirrä yksi ilmansuunta
// ──────────────────────────────────────────────────────────────
static void drawCardinal(QPainter& p, const QString& label,
                         double angleDeg, bool primary)
{
    double rad  = angleDeg * RAD;
    double sinA = std::sin(rad);
    double cosA = std::cos(rad);

    // Linja keskeltä kohti reunaa
    QPointF inner(sinA *  6,  -cosA *  6);
    QPointF outer(sinA * (R - 10), -cosA * (R - 10));

    QPen linePen(primary ? QColor(180, 210, 255, 200)
                         : QColor(120, 140, 180, 150),
                 primary ? 1.5 : 1.0);
    p.setPen(linePen);
    p.drawLine(inner, outer);

    // Tekstin sijoitus
    QPointF tPos(sinA * (R + 2), -cosA * (R + 2));

    QFont f("Courier New", primary ? 9 : 7);
    f.setBold(primary);
    p.setFont(f);
    p.setPen(primary ? QColor(220, 235, 255)
                     : QColor(140, 155, 190));

    // Suorakulmio tekstille, keskitetty tPos:n ympärille
    QRectF tr(tPos.x() - 10, tPos.y() - 8, 20, 16);
    p.drawText(tr, Qt::AlignCenter, label);
}

// ──────────────────────────────────────────────────────────────
void CoordOverlay::paintEvent(QPaintEvent*)
{
    QPainter p(this);
    p.setRenderHint(QPainter::Antialiasing);

    // ── Taustaruutu (pyöristetty, himmeä) ────────────────────
    QPainterPath bg;
    bg.addRoundedRect(QRectF(0, 0, W, H), 10, 10);
    p.fillPath(bg, QColor(0, 5, 15, 170));
    p.setPen(QPen(QColor(80, 110, 170, 100), 1));
    p.drawPath(bg);

    // ── Kompassiruusu ────────────────────────────────────────
    p.save();
    p.translate(CX, CY);
    p.rotate(-m_rotDeg); // kompensoi view-rotaatio → N aina taivaallinen pohjoinen

    // Ulkokehä
    p.setPen(QPen(QColor(80, 110, 170, 120), 1));
    p.setBrush(Qt::NoBrush);
    p.drawEllipse(QPoint(0, 0), R, R);

    // Väliviivat (45° välein)
    p.setPen(QPen(QColor(80, 110, 170, 80), 1, Qt::DotLine));
    for (int deg = 0; deg < 360; deg += 45)
    {
        double rad  = deg * RAD;
        double sinA = std::sin(rad);
        double cosA = std::cos(rad);
        p.drawLine(QPointF(sinA * 8, -cosA * 8),
                   QPointF(sinA * (R - 2), -cosA * (R - 2)));
    }

    // Pääilmansuunnat
    drawCardinal(p, "N",   0.0, true);
    drawCardinal(p, "S", 180.0, false);
    // Tähtikartan x kasvaa oikealle = RA kasvaa = Itä oikealla
    drawCardinal(p, "E",  90.0, false);
    drawCardinal(p, "W", 270.0, false);

    // Pohjoisen nuoli (sininen kolmio)
    {
        QPolygonF tri;
        tri << QPointF( 0,    -(R - 8))
            << QPointF( 5,    -(R - 20))
            << QPointF(-5,    -(R - 20));
        p.setBrush(QColor(100, 160, 255, 220));
        p.setPen(Qt::NoPen);
        p.drawPolygon(tri);
    }

    // Etelän nuoli (punainen kolmio)
    {
        QPolygonF tri;
        tri << QPointF( 0,    (R - 8))
            << QPointF( 5,    (R - 20))
            << QPointF(-5,    (R - 20));
        p.setBrush(QColor(220, 80, 80, 180));
        p.setPen(Qt::NoPen);
        p.drawPolygon(tri);
    }

    // Keskipiste
    p.setBrush(QColor(200, 220, 255, 200));
    p.setPen(Qt::NoPen);
    p.drawEllipse(QPoint(0, 0), 3, 3);

    p.restore();

    // ── Koordinaatit ─────────────────────────────────────────

    // RA → tunnit, minuutit, sekunnit
    double raH   = m_ra / 15.0;
    int    raHr  = static_cast<int>(raH);
    int    raMin = static_cast<int>((raH - raHr) * 60.0);
    double raSec = ((raH - raHr) * 60.0 - raMin) * 60.0;

    // Dec → asteet, minuutit
    char   decSign = (m_dec >= 0.0) ? '+' : '-';
    double absDec  = std::abs(m_dec);
    int    decDeg  = static_cast<int>(absDec);
    int    decMin  = static_cast<int>((absDec - decDeg) * 60.0);

    QString raStr  = QString("RA   %1h %2m %3s")
        .arg(raHr,  2, 10, QChar(' '))
        .arg(raMin, 2, 10, QChar('0'))
        .arg(raSec, 4, 'f', 1, QChar('0'));

    QString decStr = QString("Dec  %1%2° %3'")
        .arg(decSign)
        .arg(decDeg, 2, 10, QChar(' '))
        .arg(decMin, 2, 10, QChar('0'));

    QFont mono("Courier New", 8);
    p.setFont(mono);

    // Koordinaattilaatikko
    int boxTop = CY + R + 12;
    p.setPen(QPen(QColor(60, 80, 130, 100), 1));
    p.setBrush(QColor(0, 5, 20, 120));
    p.drawRoundedRect(QRect(8, boxTop, W - 16, 40), 5, 5);

    p.setPen(QColor(160, 195, 255));
    p.drawText(QRect(12, boxTop + 5,  W - 20, 16), Qt::AlignLeft, raStr);
    p.drawText(QRect(12, boxTop + 21, W - 20, 16), Qt::AlignLeft, decStr);
}