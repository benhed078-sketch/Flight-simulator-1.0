// Kontrollerar det körbara garaget (öppnande portar, solida väggar) och
// den speciella ön i kartans nedre vänstra hörn med målningbelöningen.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0];
const sys = blocks[1];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// ============================ A. Den speciella ön ============================
ok(/id: 'speciell-o'/.test(game), 'ön finns i EUROPE_DATA.airports (speciell-o)');
ok(game.includes("name: 'Den Speciella Ön'"), 'ön heter Den Speciella Ön');
ok(/icao: 'SP-1'/.test(game), 'öns ICAO är SP-1');
ok(/size: 1,\n          x: -5350,\n          z: 3650/.test(game), 'ön ligger i kartans nedre vänstra hörn (-5350, 3650)');
ok(/x: -5350,[\s\S]*?flattenRadius: 42,\n          blendRadius: 78/.test(game), 'ön är liten (flattenRadius 42, lite större än garaget runt banan)');
ok(/id: 'speciell-o'[\s\S]*?runways: \[\n            \{ id: '15\/33', ox: 0, oz: 0, length: 58, width: 5\.5, rot: 0 \}\n          \]/.test(game), 'ön har exakt 1 landningsbana (15/33)');
ok(/id: 'speciell-o'[\s\S]*?hasRealFuelStation: true,\n          serviceLocal: \{ fuel: \{ x: 22, z: 16 \}, garage: \{ x: -22, z: 16 \} \}/.test(game), 'ön har tankstation och garage');
ok(game.includes('land += this.blob(x, z, -5350, 3650, 115, 105, 0.62);'), 'ön finns i terrängmasken (land-blob)');
ok(game.includes('Den Speciella Ön – liten ö i Atlantens sydvästra hörn'), 'ön är kommenterad i terrängmasken');
// Ska ligga i öppet hav: inga andra blobs nära (-5350, 3650)
ok(!/-5[0-4][0-9]0,\s*3[3-9][0-9]0,/.test(game.replace(/x: -5350,\n          z: 3650/g, '').replace(/blob\(x, z, -5350, 3650[^;]*;/g, '')), 'ingen annan landmassa ligger nära ön');

// ============================ B. Körbart garage med portar ============================
ok(game.includes('Körbart servicegarage: solida väggar/tak med öppen gavel'), 'garaget är byggt som körbar hangar (väggar/tak, öppen gavel)');
ok(/addGarageBuilding\(group, x, z, scale = 1, ap = null\)/.test(game), 'addGarageBuilding tar emot flygplatsreferens');
ok(game.includes('this.hangarDoors.push({ shutters, baseY: 3.5 * scale, rise: 7.2 * scale, open: 0, lx: x, lz: z, ap });'), 'garageportarna registreras för animering');
ok(game.includes('const back = new THREE.Mesh'), 'garagets bakvägg byggs');
ok(game.includes('const lintel = new THREE.Mesh'), 'garagets överdörras-lintel byggs');
ok(game.includes('const housing = new THREE.Mesh'), 'portarnas takhöjd (housing) byggs');
ok(game.includes('updateGarageDoors(px, pz, dt) {'), 'updateGarageDoors animerar portarna');
ok(/rec\.open = MathUtils\.clamp\(rec\.open \+ \(near \? 1 : -1\) \* dt \* 1\.6, 0, 1\);/.test(game), 'portarna glider mjukt upp/ned med easing');
ok(/col\[j\]\.b\.alive = rec\.open < 0\.55;/.test(game), 'portkollideraren dödas när porten är öppen');
ok(game.includes('airports.updateGarageDoors(S.pos.x / K, S.pos.z / K, dt);'), 'portarna uppdateras mot planets position i huvudloopen');
ok(game.includes('airports.updateGarageDoors(S.pos.x / K, S.pos.z / K, dt);') && game.match(/airports\.updateGarageDoors/g).length >= 2, 'portuppdateringen körs i både vanligt och fritt kamera-läge');
ok(game.includes('registerGarageColliders();'), 'registerGarageColliders anropas från registerWorldColliders');
ok(game.includes('const GARAGE_COLS = [];'), 'garagekolliderare samlas i GARAGE_COLS');
ok(game.includes('bRegister(b);'), 'garagekolliderare registreras i kollisionsgriden (BGRID)');
ok(game.includes('addCol(g.x, g.z + D * 0.5 - T * 0.5, W, T, H, base, false);'), 'bakväggskolliderare registreras');
ok(game.includes('addCol(g.x, g.z - D * 0.5 + 0.15 * s, 24 * s, 0.6 * s, 7 * s, base + 0.02, true);'), 'portkolliderare registreras');
ok(game.includes("const rows = ap.serviceOnly ? []"), 'servicehubben gamla solida garageblock är borttaget (garaget är nu körbart)');
ok(game.includes('this.addGarageBuilding(group, ap.serviceLocal.garage.x, ap.serviceLocal.garage.z, 1.5, ap);'), 'servicehubben använder det körbara garaget i skala 1.5');
ok(game.includes('this.hangarDoors = [];'), 'hangarDoors initieras i AirportBuilder');

// ============================ C. Beteende: updateGarageDoors med stubbar ============================
try {
  const src = game.match(/updateGarageDoors\(px, pz, dt\) \{[\s\S]*?\n      \}/)[0];
  const sb = {
    console, Math, MathUtils: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) },
    window: { __HF_GARAGE_COLS: [] }
  };
  vm.createContext(sb);
  vm.runInContext('const builder = { hangarDoors: [], ' + src.replace(/^updateGarageDoors/, 'updateGarageDoors') + ' }', sb);
  const setup = `
    const shutter = { position: { y: 0 } };
    const ap = { x: 1000, z: 2000, rotation: 0 };
    const rec = { shutters: [shutter], baseY: 3.5, rise: 7.2, open: 0, lx: -22, lz: 16, ap };
    builder.hangarDoors.push(rec);
    const colB = { alive: true };
    window.__HF_GARAGE_COLS.push({ b: colB, rec });
  `;
  vm.runInContext(setup, sb);
  // Planet långt bort: porten stängd
  vm.runInContext('builder.updateGarageDoors(1000 + 500, 2000, 0.5);', sb);
  ok(sb.window.__HF_GARAGE_COLS[0].b.alive === true, 'porten är stängd (kolliderare aktiv) när planet är långt bort');
  // Planet vid garaget: porten öppnas
  vm.runInContext('for (let i = 0; i < 40; i++) builder.updateGarageDoors(978, 2016, 0.5);', sb);
  const recNow = vm.runInContext('builder.hangarDoors[0]', sb);
  ok(recNow.open > 0.99, 'porten öppnas helt när planet står vid garaget');
  const shutterY = vm.runInContext('builder.hangarDoors[0].shutters[0].position.y', sb);
  ok(shutterY > 3.5 + 7.1, 'porten har glidit upp visuellt (y ' + shutterY.toFixed(2) + ')');
  ok(vm.runInContext('window.__HF_GARAGE_COLS[0].b.alive', sb) === false, 'portkollideraren är död när porten är öppen');
  // Planet kör iväg: porten stänger sig igen
  vm.runInContext('for (let i = 0; i < 40; i++) builder.updateGarageDoors(1000 + 500, 2000, 0.5);', sb);
  ok(vm.runInContext('window.__HF_GARAGE_COLS[0].b.alive', sb) === true, 'portkollideraren aktiveras igen när planet kört iväg');
} catch (e) {
  ok(false, 'updateGarageDoors kunde inte testas: ' + e.message);
}

