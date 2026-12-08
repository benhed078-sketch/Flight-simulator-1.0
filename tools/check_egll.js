// Kontrollerar den porterede London Heathrow-modellen (EGLL):
// modulkonstanter, banor/kolliderare i modellenheter, sammansm\u00e4lta kartdata
// (\u00d70.74), fysikplattor + taxisegment, kolliderarkedjan, geo-rectar,
// zonpunkter utanf\u00f6r kolliderare/ban och att modellen bygger i vm.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// ============================ A. Statiska kontroller ============================
ok(game.includes('MODUL 3.5B: LONDON HEATHROW (EGLL)'), 'MODUL 3.5B finns i block 1');
ok(/const LONDON_EGLL_MODEL_SCALE = 0\.74;/.test(game), 'modellskalan \u00e4r 0.74');
ok(game.includes('const EGLL_TAXI_SEGS = [];'), 'EGLL_TAXI_SEGS deklareras som gemensam seg-lista');
ok(game.includes("icao: 'EGLL',") && game.includes("id: 'london-heathrow-mega'"), 'EUROPE_DATA har london-heathrow-mega med ICAO EGLL');
ok(/id: 'london-heathrow-mega'[\s\S]*?size: 5,\n          x: -2340,\n          z: -120/.test(game), 'Heathrow ligger p\u00e5 sin gamla kartplats (-2340, -120) som storlek 5');
ok(/id: 'london-heathrow-mega'[\s\S]*?flattenRadius: 195,\n          blendRadius: 255/.test(game), 'plattan \u00e4r ut\u00f6kad (flattenRadius 195, blendRadius 255)');
ok(/id: 'london-heathrow-mega'[\s\S]*?gateSpread: 50,\n          gateScale: 0\.74/.test(game), 'gate-inst\u00e4llningar matchar modellen (gateSpread 50, gateScale 0.74)');
ok(!/id: 'london-heathrow-mega'[\s\S]*?id: 'amsterdam-schiphol-mega'[\s\S]*?'05\/23'/.test(game.slice(game.indexOf("id: 'london-heathrow-mega'"), game.indexOf("id: 'amsterdam-schiphol-mega'"))), 'gammala banan 05/23 \u00e4r borttagen');
ok(game.includes("function buildLondonHeathrowAirport(group, ap = LONDON_EGLL_MODEL_CONFIG, ctx = {})"), 'buildLondonHeathrowAirport tar emot group/config/ctx');
ok(game.includes('EGLL_TAXI_SEGS.push({ x1, z1, x2, z2, width });'), 'taxisegment delas med fysiken via EGLL_TAXI_SEGS');
ok(game.includes('ctx.includeAircraft !== false'), 'uppst\u00e4llda plan kan st\u00e4ngas av (includeAircraft: false)');
ok(game.includes('const createLondonHeathrowAirport = buildLondonHeathrowAirport;'), 'alias createLondonHeathrowAirport finns');
ok(game.includes("if (ap.icao === 'EGLL') {\n          group.position.set(ap.x, ap.elevation + 0.18, ap.z);"), 'buildAirport positionerar EGLL-modellen p\u00e5 flygplatsens plats');
ok(game.includes('group.scale.setScalar(LONDON_EGLL_MODEL_SCALE);'), 'buildAirport skalar modellen med LONDON_EGLL_MODEL_SCALE');
ok(/buildLondonHeathrowAirport\(group, LONDON_EGLL_MODEL_CONFIG, \{[\s\S]*?includeAircraft: false[\s\S]*?\}\);[\s\S]*?this\.scene\.add\(group\);\n          return;/.test(game), 'EGLL-grenen bygger modellen utan plan och avslutar tidigt');
ok(game.includes("if (ap.icao === 'EGLL') {\n          const EL = LONDON_EGLL_MODEL_SCALE;"), 'indexAirportPavement har en EGLL-gren');
ok(game.includes("addSurface(ap, -34 * EL, 0, 66 * EL, 76 * EL, 0, ap.elevation + 0.43, 'platta');"), 'v\u00e4stra terminalplattan (T5) registreras i fysiken');
ok(game.includes("addSurface(ap, 36 * EL, 0, 74 * EL, 76 * EL, 0, ap.elevation + 0.43, 'platta');"), '\u00f6stra terminalplattan (T2/T3/T4) registreras i fysiken');
ok(/for \(const seg of EGLL_TAXI_SEGS\) \{[\s\S]*?Math\.atan2\(dx, dz\), ap\.elevation \+ 0\.43, 'taxibana'\);[\s\S]*?\}\n          continue;/.test(game), 'alla taxisegment registreras som k\u00f6rbara ytor');
ok(/const EGLL_ROWS = LONDON_EGLL_COLLIDERS\.map\(\(\[lx, lz, w, d, h\]\) =>\n        \[lx \* LONDON_EGLL_MODEL_SCALE, lz \* LONDON_EGLL_MODEL_SCALE, w \* LONDON_EGLL_MODEL_SCALE, d \* LONDON_EGLL_MODEL_SCALE, h \* LONDON_EGLL_MODEL_SCALE\]\);/.test(game), 'kolliderarna skalas med modellskalan (EGLL_ROWS)');
ok(game.includes(": ap.icao === 'EGLL' ? EGLL_ROWS"), 'kolliderarkedjan v\u00e4ljer EGLL_ROWS f\u00f6r Heathrow');
ok(/ap\.icao === 'LEMD' \|\| ap\.icao === 'EGLL'( \|\| ap\.icao === '[A-Z]+')*\) \? \[\] : ap\.runways/.test(game), 'geo genererar inga generiska kopplingsrectar f\u00f6r EGLL');

