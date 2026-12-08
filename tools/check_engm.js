// Kontrollerar den porterede Oslo Gardermoen-modellen (ENGM):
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
ok(game.includes('MODUL 3.5D: OSLO GARDERMOEN (ENGM)'), 'MODUL 3.5D finns i block 1');
ok(/const OSLO_ENGM_MODEL_SCALE = 0\.74;/.test(game), 'modellskalan \u00e4r 0.74');
ok(game.includes('const ENGM_TAXI_SEGS = [];'), 'ENGM_TAXI_SEGS deklareras som gemensam seg-lista');
ok(game.includes("icao: 'ENGM',") && game.includes("id: 'oslo-gardermoen',"), 'EUROPE_DATA har oslo-gardermoen med ICAO ENGM');
ok(/          id: 'oslo-gardermoen',[\s\S]*?size: 5,\n          x: -675,\n          z: -1250,\n          elevation: 27,/.test(game), 'Oslo ligger p\u00e5 ny flack plats (-675, -1250) som storlek 5');
ok(/          id: 'oslo-gardermoen',[\s\S]*?flattenRadius: 195,\n          blendRadius: 255/.test(game), 'plattan \u00e4r ut\u00f6kad (flattenRadius 195, blendRadius 255)');
ok(/          id: 'oslo-gardermoen',[\s\S]*?gateSpread: 50,\n          gateScale: 0\.74/.test(game), 'gate-inst\u00e4llningar matchar modellen (gateSpread 50, gateScale 0.74)');
ok(game.includes("function buildOsloGardermoenAirport(group, ap = OSLO_ENGM_MODEL_CONFIG, ctx = {})"), 'buildOsloGardermoenAirport tar emot group/config/ctx');
ok(game.includes('ENGM_TAXI_SEGS.push({ x1, z1, x2, z2, width });'), 'taxisegment delas med fysiken via ENGM_TAXI_SEGS');
ok(game.includes('ctx.includeAircraft !== false'), 'uppst\u00e4llda plan kan st\u00e4ngas av (includeAircraft: false)');
ok(game.includes('const createOsloGardermoenAirport = buildOsloGardermoenAirport;'), 'alias createOsloGardermoenAirport finns');
ok(game.includes("if (ap.icao === 'ENGM') {\n          group.position.set(ap.x, ap.elevation + 0.18, ap.z);"), 'buildAirport positionerar ENGM-modellen p\u00e5 flygplatsens plats');
ok(game.includes('group.scale.setScalar(OSLO_ENGM_MODEL_SCALE);'), 'buildAirport skalar modellen med OSLO_ENGM_MODEL_SCALE');
ok(/buildOsloGardermoenAirport\(group, OSLO_ENGM_MODEL_CONFIG, \{[\s\S]*?includeAircraft: false[\s\S]*?\}\);[\s\S]*?this\.scene\.add\(group\);\n          return;/.test(game), 'ENGM-grenen bygger modellen utan plan och avslutar tidigt');
ok(game.includes("if (ap.icao === 'ENGM') {\n          const EL = OSLO_ENGM_MODEL_SCALE;"), 'indexAirportPavement har en ENGM-gren');
ok(game.includes("addSurface(ap, 0 * EL, -8 * EL, 74 * EL, 98 * EL, 0, ap.elevation + 0.43, 'platta');"), 'terminalplattan registreras i fysiken (74\u00d798 modellenheter)');
ok(/for \(const seg of ENGM_TAXI_SEGS\) \{[\s\S]*?Math\.atan2\(dx, dz\), ap\.elevation \+ 0\.43, 'taxibana'\);[\s\S]*?\}\n          continue;/.test(game), 'alla taxisegment registreras som k\u00f6rbara ytor');
ok(/const ENGM_ROWS = OSLO_ENGM_COLLIDERS\.map\(\(\[lx, lz, w, d, h\]\) =>\n        \[lx \* OSLO_ENGM_MODEL_SCALE, lz \* OSLO_ENGM_MODEL_SCALE, w \* OSLO_ENGM_MODEL_SCALE, d \* OSLO_ENGM_MODEL_SCALE, h \* OSLO_ENGM_MODEL_SCALE\]\);/.test(game), 'kolliderarna skalas med modellskalan (ENGM_ROWS)');
ok(game.includes(": ap.icao === 'ENGM' ? ENGM_ROWS"), 'kolliderarkedjan v\u00e4ljer ENGM_ROWS f\u00f6r Oslo');
ok(/ap\.icao === 'EGLL' \|\| ap\.icao === 'ENGM' \|\| ap\.icao === 'EKCH'\) \? \[\] : ap\.runways/.test(game), 'geo genererar inga generiska kopplingsrectar f\u00f6r ENGM');
ok(game.includes('addTaxiSegment(0, -61, 0, -67, 7.2);'), 'anslutning till br\u00e4nsledep\u00e5n s\u00f6der om banorna finns');
ok(game.includes('fillRoundRect(0, -8, 74, 98, 2.6);'), 'apron-recten t\u00e4cker gate-omr\u00e5det (f\u00f6rl\u00e4ngd s\u00f6derut)');
ok(game.includes('serviceLocal: { fuel: { x: 0, z: -78 } }'), 'modellkonfigen har ingen garage-visual (generiskt garage anv\u00e4nds i kartdata)');

