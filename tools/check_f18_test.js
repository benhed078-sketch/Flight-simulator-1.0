// Kontrollerar testläget: F/A-18-test och bombtest à 5 minuter, med räkning
// i realtid (fortsätter under pauser) samt bombsystemet för F/A-18 (Space).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0], systems = blocks[1];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// 1. UI: testknapp + panel + HUD-rad finns
ok(/<button id="btn-test" onclick="toggleTestPanel\(\)"[^>]*>🏆 Testning<\/button>[\s\S]{0,20}<\/div>\s*<div id="mapwrap"/.test(html) || /id="btn-test"[\s\S]*?<\/div>\s*<div id="mapwrap"/.test(html), '🏆-knappen (btn-test) ligger i valpanelen (selector)');
ok(/body\.fs-clean #selector button:not\(#btn-test\)[\s\S]{0,120}display: none !important/.test(html), 'Dölj menyer (J) döljer panelens andra knappar men lämnar kvar Testning-knappen');
ok(/id="test-panel"/.test(html) && /startTest\('f18'\)/.test(html) && /startTest\('bomb'\)/.test(html), 'Testpanelen erbjuder F/A-18-test och bombtest');
ok(/id="testhud"/.test(html), 'Test-HUD-elementet (testhud) finns');

// 2. Testlängd: 5 minuter per test
ok(/const TEST_LEN = 5 \* 60;/.test(game), 'TEST_LEN = 5 minuter (300 s)');

// 3. Testerna körs med F/A-18 även när planet är låst (tillfällig tillgång under testet)
ok(/testMode\.on && testMode\.kind\)\) \{ msg\('🔒 F\/A-18E/.test(game), 'F/A-18-låset släpps tillfälligt under testning');
ok(/function startTest\(kind\) \{[\s\S]*?selectAircraft\(4\);/.test(game), 'Båda testerna startar F/A-18');

// 4. Timern räknar i realtid (Date.now-delta) och fortsätter under pauser
ok(/testMode\.wall \+= Math\.max\(0, \(now - testMode\.last\) \/ 1000\)/.test(game), 'Timern ackumulerar realtid (Date.now-delta), inte speltid');
ok(/updateTest\(\);/.test(game), 'updateTest körs i huvudloopen');
ok(/if \(left <= 0\) endTest\(true\);/.test(game), 'Testet avslutas automatiskt när 5 min passerat');
ok(/Fortsätter även under pauser|fortsätter även under pauser/.test(html), 'UI:n talar om att timern fortsätter under pauser');

// 5. Räknare: ringar (F/A-18-test), bomber fällna + träffar (bombtest)
ok(/testMode\.kind === 'f18'\) testMode\.rings\+\+/.test(game), 'Ringpassering räknas i F/A-18-testet');
ok(/testMode\.kind === 'bomb'\) testMode\.dropped\+\+/.test(game), 'Fällna bomber räknas i bombtestet');
ok(/testMode\.hits\+\+/.test(game), 'Bombträffar räknas i bombtestet');
ok(/spawnBombTargets\(rw\);/.test(game), 'Bombmål spawnas med startbanans riktning');
ok(/Math\.hypot\(bx - tg\.x, bz - tg\.z\) < 42/.test(game), 'Träff registerras inom 42 m från målets centrum');

// 6. Bombsystem: Space fäller bomb i F/A-18, fysik + explosion
ok(/if \(keys\.Space && currentId === 4\) dropBomb\(\);/.test(game), 'Space fäller bomb i F/A-18');
ok(/function dropBomb\(\) \{[\s\S]*?currentId !== 4[\s\S]*?bombCool > 0[\s\S]*?free\.on/.test(game), 'dropBomb spärras för andra plan, krasch, cooldown och frikamera');
ok(/function updateBombs\(dt\) \{[\s\S]*?b\.v\.y -= 14 \* dt[\s\S]*?terrainH/.test(game), 'Bomber har ballistik och slår ut mot terrängen');
ok(/updateBombs\(dt\);/.test(game), 'updateBombs körs i fysikloopen');
ok(/bombs\.forEach\(b => scene\.remove\(b\.m\)\); bombs\.length = 0;/.test(game), 'clearWeapons städar bort bomber (också vid reset)');

// 7. Spärr under pågående passageraresa (reseskyddet gäller testerna också)
ok(/kan inte starta en testning under en pågående resa/.test(game), 'Testning spärras under pågående resa');

// 8. Hjälptexten nämner bomb + testning
ok(/F\/A-18:<\/b> Space fäll bomb · <b>🏆-knappen:<\/b> testning/.test(html), 'Hjälptexten dokumenterar bombtangenten och testläget');

// 9. Syntaxkontroll: node --check på båda skriptblocken
for (const [name, src] of [['block 1', game], ['block 2', systems]]) {
  const tmp = path.join(require('os').tmpdir(), `hf-test-block-${name.includes('1') ? 1 : 2}.js`);
  fs.writeFileSync(tmp, src);
  try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); ok(true, `${name} passerar node --check`); }
  catch (e) { ok(false, `${name} syntaxfel: ${String(e.stderr).slice(0, 300)}`); }
}

console.log(fails === 0 ? '\nALLA KONTROLLER PASSAR' : `\n${fails} KONTROLLER MISSLYCKADES`);
process.exit(fails === 0 ? 0 : 1);
