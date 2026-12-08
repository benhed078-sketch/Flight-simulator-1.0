// Kontrollerar de alternativa målningarna (covers) för belöningsplanen:
// F/A-18 "Jolly Rogers CAG" och B-2 "Blå-grå Smyg", låsta bakom den speciella ön.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// ============================ A. Statiska kontroller ============================
ok(game.includes("type === 'f18-tail-cag'"), 'CAG-stjärtdekal (f18-tail-cag) portad till F18_TEXTURES');
ok(game.includes("F18_TEXTURES.getDecal(isCAG ? 'f18-tail-cag' : 'f18-tail-std')"), 'F/A-18-stjärten växlar dekal efter målning');
ok(game.includes('Jolly Rogers'), 'CAG-målningen är VFA-103 Jolly Rogers');
ok(game.includes("color: cfg.altLivery ? 0x8a94a6 : 0xffffff"), 'B-2-skinnet får blå-grå ton vid alternativ målning');
ok(game.includes("color: cfg.altLivery ? 0x5d6a82 : 0x4b5362"), 'B-2 RAM-kanter får blå-grå ton vid alternativ målning');
ok(game.includes("function buildSuperHornet(alt = false)"), 'buildSuperHornet tar emot alt-målning');
ok(game.includes("function buildStealthBomber(alt = false)"), 'buildStealthBomber tar emot alt-målning');
ok(game.includes("buildNorthropB2Spirit({ gearDown: true, altLivery: alt })"), 'buildStealthBomber skickar altLivery till B-2-modellen');
ok(game.includes("createFA18SuperHornet(alt)"), 'buildSuperHornet skickar alt till F/A-18-modellen');
ok(game.includes("const LIVERY_UNLOCK_ISLAND = 'speciell-o';"), 'LIVERY_UNLOCK_ISLAND pekar på den speciella ön (speciell-o)');
ok(game.includes('return !!(fs && fs.state && fs.state.islandVisited);'), 'isAltLiveryUnlocked kräver att spelaren flygit till ön');
ok(game.includes("if (st === 'alt' && !isAltLiveryUnlocked())"), 'setStyle spärrar alternativ målning medan ön saknas');
ok(game.includes('🔒 Denna målning låses upp genom att flyga till en speciell ö'), 'svenskt låsmeddelande för ö-målningen');
ok(game.includes("if (planeStyles[id] === 'alt' && !isAltLiveryUnlocked()) planeStyles[id] = 'std';"), 'säkerhetsåterställning till standard i selectAircraft');
ok(game.includes("id === 4 ? buildSuperHornet(planeStyles[id] === 'alt')"), 'selectAircraft bygger F/A-18 med vald målning');
ok(game.includes("id === 5 ? buildStealthBomber(planeStyles[id] === 'alt')"), 'selectAircraft bygger B-2 med vald målning');
ok(game.includes("id === 4 ? buildSuperHornet(planeStyles[id] === 'alt') : id === 5 ? buildStealthBomber(planeStyles[id] === 'alt') : hangarLib.buildBoeing737()"), 'hangarstilen bevarar alt-målningen för id 4/5');
ok(/4: \{ std: 'Klassisk', hangar: 'US Navy Grey', alt: 'Jolly Rogers CAG' \}/.test(game), 'STYLE_NAMES[4] har alt-målning');
ok(/5: \{ std: 'Klassisk', hangar: 'USAF RAM', alt: 'Blå-grå Smyg' \}/.test(game), 'STYLE_NAMES[5] har alt-målning');
ok(/'std', 'hangar', 'alt'\]\.forEach/.test(game), 'updateStyleButtons hanterar style-alt');
ok(/<button id="style-alt" onclick="setStyle\('alt'\)"/.test(html), 'style-alt-knapp finns i HTML-menyn');
ok(game.includes("const alt = style === 'alt';"), 'getPlaneIconSVG känner igen alt-målning');
ok(game.includes("const hull = alt ? '#11151c' : hangar ? '#7c8798' : '#8d99a8';"), 'F/A-18-ikon får svart CAG-skrov');
ok(game.includes("const hull = alt ? '#5d6a82' : hangar ? '#3a414d' : '#4b5362';"), 'B-2-ikon får blå-grått skrov');

// ============================ B. Beteende: modellerna bygger med båda målningarna ============================
const sliceStart = game.indexOf('const F18_TEXTURES = {');
const sliceEnd = game.indexOf('MODELL 1: JAS 39 GRIPEN E');
ok(sliceStart > 0 && sliceEnd > sliceStart, 'belöningsplansblocket kan slicas ur block 1');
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
  class Shape { moveTo() { return this; } lineTo() { return this; } quadraticCurveTo() { return this; } bezierCurveTo() { return this; } closePath() { return this; } }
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
    clone() { const m = new Mesh(); m.position = this.position; return m; }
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
    vm.runInContext(slice + '\nthis.__F18std = buildSuperHornet(false); this.__F18alt = buildSuperHornet(true);' +
      ' this.__B2std = buildStealthBomber(false); this.__B2alt = buildStealthBomber(true);' +
      ' this.__Mats = { f18std: createFA18SuperHornet(false), f18alt: createFA18SuperHornet(true) };', sb);
    const r = sb.__Mats.f18alt.root;
    ok(sb.__F18alt.userData.id === 4 && sb.__B2alt.userData.id === 5, 'båda planen bygger med alt-målning');
    let meshes = 0; sb.__B2alt.traverse(o => { if (o.isMesh) meshes++; });
    ok(meshes > 40, 'B-2 med alt-målning innehåller detaljer (' + meshes + ' meshar)');
    // CAG-materialen ska skilja sig från standard (0x9aa3af mot 0xd5dee8)
    ok(sb.__Mats.f18alt !== sb.__Mats.f18std, 'F/A-18 bygger separata modellinstanser per målning');
  } catch (e) {
    ok(false, 'modellerna kunde inte byggas med THREE-stubbar: ' + e.message);
  }
}

// ============================ C. Låset beteende (statiskt med vm) ============================
try {
  const src = game.match(/const LIVERY_UNLOCK_ISLAND = 'speciell-o';[\s\S]*?\n    }/) [0].replace('\n    }', '\n}') +
    '\nthis.__locked = isAltLiveryUnlocked();';
  const sb2 = { console, window: {} };
  vm.createContext(sb2);
  vm.runInContext(src, sb2);
  ok(sb2.__locked === false, 'målningarna är låsta innan man besökt ön');
  vm.runInContext('window.FlightSystems = { state: { islandVisited: true } }; this.__unlocked = isAltLiveryUnlocked();', sb2);
  ok(sb2.__unlocked === true, 'målningarna låses upp efter besök på ön');
  vm.runInContext('window.FlightSystems = { state: { islandVisited: false } }; this.__relocked = isAltLiveryUnlocked();', sb2);
  ok(sb2.__relocked === false, 'målningarna förblir låsta utan ö-besök i state');
} catch (e) {
  ok(false, 'låsfunktionen kunde inte testas: ' + e.message);
}

console.log(fails === 0 ? 'Alla kontroller godkända!' : fails + ' kontroller MISSLYCKADES!');
process.exit(fails === 0 ? 0 : 1);
