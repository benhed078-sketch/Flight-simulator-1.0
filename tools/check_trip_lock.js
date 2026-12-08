// Kontrollerar att man inte kan byta flygplats under en pågående resa:
// 1) Tangent P (byta flygplats) är spärrad när passagerare finns ombord.
// 2) Teleport (dubbelklick på minimap) är spärrad under resa (befintligt).
// 3) Hjälptexten nämner spärren.
// 4) Resan kan fortfarande avbrytas (fs-abort / abortTrip).
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0], systems = blocks[1];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// 1. Tangent P spärrad under resa
const pIdx = game.indexOf("e.code === 'KeyP'");
ok(pIdx > 0, "KeyP-hanteraren finns");
const pBlock = game.slice(pIdx, game.indexOf("if (e.code === 'KeyN')", pIdx));
ok(/fsState[\s\S]*passengers\.count > 0[\s\S]*byta flygplats under en pågående resa/.test(pBlock),
  'KeyP nekas med tydligt meddelande när passagerare finns ombord');
ok(pBlock.includes('spawnIdx++'), 'KeyP byter fortfarande flygplats när ingen resa pågår');

// 2. Teleport spärrad under resa (befintlig regel)
ok(/Teleport spärrad – du fraktar passagerare/.test(game), 'Teleport (dubbelklick) är spärrad under resa');

// 3. Hjälptext (ligger i HTML-bodyn, utanför script-blocken)
ok(html.includes('P nästa flygplats (18 st, spärrad under resa)'), 'Hjälptexten nämner att P är spärrad under resa');

// 4. Återvändsgränd saknas inte: resan kan avbrytas
ok(/function abortTrip\(\)/.test(systems), 'abortTrip finns (resan kan avbrytas)');
ok(systems.includes('fs-abort'), 'Avbryt-knappen (fs-abort) är kopplad');

// 5. Planbyte är spärrat under resa (selectAircraft nekar vid passagerare)
ok(/function selectAircraft\(id\) \{[\s\S]*?tripState && tripState\.passengers\.count > 0[\s\S]*?byta plan under en pågående resa/.test(game),
  'selectAircraft nekas med tydligt meddelande när passagerare finns ombord');
ok(/\/\/ Byte av plan är spärrat under resa \(selectAircraft nekar\)[\s\S]*?abortTrip\(\);/.test(systems),
  'Säkerhetsnät i FlightSystems: smygbyte avbryter resan (ingen betalning)');
ok(/switchPlane: type => selectAircraft\(/.test(game), 'ALLA byte-vägar (knappar, tangenter, FlightSystems) går via selectAircraft');

console.log(fails === 0 ? '\nALLA KONTROLLER PASSAR' : `\n${fails} KONTROLLER MISSLYCKADES`);
process.exit(fails === 0 ? 0 : 1);
