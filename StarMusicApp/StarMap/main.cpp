// StarMap/main.cpp

#include <iostream>
#include <QApplication>
#include "ui/StarView.h"
#include "loader/StarLoader.h"
#include <filesystem>

int main(int argc, char *argv[])
{
    QApplication app(argc, argv);

    StarView view;

    view.show();

    return app.exec();
}