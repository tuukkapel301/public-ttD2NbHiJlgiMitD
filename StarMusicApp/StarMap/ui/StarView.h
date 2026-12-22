// ui/StarView.h

#pragma once

#include <QGraphicsView>
#include <vector>
#include <QSet>
#include "../data/StarItem.h"
#include "../loader/TileManager.h"
#include "../loader/TileKey.h"
#include "../shared/ViewportMapper.h"
#include "../../StarMusic/src/mapping/StarMapper.h"
#include "../../StarMusic/src/mapping/TimeSegment.h"   // ← lisätty
#include "../../StarMusic/src/music/PitchQuantizer.h"
#include "../../StarMusic/src/music/Sequencer.h"
#include <QTimer>
#include <QPushButton>
#include "PitchRuler.h"
#include "TimeRuler.h"                                 // ← lisätty
#include "SkyMiniMap.h"
#include "CustomScaleEditor.h"
#include <QComboBox>
#include <QSpinBox>
#include <QLabel>

class StarView : public QGraphicsView
{
    Q_OBJECT

public:
    StarView(QWidget* parent = nullptr);

protected:
    void wheelEvent(QWheelEvent* event) override;
    void scrollContentsBy(int dx, int dy) override;
    void showEvent(QShowEvent* event) override;
    void resizeEvent(QResizeEvent* event) override;
    void mousePressEvent(QMouseEvent* event) override;
    void mouseReleaseEvent(QMouseEvent* event) override;
    void mouseMoveEvent(QMouseEvent* event) override;
    void drawForeground(QPainter* painter, const QRectF&) override;
    bool eventFilter(QObject* obj, QEvent* event) override;

private:
    // ── Scene ─────────────────────────────────────────────
    QGraphicsScene* scene;
    StarItem*       starItem    = nullptr;
    TileManager*    tileManager = nullptr;

    static const int TILE_N = 32;
    int tileX(float x);
    int tileY(float y);
    void updateVisibleStars();

    // ── Musiikki ──────────────────────────────────────────
    Sequencer*        sequencer      = nullptr;
    QTimer*           musicDebounce  = nullptr;
    QTimer*           playbackPoller = nullptr;
    QTimer*           cursorTimer    = nullptr;
    std::vector<Star> lastVisibleStars;
    QRectF            lastVis;
    void triggerMusic();

    // ── Segmentit & mapper ───────────────────────────────
    std::vector<TimeSegment> m_segments;       // ← pääasiallinen tila
    int                      m_selectedSegment = 0;
    float                    m_songDuration    = 6.0f;
    std::vector<PitchSegment> m_pitchSegments;

    // Helperit: palauttaa viittauksen valitun segmentin mapperiin
    StarMapper&       activeMapper()       { return m_segments[m_selectedSegment].mapper; }
    const StarMapper& activeMapper() const { return m_segments[m_selectedSegment].mapper; }

    // Synkkaa segmentit TimeRulerille (moodivärit ym.)
    void syncSegmentsToRuler();

    // ── UI – napit & kontrollit ───────────────────────────
    QPushButton* btnPlay     = nullptr;
    QPushButton* btnStop     = nullptr;
    QPushButton* btnRawFreq  = nullptr;
    QPushButton* btnNoteGrid = nullptr;
    QPushButton* btnScale    = nullptr;
    QComboBox*   comboScale  = nullptr;
    QComboBox*   comboRoot   = nullptr;
    QSpinBox*    spinBPM     = nullptr;
    QSpinBox*    spinBeats   = nullptr;
    QLabel*      labelBPM    = nullptr;
    QLabel*      labelBeats  = nullptr;

    void updateButtons();
    void updateModeButtons();
    void setMode(PitchMode mode);

    // ── Widgetit ──────────────────────────────────────────
    PitchRuler*        pitchRuler        = nullptr;
    TimeRuler*         timeRuler         = nullptr;   // ← lisätty
    SkyMiniMap*        skyMiniMap        = nullptr;
    QPushButton*       btnMap            = nullptr;
    CustomScaleEditor* customScaleEditor = nullptr;
    QSlider* sliderDynamics  = nullptr;
    QLabel*  labelDynamics   = nullptr;

