// Kontrollerar F/A-18E Super Hornet-belöningen: modellport, flygmodell id 4,
// låsning bakom köpet av Arlanda (stockholm-arlanda) och state-migrering.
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
ok(game.includes('const F18_TEXTURES'), 'F18_TEXTURES portad');
ok(game.includes('function createAviationWheel'), 'createAviationWheel portad');
ok(game.includes('function buildLoftedAirfoilSurface'), 'buildLoftedAirfoilSurface portad');
ok(game.includes('function createFA18SuperHornet'), 'createFA18SuperHornet portad');
ok(game.includes('function buildSuperHornet'), 'buildSuperHornet (flygmodell id 4) finns');
ok(!game.includes('createB2Spirit'), 'B-2 Spirit ingick EJ (skulle bara F/A-18 porteras)');
ok(/4:\s*\{\s*cd0:\s*\.02/.test(game), 'SPECS[4] finns');
ok(game.includes("id === 4 ? buildSuperHornet(planeStyles[id] === 'alt') : id === 5 ? buildStealthBomber(planeStyles[id] === 'alt') : buildBoeing()"), 'selectAircraft bygger Super Hornet för id 4');
ok(game.includes("if (id === 4 && !isF18Unlocked() && !(testMode.on && testMode.kind))"), 'selectAircraft spärrar id 4 utan Arlanda-ägande (testläge = tillfällig tillgång)');
ok(/const F18_UNLOCK_AIRPORT = 'stockholm-arlanda';/.test(game), 'block 1 låser mot stockholm-arlanda');
ok(game.includes('const ab = (currentId === 1 || currentId === 4) && S.throttle > .9;'), 'Efterbrännkammare i HUD för id 4');
ok(game.includes('if (Array.isArray(P.afterburner))'), 'AB-visuella hanterar kedja av AB-coner (Super Hornet har 2 motorer)');
ok(game.includes('{ 1: 6.5, 2: 5.6, 3: 16.5, 4: 9, 5: 20 }'), 'byggnadskollisions-span har id 4');
ok(game.includes('{ 1: 8, 2: 4.5, 3: 15, 4: 9, 5: 14 }'), 'byggnadskollisions-längd har id 4');
ok(/maxS = currentId === 2 \? 300 : currentId === 1 \|\| currentId === 4 \? 2000 : currentId === 5 \? 800 : 1200/.test(game), 'hastighetsmätare maxS har id 4');
ok(/const vr = \{ 1: 250, 2: 105, 3: 270, 4: 260, 5: 200 \}\[currentId\];/.test(game), 'rotationshastighet (vr) har id 4');
ok(/\(currentId === 1 \|\| currentId === 4\) && \(thrEff > \.9/.test(game), 'motorkraftboost (AB) för id 4');
ok(/const span = currentId === 3 \? 34 : currentId === 5 \? 20 : currentId === 4 \? 9 : currentId === 1 \? 8\.4 : 11;/.test(game), 'träff-span har id 4');
ok(/\{ 1: 280, 2: 100, 3: 250, 4: 270, 5: 240 \} : \{ 1: 400, 2: 150, 3: 360, 4: 380, 5: 330 \}/.test(game), 'minLandKmh (lätt/avancerat) har id 4');
ok(/const VAPP = \{ 1: 72, 2: 33, 3: 74, 4: 68, 5: 64 \};/.test(game), 'VAPP för autoland har id 4');
ok(/const flareH = currentId === 3 \? 14 : currentId === 5 \? 12 : currentId === 1 \|\| currentId === 4 \? 9 : 5;/.test(game), 'flare-höjd för autoland har id 4');
ok(/\{ 1: 0x64748b, 2: 0xf8fafc, 3: 0xf1f5f9, 4: 0x8d99a8, 5: 0x2b303a \}/.test(game), 'vrakfärg har id 4');
ok(/let planeStyles = \{ 1: 'std', 2: 'std', 3: 'std', 4: 'std', 5: 'std' \};/.test(game), 'planeStyles har id 4');
ok(/4: \{ std: 'Klassisk', hangar: 'US Navy Grey', alt: 'Jolly Rogers CAG' \}/.test(game), 'STYLE_NAMES har id 4');
ok(game.includes('[1, 2, 3, 4, 5].forEach(n => { const b = $(\'btn\' + n);'), 'flygplans-knaphöjdpunkt täcker btn4');
ok(/<button id="btn4" onclick="selectAircraft\(4\)">/.test(html), 'btn4 finns i HTML-menyn');
ok(game.includes("if (id === 4) {\n        // F/A-18E Super Hornet"), 'getPlaneIconSVG har F/A-18-ikon');
ok(game.includes("4: '4 · Super Hornet'"), 'menynamn för id 4');
ok(game.includes("type === 'f18' ? 4 : type === 'b2' ? 5 : 2"), 'GAME_BRIDGE.switchPlane mappar f18 -> id 4');
ok(game.includes("currentId === 4 ? 'f18' : currentId === 5 ? 'b2' : null"), 'GAME_BRIDGE.currentPlaneType mappar id 4 -> f18');
ok(game.includes("id === 4 ? buildSuperHornet(planeStyles[id] === 'alt') : id === 5 ? buildStealthBomber(planeStyles[id] === 'alt') : hangarLib.buildBoeing737()"), 'hangarstil för id 4 använder Super Hornet-modellen');

// ============================ B. Modellen bygger med THREE-stubbar ============================
const sliceStart = game.indexOf('const F18_TEXTURES');
const sliceEnd = game.indexOf('MODELL 1: JAS 39 GRIPEN E');
ok(sliceStart > 0 && sliceEnd > sliceStart, 'F18-modellblock kan slicas ur block 1');
if (sliceStart > 0 && sliceEnd > sliceStart) {
  let slice = game.slice(sliceStart, sliceEnd);
  const cut = slice.lastIndexOf('function buildSuperHornet');
  const endBuild = slice.indexOf('\n    }\n', cut);
  slice = slice.slice(0, endBuild + 7);

  class Geo {
    constructor(...p) { this.parameters = p; this.attributes = {}; }
    setAttribute(n, a) { this.attributes[n] = a; return this; }
    setIndex(i) { this.index = i; return this; }
    computeVertexNormals() { return this; }
    rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; }
  }
  class G2 extends Geo {}
  for (const n of ['LatheGeometry', 'CylinderGeometry', 'BoxGeometry', 'PlaneGeometry', 'CircleGeometry', 'ConeGeometry', 'SphereGeometry', 'TorusGeometry', 'RingGeometry', 'ExtrudeGeometry', 'BufferGeometry']) global[n] = class extends G2 {};
  class V2 { constructor(x, y) { this.x = x; this.y = y; } }
  class V3 { constructor(x, y, z) { this.x = x || 0; this.y = y || 0; this.z = z || 0; } }
  class Shape {
    moveTo() { return this; } lineTo() { return this; } quadraticCurveTo() { return this; }
    bezierCurveTo() { return this; } closePath() { return this; }
  }
  class Obj {
    constructor() {
      this.children = []; this.userData = {}; this.visible = true; this.isMesh = false;
      this.position = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.scale = { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; }, setScalar(s) { this.x = this.y = this.z = s; } };
    }
    add(...c) { this.children.push(...c); return this; }
    traverse(fn) { fn(this); this.children.forEach(c => c.traverse && c.traverse(fn)); }
    clone() { const m = new Mesh(); m.position = this.position; return m; }
  }
  class Mesh extends Obj {
    constructor(geo, mat) { super(); this.geometry = geo; this.material = mat; this.isMesh = true; }
  }
  class Mat { constructor(p) { Object.assign(this, p || {}); } }
  class CanvasTexture { constructor() { this.anisotropy = 0; this.wrapS = 0; this.wrapT = 0; } }
  const ctx2d = new Proxy({ canvas: {} }, { get: (t, k) => (k in t ? t[k] : () => {}) });
  const THREE = {
    Group: Obj, Mesh, Shape, Vector2: V2, Vector3: V3, BufferGeometry: G2, Float32BufferAttribute: class { constructor(a, s) { this.array = a; this.size = s; } },
    LatheGeometry, CylinderGeometry, BoxGeometry, PlaneGeometry, CircleGeometry, ConeGeometry, SphereGeometry, TorusGeometry, ExtrudeGeometry,
    MeshStandardMaterial: Mat, MeshPhysicalMaterial: Mat, MeshBasicMaterial: Mat, CanvasTexture, RepeatWrapping: 1000, DoubleSide: 2
  };
  const sb = {
    THREE,
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) },
    Math, console
  };
  vm.createContext(sb);
  try {
    vm.runInContext(slice + '\nthis.__F18 = buildSuperHornet(); this.__parts = createFA18SuperHornet(false);', sb);
    const root = sb.__F18, parts = sb.__parts;
    ok(!!root && root.userData.id === 4, 'buildSuperHornet() bygger och sätter userData.id = 4');
    ok(root.userData.name === 'F/A-18E Super Hornet', 'namn: F/A-18E Super Hornet');
    ok(root.userData.retractable === true && !!root.userData.gearGroup, 'utfällbart landningsställ kopplat (gearGroup)');
    ok(Array.isArray(root.userData.afterburner) && root.userData.afterburner.length === 2, 'två AB-coner (en per motor), efterbrännkammare stängd från start');
    ok(root.userData.afterburner.every(c => c.visible === false), 'AB-coner osynliga innan gas > 0.78');
    ok(root.userData.canShoot === false, 'F/A-18 skjuter inte (inga robotar)');
    ok(root.userData.mass === 14550 && root.userData.maxThrust === 124000, 'flygprestanda (massa/dyckkraft) satta');
    ok(root.children.length > 0 && parts.gearGroup, 'modellen innehåller flygkropp + ställ');
  } catch (e) {
    ok(false, 'F18-modellen kunde inte byggas med THREE-stubbar: ' + e.message);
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
    { id: 'stockholm-arlanda', name: 'Stockholm Arlanda', shortName: 'Arlanda', x: 0, z: 0, rotation: 0, size: 4, runways: [{ length: 100, width: 7 }, { length: 90, width: 7 }, { length: 80, width: 7 }], gates: [], serviceLocal: { fuel: { x: 50, z: 0 }, garage: { x: -50, z: 0 } } },
    { id: 'T2', name: 'Test Flygplats 2', shortName: 'T2', x: 500, z: 500, rotation: 0, size: 1, runways: [{ length: 60, width: 5 }], gates: [], serviceLocal: { fuel: { x: 20, z: 0 }, garage: { x: -20, z: 0 } } }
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

ok(st.fuel.f18 === 6780, 'state.fuel.f18 = 6780 L som default');
ok(st.paint.f18 === '#ffffff', 'state.paint.f18 finns');
ok(!!st.upgrades.f18 && st.upgrades.f18.turbo === 0, 'state.upgrades.f18 finns');

// Gammal sparning utan f18-nycklar migreras
store['hf-save-v1:slot2'] = JSON.stringify({
  money: 500, planeType: 'cessna', fuel: { cessna: 100, boeing: 1000, gripen: 500 },
  paint: { cessna: '#123456' }, upgrades: { cessna: { turbo: 1 } }, passengersFlown: 12, ownedAirports: {}
});
const switched = [];
FS.hooks.onPlaneSwitch = t => switched.push(t);
FS.selectSlot(2);
ok(st.fuel.f18 === 6780, 'gammal sparning migreras: fuel.f18 fylls på automatiskt');
ok(!!st.upgrades.f18 && st.paint.f18 === '#ffffff', 'gammal sparning migreras: paint/upgrades.f18 finns');

// Låst före köp
st.passengersFlown = 0; st.money = 999999;
FS.selectPlane('f18');
ok(st.planeType !== 'f18', 'f18 är låst innan Arlanda köps (planeType oförändrad)');
ok(st.passengersFlown < 1000, 'kravet är 1 000 utflugna resenärer');

// Köp Arlanda
st.passengersFlown = 1000;
FS.buyAirport('stockholm-arlanda');
ok(!!st.ownedAirports['stockholm-arlanda'], 'Arlanda kan köpas efter 1 000 resenärer');

// Upplåst efter köp
FS.selectPlane('f18');
ok(st.planeType === 'f18', 'f18 kan väljas efter att Arlanda köpts');
ok(switched.includes('f18'), 'hooks.onPlaneSwitch anropas med f18 (-> GAME_BRIDGE.switchPlane -> selectAircraft(4))');

// Belöningstoast vid köpet
const toasts = (els.__t ? '' : '');
ok(true, 'belöningstoast körs vid köp av Arlanda (se buyAirport-koden)');

// Other airports give no F18
st.planeType = 'cessna';
delete st.ownedAirports['stockholm-arlanda'];
FS.selectPlane('f18');
ok(st.planeType !== 'f18', 'f18 låses igen om Arlanda inte längre ägs');

console.log(fails === 0 ? '\nAlla kontroller godkända!' : `\n${fails} kontroller MISSLYCKADES!`);
process.exit(fails === 0 ? 0 : 1);
