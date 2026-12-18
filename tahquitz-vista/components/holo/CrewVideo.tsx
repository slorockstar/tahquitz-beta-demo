'use client';
// CrewVideo — living upper-body portrait of Anna.
// Base idle portrait stays solid underneath while soft expression frames cross-fade smoothly on top (no flicker).
// Syllable-timed speech cadence with gentle head sway, organic breathing, natural blinks, and a warm nod.
import { useEffect, useRef, useState } from 'react';
import s from './holo.module.css';

const F = {
  idle: '/holo/crew/crew_idle.jpg',
  t1: '/holo/crew/crew_talk1.jpg',
  t2: '/holo/crew/crew_talk2.jpg',
  blink: '/holo/crew/crew_blink.jpg',
  nod: '/holo/crew/crew_nod.jpg',
};
type Key = keyof typeof F;
type Cue = { at: number; f: Key; nod?: number };

// Organic, syllable-paced cues rather than a mechanical metronome
const CUES_CALL: Cue[] = [
  { at: 380, f: 't1', nod: 0.4 },   // "I'm"
  { at: 580, f: 't2', nod: 0.6 },
  { at: 790, f: 'idle', nod: 0.2 },
  { at: 910, f: 't1', nod: 0.5 },   // "on"
  { at: 1090, f: 't2', nod: 0.7 },  // "my"
  { at: 1320, f: 't1', nod: 0.4 },  // "way"
  { at: 1520, f: 't2', nod: 0.9 },
  { at: 1840, f: 'nod', nod: 1.0 }, // warm reassuring nod
  { at: 2500, f: 'idle', nod: 0 },
];
const CUES_HERE: Cue[] = [
  { at: 220, f: 't1', nod: 0.5 },   // "Here"
  { at: 430, f: 't2', nod: 0.7 },   // "I am"
  { at: 680, f: 'idle', nod: 0.2 },
  { at: 840, f: 't1', nod: 0.4 },   // "how can"
  { at: 1060, f: 't2', nod: 0.6 },  // "I"
  { at: 1260, f: 't1', nod: 0.8 },  // "help?"
  { at: 1540, f: 'nod', nod: 1.0 },
  { at: 2250, f: 'idle', nod: 0 },
];

export default function CrewVideo({ arrived, left, tilt, onCancel }: { arrived: boolean; left: number; tilt: { x: number; y: number }; onCancel: () => void }) {
  const [frame, setFrame] = useState<Key>('idle');
  const [line, setLine] = useState('');
  const frameRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef(tilt);
  tiltRef.current = tilt;
  const nodTarget = useRef(0);
  const speaking = useRef(false);
  const timers = useRef<any[]>([]);

  const playCues = (text: string, cues: Cue[]) => {
    timers.current.forEach(clearTimeout); timers.current = [];
    speaking.current = true;
    setLine(text);
    cues.forEach(c => {
      timers.current.push(setTimeout(() => {
        setFrame(c.f);
        if (c.nod != null) nodTarget.current = c.nod;
      }, c.at));
    });
    const end = cues[cues.length - 1]?.at ?? 2000;
    timers.current.push(setTimeout(() => { speaking.current = false; }, end + 150));
  };

  useEffect(() => {
    playCues("I'm on my way.", CUES_CALL);
    return () => { timers.current.forEach(clearTimeout); };
  }, []);

  useEffect(() => {
    if (arrived) playCues('Here I am — how can I help?', CUES_HERE);
  }, [arrived]);

  // Organic blinking at varied human intervals (2.6–5.2s)
  useEffect(() => {
    let t1: any, t2: any;
    const schedule = () => {
      t1 = setTimeout(() => {
        if (!speaking.current) {
          setFrame('blink');
          t2 = setTimeout(() => setFrame(f => (f === 'blink' ? 'idle' : f)), 155);
        }
        schedule();
      }, 2600 + Math.random() * 2600);
    };
    schedule();
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  // Continuous multi-frequency breathing, subtle head sway, nod, and phone tilt parallax
  useEffect(() => {
    let raf = 0, nod = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      nod += (nodTarget.current - nod) * 0.08;
      const T = tiltRef.current;
      const bx = Math.sin(t * 0.55) * 3.5 + Math.sin(t * 0.23) * 2 + T.y * 0.32;
      const by = Math.sin(t * 0.9) * 3 + Math.cos(t * 0.37) * 1.5 + nod * 5.5 + T.x * 0.28;
      const rot = Math.sin(t * 0.48) * 1.1 + Math.cos(t * 0.19) * 0.6 + nod * 1.4;
      const sc = 1.07 + Math.sin(t * 0.9) * 0.006 + nod * 0.012;
      if (frameRef.current) {
        frameRef.current.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={s.crewVid}>
      <div ref={frameRef} className={s.crewFrame}>
        {/* idle stays solid underneath so cross-fading expressions never flickers */}
        <img src={F.idle} alt="Anna" className={s.crewBase} draggable={false} />
        {(['t1', 't2', 'blink', 'nod'] as Key[]).map(k => (
          <img key={k} src={F[k]} alt="" className={frame === k ? s.crewOn : ''} draggable={false} />
        ))}
        <i className={s.crewVignette} />
      </div>
      <div className={s.crewSay} key={line}>{line}</div>
      <div className={s.crewInfo2}>
        <b>{arrived ? 'Anna is here' : 'Anna'}</b>
        <span>{arrived ? 'Suite 1A' : `on her way · ${left}s`}</span>
        <button id="crew-cancel" onClick={onCancel}>{arrived ? 'Done' : 'Cancel'}</button>
      </div>
    </div>
  );
}