    void repositionMiniMap();

    // ── Hiiri & rotaatio ──────────────────────────────────
    bool   leftButtonDown  = false;
    bool   rightButtonDown = false;
    bool   isRotating      = false;
    QPoint lastRotatePos;

    bool m_updatingStars  = false;
    bool m_zoomScheduled  = false;

    // ── Musiikkialueen kahvat ─────────────────────────────
    float m_musicTopFrac    = 0.0f;
    float m_musicBottomFrac = 1.0f;

    enum class MusicEdgeDrag { None, Top, Bottom };
    MusicEdgeDrag m_musicEdgeDrag = MusicEdgeDrag::None;

    // ── Vakiot ────────────────────────────────────────────
    static const int TIME_RULER_H  = 18;   // ← lisätty
    static const int BUTTON_BAR_H  = 64;   // ← lisätty (oli TOP_BAR_H)
    static const int TOP_BAR_H     = BUTTON_BAR_H + TIME_RULER_H;  // = 54
    static const int BOTTOM_BAR_H  = 44;

    // ── Instrumenttivalikot ───────────────────────────────────
    QComboBox* comboInstr1 = nullptr;   // kanava 0
    QLabel*    labelInstr1 = nullptr;
};

// Lisää StarView.cpp:n alkuun (ennen konstruktoria)
struct MidiInstrument { const char* name; int program; };

static const std::vector<MidiInstrument> kMidiInstruments = {
    // Pianot
    { "Acoustic Grand Piano",  0  },
    { "Bright Acoustic Piano", 1  },
    { "Electric Grand Piano",  2  },
    { "Honky-tonk Piano",      3  },
    { "Rhodes Piano",          4  },
    { "Harpsichord",           6  },
    // Koskettimet
    { "Celesta",               8  },
    { "Glockenspiel",          9  },
    { "Music Box",             10 },
    { "Vibraphone",            11 },
    { "Marimba",               12 },
    { "Xylophone",             13 },
    { "Tubular Bells",         14 },
    // Urut
    { "Drawbar Organ",         16 },
    { "Church Organ",          19 },
    { "Accordion",             21 },
    { "Harmonica",             22 },
    // Kitarat
    { "Acoustic Guitar (nylon)",24 },
    { "Acoustic Guitar (steel)",25 },
    { "Electric Guitar (clean)",27 },
    { "Electric Guitar (jazz)", 26 },
    { "Distortion Guitar",     30 },
    // Basso
    { "Acoustic Bass",         32 },
    { "Electric Bass (finger)",33 },
    { "Fretless Bass",         35 },
    { "Slap Bass",             36 },
    // Jouset
    { "Violin",                40 },
    { "Viola",                 41 },
    { "Cello",                 42 },
    { "Contrabass",            43 },
    { "String Ensemble",       48 },
    { "Synth Strings",         50 },
    // Kuoro
    { "Choir Aahs",            52 },
    { "Voice Oohs",            53 },
    { "Synth Voice",           54 },
    // Puhaltimet
    { "Trumpet",               56 },
    { "Trombone",              57 },
    { "Tuba",                  58 },
    { "French Horn",           60 },
    { "Brass Section",         61 },
    // Puupuhaltimet
    { "Soprano Sax",           64 },
    { "Alto Sax",              65 },
    { "Tenor Sax",             66 },
    { "Clarinet",              71 },
    { "Flute",                 73 },
    { "Recorder",              74 },
    { "Pan Flute",             75 },
    { "Shakuhachi",            77 },
    { "Ocarina",               79 },
    // Synth
    { "Synth Lead (square)",   80 },
    { "Synth Lead (sawtooth)", 81 },
    { "Synth Pad (warm)",      89 },
    { "Choir Pad",             91 },
    // Maailman soittimet
    { "Sitar",                 104},
    { "Banjo",                 105},
    { "Shamisen",              106},
    { "Koto",                  107},
    { "Kalimba",               108},
    // Lyömäsoittimet
    { "Steel Drums",           114},
    { "Woodblock",             115},
    { "Taiko Drum",            116},
    };