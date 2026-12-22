// ui/CustomScaleEditor.cpp
#include "CustomScaleEditor.h"
#include <QHBoxLayout>

CustomScaleEditor::CustomScaleEditor(QWidget* parent)
    : QWidget(parent)
{
    auto* layout = new QHBoxLayout(this);
    layout->setSpacing(2);
    layout->setContentsMargins(4, 4, 4, 4);

    const QString baseStyle = R"(
        QPushButton {
            border-radius: 3px;
            font-size: 9px;
            padding: 2px;
            min-width: 24px;
            min-height: 32px;
            color: white;
            border: 1px solid rgba(100,100,140,160);
        }
    )";

    // Mustat ja valkoiset koskettimet eri värillä
    const bool isBlack[] = {0,1,0,1,0,0,1,0,1,0,1,0};

    for (int i = 0; i < 12; i++)
    {
        auto* btn = new QPushButton(NOTE_NAMES[i], this);
        btn->setCheckable(true);

        QString bg     = isBlack[i] ? "rgba(40,40,60,200)"   : "rgba(80,80,110,200)";
        QString bgOn   = isBlack[i] ? "rgba(60,120,200,220)"  : "rgba(80,160,255,220)";
        QString bgHov  = isBlack[i] ? "rgba(50,50,80,220)"    : "rgba(100,100,140,220)";

        btn->setStyleSheet(baseStyle +
                           QString("QPushButton { background: %1; }"
                                   "QPushButton:checked { background: %2; }"
                                   "QPushButton:hover   { background: %3; }")
                               .arg(bg).arg(bgOn).arg(bgHov));

        connect(btn, &QPushButton::toggled, this, [this](bool)
                {
                    emit intervalsChanged(getIntervals());
                });

        buttons[i] = btn;
        layout->addWidget(btn);
    }

    setFixedHeight(48);
}

std::vector<int> CustomScaleEditor::getIntervals() const
{
    std::vector<int> result;
    for (int i = 0; i < 12; i++)
        if (buttons[i]->isChecked())
            result.push_back(i);
    return result;
}

void CustomScaleEditor::setIntervals(const std::vector<int>& intervals)
{
    for (int i = 0; i < 12; i++)
        buttons[i]->setChecked(false);
    for (int v : intervals)
        if (v >= 0 && v < 12)
            buttons[v]->setChecked(true);
}