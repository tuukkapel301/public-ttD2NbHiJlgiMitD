// ui/StarView.cpp

#include "StarView.h"
#include <QWheelEvent>
#include <iostream>
#include <algorithm>
#include <QGraphicsView>
#include <QPainter>
#include <QPainterPath>
#include <QTransform>
#include <QFont>
#include <cmath>
#include <QKeyEvent>
#include <QApplication>

StarView::StarView(QWidget* parent)
    : QGraphicsView(parent)
{
    // ── 1. Peruswidgetit ──────────────────────────────────
    sequencer     = new Sequencer();
    musicDebounce = new QTimer(this);
    pitchRuler    = new PitchRuler(this);
    pitchRuler->move(0, 0);
    // konstruktorissa
    qApp->installEventFilter(this);

    connect(pitchRuler, &PitchRuler::freqRangeChanged,
            this, [this](float minF, float maxF)
            {
                activeMapper().minFreq = minF;
                activeMapper().maxFreq = maxF;
                pitchRuler->update(activeMapper(), lastVis);
                viewport()->update();
            });

    connect(pitchRuler, &PitchRuler::pitchRangeChanged,
            this, [this](int minP, int maxP)
            {
                activeMapper().grid.minPitch = minP;
                activeMapper().grid.maxPitch = maxP;
                pitchRuler->update(activeMapper(), lastVis);
                viewport()->update();
                if (sequencer->isPlaying())
                    musicDebounce->start();
            });

    // StarView.cpp – konstruktorissa
    connect(pitchRuler, &PitchRuler::pitchSegmentsChanged,
            this, [this](const std::vector<PitchSegment>& segs)
            {
                std::vector<PitchSegment> merged = segs;
                for (int i = 0; i < (int)merged.size(); ++i)
                    if (i < (int)m_pitchSegments.size())
                        merged[i].instrumentProgram = m_pitchSegments[i].instrumentProgram;
                m_pitchSegments = merged;

                if (sequencer->isPlaying())
                    musicDebounce->start();
            });

    connect(pitchRuler, &PitchRuler::selectedSegmentChanged,
            this, [this](int segIdx)
            {
                if (segIdx < 0 || segIdx >= (int)m_pitchSegments.size()) return;
                // Päivitä combo näyttämään tämän segmentin instrumentti
                int prog = m_pitchSegments[segIdx].instrumentProgram;
                QSignalBlocker sb(comboInstr1);
                for (int i = 0; i < comboInstr1->count(); ++i)
                    if (comboInstr1->itemData(i).toInt() == prog)
                    { comboInstr1->setCurrentIndex(i); break; }
            });


    customScaleEditor = new CustomScaleEditor(this);
    customScaleEditor->hide();

    connect(customScaleEditor, &CustomScaleEditor::intervalsChanged,
            this, [this](std::vector<int> intervals)
            {
                activeMapper().customIntervals = intervals;
                pitchRuler->update(activeMapper(), lastVis);
                if (sequencer->isPlaying())
                    musicDebounce->start();
            });

    musicDebounce->setSingleShot(true);
    musicDebounce->setInterval(400);
    connect(musicDebounce, &QTimer::timeout, this, &StarView::triggerMusic);

    playbackPoller = new QTimer(this);
    playbackPoller->setInterval(100);
    connect(playbackPoller, &QTimer::timeout, this, [this]()
            {
                if (!sequencer->isPlaying())
                {
                    playbackPoller->stop();
                    updateButtons();
                }
            });

    // ── 2. Scene ──────────────────────────────────────────
    scene = new QGraphicsScene(this);
    setScene(scene);
    setSceneRect(-800.0f * 50, -600.0f, 800.0f * 100, 600.0f * 100);
    setDragMode(QGraphicsView::ScrollHandDrag);
    setBackgroundBrush(Qt::black);
    setViewportMargins(64, TOP_BAR_H, 0, BOTTOM_BAR_H);

    starItem = new StarItem();
    scene->addItem(starItem);

    // ── 3. Segmentit – alustetaan ennen scale/centerOn ───
    {
        TimeSegment defaultSeg;
        defaultSeg.startFrac                  = 0.0f;
        defaultSeg.endFrac                    = 1.0f;
        defaultSeg.mapper.mode                = PitchMode::RawFrequency;
        defaultSeg.mapper.scaleRoot           = 60;
        defaultSeg.mapper.scaleType           = ScaleType::Custom;
        defaultSeg.mapper.customIntervals     = {};
        defaultSeg.mapper.grid.minPitch       = 0;
        defaultSeg.mapper.grid.maxPitch       = 127;
        defaultSeg.mapper.minFreq             = 200.0f;
        defaultSeg.mapper.maxFreq             = 1000.0f;
        m_segments.push_back(defaultSeg);
    }

    {
        PitchSegment defaultPitch;
        defaultPitch.startFrac = 0.0f;
        defaultPitch.endFrac   = 1.0f;
        defaultPitch.minPitch  = 48;
        defaultPitch.maxPitch  = 84;
        defaultPitch.minFreq   = 200.0f;
        defaultPitch.maxFreq   = 1000.0f;
        m_pitchSegments.push_back(defaultPitch);
    }

    m_songDuration    = 6.0f;
    m_selectedSegment = 0;

    // ── 4. TimeRuler ──────────────────────────────────────
    timeRuler = new TimeRuler(this);
    timeRuler->setSegments(m_segments);
    timeRuler->setSelectedIndex(0);

    connect(timeRuler, &TimeRuler::segmentSelected,
            this, [this](int idx)
            {
                m_selectedSegment = std::clamp(idx, 0, (int)m_segments.size() - 1);
                // Päivitä kaikki kontrollit valitun segmentin mukaan
                updateModeButtons();
                updateButtons();
                pitchRuler->update(activeMapper(), lastVis);
                viewport()->update();
            });

    connect(timeRuler, &TimeRuler::segmentsChanged,
            this, [this](const std::vector<TimeSegment>& segs)
            {
                m_segments        = segs;
                m_selectedSegment = std::clamp(m_selectedSegment, 0,
                                               (int)m_segments.size() - 1);
                if (sequencer->isPlaying())
                    musicDebounce->start();
                viewport()->update();
            });

    // ── 5. Tile & minikartta ──────────────────────────────
    tileManager = new TileManager("../../tiles", this);
    connect(tileManager, &TileManager::tilesReady,
            this, &StarView::updateVisibleStars);

    skyMiniMap = new SkyMiniMap(this, this);
    skyMiniMap->raise();
    skyMiniMap->show();

    connect(skyMiniMap, &SkyMiniMap::sizeChanged,
            this, &StarView::repositionMiniMap);

    btnMap = new QPushButton("🌍", this);
    btnMap->setFixedSize(26, 26);
    btnMap->setToolTip("Näytä/piilota minikartta");
    btnMap->setStyleSheet(R"(
        QPushButton {
            background: rgba(0,0,0,140);
            border: 1px solid rgba(80,100,140,120);
            border-radius: 5px;
            font-size: 14px;
            color: white;
            padding: 0px;
        }
        QPushButton:hover   { background: rgba(40,60,100,180); }
        QPushButton:checked { background: rgba(20,40,80,200); }
    )");
    btnMap->setCheckable(true);
    btnMap->setChecked(false);
    skyMiniMap->setVisible(false);

    connect(btnMap, &QPushButton::toggled, this, [this](bool checked)
            {
                skyMiniMap->setVisible(checked);
                repositionMiniMap();
            });

    // ── 6. Zoom ja centerointi ───────────────────────────
    float x = (180.0f / 360.0f) * 800.0f;
    float y = (1.0f - (0.0f + 90.0f) / 180.0f) * 600.0f;
    scale(64, 64);
    centerOn(x, y);

    // ── 7. Napit ──────────────────────────────────────────
    btnPlay = new QPushButton("▶  Play", this);
    btnStop = new QPushButton("■  Stop", this);

    const QString base = R"(
        QPushButton {
            border-radius: 6px;
            padding: 4px 12px;
            font-size: 12px;
            color: white;
            border: none;
        }
    )";
    btnPlay->setStyleSheet(base + "QPushButton { background: #2d6a4f; }"
                                  "QPushButton:hover { background: #3a8a63; }");
    btnStop->setStyleSheet(base + "QPushButton { background: #7b2d2d; }"
                                  "QPushButton:hover { background: #9e3a3a; }");
    btnPlay->setFixedSize(72, 28);
    btnStop->setFixedSize(72, 28);

    connect(btnPlay, &QPushButton::clicked, this, [this]() {
        triggerMusic();
        updateButtons();
    });
    connect(btnStop, &QPushButton::clicked, this, [this]() {
        sequencer->stop();
        cursorTimer->stop();
        viewport()->update();
        updateButtons();
    });

    const QString modeBase = R"(
    QPushButton {
        border-radius: 5px;
        padding: 4px 10px;
        font-size: 11px;
        color: white;
        border: 1px solid rgba(100,100,140,160);
        background: rgba(40,40,70,200);
    }
    QPushButton:hover   { background: rgba(60,60,100,220); }
    QPushButton:checked { background: rgba(60,120,200,220);
                          border: 1px solid rgba(100,160,255,200); }
)";

    btnRawFreq  = new QPushButton("Raw Hz",    this);
    btnNoteGrid = new QPushButton("Note Grid", this);
    btnScale    = new QPushButton("Scale",     this);

    for (auto* btn : {btnRawFreq, btnNoteGrid, btnScale})
    {
        btn->setCheckable(true);
        btn->setStyleSheet(modeBase);
        btn->setFixedHeight(24);
    }

    connect(btnRawFreq,  &QPushButton::clicked, this,
            [this]{ setMode(PitchMode::RawFrequency); });
    connect(btnNoteGrid, &QPushButton::clicked, this,
            [this]{ setMode(PitchMode::NoteGrid); });
    connect(btnScale,    &QPushButton::clicked, this, [this]{
        activeMapper().scaleType = ScaleType::Major;
        setMode(PitchMode::Scale);
    });

    updateModeButtons();

    // ── 8. Comboboksit ────────────────────────────────────
    const QString comboStyle = R"(
    QComboBox {
        background: rgba(40,40,70,200);
        border: 1px solid rgba(100,100,140,160);
        border-radius: 5px;
        color: white;
        font-size: 11px;
        padding: 0px 6px;
    }
    QComboBox::drop-down { border: none; }
    QComboBox QAbstractItemView {
        background: #1a1a2e;
        color: white;
        selection-background-color: rgba(60,120,200,200);
    }
)";

    comboScale = new QComboBox(this);
    comboScale->addItem("Major",           (int)ScaleType::Major);
    comboScale->addItem("Minor",           (int)ScaleType::Minor);
    comboScale->addItem("Pentatonic Maj",  (int)ScaleType::PentatonicMajor);
    comboScale->addItem("Pentatonic Min",  (int)ScaleType::PentatonicMinor);
    comboScale->addItem("Harmonic Min",    (int)ScaleType::HarmonicMinor);
    comboScale->addItem("Melodic Min",     (int)ScaleType::MelodicMinor);
    comboScale->addItem("Harmonic Maj",    (int)ScaleType::HarmonicMajor);
    comboScale->addItem("Custom",          (int)ScaleType::Custom);
    comboScale->setFixedHeight(24);
    comboScale->setStyleSheet(comboStyle);

    comboRoot = new QComboBox(this);
    const QStringList noteNames = {"C","C#","D","D#","E","F","F#","G","G#","A","A#","B"};
    for (int i = 0; i < 12; ++i)
        comboRoot->addItem(noteNames[i], 60 + i);
    comboRoot->setFixedHeight(24);
    comboRoot->setStyleSheet(comboStyle);

    connect(comboScale, QOverload<int>::of(&QComboBox::currentIndexChanged),
            this, [this]()
            {
                activeMapper().scaleType = (ScaleType)comboScale->currentData().toInt();
                pitchRuler->update(activeMapper(), lastVis);
                syncSegmentsToRuler();   // päivitä TimeRuler väreineen
                updateButtons();
                if (sequencer->isPlaying()) musicDebounce->start();
            });

    connect(comboRoot, QOverload<int>::of(&QComboBox::currentIndexChanged),
            this, [this]()
            {
                activeMapper().scaleRoot = comboRoot->currentData().toInt();
                pitchRuler->update(activeMapper(), lastVis);
                syncSegmentsToRuler();
                if (sequencer->isPlaying()) musicDebounce->start();
            });

    // ── 9. BPM-ohjaimet ───────────────────────────────────
    labelBPM = new QLabel("BPM:", this);
    labelBPM->setStyleSheet("color: black; font-size: 11px;");

    spinBPM = new QSpinBox(this);
    spinBPM->setRange(20, 300);
    spinBPM->setValue(120);
    spinBPM->setFixedSize(80, 24);
    spinBPM->setStyleSheet(comboStyle);

    labelBeats = new QLabel("Iskuja:", this);
    labelBeats->setStyleSheet("color: black; font-size: 11px;");

    spinBeats = new QSpinBox(this);
    spinBeats->setRange(1, 64);
    spinBeats->setValue(16);
    spinBeats->setFixedSize(80, 24);
    spinBeats->setStyleSheet(comboStyle);

    auto updateTempo = [this]() {
        int bpm    = spinBPM->value();
        int beats  = spinBeats->value();
        m_songDuration = beats * (60.0f / bpm);   // ← globaali kesto
        if (sequencer->isPlaying())
            musicDebounce->start();
    };
    connect(spinBPM,   QOverload<int>::of(&QSpinBox::valueChanged), this, updateTempo);
    connect(spinBeats, QOverload<int>::of(&QSpinBox::valueChanged), this, updateTempo);
    updateTempo();

    // ── 9b. Instrumenttivalikot ───────────────────────────────
    labelInstr1 = new QLabel("Instr:", this);
    labelInstr1->setStyleSheet("color: white; font-size: 11px;");

    comboInstr1 = new QComboBox(this);
    comboInstr1->setFixedHeight(24);
    comboInstr1->setStyleSheet(comboStyle);
    int defaultIndex = 0;
    for (int i = 0; i < (int)kMidiInstruments.size(); ++i)
    {
        comboInstr1->addItem(kMidiInstruments[i].name,
                             kMidiInstruments[i].program);
        if (kMidiInstruments[i].program == 40)  // Violin oletuksena
            defaultIndex = i;
    }
    comboInstr1->setCurrentIndex(defaultIndex);

    connect(comboInstr1, QOverload<int>::of(&QComboBox::currentIndexChanged),
            this, [this]()
            {
                int seg = pitchRuler->selectedSegment();   // ← lisää getter PitchRuleriin
                if (seg < 0 || seg >= (int)m_pitchSegments.size()) return;
                m_pitchSegments[seg].instrumentProgram = comboInstr1->currentData().toInt();
                // Aseta heti jos soi
                int ch = seg % 16; if (ch == 9) ch = 15;
                sequencer->setInstrument(ch, comboInstr1->currentData().toInt());
            });

    // ── Dynamiikka-slider ──────────────────────────────────────
    labelDynamics = new QLabel("Dyn:", this);
    labelDynamics->setStyleSheet("color: white; font-size: 11px;");

    sliderDynamics = new QSlider(Qt::Horizontal, this);
    sliderDynamics->setRange(0, 100);
    sliderDynamics->setValue(0);          // oletuksena tasainen dynamiikka
    sliderDynamics->setFixedSize(100, 20);
    sliderDynamics->setToolTip("0 = tasainen dynamiikka, 100 = täysi magnitudivaihteltu");
    sliderDynamics->setStyleSheet(R"(
            QSlider::groove:horizontal {
                height: 4px;
                background: rgba(80,80,120,180);
                border-radius: 2px;
            }
            QSlider::handle:horizontal {
                width: 12px; height: 12px;
                margin: -4px 0;
                background: rgba(100,160,255,220);
                border-radius: 6px;
            }
            QSlider::sub-page:horizontal {
                background: rgba(80,140,220,180);
                border-radius: 2px;
            }
        )");

    connect(sliderDynamics, &QSlider::valueChanged, this, [this](int val) {
        float amount = val / 100.0f;
        // Päivitetään kaikki segmentit yhtä aikaa –
        // jokainen segmentti jakaa saman dynamiikka-asetuksen
        for (auto& seg : m_segments)
            seg.mapper.dynamicsAmount = amount;
        if (sequencer->isPlaying())
            musicDebounce->start();
    });

    // ── 10. Kursoriajastin ───────────────────────────────
    cursorTimer = new QTimer(this);
    cursorTimer->setInterval(33);
    connect(cursorTimer, &QTimer::timeout, this, [this]() {
        viewport()->update();
    });

    updateButtons();
}

