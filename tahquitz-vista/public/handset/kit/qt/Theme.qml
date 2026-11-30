pragma Singleton
import QtQuick

// Meridian First — design tokens. Mirrors the Figma "Meridian First Tokens" variables
// and the web demo. Values in __DOUBLE_UNDERSCORES__ are filled in by Developer mode at download.
QtObject {
    // Board (1:1 with the Figma artboard)
    readonly property int boardW: 1286
    readonly property int boardH: 2590
    readonly property int boardRadius: 76
    readonly property int borderWidth: 1

    // Brand
    property color primary: "__PRIMARY__"
    property color secondary: "__SECONDARY__"
    property string airline: "__AIRLINE__"
    property real hue: __HUE__ / 360.0
    readonly property color accent: Qt.hsla(hue, 0.72, 0.68, 1)
    readonly property color accent2: Qt.hsla((hue + 50 / 360) % 1, 0.75, 0.62, 1)
    readonly property color surface: "#030305"
    readonly property color glassFill: Qt.rgba(1, 1, 1, 0.05)
    readonly property color glassStroke: Qt.rgba(1, 1, 1, 0.20)
    readonly property color textPrimary: "#FFFFFF"
    readonly property color textSecondary: Qt.rgba(1, 1, 1, 0.55)

    // Layout
    readonly property rect stage: Qt.rect(50, 230, 1186, 1100)
    readonly property int stageRadius: 56
    readonly property point dialCenter: Qt.point(643, 1960)
    readonly property int dialInner: 200     // donut hole radius (touch display)
    readonly property int dialOuter: 520     // glass donut outer radius
    readonly property int dialKeyRing: 360   // icon centre radius
    readonly property real dialGapDeg: 2.2
    readonly property int detentDeg: 15

    // Type (px at board scale)
    readonly property string font: "Inter"
    readonly property int titleSize: 76
    readonly property int bodySize: 38
    readonly property int captionSize: 26
    readonly property int keyLabelSize: 24

    // Behaviour
    readonly property int ambientAfterMs: 20000
    readonly property int hardPressMs: 550

    // 6-bit panel (262K colours): keep gradients to <= 3 stops and enable dither
    readonly property bool panel6bit: true
    readonly property real ditherOpacity: 0.06
}