// ============================ B. Eval: modulkonstanter + kartdata ============================
let SCALE, CFG, COLS, AP;
try {
  const mStart = game.indexOf('const LONDON_EGLL_MODEL_SCALE');
  const mEnd = game.indexOf('function createHeathrowFallbackEnvMap');
  ok(mStart > 0 && mEnd > mStart, 'modulblocket kan slicas (konstanter f\u00f6re texturtillverkarna)');
  let mod = game.slice(mStart, mEnd).replace(/\bconst /g, 'var ');
  const sbM = { Math, console };
  vm.createContext(sbM);
  vm.runInContext(mod, sbM);
  SCALE = sbM.LONDON_EGLL_MODEL_SCALE;
  CFG = sbM.LONDON_EGLL_MODEL_CONFIG;
  COLS = sbM.LONDON_EGLL_COLLIDERS;
  ok(SCALE === 0.74, 'LONDON_EGLL_MODEL_SCALE evalas till 0.74');
  ok(CFG && CFG.icao === 'EGLL' && Array.isArray(CFG.runways) && CFG.runways.length === 2, 'modellkonfigen har EGLL med 2 banor (09L/27R, 09R/27L)');
  ok(CFG.runways.some(r => r.id === '09L/27R' && r.oz === -62) && CFG.runways.some(r => r.id === '09R/27L' && r.oz === 62), 'modellbanorna ligger p\u00e5 oz \u00b162 i modellenheter');
  ok(Array.isArray(COLS) && COLS.length === 14, '14 kolliderare f\u00f6ljer med modellen');
  const depot = COLS.find(r => r[0] === -62 && r[1] === -31);
  const garg = COLS.find(r => r[0] === -62 && r[1] === 31);
  ok(!!depot && depot[2] === 14 && depot[3] === 12, 'br\u00e4nsledep\u00e5ns kolliderare \u00e4r avsmalnad [-62, -31, 14, 12]');
  ok(!!garg && garg[2] === 15 && garg[3] === 14, 'servicegaragets kolliderare \u00e4r avsmalnad [-62, 31, 15, 14]');
  ok(COLS.some(r => r[0] === 64.5 && r[1] === -31 && r[2] === 13) && COLS.some(r => r[0] === 64.5 && r[1] === 22 && r[2] === 13.5), 'BA-hangarerna \u00e4r avsmalnade s\u00f6der ut s\u00e5 \u00f6stra ringtaxibanan h\u00e5lls fri');
  ok(COLS.some(r => r[0] === 34 && r[1] === 32 && r[3] === 6.6), 'Terminal 4-kollideraren \u00e4r avsmalnad s\u00e5 gate 6 h\u00e5lls fri');

  const aStart = game.indexOf("id: 'london-heathrow-mega'");
  const aEnd = game.indexOf("id: 'amsterdam-schiphol-mega'");
  const closeMatch = game.slice(aStart, aEnd).match(/\},\n        \{/);
  ok(!!closeMatch, 'kartentryn avslutas f\u00f6re n\u00e4sta flygplats');
  let entry = game.slice(aStart, aStart + closeMatch.index).trim();
  const sbA = { Math };
  vm.createContext(sbA);
  AP = vm.runInContext('({' + entry + '})', sbA);
  ok(AP.icao === 'EGLL' && AP.size === 5 && AP.rotation === -0.08, 'kartentryn evalas (EGLL, storlek 5, rotation -0.08)');
  // Banor i kartdata = modellbanor \u00d7 skala
  let rwOk = AP.runways.length === CFG.runways.length;
  for (const mr of CFG.runways) {
    const dr = AP.runways.find(r => r.id === mr.id);
    if (!dr) { rwOk = false; continue; }
    for (const k of ['ox', 'oz', 'length', 'width']) {
      if (Math.abs(dr[k] - mr[k] * SCALE) > 0.15) rwOk = false;
    }
  }
  ok(rwOk, 'kartbanornas l\u00e4ge/storlek = modellbanorna \u00d7 0.74 (tolerans 0.15)');
  // Zonpunkter: utanf\u00f6r kolliderare och banremsor (samma filter som pavementBlocked)
  const c = Math.cos(AP.rotation), s = Math.sin(AP.rotation);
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
  ok(!inCollider(AP.x + fuel.x, AP.z + fuel.z) && !onStrip(AP.x + fuel.x, AP.z + fuel.z), 'tankzonen (-37, -22.9) ligger fri fr\u00e5n kolliderare och banor');
  ok(!inCollider(AP.x + gar.x, AP.z + gar.z) && !onStrip(AP.x + gar.x, AP.z + gar.z), 'garagezonen (73, 0) ligger fri fr\u00e5n kolliderare och banor');
  // V\u00e4stra ringtaxibanan (modell x -74, bredd 7.6) ska h\u00e5llas fri fr\u00e5n kolliderare
  const ringHit = COLS.filter(([lx, , w]) => lx - w / 2 < -70.2 && lx + w / 2 > -77.8);
  ok(ringHit.length === 0, 'ingen kolliderare blockerar v\u00e4stra ringtaxibanan (modell x -74)');
  const ringEast = COLS.filter(([lx, , w]) => lx - w / 2 < 79.8 && lx + w / 2 > 72.2);
  ok(ringEast.length === 0, 'ingen kolliderare blockerar \u00f6stra ringtaxibanan (modell x 76)');
  // Gates (6 st, spread 50, skala 0.74, gateZ = 39) ska vara utanf\u00f6r kolliderare
  const gateXs = [-25, -15, -5, 5, 15, 25].map(x => x * 0.74);
  const gateZ = 39 * 0.74;
  const gateHits = gateXs.filter(gx => inCollider(AP.x + gx, AP.z + gateZ));
  ok(gateHits.length === 0, 'inga gates hamnar inne i terminalkolliderare');
  // Plattan r\u00e4cker till ban\u00e4ndarna
  const need = Math.max(...AP.runways.map(rw => Math.hypot(rw.ox, rw.oz) + rw.length / 2 + rw.width + 55));
  ok(AP.flattenRadius >= need, 'flattenRadius (195) t\u00e4cker ban\u00e4ndarna (' + Math.round(need) + ')');
} catch (e) {
  ok(false, 'eval av modulkonstanter/kartdata misslyckades: ' + e.message);
}

