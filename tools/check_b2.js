// Kontrollerar B-2 Spirit-belöningen: modellport, flygmodell id 5,
// låsning bakom köpet av Paris CDG (paris-cdg) och state-migrering.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0];
const sys = blocks[1];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// ============================ A. Statiska kontroller (block 1) ============================
ok(game.includes('function buildNorthropB2Spirit'), 'buildNorthropB2Spirit portad');
ok(game.includes('function buildStealthBomber'), 'buildStealthBomber (flygmodell id 5) finns');
ok(/5:\s*\{\s*cd0:\s*\.021/.test(game), 'SPECS[5] finns');
ok(game.includes("id === 4 ? buildSuperHornet(planeStyles[id] === 'alt') : id === 5 ? buildStealthBomber(planeStyles[id] === 'alt') : buildBoeing()"), 'selectAircraft bygger B-2 Spirit för id 5');
ok(game.includes("if (id === 5 && !isB2Unlocked() && !(testMode.on && testMode.kind))"), 'selectAircraft spärrar id 5 utan Paris CDG-ägande (testläge = tillfällig tillgång)');
ok(/const B2_UNLOCK_AIRPORT = 'paris-cdg';/.test(game), 'block 1 låser mot paris-cdg');
ok(game.includes('{ 1: 6.5, 2: 5.6, 3: 16.5, 4: 9, 5: 20 }'), 'byggnadskollisions-span har id 5');
ok(game.includes('{ 1: 8, 2: 4.5, 3: 15, 4: 9, 5: 14 }'), 'byggnadskollisions-längd har id 5');
ok(/maxS = currentId === 2 \? 300 : currentId === 1 \|\| currentId === 4 \? 2000 : currentId === 5 \? 800 : 1200/.test(game), 'hastighetsmätare maxS har id 5 (800)');
ok(/const vr = \{ 1: 250, 2: 105, 3: 270, 4: 260, 5: 200 \}\[currentId\];/.test(game), 'rotationshastighet (vr) har id 5');
ok(/const ab = \(currentId === 1 \|\| currentId === 4\) && S\.throttle > \.9;/.test(game) && !/const ab = \(currentId === 1 \|\| currentId === 4 \|\| currentId === 5\)/.test(game), 'B-2 har ingen motorkraftboost (AB gäller bara Gripen & F/A-18)');
ok(/const span = currentId === 3 \? 34 : currentId === 5 \? 20 : currentId === 4 \? 9 : currentId === 1 \? 8\.4 : 11;/.test(game), 'träff-span har id 5');
ok(/\{ 1: 280, 2: 100, 3: 250, 4: 270, 5: 240 \} : \{ 1: 400, 2: 150, 3: 360, 4: 380, 5: 330 \}/.test(game), 'minLandKmh (lätt/avancerat) har id 5');
ok(/const VAPP = \{ 1: 72, 2: 33, 3: 74, 4: 68, 5: 64 \};/.test(game), 'VAPP för autoland har id 5');
ok(/const flareH = currentId === 3 \? 14 : currentId === 5 \? 12 : currentId === 1 \|\| currentId === 4 \? 9 : 5;/.test(game), 'flare-höjd för autoland har id 5');
ok(/currentId === 3 \|\| currentId === 5 \? 4 : 2/.test(game), 'explosionsskala för id 5');
ok(/\{ 1: 0x64748b, 2: 0xf8fafc, 3: 0xf1f5f9, 4: 0x8d99a8, 5: 0x2b303a \}/.test(game), 'vrakfärg har id 5');
ok(/let planeStyles = \{ 1: 'std', 2: 'std', 3: 'std', 4: 'std', 5: 'std' \};/.test(game), 'planeStyles har id 5');
ok(/5: \{ std: 'Klassisk', hangar: 'USAF RAM', alt: 'Blå-grå Smyg' \}/.test(game), 'STYLE_NAMES har id 5');
ok(game.includes('[1, 2, 3, 4, 5].forEach(n => { const b = $(\'btn\' + n);'), 'flygplans-knaphöjdpunkt täcker btn5');
ok(/<button id="btn5" onclick="selectAircraft\(5\)">/.test(html), 'btn5 finns i HTML-menyn');
ok(game.includes("if (id === 5) {\n        // Northrop B-2 Spirit"), 'getPlaneIconSVG har B-2-ikon');
ok(game.includes("5: '5 · B-2 Spirit'"), 'menynamn för id 5');
ok(game.includes("type === 'b2' ? 5 : 2"), 'GAME_BRIDGE.switchPlane mappar b2 -> id 5');
ok(game.includes("currentId === 5 ? 'b2' : null"), 'GAME_BRIDGE.currentPlaneType mappar id 5 -> b2');
ok(game.includes("id === 5 ? buildStealthBomber(planeStyles[id] === 'alt') : hangarLib.buildBoeing737()"), 'hangarstil för id 5 använder B-2-modellen');

// ============================ B. Modellen bygger med THREE-stubbar ============================
const sliceStart = game.indexOf('function buildNorthropB2Spirit');
const sliceEnd = game.indexOf('MODELL 1: JAS 39 GRIPEN E');
ok(sliceStart > 0 && sliceEnd > sliceStart, 'B2-modellblock kan slicas ur block 1');
if (sliceStart > 0 && sliceEnd > sliceStart) {
  let slice = game.slice(sliceStart, sliceEnd);
  const cut = slice.lastIndexOf('function buildStealthBomber');
  const endBuild = slice.indexOf('\n    }\n', cut);
  slice = slice.slice(0, endBuild + 7);

  class Geo {
    constructor(...p) { this.parameters = p; this.attributes = {}; }
    setAttribute(n, a) { this.attributes[n] = a; return this; }
    setIndex(i) { this.index = i; return this; }
    computeVertexNormals() { return this; }
    rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; }
  }
  class V3 {
    constructor(x, y, z) { this.x = x || 0; this.y = y || 0; this.z = z || 0; }
    clone() { return new V3(this.x, this.y, this.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; return this.multiplyScalar(1 / l); }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
  }
  class V2 { constructor(x, y) { this.x = x; this.y = y; } }
  class Shape { moveTo() { return this; } lineTo() { return this; } quadraticCurveTo() { return this; } closePath() { return this; } }
  class Obj {
    constructor() {
      this.children = []; this.userData = {}; this.visible = true; this.isMesh = false; this.name = ''; this.intensity = 0;
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; } };
      this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, setScalar(s) { this.x = this.y = this.z = s; } };
      this.quaternion = { setFromUnitVectors() {} };
    }
    add(...c) { this.children.push(...c); return this; }
    traverse(fn) { fn(this); this.children.forEach(c => c.traverse && c.traverse(fn)); }
  }
  class Mesh extends Obj {
    constructor(g, m) { super(); this.geometry = g; this.material = m; this.isMesh = true; }
  }
  class Mat { constructor(p) { Object.assign(this, p || {}); } }
  class CanvasTexture { constructor() { this.anisotropy = 0; } }
  const ctx2d = new Proxy({ canvas: {} }, { get: (t, k) => (k in t ? t[k] : () => {}) });
  const THREE = {
    Group: Obj, Mesh, Shape, Vector2: V2, Vector3: V3, PointLight: class extends Obj {},
    BufferGeometry: Geo, BufferAttribute: class { constructor(a, s) { this.array = a; this.size = s; } },
    Float32BufferAttribute: class { constructor(a, s) { this.array = a; this.size = s; } },
    LatheGeometry: Geo, CylinderGeometry: Geo, BoxGeometry: Geo, PlaneGeometry: Geo, CircleGeometry: Geo, ConeGeometry: Geo,
    SphereGeometry: Geo, TorusGeometry: Geo, ExtrudeGeometry: Geo,
    MeshStandardMaterial: Mat, MeshPhysicalMaterial: Mat, MeshBasicMaterial: Mat, CanvasTexture,
    RepeatWrapping: 1000, DoubleSide: 2, PCFSoftShadowMap: 1
  };
  const sb = { THREE, Float32Array, document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) }, Math, console };
  vm.createContext(sb);
  try {
    vm.runInContext(slice + '\nthis.__B2 = buildStealthBomber();', sb);
    const root = sb.__B2;
    ok(!!root && root.userData.id === 5, 'buildStealthBomber() bygger och sätter userData.id = 5');
    ok(root.userData.name === 'Northrop B-2 Spirit', 'namn: Northrop B-2 Spirit');
    ok(root.userData.retractable === true && !!root.userData.gearGroup, 'utfällbart landningsställ kopplat (gearGroup)');
    ok(Array.isArray(root.userData.elevons) && root.userData.elevons.length === 4, 'fyra roderade elevoner (animeras med styrning)');
    ok(root.userData.afterburner === null, 'B-2 har ingen efterbrännkammare');
    ok(root.userData.canShoot === false, 'B-2 skjuter inte');
    ok(root.userData.mass === 152600 && root.userData.maxThrust === 308000, 'flygprestanda (massa/dyckkraft) satta');
    ok(root.children.length > 0, 'modellen innehåller flygkropp');
    let meshes = 0; root.traverse(o => { if (o.isMesh) meshes++; });
    ok(meshes > 40, 'modellen innehåller detaljer (' + meshes + ' meshar)');
  } catch (e) {
    ok(false, 'B2-modellen kunde inte byggas med THREE-stubbar: ' + e.message);
  }
}

