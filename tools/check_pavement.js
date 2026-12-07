// Verifierar att alla landningsbanor, taxibanas och plattor är körbara och solida.
// Reproducerar fysikregistret (indexRunways/indexAirportPavement), kollisions-
// registreringen (registerWorldColliders) och det synliga nätverket (buildTaxiwayNetwork)
// ur himmelsflyg_fixad (1).html.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../himmelsflyg_fixad (1).html', 'utf8');

function grabConst(name, endMarker) {
  const a = src.indexOf('const ' + name + ' =');
  if (a < 0) throw new Error('hittar inte ' + name);
  const b = src.indexOf(endMarker, a);
  if (b < 0) throw new Error('slutmarkering saknas för ' + name);
  return src.slice(a, b).replace(/const /g, 'var ');
}

eval(grabConst('EUROPE_DATA', '\n      cities: [') + '\n}');
eval(grabConst('ARLANDA_ESSA_MODEL_CONFIG', '\n\n'));
eval(grabConst('PARIS_LFPG_MODEL_CONFIG', '\n\n'));
eval(grabConst('AMSTERDAM_EHAM_MODEL_CONFIG', '\n\n'));
eval(grabConst('MADRID_LEMD_MODEL_CONFIG', '\n\n'));

const SCALES = { ESSA: 0.7, LFPG: 0.72, EHAM: 0.72, LEMD: 0.72 };
var LFPG_MODEL_SCALE = 0.72, EHAM_MODEL_SCALE = 0.72, ESSA_MODEL_SCALE = 0.7;
const MODEL = {
  ESSA: { cfg: ARLANDA_ESSA_MODEL_CONFIG, block: [2401, '(function buildSeamlessTaxiwaySurface'], edgePoint: true },
  LFPG: { cfg: PARIS_LFPG_MODEL_CONFIG, block: ['const rw09L', '(function buildSeamlessCdgTaxiSurface'] },
  EHAM: { cfg: AMSTERDAM_EHAM_MODEL_CONFIG, block: ['const rwZwanenburg', '(function buildSeamlessSchipholTaxiSurface'] },
  LEMD: { cfg: MADRID_LEMD_MODEL_CONFIG }
};

// -- Extrahera taxisegmenten för specialflygplatserna (samma källkod som spelet kör) --
function extractSegs(icao) {
  if (icao === 'LEMD') {
    const segs = [];
    for (const [a, b, w] of LEMD_TAXI_EDGES) {
      const p1 = LEMD_TAXI_NODES[a], p2 = LEMD_TAXI_NODES[b];
      if (p1 && p2) segs.push({ x1: p1[0], z1: p1[1], x2: p2[0], z2: p2[1], width: w });
    }
    return segs;
  }
  const m = MODEL[icao];
  let code = '';
  const helperStart = src.indexOf('const getRunwayOffsetPoint = (rw, alongT, sideSign, offset = 0) => {');
  const helperEnd = src.indexOf('\n      };\n', helperStart) + 9;
  code += src.slice(helperStart, helperEnd).replace(/const /g, 'var ') + '\n';
  if (m.edgePoint) {
    const eStart = src.indexOf('const getRunwayEdgePoint = (rw, alongT, sideSign) => {');
    const eEnd = src.indexOf('\n      };\n', eStart) + 9;
    code += src.slice(eStart, eEnd).replace(/const /g, 'var ') + '\n';
  }
  const bStart = typeof m.block[0] === 'number' ? src.indexOf('const rwWest', src.indexOf('const getRunwayEdgePoint')) : src.indexOf(m.block[0]);
  let bEnd = src.indexOf(m.block[1], bStart);
  if (bStart < 0 || bEnd < 0) throw new Error('taxiblock saknas för ' + icao);
  const threeAt = src.indexOf('new THREE', bStart);
  if (threeAt >= 0 && threeAt < bEnd) bEnd = src.lastIndexOf('\n\n', threeAt) + 1;
  code += src.slice(bStart, bEnd).replace(/const /g, 'var ') + '\n';
  const segs = [], holds = [];
  const fn = new Function('ap', 'SEGS', 'runwayHoldMarkings', 'addTaxiSegment', code);
  const collect = (x1, z1, x2, z2, width = 7.6) => segs.push({ x1, z1, x2, z2, width });
  fn(m.cfg, segs, holds, collect);
  return segs;
}
for (const icao of Object.keys(MODEL)) MODEL[icao].segs = extractSegs(icao);

