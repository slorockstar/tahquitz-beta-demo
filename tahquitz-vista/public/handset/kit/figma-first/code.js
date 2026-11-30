/* =========================================================
   MERIDIAN FIRST (ORBIT) → FIGMA BUILDER (plugin)
   Artboards 1286 × 2590, radius 76, 1px border. 6-bit safe colour variables.
   Layer folders on every screen (top → bottom):
     🔩 Hardware · 💬 Overlays · 🏷 Logo · 🛞 Dial · 🎭 Stage · ▫️ Soft Strip · 🎨 Background
   FIRST_CONFIG = { theme, icons: { name: svgString } } is injected at download time.
   ========================================================= */
var CFG = (typeof FIRST_CONFIG !== 'undefined') ? FIRST_CONFIG : { theme: { primary: '#38bdf8', secondary: '#f59e0b', airline: 'Tahquitz' }, icons: {} };
var W = 1286, H = 2590, R = 76;
var STAGE = { x: 50, y: 230, w: 1186, h: 1100, r: 56 };
var DIAL = { cx: 643, cy: 1960, rIn: 200, rOut: 520 };
var KEYS = [['home', 'Home', 'home'], ['watch', 'Watch', 'watch'], ['listen', 'Listen', 'music'], ['seat', 'Seat', 'seat'], ['light', 'Light', 'cabinLight'], ['map', 'Map', 'map']];

function hex(h) { h = h.replace('#', ''); var n = parseInt(h, 16); return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }; }
// snap to 6 bits per channel so designers only pick colours the panel can show
function q6(c) { var f = function (v) { return Math.round(v * 63) / 63; }; return { r: f(c.r), g: f(c.g), b: f(c.b) }; }
var C = { primary: q6(hex(CFG.theme.primary)), secondary: q6(hex(CFG.theme.secondary)), bg: q6(hex('#05070c')), glass: q6(hex('#1a2130')), text: { r: 1, g: 1, b: 1 }, dim: q6(hex('#8a93a6')) };
function solid(c, o) { return [{ type: 'SOLID', color: c, opacity: o == null ? 1 : o }]; }

function rect(parent, name, x, y, w, h, r, fill, o) { var n = figma.createRectangle(); n.name = name; n.x = x; n.y = y; n.resize(w, h); n.cornerRadius = r || 0; n.fills = solid(fill, o); parent.appendChild(n); return n; }
function text(parent, name, s, x, y, size, c, weight) {
  var t = figma.createText(); t.fontName = { family: 'Inter', style: weight || 'Regular' }; t.characters = s; t.fontSize = size; t.fills = solid(c || C.text); t.x = x; t.y = y; t.name = name; parent.appendChild(t); return t;
}
function group(parent, name) { var f = figma.createFrame(); f.name = name; f.resize(W, H); f.fills = []; f.clipsContent = false; parent.appendChild(f); return f; }
function icon(parent, name, size, x, y, off) {
  var s = CFG.icons[name + (off ? '_off' : '')]; if (!s) return null;
  var n = figma.createNodeFromSvg(s); n.name = 'Icon/' + name + (off ? ' (off)' : ''); n.resize(size, size); n.x = x; n.y = y; parent.appendChild(n); return n;
}
function arcPath(i) {
  var a0 = (-90 - 30 + i * 60 + 1.1) * Math.PI / 180, a1 = (-90 + 30 + i * 60 - 1.1) * Math.PI / 180, ro = DIAL.rOut, ri = DIAL.rIn, cx = ro, cy = ro;
  function p(r, a) { return (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1); }
  return 'M ' + p(ro, a0) + ' A ' + ro + ' ' + ro + ' 0 0 1 ' + p(ro, a1) + ' L ' + p(ri, a1) + ' A ' + ri + ' ' + ri + ' 0 0 0 ' + p(ri, a0) + ' Z';
}

var segComps = {};
function buildComponents(page) {
  var x = 0;
  KEYS.forEach(function (k, i) {
    ['Off', 'On'].forEach(function (state) {
      var c = figma.createComponent(); c.name = 'Dial Segment/' + k[1] + '/' + state; c.resize(DIAL.rOut * 2, DIAL.rOut * 2); c.fills = [];
      var v = figma.createVector(); v.vectorPaths = [{ windingRule: 'NONZERO', data: arcPath(i) }];
      v.fills = solid(state === 'On' ? C.primary : C.glass, state === 'On' ? 0.55 : 0.85); v.strokes = solid(C.text, 0.18); v.strokeWeight = 1; v.name = 'Glass'; c.appendChild(v);
      var a = (-90 + i * 60) * Math.PI / 180, rm = (DIAL.rIn + DIAL.rOut) / 2;
      icon(c, k[2], 96, DIAL.rOut + rm * Math.cos(a) - 48, DIAL.rOut + rm * Math.sin(a) - 60);
      var t = text(c, 'Label', k[1], 0, 0, 30, state === 'On' ? C.text : C.dim, 'Medium'); t.x = DIAL.rOut + rm * Math.cos(a) - t.width / 2; t.y = DIAL.rOut + rm * Math.sin(a) + 44;
      c.x = x; c.y = (state === 'On' ? 1100 : 0); page.appendChild(c); segComps[k[0] + state] = c;
    });
    x += DIAL.rOut * 2 + 40;
  });
  var sb = figma.createComponent(); sb.name = 'Soft Button'; sb.resize(220, 96); sb.cornerRadius = 48; sb.fills = solid(C.glass, 0.7); sb.strokes = solid(C.text, 0.15);
  text(sb, 'Label', 'Button', 60, 30, 30, C.text, 'Medium'); sb.x = 0; sb.y = 2300; page.appendChild(sb);
  var ix = 0; Object.keys(CFG.icons).forEach(function (n) { var c = figma.createComponent(); c.name = 'Icons/' + n; c.resize(96, 96); c.fills = []; var s = figma.createNodeFromSvg(CFG.icons[n]); s.resize(96, 96); c.appendChild(s); c.x = ix; c.y = 2500; ix += 120; page.appendChild(c); });
  return sb;
}

