'use client';
// Deck — the playable object behind an opened sleeve.
// Music: a turntable. Drag the tonearm onto the record to drop the needle (plays); lift it off to pause.
//        Swipe the record back into its sleeve to pause; tap the sleeve edge to slide it out again.
// Movies: a VHS cassette. Turn it with your finger to rewind / fast-forward (the spools spin); tap to play / stop.
import { useEffect, useRef, useState } from 'react';
import s from './deck.module.css';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const buzz = (p: number | number[] = 8) => { try { navigator.vibrate?.(p as any); } catch {} };

type Props = { kind: 'Music' | 'Movies'; art: string; k: number; playing: boolean; onToggle: (play: boolean) => void; onSeek?: (sec: number) => void };

export default function Deck({ kind, art, k, playing, onToggle, onSeek }: Props) {
  const box = (z: number) => ({ opacity: Math.max(0, 1 - k * 1.8), pointerEvents: k > 0.5 ? 'none' as const : undefined, transform: `translateZ(${z}px) translate(${-95 * k}px, ${-4 * k}px) scale(${1 - 0.5 * k})` });
  return kind === 'Music' ? <Turntable art={art} box={box} playing={playing} onToggle={onToggle} /> : <Reel art={art} box={box} playing={playing} onToggle={onToggle} onSeek={onSeek} />;
}

function Turntable({ art, box, playing, onToggle }: { art: string; box: (z: number) => any; playing: boolean; onToggle: (p: boolean) => void }) {
  const [out, setOut] = useState(true);         // record slid out of the sleeve
  const [dx, setDx] = useState(0);              // live drag of the record
  const [arm, setArm] = useState(playing ? 22 : -14); // tonearm angle (0 = rest, ~30 = on the record)
  const [armDrag, setArmDrag] = useState(false);
  const pivot = useRef<HTMLSpanElement>(null);
  const rec = useRef<{ x: number } | null>(null);

  useEffect(() => { if (!armDrag) setArm(playing && out ? 22 : -14); }, [playing, out]); // eslint-disable-line

  const armMove = (e: React.PointerEvent) => {
    if (!armDrag) return;
    const r = pivot.current!.getBoundingClientRect();
    const a = Math.atan2(r.left + r.width / 2 - e.clientX, e.clientY - (r.top + r.height / 2)) * 57.3;
    const v = clamp(a, -16, 32);
    if ((v > 10) !== (arm > 10)) buzz(v > 10 ? 6 : 4);
    setArm(v);
  };
  const armUp = (e: React.PointerEvent) => {
    e.stopPropagation(); setArmDrag(false);
    const on = arm > 10 && out;
    setArm(on ? 22 : -14);
    if (on && !playing) { buzz([4, 30, 12]); onToggle(true); }       // needle drop
    if (!on && playing) { buzz(10); onToggle(false); }
  };

  return (
    <>
      {/* record (behind the sleeve) */}
      <div className={s.box} style={box(60)}>
        <span className={s.record}
          style={{ left: (out ? 92 : 4) + dx, transition: rec.current ? 'none' : undefined }}
          onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); rec.current = { x: e.clientX }; }}
          onPointerMove={e => { if (rec.current) setDx(clamp(e.clientX - rec.current.x, out ? -88 : 0, out ? 20 : 92)); }}
          onPointerUp={e => {
            e.stopPropagation(); const d = dx; rec.current = null; setDx(0);
            if (out && d < -45) { setOut(false); buzz(14); if (playing) onToggle(false); }     // slide back in → pause
            else if (!out && d > 30) { setOut(true); buzz(10); }
          }}>
          <i className={s.grooves} style={{ animationPlayState: playing ? 'running' : 'paused' }}>
            <b style={{ backgroundImage: `url("${art}")` }} />
          </i>
        </span>
      </div>
      {/* sleeve edge tap target when the record is tucked in */}
      {!out && <div className={s.box} style={box(90)}><button className={s.pullTab} onPointerDown={e => e.stopPropagation()} onClick={() => { setOut(true); buzz(10); }}>Slide out ›</button></div>}
      {/* tonearm (in front) */}
      <div className={s.box} style={box(90)}>
        <span ref={pivot} className={s.pivot} />
        <span className={`${s.arm} ${armDrag ? s.armDrag : ''}`} style={{ transform: `rotate(${arm}deg)` }}
          onPointerDown={e => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); setArmDrag(true); buzz(4); }}
          onPointerMove={armMove} onPointerUp={armUp} onPointerCancel={armUp}>
          <i className={s.head} />
        </span>
        <span className={s.hint}>{!out ? 'Record is in its sleeve' : playing ? 'Lift the arm or slide the record in to pause' : 'Drop the needle to play'}</span>
      </div>
    </>
  );
}

function Reel({ art, box, playing, onToggle, onSeek }: { art: string; box: (z: number) => any; playing: boolean; onToggle: (p: boolean) => void; onSeek?: (sec: number) => void }) {
  const [rot, setRot] = useState(0);
  const g = useRef<{ a: number; moved: number; cx: number; cy: number } | null>(null);
  const el = useRef<HTMLSpanElement>(null);
  const raf = useRef(0);
  const vel = useRef(0);

  // rolling: the reel turns on its own; after a flick it coasts with momentum
  useEffect(() => {
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000; last = now;
      if (!g.current) {
        const base = playing ? 14 : 0; // a gentle, cinematic turn
        vel.current += (base - vel.current) * Math.min(1, dt * 1.5);
        if (Math.abs(vel.current) > 0.5) setRot(r => r + vel.current * dt);
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing]);

  const ang = (e: React.PointerEvent) => { const c = g.current!; return Math.atan2(e.clientY - c.cy, e.clientX - c.cx) * 57.3; };

  return (
    <>
      <div className={s.box} style={box(60)}>
        <span ref={el} className={`${s.cassette} ${playing ? s.cassetteIn : ''}`}
          onPointerDown={e => {
            e.stopPropagation(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
            const r = el.current!.getBoundingClientRect();
            g.current = { a: 0, moved: 0, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; g.current.a = ang(e); vel.current = 0;
          }}
          onPointerMove={e => {
            const c = g.current; if (!c) return;
            let a = ang(e), d = a - c.a; if (d > 180) d -= 360; if (d < -180) d += 360;
            c.a = a; c.moved += Math.abs(d);
            setRot(r => r + d); vel.current = d * 60;
            onSeek?.(d / 6); // a full turn ≈ 1 minute of film
            if (Math.floor((rot + d) / 30) !== Math.floor(rot / 30)) buzz(3); // sprocket clicks
          }}
          onPointerUp={e => {
            e.stopPropagation(); const c = g.current; g.current = null;
            if (c && c.moved < 6) { buzz(playing ? 10 : [6, 30, 6]); onToggle(!playing); }
          }}>
          <span className={s.label} style={{ backgroundImage: `url("${art}")` }} />
          <span className={s.window}>
            {[0, 1].map(j => (
              <span key={j} className={s.spool} style={{ transform: `rotate(${rot}deg)`, ['--wound' as any]: j === 0 ? 0.9 : 0.55 }}>
                {[0, 1, 2, 3, 4, 5].map(i => <i key={i} style={{ transform: `rotate(${i * 60}deg)` }} />)}
              </span>
            ))}
            <span className={s.tape} />
          </span>
        </span>
      </div>
      <div className={s.box} style={box(90)}>
        {playing && <span className={s.flicker} />}
        <span className={s.hint}>{playing ? 'Playing · turn the tape to rewind / ffwd · tap to stop' : 'Tap the tape to play · turn it to scrub'}</span>
      </div>
    </>
  );
}
