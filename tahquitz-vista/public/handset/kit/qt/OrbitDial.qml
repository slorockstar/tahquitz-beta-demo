import QtQuick
import QtQuick.Shapes
import "."

// One glass donut with 6 key segments. Tap a segment = select; slide around the ring = rotary.
// Emits keyPressed(index) and rotated(step) — wire both to Haptics.play(...) and the adapters.
Item {
    id: dial
    width: (Theme.dialOuter + 28) * 2
    height: width
    property int activeIndex: 0
    property real level: 0.5            // 0..1 drawn on the outer lip
    property var labels: ["Home", "Watch", "Listen", "Seat", "Light", "Map"]
    property var icons:  ["home", "watch", "music", "seat", "readingLight", "plane"]
    signal keyPressed(int index)
    signal rotated(int step)
    signal holePressed()

    readonly property real cx: width / 2
    readonly property real cy: height / 2
    function segCentre(i) { return -90 + i * 60 }

    // ---- outer lip track + liquid level
    Shape {
        anchors.fill: parent
        ShapePath {
            strokeColor: Qt.rgba(1, 1, 1, 0.08); strokeWidth: 28; fillColor: "transparent"
            PathAngleArc { centerX: dial.cx; centerY: dial.cy; radiusX: Theme.dialOuter + 14; radiusY: radiusX; startAngle: 0; sweepAngle: 360 }
        }
        ShapePath {
            strokeColor: Theme.accent; strokeWidth: 8; fillColor: "transparent"; capStyle: ShapePath.RoundCap
            PathAngleArc { centerX: dial.cx; centerY: dial.cy; radiusX: Theme.dialOuter + 14; radiusY: radiusX; startAngle: -90; sweepAngle: 360 * levelAnim.value }
        }
    }
    QtObject { id: levelAnim; property real value: dial.level; Behavior on value { SpringAnimation { spring: 3; damping: 0.18 } } }

    // ---- knurl ticks (rotate with the thumb)
    Item {
        id: knurl; anchors.fill: parent
        Behavior on rotation { SpringAnimation { spring: 4; damping: 0.3 } }
        Repeater {
            model: 72
            Rectangle {
                width: index % 6 ? 2 : 3; height: index % 6 ? 12 : 20; radius: 1
                color: Qt.rgba(1, 1, 1, index % 6 ? 0.16 : 0.38); antialiasing: true
                x: dial.cx - width / 2; y: dial.cy - Theme.dialOuter - 4 - height
                transform: Rotation { origin.x: width / 2; origin.y: Theme.dialOuter + 4 + height; angle: index * 5 }
            }
        }
    }

    // ---- 6 glass segments
    Repeater {
        model: 6
        DialSegment {
            anchors.fill: parent
            index: model.index
            centreDeg: dial.segCentre(model.index)
            active: dial.activeIndex === model.index
            label: dial.labels[model.index]
            iconName: dial.icons[model.index]
        }
    }

    // ---- comet that travels around the ring between keys
    Item {
        id: comet; anchors.fill: parent; opacity: 0
        Rectangle { width: 40; height: 40; radius: 20; color: Theme.accent; x: dial.cx - 20; y: dial.cy - Theme.dialKeyRing - 20 }
        Rectangle { width: 14; height: 14; radius: 7; color: "white"; x: dial.cx - 7; y: dial.cy - Theme.dialKeyRing - 7 }
        RotationAnimation on rotation { id: cometAnim; running: false; duration: 600; easing.type: Easing.OutCubic; direction: RotationAnimation.Shortest }
        SequentialAnimation on opacity { id: cometFade; running: false; NumberAnimation { to: 1; duration: 60 } PauseAnimation { duration: 400 } NumberAnimation { to: 0; duration: 200 } }
    }
    onActiveIndexChanged: { cometAnim.to = segCentre(activeIndex) + 90; cometAnim.restart(); cometFade.restart() }

    // ---- input: tap vs slide on the glass
    MouseArea {
        anchors.fill: parent
        property real lastA: 0; property real acc: 0; property real travel: 0; property real startA: 0; property bool onGlass: false
        function angleAt(mx, my) { return Math.atan2(my - dial.cy, mx - dial.cx) * 180 / Math.PI }
        onPressed: (m) => {
            const r = Math.hypot(m.x - dial.cx, m.y - dial.cy)
            onGlass = r >= Theme.dialInner && r <= Theme.dialOuter + 28
            if (!onGlass) { m.accepted = r < Theme.dialInner; return }
            lastA = startA = angleAt(m.x, m.y); acc = 0; travel = 0
        }
        onPositionChanged: (m) => {
            if (!onGlass) return
            const a = angleAt(m.x, m.y); let d = a - lastA
            if (d > 180) d -= 360; if (d < -180) d += 360
            lastA = a; acc += d; travel += Math.abs(d)
            while (acc >= Theme.detentDeg) { acc -= Theme.detentDeg; knurl.rotation += Theme.detentDeg; dial.rotated(1) }
            while (acc <= -Theme.detentDeg) { acc += Theme.detentDeg; knurl.rotation -= Theme.detentDeg; dial.rotated(-1) }
        }
        onReleased: (m) => {
            if (!onGlass) { if (Math.hypot(m.x - dial.cx, m.y - dial.cy) < Theme.dialInner) dial.holePressed(); return }
            if (travel > 8) return
            const idx = ((Math.round((startA + 90) / 60) % 6) + 6) % 6
            dial.keyPressed(idx)
        }
    }
}
