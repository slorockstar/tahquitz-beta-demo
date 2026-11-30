import QtQuick
import QtQuick.Window
import QtQuick.Layouts
import "."

// Meridian First — main window. Board is 1286×2590 and scales to the physical panel.
Window {
    id: win
    visible: true
    width: Theme.boardW / 2; height: Theme.boardH / 2       // desktop preview at 50%
    color: "black"
    title: "Meridian First"

    property int mode: 0                // 0 Home · 1 Watch · 2 Listen · 3 Seat · 4 Light · 5 Map
    property var history: []
    property int volume: 12             // 0..20
    property int light: 0               // 0..100
    property bool call: false

    function go(m) { if (m === mode) return; history.push(mode); mode = m; Haptics.play("bridge") }

    Item {
        id: board
        width: Theme.boardW; height: Theme.boardH
        scale: Math.min(win.width / width, win.height / height)
        anchors.centerIn: parent

        Rectangle {   // shell: 76 radius, 1px border
            anchors.fill: parent; radius: Theme.boardRadius; color: Theme.surface
            border.width: Theme.borderWidth; border.color: Qt.rgba(1, 1, 1, 0.22); clip: true

            // ambient backdrop (2-stop radial: 6-bit safe) + dither
            Rectangle {
                width: 2200; height: 1800; x: -500; y: -700; radius: 1100; opacity: 0.9
                gradient: Gradient { GradientStop { position: 0; color: Qt.hsla(Theme.hue, 0.55, 0.20, 1) } GradientStop { position: 1; color: "transparent" } }
            }
            Image { anchors.fill: parent; source: "dither.png"; fillMode: Image.Tile; opacity: Theme.panel6bit ? Theme.ditherOpacity : 0 }

            // ---- soft strip
            RowLayout {
                x: 60; y: 70; width: parent.width - 120; height: 130
                SoftButton { icon: "back"; onClicked: { if (history.length) mode = history.pop(); Haptics.play("tick") } }
                Item { Layout.fillWidth: true
                    Column { anchors.centerIn: parent
                        Text { text: Qt.formatTime(new Date(), "h:mm"); color: "white"; font.pixelSize: 46; font.weight: Font.DemiBold; anchors.horizontalCenter: parent.horizontalCenter }
                        Text { text: "SEAT 2A · LAX → LHR"; color: Theme.textSecondary; font.pixelSize: 26; font.letterSpacing: 5; anchors.horizontalCenter: parent.horizontalCenter }
                    }
                }
                SoftButton { icon: "home"; onClicked: go(0) }
                SoftButton { icon: "bell"; checked: win.call; onClicked: { win.call = !win.call; Haptics.play("call"); Adapters.setAttendantCall(win.call) } }
            }

            // ---- stage
            Stage {
                x: Theme.stage.x; y: Theme.stage.y; width: Theme.stage.width; height: Theme.stage.height
                mode: win.mode; light: win.light
            }

            // ---- glass donut dial
            OrbitDial {
                x: Theme.dialCenter.x - width / 2; y: Theme.dialCenter.y - height / 2
                activeIndex: win.mode
                level: win.mode === 4 ? win.light / 100 : win.volume / 20
                onKeyPressed: (i) => { Haptics.play("select"); go(i) }
                onRotated: (s) => {
                    if (win.mode === 4) { const v = Math.max(0, Math.min(100, win.light + s * 5)); Haptics.play(v === win.light ? "boundary" : "detent"); win.light = v; Adapters.setReadingLight(v > 0) }
                    else { const v = Math.max(0, Math.min(20, win.volume + s)); Haptics.play(v === win.volume ? "boundary" : "detent"); win.volume = v; Adapters.setVolume(v) }
                }
                onHolePressed: { Haptics.play("select"); Adapters.togglePlay() }
            }
        }
    }
}