function screen(page, title, idx, activeKey, stageFn, overlayFn) {
  var f = figma.createFrame(); f.name = title; f.resize(W, H); f.cornerRadius = R; f.fills = solid(C.bg); f.strokes = solid(C.text, 0.22); f.strokeWeight = 1; f.strokeAlign = 'INSIDE';
  f.x = idx * (W + 200); f.y = 0; page.appendChild(f);
  var bgG = group(f, '🎨 Background');
  var glow = rect(bgG, 'Ambient glow (2 stops, 6-bit safe)', 0, 0, W, H, 0, C.primary, 1);
  glow.fills = [{ type: 'GRADIENT_RADIAL', gradientTransform: [[1, 0, 0], [0, 0.6, 0.1]], gradientStops: [{ position: 0, color: Object.assign({ a: 0.22 }, C.primary) }, { position: 1, color: Object.assign({ a: 0 }, C.primary) }] }];
  var soft = group(f, '▫️ Soft Strip');
  [['Back', 70], ['Home', 533], ['Call', 996]].forEach(function (b) { var i = sbComp.createInstance(); i.x = b[1]; i.y = 100; i.name = 'Soft/' + b[0]; i.findOne(function (n) { return n.type === 'TEXT'; }).characters = b[0]; soft.appendChild(i); });
  text(soft, 'Clock', '14:32', 70, 40, 34, C.dim, 'Medium');
  var st = group(f, '🎭 Stage');
  rect(st, 'Stage glass', STAGE.x, STAGE.y, STAGE.w, STAGE.h, STAGE.r, C.glass, 0.55).strokes = solid(C.text, 0.12);
  stageFn(st);
  var dial = group(f, '🛞 Dial');
  var lip = figma.createEllipse(); lip.name = 'Bezel lip'; lip.resize(1096, 1096); lip.x = DIAL.cx - 548; lip.y = DIAL.cy - 548; lip.fills = []; lip.strokes = solid(C.text, 0.2); lip.strokeWeight = 2; dial.appendChild(lip);
  KEYS.forEach(function (k) { var i = segComps[k[0] + (k[0] === activeKey ? 'On' : 'Off')].createInstance(); i.x = DIAL.cx - DIAL.rOut; i.y = DIAL.cy - DIAL.rOut; i.name = 'Segment/' + k[1]; dial.appendChild(i); });
  var hole = figma.createEllipse(); hole.name = 'Centre hole (select / play)'; hole.resize(360, 360); hole.x = DIAL.cx - 180; hole.y = DIAL.cy - 180; hole.fills = solid(C.bg); hole.strokes = solid(C.primary, 0.5); hole.strokeWeight = 2; dial.appendChild(hole);
  icon(dial, 'play', 120, DIAL.cx - 60, DIAL.cy - 60);
  var logo = group(f, '🏷 Logo'); text(logo, 'Airline', CFG.theme.airline + '  ·  First', 70, 2490, 30, C.dim, 'Medium');
  var ov = group(f, '💬 Overlays'); if (overlayFn) overlayFn(ov);
  var hw = group(f, '🔩 Hardware'); var cam = rect(hw, 'Sensor slot', 593, 30, 100, 14, 7, C.text, 0.08);
  f.exportSettings = [{ format: 'PNG', constraint: { type: 'SCALE', value: 1 } }, { format: 'SVG' }];
  return f;
}
function card(p, y, t, s) { rect(p, 'Card', 110, y, 1066, 150, 32, C.glass, 0.7); text(p, 'Title', t, 150, y + 34, 40, C.text, 'Semi Bold'); text(p, 'Sub', s, 150, y + 90, 28, C.dim); }