// ============================ C. Beteende (block 2 / FlightSystems) ============================
const els = {};
function makeEl(id) {
  return {
    id, textContent: '', innerHTML: '', style: {}, display: 'block', value: '', disabled: false,
    onclick: null, appendChild() {}, classList: { toggle() {}, contains() { return false; } },
    querySelectorAll() { return []; }, addEventListener() {}, dataset: {}, querySelector() { return null; },
    select() {}, getContext() { return { fillRect() {}, fillText() {} }; }
  };
}
const store = {};
const bridge = {
  getAirports: () => [
    { id: 'stockholm-arlanda', name: 'Stockholm Arlanda', shortName: 'Arlanda', x: 0, z: 0, rotation: 0, size: 4, runways: [{ length: 100, width: 7 }], gates: [], serviceLocal: { fuel: { x: 50, z: 0 }, garage: { x: -50, z: 0 } } },
    { id: 'paris-cdg', name: 'Paris Charles de Gaulle Mega Hub', shortName: 'Paris CDG', x: -1620, z: 480, rotation: 0.14, size: 5, runways: [{ length: 126, width: 8.5 }, { length: 126, width: 8.5 }, { length: 100, width: 7.5 }], gates: [], serviceLocal: { fuel: { x: 56, z: 42 }, garage: { x: -56, z: 42 } } }
  ],
  getTelemetry: () => ({ onGround: true, x: 0, z: 0, speed: 0 }),
  getHeading: () => 0, worldSize: 10000,
  currentPlaneType: () => 'cessna',
  switchPlane() {}, refuelVisual() {}, getAirRefuel: () => null, startAirRefuel: () => 'ok'
};
const sandbox = {
  console, Math, Date, JSON, Number, Object, String, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
  __HF_GAME_BRIDGE: bridge,
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }
  },
  window: {}, document: {
    createElement: () => makeEl('tmp'),
    getElementById: id => (els[id] ||= makeEl(id)),
    addEventListener() {}, body: { appendChild() {}, classList: { toggle() {}, contains() { return false; } } },
    hidden: false
  },
  addEventListener() {}, navigator: { userAgent: 'node' }, requestAnimationFrame: () => 0, performance: { now: () => Date.now() }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(sys, sandbox);

