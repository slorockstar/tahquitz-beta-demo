import QtQuick
import "."

// Round touch soft button used in the strip and on the stage.
Rectangle {
    id: btn
    property string icon: "home"
    property int size: 130
    property bool checked: false
    signal clicked()
    width: size; height: size; radius: size / 2
    color: checked ? Theme.accent : Qt.rgba(1, 1, 1, 0.07)
    border.color: Qt.rgba(1, 1, 1, 0.14); border.width: 1
    scale: area.pressed ? 0.9 : 1
    Behavior on scale { SpringAnimation { spring: 5; damping: 0.35 } }
    Behavior on color { ColorAnimation { duration: 250 } }
    Image { anchors.centerIn: parent; source: "icons/" + btn.icon + ".svg"; width: btn.size * 0.42; height: width; sourceSize: Qt.size(width * 2, height * 2) }
    MouseArea { id: area; anchors.fill: parent; onClicked: { Haptics.play("tick"); btn.clicked() } }
}