// ── Apufunktio: synkkaa segmentit TimeRulerille ──────────

void StarView::syncSegmentsToRuler()
{
    if (!timeRuler) return;
    timeRuler->setSegments(m_segments);
    timeRuler->setSelectedIndex(m_selectedSegment);
}

void StarView::repositionMiniMap()
{
    const int margin = 24;
    btnMap->move(width() - btnMap->width() - margin, 8);
    if (skyMiniMap->isVisible())
        skyMiniMap->move(width() - skyMiniMap->width() - margin,
                         8 + btnMap->height() + 4);
}

int StarView::tileX(float x)
{
    int t = (int)std::floor(x * TILE_N);
    return ((t % TILE_N) + TILE_N) % TILE_N;
}

int StarView::tileY(float y)
{
    int t = (int)(y * TILE_N);
    return std::clamp(t, 0, TILE_N - 1);
}

void StarView::showEvent(QShowEvent* event)
{
    QGraphicsView::showEvent(event);
    if (pitchRuler)
    {
        pitchRuler->move(0, viewport()->pos().y());
        pitchRuler->setFixedHeight(viewport()->height());
    }
    updateVisibleStars();
}

void StarView::resizeEvent(QResizeEvent* event)
{
    QGraphicsView::resizeEvent(event);

    if (pitchRuler)
    {
        pitchRuler->move(0, viewport()->pos().y());
        pitchRuler->setFixedHeight(viewport()->height());
    }

    customScaleEditor->move(64, height() - customScaleEditor->height() - 8);
    customScaleEditor->setFixedWidth(width() - 64);

    repositionMiniMap();
    updateButtons();
}

