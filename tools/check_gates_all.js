// Kontrollerar att ALLA flygplatser har fungerande gates:
// varje gate ska (1) ha sin upphämtningscirkel (radie 8 kartenheter) överlappa
// körbart område (banor, fysikplattor ur indexAirportPavement, taxivägar),
// (2) inte stå i en kolliderare, (3) inte ligga på en landningsbana,
// (4) ligga inom den plana flygplatsytan.
// Data extraheras ur spelet: EUROPE_DATA, indexAirportPavement-grenarnas
// addSurface-plattor, modulernas taxi-segment (addTaxiSegment / LEMD-noder),
// kolliderare (modulkonstanter + TABLE) och modellskalor.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// ============================ A. Extrahera kartdata ============================
const dataStart = game.indexOf('const EUROPE_DATA = {');
const classStart = game.indexOf('class EuropeGeography');
ok(dataStart > 0 && classStart > dataStart, 'EUROPE_DATA kan slicas (före EuropeGeography)');
let dataSrc = game.slice(dataStart, classStart).replace(/\bconst EUROPE_DATA/g, 'var EUROPE_DATA');
dataSrc += ';this.EUROPE_DATA = EUROPE_DATA;';
const sbD = { Math, console };
vm.createContext(sbD);
vm.runInContext(dataSrc, sbD);
const EUROPE_DATA = sbD.EUROPE_DATA;
ok(Array.isArray(EUROPE_DATA.airports) && EUROPE_DATA.airports.length >= 20, `EUROPE_DATA.airports evalas (${EUROPE_DATA.airports.length} flygplatser)`);

// ============================ B. Kolliderare per flygplats ============================
const SCALE_DEFS = [
  ['ESSA', 'ESSA_MODEL_SCALE'],
  ['LFPG', 'LFPG_MODEL_SCALE'],
  ['EHAM', 'EHAM_MODEL_SCALE'],
  ['LEMD', 'MADRID_LEMD_MODEL_SCALE'],
  ['EGLL', 'LONDON_EGLL_MODEL_SCALE'],
  ['LIRF', 'ROME_LIRF_MODEL_SCALE'],
  ['ENGM', 'OSLO_ENGM_MODEL_SCALE'],
  ['EKCH', 'COPENHAGEN_EKCH_MODEL_SCALE']
];
function extractArray(name) {
  const m = game.indexOf(`const ${name} = [`);
  if (m < 0) return null;
  let depth = 0, i = game.indexOf('[', m);
  for (let j = i; j < game.length; j++) {
    if (game[j] === '[') depth++;
    else if (game[j] === ']') { depth--; if (depth === 0) return game.slice(i, j + 1); }
  }
  return null;
}
function extractObject(name) {
  const m = game.indexOf(`const ${name} = {`);
  if (m < 0) return null;
  let depth = 0, i = game.indexOf('{', m);
  for (let j = i; j < game.length; j++) {
    if (game[j] === '{') depth++;
    else if (game[j] === '}') { depth--; if (depth === 0) return game.slice(i, j + 1); }
  }
  return null;
}
const sbC = { Math, console };
vm.createContext(sbC);
const MODEL = {};
for (const [icao, scaleName] of SCALE_DEFS) {
  const sm = game.match(new RegExp(`const ${scaleName} = ([\\d.]+);`));
  ok(!!sm, `${scaleName} hittas`);
  const scale = sm ? +sm[1] : 1;
  let rows = null;
  if (icao === 'LEMD') {
    const cfg = extractObject('MADRID_LEMD_MODEL_CONFIG');
    ok(!!cfg, 'MADRID_LEMD_MODEL_CONFIG hittas');
    if (cfg) { try { vm.runInContext('this.CFG = (' + cfg + ')', sbC); } catch (e) { ok(false, 'LEMD-konfig eval-fel: ' + e.message); } }
    rows = sbC.CFG && sbC.CFG.colliders;
  } else {
    const arr = extractArray(icao === 'ESSA' ? 'ARLANDA_ESSA_COLLIDERS' : icao === 'LFPG' ? 'PARIS_LFPG_COLLIDERS' : icao === 'EHAM' ? 'AMSTERDAM_EHAM_COLLIDERS' : icao === 'EGLL' ? 'LONDON_EGLL_COLLIDERS' : icao === 'LIRF' ? 'ROME_LIRF_COLLIDERS' : icao === 'ENGM' ? 'OSLO_ENGM_COLLIDERS' : 'COPENHAGEN_EKCH_COLLIDERS');
    ok(!!arr, `kolliderarkonstant för ${icao} hittas`);
    if (arr) { try { rows = vm.runInContext('(' + arr + ')', sbC); } catch (e) { ok(false, `${icao} kolliderare eval-fel: ${e.message}`); } }
  }
  ok(Array.isArray(rows) && rows.length > 0, `${icao}: ${rows ? rows.length : 0} kolliderare`);
  MODEL[icao] = { scale, rows };
}
const rcStart = game.indexOf('function registerWorldColliders');
const tableStart = game.indexOf('const TABLE = {', rcStart);
const tableSlice = game.slice(tableStart, tableStart + 900).match(/const TABLE = \{[\s\S]*?\n      \};/);
ok(!!tableSlice, 'TABLE (kolliderare per storlek) kan slicas');
const sbT = { Math, console,
  towerRow: (lx, lz, h) => [lx, lz, 6.4, 6.4, h + 3.2],
  radarRow: (lx, lz, h) => [lx, lz, 4.5, 4.5, h + 1.5] };
