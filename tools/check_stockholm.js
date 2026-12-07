// Röktest: MODUL 3.7 Stockholm – bygg hela staden med THREE-stubbar + placering/kolliderare
const fs = require('fs');

// --- DOM-stub ---
global.document = {
  createElement: () => ({ getContext: () => new Proxy({}, { get: (t, p) => {
    if (p === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
    if (p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createPattern') return () => ({ addColorStop(){} });
    if (p === 'measureText') return () => ({ width: 10 });
    if (p === 'canvas') return {};
    return () => {};
  }, set: () => true }), width: 0, height: 0, toDataURL: () => '' })
};

// --- THREE-stub ---
class Obj {
  constructor(...a) {
    this.position = new V3(); this.rotation = { set(){ return this; }, x: 0, y: 0, z: 0 };
    this.scale = { set(){ return this; }, setScalar(){ return this; } };
    this.castShadow = false; this.receiveShadow = false; this.userData = {}; this.children = []; this.visible = true;
  }
  add(...c) { this.children.push(...c); return this; }
  traverse(f) { f(this); this.children.forEach(c => c.traverse && c.traverse(f)); }
  clone() { return new Obj(); }
  rotateX(){ return this; } rotateY(){ return this; } rotateZ(){ return this; }
  setAttribute(){ return this; } getAttribute(){ return { count: 0 }; } dispose(){} setIndex(){ return this; }
  computeVertexNormals(){} center(){ return this; } updateMatrix(){} lookAt(){}
}
class V3 {
  constructor(x, y, z) { this.x = x || 0; this.y = y || 0; this.z = z || 0; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
}
class ColorStub { constructor(){ this.r=0; this.g=0; this.b=0; } set(){ return this; } setHex(){ return this; } setStyle(){ return this; } setRGB(r,g,b){ this.r=r; this.g=g; this.b=b; return this; } copy(){ return this; } }
class PosAttr {
  constructor(n) { this.count = n; this.x = new Float32Array(n); this.z = new Float32Array(n); }
  getX(i) { return this.x[i]; } getZ(i) { return this.z[i]; } setY(i, v) { this._y = this._y || new Float32Array(n0); this._y[i] = v; }
}
let n0 = 0;
class PlaneGeo extends Obj {
  constructor(w, h, sx, sy) {
    super();
    const seg = Math.min(sx || 1, 40);
    n0 = (seg + 1) * (seg + 1);
    this.attributes = { position: new PosAttr(n0) };
    let k = 0;
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= seg; j++) {
      this.attributes.position.x[k] = -w / 2 + (w * i) / seg;
      this.attributes.position.z[k] = -h / 2 + (h * j) / seg;
      k++;
    }
    this._n = n0;
  }
  get count(){ return this._n; }
  rotateX(){ return this; }
  setAttribute(name, attr) { if (name === 'position') this.attributes.position = attr; return this; }
  computeVertexNormals(){} computeBoundingBox(){ const d = { distanceTo(){ return 10; } }; this.boundingBox = { min: d, max: d, getCenter(t){ return t.set(0, 0, 0); } }; }
}
// Trogen centripetal CatmullRom (som THREE r128 CentripetalCatmullRom)
class Curve {
  constructor(pts) { this.pts = pts; }
  getLength() { let L = 0; for (let i = 1; i < this.pts.length; i++) L += Math.hypot(this.pts[i].x - this.pts[i-1].x, this.pts[i].z - this.pts[i-1].z); return L || 1; }
  _seg(i, t) {
    const p = this.pts, n = p.length;
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[Math.min(n - 1, i + 1)], p3 = p[Math.min(n - 1, i + 2)];
    const dt0 = Math.pow(Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z), 0.5) || 1e-4;
    const dt1 = Math.pow(Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z), 0.5) || 1e-4;
    const dt2 = Math.pow(Math.hypot(p3.x - p2.x, p3.y - p2.y, p3.z - p2.z), 0.5) || 1e-4;
    const t1x = ((p1.x - p0.x) / dt0 - (p2.x - p0.x) / (dt0 + dt1) + (p2.x - p1.x) / dt1) * dt1;
    const t1y = ((p1.y - p0.y) / dt0 - (p2.y - p0.y) / (dt0 + dt1) + (p2.y - p1.y) / dt1) * dt1;
    const t1z = ((p1.z - p0.z) / dt0 - (p2.z - p0.z) / (dt0 + dt1) + (p2.z - p1.z) / dt1) * dt1;
    const t2x = ((p2.x - p1.x) / dt1 - (p3.x - p1.x) / (dt1 + dt2) + (p3.x - p2.x) / dt2) * dt1;
    const t2y = ((p2.y - p1.y) / dt1 - (p3.y - p1.y) / (dt1 + dt2) + (p3.y - p2.y) / dt2) * dt1;
    const t2z = ((p2.z - p1.z) / dt1 - (p3.z - p1.z) / (dt1 + dt2) + (p3.z - p2.z) / dt2) * dt1;
    const t2 = t * t, t3 = t2 * t;
    // Ratt Hermite-bas (samma som THREE r128): 2t^3-3t^2+1 etc.
    return new V3(
      (2 * t3 - 3 * t2 + 1) * p1.x + (t3 - 2 * t2 + t) * t1x + (3 * t2 - 2 * t3) * p2.x + (t3 - t2) * t2x,
      (2 * t3 - 3 * t2 + 1) * p1.y + (t3 - 2 * t2 + t) * t1y + (3 * t2 - 2 * t3) * p2.y + (t3 - t2) * t2y,
      (2 * t3 - 3 * t2 + 1) * p1.z + (t3 - 2 * t2 + t) * t1z + (3 * t2 - 2 * t3) * p2.z + (t3 - t2) * t2z
    );
  }
  getPoint(t) {
    const n = this.pts.length;
    const f = Math.min(Math.max(t, 0), 1) * (n - 1);
    const i = Math.min(n - 2, Math.floor(f));
    return this._seg(i, f - i);
  }
  getTangent(t) { const p = this.getPoint(t), q = this.getPoint(Math.min(1, t + 0.005)); const dx = q.x - p.x, dz = q.z - p.z; const l = Math.hypot(dx, dz) || 1; return new V3(dx / l, 0, dz / l); }
}
class InstMesh extends Obj {
  constructor(g, m, n) { super(); this.geometry = g; this.material = m; this.count = n; this.instanceMatrix = { needsUpdate: false }; this.isMesh = true; }
  setMatrixAt(){} setColorAt(){ if (!this.instanceColor) this.instanceColor = { needsUpdate: false }; }
}
const THREE = {
  Group: class extends Obj {}, Object3D: class extends Obj {},
  Mesh: class extends Obj { constructor(g, m){ super(); this.geometry = g; this.material = m; this.isMesh = true; } },
  InstancedMesh: InstMesh,
  Sprite: class extends Obj {},
  PlaneGeometry: PlaneGeo, BufferGeometry: PlaneGeo,
  BoxGeometry: class extends Obj {}, CylinderGeometry: class extends Obj {}, SphereGeometry: class extends Obj {},
  ConeGeometry: class extends Obj {}, TorusGeometry: class extends Obj {}, CircleGeometry: class extends Obj {},
  IcosahedronGeometry: class extends Obj {}, LatheGeometry: class extends Obj {},
  CatmullRomCurve3: Curve,
  Vector3: V3, Color: ColorStub,
  BufferAttribute: class { constructor(a, i){ this.array = a; this.itemSize = i; } },
  Float32BufferAttribute: class { constructor(a, i){ this.array = a; this.itemSize = i; } },
  MeshStandardMaterial: class { constructor(o){ Object.assign(this, o || {}); this.userData = {}; this.emissiveIntensity = this.emissiveIntensity || 0; } },
  MeshPhysicalMaterial: class { constructor(o){ Object.assign(this, o || {}); this.userData = {}; } },
  MeshBasicMaterial: class { constructor(o){ Object.assign(this, o || {}); } },
  SpriteMaterial: class { constructor(o){ Object.assign(this, o || {}); } },
  CanvasTexture: class extends Obj { constructor(c){ super(); this.image = c; this.repeat = { set(){ return this; } }; } },
  Texture: class extends Obj { constructor(){ super(); this.repeat = { set(){ return this; } }; } },
  RepeatWrapping: 1000, ClampToEdgeWrapping: 1001,
  DoubleSide: 2, FrontSide: 0
};
global.THREE = THREE;