void StarView::scrollContentsBy(int dx, int dy)
{
    QGraphicsView::scrollContentsBy(dx, dy);
    updateVisibleStars();
}

void StarView::wheelEvent(QWheelEvent* event)
{
    const double steps = event->angleDelta().y() / 120.0;
    const double scaleFactor = std::pow(1.05, std::abs(steps));

    if (event->angleDelta().y() > 0)
    {
        scale(scaleFactor, scaleFactor);
    }
    else
    {
        scale(1.0 / scaleFactor, 1.0 / scaleFactor);

        QRectF vis = mapToScene(viewport()->rect()).boundingRect();
        float xmin = vis.left()   / 800.0f;
        float xmax = vis.right()  / 800.0f;
        float ymin = std::clamp(1.0f - (float)vis.bottom() / 600.0f, 0.0f, 1.0f);
        float ymax = std::clamp(1.0f - (float)vis.top()    / 600.0f, 0.0f, 1.0f);

        QSet<TileKey> needed;
        for (int tx = (int)std::floor(xmin * TILE_N);
             tx <= (int)std::floor(xmax * TILE_N); ++tx)
            for (int ty = std::clamp((int)(ymin * TILE_N), 0, TILE_N - 1);
                 ty <= std::clamp((int)(ymax * TILE_N), 0, TILE_N - 1); ++ty)
                needed.insert({((tx % TILE_N) + TILE_N) % TILE_N, ty});

        auto stars = tileManager->getStars(needed);
        int inViewCount = 0;
        for (const auto& s : stars)
        {
            float sx = s.x * 800.0f;
            float sy = (1.0f - s.y) * 600.0f;
            if (sx >= vis.left() && sx <= vis.right() &&
                sy >= vis.top()  && sy <= vis.bottom())
                ++inViewCount;
        }
        if (inViewCount > 1500)
        {
            scale(scaleFactor, scaleFactor);
            return;
        }
    }
    updateVisibleStars();
}

