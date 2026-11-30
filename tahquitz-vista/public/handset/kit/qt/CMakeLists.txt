cmake_minimum_required(VERSION 3.21)
project(MeridianFirst LANGUAGES CXX)
find_package(Qt6 6.5 REQUIRED COMPONENTS Quick QuickShapes)
qt_standard_project_setup(REQUIRES 6.5)

qt_add_executable(meridian_first main.cpp)
set_source_files_properties(Theme.qml Haptics.qml Adapters.qml PROPERTIES QT_QML_SINGLETON_TYPE TRUE)
file(GLOB ICONS RELATIVE ${CMAKE_CURRENT_SOURCE_DIR} icons/*.svg)
qt_add_qml_module(meridian_first
    URI MeridianFirst
    QML_FILES Main.qml Stage.qml OrbitDial.qml DialSegment.qml SoftButton.qml Theme.qml Haptics.qml Adapters.qml
    RESOURCES dither.png ${ICONS}
)
target_link_libraries(meridian_first PRIVATE Qt6::Quick Qt6::QuickShapes)