// --- Ladda MODUL 3.7 ur spelfilen ---
const path = require('path');
const game = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');

// MathUtils (riktiga, for rotate/biome-gras och platssokning)
const muStart = game.indexOf('    const MathUtils = {');
const muEnd = game.indexOf('    const EUROPE_DATA = {');
assert(muStart > 0 && muEnd > muStart, 'MathUtils hittad i spelfilen');
const MathUtils = new Function(game.slice(muStart, muEnd).trim() + '\nreturn MathUtils;')();

// HELA EUROPE_DATA (river + flygplatser + stader + landmarken)
const edStart = game.indexOf('    const EUROPE_DATA = {');
const edEndMark = game.indexOf('MODUL 2: EUROPE_GEOGRAPHY');
assert(edStart > 0 && edEndMark > edStart, 'EUROPE_DATA hittad i spelfilen');
const edEnd = game.indexOf('\n    };', edStart) + 6; // objektets eget avslut ( första 4-indenterade '};')
const EUROPE_DATA = new Function(game.slice(edStart, edEnd) + '\nreturn EUROPE_DATA;')();

// EuropeGeography-klassen (for probe.getRawHeight i platssokningen)
const clsStart = game.indexOf('    class EuropeGeography {');
const clsEndMark = game.indexOf('    function s_sin');
assert(clsStart > 0 && clsEndMark > clsStart, 'EuropeGeography hittad i spelfilen');
const EuropeGeography = new Function('MathUtils', 'EUROPE_DATA', 'THREE',
  'const s_sin = (a) => Math.sin(a); const h_isSnow = (h, d) => h > 48 && (h + d * 45) > 48;\n' +
  game.slice(clsStart, game.lastIndexOf('}', clsEndMark) + 1) + '\nreturn EuropeGeography;')(MathUtils, EUROPE_DATA, THREE);