void StarView::mousePressEvent(QMouseEvent* event)
{
    if (event->button() == Qt::LeftButton)  leftButtonDown  = true;
    if (event->button() == Qt::RightButton) rightButtonDown = true;

    if (leftButtonDown && rightButtonDown)
    {
        isRotating    = true;
        lastRotatePos = event->pos();
        setDragMode(QGraphicsView::NoDrag);
        setCursor(Qt::SizeAllCursor);
        event->accept();
        return;
    }

    {
        const int HIT = 12;
        double h      = viewport()->height();
        int topVpY    = (int)(m_musicTopFrac    * h);
        int botVpY    = (int)(m_musicBottomFrac * h);
        int vy        = event->pos().y();

        bool nearTop = std::abs(vy - topVpY) <= HIT;
        bool nearBot = std::abs(vy - botVpY) <= HIT;

        if (event->button() == Qt::LeftButton && (nearTop || nearBot))
        {
            m_musicEdgeDrag = nearTop ? MusicEdgeDrag::Top : MusicEdgeDrag::Bottom;
            setDragMode(QGraphicsView::NoDrag);
            setCursor(Qt::SizeVerCursor);
            event->accept();
            return;
        }
    }

    QGraphicsView::mousePressEvent(event);
}

void StarView::mouseReleaseEvent(QMouseEvent* event)
{
    if (event->button() == Qt::LeftButton)  leftButtonDown  = false;
    if (event->button() == Qt::RightButton) rightButtonDown = false;

    if (isRotating && !(leftButtonDown && rightButtonDown))
    {
        isRotating = false;
        setDragMode(QGraphicsView::ScrollHandDrag);
        setCursor(Qt::OpenHandCursor);
        updateVisibleStars();
        event->accept();
        return;
    }

    if (m_musicEdgeDrag != MusicEdgeDrag::None)
    {
        m_musicEdgeDrag = MusicEdgeDrag::None;
        setDragMode(QGraphicsView::ScrollHandDrag);
        setCursor(Qt::OpenHandCursor);
        if (sequencer->isPlaying())
            musicDebounce->start();
        event->accept();
        return;
    }

    QGraphicsView::mouseReleaseEvent(event);
}

