// Enhanced (Meridian First · Orbit) content library — all titles, people and artists are fictional.
export type Film = {
  id: string; title: string; year: number; genre: string; rating: string; mins: number;
  director: string; cast: string[]; synopsis: string; art: string; hue: number;
  isNew?: boolean; top?: number; kids?: boolean; kind: 'Movies' | 'TV';
};
export type Track = { n: number; title: string; secs: number };
export type Album = {
  id: string; title: string; artist: string; year: number; genre: string; label: string;
  art: string; hue: number; tracks: Track[];
};

const P = (f: string) => `/handset/lib/${f}.jpg`;

export const FILMS: Film[] = [
  { id: 'last_light', kind: 'Movies', title: 'Last Light', year: 2026, genre: 'Sci-Fi', rating: 'PG-13', mins: 138, director: 'Imogen Hale', cast: ['Dev Arora', 'Lise Marchand'], synopsis: 'A lone pilot races a dying sun to bring the last colony ship home.', art: '/handset/last_light.jpg', hue: 28, top: 1 },
  { id: 'harbor_lights', kind: 'Movies', title: 'Harbor Lights', year: 2025, genre: 'Romance', rating: 'PG', mins: 112, director: 'Paolo Ricci', cast: ['Nina Okafor', 'Tom Lisle'], synopsis: 'Two strangers keep missing each other in a seaside town — until the festival night.', art: '/handset/harbor_lights.jpg', hue: 340, top: 4 },
  { id: 'glass_meridian', kind: 'Movies', title: 'The Glass Meridian', year: 2026, genre: 'Thriller', rating: 'PG-13', mins: 124, director: 'Ana Weiss', cast: ['Marcus Bell', 'Yuki Tan'], synopsis: 'A cartographer finds a map that redraws itself every night — and someone wants it back.', art: P('glass_meridian'), hue: 200, isNew: true, top: 2 },
  { id: 'saffron_road', kind: 'Movies', title: 'Saffron Road', year: 2025, genre: 'Drama', rating: 'PG', mins: 118, director: 'Rafiq Haddad', cast: ['Leila Nouri', 'Omar Sayed'], synopsis: 'A chef retraces her grandmother’s spice route from Marrakesh to Kerala.', art: P('saffron_road'), hue: 35, top: 6 },
  { id: 'north_of_quiet', kind: 'Movies', title: 'North of Quiet', year: 2026, genre: 'Adventure', rating: 'PG-13', mins: 131, director: 'Erik Lund', cast: ['Freya Holm', 'Sam Achebe'], synopsis: 'An Arctic rescue team has 48 hours before the ice closes for winter.', art: P('north_of_quiet'), hue: 195, isNew: true, top: 3 },
  { id: 'paper_moons', kind: 'Movies', title: 'Paper Moons', year: 2025, genre: 'Animation', rating: 'G', mins: 88, director: 'Mei Lin', cast: ['Voices: Ruby Cho', 'Ben Ortiz'], synopsis: 'A paper fox folds herself into the sky to find the moon a friend.', art: P('paper_moons'), hue: 260, kids: true, top: 7 },
  { id: 'the_last_waltz_club', kind: 'Movies', title: 'Midnight at the Belmont', year: 2024, genre: 'Comedy', rating: 'PG-13', mins: 102, director: 'Claire Dubois', cast: ['Henri Blanc', 'Ava Stone'], synopsis: 'A hotel night manager has one evening to hide a runaway duke from the press.', art: P('midnight_ritz'), hue: 45, top: 8 },
  { id: 'iron_tide', kind: 'Movies', title: 'Iron Tide', year: 2026, genre: 'Action', rating: 'PG-13', mins: 127, director: 'Jonah Reyes', cast: ['Kai Mendes', 'Sofia Varga'], synopsis: 'A salvage diver uncovers a sunken warship carrying something it was never meant to.', art: P('iron_tide'), hue: 210, isNew: true, top: 5 },
  { id: 'gardens_of_kyoto', kind: 'Movies', title: 'Autumn in Kyoto', year: 2025, genre: 'Drama', rating: 'PG', mins: 109, director: 'Haruto Mori', cast: ['Aiko Sato', 'Daniel Price'], synopsis: 'A retired architect returns to restore the garden he built for his late wife.', art: P('autumn_kyoto'), hue: 15 },
  { id: 'solar_wind', kind: 'Movies', title: 'Solar Wind', year: 2026, genre: 'Documentary', rating: 'G', mins: 84, director: 'Priya Natarajan', cast: ['Narrated by Elena Ruiz'], synopsis: 'The aurora up close — filmed from the cockpit at 41,000 feet.', art: P('solar_wind'), hue: 140, isNew: true, top: 9 },
  { id: 'little_lighthouse', kind: 'Movies', title: 'The Little Lighthouse', year: 2025, genre: 'Family', rating: 'G', mins: 81, director: 'Owen Clarke', cast: ['Voices: Maya Reid', 'Leo Park'], synopsis: 'A small lighthouse learns why every ship still needs a light.', art: P('little_lighthouse'), hue: 50, kids: true },
  { id: 'velvet_alibi', kind: 'Movies', title: 'Velvet Alibi', year: 2026, genre: 'Mystery', rating: 'PG-13', mins: 116, director: 'Simone Ferraro', cast: ['Grace Elwood', 'Theo Marsh'], synopsis: 'On the last night train to Vienna, everyone has an alibi — except the detective.', art: P('velvet_alibi'), hue: 330, isNew: true, top: 10 },
  { id: 'deep_blue', kind: 'TV', title: 'Deep Blue', year: 2026, genre: 'Nature series', rating: 'G', mins: 52, director: 'Marine Unit', cast: ['Narrated by Ian Fowler'], synopsis: 'S1 · E3 “The Breach” — humpbacks in the North Atlantic.', art: '/handset/deep_blue_tv.jpg', hue: 205 },
];

