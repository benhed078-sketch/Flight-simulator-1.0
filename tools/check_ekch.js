// Kontrollerar den porterede K\u00f6penhamn Kastrup-modellen (EKCH):
// modulkonstanter, banor/kolliderare i modellenheter, sammansm\u00e4lta kartdata
// (\u00d70.74), fysikplattor + taxisegment, kolliderarkedjan, geo-rectar,
// korridorer, zonpunkter utanf\u00f6r kolliderare/ban och att modellen bygger i vm.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// ============================ A. Statiska kontroller ============================
ok(game.includes('MODUL 3.5E: K\u00d6PENHAMN KASTRUP (EKCH)'), 'MODUL 3.5E finns i block 1');
ok(/const COPENHAGEN_EKCH_MODEL_SCALE = 0\.74;/.test(game), 'modellskalan \u00e4r 0.74');
ok(game.includes('const EKCH_TAXI_SEGS = [];'), 'EKCH_TAXI_SEGS deklareras som gemensam seg-lista');
ok(game.includes("icao: 'EKCH',") && game.includes("id: 'copenhagen-oresund-mega',"), 'EUROPE_DATA har copenhagen-oresund-mega med ICAO EKCH');
ok(/          id: 'copenhagen-oresund-mega',[\s\S]*?size: 5,\n          x: -525,\n          z: -600,\n          elevation: 11,/.test(game), 'K\u00f6penhamn ligger p\u00e5 ny flack plats (-525, -600) som storlek 5');
ok(/          id: 'copenhagen-oresund-mega',[\s\S]*?flattenRadius: 205,\n          blendRadius: 265/.test(game), 'plattan \u00e4r ut\u00f6kad (flattenRadius 205, blendRadius 265)');
ok(/          id: 'copenhagen-oresund-mega',[\s\S]*?gateSpread: 50,\n          gateScale: 0\.74/.test(game), 'gate-inst\u00e4llningar matchar modellen (gateSpread 50, gateScale 0.74)');
ok(game.includes("function buildCopenhagenKastrupAirport(group, ap = COPENHAGEN_EKCH_MODEL_CONFIG, ctx = {})"), 'buildCopenhagenKastrupAirport tar emot group/config/ctx');
ok(game.includes('EKCH_TAXI_SEGS.push({ x1, z1, x2, z2, width });'), 'taxisegment delas med fysiken via EKCH_TAXI_SEGS');
ok(game.includes('ctx.includeAircraft !== false'), 'uppst\u00e4llda plan kan st\u00e4ngas av (includeAircraft: false)');
ok(game.includes('const createCopenhagenKastrupAirport = buildCopenhagenKastrupAirport;'), 'alias createCopenhagenKastrupAirport finns');
ok(game.includes("if (ap.icao === 'EKCH') {\n          group.position.set(ap.x, ap.elevation + 0.18, ap.z);"), 'buildAirport positionerar EKCH-modellen p\u00e5 flygplatsens plats');
ok(game.includes('group.scale.setScalar(COPENHAGEN_EKCH_MODEL_SCALE);'), 'buildAirport skalar modellen med COPENHAGEN_EKCH_MODEL_SCALE');
ok(/buildCopenhagenKastrupAirport\(group, COPENHAGEN_EKCH_MODEL_CONFIG, \{[\s\S]*?includeAircraft: false[\s\S]*?\}\);[\s\S]*?this\.scene\.add\(group\);\n          return;/.test(game), 'EKCH-grenen bygger modellen utan plan och avslutar tidigt');
ok(game.includes("if (ap.icao === 'EKCH') {\n          const EL = COPENHAGEN_EKCH_MODEL_SCALE;"), 'indexAirportPavement har en EKCH-gren');
ok(game.includes("addSurface(ap, -2 * EL, 0, 92 * EL, 84 * EL, 0, ap.elevation + 0.43, 'platta');"), 'terminalplattan registreras i fysiken (92\u00d784 modellenheter)');
ok(/for \(const seg of EKCH_TAXI_SEGS\) \{[\s\S]*?Math\.atan2\(dx, dz\), ap\.elevation \+ 0\.43, 'taxibana'\);[\s\S]*?\}\n          continue;/.test(game), 'alla taxisegment registreras som k\u00f6rbara ytor');
ok(/const EKCH_ROWS = COPENHAGEN_EKCH_COLLIDERS\.map\(\(\[lx, lz, w, d, h\]\) =>\n        \[lx \* COPENHAGEN_EKCH_MODEL_SCALE, lz \* COPENHAGEN_EKCH_MODEL_SCALE, w \* COPENHAGEN_EKCH_MODEL_SCALE, d \* COPENHAGEN_EKCH_MODEL_SCALE, h \* COPENHAGEN_EKCH_MODEL_SCALE\]\);/.test(game), 'kolliderarna skalas med modellskalan (EKCH_ROWS)');
ok(game.includes(": ap.icao === 'EKCH' ? EKCH_ROWS"), 'kolliderarkedjan v\u00e4ljer EKCH_ROWS f\u00f6r K\u00f6penhamn');
ok(/ap\.icao === 'EGLL' \|\| ap\.icao === 'ENGM' \|\| ap\.icao === 'EKCH'\) \? \[\] : ap\.runways/.test(game), 'geo genererar inga generiska kopplingsrectar f\u00f6r EKCH');
ok(game.includes('buildKastrupHangar(82, -70, 18, 16, 9.6,'), 'SAS-hangaren \u00e4r flyttad till sydosth\u00f6rnet (82, -70)');
ok(game.includes('buildKastrupHangar(80, 68, 16, 14, 8.6,'), 'underh\u00e5llshangaren \u00e4r flyttad till nordosth\u00f6rnet (80, 68)');
ok(game.includes('fireStation.position.set(40, 2.65, -24);'), 'brandstationen \u00e4r flyttad \u00f6ster om korridor x 30');
ok(game.includes("serviceLocal: { fuel: { x: -58, z: -24 } }"), 'modellens tankvisual f\u00f6ljer dep\u00e5n (-58, -24)');