void StarView::mouseMoveEvent(QMouseEvent* event)
{
    if (isRotating)
    {
        int dx        = event->pos().x() - lastRotatePos.x();
        lastRotatePos = event->pos();

        double angleDelta = dx * 0.3;
        double cx = viewport()->width()  / 2.0;
        double cy = viewport()->height() / 2.0;

        QTransform rot;
        rot.translate(cx, cy);
        rot.rotate(angleDelta);
        rot.translate(-cx, -cy);

        setTransform(rot * transform());
        updateVisibleStars();
        event->accept();
        return;
    }

    if (m_musicEdgeDrag != MusicEdgeDrag::None)
    {
        double h    = viewport()->height();
        float  frac = std::clamp((float)event->pos().y() / (float)h, 0.0f, 1.0f);

        const float MIN_GAP = 0.04f;
        if (m_musicEdgeDrag == MusicEdgeDrag::Top)
            m_musicTopFrac = std::min(frac, m_musicBottomFrac - MIN_GAP);
        else
            m_musicBottomFrac = std::max(frac, m_musicTopFrac + MIN_GAP);

        viewport()->update();
        event->accept();
        return;
    }

    QGraphicsView::mouseMoveEvent(event);
}

void StarView::updateVisibleStars()
{
    if (!tileManager || !starItem) return;

    QRectF vis = mapToScene(viewport()->rect()).boundingRect();

    float xmin_norm = vis.left()   / 800.0f;
    float xmax_norm = vis.right()  / 800.0f;
    float ymin_norm = 1.0f - (float)vis.bottom() / 600.0f;
    float ymax_norm = 1.0f - (float)vis.top()    / 600.0f;

    int tx_min = (int)std::floor(xmin_norm * TILE_N);
    int tx_max = (int)std::floor(xmax_norm * TILE_N);
    int ty_min = (int)std::floor(ymin_norm * TILE_N);
    int ty_max = (int)std::floor(ymax_norm * TILE_N);

    int cx = (tx_min + tx_max) / 2;
    int cy = (ty_min + ty_max) / 2;

    QSet<TileKey> needed;
    for (int tx = tx_min; tx <= tx_max; ++tx)
    {
        int wrappedTx = ((tx % TILE_N) + TILE_N) % TILE_N;
        for (int ty = ty_min; ty <= ty_max; ++ty)
            needed.insert({wrappedTx, ((ty % TILE_N) + TILE_N) % TILE_N});
    }
    tileManager->requestTiles(needed,
                              ((cx % TILE_N) + TILE_N) % TILE_N,
                              ((cy % TILE_N) + TILE_N) % TILE_N);

    std::vector<Star> inView;
    for (int tx = tx_min; tx <= tx_max; ++tx)
    {
        int   wrappedTx    = ((tx % TILE_N) + TILE_N) % TILE_N;
        float xNormOffset  = (float)std::floor((double)tx / TILE_N);
        for (int ty = ty_min; ty <= ty_max; ++ty)
        {
            int   wrappedTy    = ((ty % TILE_N) + TILE_N) % TILE_N;
            float yNormOffset  = (float)std::floor((double)ty / TILE_N);
            auto  tileStars    = tileManager->getStarsTile({wrappedTx, wrappedTy});
            for (const auto& s : tileStars)
            {
                float sx = (s.x + xNormOffset) * 800.0f;
                float sy = (1.0f - (s.y + yNormOffset)) * 600.0f;
                if (sx >= vis.left() && sx <= vis.right() &&
                    sy >= vis.top()  && sy <= vis.bottom())
                {
                    Star os = s;
                    os.x = s.x + xNormOffset;
                    os.y = s.y + yNormOffset;
                    inView.push_back(os);
                }
            }
        }
    }

    const int TARGET_MAX = 1500;
    std::vector<Star> visible;

    if ((int)inView.size() <= TARGET_MAX)
    {
        // Pieni joukko — järjestetään koko vektori normaalisti
        std::sort(inView.begin(), inView.end(),
                  [](const Star& a, const Star& b){ return a.magnitude < b.magnitude; });
        visible = std::move(inView); // ← move eikä kopiointi
    }
    else
    {
        // Suuri joukko — järjestetään vain ensimmäiset TARGET_MAX alkiota
        std::partial_sort(inView.begin(),
                          inView.begin() + TARGET_MAX,
                          inView.end(),
                          [](const Star& a, const Star& b){ return a.magnitude < b.magnitude; });

        visible.assign(inView.begin(), inView.begin() + TARGET_MAX);
    }

    starItem->setStars(visible);
    lastVisibleStars = visible;
    lastVis          = vis;

    if (pitchRuler)
        pitchRuler->update(activeMapper(), lastVis);

    if (skyMiniMap)
        skyMiniMap->updateFromView();

    if ((int)inView.size() > TARGET_MAX && !m_zoomScheduled)
    {
        m_zoomScheduled = true;
        QTransform t    = transform();
        double angle    = std::atan2(t.m12(), t.m11());
        double correction = std::abs(std::cos(angle)) + std::abs(std::sin(angle));
        double rawFactor  = std::sqrt((double)inView.size() / (double)TARGET_MAX);
        double factor     = std::min(rawFactor / correction, 1.5);

        QTimer::singleShot(50, this, [this, factor]()
                           {
                               m_zoomScheduled = false;
                               if (factor > 1.01)
                                   scale(factor, factor);
                           });
    }
}

