import QtQuick
import QtQuick.Layouts
import "."

// Upper "stage" screen. One page per dial key. Starter content — replace with your data models.
Item {
    id: stage
    property int mode: 0
    property int light: 0
    clip: true

    Rectangle { anchors.fill: parent; radius: Theme.stageRadius; color: Qt.rgba(1, 1, 1, 0.035); border.color: Qt.rgba(1, 1, 1, 0.08) }

    StackLayout {
        id: pages
        anchors.fill: parent; anchors.margins: 56
        currentIndex: stage.mode
        // key change = soft slide/blur in (mirrors the web demo transition)
        onCurrentIndexChanged: { enter.restart() }
        ParallelAnimation { id: enter
            NumberAnimation { target: pages; property: "opacity"; from: 0; to: 1; duration: 450; easing.type: Easing.OutCubic }
            NumberAnimation { target: pages; property: "anchors.topMargin"; from: 96; to: 56; duration: 450; easing.type: Easing.OutCubic }
        }

        Page { title: "NOW PLAYING · MOVIE"; heading: "Last Light"; sub: "Sci-Fi · 2h 18m · PG-13"
            Rectangle { Layout.fillWidth: true; height: 14; radius: 7; color: Qt.rgba(1, 1, 1, 0.12)
                Rectangle { width: parent.width * 0.33; height: parent.height; radius: 7; color: Theme.accent } }
            RowLayout { Layout.alignment: Qt.AlignHCenter; spacing: 40
                SoftButton { icon: "rewind"; size: 120; onClicked: Adapters.seekBy(-15) }
                SoftButton { icon: "pause"; size: 120; onClicked: Adapters.togglePlay() }
                SoftButton { icon: "forward"; size: 120; onClicked: Adapters.seekBy(15) } }
        }
        Page { title: "WATCH"; heading: "Movies · TV · Games"; sub: "Turn the glass ring to browse · tap the centre to play" }
        Page { title: "LISTEN"; heading: "Velvet Horizon"; sub: "Amara Sol" }
        Page { title: "SEAT"; heading: "Upright"; sub: "Head · Back · Legs · Feet — ring adjusts the selected part"
            RowLayout { spacing: 16; Repeater { model: ["Upright", "Relax", "Lounge", "Lay flat"]
                Rectangle { width: 250; height: 100; radius: 28; color: Qt.rgba(1, 1, 1, 0.06); border.color: Qt.rgba(1, 1, 1, 0.12)
                    Text { anchors.centerIn: parent; text: modelData; color: "white"; font.pixelSize: 28 }
                    MouseArea { anchors.fill: parent; onClicked: { Haptics.play("select"); Adapters.seatPreset(modelData) } } } } }
        }
        Page { title: "READING LIGHT"; heading: stage.light + "%"; sub: stage.light ? "Turn the ring to dim" : "Off" }
        Page { title: "MAP"; heading: "LAX → LHR"; sub: "5h 41m to London · 38,000 ft · 572 mph" }
    }

    component Page: ColumnLayout {
        property string title; property string heading; property string sub
        spacing: 18
        Text { text: title; color: Theme.accent; font.pixelSize: 28; font.letterSpacing: 7 }
        Text { text: heading; color: "white"; font.pixelSize: Theme.titleSize; font.weight: Font.DemiBold }
        Text { text: sub; color: Theme.textSecondary; font.pixelSize: Theme.bodySize; wrapMode: Text.WordWrap; Layout.fillWidth: true }
        Item { Layout.fillHeight: true; width: 1 }
    }

    // Gestures: swipe = prev/next · long press = options sheet (hard press on force-sensing panels)
    MouseArea {
        anchors.fill: parent; z: -1
        property real sx: 0
        pressAndHoldInterval: Theme.hardPressMs
        onPressed: (m) => sx = m.x
        onReleased: (m) => { if (Math.abs(m.x - sx) > 110) { Haptics.play("detent"); Adapters.next(m.x < sx ? 1 : -1) } }
        onPressAndHold: Haptics.play("hardpress")
    }
}
