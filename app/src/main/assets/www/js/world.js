'use strict';
// Builds an airport world: terrain heights + colors, runways, lights, trees and buildings.

FA.MeshBuilder = function () { this.d = []; };
FA.MeshBuilder.prototype = {
  vert: function (p, n, c) { this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]); },
  tri: function (a, b, c, col, n) {
    n = n || FA.V.norm(FA.V.cross(FA.V.sub(b, a), FA.V.sub(c, a)));
    this.vert(a, n, col); this.vert(b, n, col); this.vert(c, n, col);
  },
  quad: function (a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); },
  // axis box rotated about Y by angle `rot` (radians). center at bottom middle.
  box: function (cx, cy, cz, sx, sy, sz, rot, col, topCol) {
    var cs = Math.cos(rot), sn = Math.sin(rot), hx = sx / 2, hz = sz / 2;
    function P(x, y, z) { return [cx + x * cs - z * sn, cy + y, cz + x * sn + z * cs]; }
    var a = P(-hx, 0, -hz), b = P(hx, 0, -hz), c = P(hx, 0, hz), d = P(-hx, 0, hz);
    var e = P(-hx, sy, -hz), f = P(hx, sy, -hz), g = P(hx, sy, hz), h = P(-hx, sy, hz);
    var side = col, dark = [col[0] * 0.85, col[1] * 0.85, col[2] * 0.85];
    this.quad(d, c, g, h, side); this.quad(b, a, e, f, side);
    this.quad(a, d, h, e, dark); this.quad(c, b, f, g, dark);
    this.quad(h, g, f, e, topCol || col);
  },
  // generic model-space box (no rotation) given min/max
  boxMM: function (x0, y0, z0, x1, y1, z1, col) {
    var a = [x0, y0, z1], b = [x1, y0, z1], c = [x1, y0, z0], d = [x0, y0, z0];
    var e = [x0, y1, z1], f = [x1, y1, z1], g = [x1, y1, z0], h = [x0, y1, z0];
    this.quad(a, b, f, e, col); this.quad(c, d, h, g, col);
    this.quad(d, a, e, h, col); this.quad(b, c, g, f, col);
    this.quad(e, f, g, h, col); this.quad(d, c, b, a, col);
  },
  roof: function (cx, cy, cz, sx, sz, hgt, rot, col) {
    var cs = Math.cos(rot), sn = Math.sin(rot), hx = sx / 2 + 0.6, hz = sz / 2 + 0.6;
    function P(x, y, z) { return [cx + x * cs - z * sn, cy + y, cz + x * sn + z * cs]; }
    var a = P(-hx, 0, -hz), b = P(hx, 0, -hz), c = P(hx, 0, hz), d = P(-hx, 0, hz), t1 = P(0, hgt, -hz), t2 = P(0, hgt, hz);
    this.quad(d, c, t2, t2, col); this.tri(b, a, t1, col);
    this.quad(a, d, t2, t1, col); this.quad(c, b, t1, t2, [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8]);
  },
  cone: function (x, y, z, r, h, sides, col, rot) {
    var top = [x, y + h, z];
    for (var i = 0; i < sides; i++) {
      var a0 = rot + i / sides * Math.PI * 2, a1 = rot + (i + 1) / sides * Math.PI * 2;
      var p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r];
      var shade = 0.8 + 0.2 * Math.cos(a0 - 2.2);
      this.tri(p1, p0, top, [col[0] * shade, col[1] * shade, col[2] * shade]);
    }
  },
  array: function () { return new Float32Array(this.d); },
  count: function () { return this.d.length / 9; }
};