vm.createContext(sbT);
sbT.TABLE = vm.runInContext('(' + tableSlice[0].replace('const TABLE = ', '').replace(/;\s*$/, '') + ')', sbT);
ok(sbT.TABLE[5] && sbT.TABLE[1], 'TABLE innehåller storlek 1–5');

// ============================ C. Fysikytor (ground truth ur indexAirportPavement) ============================
// C1: plattor per modell-ICAO ur addSurface-anropen (statiska uttryck med EL/ES)
const ipStart = game.indexOf('function indexAirportPavement');
const ipEnd = game.indexOf('\n    }', game.indexOf("      }\n    }", ipStart));
const ipSrc = game.slice(ipStart, ipEnd);
ok(ipStart > 0 && ipSrc.includes("'platta'"), 'indexAirportPavement kan slicas');
for (const [icao] of SCALE_DEFS) {
  const bStart = ipSrc.indexOf(`ap.icao === '${icao}'`);
  ok(bStart > 0, `indexAirportPavement har en ${icao}-gren`);
  if (bStart < 0) continue;
  const bEnd = ipSrc.indexOf('continue;', bStart);
  const branch = ipSrc.slice(bStart, bEnd);
  const EL = MODEL[icao].scale;
  const rects = [];
  for (const m of branch.matchAll(/addSurface\(ap, ([^;]+?)\);/g)) {
    const args = m[1];
    if (args.includes('seg.')) continue;                     // taxi-seg-loopen hanteras i C2
    try {
      const v = vm.runInContext('[' + args + ']', vm.createContext({ Math, EL, ES: EL, EH: EL, ap: {} }));
      rects.push({ x: v[0], z: v[1], w: v[2], d: v[3], rot: v[4] || 0 });
    } catch (e) { ok(false, `${icao}: addSurface-uttryck kunde inte evalas: ${args.slice(0, 40)}`); }
  }
  MODEL[icao].plates = rects;
  ok(rects.length > 0, `${icao}: ${rects.length} fysikplattor ur indexAirportPavement`);
}
// C2: taxi-segment per modell — statiska addTaxiSegment-anrop + LEMD-noder/kanter
{
  const scaleIdx = SCALE_DEFS.map(([icao, scaleName]) => ({ icao, pos: game.indexOf(`const ${scaleName} = `) }));
  for (const s of scaleIdx) {
    if (s.pos < 0) continue;
    const next = scaleIdx.map(o => o.pos).filter(p => p > s.pos);
    const end = next.length ? Math.min(...next) : game.indexOf('MODUL 3.6');
    const region = game.slice(s.pos, end);
    const segs = [];
    for (const m of region.matchAll(/addTaxiSegment\(([-\d.,\s]+)\)/g)) {
      const p = m[1].split(',').map(v => +v.trim());
      if (p.length >= 5 && p.every(v => Number.isFinite(v))) segs.push({ x1: p[0], z1: p[1], x2: p[2], z2: p[3], w: p[4] });
    }
    MODEL[s.icao].segs = segs;
    if (s.icao === 'LEMD') {
      const nodes = extractObject('LEMD_TAXI_NODES');
      const edgesM = extractArray('LEMD_TAXI_EDGES');
      ok(!!nodes && !!edgesM, 'LEMD_TAXI_NODES + LEMD_TAXI_EDGES hittas');
      if (nodes && edgesM) {
        try {
          vm.runInContext('this.N = (' + nodes + '); this.E = (' + edgesM + ');', sbC);
          for (const e of sbC.E) {
            const a = sbC.N[e[0]], b = sbC.N[e[1]];
            if (a && b) segs.push({ x1: a[0], z1: a[1], x2: b[0], z2: b[1], w: e[2] || 5 });
          }
        } catch (err) { ok(false, 'LEMD taxi-nät eval-fel: ' + err.message); }
      }
    }
    if (s.icao === 'ESSA' || s.icao === 'EHAM') {
      // Dessa modellers taxinät byggs med variabelargument under runtime;
      // gates ligger på de stora fysiska plattorna som redan extraherats.
      console.log(`INFO ${s.icao}: ${segs.length} statiska taxi-segment (övriga byggs runtime, plattorna täcker gates)`);
    } else ok(segs.length > 0, `${s.icao}: ${segs.length} taxi-segment ur modulen`);
  }
}

