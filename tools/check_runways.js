// Checks that the terrain surface never pokes above any runway (which would hide it up close).
// Usage: node tools/check_runways.js
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage();
  await p.goto('file://' + path.resolve(__dirname, '../app/src/main/assets/www/index.html')); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const out = [];
    FA.AIRPORTS.forEach((ap, ai) => {
      const W = FA.debug.G.getWorld(ai);
      W.runways.forEach(rw => {
        let worst = -1e9, cnt = 0, tot = 0;
        for (let a = -rw.len / 2 - 20; a <= rw.len / 2 + 20; a += 4) for (let c = -rw.wid / 2 - 3; c <= rw.wid / 2 + 3; c += 2) {
          const q = W.toWorld(rw, a, c), h = W.heightAt(q[0], q[1]) - rw.elev; tot++;
          if (h > 0.05) cnt++; worst = Math.max(worst, h);
        }
        out.push((cnt ? 'COVERED ' : 'ok      ') + ap.name + ' / ' + rw.name + ': terrain above runway at ' + cnt + ' of ' + tot + ' points, worst +' + worst.toFixed(2) + ' m');
      });
    });
    return out;
  });
  console.log(r.join('\n')); await b.close();
})();