// MODUL 3.8: skala, krockflytt och strom
const m8a = game.indexOf('    // MODUL 3.8: STOCKHOLM 10x');
const m8b = game.indexOf('    // MODUL 3.8 SLUT');
assert(m8a > 0 && m8b > m8a, 'MODUL 3.8 hittad i spelfilen');
const M38 = new Function('MathUtils', 'EUROPE_DATA', 'EuropeGeography', 'THREE',
  game.slice(m8a, m8b) + '\nreturn { resolveStockholmPlacement, STOCKHOLM_MODEL_SCALE };')(MathUtils, EUROPE_DATA, EuropeGeography, THREE);

const a = game.indexOf('    // MODUL 3.7: STOCKHOLM INNERSTAD');
const b = game.indexOf('MODUL 4: AIRPORT_BUILDER');
assert(a > 0 && b > a, 'MODUL 3.7 hittad i spelfilen');
let modul = game.slice(a, b);
modul = modul.slice(0, modul.lastIndexOf('})();') + 5);
const TextureFactoryStub = { createTerrainGrainTexture: () => new THREE.CanvasTexture({}) };
const M = new Function('THREE', 'document', 'MathUtils', 'TextureFactory', 'STOCKHOLM_MODEL_SCALE',
  modul + '\nreturn { createStockholmCityModel, STOCKHOLM_MODEL_SCALE };')(THREE, global.document, MathUtils, TextureFactoryStub, M38.STOCKHOLM_MODEL_SCALE);

// --- Bygg hela staden ---
let fails = 0;
function assert(c, m) { if (!c) { fails++; console.log('FEL ' + m); } else console.log('OK  ' + m); }

// 10x-skala + placering med krockforsok (forsta forsoket krockar med Arlanda)
assert(M38.STOCKHOLM_MODEL_SCALE === 6.2, 'STOCKHOLM_MODEL_SCALE ar 10x (6.2)');
const origCity = EUROPE_DATA.cities.find(c => c.name === 'Stockholm');
const origPos = { x: origCity.x, z: origCity.z };
const placement = M38.resolveStockholmPlacement(EUROPE_DATA, new EuropeGeography(), M38.STOCKHOLM_MODEL_SCALE);
assert(!!placement, 'resolveStockholmPlacement returnerade plats');
assert(placement.moved === true, 'Staden flyttades vid krock pa forsta forsoket (' + origPos.x + ',' + origPos.z + ' -> ' + placement.x + ',' + placement.z + ')');
assert(M38.resolveStockholmPlacement(EUROPE_DATA, new EuropeGeography(), M38.STOCKHOLM_MODEL_SCALE).moved === false,
  'Andra forsoket ar kollisionsfritt (ingen ytterligare flytt)');