// ============================ D. Gate-definitioner (spegler getAirportGateDefs) ============================
const countBySize = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 };
const paxBySize = { 1: [2, 3], 2: [4, 6, 3], 3: [9, 14, 7, 18], 4: [28, 42, 19, 35, 51], 5: [62, 84, 47, 105, 73, 91] };
function gateDefs(ap) {
  if (ap.serviceOnly) return [];
  const apronD = ap.size === 5 ? 96 : ap.size === 4 ? 88 : ap.size === 3 ? 76 : ap.size === 2 ? 60 : 44;
  const apronW = ap.size === 5 ? 118 : ap.size === 4 ? 95 : ap.size === 3 ? 70 : ap.size === 2 ? 48 : 32;
  const count = countBySize[ap.size] || 2;
  const spread = ap.gateSpread || (apronW - 20);
  const spacing = count > 1 ? Math.min(15, spread / (count - 1)) : 0;
  const startX = -((count - 1) * spacing) / 2;
  const gateZ = ap.gateZ !== undefined ? ap.gateZ : apronD * 0.5 - (ap.size === 1 ? 7 : 9);
  return Array.from({ length: count }, (_, i) => ({
    id: `${ap.id}-G${i + 1}`,
    localX: (startX + i * spacing) * (ap.gateScale || 1),
    localZ: gateZ * (ap.gateScale || 1),
    waiting: paxBySize[ap.size][i] || 0
  }));
}

// ============================ E. Geometrihjälpare (lokala kartenheter) ============================
function worldOf(ap, lx, lz) {
  const c = Math.cos(ap.rotation), s = Math.sin(ap.rotation);
  return { x: ap.x + lx * c + lz * s, z: ap.z - lx * s + lz * c };
}
function distToRect(px, pz, r) {
  const dx = Math.max(Math.abs(px - r.x) - r.w / 2, 0);
  const dz = Math.max(Math.abs(pz - r.z) - r.d / 2, 0);
  return Math.hypot(dx, dz);
}
function distToSeg(px, pz, s) {
  const vx = s.x2 - s.x1, vz = s.z2 - s.z1;
  const len2 = vx * vx + vz * vz || 1e-9;
  let t = ((px - s.x1) * vx + (pz - s.z1) * vz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (s.x1 + vx * t), pz - (s.z1 + vz * t)) - (s.w || 0) / 2;
}
const PICKUP_R = 8; // gate-zonens radie (block 2: radius: 8)

