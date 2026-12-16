/* Final Approach — map (long-press Menu in flight, or Map in the pause menu).
   A north-up picture of the region with airports, grass strips and highways, your plane,
   how far you could glide with the engine off, and the nearest places to put down. */
(function () {
  'use strict';
  var NM = 1852, D = FA.DEG;
  var B = { x0: -74000, x1: 68000, z0: -76000, z1: 66000 }; // region bounds (m)
  var IMG = 220;                                              // terrain picture size (cells)

  // glide with the engine off: roughly 9 feet forward for every foot of height, a little held back
  function glideRange(P) { return Math.max(0, P.agl) * 8; }

  // Terrain pictures are painted a few rows at a time in the background while you fly (see work()),
  // so opening the map is instant. If one isn't finished yet when the map opens, it is finished then.
  function Job(W, box, n) {
    var c = document.createElement('canvas'); c.width = n; c.height = n;
    this.W = W; this.b = box; this.n = n; this.c = c; this.x = c.getContext('2d'); this.img = this.x.createImageData(n, n);
    this.H = new Float32Array(n * (n + 2)); this.row = -1; this.done = false; // heights one row ahead for shading
  }
  Job.prototype.h = function (i, j) { var n = this.n; return this.H[(FA.clamp(j, 0, n - 1) + 1) * n + FA.clamp(i, 0, n - 1)]; };
  Job.prototype.heights = function (j) {
    if (j < 0 || j >= this.n) return;
    var n = this.n, sx = (this.b.x1 - this.b.x0) / n, sz = (this.b.z1 - this.b.z0) / n;
    for (var i = 0; i < n; i++) this.H[(j + 1) * n + i] = this.W.heightAt(this.b.x0 + (i + 0.5) * sx, this.b.z0 + (j + 0.5) * sz);
  };
  Job.prototype.step = function (until) {
    var W = this.W, n = this.n, sx = (this.b.x1 - this.b.x0) / n, sz = (this.b.z1 - this.b.z0) / n, d = this.img.data;
    if (this.row < 0) { this.heights(0); this.heights(1); this.row = 0; }
    while (this.row < n) {
      var j = this.row; this.heights(j + 2);
      for (var i = 0; i < n; i++) {
        var h = this.h(i, j), k = (j * n + i) * 4, r, g, b;
        if (h < W.water + 0.05) { r = 38; g = 92; b = 140; }
        else {
          var hx = this.h(i + 1, j) - this.h(i - 1, j), hz = this.h(i, j + 1) - this.h(i, j - 1);
          var slope = Math.sqrt(hx * hx + hz * hz) / (2 * sx);
          var col = W.colorAt(this.b.x0 + (i + 0.5) * sx, this.b.z0 + (j + 0.5) * sz, h, slope) || [0.4, 0.5, 0.3];
          var m = col[0] > 1.5 || col[1] > 1.5 ? 1 : 255;
          var shade = FA.clamp(1 + (-hx - hz) / (2 * sx) * 1.6, 0.55, 1.35); // light from the north-west
          r = col[0] * m * shade; g = col[1] * m * shade; b = col[2] * m * shade;
        }
        d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
      }
      this.row++;
      if (until && performance.now() > until) return false;
    }
    this.x.putImageData(this.img, 0, 0); this.done = true;
    return true;
  };

  function jobs(W) { return W._map || (W._map = { region: new Job(W, B, IMG), local: null, next: null }); }
  function regionImg(W) { var J = jobs(W); if (!J.region.done) J.region.step(0); return J.region.c; }
  function localJob(cx, cz, W) { var h = 21000; return new Job(W, { x0: cx - h, x1: cx + h, z0: cz - h, z1: cz + h }, 168); }
  // the area around the plane, sharper; repainted in the background after you've moved a few miles
  function localImg(W, cx, cz) {
    var J = jobs(W);
    if (J.next && J.next.done) { J.local = J.next; J.next = null; }
    if (!J.local || Math.hypot(J.local.cx - cx, J.local.cz - cz) > 9000) {
      J.local = localJob(cx, cz, W); J.local.cx = cx; J.local.cz = cz; J.local.step(0); J.next = null;
    }
    return J.local;
  }

  // the nearest places to land: every runway and grass strip, plus the closest stretch of each highway
  function places(G) {
    var W = G.world, P = G.plane, out = [], px = P.pos[0], pz = P.pos[2];
    W.runways.forEach(function (rw) {
      var d = Math.hypot(rw.x - px, rw.z - pz);
      out.push({ rw: rw, d: d, x: rw.x, z: rw.z, kind: rw.main ? 'Airport' + (rw.airport && rw.airport.def && rw.airport.def.fuel ? ' · fuel' : '') : (rw.surface === 'snow' ? 'Snow strip' : 'Grass strip'),
        name: rw.main && rw.airport ? rw.airport.def.name : rw.name, len: rw.len });
    });
    var bestRoad = {};
    W.roads.forEach(function (rw) {
      var l = W.local(rw, px, pz), a = FA.clamp(l.along, -rw.len / 2 + 600, rw.len / 2 - 600);
      var x = rw.x + rw.dir[0] * a, z = rw.z + rw.dir[1] * a, d = Math.hypot(x - px, z - pz);
      if (!bestRoad[rw.name] || d < bestRoad[rw.name].d) bestRoad[rw.name] = { rw: rw, d: d, x: x, z: z, kind: 'Highway', name: rw.name, len: rw.len };
    });
    for (var k in bestRoad) out.push(bestRoad[k]);
    var gr = glideRange(P);
    out.forEach(function (p) {
      p.brg = FA.vecHdg(p.x - px, p.z - pz);
      p.glide = p.d < gr;
      p.elevDiff = P.pos[1] - (p.rw.elev || 0);
    });
    out.sort(function (a, b) { return a.d - b.d; });
    return out;
  }

  FA.Map = {
    places: places,
    // a little background painting each frame while flying (ms = time budget)
    work: function (G, ms) {
      var W = G.world; if (!W) return;
      var J = jobs(W), until = performance.now() + ms, P = G.plane;
      if (!J.region.done) { J.region.step(until); return; }
      var L = J.local;
      if (!J.next && (!L || Math.hypot(L.cx - P.pos[0], L.cz - P.pos[2]) > 3000)) { J.next = localJob(P.pos[0], P.pos[2], W); J.next.cx = P.pos[0]; J.next.cz = P.pos[2]; }
      if (J.next && !J.next.done) J.next.step(until);
      if (J.next && J.next.done) { J.local = J.next; J.next = null; }
    },
    glideRange: glideRange,
    // draw the map into canvas ctx x, inside the box (bx, by, bw, bh)
    draw: function (x, G, bx, by, bw, bh, zoom, sel) {
      var W = G.world, P = G.plane, img = regionImg(W);
      var span = zoom === 0 ? 30000 : (B.x1 - B.x0);           // metres across the box
      var cx = zoom === 0 ? P.pos[0] : (B.x0 + B.x1) / 2, cz = zoom === 0 ? P.pos[2] : (B.z0 + B.z1) / 2;
      var sc = bw / span;
      function X(wx) { return bx + bw / 2 + (wx - cx) * sc; }
      function Y(wz) { return by + bh / 2 + (wz - cz) * sc; }
      x.save();
      x.beginPath(); x.rect(bx, by, bw, bh); x.clip();
      x.fillStyle = '#1E4A70'; x.fillRect(bx, by, bw, bh);
      x.imageSmoothingEnabled = true;
      x.drawImage(img, X(B.x0), Y(B.z0), (B.x1 - B.x0) * sc, (B.z1 - B.z0) * sc);
      if (zoom === 0) { var L = localImg(W, P.pos[0], P.pos[2]); x.drawImage(L.c, X(L.b.x0), Y(L.b.z0), (L.b.x1 - L.b.x0) * sc, (L.b.z1 - L.b.z0) * sc); }
      x.fillStyle = 'rgba(6,14,26,0.18)'; x.fillRect(bx, by, bw, bh);

      // range rings around the plane (nearby view): 2, 4, 6 NM
      if (zoom === 0) {
        x.strokeStyle = 'rgba(232,238,246,0.22)'; x.lineWidth = 1; x.font = '500 12px Roboto, sans-serif'; x.fillStyle = 'rgba(232,238,246,0.6)';
        [2, 4, 6].forEach(function (n) { x.beginPath(); x.arc(X(P.pos[0]), Y(P.pos[2]), n * NM * sc, 0, Math.PI * 2); x.stroke(); x.fillText(n + ' NM', X(P.pos[0]) + 4, Y(P.pos[2]) - n * NM * sc - 4); });
      }
      // glide circle
      var gr = glideRange(P);
      if (!P.onGround && gr > 50) {
        x.setLineDash([8, 6]); x.lineWidth = 2; x.strokeStyle = (G.engineOut || P.engineFailed) ? 'rgba(255,107,94,0.95)' : 'rgba(255,181,71,0.75)';
        x.beginPath(); x.arc(X(P.pos[0]), Y(P.pos[2]), gr * sc, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
      }
      // highways
      x.lineCap = 'round';
      W.roads.forEach(function (rw) {
        var h = rw.len / 2;
        x.strokeStyle = 'rgba(20,20,20,0.55)'; x.lineWidth = zoom === 0 ? 6 : 4;
        x.beginPath(); x.moveTo(X(rw.x - rw.dir[0] * h), Y(rw.z - rw.dir[1] * h)); x.lineTo(X(rw.x + rw.dir[0] * h), Y(rw.z + rw.dir[1] * h)); x.stroke();
        x.strokeStyle = '#F2C94C'; x.lineWidth = zoom === 0 ? 3 : 2; x.stroke();
      });
      // runways and strips
      W.runways.forEach(function (rw) {
        var h = rw.len / 2, wpx = Math.max(rw.main ? 5 : 3, rw.wid * sc);
        x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = wpx + 3;
        x.beginPath(); x.moveTo(X(rw.x - rw.dir[0] * h), Y(rw.z - rw.dir[1] * h)); x.lineTo(X(rw.x + rw.dir[0] * h), Y(rw.z + rw.dir[1] * h)); x.stroke();
        x.strokeStyle = rw.main ? '#FFFFFF' : (rw.surface === 'snow' ? '#CFE8FF' : '#B9E08A'); x.lineWidth = wpx; x.stroke();
      });
      // labels
      x.textAlign = 'left';
      W.runways.forEach(function (rw) {
        if (!rw.main && zoom !== 0) return;
        var lx = X(rw.x) + 10, ly = Y(rw.z) - 10, t = rw.main && rw.airport ? rw.airport.def.name : rw.name;
        x.font = (rw.main ? '700 15px ' : '500 13px ') + 'Roboto, sans-serif';
        x.lineWidth = 4; x.strokeStyle = 'rgba(6,14,26,0.85)'; x.strokeText(t, lx, ly);
        x.fillStyle = rw.main ? '#FFFFFF' : '#D7EEC0'; x.fillText(t, lx, ly);
      });
      // mission markers: search area, photo rings, the boat once spotted
      var Mm = G.mission;
      if (Mm && !Mm.done && Mm.ls) {
        var Lm = Mm.def.legs[Mm.leg], lsm = Mm.ls;
        x.strokeStyle = '#FFB547'; x.fillStyle = '#FFB547'; x.lineWidth = 2; x.font = '700 13px Roboto, sans-serif'; x.textAlign = 'left';
        if (Lm.type === 'search') {
          x.setLineDash([6, 6]); x.beginPath(); x.arc(X(Lm.area[0]), Y(Lm.area[1]), Lm.radius * sc, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
          x.fillText('Search area', X(Lm.area[0]) + Lm.radius * sc + 6, Y(Lm.area[1]));
          if (lsm.spotted) { x.beginPath(); x.arc(X(lsm.boat[0]), Y(lsm.boat[1]), 6, 0, Math.PI * 2); x.fill(); x.fillText('Boat', X(lsm.boat[0]) + 9, Y(lsm.boat[1]) + 4); }
        }
        if (Lm.type === 'photo') lsm.pts.forEach(function (q, k) {
          if (k < lsm.i) return;
          x.beginPath(); x.arc(X(q.x), Y(q.z), 7, 0, Math.PI * 2); x.stroke();
          x.fillText(q.name, X(q.x) + 10, Y(q.z) + 4);
        });
      }
      // selected place
      if (sel) {
        x.strokeStyle = '#5CD6F0'; x.lineWidth = 2; x.setLineDash([4, 5]);
        x.beginPath(); x.moveTo(X(P.pos[0]), Y(P.pos[2])); x.lineTo(X(sel.x), Y(sel.z)); x.stroke(); x.setLineDash([]);
        x.lineWidth = 3; x.beginPath(); x.arc(X(sel.x), Y(sel.z), 14, 0, Math.PI * 2); x.stroke();
      }
      // the plane
      var hd = P.euler().hdg * D, px = X(P.pos[0]), py = Y(P.pos[2]);
      x.save(); x.translate(px, py); x.rotate(hd);
      x.fillStyle = '#FFB547'; x.strokeStyle = '#06202A'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(0, -15); x.lineTo(3, -4); x.lineTo(14, 2); x.lineTo(14, 5); x.lineTo(3, 2); x.lineTo(2, 10); x.lineTo(6, 13); x.lineTo(6, 15);
      x.lineTo(0, 13); x.lineTo(-6, 15); x.lineTo(-6, 13); x.lineTo(-2, 10); x.lineTo(-3, 2); x.lineTo(-14, 5); x.lineTo(-14, 2); x.lineTo(-3, -4); x.closePath();
      x.fill(); x.stroke();
      x.restore();
      // north arrow
      x.fillStyle = 'rgba(232,238,246,0.9)'; x.font = '700 14px Roboto, sans-serif'; x.textAlign = 'center';
      x.fillText('N', bx + bw - 26, by + 30);
      x.beginPath(); x.moveTo(bx + bw - 26, by + 36); x.lineTo(bx + bw - 31, by + 48); x.lineTo(bx + bw - 21, by + 48); x.closePath(); x.fill();
      x.restore();
    }
  };
})();