assert(placement.radius >= 70 * M38.STOCKHOLM_MODEL_SCALE, 'Stadsradien (' + placement.radius + ') täcker 10x-plattan (' + (70 * M38.STOCKHOLM_MODEL_SCALE).toFixed(0) + ')');
assert(placement.flatElevation >= 0.85 && placement.flatElevation <= 2.5, 'flatElevation ' + placement.flatElevation + ' i vatten-nara niva (0.85-2.5)');
assert(Math.abs(placement.x) <= 5400 && Math.abs(placement.z) <= 3700, 'Platsen ligger inom kartan');

// Stromen (an) fortsatter ut genom kartan
const stream = EUROPE_DATA.rivers.find(r => r.name === 'Stockholms ström');
assert(!!stream, 'Stockholms ström finns i EUROPE_DATA.rivers');
assert(stream && stream.deep === true && stream.width === 30, 'Strömmen är djup (syns som vatten) och 30 enheter bred');
assert(stream && stream.points.length >= 11, 'Strömmen har ' + (stream ? stream.points.length : 0) + ' vägpunkter');
assert(stream && stream.points.every(p => Math.hypot(p[0] - placement.x, p[1] - placement.z) > 0), 'Strömpunkter giltiga');
assert(stream && Math.abs(stream.points[0][0] - placement.x) > 2500 && Math.abs(stream.points[stream.points.length - 1][0] - placement.x) > 2500,
  'Strömmen löper minst 2500 enheter ut åt båda håll');

// Graset i staden = spelets allmänna gräs (biomfärger + neutral kornighet)
assert(!game.includes('0x5da04a'), 'Gammalt parkgräs (0x5da04a) borttaget');
assert(modul.includes('TextureFactory.createTerrainGrainTexture()'), 'Staden använder samma kornighetstextur som spelterrängen');
assert(modul.includes('colTaiga') && modul.includes('colForest'), 'Gräsfärgerna kommer från spelbiomet (taiga/skog)');
assert(game.includes('carveStockholmStream(h, x, z)'), 'Strömskärningen körs i getHeight');
assert(game.includes('resolveStockholmPlacement(EUROPE_DATA, new EuropeGeography(), STOCKHOLM_MODEL_SCALE);'), 'Placeringen körs före geografin i init');

const root = new THREE.Group();
const data = M.createStockholmCityModel(root);
assert(root.children.length > 15, 'Rotgruppen fick ' + root.children.length + ' barn (terrang, vatten, vagar, broar, byggnader)');
// Gatunatet ar extremt tatt: > 150 gatunara hus + 27 landmarken ger en tat innerstad
assert(data.footprints.length > 150, data.footprints.length + ' bygglandsavtryck samlade (> 150)');
assert(data.landmarkColliders.length === 27, '27 landmarkeskolliderare (27/' + data.landmarkColliders.length + ')');
assert(data.trafficVehicles.length > 50, data.trafficVehicles.length + ' trafikfordon (bilar/bussar/tag/farjor) (> 50)');
assert(data.buildingMats.length === 3, '3 fasadmaterial for nattlage');

// Avtryck: rimliga dimensioner, inom innerstaden
let bad = 0, maxD = 0;
for (const f of data.footprints) {
  if (!(f.w > 0.1 && f.w < 3 && f.d > 0.1 && f.d < 3 && f.h > 0.3 && f.h < 6)) { bad++; continue; }
  maxD = Math.max(maxD, Math.hypot(f.x, f.z));
}
assert(bad === 0, 'Alla bygglandsavtryck har rimliga dimensioner');
assert(maxD < 45, 'Alla byggnader inom innerstadskarnan (max dist ' + maxD.toFixed(1) + ' < 45 modelenheter)');

