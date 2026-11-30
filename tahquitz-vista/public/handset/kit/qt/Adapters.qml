pragma Singleton
import QtQuick

// Aircraft integration seam for Qt — same contract as meridianAdapters.ts.
// Replace each body with calls to the seat box / IFE head-end (REST, WebSocket, ARINC 628 gateway, etc.).
QtObject {
    function togglePlay()            { console.log("[adapter] togglePlay") }
    function seekBy(sec)             { console.log("[adapter] seekBy", sec) }
    function next(dir)               { console.log("[adapter] next", dir) }
    function setVolume(level)        { console.log("[adapter] setVolume", level) }   // 0..20
    function setReadingLight(on)     { console.log("[adapter] setReadingLight", on) }
    function setAttendantCall(on)    { console.log("[adapter] setAttendantCall", on) }
    function seatPreset(name)        { console.log("[adapter] seatPreset", name) }    // Upright | Relax | Lounge | Lay flat
    function setSeat(part, value)    { console.log("[adapter] setSeat", part, value) } // head|back|legs|feet, 0..100
    signal cabinState(var state)     // { paActive, lightsDimmed, seatbeltSign, phase } — pause audio when paActive
}