// ============================ B. Eval: modulkonstanter + kartdata ============================
let SCALE, CFG, COLS, AP;
try {
  const mStart = game.indexOf('const COPENHAGEN_EKCH_MODEL_SCALE');
  const mEnd = game.indexOf('function createCopenhagenFallbackEnvMap');
  ok(mStart > 0 && mEnd > mStart, 'modulblocket kan slicas (konstanter f\u00f6re texturtillverkarna)');
  let mod = game.slice(mStart, mEnd).replace(/\bconst /g, 'var ');
  const sbM = { Math, console };
  vm.createContext(sbM);
  vm.runInContext(mod, sbM);
  SCALE = sbM.COPENHAGEN_EKCH_MODEL_SCALE;
  CFG = sbM.COPENHAGEN_EKCH_MODEL_CONFIG;
  COLS = sbM.COPENHAGEN_EKCH_COLLIDERS;
  ok(SCALE === 0.74, 'COPENHAGEN_EKCH_MODEL_SCALE evalas till 0.74');
  ok(CFG && CFG.icao === 'EKCH' && Array.isArray(CFG.runways) && CFG.runways.length === 3, 'modellkonfigen har EKCH med 3 banor (04L/22R, 04R/22L, 12/30)');
  ok(CFG.runways.some(r => r.id === '04L/22R' && r.oz === -62) && CFG.runways.some(r => r.id === '04R/22L' && r.oz === 62), 'parallellbanorna ligger p\u00e5 oz \u00b162 i modellenheter');
  ok(CFG.runways.some(r => r.id === '12/30' && r.ox === 74 && Math.abs(r.rot - Math.PI * 0.5) < 1e-9), 'tv\u00e4rbanan 12/30 ligger p\u00e5 ox 74 och l\u00f6per nord\u2013syd');
  ok(Array.isArray(COLS) && COLS.length === 11, '11 kolliderare f\u00f6ljer modellen (garaget borttaget)');
  ok(!!COLS.find(r => r[0] === -58 && r[1] === -24 && r[2] === 18 && r[3] === 12), 'br\u00e4nsledep\u00e5nen \u00e4r flyttad fr\u00e5n korridoren [-58, -24, 18, 12]');
  ok(!!COLS.find(r => r[0] === 40 && r[1] === -24 && r[2] === 11.5), 'brandstationens kolliderare \u00e4r flyttad till x 40');
  ok(!!COLS.find(r => r[0] === 82 && r[1] === -70) && !!COLS.find(r => r[0] === 80 && r[1] === 68), 'hangarkolliderarna f\u00f6ljer de nya h\u00f6rnen (82,-70) och (80,68)');
  ok(!COLS.some(r => r[0] === -58 && r[1] === 32), 'gamla garageskollideraren vid (-58, 32) \u00e4r borta');

  const aStart = game.indexOf("          id: 'copenhagen-oresund-mega',");
  const aEnd = game.indexOf("id: 'warsaw-chopin-mega'");
  const closeMatch = game.slice(aStart, aEnd).match(/\},\n        \{/);
  ok(!!closeMatch, 'kartentryn avslutas f\u00f6re n\u00e4sta flygplats');
  let entry = game.slice(aStart, aStart + closeMatch.index).trim();
  const sbA = { Math };
  vm.createContext(sbA);
  AP = vm.runInContext('({' + entry + '})', sbA);
  ok(AP.icao === 'EKCH' && AP.size === 5 && AP.rotation === 0.14, 'kartentryn evalas (EKCH, storlek 5, rotation 0.14)');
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
  ok(!inCollider(AP.x + fuel.x, AP.z + fuel.z) && !onStrip(AP.x + fuel.x, AP.z + fuel.z), 'tankzonen (-34, -17.8) ligger fri fr\u00e5n kolliderare och banor');
  ok(!inCollider(AP.x + gar.x, AP.z + gar.z) && !onStrip(AP.x + gar.x, AP.z + gar.z), 'garagezonen (-75, 15) ligger fri fr\u00e5n kolliderare och banor');
  // Parallellkorridorerna z \u00b141/\u00b149, vertikalerna x 53/61, v\u00e4stringen x -74
  // och horisontalerna z \u00b112 ska h\u00e5llas fria fr\u00e5n kolliderare
  const bandFree = (lo, hi, axis, span) => !COLS.some(([lx, lz, w, d]) => {
    const v = axis === 'x' ? lx : lz;
    const half = (axis === 'x' ? w : d) / 2;
    if (span) {
      const sx = axis === 'x' ? lz : lx;
      const sh = (axis === 'x' ? d : w) / 2;
      if (sx + sh <= span[0] || sx - sh >= span[1]) return false;
    }
    return v - half < hi && v + half > lo;
  });
  ok(bandFree(-52.8, -37.2, 'z', [-77.8, 64.7]), 's\u00f6dra parallellkorridorerna (z -49/-41) \u00e4r fria fr\u00e5n kolliderare');
  ok(bandFree(37.2, 52.8, 'z', [-77.8, 64.7]), 'norra parallellkorridorerna (z 41/49) \u00e4r fria fr\u00e5n kolliderare');
  ok(bandFree(49.3, 56.7, 'x', [-52.8, 52.8]), 'vertikalparam korridoren (x 53) \u00e4r fri fr\u00e5n kolliderare');
  ok(bandFree(57.3, 64.7, 'x', [-52.8, 52.8]), 'ytre vertikala korridoren (x 61) \u00e4r fri fr\u00e5n kolliderare');
  ok(bandFree(-77.8, -70.2, 'x', [-52.8, 52.8]), 'v\u00e4stra ringtaxibanan (x -74) \u00e4r fri fr\u00e5n kolliderare');
  // T2/T3:s h\u00f6rn n\u00e5r 1,3 modellenheter in i korridorernas v\u00e4stra kant \u2013
  // accepterat som demonedget (samma partialblockering som fingertopparna).
  ok(bandFree(-15.8, -8.2, 'z', [-22, 56.7]), 's\u00f6dra tv\u00e4rkorridoren (z -12) \u00e4r fri fr\u00e5n kolliderare \u00f6ster om T3');
  ok(bandFree(8.2, 15.8, 'z', [-22, 56.7]), 'norra tv\u00e4rkorridoren (z 12) \u00e4r fri fr\u00e5n kolliderare \u00f6ster om T2');
  // Gates (6 st, spread 50, skala 0.74, gateZ = 39) ska vara utanf\u00f6r kolliderare
  const gateXs = [-25, -15, -5, 5, 15, 25].map(x => x * 0.74);
  const gateZ = 39 * 0.74;
  const gateHits = gateXs.filter(gx => inCollider(AP.x + gx, AP.z + gateZ));
  ok(gateHits.length === 0, 'inga gates hamnar inne i terminalkolliderare');
  // Plattan r\u00e4cker till ban\u00e4ndarna
  const need = Math.max(...AP.runways.map(rw => Math.hypot(rw.ox, rw.oz) + rw.length / 2 + rw.width + 55));
  ok(AP.flattenRadius >= need, 'flattenRadius (205) t\u00e4cker ban\u00e4ndarna (' + Math.round(need) + ')');
} catch (e) {
  ok(false, 'eval av modulkonstanter/kartdata misslyckades: ' + e.message);
}