// ============================ F. Kontroll per flygplats ============================
console.log('\n=== Gate-kontroll per flygplats ===');
let totalGates = 0;
for (const ap of EUROPE_DATA.airports) {
  if (ap.serviceOnly) { console.log(`${ap.id}: serviceOnly – ingen gates (OK)`); continue; }
  const model = MODEL[ap.icao];
  const drivRects = [], drivSegs = [];
  // Banor i LOKALA kartenheter (spelets konvention: längd längs lokal X)
  const strips = ap.runways.map(rw => ({
    ox: rw.ox, oz: rw.oz,
    dx: Math.cos(rw.rot || 0), dz: -Math.sin(rw.rot || 0),
    hl: rw.length / 2, hw: (rw.width + 1.2) / 2, id: rw.id
  }));
  const apronD = ap.size === 5 ? 96 : ap.size === 4 ? 88 : ap.size === 3 ? 76 : ap.size === 2 ? 60 : 44;
  const apronW = ap.size === 5 ? 118 : ap.size === 4 ? 95 : ap.size === 3 ? 70 : ap.size === 2 ? 48 : 32;
  if (model) {
    for (const r of model.plates) drivRects.push({ x: r.x, z: r.z, w: r.w, d: r.d });
    for (const s of model.segs) drivSegs.push({ x1: s.x1 * model.scale, z1: s.z1 * model.scale, x2: s.x2 * model.scale, z2: s.z2 * model.scale, w: s.w * model.scale });
  } else {
    // Generisk gren i indexAirportPavement: platta + ryggtaxiväg + kopplingare + gate-gata
    drivRects.push({ x: 0, z: 0, w: apronW, d: apronD });
    const spineZ = -apronD * 0.5 + 10;
    const sideX = apronW * 0.5 - 8;
    drivSegs.push({ x1: -sideX, z1: spineZ, x2: sideX, z2: spineZ, w: ap.size >= 4 ? 7 : 5 });
    const gates0 = gateDefs(ap);
    const gateZ = gates0.length ? gates0[0].localZ / (ap.gateScale || 1) : apronD * 0.5 - 10;
    drivSegs.push({ x1: sideX, z1: spineZ, x2: sideX, z2: gateZ, w: ap.size >= 4 ? 7 : 5 });
    for (const rw of ap.runways) {
      const taxiDist = Math.abs(rw.oz) > 4 ? Math.abs(rw.oz) : 14;
      const connectorZ = rw.oz > 0 ? -taxiDist * 0.5 : taxiDist * 0.5;
      const localX = rw.ox + connectorZ * Math.sin(rw.rot || 0);
      const localZ = rw.oz + connectorZ * Math.cos(rw.rot || 0);
      drivSegs.push({ x1: localX, z1: localZ, x2: localX, z2: spineZ, w: ap.size >= 4 ? 6 : 4.5 });
      const half = taxiDist / 2, a = rw.rot || 0;
      drivSegs.push({ x1: localX - Math.sin(a) * half, z1: localZ - Math.cos(a) * half, x2: localX + Math.sin(a) * half, z2: localZ + Math.cos(a) * half, w: Math.max(1.8, rw.width * 0.36) });
    }
  }
  const collRows = model ? model.rows.map(([lx, lz, w, d, h]) => [lx * model.scale, lz * model.scale, w * model.scale, d * model.scale]) : sbT.TABLE[ap.size] || sbT.TABLE[1];
  const gates = gateDefs(ap);
  totalGates += gates.length;
  const problems = [];
  for (const g of gates) {
    const l = { x: g.localX, z: g.localZ };
    // 1. Upphämtningscirkeln överlappar körbart område?
    let best = Infinity;
    for (const r of drivRects) best = Math.min(best, distToRect(l.x, l.z, r));
    for (const s of drivSegs) best = Math.min(best, distToSeg(l.x, l.z, s));
    for (const st of strips) best = Math.min(best, distToSeg(l.x, l.z, { x1: st.ox - st.dx * st.hl, z1: st.oz - st.dz * st.hl, x2: st.ox + st.dx * st.hl, z2: st.oz + st.dz * st.hl, w: st.hw * 2 }));
    if (best > PICKUP_R) problems.push(`${g.id}: ingen körbar yta inom upphämtningsradien (närmaste ${best.toFixed(1)} > ${PICKUP_R})`);
    // 2. Gate-punkten i en kolliderare?
    for (const [cx, cz, cw, cd] of collRows) {
      if (Math.abs(l.x - cx) < cw / 2 + 1 && Math.abs(l.z - cz) < cd / 2 + 1) { problems.push(`${g.id}: gate-punkten står i en kolliderare (${cx},${cz},${cw}x${cd})`); break; }
    }
    // 3. Gate-punkten på en bana? (banans yta + 0.3 buffert)
    for (const st of strips) {
      const d = distToSeg(l.x, l.z, { x1: st.ox - st.dx * st.hl, z1: st.oz - st.dz * st.hl, x2: st.ox + st.dx * st.hl, z2: st.oz + st.dz * st.hl, w: (st.hw + 0.3) * 2 });
      if (d < 0) { problems.push(`${g.id}: gate-punkten ligger på bana ${st.id}`); break; }
    }
    // 4. Inom den plana flygplatsytan?
    if (ap.flattenRadius && Math.hypot(l.x, l.z) > ap.flattenRadius) problems.push(`${g.id}: utanför flattenRadius (${Math.hypot(l.x, l.z).toFixed(0)} > ${ap.flattenRadius})`);
  }
  const label = `${ap.icao || ap.id} (${ap.id}, storlek ${ap.size}${model ? ', modell' : ', generisk'})`;
  if (problems.length) ok(false, `${label}: ${gates.length} gates – ${problems.join('; ')}`);
  else ok(true, `${label}: ${gates.length} gates alla fungerande`);
}
console.log(`\nTotalt ${totalGates} gates på ${EUROPE_DATA.airports.length} flygplatser`);

// ============================ G. Statiska kontroller ============================
ok(/ap\.gateZ !== undefined \? ap\.gateZ : apronD \* 0\.5 - \(ap\.size === 1 \? 7 : 9\)/.test(game), 'getAirportGateDefs stödjer gateZ-override');
ok(/r\.ap\.noTunnels\) continue/.test(game), 'buildTunnels hoppar över flygplatser med noTunnels');
for (const icao of ['ESSA', 'EKCH']) {
  const ap = EUROPE_DATA.airports.find(a => a.icao === icao);
  ok(ap && ap.noTunnels === true, `${icao} har noTunnels: true (ingen bergstunnel runt flygplatsen)`);
}

console.log(fails === 0 ? '\nALLA KONTROLLER PASSAR' : `\n${fails} KONTROLLER MISSLYCKADES`);
process.exit(fails === 0 ? 0 : 1);
