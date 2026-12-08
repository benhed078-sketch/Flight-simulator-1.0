// Kontrollerar drönarbelöningen: varje drönare som skjuts ned med Gripen
// ger $10 000 till spelarens pengar (samma pengapott som resten av spelet).
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0], systems = blocks[1];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// 1. Belöningskonstanten finns och är 10 000
ok(/const DRONE_BOUNTY = 10000;/.test(game), 'DRONE_BOUNTY = 10000 deklareras i block 1');

// 2. destroyDrone betalar ut belöningen via FlightSystems-state (samma pott som resten av spelet)
ok(/function destroyDrone\(d\) \{[\s\S]*?window\.FlightSystems && window\.FlightSystems\.state[\s\S]*?money \+= DRONE_BOUNTY[\s\S]*?\}/.test(game),
  'destroyDrone krediterar $10 000 till spelarens pengar');

// 3. Meddelandet nämner belöningen
ok(/Belöning \$\$\{DRONE_BOUNTY\.toLocaleString\(\)\}/.test(game), 'Nedskjutningsmeddelandet visar belöningen');

// 4. Drönare finns bara för Gripen (belöningen kan inte plockas med annat plan)
ok(/if \(currentId === 1\) for \(let i = 0; i < 6; i\+\+\) \{[\s\S]*?drones\.push\(/.test(game),
  'Drönarna spawnas bara i Gripen-läget (currentId === 1)');

// 5. Pengar + belöning sparas: state.money är samma state som sparas i profiler
ok(/money: state\.money/.test(systems), 'state.money sparas i profilen (belöningen är permanent)');
ok(/fs-money'\)\.textContent = `\$\$\{Math\.floor\(state\.money\)/.test(systems), 'Pengar-HUD:n (fs-money) uppdateras från state.money');

console.log(fails === 0 ? '\nALLA KONTROLLER PASSAR' : `\n${fails} KONTROLLER MISSLYCKADES`);
process.exit(fails === 0 ? 0 : 1);
