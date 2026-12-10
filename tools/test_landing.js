// Flies scripted approaches with a simple "pilot" using only remote keys, checks scoring and the report screen.
// Usage: node tools/test_landing.js [outDir]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const out = process.argv[2] || path.join(__dirname, 'shots');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.resolve(__dirname, '../app/src/main/assets/www/index.html'));
  await page.waitForTimeout(600);
  const launch = async (o) => { await page.evaluate(o => FA.debug.U.launch(o), o); await page.waitForTimeout(2500); };

  // Takeoff then hands-off: speed should settle near trim instead of decaying into a stall
  await launch({ ap: 0, wx: 0, tm: 0, start: 'runway', runway: 0 });
  const climb = await page.evaluate(async () => {
    const G = FA.debug.G, P = G.plane, log = [];
    P.throttle = 1;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    while ((P.ias * FA.KT) < 50) await wait(50);
    G.keys = { DOWN: true }; await wait(1800); G.keys = {};
    for (let i = 0; i < 20; i++) { await wait(1000); log.push(Math.round(P.ias * FA.KT) + 'kt/' + Math.round(P.vel[1] * FA.FPM) + 'fpm/' + (P.euler().pitch / FA.DEG).toFixed(0) + 'deg'); }
    return log.join(' ');
  });
  console.log('hands-off climb:', climb);

  async function approach(o, shotName) {
    await launch(o);
    return page.evaluate(async () => {
      const G = FA.debug.G, P = G.plane, D = FA.DEG, log = [];
      const wait = ms => new Promise(r => setTimeout(r, ms));
      P.flaps = 2;
      let flared = false;
      for (let i = 0; i < 6000 && G.mode === 'flight'; i++) {
        await wait(16);
        if (P.onGround) { G.keys = {}; P.throttle = 0; G.selectDown = G.time - 1; if (Math.hypot(P.vel[0], P.vel[2]) < 0.5) break; continue; }
        const t = G.target, e = P.euler(), kt = P.ias * FA.KT;
        const keys = {};
        // lateral: bank toward the centerline
        if (t.loc !== undefined) {
          const wantBank = FA.clamp(-t.loc * 12 - (FA.wrapAngle((e.hdg - t.landHdg) * D) / D) * 0.8, -15, 15);
          if (e.bank / D < wantBank - 2) keys.RIGHT = true; else if (e.bank / D > wantBank + 2) keys.LEFT = true;
        }
        // vertical: power for the glide path, pitch for speed (held by assist trim)
        const hr = P.pos[1] - 1.35 - t.rw.elev;
        if (t.gs !== undefined && hr > 10) P.throttle = FA.clamp(0.5 - t.gs * 0.3, 0.1, 0.95);
        if (hr < 10 && Math.abs(t.loc || 0) < 1 && !flared) { flared = true; P.throttle = 0.15; }
        if (flared) { const vs = P.vel[1] * FA.FPM; if (vs < -220) keys.DOWN = true; else if (vs > 0) keys.UP = true; if (P.agl < 3) P.throttle = 0; }
        G.keys = keys;
        if (i % 150 === 0) log.push(Math.round(P.agl) + 'm ' + Math.round(kt) + 'kt gs' + (t.gs || 0).toFixed(1) + ' loc' + (t.loc || 0).toFixed(1));
      }
      G.keys = {}; G.selectDown = null;
      await wait(2500);
      const L = G.flight.landing;
      return { mode: G.mode, log: log.join(' | '), landing: L ? { grade: L.grade, fpm: Math.round(L.fpm), offset: L.offset && L.offset.toFixed(1), dist: L.dist && Math.round(L.dist), score: L.score, earned: L.earned } : null, crash: G.flight.crashInfo };
    }).then(async r => { await page.screenshot({ path: path.join(out, shotName) }); return r; });
  }

  console.log('greenfield calm:', JSON.stringify(await approach({ ap: 0, wx: 0, tm: 0, start: 'final', runway: 0 }, 'L1_report.png')));
  console.log('coral cloudy:', JSON.stringify(await approach({ ap: 2, wx: 1, tm: 1, start: 'final', runway: 0 }, 'L2_report.png')));
  console.log('redmesa strip:', JSON.stringify(await approach({ ap: 3, wx: 0, tm: 0, start: 'final', runway: 1 }, 'L3_report.png')));

  // night lights look
  await launch({ ap: 0, wx: 0, tm: 2, start: 'final', runway: 0 });
  await page.evaluate(() => { FA.debug.G.camMode = 1; });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(out, 'L4_night_cockpit.png') });
  await page.evaluate(() => { const P = FA.debug.G.plane; P.pos = FA.V.madd(P.pos, P.f, 3500); P.pos[1] -= 180; });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(out, 'L5_night_short_final.png') });
  console.log('ach:', await page.evaluate(() => Object.keys(FA.Save.data.ach).join(',')), 'fps', await page.evaluate(() => FA.stats.fps.toFixed(1)));
  console.log('ERRORS: ' + (errors.join('\n') || 'none'));
  await browser.close();
})();