// ============================ B. Eval: modulkonstanter + kartdata ============================
let SCALE, CFG, COLS, AP;
try {
  const mStart = game.indexOf('const OSLO_ENGM_MODEL_SCALE');
  const mEnd = game.indexOf('function createOsloFallbackEnvMap');
  ok(mStart > 0 && mEnd > mStart, 'modulblocket kan slicas (konstanter f\u00f6re texturtillverkarna)');
  let mod = game.slice(mStart, mEnd).replace(/\bconst /g, 'var ');
  const sbM = { Math, console };
  vm.createContext(sbM);
  vm.runInContext(mod, sbM);
  SCALE = sbM.OSLO_ENGM_MODEL_SCALE;
  CFG = sbM.OSLO_ENGM_MODEL_CONFIG;
  COLS = sbM.OSLO_ENGM_COLLIDERS;
  ok(SCALE === 0.74, 'OSLO_ENGM_MODEL_SCALE evalas till 0.74');
  ok(CFG && CFG.icao === 'ENGM' && Array.isArray(CFG.runways) && CFG.runways.length === 2, 'modellkonfigen har ENGM med 2 banor (01L/19R, 01R/19L)');
  ok(CFG.runways.every(r => Math.abs(r.rot - Math.PI * 0.5) < 1e-9), 'b\u00e5da banorna l\u00f6per nord\u2013syd (rot \u03c0/2)');
  ok(CFG.runways.some(r => r.id === '01L/19R' && r.ox === -58) && CFG.runways.some(r => r.id === '01R/19L' && r.ox === 58), 'banorna ligger p\u00e5 ox \u00b158 i modellenheter');
  ok(Array.isArray(COLS) && COLS.length === 10, '10 kolliderare f\u00f6ljer modellen (garaget borttaget)');
  ok(!!COLS.find(r => r[0] === 0 && r[1] === -78 && r[2] === 18 && r[3] === 12), 'br\u00e4nsledep\u00e5nen \u00e4r flyttad s\u00f6der om banorna [0, -78, 18, 12]');
  ok(!COLS.some(r => r[0] === 30 && r[1] === 36) && !COLS.some(r => r[0] === -30 && r[1] === 36), 'gamla depot-/garagekolliderare vid gaterna \u00e4r borta');
  ok(CFG.serviceLocal && CFG.serviceLocal.fuel && CFG.serviceLocal.fuel.x === 0 && CFG.serviceLocal.fuel.z === -78, 'modellens tankvisual f\u00f6ljer dep\u00e5n (0, -78)');

  const aStart = game.indexOf("          id: 'oslo-gardermoen',");
  const aEnd = game.indexOf("id: 'reykjavik-keflavik'");
  const closeMatch = game.slice(aStart, aEnd).match(/\},\n        \{/);
  ok(!!closeMatch, 'kartentryn avslutas f\u00f6re n\u00e4sta flygplats');
  let entry = game.slice(aStart, aStart + closeMatch.index).trim();
  const sbA = { Math };
  vm.createContext(sbA);
  AP = vm.runInContext('({' + entry + '})', sbA);
  ok(AP.icao === 'ENGM' && AP.size === 5 && AP.rotation === 0.05, 'kartentryn evalas (ENGM, storlek 5, rotation 0.05)');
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
  ok(!inCollider(AP.x + fuel.x, AP.z + fuel.z) && !onStrip(AP.x + fuel.x, AP.z + fuel.z), 'tankzonen (0, -48.8) ligger fri fr\u00e5n kolliderare och banor');
  ok(!inCollider(AP.x + gar.x, AP.z + gar.z) && !onStrip(AP.x + gar.x, AP.z + gar.z), 'garagezonen (70, -25) ligger fri fr\u00e5n kolliderare och banor');
  // Parallellkorridorerna x \u00b145/\u00b138 och tv\u00e4rkorridorerna z -62/56/48 ska h\u00e5llas fria
  const hitsBand = (lo, hi, axis) => COLS.filter(([lx, lz]) => {
    const v = axis === 'x' ? lx : lz;
    return v + (axis === 'x' ? 0 : 0) >= lo && v <= hi || true; // ers\u00e4tts nedan
  });
  const bandFree = (lo, hi, axis) => !COLS.some(([lx, lz, w, d]) => {
    const v = axis === 'x' ? lx : lz;
    const half = (axis === 'x' ? w : d) / 2;
    return v - half < hi && v + half > lo;
  });
  ok(bandFree(-48.8, -41.2, 'x'), 'v\u00e4stra yttre parallellkorridoren (x -45) \u00e4r fri fr\u00e5n kolliderare');
  ok(bandFree(-41.8, -34.2, 'x'), 'v\u00e4stra inre parallellkorridoren (x -38) \u00e4r fri fr\u00e5n kolliderare');
  ok(bandFree(34.2, 41.8, 'x'), '\u00f6stra inre parallellkorridoren (x 38) \u00e4r fri fr\u00e5n kolliderare');
  ok(bandFree(41.2, 48.8, 'x'), '\u00f6stra yttre parallellkorridoren (x 45) \u00e4r fri fr\u00e5n kolliderare');
  ok(bandFree(-65.8, -58.2, 'z'), 's\u00f6dra tv\u00e4rkorridoren (z -62) \u00e4r fri fr\u00e5n kolliderare');
  ok(bandFree(52.2, 59.8, 'z'), 'norra tv\u00e4rkorridoren (z 56) \u00e4r fri fr\u00e5n kolliderare');
  ok(bandFree(44.2, 51.8, 'z'), 'hangarrampens korridor (z 48) \u00e4r fri fr\u00e5n kolliderare');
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
  const sliceStart = game.indexOf('const OSLO_ENGM_MODEL_SCALE');
  const aliasStr = 'const createOsloGardermoenAirport = buildOsloGardermoenAirport;';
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
  vm.runInContext('this.__build = buildOsloGardermoenAirport;', sb);
  sb.__build(group, sb.OSLO_ENGM_MODEL_CONFIG, { nightLights, windsocks, radarDishes, beacons: [], glassMaterials: [], includeAircraft: false });
  let meshes = 0; group.traverse(o => { if (o.isMesh) meshes++; });
  ok(meshes > 300, 'modellen bygger med m\u00e5nga detaljer (' + meshes + ' meshar)');
  ok(sb.ENGM_TAXI_SEGS.length > 20, 'taxin\u00e4tet fyller ENGM_TAXI_SEGS vid bygge (' + sb.ENGM_TAXI_SEGS.length + ' segment)');
  ok(nightLights.length > 5, 'glasmaterial skickas till ctx.nightLights (' + nightLights.length + ')');
  ok(windsocks.length > 0, 'vindstrutar skickas till ctx.windsocks');
  const structTagged = [];
  group.traverse(o => { if (o.userData && o.userData.struct) structTagged.push(o); });
  ok(structTagged.length > 50, 'fasta byggnader \u00e4r taggade userData.struct (' + structTagged.length + ')');
  // Med includeAircraft: true ska fler objekt byggas (uppst\u00e4llda plan ing\u00e5r i demon)
  const group2 = new THREE.Group();
  const nl2 = [], ws2 = [], rd2 = [];
  sb.__build(group2, sb.OSLO_ENGM_MODEL_CONFIG, { nightLights: nl2, windsocks: ws2, radarDishes: rd2, beacons: [], glassMaterials: [] });
  let meshes2 = 0; group2.traverse(o => { if (o.isMesh) meshes2++; });
  ok(meshes2 > meshes, 'uppst\u00e4llda plan kan sl\u00e5s p\u00e5 med includeAircraft (' + meshes + ' -> ' + meshes2 + ' meshar)');
} catch (e) {
  ok(false, 'modellen kunde inte byggas med THREE-stubbar: ' + e.message);
}

console.log(fails === 0 ? 'Alla kontroller godk\u00e4nda!' : fails + ' kontroller MISSLYCKADES!');
process.exit(fails === 0 ? 0 : 1);