FA.World = function (ap) {
  var self = this;
  this.ap = ap;
  this.biome = ap.biome;
  this.SIZE = 20000; this.N = 200; this.CELL = this.SIZE / this.N; this.HALF = this.SIZE / 2;
  var noise = this.noise = new FA.Noise(ap.seed);
  this.water = ap.biome === 'island' ? 0 : null;
  this.baseH = { plains: 250, mountains: 650, island: -30, desert: 1300, arctic: 120 }[ap.biome];

  // ---- runways ----
  this.runways = ap.runways.map(function (r, i) {
    var d = FA.hdgVec(r.hdg), rw = {
      idx: i, name: r.name, x: r.x, z: r.z, hdg: r.hdg, len: r.len, wid: r.wid, surface: r.surface, main: !!r.main,
      dir: d, right: [-d[1], d[0]], elev: r.elev, airport: ap
    };
    var a = Math.round(r.hdg / 10) % 36; if (a === 0) a = 36;
    var b = (a + 18) % 36; if (b === 0) b = 36;
    rw.ident = [('0' + a).slice(-2), ('0' + b).slice(-2)];
    return rw;
  });
  this.runways.forEach(function (rw) { if (rw.elev === 'auto') rw.elev = Math.max(self.rawHeight(rw.x, rw.z), (self.water !== null ? 4 : -1e9)); });

  // ---- heights ----
  var N = this.N, S = N + 1, H = this.H = new Float32Array(S * S);
  for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) {
    var x = -this.HALF + i * this.CELL, z = -this.HALF + j * this.CELL;
    H[j * S + i] = this.finalHeight(x, z);
  }
  this.buildTerrainMesh();
  this.buildObjects();
  this.buildLights();
};