const T = (names: string[]): Track[] => names.map((title, i) => ({ n: i + 1, title, secs: 170 + ((i * 47 + title.length * 13) % 140) }));

export const ALBUMS: Album[] = [
  { id: 'velvet_horizon', title: 'Velvet Horizon', artist: 'Amara Sol', year: 2025, genre: 'Soul', label: 'Meridian Records', art: '/handset/velvet_horizon.jpg', hue: 28, tracks: T(['Golden Hour', 'Slow Burn', 'Velvet Horizon', 'Paper Planes', 'Sunday Light', 'Hold Still', 'Amber', 'Home Again']) },
  { id: 'neon_meridian', title: 'Neon Meridian', artist: 'Kōdo Drift', year: 2026, genre: 'Electronic', label: 'Polar Signal', art: '/handset/neon_meridian.jpg', hue: 300, tracks: T(['Boot Sequence', 'Neon Meridian', 'Shibuya 3am', 'Glasswire', 'Night Bus', 'Afterglow', 'Signal Lost', 'Dawn Patch']) },
  { id: 'midnight_altitude', title: 'Blue Hour at FL410', artist: 'The Ellison Quartet', year: 2024, genre: 'Jazz', label: 'Blue Cabin', art: '/handset/midnight_altitude.jpg', hue: 222, tracks: T(['Cruise', 'Blue Hour', 'Contrails', 'Jet Lag Waltz', 'Cabin Lights', 'FL410', 'Descent', 'Gate 22']) },
  { id: 'still_waters', title: 'Still Waters', artist: 'Lena Fjord', year: 2025, genre: 'Ambient', label: 'Quiet North', art: '/handset/still_waters.jpg', hue: 190, tracks: T(['Breathe In', 'Still Waters', 'Fjord', 'Low Tide', 'Moss', 'Breathe Out']) },
  { id: 'atlas_strings', title: 'Atlas', artist: 'Halcyon Strings', year: 2026, genre: 'Classical', label: 'Aurelia', art: P('a_atlas'), hue: 40, tracks: T(['Prelude in D', 'Atlas I', 'Atlas II', 'Nocturne for Flight', 'Meridian Suite', 'Coda']) },
  { id: 'coastline', title: 'Coastline', artist: 'Juno Bay', year: 2025, genre: 'Indie Folk', label: 'Driftwood', art: P('a_coastline'), hue: 25, tracks: T(['Salt', 'Coastline', 'Lantern', 'Wild Thyme', 'Harbour Song', 'Northbound', 'Ember', 'Last Ferry']) },
  { id: 'gold_rush', title: 'Gold Rush', artist: 'Marlo King', year: 2026, genre: 'Pop', label: 'Skyline', art: P('a_gold_rush'), hue: 48, tracks: T(['Gold Rush', 'Heartbeat City', 'Run to You', 'Polaroid', 'Fever Dream', 'Overtime', 'Neon Sky', 'Encore']) },
  { id: 'night_market', title: 'Night Market', artist: 'Sora & The Lanterns', year: 2025, genre: 'City Pop', label: 'Tokyo Tide', art: P('a_night_market'), hue: 350, tracks: T(['Night Market', 'Ramen at Two', 'Neon Letter', 'Taxi Lights', 'Rooftop', 'Last Train']) },
  { id: 'desert_bloom', title: 'Desert Bloom', artist: 'Idris Vale', year: 2024, genre: 'World', label: 'Oasis Sound', art: P('a_desert_bloom'), hue: 20, tracks: T(['Caravan', 'Desert Bloom', 'Oud for Two', 'Mirage', 'Sand Rose', 'Starfall', 'Oasis']) },
  { id: 'focus_flow', title: 'Focus Flow', artist: 'Lumen', year: 2026, genre: 'Lo-fi', label: 'Study Hall', art: P('a_focus_flow'), hue: 160, tracks: T(['Warm Up', 'Deep Work', 'Rain Desk', 'Pencil Notes', 'Second Coffee', 'Flow State', 'Wind Down']) },
  { id: 'blue_velvet_club', title: 'Live at the Lantern', artist: 'Nora Blake Trio', year: 2023, genre: 'Vocal Jazz', label: 'Blue Cabin', art: P('a_lantern_live'), hue: 210, tracks: T(['Intro', 'Moonglow Avenue', 'Stay a While', 'Paris in Rain', 'Smoke & Silk', 'Goodnight']) },
  { id: 'kids_sing', title: 'Sky Songs for Little Flyers', artist: 'The Cloud Club', year: 2025, genre: 'Kids', label: 'Little Wings', art: P('a_sky_songs'), hue: 190, tracks: T(['Up We Go', 'Count the Clouds', 'Seatbelt Song', 'Hello Moon', 'Sleepy Plane']) },
];

