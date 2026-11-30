pragma Singleton
import QtQuick

// Haptic + audio cue player. Table matches haptics.json and the web demo (firstHaptics.ts).
// On hardware: replace console.log with your LRA driver call (e.g. a C++ HapticsDriver exposed to QML)
// and play the tone via QtMultimedia SoundEffect / QAudioSink.
QtObject {
    readonly property var table: ({
        tick:      { lra: [[170, 8, 0.35]],                 tone: [[2400, 12]] },
        detent:    { lra: [[200, 6, 0.5]],                  tone: [[1800, 8]] },
        select:    { lra: [[160, 14, 0.8]],                 tone: [[880, 40], [1320, 60]] },
        boundary:  { lra: [[120, 22, 1.0]],                 tone: [[220, 50]] },
        bridge:    { lra: [[150, 10, 0.4], [190, 10, 0.25]], tone: [[660, 30], [990, 80]] },
        call:      { lra: [[150, 30, 0.7], [150, 30, 0.7]],  tone: [[1046, 120], [784, 180]] },
        hardpress: { lra: [[110, 18, 1.0]],                 tone: [[440, 30]] },
        error:     { lra: [[100, 25, 1.0], [100, 25, 1.0]],  tone: [[180, 90]] },
        wake:      { lra: [[180, 10, 0.3]],                 tone: [[1200, 50]] }
    })
    function play(cue) {
        const c = table[cue]; if (!c) return
        // HapticsDriver.pulse(freqHz, ms, amp) for each c.lra entry
        console.log("[haptic]", cue, JSON.stringify(c.lra))
    }
}
