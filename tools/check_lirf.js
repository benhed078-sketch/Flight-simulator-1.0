// Kontrollerar den porterede Rom Fiumicino-modellen (LIRF):
// modulkonstanter, banor/kolliderare i modellenheter, sammansmälta kartdata
// (×0.74), fysikplattor + taxisegment, kolliderarkedjan, geo-rectar,
// zonpunkter utanför kolliderare/banor och att modellen bygger i vm.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// ============================ A. Statiska kontroller ============================
ok(game.includes('MODUL 3.5C: ROM FIUMICINO (LIRF)'), 'MODUL 3.5C finns i block 1');
ok(/const ROME_LIRF_MODEL_SCALE = 0\.74;/.test(game), 'modellskalan är 0.74');
ok(game.includes('const LIRF_TAXI_SEGS = [];'), 'LIRF_TAXI_SEGS deklareras som gemensam seg-lista');
ok(game.includes("icao: 'LIRF',") && game.includes("id: 'rome-fiumicino'"), 'EUROPE_DATA har rome-fiumicino med ICAO LIRF');
ok(/id: 'rome-fiumicino'[\s\S]*?size: 5,\n          x: -750,\n          z: 1600/.test(game), 'Rom ligger på planare mark (-750, 1600) som storlek 5');
ok(/id: 'rome-fiumicino'[\s\S]*?flattenRadius: 205,\n          blendRadius: 265/.test(game), 'plattan är utökad (flattenRadius 205, blendRadius 265)');
ok(/id: 'rome-fiumicino'[\s\S]*?gateSpread: 50,\n          gateScale: 0\.74/.test(game), 'gate-inställningar matchar modellen (gateSpread 50, gateScale 0.74)');
ok(game.includes("function buildRomeFiumicinoAirport(group, ap = ROME_LIRF_MODEL_CONFIG, ctx = {})"), 'buildRomeFiumicinoAirport tar emot group/config/ctx');
ok(game.includes('LIRF_TAXI_SEGS.push({ x1, z1, x2, z2, width });'), 'taxisegment delas med fysiken via LIRF_TAXI_SEGS');
ok(game.includes('ctx.includeAircraft !== false'), 'uppställda plan kan stängas av (includeAircraft: false)');
ok(game.includes('const createRomeFiumicinoAirport = buildRomeFiumicinoAirport;'), 'alias createRomeFiumicinoAirport finns');
ok(game.includes("if (ap.icao === 'LIRF') {\n          group.position.set(ap.x, ap.elevation + 0.18, ap.z);"), 'buildAirport positionerar LIRF-modellen på flygplatsens plats');
ok(game.includes('group.scale.setScalar(ROME_LIRF_MODEL_SCALE);'), 'buildAirport skalar modellen med ROME_LIRF_MODEL_SCALE');
ok(/buildRomeFiumicinoAirport\(group, ROME_LIRF_MODEL_CONFIG, \{[\s\S]*?includeAircraft: false[\s\S]*?\}\);[\s\S]*?this\.scene\.add\(group\);\n          return;/.test(game), 'LIRF-grenen bygger modellen utan plan och avslutar tidigt');
ok(game.includes("if (ap.icao === 'LIRF') {\n          const EL = ROME_LIRF_MODEL_SCALE;"), 'indexAirportPavement har en LIRF-gren');
ok(game.includes("addSurface(ap, 0 * EL, 7.5 * EL, 96 * EL, 73 * EL, 0, ap.elevation + 0.43, 'platta');"), 'terminalplattan registreras i fysiken');
ok(/for \(const seg of LIRF_TAXI_SEGS\) \{[\s\S]*?Math\.atan2\(dx, dz\), ap\.elevation \+ 0\.43, 'taxibana'\);[\s\S]*?\}\n          continue;/.test(game), 'alla taxisegment registreras som körbara ytor');
ok(/const LIRF_ROWS = ROME_LIRF_COLLIDERS\.map\(\(\[lx, lz, w, d, h\]\) =>\n        \[lx \* ROME_LIRF_MODEL_SCALE, lz \* ROME_LIRF_MODEL_SCALE, w \* ROME_LIRF_MODEL_SCALE, d \* ROME_LIRF_MODEL_SCALE, h \* ROME_LIRF_MODEL_SCALE\]\);/.test(game), 'kolliderarna skalas med modellskalan (LIRF_ROWS)');
ok(game.includes(": ap.icao === 'LIRF' ? LIRF_ROWS"), 'kolliderarkedjan väljer LIRF_ROWS för Rom');
ok(/ap\.icao === 'LIRF'( \|\| ap\.icao === '[A-Z]+')*\) \? \[\] : ap\.runways/.test(game), 'geo genererar inga generiska kopplingsrectar för LIRF');
ok(!game.includes("[46, -56, 20, 14, 10.5]"), 'modellens statiska garagekolliderare är borttagen (generisk körbar garage används)');
ok(game.includes("buildItaHangar(82, 24, 18, 16, 9.6,"), 'ITA-hangaren är flyttad öster om 16L/34R');
ok(game.includes("towerGroup.position.set(-6, 0.35, -40);"), 'kontrolltornet är flyttat från N–S-korridoren');