// Geografins handkodade rektanglar (geo.airportLocalSurfaces) för byggplacering.
const GEO_EXTRA_RECTS = {
  ESSA: [[-36.7, 0.5, 3.4, 38.5], [36.7, -0.5, 3.4, 38.5], [-0.6, -65.8, 51, 3.4], [-0.8, 52, 35.5, 3.4]],
  EHAM: [[-52.8, -43.2, 21.1, 17.3], [-54.3, -10.1, 19.7, 14.4], [-52.8, 20.9, 21.1, 9.4], [-73.9, -24.5, 3.9, 36.0], [34.0, 8.6, 2.7, 36.0], [5.4, 67.2, 34.0, 12.0], [-23.6, 59.7, 4.9, 19.4], [29.8, 47.7, 9.6, 7.4], [33.0, -64.6, 34.5, 3.5], [-5.0, -58.2, 3.5, 6.4], [48.0, -58.2, 19.5, 6.4], [-17.3, -34.75, 2.4, 5.25], [18.7, -34.0, 2.4, 4.5]],
  LFPG: [[3.6, -54.7, 62.6, 3.8], [3.6, -36.7, 62.6, 3.9], [3.6, 38.9, 62.6, 3.9], [3.6, 57.6, 62.6, 3.8], [-38.9, -28.45, 3.7, 8.25], [-17.3, -28.45, 3.7, 8.25], [13.0, -28.45, 3.7, 8.25], [40.3, -28.45, 3.7, 8.25], [-33.1, 26.65, 3.7, 12.25], [2.9, 28.1, 3.7, 10.8], [31.7, 28.1, 3.7, 10.8], [54.7, 26.65, 3.7, 12.25], [-59.0, 1.4, 3.8, 56.2], [66.2, 1.4, 3.8, 56.2], [-21.75, -20.2, 11.35, 3.7], [25.4, -20.2, 29.3, 3.7], [10.8, 17.3, 43.9, 3.7]],
  LEMD: []
};
const towerRow = (lx, lz, h) => [lx, lz, 6.4, 6.4, h + 3.2];
const radarRow = (lx, lz, h) => [lx, lz, 4.5, 4.5, h + 1.5];
const TABLE = {
  5: [[0, -2, 61, 16, 8.2], [0, 2, 46, 8, 5.3], [-44, 1, 18, 16, 8.5], [44, 1, 18, 16, 8.5], [41, 0, 16, 10, 5.2], towerRow(-28, 6, 2), radarRow(36, -4, 12), radarRow(-46, 4, 11)],
  4: [[-16, 0, 33, 33, 6.5], [20, 2, 40, 13, 7], [38, -15, 15, 14, 7.2], towerRow(0, -2, 15), radarRow(-36, 16, 10)],
  3: [[6, -6, 34, 12, 6.3], [-18, -10, 13, 12, 6.2], [-18, 5, 11, 11, 5.5], towerRow(14, 8, 13)],
  2: [[-4, -6, 18, 7.8, 4.6], towerRow(-15, -6, 8.5)],
  1: [[-3, -4.5, 9.2, 8.2, 4.4]]
};

// ---- Geometrihjälp: roterade rektanglar (x, z, hw = bred/2, hl = längd/2, rot) ----
function rectCorners(r) {
  const c = Math.cos(r.rot), s = Math.sin(r.rot);
  return [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => [
    r.x + a * r.hw * c + b * r.hl * s,
    r.z - a * r.hw * s + b * r.hl * c
  ]);
}
function rectsOverlap(a, b, gap = 0) {
  const ca = rectCorners(a), cb = rectCorners(b);
  const axes = [];
  for (const r of [a, b]) {
    const c = Math.cos(r.rot), s = Math.sin(r.rot);
    axes.push([c, -s], [s, c]);
  }
  for (const [ax, az] of axes) {
    let minA = 1e9, maxA = -1e9, minB = 1e9, maxB = -1e9;
    for (const [px, pz] of ca) { const d = px * ax + pz * az; minA = Math.min(minA, d); maxA = Math.max(maxA, d); }
    for (const [px, pz] of cb) { const d = px * ax + pz * az; minB = Math.min(minB, d); maxB = Math.max(maxB, d); }
    if (maxA + gap < minB || maxB + gap < minA) return false;
  }
  return true;
}
function pointInRect(px, pz, r, pad = 0) {
  const dx = px - r.x, dz = pz - r.z, c = Math.cos(r.rot), s = Math.sin(r.rot);
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) <= r.hw + pad && Math.abs(lz) <= r.hl + pad;
}
function segToRect(sg) {
  const dx = sg.x2 - sg.x1, dz = sg.z2 - sg.z1, len = Math.hypot(dx, dz);
  if (len < 0.5) return null;
  return { x: (sg.x1 + sg.x2) / 2, z: (sg.z1 + sg.z2) / 2, hw: sg.width / 2, hl: len / 2, rot: Math.atan2(dx, dz) };
}

