// Headless browser smoke test: loads the game, checks for errors, takes screenshots, and flies a scripted takeoff.
// Usage: node tools/test_game.js [outDir]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const out = process.argv[2] || path.join(__dirname, 'shots');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  const url = 'file://' + path.resolve(__dirname, '../app/src/main/assets/www/index.html');
  await page.goto(url);
  await page.waitForTimeout(800);
  const key = async (k, hold) => { await page.evaluate(([k, h]) => { FA_key(k, true); if (!h) FA_key(k, false); }, [k, !!hold]); await page.waitForTimeout(120); };
  const up = async (k) => page.evaluate(k => FA_key(k, false), k);
  await page.screenshot({ path: path.join(out, '01_main.png') });

  // Free flight setup
  await key('SELECT'); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, '02_setup.png') });
  const shot = async (name) => page.screenshot({ path: path.join(out, name) });
  const state = () => page.evaluate(() => { const G = FA.debug.G, P = G.plane, e = P.euler(); return { mode: G.mode, kt: +(P.ias * FA.KT).toFixed(1), alt: +(P.pos[1]).toFixed(1), agl: +P.agl.toFixed(1), onGround: P.onGround, pitch: +(e.pitch / FA.DEG).toFixed(1), bank: +(e.bank / FA.DEG).toFixed(1), hdg: +e.hdg.toFixed(0), vs: +(P.vel[1] * FA.FPM).toFixed(0), thr: P.throttle, fps: FA.stats.fps.toFixed(1) }; });

  // launch directly with options for repeatable tests
  const launch = async (o) => { await page.evaluate(o => FA.debug.U.launch(o), o); await page.waitForTimeout(2500); };

  // 1) Runway takeoff at Greenfield, clear day
  await launch({ ap: 0, wx: 0, tm: 0, start: 'runway', runway: 0 });
  await shot('03_runway.png');
  console.log('start', JSON.stringify(await state()));
  await page.evaluate(() => { FA.debug.G.plane.throttle = 1; });
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(1000); console.log('roll', JSON.stringify(await state())); }
  // pitch up (pilot mode: DOWN = nose up)
  await page.evaluate(() => FA_key('DOWN', true));
  for (let i = 0; i < 4; i++) { await page.waitForTimeout(1000); console.log('rotate', JSON.stringify(await state())); }
  await up('DOWN');
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(1000); console.log('climb', JSON.stringify(await state())); }
  await shot('04_climb_chase.png');
  await key('PLAYPAUSE');
  await page.evaluate(() => FA_key('RIGHT', true)); await page.waitForTimeout(700); await up('RIGHT');
  await page.waitForTimeout(1500); console.log('bank', JSON.stringify(await state()));
  await page.waitForTimeout(3000); console.log('after release', JSON.stringify(await state()));
  await key('MENU'); await page.waitForTimeout(500); await shot('05_cockpit.png');
  await key('MENU'); await page.waitForTimeout(500); await shot('06_tower.png');
  await key('MENU');
  await key('BACK'); await page.waitForTimeout(300); await shot('07_pause.png');
  await key('BACK');

  // 2) Final approach in rain, Pine Ridge, autoland-ish hands off
  await launch({ ap: 1, wx: 3, tm: 0, start: 'final', runway: 0 });
  await page.evaluate(() => { FA.debug.G.plane.flaps = 2; FA.debug.G.camMode = 1; });
  await page.waitForTimeout(1500);
  await shot('08_final_rain_cockpit.png');
  console.log('final', JSON.stringify(await state()));
  await page.evaluate(() => { FA.debug.G.camMode = 0; });
  // simple autopilot to fly the glide path down to touchdown
  const res = await page.evaluate(async () => {
    const G = FA.debug.G, P = G.plane; const log = [];
    for (let i = 0; i < 2400 && G.mode === 'flight' && !P.onGround; i++) {
      await new Promise(r => setTimeout(r, 16));
      const t = G.target; if (t.gs === undefined) continue;
      // pitch to hold glide slope, throttle to hold 65 kt
      const kt = P.ias * FA.KT;
      P.throttle = FA.clamp(0.35 + (65 - kt) * 0.03, 0, 1);
      const want = -t.gs * 0.6;
      G.keys = {};
      if (want > 0.25) G.keys.DOWN = true; else if (want < -0.25) G.keys.UP = true;
      if (t.loc > 0.15) G.keys.LEFT = true; else if (t.loc < -0.15) G.keys.RIGHT = true;
      if (P.agl < 6) { P.throttle = 0; G.keys = { DOWN: true }; }
      if (i % 120 === 0) log.push([Math.round(P.agl), Math.round(kt), t.gs.toFixed(2), t.loc.toFixed(2)].join(' '));
    }
    G.keys = {};
    return log;
  });
  console.log('approach log', res.join(' | '));
  await page.waitForTimeout(1500);
  await shot('09_after_touchdown.png');
  console.log('touchdown', JSON.stringify(await state()), JSON.stringify(await page.evaluate(() => FA.debug.G.flight.landing && Object.assign({}, FA.debug.G.flight.landing, { rw: undefined }))));
  await page.evaluate(() => { FA.debug.G.selectDown = FA.debug.G.time - 1; });
  await page.waitForTimeout(9000);
  await shot('10_report.png');
  console.log('after stop', JSON.stringify(await state()));

  // 3) scenery checks
  const scenes = [
    ['11_coral_day_air.png', { ap: 2, wx: 1, tm: 0, start: 'air', runway: 0 }],
    ['12_redmesa_sunset_runway.png', { ap: 3, wx: 2, tm: 1, start: 'runway', runway: 0 }],
    ['13_glacier_snow_final.png', { ap: 4, wx: 5, tm: 0, start: 'final', runway: 0 }],
    ['14_greenfield_night_final.png', { ap: 0, wx: 0, tm: 2, start: 'final', runway: 0 }],
    ['15_pineridge_storm_air.png', { ap: 1, wx: 6, tm: 0, start: 'air', runway: 0 }],
    ['16_greenfield_fog_final.png', { ap: 0, wx: 4, tm: 0, start: 'final', runway: 0 }],
    ['17_strip_final.png', { ap: 0, wx: 0, tm: 0, start: 'final', runway: 1 }]
  ];
  for (const [n, o] of scenes) { await launch(o); await page.waitForTimeout(800); await shot(n); console.log(n, JSON.stringify(await state())); }

  // crash test: gear up landing
  await launch({ ap: 0, wx: 0, tm: 0, start: 'final', runway: 0 });
  await page.evaluate(() => { const P = FA.debug.G.plane; P.gearDown = false; P.gearPos = 0; P.pos[1] -= 245; });
  await page.waitForTimeout(4000);
  await shot('18_crash.png');
  console.log('crash', JSON.stringify(await state()));
  await key('BACK'); await page.waitForTimeout(300);
  await page.evaluate(() => FA.debug.U.show('achievements', { from: 'main' })); await page.waitForTimeout(300);
  await shot('19_achievements.png');
  await page.evaluate(() => FA.debug.U.show('howto', { from: 'main' })); await page.waitForTimeout(300);
  await shot('20_howto.png');
  await page.evaluate(() => FA.debug.U.show('settings', { from: 'main' })); await page.waitForTimeout(300);
  await shot('21_settings.png');
  console.log('achievements', await page.evaluate(() => Object.keys(FA.Save.data.ach).join(',')));
  console.log('ERRORS:\n' + (errors.join('\n') || 'none'));
  await browser.close();
})();