void StarView::triggerMusic()
{
    if (lastVisibleStars.empty() || !isVisible()) return;

    double h       = viewport()->height();

    // Efektiivinen yläreuna: TimeRuler + mahdollinen käyttäjän kahva
    double topVpY = m_musicTopFrac * h;   // ← poista std::max(rulerH, ...)
    double botVpY = m_musicBottomFrac * h;

    QPointF topScene = mapToScene(QPoint(viewport()->width() / 2, (int)topVpY));
    QPointF botScene = mapToScene(QPoint(viewport()->width() / 2, (int)botVpY));

    std::vector<Star> musicStars;
    for (const auto& s : lastVisibleStars)
    {
        float sy = (1.0f - s.y) * 600.0f;
        if (sy >= topScene.y() && sy <= botScene.y())
            musicStars.push_back(s);
    }
    if (musicStars.empty()) return;

    pitchRuler->update(activeMapper(), lastVis);
    auto raw   = ViewportMapper::toRawEvents(musicStars, lastVis, m_songDuration);
    // triggerMusic:
    auto notes = PitchQuantizer::quantize(raw, m_segments, m_pitchSegments, m_songDuration);
    sequencer->play(notes, m_songDuration, m_pitchSegments);
    playbackPoller->start();
    updateButtons();
    cursorTimer->start();
}

