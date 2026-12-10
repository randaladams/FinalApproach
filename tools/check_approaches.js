// Checks terrain clearance under the 3-degree approach to every runway end (both directions).
// Usage: node tools/check_approaches.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage();
  await p.goto('file://' + path.resolve(__dirname, '../app/src/main/assets/www/index.html')); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = [];
    FA.AIRPORTS.forEach((ap, ai) => {
      const W = FA.debug.G.getWorld(ai);
      W.runways.forEach(rw => {
        [0, 1].forEach(end => {
          const s = end === 0 ? 1 : -1, aim = rw.surface === 'asphalt' ? 300 : Math.min(120, rw.len * 0.2);
          const worst = FA.debug.G.approachClearance(W, rw, end);
          out.push((worst < 0 ? 'BLOCKED ' : 'ok      ') + ap.name + ' / ' + rw.name + ' RWY ' + rw.ident[end] + ': spare clearance ' + Math.round(worst) + ' m' + (rw.elev !== undefined ? ' (elev ' + Math.round(rw.elev) + ')' : ''));
        });
      });
    });
    return out;
  });
  console.log(r.join('\n')); await b.close();
})();
