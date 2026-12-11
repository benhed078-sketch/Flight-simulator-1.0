// Kontrollerar testläget: F/A-18-ringtest och B-2-bombtest à 5 minuter, med räkning
// i realtid (fortsätter under pauser), bombsystem för B-2 (Space) samt förbättrade
// bomb-/skotteffekter och den flerkanaliga ljudmotorn.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const html = fs.readFileSync(path.join(__dirname, '..', 'himmelsflyg_fixad (1).html'), 'utf8');
const blocks = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const game = blocks[0], systems = blocks[1];

let fails = 0;
function ok(c, m) { console.log((c ? 'OK  ' : 'FEL ') + m); if (!c) fails++; }

// 1. UI: testknapp + panel + HUD-rad finns
ok(/<button id="btn-test" onclick="toggleTestPanel\(\)"/.test(html), '🏆-knappen (btn-test) finns i valpanelen');
ok(/startTest\('f18'\)/.test(html) && /startTest\('bomb'\)/.test(html), 'Testpanelen erbjuder F/A-18-test och bombtest');
ok(/Bombtest · 5 min \(B-2\)/.test(html), 'Bombtestet är märkt med B-2');
ok(/id="testhud"/.test(html), 'Test-HUD-elementet (testhud) finns');
ok(/body\.fs-clean #selector button:not\(#btn-test\)[\s\S]{0,120}display: none !important/.test(html), 'Dölj menyer (J) döljer panelens andra knappar men lämnar kvar Testning-knappen');

// 2. Testlängd: 5 minuter per test
ok(/const TEST_LEN = 5 \* 60;/.test(game), 'TEST_LEN = 5 minuter (300 s)');

// 3. Båda belöningsplanen kan testas (tillfällig tillgång under testet)
ok(/testMode\.on && testMode\.kind\)\) \{ msg\('🔒 F\/A-18E/.test(game), 'F/A-18-låset släpps tillfälligt under testning');
ok(/id === 5 && !isB2Unlocked\(\) && !\(testMode\.on && testMode\.kind\)/.test(game), 'B-2-låset släpps tillfälligt under testning');
ok(/selectAircraft\(kind === 'bomb' \? 5 : 4\)/.test(game), 'Ringtestet startar F/A-18 och bombtestet startar B-2');

// 4. Timern räknar i realtid (Date.now-delta) och fortsätter under pauser
ok(/testMode\.wall \+= Math\.max\(0, \(now - testMode\.last\) \/ 1000\)/.test(game), 'Timern ackumulerar realtid (Date.now-delta), inte speltid');
ok(/updateTest\(\);/.test(game), 'updateTest körs i huvudloopen');
ok(/if \(left <= 0\) endTest\(true\);/.test(game), 'Testet avslutas automatiskt när 5 min passerat');
ok(/fortsätter även under pauser/.test(html), 'UI:n talar om att timern fortsätter under pauser');

// 5. Räknare: ringar (F/A-18-test), bomber fällna + träffar (bombtest)
ok(/testMode\.kind === 'f18'\) testMode\.rings\+\+/.test(game), 'Ringpassering räknas i F/A-18-testet');
ok(/testMode\.kind === 'bomb'\) testMode\.dropped\+\+/.test(game), 'Fällna bomber räknas i bombtestet');
ok(/testMode\.hits\+\+/.test(game), 'Bombträffar räknas i bombtestet');
ok(/spawnBombTargets\(rw\);/.test(game), 'Bombmål spawnas med startbanans riktning');
ok(/Math\.hypot\(bx - tg\.x, bz - tg\.z\) < 52/.test(game), 'Träff registerras inom 52 m från målets centrum');