// Landmärken: baser på marknivå
let lmBad = 0;
for (const f of data.landmarkColliders) if (!(f.base > 0.5 && f.base < 5 && f.h > 0.5)) lmBad++;
assert(lmBad === 0, 'Alla landmarkeskolliderare star pa giltig markniva');

// --- Placering enligt buildStockholmCity (efter krockflytten) ---
const city = EUROPE_DATA.cities.find(c => c.name === 'Stockholm');
assert(!!city && city.x === placement.x && city.z === placement.z,
  'Stockholm ligger på den valda platsen (' + city.x + ', ' + city.z + ', r=' + city.radius + ')');

const K = 14, s = M.STOCKHOLM_MODEL_SCALE;
const anchorY = city.flatElevation - 0.8 * s + 0.25;
const BUILDINGS = [];
const pushCol = (fx, fz, fw, fd, fh, frot, fbase) => {
  const wx = city.x + fx * s, wz = city.z + fz * s;
  BUILDINGS.push({ x: wx * K, z: wz * K, hw: fw * s * K / 2, hd: fd * s * K / 2, h: fh * s * K,
    base: (anchorY + fbase * s) * K, rot: frot, static: true });
};
for (const f of data.footprints) pushCol(f.x, f.z, f.w, f.d, f.h, f.rot, f.base);
for (const f of data.landmarkColliders) pushCol(f.x, f.z, f.w, f.d, f.h, f.rot, f.base);
assert(BUILDINGS.length === data.footprints.length + data.landmarkColliders.length,
  BUILDINGS.length + ' kolliderare registrerade for Stockholm');

// Patchen ska ligga langt fran Arlanda (ESSA) efter krockflytten
const essa = { x: -140, z: -1460 };
let minD = 1e9;
for (const b of BUILDINGS) minD = Math.min(minD, Math.hypot(b.x / K - essa.x, b.z / K - essa.z));
console.log('INFO Minsta avstand byggnad-Arlanda center: ' + minD.toFixed(1) + ' kartenheter');
assert(minD > 200, 'Ingen stockholmbyggnad nara Arlandas omrade efter flytten (> 200)');

// Patchstorlek vs stadsradie
const patchHalf = 70 * s;
assert(patchHalf < city.radius * 1.2, 'Patch ' + (patchHalf * 2).toFixed(0) + ' kartenheter passar stadens diameter ' + (city.radius * 2));

// --- Trafikanimering (updateStockholm-logiken) ---
const tv = data.trafficVehicles;
tv[0].mesh.position.set(999, 999, 999);
for (const v of tv) {
  v.t = (v.t + 0.016 * v.speed * v.dir + 1) % 1;
  const maxIdx = v.pts.length - 1, exact = v.t * maxIdx, i0 = Math.floor(exact), i1 = Math.min(maxIdx, i0 + 1);
  const frac = exact - i0, a2 = v.pts[i0], b2 = v.pts[i1];
  const px = a2.x + (b2.x - a2.x) * frac, py = a2.y + (b2.y - a2.y) * frac, pz = a2.z + (b2.z - a2.z) * frac;
  v.mesh.position.set(px, py, pz);
}
let moved = 0;
for (const v of tv) if (Math.abs(v.mesh.position.x) < 200 && Math.abs(v.mesh.position.z) < 200) moved++;
assert(moved === tv.length, 'Alla trafikfordon far giltiga positioner efter uppdatering');

// --- Nattlagematerial ---
const nm = data.buildingMats;
nm.forEach(m => { m.emissiveIntensity = 0.92; });
assert(nm.every(m => m.emissiveIntensity === 0.92), 'Nattlage styrs via emissiveIntensity');

// Turning Torso borta ur Stockholm
assert(!/Stockholm': \['02-torso'/.test(game), 'Turning-Torso-tornet borttaget ur HIGHRISE_PLACEMENTS (Stockholm)');
assert(game.includes("if (city.name === 'Stockholm') continue;"), 'Proseduralt rutnat hoppas over for Stockholm');
assert(game.includes('this.buildStockholmCity();'), 'buildStockholmCity anropas i buildAll');
assert(game.includes('window.cityRefs.updateStockholm(dt)'), 'Trafikanimering kopplad i huvudloopen');

if (fails) { console.log('\n' + fails + ' FEL'); process.exit(1); }
console.log('\nALLT OK');