var sbComp;
async function main() {
  await Promise.all([figma.loadFontAsync({ family: 'Inter', style: 'Regular' }), figma.loadFontAsync({ family: 'Inter', style: 'Medium' }), figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' })]);
  var col = figma.variables.createVariableCollection('Meridian First Tokens (6-bit)');
  [['primary', C.primary], ['secondary', C.secondary], ['background', C.bg], ['glass', C.glass], ['text', C.text], ['text-dim', C.dim]].forEach(function (v) { var x = figma.variables.createVariable(v[0], col, 'COLOR'); x.setValueForMode(col.modes[0].modeId, v[1]); });
  var compPage = figma.createPage(); compPage.name = '🧩 First · Components';
  await figma.setCurrentPageAsync(compPage);
  sbComp = buildComponents(compPage);
  var page = figma.createPage(); page.name = '4 · First Class (Orbit)';
  await figma.setCurrentPageAsync(page);
  var i = 0;
  screen(page, 'Now Playing', i++, 'home', function (p) { rect(p, 'Artwork', 110, 290, 460, 460, 32, C.secondary, 0.6); text(p, 'Title', 'Last Light', 620, 330, 64, C.text, 'Semi Bold'); text(p, 'Sub', 'Sci-Fi · 2h 18m', 620, 420, 32, C.dim); rect(p, 'Scrub', 110, 820, 1066, 10, 5, C.text, 0.15); rect(p, 'Scrub fill', 110, 820, 420, 10, 5, C.primary); icon(p, 'rewind', 96, 380, 900); icon(p, 'pause', 96, 595, 900); icon(p, 'forward', 96, 810, 900); text(p, 'Up next', 'Up next · Deep Blue S1 E4', 110, 1160, 30, C.dim); });
  screen(page, 'Watch', i++, 'watch', function (p) { ['Last Light', 'Harbor Lights', 'Deep Blue'].forEach(function (t, k) { rect(p, 'Poster/' + t, 110 + k * 370, 300, 330, 500, 28, k ? C.glass : C.secondary, 0.8); text(p, 'Title', t, 110 + k * 370, 830, 32, C.text, 'Medium'); }); });
  screen(page, 'Listen', i++, 'listen', function (p) { ['Velvet Horizon', 'Neon Meridian', 'Still Waters', 'Midnight Altitude'].forEach(function (t, k) { card(p, 300 + k * 180, t, 'Album'); }); });
  screen(page, 'Seat', i++, 'seat', function (p) { icon(p, 'seat', 420, 433, 320); ['Upright', 'Lounge', 'Lay flat'].forEach(function (t, k) { rect(p, 'Preset/' + t, 150 + k * 340, 1000, 300, 96, 48, k === 1 ? C.primary : C.glass, k === 1 ? 0.6 : 0.8); text(p, 'Label', t, 200 + k * 340, 1028, 32, C.text, 'Medium'); }); });
  screen(page, 'Light', i++, 'light', function (p) { [['readingLight', 'Reading'], ['cabinLight', 'Overhead'], ['bookLight', 'Book']].forEach(function (l, k) { icon(p, l[0], 200, 180 + k * 340, 380); text(p, 'Label', l[1], 210 + k * 340, 620, 32, C.text, 'Medium'); }); rect(p, 'Level', 160, 820, 966, 16, 8, C.text, 0.15); rect(p, 'Level fill', 160, 820, 600, 16, 8, C.primary); });
  screen(page, 'Map', i++, 'map', function (p) { rect(p, 'Map base', 80, 260, 1126, 760, 40, C.bg, 0.8); icon(p, 'plane', 110, 600, 560); [['Alt', '38,000 ft'], ['Speed', '548 mph'], ['ETA', '2h 41m']].forEach(function (d, k) { text(p, 'Tile/' + d[0], d[0] + '\n' + d[1], 130 + k * 360, 1080, 32, C.text, 'Medium'); }); });
  screen(page, 'Ambient', i++, null, function (p) { text(p, 'Clock', '14:32', 380, 520, 200, C.text, 'Semi Bold'); text(p, 'Sub', 'LAX → NRT · 6h 12m remaining', 330, 790, 32, C.dim); });
  screen(page, 'Hard-press sheet', i++, 'home', function (p) { card(p, 300, 'Last Light', 'Now playing'); }, function (o) { rect(o, 'Scrim', 0, 0, W, H, R, C.bg, 0.6); rect(o, 'Sheet', 50, 600, 1186, 700, 56, C.glass, 0.95); ['Subtitles', 'Audio language', 'Add to my list', 'Restart'].forEach(function (t, k) { text(o, 'Option', t, 120, 680 + k * 140, 40, C.text, 'Medium'); }); });
  screen(page, 'Crew Call', i++, 'home', function (p) { card(p, 300, 'Last Light', 'Now playing'); }, function (o) { rect(o, 'Call pill', 293, 260, 700, 120, 60, C.secondary, 0.9); icon(o, 'bell', 72, 330, 284); text(o, 'Label', 'Crew is on the way', 430, 296, 40, C.bg, 'Semi Bold'); });
  figma.viewport.scrollAndZoomIntoView(page.children);
  figma.closePlugin('Meridian First built: 9 screens, components and 6-bit tokens.');
}
main().catch(function (e) { figma.closePlugin('Error: ' + e.message); });
