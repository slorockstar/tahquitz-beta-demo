// Extended (fictional) library for the Basic handset — 30 albums, 30 films.
// Existing titles keep their artwork; new ones get generated SVG covers (circles only, deterministic per title).
import { ALBUMS, FILMS, type Album, type Film, type Track } from '@/components/dashboard/firstLibrary';

const hash = (str: string) => { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const rng = (seed: number) => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909)) >>> 0) / 4294967296;
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function cover(title: string, by: string, hue: number): string {
  const r = rng(hash(title));
  const h2 = (hue + 30 + r() * 140) % 360;
  const bg1 = `hsl(${hue} ${50 + r() * 30}% ${18 + r() * 30}%)`;
  const bg2 = `hsl(${h2} ${50 + r() * 30}% ${8 + r() * 25}%)`;
  const ink = `hsl(${(hue + 180) % 360} 90% ${70 + r() * 20}%)`;
  const style = Math.floor(r() * 5);
  let art = '';
  if (style === 0) { // big sun on a horizon
    const y = 120 + r() * 60;
    art = `<circle cx="${100 + r() * 100}" cy="${y}" r="${60 + r() * 50}" fill="${ink}"/><rect y="${y + 20}" width="300" height="200" fill="${bg2}" opacity=".85"/>`;
  } else if (style === 1) { // concentric rings
    const cx = 80 + r() * 140, cy = 80 + r() * 140;
    for (let i = 8; i > 0; i--) art += `<circle cx="${cx}" cy="${cy}" r="${i * 22}" fill="none" stroke="${ink}" stroke-width="${1 + r() * 4}" opacity="${0.25 + i / 12}"/>`;
  } else if (style === 2) { // overlapping discs
    for (let i = 0; i < 3; i++) art += `<circle cx="${70 + i * 80}" cy="${130 + (r() - .5) * 60}" r="${70 + r() * 30}" fill="hsl(${(hue + i * 50) % 360} 85% ${55 + i * 8}%)" opacity=".75" style="mix-blend-mode:screen"/>`;
  } else if (style === 3) { // dot grid fading
    for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) { const s = ((x + y) / 16) * 12 * r() + 2; art += `<circle cx="${22 + x * 32}" cy="${22 + y * 32}" r="${s}" fill="${ink}" opacity=".85"/>`; }
  } else { // eclipse
    const cx = 150, cy = 140;
    art = `<circle cx="${cx}" cy="${cy}" r="92" fill="${ink}"/><circle cx="${cx + 18 + r() * 20}" cy="${cy - 10}" r="88" fill="${bg1}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/>${art}<text x="18" y="262" font-family="Helvetica Neue,Helvetica,Arial" font-weight="700" font-size="22" fill="#fff">${esc(title)}</text><text x="18" y="284" font-family="Helvetica Neue,Helvetica,Arial" font-size="13" fill="#fff" opacity=".75">${esc(by)}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const T = (names: string[]): Track[] => names.map((title, i) => ({ n: i + 1, title, secs: 170 + ((i * 47 + title.length * 13) % 140) }));
const id = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '_');

const NEW_ALBUMS: [string, string, number, string, string, string[]][] = [
  ['Cloud Atlas Radio', 'Mira Vance', 2026, 'Dream Pop', 'Halo House', ['Static Bloom', 'Overhead', 'Paper Skies', 'Lull', 'Wingtip', 'Radio Dawn']],
  ['Tidal Hearts', 'The Low Coast', 2025, 'Indie Rock', 'Breakwater', ['Undertow', 'Tidal Hearts', 'Pier 9', 'Saltwater Kids', 'Riptide', 'Shoreline']],
  ['Midnight Bloom', 'Saya Ren', 2026, 'R&B', 'Lumen', ['Bloom', 'Late Text', 'Velvet', 'Glow Up', 'Stay', 'Nightjasmine']],
  ['Polar Night', 'Nordlys', 2024, 'Ambient', 'Quiet North', ['Aurora', 'Snowfield', 'Hush', 'Ice Choir', 'Long Night']],
  ['Copper Sun', 'Desert Ensemble', 2025, 'World', 'Sahel', ['Copper Sun', 'Caravan', 'Oasis', 'Sandglass', 'Mirage', 'Dusk Prayer']],
  ['Slow Orbit', 'Theo Marlow', 2026, 'Electronic', 'Polar Signal', ['Launch', 'Slow Orbit', 'Perigee', 'Weightless', 'Re-entry']],
  ['Lantern Songs', 'Ivy & the Wren', 2025, 'Folk', 'Driftwood', ['Lantern', 'Hollow Oak', 'Rivermouth', 'Kindling', 'Winter Wren', 'Home Fires']],
  ['Altitude Sickness', 'JETSET', 2026, 'Pop Punk', 'Skyline', ['Takeoff', 'Turbulence', 'Window Seat', 'Duty Free', 'Red Eye', 'Arrivals']],
  ['Moonlit Sonatas', 'Clara Ostrova', 2024, 'Classical', 'Aurelia', ['Sonata I', 'Sonata II', 'Moonlit', 'Adagio', 'Finale']],
  ['Neon Tokyo', 'Kei Arata', 2026, 'City Pop', 'Polar Signal', ['Shinjuku', 'Neon Rain', 'Last Train', 'Kissaten', 'Harbour Lights']],
  ['Golden Hour Club', 'Sunny Days', 2025, 'Funk', 'Groove Line', ['Get Up', 'Golden Hour', 'Roller Disco', 'Sunkissed', 'Encore']],
  ['Blue Note Skies', 'Marcus Lee Trio', 2024, 'Jazz', 'Blue Cabin', ['Skyline', 'Blue Note', 'Holding Pattern', 'Clear Air', 'Touchdown']],
  ['Ember & Ash', 'Rosa Hart', 2026, 'Singer-Songwriter', 'Lumen', ['Ember', 'Ash', 'Kerosene', 'Letters', 'Rebuild']],
  ['Satellite Love', 'Orbiter', 2025, 'Synthwave', 'Neon Road', ['Satellite', 'Grid', 'Chrome Heart', 'Night Drive', 'Signal']],
  ['Rain on Lisbon', 'Fado Novo', 2025, 'Fado', 'Atlântico', ['Saudade', 'Alfama', 'Rain on Lisbon', 'Tram 28', 'Tejo']],
  ['Heartland', 'Wyatt Rhodes', 2026, 'Country', 'Prairie', ['Heartland', 'Dirt Road', 'Porch Light', 'County Fair', 'Long Way Home']],
  ['Deep Focus', 'Lo Studio', 2026, 'Lo-fi', 'Chill Desk', ['Coffee', 'Pages', 'Deep Focus', 'Window Rain', 'Nap']],
  ['Carnival', 'Banda Sol', 2025, 'Latin', 'Calor', ['Carnival', 'Samba Noite', 'Sol', 'Fuego', 'Mañana']],
  ['Orchard', 'The Pear Trees', 2024, 'Indie Pop', 'Driftwood', ['Orchard', 'Cider', 'Picnic', 'August', 'Harvest Moon']],
  ['Afterimage', 'Nova Kade', 2026, 'Alt Pop', 'Halo House', ['Afterimage', 'Flash', 'Echo Park', 'Ghost Light', 'Fade']],
];

const NEW_FILMS: [string, number, string, string, number, string, string[], string, boolean?][] = [
  ['The Long Descent', 2026, 'Thriller', 'PG-13', 118, 'Mara Kell', ['Idris Vale', 'June Park'], 'A flight engineer has two hours to find out who rewired the autopilot.'],
  ['Summer of the Comet', 2025, 'Coming-of-age', 'PG', 104, 'Leo Brandt', ['Ava Moss', 'Kit Rowan'], 'Four friends chase a comet across Norway the summer before everything changes.'],
  ['Atlas Rising', 2026, 'Sci-Fi', 'PG-13', 142, 'Ren Okafor', ['Sol Dumas', 'Mika Ito'], 'Humanity’s first orbital city wakes up with no memory of who built it.'],
  ['Bistro Nights', 2025, 'Comedy', 'PG-13', 98, 'Sara Lind', ['Pierre Dax', 'Holly Fern'], 'A failing Paris bistro gets one shot: a food critic who hates everything.'],
  ['The Quiet Ocean', 2026, 'Documentary', 'G', 78, 'Blue Planet Unit', ['Narrated by Ines Roa'], 'Listening to whale song across the deepest trench on Earth.'],
  ['Kites Over Kabul', 2024, 'Drama', 'PG-13', 121, 'Farid Noor', ['Zara Amin', 'Ali Reza'], 'Two brothers, one kite contest, and a promise kept twenty years later.'],
  ['Moon Bunny', 2025, 'Animation', 'G', 84, 'Hana Sato', ['Voices: Lily Tran', 'Max Ode'], 'A small rabbit builds a rocket out of rice cakes to visit the moon.', true],
  ['Silent Running Water', 2026, 'Mystery', 'PG-13', 112, 'Gwen Ashby', ['Tom Hale', 'Nia Cole'], 'A missing hydrologist, a flooded village, and a map drawn in ink that only shows when wet.'],
  ['Velocity', 2026, 'Action', 'PG-13', 126, 'Dex Romero', ['Rhea Stone', 'Jax Cole'], 'A courier with a stolen prototype must cross Europe in a single night.'],
  ['The Lighthouse Keeper’s Daughter', 2025, 'Romance', 'PG', 116, 'Isla Grant', ['Cora Bell', 'Finn Ash'], 'Letters left in a lighthouse wall connect two lovers a century apart.'],
  ['Spice & Stardust', 2026, 'Family', 'G', 92, 'Anil Mehra', ['Voices: Ravi Shah', 'Mina Joy'], 'A young chef cooks for an alien delegation that has never tasted salt.', true],
  ['Blackout City', 2025, 'Thriller', 'R', 109, 'Victor Krane', ['Leah Ford', 'Omar Haq'], 'When the grid fails, a night-shift nurse becomes the city’s last signal.'],
  ['Northern Lights Express', 2026, 'Adventure', 'PG', 101, 'Erik Lund', ['Freya Holm', 'Arlo Kim'], 'A sleeper train to the Arctic Circle, and a passenger who isn’t on the manifest.'],
  ['The Last Tailor of Naples', 2024, 'Drama', 'PG', 107, 'Lucia Ferri', ['Gianni Russo', 'Elena Marchi'], 'An old tailor takes one final commission — a wedding suit for his estranged son.'],
  ['Gravity Garden', 2026, 'Animation', 'G', 86, 'Mei Lin', ['Voices: Ruby Cho', 'Ben Ortiz'], 'Plants on a space station start growing toward a mystery signal.', true],
  ['Double Exposure', 2025, 'Crime', 'R', 119, 'Nadia Kurt', ['Sam Vega', 'Iris Lowe'], 'A photographer finds the same stranger in every picture she has ever taken.'],
  ['Wild Horizon', 2026, 'Documentary', 'G', 88, 'Earth Unit', ['Narrated by Elena Ruiz'], 'A year with the last wild horses of Mongolia.'],
];

const hueOf = (t: string) => hash(t) % 360;
// Photo-real covers live in /public/handset/basic/<id>.jpg; any title without one falls back to its generated SVG.
import { PHOTOS, MISSING } from './basicPhotos';
const art = (i: string, title: string, by: string, hue: number) => (PHOTOS.includes(i) ? `/handset/basic/${i}.jpg` : cover(title, by, hue));

export const B_ALBUMS: Album[] = [
  ...ALBUMS.map(a => (MISSING.includes(a.art) ? { ...a, art: cover(a.title, a.artist, a.hue) } : a)),
  ...NEW_ALBUMS.map(([title, artist, year, genre, label, tracks]) => { const hue = hueOf(title); return { id: id(title), title, artist, year, genre, label, hue, art: art(id(title), title, artist, hue), tracks: T(tracks) }; }),
];

export const B_FILMS: Film[] = [
  ...FILMS.map(f => (MISSING.includes(f.art) ? { ...f, art: cover(f.title, f.director, f.hue) } : f)),
  ...NEW_FILMS.map(([title, year, genre, rating, mins, director, cast, synopsis, kids]) => { const hue = hueOf(title); return { id: id(title), kind: 'Movies' as const, title, year, genre, rating, mins, director, cast, synopsis, hue, kids, art: art(id(title), title, director, hue) }; }),
];