void StarView::updateButtons()
{
    // ── TimeRuler – BUTTON_BAR_H:n alapuolelle ────────────
    if (timeRuler)
    {
        timeRuler->move(64, BUTTON_BAR_H);
        timeRuler->setFixedSize(width() - 64, TIME_RULER_H);
        timeRuler->raise();
    }

    const int bh  = 24;
    const int gap = 4;

    // ── Rivi 1 (y ≈ 8): Moodinapit + Scale-combot ─────────
    int y = (BUTTON_BAR_H / 2 - bh) / 2;   // yläpuoliskon keskitys
    int x = 64 + 8;

    for (auto* btn : {btnRawFreq, btnNoteGrid, btnScale})
    {
        btn->move(x, y);
        btn->setFixedWidth(80);
        x += 80 + gap;
    }

    if (comboScale && comboRoot)
    {
        bool scaleMode = (activeMapper().mode == PitchMode::Scale);
        comboScale->setVisible(scaleMode);
        comboRoot ->setVisible(scaleMode);

        bool isCustom = scaleMode &&
                        (ScaleType)comboScale->currentData().toInt() == ScaleType::Custom;
        customScaleEditor->setVisible(isCustom);

        if (scaleMode)
        {
            comboScale->move(x, y);
            comboScale->setFixedWidth(110);
            x += 110 + gap;

            comboRoot->move(x, y);
            comboRoot->setFixedWidth(60);
        }
    }

    // ── Rivi 2 (y ≈ 36): Instrumentti + BPM + Play/Stop ──
    int py = BUTTON_BAR_H / 2 + (BUTTON_BAR_H / 2 - bh) / 2;  // alapuoliskon keskitys

    // Play / Stop – oikealle
    const int pbw = 72;
    btnPlay->setFixedSize(pbw, bh);
    btnStop->setFixedSize(pbw, bh);
    btnStop->move(width() - 8 - pbw,             py);
    btnPlay->move(width() - 8 - pbw * 2 - gap,   py);

    // BPM – Play-napin vasemmalle
    if (spinBPM && labelBPM)
    {
        int totalWidth = labelBPM->sizeHint().width() + 3
                         + spinBPM->width() + 5
                         + labelBeats->sizeHint().width() + 3
                         + spinBeats->width() + 5;

        x = btnPlay->x() - totalWidth - 8;

        labelBPM->move(x, py + 5);
        labelBPM->adjustSize();
        x += labelBPM->width() + 3;

        spinBPM->move(x, py);
        x += spinBPM->width() + 8;

        labelBeats->move(x, py + 5);
        labelBeats->adjustSize();
        x += labelBeats->width() + 3;

        spinBeats->move(x, py);
    }

    // Instrumenttivalikko – rivi 2, vasemmalle
    if (labelInstr1 && comboInstr1)
    {
        x = 64 + 8;
        labelInstr1->move(x, py + 5);
        labelInstr1->adjustSize();
        x += labelInstr1->width() + 3;

        comboInstr1->move(x, py);
        comboInstr1->setFixedWidth(160);
        x += 160 + 8;
    }

    // Dynamiikka-slider – instrumentin oikealle
    if (labelDynamics && sliderDynamics)
    {
        labelDynamics->move(x, py + 5);
        labelDynamics->adjustSize();
        x += labelDynamics->width() + 3;

        sliderDynamics->move(x, py + 2);
    }

    // ── Muut ──────────────────────────────────────────────
    bool editorVisible = customScaleEditor && customScaleEditor->isVisible();
    setViewportMargins(64, TOP_BAR_H, 0, editorVisible ? customScaleEditor->height() : 0);

    bool playing = sequencer && sequencer->isPlaying();
    btnPlay->setEnabled(!playing);
    btnStop->setEnabled(playing);
}

void StarView::setMode(PitchMode mode)
{
    activeMapper().mode = mode;
    updateModeButtons();
    updateButtons();
    pitchRuler->update(activeMapper(), lastVis);
    syncSegmentsToRuler();   // päivitä TimeRuler uudella moodivärillä
    if (sequencer->isPlaying())
        musicDebounce->start();
}

