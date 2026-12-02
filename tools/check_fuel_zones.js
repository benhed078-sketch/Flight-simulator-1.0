// Verifierar att tankningszoner går att nå på alla flygplatser.
// Reprodukerar geometrin ur himmelsflyg_fixad (1).html (UI-skriptet + kollisionsregistrering).
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../himmelsflyg_fixad (1).html', 'utf8');

function grabConst(name, endMarker) {
  const a = src.indexOf('const ' + name + ' =');
  if (a < 0) throw new Error('hittar inte ' + name);
  const b = src.indexOf(endMarker, a);
  if (b < 0) throw new Error('slutmarkering saknas för ' + name);
  return src.slice(a, b).replace(/const /g, 'var ');
}

const K = 14;
const ESSA_MODEL_SCALE = 0.7, LFPG_MODEL_SCALE = 0.72, EHAM_MODEL_SCALE = 0.72;

eval(grabConst('EUROPE_DATA', '\n      cities: [') + '\n}');
eval(grabConst('ARLANDA_ESSA_MODEL_CONFIG', '\n\n'));
eval(grabConst('ARLANDA_ESSA_COLLIDERS', '\n\n'));
eval(grabConst('PARIS_LFPG_MODEL_CONFIG', '\n\n'));
eval(grabConst('PARIS_LFPG_COLLIDERS', '\n\n'));
eval(grabConst('AMSTERDAM_EHAM_MODEL_CONFIG', '\n\n'));
eval(grabConst('AMSTERDAM_EHAM_COLLIDERS', '\n\n'));
eval(grabConst('MADRID_LEMD_MODEL_CONFIG', '\n\n'));

// Kolliderartabell för generiska flygplatser (registerWorldColliders, TABLE).
const towerRow = (lx, lz, h) => [lx, lz, 6.4, 6.4, h + 3.2];
const radarRow = (lx, lz, h) => [lx, lz, 4.5, 4.5, h + 1.5];
const TABLE = {
  5: [
    [0, -2, 61, 16, 8.2], [0, 2, 46, 8, 5.3],
    [-44, 1, 18, 16, 8.5], [44, 1, 18, 16, 8.5], [41, 0, 16, 10, 5.2],
    towerRow(-28, 6, 2), radarRow(36, -4, 12), radarRow(-46, 4, 11)
  ],
  4: [
    [-16, 0, 33, 33, 6.5], [20, 2, 40, 13, 7], [38, -15, 15, 14, 7.2],
    towerRow(0, -2, 15), radarRow(-36, 16, 10)
  ],
  3: [
    [6, -6, 34, 12, 6.3], [-18, -10, 13, 12, 6.2], [-18, 5, 11, 11, 5.5],
    towerRow(14, 8, 13)
  ],
  2: [
    [-4, -6, 18, 7.8, 4.6], towerRow(-15, -6, 8.5)
  ],
  1: [
    [-3, -4.5, 9.2, 8.2, 4.4]
  ]
};

const MODEL = {
  ESSA: { cfg: ARLANDA_ESSA_MODEL_CONFIG, col: ARLANDA_ESSA_COLLIDERS, s: ESSA_MODEL_SCALE },
  LFPG: { cfg: PARIS_LFPG_MODEL_CONFIG, col: PARIS_LFPG_COLLIDERS, s: LFPG_MODEL_SCALE },
  EHAM: { cfg: AMSTERDAM_EHAM_MODEL_CONFIG, col: AMSTERDAM_EHAM_COLLIDERS, s: EHAM_MODEL_SCALE },
  LEMD: { cfg: MADRID_LEMD_MODEL_CONFIG, col: MADRID_LEMD_MODEL_CONFIG.colliders, s: 0.72 }
};

function pointInBox(px, pz, box) {
  const [lx, lz, w, d] = box;
  return Math.abs(px - lx) <= w / 2 && Math.abs(pz - lz) <= d / 2;
}

let failures = 0;
console.log('Flygplats'.padEnd(34), 'zon OK', 'körbar', 'utenför bygg', 'synlig', 'platt mark');
for (const ap of EUROPE_DATA.airports) {
  const rot = ap.rotation || 0, c = Math.cos(rot), s = Math.sin(rot);
  const fuelLocal = (ap.serviceLocal && ap.serviceLocal.fuel) || { x: 0, z: 65 };
  const fx = ap.x + fuelLocal.x * c + fuelLocal.z * s;
  const fz = ap.z - fuelLocal.x * s + fuelLocal.z * c;
  const runwayReach = Math.max(100, ...(ap.runways || []).map(r => (r.length || 100) * 0.5));
  const drivableRadius = runwayReach + 150;
  const radius = ap.serviceOnly ? 28 : 22;
  const dist = Math.hypot(fuelLocal.x, fuelLocal.z);

  const reachable = dist <= drivableRadius;
  const flat = dist <= (ap.flattenRadius || 0) + radius;

  // Kollisionskontroll i lokala koordinater (samma konvention överallt).
  let blocked = false, ownStation = false;
  if (ap.serviceOnly) {
    ownStation = true; // garage-byggnaden är enda kollideraren; tankstationen (145,145) har ingen box
    blocked = pointInBox(fuelLocal.x, fuelLocal.z, [-145, 145, 44, 32]);
  } else if (MODEL[ap.icao]) {
    const m = MODEL[ap.icao];
    for (const box of m.col) {
      const bx = [box[0] * m.s, box[1] * m.s, box[2] * m.s, box[3] * m.s];
      if (pointInBox(fuelLocal.x, fuelLocal.z, bx)) {
        if (Math.hypot(bx[0] - fuelLocal.x, bx[1] - fuelLocal.z) < 0.5) ownStation = true;
        else blocked = true;
      }
    }
  } else {
    for (const box of (TABLE[ap.size] || TABLE[1])) {
      if (pointInBox(fuelLocal.x, fuelLocal.z, box)) blocked = true;
    }
  }

  const visual = !!ap.hasRealFuelStation || !!ap.serviceOnly;

  // Konsistens: 3D-modellens station = UI-zonen (skalad).
  let consistent = true;
  if (MODEL[ap.icao]) {
    const m = MODEL[ap.icao];
    const mf = m.cfg.serviceLocal.fuel;
    consistent = Math.abs(mf.x * m.s - fuelLocal.x) < 0.2 && Math.abs(mf.z * m.s - fuelLocal.z) < 0.2;
  }

  const ok = reachable && !blocked && visual && consistent;
  if (!ok) failures++;
  console.log(
    (ap.id + (ok ? '' : '  <-- PROBLEM')).padEnd(34),
    ('' + consistent).padEnd(6),
    ('' + reachable).padEnd(6),
    ('' + !blocked).padEnd(12),
    ('' + visual).padEnd(6),
    '' + flat
  );
}
console.log(failures === 0 ? '\nALLA FLYGPLATSER OK' : `\n${failures} flygplatser har problem`);
process.exit(failures === 0 ? 0 : 1);
