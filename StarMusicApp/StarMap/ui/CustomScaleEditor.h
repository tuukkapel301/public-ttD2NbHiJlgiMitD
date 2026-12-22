// ui/CustomScaleEditor.h
#pragma once
#include <QWidget>
#include <QPushButton>
#include <vector>
#include <array>

class CustomScaleEditor : public QWidget
{
    Q_OBJECT
public:
    explicit CustomScaleEditor(QWidget* parent = nullptr);

    std::vector<int> getIntervals() const;
    void setIntervals(const std::vector<int>& intervals);

signals:
    void intervalsChanged(std::vector<int> intervals);

private:
    static constexpr const char* NOTE_NAMES[] =
        { "C","C#","D","D#","E","F","F#","G","G#","A","A#","B" };

    std::array<QPushButton*, 12> buttons;
};