FA.World.prototype = {
  local: function (rw, x, z) {
    var dx = x - rw.x, dz = z - rw.z;
    return { along: dx * rw.dir[0] + dz * rw.dir[1], across: dx * rw.right[0] + dz * rw.right[1] };
  },
  toWorld: function (rw, along, across) {
    return [rw.x + rw.dir[0] * along + rw.right[0] * across, rw.z + rw.dir[1] * along + rw.right[1] * across];
  },
  // distance outside a runway's protected corridor (runway + approaches)
  corridorDist: function (x, z, extraLen, extraWid) {
    var best = 1e9;
    for (var k = 0; k < this.runways.length; k++) {
      var rw = this.runways[k], l = this.local(rw, x, z);
      var dA = Math.abs(l.along) - (rw.len / 2 + extraLen), dC = Math.abs(l.across) - (rw.wid / 2 + extraWid);
      var d = Math.max(dA, dC, 0);
      if (d < best) best = d;
    }
    return best;
  },
  valleyDist: function (x, z) {
    var best = 1e9, vs = (this.ap.valleys || []).concat(this.approachLines());
    for (var v = 0; v < vs.length; v++) {
      var pts = vs[v];
      for (var k = 0; k < pts.length - 1; k++) {
        var ax = pts[k][0], az = pts[k][1], bx = pts[k + 1][0], bz = pts[k + 1][1];
        var ex = bx - ax, ez = bz - az, t = FA.clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
        var px = ax + ex * t - x, pz = az + ez * t - z, d = Math.sqrt(px * px + pz * pz);
        if (d < best) best = d;
      }
    }
    return best;
  },
  approachLines: function () {
    if (this._appr) return this._appr;
    var self = this;
    this._appr = this.runways.map(function (rw) {
      var e = rw.len / 2 + 6500;
      return [[rw.x - rw.dir[0] * e, rw.z - rw.dir[1] * e], [rw.x + rw.dir[0] * e, rw.z + rw.dir[1] * e]];
    });
    return this._appr;
  },
  rawHeight: function (x, z) {
    var n = this.noise, h;
    switch (this.biome) {
      case 'plains':
        h = 250 + (n.fbm(x / 4200, z / 4200, 4) - 0.5) * 110 + (n.fbm(x / 900, z / 900, 3) - 0.5) * 16;
        break;
      case 'mountains': {
        var d = this.valleyDist(x, z) + (n.n(x / 700, z / 700) - 0.5) * 300;
        var floor = 650 + (n.fbm(x / 3000, z / 3000, 3) - 0.5) * 40;
        h = floor + (n.ridged(x / 3600, z / 3600, 5) * 1350 + 120) * FA.smooth(320, 1800, d);
        break;
      }
      case 'island': {
        var best = 0, ang = 120 * FA.DEG, ca = Math.sin(ang), sa = -Math.cos(ang);
        var isl = this.ap.islands;
        for (var k = 0; k < isl.length; k++) {
          var I = isl[k], dx = x - I[0], dz = z - I[1];
          var a = dx * ca + dz * sa, b = -dx * sa + dz * ca;
          var e = Math.sqrt((a / I[2]) * (a / I[2]) + (b / I[3]) * (b / I[3])) * (1 + (n.fbm(x / 900, z / 900, 3) - 0.5) * 0.45);
          if (e < 1) {
            var hill = FA.smooth(250, 900, this.valleyDist(x, z)); // keep hills out of the approach paths
            var v = (1 - e) * (34 + I[4] * n.fbm(x / 1500 + k, z / 1500, 4) * (1 - e) * 1.6 * hill);
            if (v > best) best = v;
          }
        }
        h = best - 6 + (n.n(x / 300, z / 300) - 0.5) * 3;
        if (best <= 0) h = -6 - FA.clamp((n.fbm(x / 2000, z / 2000) * 60), 0, 40);
        break;
      }
      case 'desert': {
        var m = n.fbm(x / 2600, z / 2600, 4);
        var mask = FA.smooth(500, 1400, Math.min(this.corridorDist(x, z, 900, 150), this.valleyDist(x, z)));
        var mesa = (FA.smooth(0.56, 0.6, m) * 170 + FA.smooth(0.67, 0.7, m) * 130) * mask;
        h = 1300 + (n.fbm(x / 6000, z / 6000, 3) - 0.5) * 90 + mesa + (n.fbm(x / 420, z / 420, 2) - 0.5) * 12;
        break;
      }
      case 'arctic': {
        var dv = this.valleyDist(x, z) + (n.n(x / 800, z / 800) - 0.5) * 350;
        h = 120 + (n.fbm(x / 2500, z / 2500, 3) - 0.5) * 30 + (n.ridged(x / 3200, z / 3200, 5) * 1700 + 180) * FA.smooth(380, 1700, dv);
        break;
      }
      default: h = 0;
    }
    return h;
  },
  finalHeight: function (x, z) {
    var h = this.rawHeight(x, z);
    // guarantee: terrain under both approach paths stays well below the 3-degree glide path
    var T3 = Math.tan(3 * FA.DEG) * 0.4;
    for (var q = 0; q < this.runways.length; q++) {
      var r = this.runways[q], lq = this.local(r, x, z), out = Math.abs(lq.along) - r.len / 2;
      if (out <= 0 || out > 7000) continue;
      var wgt = 1 - FA.smooth(180, 700, Math.abs(lq.across));
      var allowed = r.elev + out * T3;
      if (wgt > 0 && h > allowed) h -= (h - allowed) * wgt;
    }
    // flatten around runways
    for (var k = 0; k < this.runways.length; k++) {
      var rw = this.runways[k], l = this.local(rw, x, z);
      var small = rw.surface !== 'asphalt';
      // flat zone wider than one terrain cell (100 m) on every side, so no sloped triangle can cover the runway
      var dOut = Math.max(Math.abs(l.along) - (rw.len / 2 + (small ? 220 : 260)), Math.abs(l.across) - (rw.wid / 2 + (small ? 160 : 160)));
      var t = dOut <= 0 ? 1 : 1 - FA.smooth(0, small ? 260 : 380, dOut);
      if (t > 0) h = h + (rw.elev - h) * t;
    }
    // fade to base level at the map edges
    var e = Math.max(Math.abs(x), Math.abs(z));
    var f = FA.smooth(this.HALF, this.HALF - 1600, e);
    return this.baseH + (h - this.baseH) * f;
  },
  // height of the rendered terrain surface (matches the triangle mesh)
  heightAt: function (x, z) {
    var gx = (x + this.HALF) / this.CELL, gz = (z + this.HALF) / this.CELL;
    if (gx < 0 || gz < 0 || gx >= this.N || gz >= this.N) return this.baseH;
    var i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, S = this.N + 1, H = this.H;
    var h00 = H[j * S + i], h10 = H[j * S + i + 1], h01 = H[(j + 1) * S + i], h11 = H[(j + 1) * S + i + 1];
    if (fx >= fz) return h00 + (h10 - h00) * fx + (h11 - h10) * fz;
    return h00 + (h11 - h01) * fx + (h01 - h00) * fz;
  },
  groundAt: function (x, z) { // surface you would hit: terrain or water
    var h = this.heightAt(x, z);
    if (this.water !== null && h < this.water) return this.water;
    return h;
  },
  slopeAt: function (x, z) {
    var e = 6, dx = this.heightAt(x + e, z) - this.heightAt(x - e, z), dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    return Math.sqrt(dx * dx + dz * dz) / (2 * e);
  },
  runwayAt: function (x, z) {
    for (var k = 0; k < this.runways.length; k++) {
      var rw = this.runways[k], l = this.local(rw, x, z);
      if (Math.abs(l.along) <= rw.len / 2 + 2 && Math.abs(l.across) <= rw.wid / 2 + 2) return { rw: rw, along: l.along, across: l.across };
    }
    return null;
  },
  surfaceAt: function (x, z) {
    var r = this.runwayAt(x, z);
    if (r) return r.rw.surface;
    if (this.water !== null && this.heightAt(x, z) < this.water + 0.05) return 'water';
    return 'terrain';
  },

  colorAt: function (x, z, h, slope) {
    var n = this.noise, v = n.n(x / 140, z / 140) * 0.12 - 0.06, c;
    function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    switch (this.biome) {
      case 'plains': {
        var cell = Math.floor(x / 420 + n.n(x / 900, z / 900) * 0.8) * 7 + Math.floor(z / 380 + n.n(z / 900, x / 900) * 0.8) * 13;
        var pal = [[0.36, 0.52, 0.24], [0.66, 0.60, 0.34], [0.29, 0.45, 0.20], [0.45, 0.37, 0.25], [0.40, 0.56, 0.27], [0.55, 0.55, 0.30]];
        c = pal[((cell % 6) + 6) % 6];
        if (slope > 0.25) c = mix(c, [0.30, 0.42, 0.22], 0.6);
        break;
      }
      case 'mountains': {
        c = [0.30, 0.46, 0.22];
        var forest = FA.smooth(700, 760, h) * (1 - FA.smooth(1500, 1650, h));
        c = mix(c, [0.16, 0.29, 0.16], forest);
        c = mix(c, [0.45, 0.44, 0.42], FA.clamp(FA.smooth(0.65, 1.1, slope) + FA.smooth(1550, 1750, h), 0, 1));
        c = mix(c, [0.93, 0.95, 0.98], FA.smooth(1820, 1920, h + (n.n(x / 300, z / 300) - 0.5) * 200) * (1 - FA.smooth(1.1, 1.6, slope) * 0.6));
        break;
      }
      case 'island':
        if (h < 0) c = mix([0.30, 0.72, 0.66], [0.10, 0.30, 0.45], FA.smooth(0, -30, h));
        else if (h < 9) c = [0.86, 0.80, 0.60];
        else c = mix([0.24, 0.52, 0.22], [0.16, 0.38, 0.16], FA.smooth(20, 80, h));
        break;
      case 'desert':
        c = mix([0.80, 0.56, 0.36], [0.86, 0.70, 0.50], n.n(x / 500, z / 500));
        c = mix(c, [0.60, 0.31, 0.21], FA.clamp(FA.smooth(0.4, 0.9, slope) + FA.smooth(1440, 1480, h) * 0.6, 0, 1));
        break;
      case 'arctic':
        c = mix([0.90, 0.93, 0.97], [0.80, 0.86, 0.94], n.n(x / 400, z / 400));
        c = mix(c, [0.33, 0.34, 0.38], FA.smooth(0.85, 1.3, slope));
        break;
    }
    // mowed grass around runways
    var cd = this.corridorDist(x, z, 150, 70);
    if (cd < 200 && this.biome !== 'desert' && this.biome !== 'arctic' && h > 1) c = mix([0.40, 0.57, 0.28], c, FA.smooth(0, 200, cd));
    return [FA.clamp(c[0] + v, 0, 1), FA.clamp(c[1] + v, 0, 1), FA.clamp(c[2] + v, 0, 1)];
  },

  buildTerrainMesh: function () {
    var N = this.N, S = N + 1, H = this.H, C = this.CELL, data = new Float32Array(S * S * 9);
    for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) {
      var x = -this.HALF + i * C, z = -this.HALF + j * C, h = H[j * S + i];
      var hl = H[j * S + Math.max(i - 1, 0)], hr = H[j * S + Math.min(i + 1, N)];
      var hd = H[Math.max(j - 1, 0) * S + i], hu = H[Math.min(j + 1, N) * S + i];
      var nrm = FA.V.norm([hl - hr, 2 * C, hd - hu]);
      var slope = Math.sqrt(1 - nrm[1] * nrm[1]) / nrm[1];
      var col = this.colorAt(x, z, h, slope), o = (j * S + i) * 9;
      data[o] = x; data[o + 1] = h; data[o + 2] = z;
      data[o + 3] = nrm[0]; data[o + 4] = nrm[1]; data[o + 5] = nrm[2];
      data[o + 6] = col[0]; data[o + 7] = col[1]; data[o + 8] = col[2];
    }
    var idx = new Uint16Array(N * N * 6), k = 0;
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      var a = j * S + i, b = a + 1, c = a + S, d = c + 1;
      // triangles (a, d, b) and (a, c, d): diagonal a-d, matches heightAt()
      idx[k++] = a; idx[k++] = c; idx[k++] = d;
      idx[k++] = a; idx[k++] = d; idx[k++] = b;
    }
    this.terrainData = data; this.terrainIdx = idx;
    this.edgeColor = this.colorAt(this.HALF, this.HALF, this.baseH, 0);
  },

  buildObjects: function () {
    var self = this, mb = new FA.MeshBuilder(), rnd = FA.rng(this.ap.seed * 7 + 3), n = this.noise;
    var main = this.runways[0];
    this.houseLights = [];
    // airport buildings on the left side of the main runway
    function place(along, across, fn) {
      var p = self.toWorld(main, along, across);
      fn(p[0], main.elev, p[1], Math.atan2(main.dir[1], main.dir[0]));
    }
    var side = -(main.wid / 2);
    [-330, -270, -210].forEach(function (a) {
      place(a, side - 100, function (x, y, z, rot) { mb.box(x, y, z, 26, 10, 22, rot, [0.62, 0.66, 0.70], [0.52, 0.55, 0.6]); });
    });
    place(-40, side - 104, function (x, y, z, rot) { mb.box(x, y, z, 54, 8, 18, rot, [0.86, 0.84, 0.80], [0.5, 0.5, 0.52]); });
    place(110, side - 96, function (x, y, z, rot) {
      mb.box(x, y, z, 5, 18, 5, rot, [0.82, 0.82, 0.80]);
      mb.box(x, y + 18, z, 8, 4, 8, rot, [0.20, 0.30, 0.40]);
      mb.box(x, y + 22, z, 9, 0.8, 9, rot, [0.5, 0.5, 0.52]);
      self.towerTop = [x, y + 21, z];
    });
    // windsock pole
    place(main.len / 2 - 300, main.wid / 2 + 40, function (x, y, z) { mb.box(x, y, z, 0.3, 6, 0.3, 0, [0.8, 0.8, 0.8]); self.windsock = [x, y + 6, z]; });

    // town houses
    var t = this.ap.town, roofs = [[0.62, 0.25, 0.20], [0.40, 0.30, 0.25], [0.35, 0.37, 0.42], [0.55, 0.42, 0.30]];
    var walls = [[0.92, 0.90, 0.85], [0.85, 0.80, 0.70], [0.80, 0.84, 0.86], [0.95, 0.93, 0.88]];
    for (var i = 0; i < 70; i++) {
      var ang = rnd() * Math.PI * 2, dist = Math.sqrt(rnd()) * 650;
      var x = t.x + Math.cos(ang) * dist, z = t.z + Math.sin(ang) * dist;
      if (this.corridorDist(x, z, 400, 160) < 1) continue;
      var h = this.heightAt(x, z);
      if ((this.water !== null && h < 2) || this.slopeAt(x, z) > 0.25) continue;
      var sx = 8 + rnd() * 8, sz = 7 + rnd() * 6, sy = 4 + rnd() * 3, rot = Math.round(rnd() * 4) * Math.PI / 4;
      if (this.biome === 'arctic') rot = 0;
      mb.box(x, h - 1, z, sx, sy + 1, sz, rot, walls[i % 4]);
      mb.roof(x, h + sy, z, sx, sz, 3 + rnd() * 2, rot, this.biome === 'arctic' ? [0.9, 0.92, 0.95] : roofs[i % 4]);
      this.houseLights.push([x, h + 2.5, z]);
    }

    // trees
    var tries = { plains: 9000, mountains: 16000, island: 7000, desert: 2500, arctic: 7000 }[this.biome];
    var trees = 0;
    for (i = 0; i < tries; i++) {
      x = (rnd() * 2 - 1) * 9000; z = (rnd() * 2 - 1) * 9000;
      if (this.corridorDist(x, z, 1300, 120) < 1) continue;
      if (Math.abs(x - t.x) < 700 && Math.abs(z - t.z) < 700) continue;
      h = this.heightAt(x, z);
      var s = this.slopeAt(x, z), dens = n.fbm(x / 1500, z / 1500, 3), ok = false, col, kind = 'pine';
      switch (this.biome) {
        case 'plains': ok = dens > 0.58 && s < 0.4; col = [0.20, 0.36, 0.16]; kind = 'round'; break;
        case 'mountains': ok = h < 1500 && h > 660 && s < 0.9 && dens > 0.38; col = [0.12, 0.26, 0.14]; break;
        case 'island': ok = h > 3 && h < 90 && dens > 0.35; col = [0.20, 0.48, 0.18]; kind = 'round'; break;
        case 'desert': ok = dens > 0.5 && s < 0.2 && rnd() < 0.5; col = [0.42, 0.46, 0.25]; kind = 'shrub'; break;
        case 'arctic': ok = h < 420 && s < 0.7 && dens > 0.45; col = [0.12, 0.22, 0.16]; break;
      }
      if (!ok) continue;
      var sc = 0.7 + rnd() * 0.7, r0 = rnd() * 6;
      if (kind === 'pine') { mb.cone(x, h - 0.5, z, 3.2 * sc, 16 * sc, 5, col, r0); }
      else if (kind === 'round') {
        mb.cone(x, h - 0.5, z, 4.5 * sc, 7 * sc, 5, col, r0);
        mb.cone(x, h + 6.5 * sc, z, 4.5 * sc, -3 * sc, 5, [col[0] * 1.2, col[1] * 1.2, col[2] * 1.2], r0);
      } else { mb.cone(x, h - 0.2, z, 1.8 * sc, 2.2 * sc, 4, col, r0); }
      trees++;
    }
    this.treeCount = trees;
    this.objectData = mb.array();
    this.objectCount = mb.count();
  },

  buildLights: function () {
    var self = this, L = this.lights = [], P = this.papis = [];
    function push(along, across, rw, col, size, yOff) {
      var p = self.toWorld(rw, along, across), y = rw.elev;
      if (Math.abs(along) > rw.len / 2 + 1) y = self.groundAt(p[0], p[1]);
      L.push({ p: [p[0], y + (yOff || 0.6), p[1]], c: col, s: size || 1.2 });
    }
    this.runways.forEach(function (rw) {
      var big = rw.surface === 'asphalt', half = rw.len / 2, a, k;
      var edge = big ? [1.0, 0.92, 0.72] : [1.0, 0.8, 0.45];
      for (a = -half; a <= half + 0.1; a += 60) { push(a, -rw.wid / 2 - 2, rw, edge); push(a, rw.wid / 2 + 2, rw, edge); }
      for (k = -rw.wid / 2; k <= rw.wid / 2 + 0.1; k += big ? 4 : 5) {
        push(-half - 1, k, rw, [0.35, 1.0, 0.45]); push(half + 1, k, rw, [0.35, 1.0, 0.45]);
      }
      if (big) {
        [-1, 1].forEach(function (s) {
          for (a = 60; a <= 480; a += 30) {
            for (k = -4; k <= 4; k += 2) push(s * (half + a), k, rw, [1, 1, 0.95], 1.0, 1.5);
            if (a === 300) for (k = -14; k <= 14; k += 2) push(s * (half + a), k, rw, [1, 1, 0.95], 1.0, 1.5);
          }
        });
      }
      // PAPI at each landing end: 300 m past the threshold, left side
      [0, 1].forEach(function (end) {
        var s = end === 0 ? 1 : -1; // landing direction along +dir for end 0
        var along = s * (-half + 300), lights = [];
        for (var i = 0; i < 4; i++) {
          var across = s * -(rw.wid / 2 + 14 + i * 9), p = self.toWorld(rw, along, across);
          lights.push([p[0], rw.elev + 1.0, p[1]]);
        }
        P.push({ rw: rw, end: end, lights: lights, dirSign: s });
      });
    });
  }
};
