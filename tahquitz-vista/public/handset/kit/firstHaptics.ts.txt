/* Haptic + audio cue table for the First Class handset.
   Same table is exported to Qt (haptics.json). On hardware, `lra` drives the
   linear resonant actuator; in the browser we approximate with navigator.vibrate
   and a short Web Audio tone so the presenter can hear each cue. */

export type Cue = 'tick' | 'detent' | 'select' | 'boundary' | 'bridge' | 'call' | 'hardpress' | 'error' | 'wake';

export const HAPTICS: Record<Cue, { lra: { freqHz: number; ms: number; amp: number }[]; tone: { hz: number; ms: number; type: OscillatorType; gain: number }[]; use: string }> = {
  tick:      { lra: [{ freqHz: 170, ms: 8, amp: 0.35 }],                                   tone: [{ hz: 2400, ms: 12, type: 'sine', gain: 0.05 }],                    use: 'Soft button tap' },
  detent:    { lra: [{ freqHz: 200, ms: 6, amp: 0.5 }],                                    tone: [{ hz: 1800, ms: 8, type: 'triangle', gain: 0.06 }],                 use: 'Each 15° click of the rotary ring' },
  select:    { lra: [{ freqHz: 160, ms: 14, amp: 0.8 }],                                   tone: [{ hz: 880, ms: 40, type: 'sine', gain: 0.08 }, { hz: 1320, ms: 60, type: 'sine', gain: 0.06 }], use: 'Glass dial key / jewel press' },
  boundary:  { lra: [{ freqHz: 120, ms: 22, amp: 1 }],                                     tone: [{ hz: 220, ms: 50, type: 'square', gain: 0.03 }],                   use: 'Ring hits min / max' },
  bridge:    { lra: [{ freqHz: 150, ms: 10, amp: 0.4 }, { freqHz: 190, ms: 10, amp: 0.25 }], tone: [{ hz: 660, ms: 30, type: 'sine', gain: 0.04 }, { hz: 990, ms: 80, type: 'sine', gain: 0.04 }], use: 'Light bridge arrives at the stage' },
  call:      { lra: [{ freqHz: 150, ms: 30, amp: 0.7 }, { freqHz: 150, ms: 30, amp: 0.7 }],  tone: [{ hz: 1046, ms: 120, type: 'sine', gain: 0.07 }, { hz: 784, ms: 180, type: 'sine', gain: 0.07 }], use: 'Attendant call on / off' },
  hardpress: { lra: [{ freqHz: 110, ms: 18, amp: 1 }],                                     tone: [{ hz: 440, ms: 30, type: 'triangle', gain: 0.06 }],                 use: 'Hard press (force touch) opens options' },
  error:     { lra: [{ freqHz: 100, ms: 25, amp: 1 }, { freqHz: 100, ms: 25, amp: 1 }],    tone: [{ hz: 180, ms: 90, type: 'sawtooth', gain: 0.03 }],                 use: 'Action not available' },
  wake:      { lra: [{ freqHz: 180, ms: 10, amp: 0.3 }],                                   tone: [{ hz: 1200, ms: 50, type: 'sine', gain: 0.03 }],                    use: 'Wake from ambient' },
};

let ctx: AudioContext | null = null;
function getCtx() {
  ctx = ctx || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === 'closed') ctx = null;
  else if (ctx.state !== 'running') {
    // Safari can leave a context 'suspended'/'interrupted' forever; resume, and if that fails make a fresh one.
    const old = ctx;
    old.resume().catch(() => { /* */ });
    setTimeout(() => { if (old.state !== 'running' && ctx === old) { old.close().catch(() => { /* */ }); ctx = null; } }, 150);
  }
  ctx = ctx || new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return ctx;
}
// Browsers keep audio suspended until a real tap/key; wheel/scroll doesn't count.
if (typeof window !== 'undefined') {
  const unlock = () => { try { getCtx(); } catch { /* */ } };
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));
}
export function playCue(cue: Cue, opts: { sound: boolean; haptic: boolean }) {
  const c = HAPTICS[cue];
  if (opts.haptic && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try { navigator.vibrate(c.lra.flatMap((p, i) => (i ? [30, p.ms] : [p.ms]))); } catch { /* unsupported */ }
  }
  if (!opts.sound || typeof window === 'undefined') return;
  try {
    const ac = getCtx(); ctx = ac;
    let t = ctx.currentTime;
    for (const tn of c.tone) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = tn.type; o.frequency.value = tn.hz;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(tn.gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + tn.ms / 1000);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + tn.ms / 1000 + 0.02);
      t += tn.ms / 1000 * 0.8;
    }
  } catch { /* audio blocked */ }
}
