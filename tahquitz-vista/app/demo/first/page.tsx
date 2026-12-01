'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import HandsetFirst, { BOARD, type FirstMood } from '@/components/dashboard/HandsetFirst';
import DevPanel, { zip } from '@/components/dashboard/HandsetDevPanel';
import { DEFAULT_THEME, LIBRARY, hexHue, type Theme, type Library } from '@/components/dashboard/HandsetCompact';
import { LANGS, type Lang } from '@/components/dashboard/firstI18n';

const LS_THEME = 'meridian.theme.v1';
const LS_LIB = 'meridian.library.v1';
const QT_FILES = ['Theme.qml', 'OrbitDial.qml', 'DialSegment.qml', 'Main.qml', 'Stage.qml', 'SoftButton.qml', 'Haptics.qml', 'Adapters.qml', 'CMakeLists.txt', 'main.cpp'];

function Toggle({ id, on, set, children }: { id: string; on: boolean; set: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button id={id} onClick={() => set(!on)}
      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${on ? 'bg-white/15 border-white/30 text-white' : 'bg-white/[0.03] border-white/10 text-white/45 hover:text-white/80'}`}>
      {children}
    </button>
  );
}

export default function FirstClassPage() {
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  const [lib, setLib] = useState<Library>(LIBRARY);
  const [loaded, setLoaded] = useState(false);
  const [sim6, setSim6] = useState(false);
  const [dither, setDither] = useState(true);
  const [sound, setSound] = useState(true);
  const [haptic, setHaptic] = useState(true);
  const [mood, setMood] = useState<FirstMood>('auto');
  const [dev, setDev] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scale, setScale] = useState(0.3);
  // ?capture=1 → true-size handset only (for Figma "capture to design")
  const [capture, setCapture] = useState(false);
  const [plus, setPlus] = useState(false);
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setCapture(q.has('capture'));
    try { setPlus(q.has('enhanced') || localStorage.getItem('meridian.first.plus') === '1'); } catch { setPlus(q.has('enhanced')); }
  }, []);
  const togglePlus = (v: boolean) => { setPlus(v); try { localStorage.setItem('meridian.first.plus', v ? '1' : '0'); } catch { /* private */ } };

  useEffect(() => {
    try {
      const t = localStorage.getItem(LS_THEME); if (t) setTheme({ ...DEFAULT_THEME, ...JSON.parse(t) });
      const l = localStorage.getItem(LS_LIB); if (l) setLib({ ...LIBRARY, ...JSON.parse(l) });
    } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(LS_THEME, JSON.stringify(theme)); } catch { /* quota */ } }, [theme, loaded]);
  useEffect(() => { if (loaded) try { localStorage.setItem(LS_LIB, JSON.stringify(lib)); } catch { /* quota */ } }, [lib, loaded]);

  useEffect(() => {
    const fit = () => setScale(Math.min((window.innerHeight - 120) / BOARD.h, (window.innerWidth - (dev ? 480 : 40)) / BOARD.w, 0.5));
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, [dev]);

  async function downloadKit() {
    setBusy(true);
    try {
      const get = (p: string) => fetch(p).then((r) => r.text());
      const iconNames: string[] = JSON.parse(await get('/handset/kit/qt/icons.json'));
      const icons: Record<string, string> = {};
      await Promise.all(iconNames.flatMap((n) => [n, n + '_off']).map(async (n) => { icons[n] = await get(`/handset/kit/qt/icons/${n}.svg`); }));
      const fill = (s: string) => s.replace(/__PRIMARY__/g, theme.primary).replace(/__SECONDARY__/g, theme.secondary).replace(/__AIRLINE__/g, theme.airline).replace(/__HUE__/g, String(Math.round(hexHue(theme.primary))));
      const qt = await Promise.all(QT_FILES.map(async (f) => ({ name: `meridian-first/qt/${f}`, text: fill(await get(`/handset/kit/qt/${f}`)) })));
      const [code, manifest, haptics] = await Promise.all([get('/handset/kit/figma-first/code.js'), get('/handset/kit/figma-first/manifest.json'), import('@/components/dashboard/firstHaptics')]);
      const readme = `MERIDIAN FIRST (ORBIT) KIT\n==========================\nBrand: ${theme.airline} · primary ${theme.primary} · secondary ${theme.secondary}\n\nfigma/  Figma file builder. Figma desktop > Plugins > Development > Import plugin from manifest > figma/manifest.json, then run "Meridian First Builder".\n        Builds: 6-bit colour variables, Dial Segment components (6 keys x on/off), Soft Button, icon set, and 9 screens at 1286 x 2590 (radius 76, 1px border).\nqt/     Qt Quick (QML) starter. Build with Qt 6.5+: cmake -B build && cmake --build build.\n        Theme.qml already has your brand colours. Wire real systems in Adapters.qml. Haptic table in haptics.json.\n\n6-BIT PANEL RULES\n  - Gradients: 3 stops max, keep them large and soft; dither.png overlay is on by default.\n  - Colours in the Figma variables are already snapped to 6 bits per channel.\n\nNot tested here: the Qt project has not been compiled and the plugin has not been run in Figma by us. Expect small fixes on first run.\n`;
      const files = [
        ...qt,
        { name: 'meridian-first/qt/haptics.json', text: JSON.stringify(haptics.HAPTICS, null, 2) },
        ...Object.entries(icons).map(([n, s]) => ({ name: `meridian-first/qt/icons/${n}.svg`, text: s })),
        { name: 'meridian-first/figma/manifest.json', text: manifest },
        { name: 'meridian-first/figma/code.js', text: `var FIRST_CONFIG = ${JSON.stringify({ theme, icons })};\n${code}` },
        { name: 'meridian-first/README.txt', text: readme },
      ];
      const a = document.createElement('a'); a.href = URL.createObjectURL(zip(files)); a.download = 'meridian-first-kit.zip'; a.click();
    } finally { setBusy(false); }
  }

  if (capture) {
    return (
      <main id="first-capture" style={{ width: BOARD.w, height: BOARD.h, background: '#04060a', fontFamily: theme.font }}>
        <h1 className="sr-only">Meridian First Class handset (Orbit dial)</h1>
        <HandsetFirst theme={theme} lib={lib} sim6={sim6} dither={dither} sound={sound} haptic={haptic} mood={mood} plus={plus} lang={lang} />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#04060a] text-white overflow-auto" style={{ fontFamily: theme.font }}>
      <h1 className="sr-only">Meridian First Class handset (Orbit dial)</h1>
      <header className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-white/5">
        <div className="mr-3">
          <div className="text-sm font-semibold tracking-wide">Meridian First · Orbit</div>
          <div className="text-[10px] text-white/40">1286 × 2590 · 6-bit panel · Qt target</div>
        </div>
        <div id="first-edition" className="flex rounded-full p-1 bg-white/[0.05] border border-white/15 mr-1">
          {([[false, 'Classic'], [true, '✦ Enhanced']] as const).map(([v, l]) => (
            <button key={l} onClick={() => togglePlus(v)} className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${plus === v ? 'text-black' : 'text-white/55 hover:text-white'}`}
              style={plus === v ? { background: theme.primary } : undefined}>{l}</button>
          ))}
        </div>
        <Toggle id="first-6bit" on={sim6} set={setSim6}>6-bit preview</Toggle>
        <Toggle id="first-dither" on={dither} set={setDither}>Dither</Toggle>
        <Toggle id="first-sound" on={sound} set={setSound}>Sound</Toggle>
        <Toggle id="first-haptic" on={haptic} set={setHaptic}>Haptics</Toggle>
        <select id="first-mood" value={mood} onChange={(e) => setMood(e.target.value as FirstMood)}
          className="px-3 py-1.5 rounded-full text-xs bg-white/[0.05] border border-white/15 text-white/80 outline-none">
          {([['auto', 'Mood: Auto (time + holidays)'], ['dawn', 'Mood: Dawn'], ['day', 'Mood: Day'], ['sunset', 'Mood: Sunset'], ['night', 'Mood: Night'], ['winter', 'Holiday: Winter'], ['newyear', 'Holiday: New Year'], ['lunar', 'Holiday: Lunar New Year']] as const).map(([v, l]) => (
            <option key={v} value={v} className="bg-black">{l}</option>
          ))}
        </select>
        {plus && (
          <select id="first-lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)}
            className="px-3 py-1.5 rounded-full text-xs bg-white/[0.05] border border-white/15 text-white/80 outline-none">
            {LANGS.map((l) => <option key={l.id} value={l.id} className="bg-black">{l.name}</option>)}
          </select>
        )}
        <div className="flex-1" />
        <Link id="first-history" href="/demo?simulate=true&device=handset" className="text-xs text-white/45 hover:text-white">Economy · Premium · Business →</Link>
        <button id="first-kit" onClick={downloadKit} disabled={busy} className="px-3 py-1.5 rounded-full text-xs font-medium bg-white/10 hover:bg-white/20 border border-white/15">{busy ? 'Packing…' : '⬇ First Class kit (Figma + Qt)'}</button>
        <button id="first-dev" onClick={() => setDev(!dev)} className="px-3 py-1.5 rounded-full text-xs font-semibold text-black" style={{ background: theme.primary }}>&lt;/&gt; Developer</button>
      </header>
      <div className="flex">
        <section className="flex-1 flex items-center justify-center py-6" style={{ minHeight: 'calc(100vh - 64px)' }}>
          <div style={{ width: BOARD.w * scale, height: BOARD.h * scale }}>
            <div style={{ width: BOARD.w, height: BOARD.h, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
              <HandsetFirst theme={theme} lib={lib} sim6={sim6} dither={dither} sound={sound} haptic={haptic} mood={mood} plus={plus} lang={lang} />
            </div>
          </div>
        </section>
        {dev && (
          <aside className="w-[460px] shrink-0 border-l border-white/5 h-[calc(100vh-64px)] overflow-y-auto">
            <DevPanel theme={theme} setTheme={setTheme} lib={lib} setLib={setLib} mood="night"
              onReset={() => { setTheme(DEFAULT_THEME); setLib(LIBRARY); }} onClose={() => setDev(false)} />
          </aside>
        )}
      </div>
    </main>
  );
}