void StarView::drawForeground(QPainter* painter, const QRectF&)
{
    painter->save();
    painter->setTransform(QTransform());

    double w    = viewport()->width();
    double h    = viewport()->height();
    double topY = m_musicTopFrac * h;
    double botY   = m_musicBottomFrac * h;

    QColor dim(0, 0, 0, 140);
    if (topY > 0)
        painter->fillRect(QRectF(0, 0, w, topY), dim);   // ← alkaa y=0:sta
    if (botY < h)
        painter->fillRect(QRectF(0, botY, w, h - botY), dim);

    auto drawEdge = [&](double ey, bool isTop)
    {
        painter->setPen(QPen(QColor(100, 180, 255, 210), 2, Qt::DashLine));
        painter->drawLine(QPointF(0, ey), QPointF(w, ey));

        double cx = w / 2.0;
        double ry = isTop ? ey : ey - 12.0;
        painter->setBrush(QColor(100, 180, 255, 190));
        painter->setPen(Qt::NoPen);
        painter->drawRoundedRect(QRectF(cx - 28, ry, 56, 12), 4, 4);
    };

    drawEdge(topY, true);
    drawEdge(botY, false);

    // ── Playback-kursori ──────────────────────────────────
    if (sequencer->isPlaying())
    {
        float elapsed  = sequencer->getElapsedSeconds();
        float duration = m_songDuration;

        if (elapsed >= 0.0f && duration > 0.0f)
        {
            float frac  = std::fmod(elapsed, duration) / duration;
            float sceneX = (float)(lastVis.left() + frac * lastVis.width());
            QPointF vp  = mapFromScene(QPointF(sceneX, 0));
            double  cx  = vp.x();

            // ── Segmenttiväri kursorissa ──────────────────
            // Näytetään mikä segmentti on soittovuorossa
            QColor cursorColor(255, 60, 60, 220);
            for (const auto& seg : m_segments)
            {
                if (frac >= seg.startFrac && frac < seg.endFrac)
                {
                    switch (seg.mapper.mode)
                    {
                    case PitchMode::RawFrequency:
                        cursorColor = QColor(80, 220, 120, 220); break;
                    case PitchMode::NoteGrid:
                        cursorColor = QColor(80, 120, 255, 220); break;
                    case PitchMode::Scale:
                        cursorColor = QColor(220, 100, 255, 220); break;
                    }
                    break;
                }
            }

            painter->setPen(QPen(cursorColor, 1.5));
            painter->drawLine(QPointF(cx, 0), QPointF(cx, h));

            QPainterPath arrow;
            arrow.moveTo(cx,     8);
            arrow.lineTo(cx - 6, 0);
            arrow.lineTo(cx + 6, 0);
            arrow.closeSubpath();
            painter->setBrush(cursorColor);
            painter->setPen(Qt::NoPen);
            painter->drawPath(arrow);
        }
    }

    // ── PitchRulerin vaakaviivat ──────────────────────────
    if (pitchRuler)
    {
        double vw = viewport()->width();
        double vh = viewport()->height();

        for (const auto& e : pitchRuler->entries)
        {
            int ey = (int)(e.yPos * vh);

            QColor color;
            float  lw;
            if (e.isRoot)          { color = QColor(255, 200,  80, 50); lw = 1.0f; }
            else if (e.isScaleNote){ color = QColor(120, 180, 255, 50); lw = 0.5f; }
            else                   { color = QColor(255, 255, 255, 50); lw = 0.5f; }

            painter->setPen(QPen(color, lw));
            painter->drawLine(QPointF(0, ey), QPointF(vw, ey));
        }
    }

    painter->restore();
}

void StarView::updateModeButtons()
{
    bool isCustom = (activeMapper().mode == PitchMode::Scale &&
                     activeMapper().scaleType == ScaleType::Custom);

    btnRawFreq ->setChecked(activeMapper().mode == PitchMode::RawFrequency);
    btnNoteGrid->setChecked(activeMapper().mode == PitchMode::NoteGrid);
    btnScale   ->setChecked(activeMapper().mode == PitchMode::Scale && !isCustom);

    if (!comboScale || !comboRoot) return;

    // Estä signaalisilmukat blokkaamalla hetkeksi
    QSignalBlocker sb1(comboScale), sb2(comboRoot);

    for (int i = 0; i < comboScale->count(); ++i)
        if (comboScale->itemData(i).toInt() == (int)activeMapper().scaleType)
        { comboScale->setCurrentIndex(i); break; }

    int rootClass = activeMapper().scaleRoot % 12;
    for (int i = 0; i < comboRoot->count(); ++i)
        if (comboRoot->itemData(i).toInt() % 12 == rootClass)
        { comboRoot->setCurrentIndex(i); break; }
}

bool StarView::eventFilter(QObject* obj, QEvent* event)
{
    if (event->type() == QEvent::KeyPress)
    {
        QKeyEvent* ke = static_cast<QKeyEvent*>(event);
        if (ke->key() == Qt::Key_Space && !ke->isAutoRepeat())
        {
            if (sequencer->isPlaying())
            {
                sequencer->stop();
                cursorTimer->stop();
                viewport()->update();
            }
            else
            {
                triggerMusic();
            }
            updateButtons();
            return true;  // ← nielee tapahtuman, ei mene muille
        }
    }
    return QGraphicsView::eventFilter(obj, event);
}