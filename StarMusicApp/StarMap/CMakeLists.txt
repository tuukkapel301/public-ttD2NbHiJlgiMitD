cmake_minimum_required(VERSION 3.16)

project(StarMap VERSION 0.1 LANGUAGES CXX)

set(CMAKE_AUTOUIC ON)
set(CMAKE_AUTOMOC ON)
set(CMAKE_AUTORCC ON)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(QT NAMES Qt6 Qt5 REQUIRED COMPONENTS Widgets Concurrent)
find_package(Qt${QT_VERSION_MAJOR} REQUIRED COMPONENTS Widgets Concurrent)

# MSYS2 FluidSynth headerit
include_directories("C:/msys64/mingw64/include")
link_directories("C:/msys64/mingw64/lib")

# Lisää ennen find_package(FluidSynth)-riviä
if(WIN32)
    list(APPEND CMAKE_PREFIX_PATH "C:/msys64/mingw64")
endif()

find_package(FluidSynth CONFIG REQUIRED)

set(PROJECT_SOURCES
        main.cpp



)

if(${QT_VERSION_MAJOR} GREATER_EQUAL 6)
    qt_add_executable(StarMap
        MANUAL_FINALIZATION
        ${PROJECT_SOURCES}
        ui/StarView.cpp ui/StarView.h
        loader/StarLoader.cpp loader/StarLoader.h
        data/StarItem.cpp data/StarItem.h
        loader/TileCache.h loader/TileKey.h
        loader/TileCache.cpp
        loader/TileLoader.cpp
        loader/TileLoader.h
        loader/TileManager.h
        loader/TileManager.cpp
        shared/ViewportMapper.h
        ../StarMusic/src/music/Sequencer.cpp
        ../StarMusic/src/music/PitchQuantizer.cpp
        ../StarMusic/src/mapping/StarMapper.cpp
        ../StarMusic/src/audio/AudioEngine.cpp
        ../StarMusic/src/music/Sequencer.h
        ../StarMusic/src/music/PitchQuantizer.h
        ../StarMusic/src/mapping/StarMapper.h
        ../StarMusic/src/audio/AudioEngine.h
        ../StarMusic/src/data/Star.h
        ../StarMusic/src/data/RawStarEvent.h
        ../StarMusic/src/data/Grid.h
        ../StarMusic/src/music/NoteEvent.h
        ../StarMusic/external/rtaudio
        ../StarMusic/external/rtaudio/RtAudio.h
        ../StarMusic/external/rtaudio/RtAudio.cpp
        shared/ViewportMapper.cpp
        ui/PitchRuler.cpp ui/PitchRuler.h
        ui/CoordOverlay.cpp ui/CoordOverlay.h
        ui/SkyMiniMap.cpp ui/SkyMiniMap.h
        resources/resources.qrc
        ui/CustomScaleEditor.cpp ui/CustomScaleEditor.h
        ../StarMusic/external/rtmidi               # ← rtaudio → rtmidi
        ../StarMusic/external/rtmidi/RtMidi.h      # ← vaihdettu
        ../StarMusic/external/rtmidi/RtMidi.cpp
        ui/TimeRuler.cpp ui/TimeRuler.h
        ../StarMusic/src/audio/AudioEngine.cpp ../StarMusic/src/audio/AudioEngine.h
    )
# Define target properties for Android with Qt 6 as:
#    set_property(TARGET StarMap APPEND PROPERTY QT_ANDROID_PACKAGE_SOURCE_DIR
#                 ${CMAKE_CURRENT_SOURCE_DIR}/android)
# For more information, see https://doc.qt.io/qt-6/qt-add-executable.html#target-creation
else()
    if(ANDROID)
        add_library(StarMap SHARED
            ${PROJECT_SOURCES}
        )
# Define properties for Android with Qt 5 after find_package() calls as:
#    set(ANDROID_PACKAGE_SOURCE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/android")
    else()
        add_executable(StarMap
            ${PROJECT_SOURCES}
        )
    endif()
endif()

# Qt for iOS sets MACOSX_BUNDLE_GUI_IDENTIFIER automatically since Qt 6.1.
# If you are developing for iOS or macOS you should consider setting an
# explicit, fixed bundle identifier manually though.
if(${QT_VERSION} VERSION_LESS 6.1.0)
  set(BUNDLE_ID_OPTION MACOSX_BUNDLE_GUI_IDENTIFIER com.example.StarMap)
endif()
set_target_properties(StarMap PROPERTIES
    ${BUNDLE_ID_OPTION}
    MACOSX_BUNDLE_BUNDLE_VERSION ${PROJECT_VERSION}
    MACOSX_BUNDLE_SHORT_VERSION_STRING ${PROJECT_VERSION_MAJOR}.${PROJECT_VERSION_MINOR}
    MACOSX_BUNDLE TRUE
    WIN32_EXECUTABLE TRUE
)

include(GNUInstallDirs)
install(TARGETS StarMap
    BUNDLE DESTINATION .
    LIBRARY DESTINATION ${CMAKE_INSTALL_LIBDIR}
    RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR}
)

if(QT_VERSION_MAJOR EQUAL 6)
    qt_finalize_executable(StarMap)
endif()

# Qt-kirjastot
target_link_libraries(StarMap PRIVATE
    Qt${QT_VERSION_MAJOR}::Widgets
    Qt${QT_VERSION_MAJOR}::Concurrent
    FluidSynth::libfluidsynth
)

# Windows-äänijärjestelmä (WASAPI)
if(WIN32)
    target_compile_definitions(StarMap PRIVATE
        __WINDOWS_MM__
    )
    target_link_libraries(StarMap PRIVATE
        ole32 winmm ksuser mfplat mfuuid wmcodecdspuuid
    )
endif()
