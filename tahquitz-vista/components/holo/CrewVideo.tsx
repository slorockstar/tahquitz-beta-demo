'use client';
// CrewVideo — the crew call as a person, not a cabin: an upper-body portrait of your flight attendant that comes alive.
// Built from a few generated frames (idle, two mouth shapes, blink, nod) cross-faded in rhythm with a spoken line,
// with a gentle breathing drift and tilt parallax so it feels like live video. She says "I'm on my way" when you call,
// and "Here I am" when she arrives.
import { useEffect, useRef, useState } from 'react';
import s from './holo.module.css';

const F = { idle: '/holo/crew/crew_idle.jpg', t1: '/holo/crew/crew_talk1.jpg', t2: '/holo/crew/crew_talk2.jpg', blink: '/holo/crew/crew_blink.jpg', nod: '/holo/crew/crew_nod.jpg' };
type Key = keyof typeof F;

export default function CrewVideo({ arrived, left, tilt, onCancel }: { arrived: boolean; left: number; tilt: { x: number; y: number }; onCancel: () => void }) {
  const [frame, setFrame] = useState<Key>('idle');
  const [line, setLine] = useState('');
  const timers = useRef<any[]>([]);
  const say = (text: string, mouth: number) => {
    timers.current.forEach(clearTimeout); timers.current = [];
    setLine(text);
    try { const u = new SpeechSynthesisUtterance(text); u.rate = 1; u.pitch = 1.1; const v = speechSynthesis.getVoices().find(v => /en-GB|en-US/.test(v.lang) && /female|samantha|serena|karen|moira|victoria/i.test(v.name)); if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {}
    // mouth flaps in a natural rhythm, then rests with a nod
    const seq: Key[] = []; for (let i = 0; i < mouth; i++) seq.push(i % 3 === 2 ? 'idle' : i % 2 ? 't2' : 't1');
    seq.forEach((k, i) => timers.current.push(setTimeout(() => setFrame(k), 120 + i * 130)));
    timers.current.push(setTimeout(() => setFrame('nod'), 160 + seq.length * 130));
    timers.current.push(setTimeout(() => setFrame('idle'), 800 + seq.length * 130));
  };
  useEffect(() => { say("I'm on my way.", 8); return () => { timers.current.forEach(clearTimeout); try { speechSynthesis.cancel(); } catch {} }; }, []);
  useEffect(() => { if (arrived) say('Here I am — how can I help?', 12); }, [arrived]);
  // natural blinks
  useEffect(() => { const id = setInterval(() => setFrame(f => { if (f !== 'idle') return f; setTimeout(() => setFrame(g => (g === 'blink' ? 'idle' : g)), 140); return 'blink'; }), 3200 + Math.random() * 1500); return () => clearInterval(id); }, []);

  return (
    <div className={s.crewVid}>
      <div className={s.crewFrame} style={{ transform: `translate3d(${tilt.y * 0.35}px, ${tilt.x * 0.3}px, 0) scale(1.06)` }}>
        {(Object.keys(F) as Key[]).map(k => <img key={k} src={F[k]} alt="" className={frame === k ? s.crewOn : ''} draggable={false} />)}
        <i className={s.crewVignette} />
      </div>
      <div className={s.crewSay} key={line}>{line}</div>
      <div className={s.crewInfo2}><b>{arrived ? 'Anna is here' : 'Anna'}</b><span>{arrived ? 'Suite 1A' : `on her way · ${left}s`}</span>
        <button id="crew-cancel" onClick={onCancel}>{arrived ? 'Done' : 'Cancel'}</button></div>
    </div>
  );
}
