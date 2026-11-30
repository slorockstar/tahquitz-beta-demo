import QtQuick
import QtQuick.Shapes
import "."

// One key of the glass donut: annulus segment + light pool (display under glass) + icon + label.
Item {
    id: seg
    property int index: 0
    property real centreDeg: -90
    property bool active: false
    property string label: ""
    property string iconName: "home"
    readonly property real cx: width / 2
    readonly property real cy: height / 2
    readonly property real a0: centreDeg - 30 + Theme.dialGapDeg
    readonly property real sweep: 60 - 2 * Theme.dialGapDeg

    Shape {
        anchors.fill: parent
        layer.enabled: true; layer.samples: 4
        ShapePath {
            fillGradient: RadialGradient {           // <= 3 stops: banding-safe on 6-bit panels
                centerX: seg.cx * 0.8; centerY: seg.cy * 0.6; centerRadius: Theme.dialOuter * 1.6
                focalX: centerX; focalY: centerY
                GradientStop { position: 0.0; color: Qt.rgba(1, 1, 1, 0.20) }
                GradientStop { position: 0.55; color: Qt.rgba(1, 1, 1, 0.05) }
                GradientStop { position: 1.0; color: Qt.rgba(0, 0, 0, 0.30) }
            }
            strokeColor: seg.active ? Theme.accent : Theme.glassStroke
            strokeWidth: seg.active ? 3 : 1.5
            PathAngleArc { centerX: seg.cx; centerY: seg.cy; radiusX: Theme.dialOuter; radiusY: Theme.dialOuter; startAngle: seg.a0; sweepAngle: seg.sweep; moveToStart: true }
            PathAngleArc { centerX: seg.cx; centerY: seg.cy; radiusX: Theme.dialInner; radiusY: Theme.dialInner; startAngle: seg.a0 + seg.sweep; sweepAngle: -seg.sweep }
        }
    }

    // light pool (rendered by the display beneath the glass)
    Rectangle {
        readonly property real rad: seg.centreDeg * Math.PI / 180
        width: 300; height: 300; radius: 150
        x: seg.cx + Theme.dialKeyRing * Math.cos(rad) - 150
        y: seg.cy + Theme.dialKeyRing * Math.sin(rad) - 150
        gradient: Gradient { GradientStop { position: 0; color: Qt.alpha(Theme.accent, 0.5) } GradientStop { position: 1; color: "transparent" } }
        opacity: seg.active ? 1 : 0
        Behavior on opacity { NumberAnimation { duration: 450; easing.type: Easing.OutCubic } }
    }

    Column {
        readonly property real rad: seg.centreDeg * Math.PI / 180
        x: seg.cx + Theme.dialKeyRing * Math.cos(rad) - width / 2
        y: seg.cy + Theme.dialKeyRing * Math.sin(rad) - height / 2
        spacing: 4
        scale: seg.active ? 1.08 : 1
        Behavior on scale { SpringAnimation { spring: 4; damping: 0.3 } }
        Image { source: "icons/" + seg.iconName + ".svg"; width: 84; height: 84; sourceSize: Qt.size(168, 168); anchors.horizontalCenter: parent.horizontalCenter; opacity: seg.active ? 1 : 0.72 }
        Text { text: seg.label; color: seg.active ? "white" : Theme.textSecondary; font.family: Theme.font; font.pixelSize: Theme.keyLabelSize; anchors.horizontalCenter: parent.horizontalCenter }
    }
}