// ============================ B. Eval: modulkonstanter + kartdata ============================
let SCALE, CFG, COLS, AP;
try {
  const mStart = game.indexOf('const ROME_LIRF_MODEL_SCALE');
  const mEnd = game.indexOf('const createRomeFiumicinoAirport = buildRomeFiumicinoAirport;')
    + 'const createRomeFiumicinoAirport = buildRomeFiumicinoAirport;'.length;
  ok(mStart > 0 && mEnd > mStart, 'modulblocket kan slicas (konstanter till alias)');
  let mod = game.slice(mStart, mEnd).replace(/\bconst /g, 'var ');
  const sbM = { Math, console };
  vm.createContext(sbM);
  vm.runInContext(mod, sbM);
  SCALE = sbM.ROME_LIRF_MODEL_SCALE;
  CFG = sbM.ROME_LIRF_MODEL_CONFIG;
  COLS = sbM.ROME_LIRF_COLLIDERS;
  ok(SCALE === 0.74, 'ROME_LIRF_MODEL_SCALE evalas till 0.74');
  ok(CFG && CFG.icao === 'LIRF' && CFG.id === 'rome-fiumicino' && Array.isArray(CFG.runways) && CFG.runways.length === 3, 'modellkonfigen har LIRF med 3 banor (16R/34L, 16L/34R, 07/25)');
  ok(CFG.runways.some(r => r.id === '16R/34L' && r.ox === -66) && CFG.runways.some(r => r.id === '16L/34R' && r.ox === 68) && CFG.runways.some(r => r.id === '07/25' && r.oz === 68), 'modellbanorna ligger på ox ±66/68 och oz 68 i modellenheter');
  ok(Array.isArray(COLS) && COLS.length === 10, '10 kolliderare följer med modellen (garaget borttaget)');
  const depot = COLS.find(r => r[0] === -86 && r[1] === -20);
  ok(!!depot && depot[2] === 17 && depot[3] === 12, 'bränsledepåens kolliderare är flyttad till västra marginalen [-86, -20, 17, 12]');
  ok(COLS.some(r => r[0] === 82 && r[1] === 24 && r[2] === 18) && COLS.some(r => r[0] === 82 && r[1] === 42 && r[2] === 16), 'ITA-hangarernas kolliderare följer med öster om 16L/34R');
  ok(COLS.some(r => r[0] === -6 && r[1] === -40 && r[4] === 24), 'kontrolltornets kolliderare är flyttad från N–S-korridoren');
  ok(CFG.serviceLocal && CFG.serviceLocal.fuel && CFG.serviceLocal.fuel.x === -86 && !CFG.serviceLocal.garage, 'modellkonfigen har bara tankzonen (garaget blir den generiska körbara garaget)');

  const aStart = game.indexOf("id: 'rome-fiumicino'");
  const aEnd = game.indexOf("id: 'oslo-gardermoen'");
  const closeMatch = game.slice(aStart, aEnd).match(/\},\n        \{/);
  ok(!!closeMatch, 'kartentryn avslutas före nästa flygplats');
  let entry = game.slice(aStart, aStart + closeMatch.index).trim();
  const sbA = { Math };
  vm.createContext(sbA);
  AP = vm.runInContext('({' + entry + '})', sbA);
  ok(AP.icao === 'LIRF' && AP.size === 5 && AP.rotation === -0.12, 'kartentryn evalas (LIRF, storlek 5, rotation -0.12)');
  ok(AP.x === -750 && AP.z === 1600, 'flygplatsen är flyttad till (-750, 1600) väster om staden');
  // Banor i kartdata = modellbanor × skala
  let rwOk = AP.runways.length === CFG.runways.length;
  for (const mr of CFG.runways) {
    const dr = AP.runways.find(r => r.id === mr.id);
    if (!dr) { rwOk = false; continue; }
    for (const k of ['ox', 'oz', 'length', 'width']) {
      if (Math.abs(dr[k] - mr[k] * SCALE) > 0.15) rwOk = false;
    }
  }
  ok(rwOk, 'kartbanornas läge/storlek = modellbanorna × 0.74 (tolerans 0.15)');
  ok(AP.hasRealFuelStation === true, 'kartentryn behåller hasRealFuelStation (spara-state kompatibelt, samma id)');
  // Zonpunkter: utanför kolliderare och banremsor (samma filter som pavementBlocked)
  const c = Math.cos(AP.rotation), s = Math.sin(AP.rotation);
  const localToMap = (lx, lz) => [AP.x + lx * c + lz * s, AP.z - lx * s + lz * c];
  const inCollider = (mx, mz) => COLS.some(([lx, lz, w, d]) => {
    const cx = AP.x + (lx * SCALE) * c + (lz * SCALE) * s;
    const cz = AP.z - (lx * SCALE) * s + (lz * SCALE) * c;
    const px = mx - cx, pz = mz - cz;
    const lxp = px * c + pz * s, lzp = -px * s + pz * c;
    return Math.abs(lxp) < (w * SCALE) / 2 && Math.abs(lzp) < (d * SCALE) / 2;
  });
  const onStrip = (mx, mz) => AP.runways.some(rw => {
    const a = rw.rot || 0;
    const dx = Math.sin(a) * c + Math.cos(a) * s, dz = -Math.sin(a) * s + Math.cos(a) * c;
    const cx = AP.x + rw.ox * c + rw.oz * s, cz = AP.z - rw.ox * s + rw.oz * c;
    const px = mx - cx, pz = mz - cz;
    const t = px * dx + pz * dz, w = -px * dz + pz * dx;
    return Math.abs(t) <= rw.length / 2 + 1.2 && Math.abs(w) <= rw.width / 2 + 1.2;
  });
  const fuel = AP.serviceLocal.fuel, gar = AP.serviceLocal.garage;
  const [fuelMx, fuelMz] = localToMap(fuel.x, fuel.z);
  const [garMx, garMz] = localToMap(gar.x, gar.z);
  ok(!inCollider(fuelMx, fuelMz) && !onStrip(fuelMx, fuelMz), 'tankzonen (-54.8, -14.8) ligger fri från kolliderare och banor');
  ok(!inCollider(garMx, garMz) && !onStrip(garMx, garMz), 'garagezonen (70, -20) ligger fri från kolliderare och banor');
  // Parallelltaxibanorna (modell x -53/-45 och x 47/55, bredd 7.6) ska hållas fria
  const westHit = COLS.filter(([lx, lz, w]) => lx - w / 2 < -41.2 && lx + w / 2 > -56.8 && Math.abs(lz) < 60);
  ok(westHit.length === 0, 'ingen kolliderare blockerar västra parallelltaxibanorna (modell x -53/-45)');
  const eastHit = COLS.filter(([lx, lz, w]) => lx - w / 2 < 58.8 && lx + w / 2 > 43.2 && Math.abs(lz) < 60);
  ok(eastHit.length === 0, 'ingen kolliderare blockerar östra parallelltaxibanorna (modell x 47/55)');
  // N–S-korridoren (modell x 4, bredd 7.6) ska vara fri från tornet
  const corrHit = COLS.filter(([lx, , w]) => lx - w / 2 < 7.8 && lx + w / 2 > 0.2);
  ok(corrHit.length === 0, 'ingen kolliderare blockerar den mellersta N–S-korridoren (modell x 4)');
  // Gates (6 st, spread 50, skala 0.74) använder gateZ-override (33 modellenheter)
  ok(AP.gateZ === 33, 'gateZ-override (33) flyttar gate-raden till boardingområdet framför pirerna');
  const gateXs = [-25, -15, -5, 5, 15, 25].map(x => x * 0.74);
  const gateZ = AP.gateZ * 0.74;
  const gateHits = gateXs.filter(gx => { const [gmx, gmz] = localToMap(gx, gateZ); return inCollider(gmx, gmz); });
  ok(gateHits.length === 0, 'inga gates hamnar inne i terminalkolliderare');
  ok(gateZ <= 37 * 0.74, 'gate-raden ligger på den visuella apronen (model-z <= 37)');
  ok(gateZ > 29.9 * 0.74 || gateXs.every(gx => gx < 2.8 * 0.74 || gx > 9.2 * 0.74), 'gate-raden undviker Pir B:s visuella fotavtryck (z 8.1–29.9, x 2.8–9.2)');
  // Upphämtningsradien (8 kartenheter) ska nås från korridor z 28 (modell)
  ok(Math.abs(gateZ - 28 * 0.74) < 8, 'gate-raden inom 8 kartenheter från korridor z 28 så alla gates når vid rullning');
  // Plattan räcker till banändarna
  const need = Math.max(...AP.runways.map(rw => Math.hypot(rw.ox, rw.oz) + rw.length / 2 + rw.width + 55));
  ok(AP.flattenRadius >= need, 'flattenRadius (205) täcker banändarna (' + Math.round(need) + ')');
} catch (e) {
  ok(false, 'eval av modulkonstanter/kartdata misslyckades: ' + e.message);
}