// ============================ C. Modellen bygger i vm ============================
try {
  const sliceStart = game.indexOf('const LONDON_EGLL_MODEL_SCALE');
  const sliceEnd = game.indexOf('const createLondonHeathrowAirport = buildLondonHeathrowAirport;')
    + 'const createLondonHeathrowAirport = buildLondonHeathrowAirport;'.length;
  ok(sliceStart > 0 && sliceEnd > sliceStart, 'modulblocket kan slicas f\u00f6r vm-bygge');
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
    RepeatWrapping: 1000, DoubleSide: 2, PCFSoftShadowMap: 1
  };
  const sb = { THREE, Float32Array, Math, console, document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, toDataURL: () => '' }) } };
  vm.createContext(sb);
  vm.runInContext(slice, sb);
  const nightLights = [], windsocks = [], radarDishes = [];
  const group = new THREE.Group();
  vm.runInContext('this.__build = buildLondonHeathrowAirport;', sb);
  sb.__build(group, sb.LONDON_EGLL_MODEL_CONFIG, { nightLights, windsocks, radarDishes, beacons: [], glassMaterials: [], includeAircraft: false });
  let meshes = 0; group.traverse(o => { if (o.isMesh) meshes++; });
  ok(meshes > 300, 'modellen bygger med m\u00e5nga detaljer (' + meshes + ' meshar)');
  ok(sb.EGLL_TAXI_SEGS.length > 20, 'taxin\u00e4tet fyller EGLL_TAXI_SEGS vid bygge (' + sb.EGLL_TAXI_SEGS.length + ' segment)');
  ok(nightLights.length > 5, 'glasmaterial skickas till ctx.nightLights (' + nightLights.length + ')');
  ok(windsocks.length > 0, 'vindstrutar skickas till ctx.windsocks');
  const structTagged = [];
  group.traverse(o => { if (o.userData && o.userData.struct) structTagged.push(o); });
  ok(structTagged.length > 50, 'fasta byggnader \u00e4r taggade userData.struct (' + structTagged.length + ')');
  // Med includeAircraft: true ska fler objekt byggas (uppst\u00e4llda plan ing\u00e5r i demon)
  const group2 = new THREE.Group();
  const nl2 = [], ws2 = [], rd2 = [];
  sb.__build(group2, sb.LONDON_EGLL_MODEL_CONFIG, { nightLights: nl2, windsocks: ws2, radarDishes: rd2, beacons: [], glassMaterials: [] });
  let meshes2 = 0; group2.traverse(o => { if (o.isMesh) meshes2++; });
  ok(meshes2 > meshes, 'uppst\u00e4llda plan kan sl\u00e5s p\u00e5 med includeAircraft (' + meshes + ' -> ' + meshes2 + ' meshar)');
} catch (e) {
  ok(false, 'modellen kunde inte byggas med THREE-stubbar: ' + e.message);
}

console.log(fails === 0 ? 'Alla kontroller godk\u00e4nda!' : fails + ' kontroller MISSLYCKADES!');
process.exit(fails === 0 ? 0 : 1);
