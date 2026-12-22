#pragma once

#include <QWidget>

class QGraphicsView;

// Kompassi + koordinaattinäyttö, piirtyy suoraan StarView:n päälle.
// Läpinäkyvä hiiritapahtumille – ei häiritse rullaamista tai zoomausta.
class CoordOverlay : public QWidget
{
    Q_OBJECT

public:
    explicit CoordOverlay(QGraphicsView* view, QWidget* parent = nullptr);

    // Kutsu aina kun näkymä muuttuu (updateVisibleStars, resize…)
    void updateFromView();

    static constexpr int   W        = 160;   // widgetin leveys
    static constexpr int   H        = 170;   // widgetin korkeus
    static constexpr int   CX       = W / 2; // kompassiruusun keskipiste X
    static constexpr int   CY       = 68;    // kompassiruusun keskipiste Y
    static constexpr int   R        = 46;    // ruusun säde
    static constexpr double RAD     = M_PI / 180.0;

protected:
    void paintEvent(QPaintEvent* event) override;

private:
    QGraphicsView* m_view;

    double m_ra    = 0.0;   // astetta, 0–360
    double m_dec   = 0.0;   // astetta, -90–+90
    double m_rotDeg = 0.0;  // view-rotaatio asteina (kompassiruusua varten)
};