// ============================ D. Belöningen (block 2) ============================
ok(sys.includes("const ISLAND_AIRPORT_ID = 'speciell-o';"), 'ISLAND_AIRPORT_ID pekar på ön i FlightSystems');
ok(sys.includes('islandVisited: false,'), 'islandVisited finns i state-defaults');
ok(sys.includes('state.islandVisited = false;'), 'islandVisited nollställs i resetStateToDefaults');
ok(sys.includes('state.islandVisited = !!saved.islandVisited;'), 'islandVisited migreras från gamla sparningar');
ok(sys.includes('islandVisited: state.islandVisited,'), 'islandVisited sparas i saveState');
ok(sys.includes("if (ap.id === ISLAND_AIRPORT_ID && !state.islandVisited) {"), 'besök på ön triggas i zonloopen');
ok(sys.includes("'🎁 Belöning upplåst: alternativa målningar! Byt stil i hangaren (K)'"), 'upplåsningstoast visas vid ön-besök');
ok(sys.includes('game-side') === false, 'ingen skräptext');
ok(/LIVERY_UNLOCK_ISLAND = 'speciell-o'/.test(game), 'block 1 låser målningarna till ön');
ok(game.includes('fs.state.islandVisited'), 'block 1 läser islandVisited från FlightSystems');

console.log(fails === 0 ? 'Alla kontroller godkända!' : fails + ' kontroller MISSLYCKADES!');
process.exit(fails === 0 ? 0 : 1);
