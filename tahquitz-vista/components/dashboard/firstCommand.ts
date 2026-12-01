/* Ask Meridian — demo command parser. No AI service: ~40 phrase patterns, chained with "and" / ",".
   Each phrase becomes an Intent the handset executes, with an Undo-able confirm chip. */
export type Intent =
  | { k: 'light'; v: number } | { k: 'volume'; v: number | 'up' | 'down' | 'mute' }
  | { k: 'play'; q: string } | { k: 'pause' } | { k: 'resume' } | { k: 'next' } | { k: 'prev' } | { k: 'skip'; s: number }
  | { k: 'seat'; preset: 'Upright' | 'Relax' | 'Lounge' | 'Lay flat' } | { k: 'sleep' } | { k: 'mode'; m: 'home' | 'watch' | 'listen' | 'seat' | 'light' | 'map' }
  | { k: 'crew'; items: string[] } | { k: 'wake'; what: string } | { k: 'calm' } | { k: 'spa'; s: string } | { k: 'kids'; on: boolean }
  | { k: 'lang'; l: 'en' | 'es' | 'fr' | 'de' | 'ar' | 'zh' } | { k: 'dnd'; on: boolean } | { k: 'arrival' } | { k: 'landing' } | { k: 'eta' }
  | { k: 'swap' } | { k: 'together' } | { k: 'a11y'; what: 'large' | 'contrast' | 'motion' | 'speak' } | { k: 'daily' } | { k: 'tour' }
  | { k: 'subs'; l: string } | { k: 'quiet'; on: boolean } | { k: 'unknown'; q: string };

const num = (s: string) => { const m = s.match(/(\d{1,3})/); return m ? Math.min(100, +m[1]) : null; };

