const fs = require('fs');
const path = require('path');
const vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const sys = blocks[1];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// --- stubbar ---
const els = {};
function makeEl(id) {
  return {
    id, textContent: '', innerHTML: '', style: {}, display: 'block', value: '',
    onclick: null, _t: null, appendChild() {}, classList: { toggle() {}, contains() { return false; } },
    querySelectorAll() { return []; }, addEventListener() {}, dataset: {}, querySelector() { return null; },
    select() {}, getContext() { return { fillRect() {}, fillText() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }; }
  };
}
const store = {};
const sandbox = {
  console, Math, Date, JSON, Number, Object, String, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
  __HF_GAME_BRIDGE: {
    getAirports: () => [
      { id: 'T1', name: 'Test Flygplats 1', x: 0, z: 0, rotation: 0, size: 4, runways: [{ length: 100, width: 7 }, { length: 90, width: 7 }, { length: 80, width: 7 }], gates: [], serviceLocal: { fuel: { x: 50, z: 0 }, garage: { x: -50, z: 0 } } },
      { id: 'T2', name: 'Test Flygplats 2', x: 500, z: 500, rotation: 0, size: 1, runways: [{ length: 60, width: 5 }], gates: [], serviceLocal: { fuel: { x: 20, z: 0 }, garage: { x: -20, z: 0 } } }
    ],
    getTelemetry: () => ({ onGround: true, x: 0, z: 0, speed: 0 }),
    getHeading: () => 0,
    worldSize: () => 10000,
    currentPlaneType: () => 'cessna',
    switchPlane() {}, refuelVisual() {}, getAirRefuel: () => null, startAirRefuel: () => 'ok'
  },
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
  addEventListener() {},
  navigator: { userAgent: 'node' },
  requestAnimationFrame: () => 0,
  performance: { now: () => Date.now() },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(sys, sandbox);

const FS = sandbox.window.FlightSystems;
ok(!!FS, 'FlightSystems exponerad');
ok(typeof FS.buyAirport === 'function', 'buyAirport exponerad');
ok(typeof FS.airportPrice === 'function', 'airportPrice exponerad');

const st = FS.state;
ok(st.passengersFlown === 0, 'passengersFlown startar pa 0');
ok(Object.keys(st.ownedAirports).length === 0, 'ownedAirports startar tomt');

// Ange testflygplatser? AIRPORTS kommer fran GAME_BRIDGE i blocket. Kolla antal:
console.log('INFO antal flygplatser:', FS.airports.length, FS.airports.slice(0, 3).map(a => a.id + ':' + a.runways.length + ' banor').join(', '));
const ap = FS.airports[0];
const price = FS.airportPrice(ap);
ok(price === 100000 + 50000 * ap.runways.length, 'pris = 100 000 + 50 000 x banor (' + price + ')');

// Forhinder: for lite resenarer
FS.buyAirport(ap.id);
ok(!st.ownedAirports[ap.id], 'kop blockeras utan 1000 utflugna resenarer');

// Resenarer okade: simulera en leverans via state direkt (passengersFlown += pax logiken)
st.passengersFlown = 1000;
st.money = 300000;

// Inte inne pa flygplatsen? buyAirport kraver bara resenarer + pengar i testet via API
FS.buyAirport(ap.id);
ok(!!st.ownedAirports[ap.id], 'kop lyckas med 1000 resenarer + pengar');
ok(Math.abs(st.money - (300000 - price)) < 1e-6, 'pengar dragits (' + Math.floor(st.money) + ')');

// Redan agd
const m0 = st.money;
FS.buyAirport(ap.id);
ok(Math.abs(st.money - m0) < 1e-6, 'kop blockeras nar redan agd');

// dubbelkop lika
FS.buyAirport(ap.id);
ok(Math.abs(st.money - m0) < 1e-6, 'kop blockeras nar redan agd (igen)');

// Inkomst: 60 s = 1000
const t0 = st.money;
const own = st.ownedAirports[ap.id];
for (let i = 0; i < 60; i++) FS.update(1, { onGround: true, x: ap.center.x, z: ap.center.z, speed: 0 });
let inc60 = st.money - t0;
// laneranta = 0 (inget lan), bransle = oberoende
ok(Math.abs(inc60 - 1000) < 2, '60 s ger $1 000 inkomst (fick ' + inc60.toFixed(1) + ')');

// Cap: 20 000 per spelomgang
for (let i = 0; i < 60 * 60; i++) FS.update(1, { onGround: true, x: ap.center.x, z: ap.center.z, speed: 0 });
const incTot = st.money - t0;
ok(own.sessionPaid >= 20000 - 1, 'sessionPaid nagit cap (' + own.sessionPaid.toFixed(0) + ')');
const mCapped = st.money;
for (let i = 0; i < 600; i++) FS.update(1, { onGround: true, x: ap.center.x, z: ap.center.z, speed: 0 });
ok(Math.abs(st.money - mCapped) < 0.01, 'ingen mer inkomst efter cap');

// Spara + ladda: ownedAirports sparas, sessionPaid nollstalls vid inloggning igen
FS.selectSlot(1);
FS.state.ownedAirports = { [ap.id]: { runways: ap.runways.length, sessionPaid: 12345 } };
// spara via saveState (exponeras? den ar intern) - anvand beforeunload-kroken? anropa via selectSlot roundtrip:
// Vi sparar manuellt genom att aterstalla selectSlot-flodet: skriv direkt i store
const saved = JSON.parse(store['hf-save-v1:slot1'] || 'null');
ok(!!saved, 'slot 1 sparad av selectSlot');
FS.selectSlot(2); FS.selectSlot(1);
// efter omval: agarskapet persisteras om det sparats - skriv in det manuellt och testa load-pathen
store['hf-save-v1:slot1'] = JSON.stringify({ ...saved, passengersFlown: 1500, ownedAirports: { [ap.id]: ap.runways.length } });
FS.selectSlot(1);
ok(st.passengersFlown === 1500, 'passengersFlown laddas (1500)');
ok(!!st.ownedAirports[ap.id] && st.ownedAirports[ap.id].runways === ap.runways.length, 'ownedAirports laddas');
ok(st.ownedAirports[ap.id].sessionPaid === 0, 'sessionPaid nollstalls vid inloggning (ny spelomgang)');

// Ny spelomgang nollar allt
FS.selectSlot(3); // tom profil
ok(st.passengersFlown === 0 && Object.keys(st.ownedAirports).length === 0, 'ny profil nollar agarskap och resenarer');

console.log(fails ? '\n' + fails + ' FEL' : '\nALLT OK');
process.exit(fails ? 1 : 0);