// ============================ C. Modellen bygger i vm ============================
try {
  const sliceStart = game.indexOf('const ROME_LIRF_MODEL_SCALE');
  const sliceEnd = game.indexOf('const createRomeFiumicinoAirport = buildRomeFiumicinoAirport;')
    + 'const createRomeFiumicinoAirport = buildRomeFiumicinoAirport;'.length;
  ok(sliceStart > 0 && sliceEnd > sliceStart, 'modulblocket kan slicas för vm-bygge');
  let slice = game.slice(sliceStart, sliceEnd).replace(/\bconst /g, 'var ');

  class Geo {
    constructor(...p) { this.parameters = p; this.attributes = {}; }
    setAttribute(n, a) { this.attributes[n] = a; return this; }
    setIndex(i) { this.index = i; return this; }
    computeVertexNormals() { return this; }
    rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; }
    translate() { return this; } scale() { return this; } center() { return this; }
  }
  class V3 {
    constructor(x, y, z) { this.x = x || 0; this.y = y || 0; this.z = z || 0; }
    clone() { return new V3(this.x, this.y, this.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; return this.multiplyScalar(1 / l); }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    length() { return Math.hypot(this.x, this.y, this.z); }
    dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
    cross(v) { return this; }
    lerp() { return this; }
  }
  class V2 { constructor(x, y) { this.x = x; this.y = y; } }
  class Shape { moveTo() { return this; } lineTo() { return this; } quadraticCurveTo() { return this; } bezierCurveTo() { return this; } closePath() { return this; } }
  class Obj {
    constructor() {
      this.children = []; this.userData = {}; this.visible = true; this.isMesh = false; this.name = ''; this.intensity = 0;
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; } };
      this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, setScalar(s) { this.x = this.y = this.z = s; } };
      this.quaternion = { setFromUnitVectors() {} };
      this.matrix = { makeRotationY() { return this; }, setPosition() { return this; }, compose() { return this; }, invert() { return this; } };
    }
    add(...c) { this.children.push(...c); return this; }
    traverse(fn) { fn(this); this.children.forEach(c => c.traverse && c.traverse(fn)); }
    clone() { const m = new Mesh(); m.userData = JSON.parse(JSON.stringify(this.userData || {})); return m; }
    lookAt() {} updateMatrix() {} updateMatrixWorld() {}
  }
  class Mesh extends Obj {
    constructor(g, m) { super(); this.geometry = g; this.material = m; this.isMesh = true; }
  }
  class Mat { constructor(p) { Object.assign(this, p || {}); } }
  class CanvasTexture { constructor() { this.anisotropy = 0; } }
  const ctx2d = new Proxy({ canvas: {} }, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'measureText') return () => ({ width: 10 });
      return () => ({ addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) });
    },
    set: (t, k, v) => (t[k] = v, true)
  });
  const THREE = {
    Group: Obj, Mesh, Shape, Vector2: V2, Vector3: V3, PointLight: class extends Obj {},
    BufferGeometry: Geo, BufferAttribute: class { constructor(a, s) { this.array = a; this.size = s; } },
    Float32BufferAttribute: class { constructor(a, s) { this.array = a; this.size = s; } },
    LatheGeometry: Geo, CylinderGeometry: Geo, BoxGeometry: Geo, PlaneGeometry: Geo, CircleGeometry: Geo, ConeGeometry: Geo,
    SphereGeometry: Geo, TorusGeometry: Geo, ExtrudeGeometry: Geo, RingGeometry: Geo,
    MeshStandardMaterial: Mat, MeshPhysicalMaterial: Mat, MeshBasicMaterial: Mat, MeshLambertMaterial: Mat, CanvasTexture,
    Color: class { constructor() {} set() { return this; } setRGB() { return this; } lerp() { return this; } offsetHSL() { return this; } },
    RepeatWrapping: 1000, DoubleSide: 2, PCFSoftShadowMap: 1,
    EquirectangularReflectionMapping: 301, sRGBEncoding: 3001, LinearFilter: 1006, LinearMipmapLinearFilter: 1008
  };
  const sb = { THREE, Float32Array, Math, console, document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, toDataURL: () => '' }) } };
  vm.createContext(sb);
  vm.runInContext(slice, sb);
  const nightLights = [], windsocks = [], radarDishes = [];
  const group = new THREE.Group();
  vm.runInContext('this.__build = buildRomeFiumicinoAirport;', sb);
  sb.__build(group, sb.ROME_LIRF_MODEL_CONFIG, { nightLights, windsocks, radarDishes, beacons: [], glassMaterials: [], includeAircraft: false });
  let meshes = 0; group.traverse(o => { if (o.isMesh) meshes++; });
  ok(meshes > 300, 'modellen bygger med många detaljer (' + meshes + ' meshar)');
  ok(sb.LIRF_TAXI_SEGS.length > 10, 'taxinätet fyller LIRF_TAXI_SEGS vid bygge (' + sb.LIRF_TAXI_SEGS.length + ' segment)');
  ok(nightLights.length > 5, 'glasmaterial skickas till ctx.nightLights (' + nightLights.length + ')');
  ok(windsocks.length > 0, 'vindstrutar skickas till ctx.windsocks');
  const structTagged = [];
  group.traverse(o => { if (o.userData && o.userData.struct) structTagged.push(o); });
  ok(structTagged.length > 50, 'fasta byggnader är taggade userData.struct (' + structTagged.length + ')');
  // Med includeAircraft: true ska fler objekt byggas (uppställda plan ingår i demon)
  const group2 = new THREE.Group();
  const nl2 = [], ws2 = [], rd2 = [];
  sb.__build(group2, sb.ROME_LIRF_MODEL_CONFIG, { nightLights: nl2, windsocks: ws2, radarDishes: rd2, beacons: [], glassMaterials: [] });
  let meshes2 = 0; group2.traverse(o => { if (o.isMesh) meshes2++; });
  ok(meshes2 > meshes, 'uppställda plan kan slås på med includeAircraft (' + meshes + ' -> ' + meshes2 + ' meshar)');
} catch (e) {
  ok(false, 'modellen kunde inte byggas med THREE-stubbar: ' + e.message);
}

console.log(fails === 0 ? 'Alla kontroller godkända!' : fails + ' kontroller MISSLYCKADES!');
process.exit(fails === 0 ? 0 : 1);