const RULES: [RegExp, (m: RegExpMatchArray, s: string) => Intent | Intent[]][] = [
  [/\b(reading )?light(s)?\b.*\b(off)\b|\blights? out\b/, () => ({ k: 'light', v: 0 })],
  [/\b(reading )?light(s)?\b.*\bdim\b|\bdim (the )?light/, () => ({ k: 'light', v: 25 })],
  [/\b(reading )?light(s)?\b.*\b(bright|full|max)\b/, () => ({ k: 'light', v: 100 })],
  [/\b(reading )?light(s)?\b.*\d/, (_, s) => ({ k: 'light', v: num(s) ?? 70 })],
  [/\b(reading )?light(s)? on\b|\bturn on (the )?light/, () => ({ k: 'light', v: 70 })],
  [/\bmute\b/, () => ({ k: 'volume', v: 'mute' })],
  [/\bvolume\b.*\d/, (_, s) => ({ k: 'volume', v: Math.round((num(s) ?? 50) / 5) })],
  [/\b(louder|volume up|turn it up)\b/, () => ({ k: 'volume', v: 'up' })],
  [/\b(quieter|softer|volume down|turn it down)\b/, () => ({ k: 'volume', v: 'down' })],
  [/\b(pause|stop)\b/, () => ({ k: 'pause' })],
  [/\b(resume|continue|unpause|keep watching)\b/, () => ({ k: 'resume' })],
  [/\bnext (one|episode|song|track)?\b|\bskip (this|song|track)\b/, () => ({ k: 'next' })],
  [/\b(previous|go back a|last (one|track))\b/, () => ({ k: 'prev' })],
  [/\b(skip|forward|ahead) (\d+)/, (m) => ({ k: 'skip', s: +m[2] })],
  [/\brewind\b/, () => ({ k: 'skip', s: -15 })],
  [/\bsubtitles?\b.*\b(english|spanish|french|german|arabic|chinese)\b/, (m) => ({ k: 'subs', l: m[1] })],
  [/\bsubtitles?\b/, () => ({ k: 'subs', l: 'English' })],
  [/\b(together|watch party|sync|with my (partner|wife|husband|friend))\b/, () => ({ k: 'together' })],
  [/\b(play|watch|put on|listen to) (.+)/, (m) => ({ k: 'play', q: m[2] })],
  [/\b(can'?t sleep|cannot sleep|help me sleep|insomnia)\b/, () => [{ k: 'seat', preset: 'Lay flat' }, { k: 'light', v: 0 }, { k: 'spa', s: 'Brown noise' }]],
  [/\b(lie flat|lay flat|flat bed|make it a bed)\b/, () => ({ k: 'seat', preset: 'Lay flat' })],
  [/\b(sleep mode|go to sleep|i'?m going to sleep|goodnight|good night)\b/, () => ({ k: 'sleep' })],
  [/\b(upright|sit up|taxi|takeoff|landing position)\b/, () => ({ k: 'seat', preset: 'Upright' })],
  [/\b(relax|recline)\b/, () => ({ k: 'seat', preset: 'Relax' })],
  [/\blounge\b/, () => ({ k: 'seat', preset: 'Lounge' })],
  [/\bwake me\b(.*)/, (m) => ({ k: 'wake', what: m[1].trim() || 'before landing' })],
  [/\b(i'?m|i am|feel(ing)?) (cold|chilly|freezing)\b/, () => ({ k: 'crew', items: ['Blanket & pillow'] })],
  [/\b(i'?m|i am|feel(ing)?) (hot|warm)\b/, () => ({ k: 'crew', items: ['Cold water', 'Air adjusted'] })],
  [/\b(i'?m|i am|feel(ing)?) (hungry|starving)\b/, () => ({ k: 'crew', items: ['Snack'] })],
  [/\b(anxious|nervous|scared|panic|afraid|anxiety)\b/, () => ({ k: 'calm' })],
  [/\b(champagne|wine|water|coffee|tea|juice|cocktail|drink)\b/, (m) => ({ k: 'crew', items: [m[1][0].toUpperCase() + m[1].slice(1)] })],
  [/\b(clear|clean) (my )?table\b/, () => ({ k: 'crew', items: ['Clear my table'] })],
  [/\bmake (up )?(my )?bed\b/, () => ({ k: 'crew', items: ['Make up my bed'] })],
  [/\b(plates|dishes)\b/, () => ({ k: 'crew', items: ['Pick up plates'] })],
  [/\b(blanket|pillow)\b/, () => ({ k: 'crew', items: ['Blanket & pillow'] })],
  [/\b(call|get|need) (the )?(crew|attendant|steward|help)\b/, () => ({ k: 'crew', items: ['Call'] })],
  [/\b(rain|ocean|forest|white noise|brown noise|spa)\b/, (m) => ({ k: 'spa', s: m[1][0].toUpperCase() + m[1].slice(1) })],
  [/\bkids?( mode)? off\b|\bexit kids\b/, () => ({ k: 'kids', on: false })],
  [/\b(kids|children|child)\b/, () => ({ k: 'kids', on: true })],
  [/\b(spanish|español|espanol)\b/, () => ({ k: 'lang', l: 'es' })],
  [/\b(french|français|francais)\b/, () => ({ k: 'lang', l: 'fr' })],
  [/\b(german|deutsch)\b/, () => ({ k: 'lang', l: 'de' })],
  [/\b(arabic|عربي|العربية)\b/, () => ({ k: 'lang', l: 'ar' })],
  [/\b(chinese|mandarin|中文)\b/, () => ({ k: 'lang', l: 'zh' })],
  [/\benglish\b/, () => ({ k: 'lang', l: 'en' })],
  [/\b(do not disturb|don'?t disturb|dnd)\b.*\boff\b/, () => ({ k: 'dnd', on: false })],
  [/\b(do not disturb|don'?t disturb|dnd|leave me alone)\b/, () => ({ k: 'dnd', on: true })],
  [/\b(quiet hours|night mode)\b/, () => ({ k: 'quiet', on: true })],
  [/\b(weather|jacket|temperature) ?(in|at)?/, () => ({ k: 'landing' })],
  [/\b(arrival|taxi|train|wifi|wi-fi|gate|connection)\b/, () => ({ k: 'arrival' })],
  [/\b(how long|when (do|will) we land|time (left|to land)|eta|are we there)\b/, () => ({ k: 'eta' })],
  [/\b(where are we|map|flight path|show (me )?the map)\b/, () => ({ k: 'mode', m: 'map' })],
  [/\b(swap|switch screens?|flip)\b/, () => ({ k: 'swap' })],
  [/\b(bigger|larger) text\b|\btext (bigger|larger)\b/, () => ({ k: 'a11y', what: 'large' })],
  [/\b(high )?contrast\b/, () => ({ k: 'a11y', what: 'contrast' })],
  [/\b(less|reduce) (motion|animation)\b/, () => ({ k: 'a11y', what: 'motion' })],
  [/\b(read (it )?aloud|speak|voice over|voiceover)\b/, () => ({ k: 'a11y', what: 'speak' })],
  [/\b(mantra|daily card|inspire me|motivate)\b/, () => ({ k: 'daily' })],
  [/\b(help|how do i|tutorial|walkthrough)\b/, () => ({ k: 'tour' })],
  [/\b(movies?|films?|watch something)\b/, () => ({ k: 'mode', m: 'watch' })],
  [/\b(music|songs?)\b/, () => ({ k: 'mode', m: 'listen' })],
  [/\bseat\b/, () => ({ k: 'mode', m: 'seat' })],
  [/\bhome\b/, () => ({ k: 'mode', m: 'home' })],
];

export function parse(input: string): Intent[] {
  const out: Intent[] = [];
  for (const raw of input.toLowerCase().replace(/[’‘]/g, "'").replace(/[?!.]+$/, '').split(/\s*(?:,| and then | and |;| then )\s*/)) {
    const s = raw.trim().replace(/^(please |can you |could you |hey meridian,? |meridian,? )/, '').replace(/ please$/, '');
    if (!s) continue;
    const r = RULES.find(([re]) => re.test(s));
    if (!r) { out.push({ k: 'unknown', q: s }); continue; }
    const v = r[1](s.match(r[0])!, s);
    out.push(...(Array.isArray(v) ? v : [v]));
  }
  return out;
}

export const SUGGEST = [
  'Reading light 25%', 'Play James Bond', 'Dim the lights and play something relaxing', 'I can’t sleep', 'I’m cold',
  'Champagne and clear my table', 'Wake me 1 hour before landing', 'How long until we land?', 'I’m nervous about flying',
  'Rain sounds', 'Watch together', 'Spanish', 'Weather in London', 'Do not disturb', 'Lie flat', 'Larger text',
];