// ---- Bygg fysik- och synliga nätverk per flygplats ----
function apronDims(ap) {
  return [ap.serviceOnly ? 190 : ap.size === 5 ? 118 : ap.size === 4 ? 95 : ap.size === 3 ? 70 : ap.size === 2 ? 48 : 32,
          ap.serviceOnly ? 190 : ap.size === 5 ? 96 : ap.size === 4 ? 88 : ap.size === 3 ? 76 : ap.size === 2 ? 60 : 44];
}

let failures = 0;
const report = [];
for (const ap of EUROPE_DATA.airports) {
  const problems = [];
  const scale = SCALES[ap.icao] || 1;
  const isSpecial = !!SCALES[ap.icao];
  const cfg = isSpecial ? MODEL[ap.icao].cfg : null;
  const [apronW, apronD] = apronDims(ap);

  // Banor: EUROPE_DATA (fysik) — för specialflygplatser även mot 3D-modellens banor.
  const runways = ap.runways.map(rw => ({ ...rw, rect: { x: rw.ox, z: rw.oz, hw: rw.width / 2 + 0.6, hl: rw.length / 2, rot: rw.rot } }));
  if (isSpecial) {
    for (const rw of cfg.runways) {
      const e = runways.find(r => r.id === rw.id);
      if (!e) { problems.push(`bana ${rw.id} saknas i EUROPE_DATA`); continue; }
      const chk = [['ox', rw.ox * scale, e.ox], ['oz', rw.oz * scale, e.oz], ['len', rw.length * scale, e.length], ['w', rw.width * scale, e.width], ['rot', rw.rot, e.rot]];
      for (const [k, a, b] of chk) if (Math.abs(a - b) > 0.15) problems.push(`bana ${e.id}: modell-${k} ${a.toFixed(2)} != data ${b.toFixed(2)}`);
    }
    if (cfg.runways.length !== runways.length) problems.push('antal banor skiljer sig mellan modell och data');
  }

  // Fysik-ytor (indexAirportPavement).
  const physics = [];
  if (isSpecial) {
    const S = scale;
    if (ap.icao === 'ESSA') physics.push({ x: 0, z: 0, hw: 43 * S, hl: 44 * S, rot: 0 }, { x: 4 * S, z: -59 * S, hw: 37 * S, hl: 17 * S, rot: 0 });
    if (ap.icao === 'LFPG') physics.push({ x: -46 * S, z: -4 * S, hw: 35 * S, hl: 35 * S, rot: 0 }, { x: -16 * S, z: -2 * S, hw: 17 * S, hl: 22 * S, rot: 0 }, { x: 34 * S, z: 0, hw: 48 * S, hl: 38 * S, rot: 0 }, { x: 0, z: -36 * S, hw: 78 * S, hl: 12 * S, rot: 0 });
    if (ap.icao === 'EHAM') physics.push({ x: 0, z: 6 * S, hw: 52 * S, hl: 52 * S, rot: 0 }, { x: 0, z: -56 * S, hw: 42 * S, hl: 18 * S, rot: 0 });
    if (ap.icao === 'LEMD') physics.push(
      { x: 11 * S, z: -51 * S, hw: 39 * S, hl: 63 * S, rot: 0 },
      { x: 69 * S, z: -79 * S, hw: 19 * S, hl: 35 * S, rot: 0 },
      { x: -81 * S, z: 40 * S, hw: 13 * S, hl: 28 * S, rot: 0 },
      { x: -62 * S, z: 32 * S, hw: 6 * S, hl: 20 * S, rot: 0 },
      { x: -62 * S, z: 60 * S, hw: 8 * S, hl: 10 * S, rot: Math.atan2(12, -16) },
      { x: -30 * S, z: 32 * S, hw: 26 * S, hl: 20 * S, rot: 0 },
      { x: 6.25 * S, z: 24 * S, hw: 10.25 * S, hl: 12 * S, rot: 0 }
    );
    for (const sg of MODEL[ap.icao].segs) {
      const r = segToRect(sg);
      if (r) physics.push({ x: r.x * S, z: r.z * S, hw: r.hw * S, hl: r.hl * S, rot: r.rot, taxi: true });
    }
  } else {
    physics.push({ x: 0, z: 0, hw: apronW / 2, hl: apronD / 2, rot: 0 });
    const spineZ = -apronD * 0.5 + 10, sideX = apronW * 0.5 - 8;
    for (const rw of runways) {
      const taxiDist = Math.abs(rw.oz) > 4 ? Math.abs(rw.oz) : 14;
      const connectorZ = rw.oz > 0 ? -taxiDist * 0.5 : taxiDist * 0.5;
      const localX = rw.ox + connectorZ * Math.sin(rw.rot);
      const localZ = rw.oz + connectorZ * Math.cos(rw.rot);
      physics.push({ x: localX, z: (localZ + spineZ) / 2, hw: (ap.size >= 4 ? 6 : 4.5) / 2, hl: Math.abs(localZ - spineZ) / 2, rot: 0, taxi: true });
      physics.push({ x: localX, z: localZ, hw: Math.max(1.8, rw.width * 0.36) / 2, hl: taxiDist / 2, rot: rw.rot, taxi: true });
    }
  }
  physics.push(...runways.map(r => ({ ...r.rect, runway: true })));

  // Synliga taxiytor (buildTaxiwayNetwork / modellbyggenas egna nät).
  const visible = [];
  if (isSpecial) {
    visible.push(...physics.filter(p => p.taxi));
  } else {
    const vSpineZ = -apronD * 0.5 + 10, vSideX = apronW * 0.5 - 8;
    visible.push({ x: 0, z: vSpineZ, hw: vSideX, hl: (ap.size >= 4 ? 7 : 5) / 2, rot: 0, taxi: true });
    for (const rw of runways) {
      const taxiDist = Math.abs(rw.oz) > 4 ? Math.abs(rw.oz) : 14;
      const connectorZ = rw.oz > 0 ? -taxiDist * 0.5 : taxiDist * 0.5;
      const localX = rw.ox + connectorZ * Math.sin(rw.rot);
      const localZ = rw.oz + connectorZ * Math.cos(rw.rot);
      visible.push({ ...segToRect({ x1: localX, z1: localZ, x2: localX, z2: vSpineZ, width: ap.size >= 4 ? 6 : 4.5 }), taxi: true });
      const half = taxiDist * 0.5, a = rw.rot || 0;
      visible.push({ ...segToRect({ x1: localX - Math.sin(a) * half, z1: localZ - Math.cos(a) * half, x2: localX + Math.sin(a) * half, z2: localZ + Math.cos(a) * half, width: Math.max(1.8, rw.width * 0.36) }), taxi: true });
    }
  }

  // Kolliderare (registerWorldColliders) med spelets placeringsfilter.
  // Allt jämförs i den lokala ramsmodellen (fysikytorna är lokala; rotationen är rigid).
  const baseRects = [{ x: 0, z: 0, hw: apronW / 2, hl: apronD / 2, rot: 0 }];
  if (isSpecial) for (const [gx, gz, hw, hd] of GEO_EXTRA_RECTS[ap.icao]) baseRects.push({ x: gx, z: gz, hw, hd, rot: 0 });
  else for (const rw of runways) {
    const taxiDist = Math.abs(rw.oz) > 4 ? Math.abs(rw.oz) : 14;
    const connectorZ = rw.oz > 0 ? -taxiDist * 0.5 : taxiDist * 0.5;
    const localX = rw.ox + connectorZ * Math.sin(rw.rot);
    const localZ = rw.oz + connectorZ * Math.cos(rw.rot);
    baseRects.push({ x: localX, z: (localZ + (-apronD * 0.5 + 10)) / 2, hw: (ap.size >= 4 ? 6 : 4.5) / 2, hl: Math.abs(localZ - (-apronD * 0.5 + 10) - localZ) / 2 + Math.abs(localZ - (-apronD * 0.5 + 10)) / 2, rot: 0 });
  }
  const strips = runways.map(r => ({ x: r.ox, z: r.oz, hw: r.width / 2 + 6, hl: r.length / 2 + 1.2, rot: r.rot }));
  const blockedAt = (px, pz) =>
    strips.some(r => pointInRect(px, pz, r)) || baseRects.some(r => pointInRect(px, pz, r));
  const colliderRows = ap.serviceOnly ? [[-145, 145, 44, 32, 16]] : (TABLE[ap.size] || TABLE[1]);
  let colliders = [];
  if (isSpecial) {
    if (ap.icao === 'LEMD') {
      colliders = MADRID_LEMD_MODEL_CONFIG.colliders.map(([lx, lz, w, d, h]) => [lx * scale, lz * scale, w * scale, d * scale, h]);
    } else {
      const src_marker = { ESSA: 'ARLANDA_ESSA_COLLIDERS', LFPG: 'PARIS_LFPG_COLLIDERS', EHAM: 'AMSTERDAM_EHAM_COLLIDERS' }[ap.icao];
      eval(grabConst(src_marker, '\n\n').replace('var ' + src_marker, src_marker));
      colliders = eval(src_marker).map(([lx, lz, w, d, h]) => [lx * scale, lz * scale, w * scale, d * scale, h]);
    }
  } else colliders = colliderRows;
  const placed = [];
  for (const [lx, lz, w, d] of colliders) {
    const mx = lx, mz = lz;
    if (blockedAt(mx, mz)) continue;
    const corners = [[-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, -d / 2], [w / 2, d / 2]]
      .map(([ox, oz]) => [mx + ox, mz + oz]);
    if (corners.some(([px, pz]) => strips.some(r => pointInRect(px, pz, r)))) continue;
    placed.push({ x: mx, z: mz, hw: w / 2, hl: d / 2, rot: 0, h: d, name: [lx, lz, w, d] });
  }

  // KOLLISION: får ingen kolliderare stå på bana/taxibana (plattor är OK — byggnader står där).
  for (const col of placed) {
    for (const p of physics) {
      if (!p.taxi && !p.runway) continue;
      if (rectsOverlap(col, p, -0.2)) problems.push(`byggnad [${col.name}] överlappar ${p.runway ? 'bana' : 'taxibana'} vid (${col.x.toFixed(1)}, ${col.z.toFixed(1)})`);
    }
  }

  // SAMMANHANG: BFS från största plattan — varje bana & varje taxi-segment måste nås.
  const start = physics.reduce((a, b) => (a.hw * a.hl > b.hw * b.hl ? a : b));
  const reached = new Set([physics.indexOf(start)]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < physics.length; i++) {
      if (reached.has(i)) continue;
      for (const j of reached) {
        if (rectsOverlap(physics[i], physics[j], 0.6)) { reached.add(i); changed = true; break; }
      }
    }
  }
  physics.forEach((p, i) => {
    if (!reached.has(i)) problems.push(`${p.runway ? `bana ansluts ej` : 'taxiyta ansluts ej'} vid (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  });

  // SOLIDITET: all asfalt ska ligga på tillplattad mark över havsnivån.
  const flatR = Math.max(ap.flattenRadius || 0, ...runways.map(rw => Math.hypot(rw.ox, rw.oz) + rw.length * 0.5 + rw.width + 55)) + 125;
  let maxDist = 0;
  for (const p of physics) for (const [px, pz] of rectCorners(p)) maxDist = Math.max(maxDist, Math.hypot(px, pz));
  if (maxDist > flatR) problems.push(`asfalt utanför plan mark (${maxDist.toFixed(0)} > ${flatR.toFixed(0)})`);
  if (ap.elevation <= 0.3) problems.push('flygplatsen ligger under havsnivå');

  // SYNLIG ASPHALT = KÖRBAR: varje synlig taxiyta ska vila på fysik-asfalt.
  let vSamples = 0, vBad = 0;
  for (const v of visible) {
    if (!v) continue;
    for (let u = -0.8; u <= 0.8; u += 0.2) for (let w2 = -0.8; w2 <= 0.8; w2 += 0.2) {
      const px = v.x + u * v.hl * Math.sin(v.rot) + w2 * v.hw * Math.cos(v.rot);
      const pz = v.z + u * v.hl * Math.cos(v.rot) - w2 * v.hw * Math.sin(v.rot);
      vSamples++;
      if (!physics.some(p => pointInRect(px, pz, p, 0.4))) vBad++;
    }
  }
  const vPct = vSamples ? (100 * vBad / vSamples) : 0;
  if (vPct > 2) problems.push(`${vPct.toFixed(1)}% av den synliga taxiasfalten saknar fysik-underlag (planet sjunker genom asfalten)`);

  report.push({ ap, problems });
  if (problems.length) failures++;
}

console.log('Flygplats'.padEnd(30), 'Status');
for (const { ap, problems } of report) {
  console.log(ap.id.padEnd(30), problems.length ? 'PROBLEM' : 'OK');
  for (const p of problems) console.log('   -', p);
}
console.log(failures === 0 ? '\nALLA BANOR KÖRBARA & SOLIDA' : `\n${failures} flygplatser har problem`);
process.exit(failures === 0 ? 0 : 1);