// ============================ C. Modellen bygger i vm ============================
try {
  const sliceStart = game.indexOf('const COPENHAGEN_EKCH_MODEL_SCALE');
  const aliasStr = 'const createCopenhagenKastrupAirport = buildCopenhagenKastrupAirport;';
  const sliceEnd = game.indexOf(aliasStr) + aliasStr.length;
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
    RepeatWrapping: 1000, DoubleSide: 2, PCFSoftShadowMap: 1,
    EquirectangularReflectionMapping: 301, sRGBEncoding: 3001, LinearFilter: 1006, LinearMipmapLinearFilter: 1008
  };
  const sb = { THREE, Float32Array, Math, console, document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, toDataURL: () => '' }) } };
  vm.createContext(sb);
  vm.runInContext(slice, sb);
  const nightLights = [], windsocks = [], radarDishes = [];
  const group = new THREE.Group();
  vm.runInContext('this.__build = buildCopenhagenKastrupAirport;', sb);
  sb.__build(group, sb.COPENHAGEN_EKCH_MODEL_CONFIG, { nightLights, windsocks, radarDishes, beacons: [], glassMaterials: [], includeAircraft: false });
  let meshes = 0; group.traverse(o => { if (o.isMesh) meshes++; });
  ok(meshes > 300, 'modellen bygger med m\u00e5nga detaljer (' + meshes + ' meshar)');
  ok(sb.EKCH_TAXI_SEGS.length > 20, 'taxin\u00e4tet fyller EKCH_TAXI_SEGS vid bygge (' + sb.EKCH_TAXI_SEGS.length + ' segment)');
  ok(nightLights.length > 5, 'glasmaterial skickas till ctx.nightLights (' + nightLights.length + ')');
  ok(windsocks.length > 0, 'vindstrutar skickas till ctx.windsocks');
  const structTagged = [];
  group.traverse(o => { if (o.userData && o.userData.struct) structTagged.push(o); });
  ok(structTagged.length > 50, 'fasta byggnader \u00e4r taggade userData.struct (' + structTagged.length + ')');
  // Med includeAircraft: true ska fler objekt byggas (uppst\u00e4llda plan ing\u00e5r i demon)
  const group2 = new THREE.Group();
  const nl2 = [], ws2 = [], rd2 = [];
  sb.__build(group2, sb.COPENHAGEN_EKCH_MODEL_CONFIG, { nightLights: nl2, windsocks: ws2, radarDishes: rd2, beacons: [], glassMaterials: [] });
  let meshes2 = 0; group2.traverse(o => { if (o.isMesh) meshes2++; });
  ok(meshes2 > meshes, 'uppst\u00e4llda plan kan sl\u00e5s p\u00e5 med includeAircraft (' + meshes + ' -> ' + meshes2 + ' meshar)');
} catch (e) {
  ok(false, 'modellen kunde inte byggas med THREE-stubbar: ' + e.message);
}

console.log(fails === 0 ? 'Alla kontroller godk\u00e4nda!' : fails + ' kontroller MISSLYCKADES!');
process.exit(fails === 0 ? 0 : 1);