const FS = sandbox.window.FlightSystems;
const st = FS.state;
ok(!!FS, 'FlightSystems exponerad');

ok(st.fuel.b2 === 136000, 'state.fuel.b2 = 136 000 L som default');
ok(st.paint.b2 === '#ffffff', 'state.paint.b2 finns');
ok(!!st.upgrades.b2 && st.upgrades.b2.turbo === 0, 'state.upgrades.b2 finns');

// Gammal sparning utan b2-nycklar migreras
store['hf-save-v1:slot3'] = JSON.stringify({
  money: 700, planeType: 'cessna', fuel: { cessna: 50, boeing: 500, gripen: 100 },
  paint: { cessna: '#abcdef' }, upgrades: { cessna: { turbo: 2 } }, passengersFlown: 3, ownedAirports: {}
});
const switched = [];
FS.hooks.onPlaneSwitch = t => switched.push(t);
FS.selectSlot(3);
ok(st.fuel.b2 === 136000 && st.fuel.f18 === 6780, 'gammal sparning migreras: fuel.b2/fuel.f18 fylls på automatiskt');
ok(!!st.upgrades.b2 && st.paint.b2 === '#ffffff', 'gammal sparning migreras: paint/upgrades.b2 finns');

// Låst före köp
st.passengersFlown = 0; st.money = 9999999;
FS.selectPlane('b2');
ok(st.planeType !== 'b2', 'b2 är låst innan Paris CDG köps (planeType oförändrad)');

// Köp Paris CDG (3 banor: 100 000 + 3 x 50 000 = 250 000)
st.passengersFlown = 1000;
FS.buyAirport('paris-cdg');
ok(!!st.ownedAirports['paris-cdg'], 'Paris CDG kan köpas efter 1 000 resenärer');

// Upplåst efter köp
FS.selectPlane('b2');
ok(st.planeType === 'b2', 'b2 kan väljas efter att Paris CDG köpts');
ok(switched.includes('b2'), 'hooks.onPlaneSwitch anropas med b2 (-> GAME_BRIDGE.switchPlane -> selectAircraft(5))');

// F/A-18-belöningen ska fortfarande vara låst (Arlanda ej köpt)
st.planeType = 'cessna';
FS.selectPlane('f18');
ok(st.planeType !== 'f18', 'F/A-18 påverkas inte av Paris CDG-köpet (låsning per flygplats)');

console.log(fails === 0 ? '\nAlla kontroller godkända!' : `\n${fails} kontroller MISSLYCKADES!`);
process.exit(fails === 0 ? 0 : 1);