// 6. Bombsystem hör till B-2 (inte F/A-18)
ok(/function dropBomb\(\) \{[\s\S]*?currentId !== 5[\s\S]*?bombCool > 0[\s\S]*?free\.on/.test(game), 'dropBomb spärras för alla plan utom B-2, krasch, cooldown och frikamera');
ok(!/currentId !== 4[\s\S]{0,200}dropBomb|dropBomb[\s\S]{0,200}currentId !== 4/.test(game), 'F/A-18 har inte längre bomber');
ok(/if \(keys\.Space && currentId === 5\) dropBomb\(\);/.test(game), 'Space fäller bomb i B-2');
ok(/function updateBombs\(dt\) \{[\s\S]*?b\.v\.y -= 14 \* dt[\s\S]*?terrainH/.test(game), 'Bomber har ballistik och slår ut mot terrängen');
ok(/updateBombs\(dt\);/.test(game), 'updateBombs körs i fysikloopen');
ok(/bombs\.forEach\(b => scene\.remove\(b\.m\)\); bombs\.length = 0;/.test(game), 'clearWeapons städar bort bomber (också vid reset)');
ok(/\(id === 5 && testMode\.on && testMode\.kind === 'bomb'\)\) \? 'block' : 'none'/.test(game), 'Crosshair (bombsikte) visas i B-2-bombtestet');

// 7. Förbättrade bomb- och skotteffekter
ok(/function spawnExplosion\(pos, sc = 1\) \{[\s\S]*?AdditiveBlending[\s\S]*?Tryckvågsring[\s\S]*?Gnistor[\s\S]*?Rök[\s\S]*?\}/.test(game), 'Explosioner är lagerlagda: glödkärna, brandskal, tryckvåg, gnistor, rök');
ok(/function spawnImpact\(pos\) \{/.test(game), 'spawnImpact ger gnistspår vid kulnedslag');
ok(/if \(b\.life > 0\) spawnImpact\(b\.m\.position\.clone\(\)\)/.test(game), 'Kulnedslag mot mark ger effekt');
ok(/puff\(S\.pos\.clone\(\)\.addScaledVector\(f, 11\), 0xfff3b0/.test(game), 'Muzzelflash vid kanoneld');
ok(/color: 0xffef9e, transparent: true, blending: THREE\.AdditiveBlending/.test(game), 'Tracers har additiv glöd');
ok(/trailT[\s\S]{0,120}0xd8dee9/.test(game), 'Robotar lämnar röksår');
ok(/trailT[\s\S]{0,120}0xb9c0c9/.test(game), 'Bomber lämnar fallspår');
ok(/if \(shake\.t > 0\) \{ shake\.t -= dt;/.test(game), 'Kammarryckning (shake) appliceras på kameran vid nära explosioner');

// 8. Ljudmotor: kompressor, stereo-panorering, lagerad motor, vissling
ok(/createDynamicsCompressor\(\)/.test(game), 'Ljudmotorn kör genom kompressor (full dynamik för bra högtalare)');
ok(/ac\.createStereoPanner\(\)/.test(game), 'Positionerade ljud panoreras i stereo');
ok(/function spFor\(pos\) \{[\s\S]*?cam\.position\.distanceTo\(pos\)[\s\S]*?dir\.dot\(right\)/.test(game), 'Panorering + avståndsdämpning beräknas från kameran');
ok(/function buildEngine\(\) \{[\s\S]*?core[\s\S]*?sub[\s\S]*?whine[\s\S]*?air[\s\S]*?abG/.test(game), 'Motorn har 5 lager: jetkärna, subbas, turbinvind, vindbrus, efterbrännkammare');
ok(/function whistle\(dur = 3\) \{[\s\S]*?exponentialRampToValueAtTime\(600[\s\S]*?return \{ stop:/.test(game), 'Bomber visslar på vägen ned (kan stängas av vid nedslag)');
ok(/snd: sfx\.whistle\(3\)/.test(game), 'Varje bomb får en egen vissling');
ok(/if \(b\.snd\) b\.snd\.stop\(\);/.test(game), 'Visslingen stannar vid bombnedslag');
ok(/sfx\.boom\(pos, sc\);/.test(game), 'Explosioner spelar positionerat ljud med styrka efter storlek');
ok(/sfx\.gun\(S\.pos\.clone\(\)\)/.test(game), 'Kanoneld spelar bang vid planet');
ok(/jet \? 46 \+ th \* 168 : 26 \+ th \* 46/.test(game), 'Motorljudet skiljer jet och propeller');

// 9. Spärr under pågående passageraresa (reseskyddet gäller testerna också)
ok(/kan inte starta en testning under en pågående resa/.test(game), 'Testning spärras under pågående resa');

// 10. Hjälptexten nämner bomb + testning
ok(/B-2:<\/b> Space fäll bomb · <b>🏆-knappen:<\/b> testning/.test(html), 'Hjälptexten dokumenterar bombtangenten och testläget');

// 11. Fin cockpitvy: Cockpit Studio – detaljerade 3D-cockpits i pilotvyn (påverkar inte exteriören)
ok(/const cockpitStudio = \(function \(\) \{/.test(game) && /function buildCockpitModel\(modelId\)/.test(game), 'Cockpit Studio-modulen med detaljerade 3D-cockpits är inporterad');
ok(/cockpitStudio\.build\(id\)/.test(game), 'buildCockpit bygger cockpit via Cockpit Studio för alla 5 plan');
ok(/built\.root\.position\.set\(\(id === 2 \|\| id === 3 \|\| id === 5\) \? 0\.27 : 0, -0\.93, -0\.06\)/.test(game), 'Pilotens ögonpunkt (0, 0.93, 0.06; x -0.27 dubbelhytt) ligger i kameran i pilotvyn');
ok(/plane\.visible = !on/.test(game), 'Hela planet göms i cockpitvyn – exteriören påverkas inte');
ok(/studioYokes \|\| \[\]/.test(game) && /studioThrottle/.test(game) && /csStick = stick;/.test(game) && /csThrottle = grip;/.test(game), 'Studio-spak (-ar) och HOTAS-gas animeras av styrintag och gasreglage');
ok(/map: hudTex,/.test(game), 'HUD-kombinern visar spelets live-HUD (hudTex) med pitch ladder');
ok(/map: gaugeTex, toneMapped: false/.test(game), 'Instrumentpanelen visar spelets live-instrument (gaugeTex)');
ok(/spec = SPECS\[modelId\] \|\| SPECS\[1\];/.test(game) && /id: 'hornet'/.test(game) && /id: 'b2'/.test(game), 'Alla 5 plan har egna Cockpit Studio-specifikationer (Gripen, Cessna, 737, F/A-18, B-2)');

// 12. Syntaxkontroll: node --check på båda skriptblocken
for (const [name, src] of [['block 1', game], ['block 2', systems]]) {
  const tmp = path.join(require('os').tmpdir(), `hf-test-block-${name.includes('1') ? 1 : 2}.js`);
  fs.writeFileSync(tmp, src);
  try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); ok(true, `${name} passerar node --check`); }
  catch (e) { ok(false, `${name} syntaxfel: ${String(e.stderr).slice(0, 300)}`); }
}

console.log(fails === 0 ? '\nALLA KONTROLLER PASSAR' : `\n${fails} KONTROLLER MISSLYCKADES`);
process.exit(fails === 0 ? 0 : 1);