export const PLAYLISTS: { id: string; title: string; sub: string; picks: [string, number][] }[] = [
  { id: 'calm', title: 'Calm flight', sub: 'Ambient · jazz · strings', picks: [['still_waters', 0], ['atlas_strings', 3], ['midnight_altitude', 1], ['still_waters', 1], ['focus_flow', 6]] },
  { id: 'focus', title: 'Focus', sub: 'Lo-fi for working', picks: [['focus_flow', 1], ['focus_flow', 2], ['neon_meridian', 3], ['focus_flow', 5]] },
  { id: 'landing', title: 'Landing', sub: 'Feel-good arrivals', picks: [['gold_rush', 0], ['coastline', 1], ['velvet_horizon', 0], ['night_market', 3]] },
];

export type Dish = { id: string; course: 'Dinner' | 'Drinks' | 'Snacks'; name: string; desc: string; tags?: string };
export const MENU: Dish[] = [
  { id: 'd1', course: 'Dinner', name: 'Seared sea bass', desc: 'Saffron risotto, fennel, lemon butter', tags: 'GF' },
  { id: 'd2', course: 'Dinner', name: 'Beef tenderloin', desc: 'Truffle potato purée, red wine jus' },
  { id: 'd3', course: 'Dinner', name: 'Wild mushroom ravioli', desc: 'Sage brown butter, parmesan', tags: 'V' },
  { id: 'd4', course: 'Dinner', name: 'Dark chocolate tart', desc: 'Sea salt, crème fraîche', tags: 'V' },
  { id: 'k1', course: 'Drinks', name: 'Champagne', desc: 'Grand cru, chilled' },
  { id: 'k2', course: 'Drinks', name: 'Red wine', desc: 'Bordeaux, 2018' },
  { id: 'k3', course: 'Drinks', name: 'Sparkling water', desc: 'With lemon' },
  { id: 'k4', course: 'Drinks', name: 'Chamomile tea', desc: 'Caffeine free' },
  { id: 's1', course: 'Snacks', name: 'Warm nuts', desc: 'Lightly salted' },
  { id: 's2', course: 'Snacks', name: 'Cheese plate', desc: 'Three cheeses, fig jam', tags: 'V' },
  { id: 's3', course: 'Snacks', name: 'Fruit bowl', desc: 'Seasonal', tags: 'VG' },
];

export const fmtMins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
export const fmtSecs = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
