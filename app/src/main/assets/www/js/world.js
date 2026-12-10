'use strict';
// The connected flying region: all five airports in one ~190 km world.
// Each airport keeps its own terrain design (a "biome field" in its local coordinates); fields are
// blended by distance over a background of farmland and, to the southeast, open ocean.
// Terrain is drawn as tiles with levels of detail that are generated a little at a time while flying.
// Physics uses heightAt(), which matches the finest tiles exactly.

FA.MeshBuilder = function () { this.d = []; };
FA.MeshBuilder.prototype = {
  vert: function (p, n, c) { this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]); },
  tri: function (a, b, c, col, n) {
    n = n || FA.V.norm(FA.V.cross(FA.V.sub(b, a), FA.V.sub(c, a)));
    this.vert(a, n, col); this.vert(b, n, col); this.vert(c, n, col);
  },
  quad: function (a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); },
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

(function () {
  var V = FA.V;
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function makeRunway(r, ox, oz, ap) {
    var d = FA.hdgVec(r.hdg), rw = {
      name: r.name, x: r.x + ox, z: r.z + oz, lx: r.x, lz: r.z, hdg: r.hdg, len: r.len, wid: r.wid, surface: r.surface, main: !!r.main,
      dir: d, right: [-d[1], d[0]], elev: r.elev, airport: ap
    };
    var a = Math.round(r.hdg / 10) % 36; if (a === 0) a = 36;
    var b = (a + 18) % 36; if (b === 0) b = 36;
    rw.ident = [('0' + a).slice(-2), ('0' + b).slice(-2)];
    return rw;
  }
  function local(rw, x, z) {
    var dx = x - rw.x, dz = z - rw.z;
    return { along: dx * rw.dir[0] + dz * rw.dir[1], across: dx * rw.right[0] + dz * rw.right[1] };
  }
  function segDist(x, z, ax, az, bx, bz) {
    var ex = bx - ax, ez = bz - az, t = FA.clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
    var px = ax + ex * t - x, pz = az + ez * t - z;
    return Math.sqrt(px * px + pz * pz);
  }

  // ------------------------------------------------------------------ one airport's terrain design (local coords)
  function Field(ap) {
    this.ap = ap; this.biome = ap.biome; this.noise = new FA.Noise(ap.seed);
    this.runways = ap.runways.map(function (r) { var o = makeRunway(r, 0, 0, ap); o.x = r.x; o.z = r.z; return o; });
    var lines = (ap.valleys || []).slice();
    this.runways.forEach(function (rw) {
      var e = rw.len / 2 + 6500;
      lines.push([[rw.x - rw.dir[0] * e, rw.z - rw.dir[1] * e], [rw.x + rw.dir[0] * e, rw.z + rw.dir[1] * e]]);
    });
    this.lines = lines;
  }
  Field.prototype = {
    corridorDist: function (x, z, extraLen, extraWid) {
      var best = 1e9;
      for (var k = 0; k < this.runways.length; k++) {
        var rw = this.runways[k], l = local(rw, x, z);
        var d = Math.max(Math.abs(l.along) - (rw.len / 2 + extraLen), Math.abs(l.across) - (rw.wid / 2 + extraWid), 0);
        if (d < best) best = d;
      }
      return best;
    },
    valleyDist: function (x, z) {
      var best = 1e9, L = this.lines;
      for (var v = 0; v < L.length; v++) for (var k = 0; k < L[v].length - 1; k++) {
        var d = segDist(x, z, L[v][k][0], L[v][k][1], L[v][k + 1][0], L[v][k + 1][1]);
        if (d < best) best = d;
      }
      return best;
    },
    rawHeight: function (x, z) {
      var n = this.noise, h;
      switch (this.biome) {
        case 'plains':
          return 250 + (n.fbm(x / 4200, z / 4200, 4) - 0.5) * 110 + (n.fbm(x / 900, z / 900, 3) - 0.5) * 16;
        case 'mountains': {
          var d = this.valleyDist(x, z) + (n.n(x / 700, z / 700) - 0.5) * 300;
          return 650 + (n.fbm(x / 3000, z / 3000, 3) - 0.5) * 40 + (n.ridged(x / 3600, z / 3600, 5) * 1350 + 120) * FA.smooth(320, 1800, d);
        }
        case 'island': {
          var best = 0, ang = 120 * FA.DEG, ca = Math.sin(ang), sa = -Math.cos(ang), isl = this.ap.islands, vd = null;
          for (var k = 0; k < isl.length; k++) {
            var I = isl[k], dx = x - I[0], dz = z - I[1];
            if (Math.abs(dx) > I[2] * 1.6 || Math.abs(dz) > I[2] * 1.6) continue;
            var a = dx * ca + dz * sa, b = -dx * sa + dz * ca;
            var e = Math.sqrt((a / I[2]) * (a / I[2]) + (b / I[3]) * (b / I[3])) * (1 + (n.fbm(x / 900, z / 900, 3) - 0.5) * 0.45);
            if (e < 1) {
              if (vd === null) vd = this.valleyDist(x, z);
              var v = (1 - e) * (34 + I[4] * n.fbm(x / 1500 + k, z / 1500, 4) * (1 - e) * 1.6 * FA.smooth(250, 900, vd));
              if (v > best) best = v;
            }
          }
          if (best <= 0) return -6 - FA.clamp(n.fbm(x / 2000, z / 2000) * 60, 0, 40);
          return best - 6 + (n.n(x / 300, z / 300) - 0.5) * 3;
        }
        case 'desert': {
          var m = n.fbm(x / 2600, z / 2600, 4), mesa = 0;
          if (m > 0.55) mesa = (FA.smooth(0.56, 0.6, m) * 170 + FA.smooth(0.67, 0.7, m) * 130) * FA.smooth(500, 1400, Math.min(this.corridorDist(x, z, 900, 150), this.valleyDist(x, z)));
          return 1300 + (n.fbm(x / 6000, z / 6000, 3) - 0.5) * 90 + mesa + (n.fbm(x / 420, z / 420, 2) - 0.5) * 12;
        }
        case 'arctic': {
          var dv = this.valleyDist(x, z) + (n.n(x / 800, z / 800) - 0.5) * 350;
          return 120 + (n.fbm(x / 2500, z / 2500, 3) - 0.5) * 30 + (n.ridged(x / 3200, z / 3200, 5) * 1700 + 180) * FA.smooth(380, 1700, dv);
        }
      }
      return 0;
    },
    color: function (x, z, h, slope) {
      var n = this.noise, c;
      switch (this.biome) {
        case 'plains': return null; // farmland: same as the background
        case 'mountains':
          c = [0.30, 0.46, 0.22];
          c = mix(c, [0.16, 0.29, 0.16], FA.smooth(700, 760, h) * (1 - FA.smooth(1500, 1650, h)));
          c = mix(c, [0.45, 0.44, 0.42], FA.clamp(FA.smooth(0.65, 1.1, slope) + FA.smooth(1550, 1750, h), 0, 1));
          return mix(c, [0.93, 0.95, 0.98], FA.smooth(1820, 1920, h + (n.n(x / 300, z / 300) - 0.5) * 200) * (1 - FA.smooth(1.1, 1.6, slope) * 0.6));
        case 'island':
          if (h < 0) return mix([0.30, 0.72, 0.66], [0.10, 0.30, 0.45], FA.smooth(0, -30, h));
          if (h < 9) return [0.86, 0.80, 0.60];
          return mix([0.24, 0.52, 0.22], [0.16, 0.38, 0.16], FA.smooth(20, 80, h));
        case 'desert':
          c = mix([0.80, 0.56, 0.36], [0.86, 0.70, 0.50], n.n(x / 500, z / 500));
          return mix(c, [0.60, 0.31, 0.21], FA.clamp(FA.smooth(0.4, 0.9, slope) + FA.smooth(1440, 1480, h) * 0.6, 0, 1));
        case 'arctic':
          c = mix([0.90, 0.93, 0.97], [0.80, 0.86, 0.94], n.n(x / 400, z / 400));
          return mix(c, [0.33, 0.34, 0.38], FA.smooth(0.85, 1.3, slope));
      }
      return null;
    }
  };

  // ------------------------------------------------------------------ the region
  function Region() {
    var self = this;
    this.noise = new FA.Noise(777);
    this.water = 0;
    this.LAT = 2000 / 24;          // lattice spacing of the finest terrain tiles (m)
    this.EXTENT = 96000;           // tiles cover -96..96 km
    this.hcache = {}; this.hcacheN = 0;
    this.airports = FA.AIRPORTS.map(function (def, i) {
      var ap = { def: def, idx: i, id: def.id, name: def.name, biome: def.biome, x: def.ox, z: def.oz, R: def.R, fuel: def.fuel };
      ap.field = new Field(def);
      return ap;
    });
    this.runways = [];
    this.airports.forEach(function (ap) {
      ap.runways = ap.def.runways.map(function (r, k) { var rw = makeRunway(r, ap.x, ap.z, ap); rw.idx = k; return rw; });
      ap.runways.forEach(function (rw) { self.runways.push(rw); });
    });
    // runway elevations that follow the ground
    this.runways.forEach(function (rw) { if (rw.elev === 'auto') rw.elev = Math.max(self.blendRaw(rw.x, rw.z), 4); });
    this.buildRoads();
    this.airports.forEach(function (ap) { self.buildAirport(ap); });
    this.tiles = new FA.Tiles(this);
  }

  Region.prototype = {
    local: local,
    toWorld: function (rw, along, across) {
      return [rw.x + rw.dir[0] * along + rw.right[0] * across, rw.z + rw.dir[1] * along + rw.right[1] * across];
    },
    // ------- terrain height (analytic) -------
    weights: function (x, z) {
      var out = [];
      for (var i = 0; i < this.airports.length; i++) {
        var ap = this.airports[i], dx = x - ap.x, dz = z - ap.z, w = Math.exp(-(dx * dx + dz * dz) / (ap.R * ap.R));
        if (w > 0.002) out.push([ap, w]);
      }
      return out;
    },
    bgHeight: function (x, z) {
      var n = this.noise;
      var land = 250 + (n.fbm(x / 6000, z / 6000, 4) - 0.5) * 170 + (n.fbm(x / 900, z / 900, 3) - 0.5) * 16;
      var sea = -32 - n.fbm(x / 3000, z / 3000, 2) * 20;
      return FA.lerp(land, sea, FA.smooth(44000, 62000, (x + z) * 0.7071));
    },
    blendRaw: function (x, z) {
      var W = this.weights(x, z), wb = 0.06, hs = wb * this.bgHeight(x, z), ws = wb;
      for (var i = 0; i < W.length; i++) { var ap = W[i][0]; hs += W[i][1] * ap.field.rawHeight(x - ap.x, z - ap.z); ws += W[i][1]; }
      return hs / ws;
    },
    finalHeight: function (x, z) {
      var h = this.blendRaw(x, z), T3 = Math.tan(3 * FA.DEG) * 0.4, k, rw, l;
      for (k = 0; k < this.runways.length; k++) {
        rw = this.runways[k];
        var dx = x - rw.x, dz = z - rw.z;
        if (dx * dx + dz * dz > 64e6) continue; // > 8 km away
        l = local(rw, x, z);
        // terrain under both approach paths stays below the 3-degree glide path
        var out = Math.abs(l.along) - rw.len / 2;
        if (out > 0 && out < 7000) {
          var wgt = 1 - FA.smooth(180, 700, Math.abs(l.across)), allowed = rw.elev + out * T3;
          if (wgt > 0 && h > allowed) h -= (h - allowed) * wgt;
        }
        // flat around the runway, wider than one terrain cell
        var small = rw.surface !== 'asphalt';
        var dOut = Math.max(Math.abs(l.along) - (rw.len / 2 + (small ? 220 : 260)), Math.abs(l.across) - (rw.wid / 2 + 160));
        var t = dOut <= 0 ? 1 : 1 - FA.smooth(0, small ? 260 : 380, dOut);
        if (t > 0) h = h + (rw.elev - h) * t;
      }
      var roadH = null;
      for (k = 0; k < this.roads.length; k++) {
        rw = this.roads[k];
        var ex = x - rw.x, ez = z - rw.z;
        if (ex * ex + ez * ez > (rw.len / 2 + 500) * (rw.len / 2 + 500)) continue;
        l = local(rw, x, z);
        var dOutR = Math.max(Math.abs(l.along) - rw.len / 2 - 100, Math.abs(l.across) - (rw.wid / 2 + 100));
        var tr = dOutR <= 0 ? 1 : 1 - FA.smooth(0, 160, dOutR), re = this.roadElev(rw, l.along);
        if (tr >= 1) roadH = roadH === null ? re : Math.min(roadH, re);
        else if (tr > 0) h = h + (re - h) * tr;
      }
      return roadH !== null ? roadH : h;
    },
    // height of the drawn ground (matches the finest terrain tiles exactly)
    latticeH: function (i, j) {
      var key = i * 100003 + j, v = this.hcache[key];
      if (v === undefined) {
        if (this.hcacheN > 40000) { this.hcache = {}; this.hcacheN = 0; }
        v = this.hcache[key] = this.finalHeight(i * this.LAT, j * this.LAT); this.hcacheN++;
      }
      return v;
    },
    heightAt: function (x, z) {
      var gx = x / this.LAT, gz = z / this.LAT, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
      var h00 = this.latticeH(i, j), h11 = this.latticeH(i + 1, j + 1);
      if (fx >= fz) { var h10 = this.latticeH(i + 1, j); return h00 + (h10 - h00) * fx + (h11 - h10) * fz; }
      var h01 = this.latticeH(i, j + 1); return h00 + (h11 - h01) * fx + (h01 - h00) * fz;
    },
    groundAt: function (x, z) { var h = this.heightAt(x, z); return h < this.water ? this.water : h; },
    slopeAt: function (x, z) {
      var e = 6, dx = this.heightAt(x + e, z) - this.heightAt(x - e, z), dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
      return Math.sqrt(dx * dx + dz * dz) / (2 * e);
    },
    runwayAt: function (x, z) {
      var lists = [this.runways, this.roads];
      for (var q = 0; q < 2; q++) for (var k = 0; k < lists[q].length; k++) {
        var rw = lists[q][k], dx = x - rw.x, dz = z - rw.z;
        if (dx * dx + dz * dz > (rw.len / 2 + 50) * (rw.len / 2 + 50)) continue;
        var l = local(rw, x, z);
        if (Math.abs(l.along) <= rw.len / 2 + 2 && Math.abs(l.across) <= rw.wid / 2 + 2) return { rw: rw, along: l.along, across: l.across };
      }
      return null;
    },
    surfaceAt: function (x, z) {
      var r = this.runwayAt(x, z);
      if (r) return r.rw.surface;
      if (this.heightAt(x, z) < this.water + 0.05) return 'water';
      return 'terrain';
    },
    nearestAirport: function (x, z) {
      var best = null, bd = 1e18;
      this.airports.forEach(function (ap) { var d = (ap.x - x) * (ap.x - x) + (ap.z - z) * (ap.z - z); if (d < bd) { bd = d; best = ap; } });
      return best;
    },
    biomeAt: function (x, z) {
      var W = this.weights(x, z), best = 'plains', bw = 0.06;
      if ((x + z) * 0.7071 > 55000) best = 'island';
      W.forEach(function (p) { if (p[1] > bw) { bw = p[1]; best = p[0].biome; } });
      return best;
    },
    colorAt: function (x, z, h, slope) {
      var W = this.weights(x, z), wb = 0.06, c = this.bgColor(x, z, h, slope), cs = [c[0] * wb, c[1] * wb, c[2] * wb], ws = wb;
      for (var i = 0; i < W.length; i++) {
        var ap = W[i][0], fc = ap.field.color(x - ap.x, z - ap.z, h, slope) || c;
        cs[0] += fc[0] * W[i][1]; cs[1] += fc[1] * W[i][1]; cs[2] += fc[2] * W[i][1]; ws += W[i][1];
      }
      c = [cs[0] / ws, cs[1] / ws, cs[2] / ws];
      // mowed grass near runways, gray shoulders along roads
      var g = this.nearRunway(x, z);
      if (g < 200 && h > 1 && this.biomeAt(x, z) !== 'desert' && this.biomeAt(x, z) !== 'arctic') c = mix([0.40, 0.57, 0.28], c, FA.smooth(0, 200, g));
      var v = this.noise.n(x / 140, z / 140) * 0.12 - 0.06;
      return [FA.clamp(c[0] + v, 0, 1), FA.clamp(c[1] + v, 0, 1), FA.clamp(c[2] + v, 0, 1)];
    },
    bgColor: function (x, z, h, slope) {
      var n = this.noise;
      if (h < 0) return mix([0.30, 0.72, 0.66], [0.10, 0.30, 0.45], FA.smooth(0, -30, h));
      if (h < 7) return [0.86, 0.80, 0.60];
      var cell = Math.floor(x / 420 + n.n(x / 900, z / 900) * 0.8) * 7 + Math.floor(z / 380 + n.n(z / 900, x / 900) * 0.8) * 13;
      var pal = [[0.36, 0.52, 0.24], [0.66, 0.60, 0.34], [0.29, 0.45, 0.20], [0.45, 0.37, 0.25], [0.40, 0.56, 0.27], [0.55, 0.55, 0.30]];
      var c = pal[((cell % 6) + 6) % 6];
      return slope > 0.25 ? mix(c, [0.30, 0.42, 0.22], 0.6) : c;
    },
    nearRunway: function (x, z) {
      var best = 1e9;
      for (var k = 0; k < this.runways.length; k++) {
        var rw = this.runways[k], dx = x - rw.x, dz = z - rw.z;
        if (dx * dx + dz * dz > 9e6) continue;
        var l = local(rw, x, z), d = Math.max(Math.abs(l.along) - (rw.len / 2 + 150), Math.abs(l.across) - (rw.wid / 2 + 70), 0);
        if (d < best) best = d;
      }
      return best;
    },
    clearForTrees: function (x, z) {
      for (var k = 0; k < this.runways.length; k++) {
        var rw = this.runways[k], dx = x - rw.x, dz = z - rw.z;
        if (dx * dx + dz * dz > 81e6) continue;
        var l = local(rw, x, z);
        if (Math.abs(l.along) < rw.len / 2 + 1300 && Math.abs(l.across) < rw.wid / 2 + 120) return false;
      }
      for (k = 0; k < this.roads.length; k++) {
        var r = this.roads[k], ex = x - r.x, ez = z - r.z;
        if (ex * ex + ez * ez > (r.len / 2 + 200) * (r.len / 2 + 200)) continue;
        var lr = local(r, x, z);
        if (Math.abs(lr.along) < r.len / 2 + 20 && Math.abs(lr.across) < 45) return false;
      }
      for (k = 0; k < this.airports.length; k++) {
        var t = this.airports[k].town;
        if (Math.abs(x - t.x) < 700 && Math.abs(z - t.z) < 700) return false;
      }
      return true;
    },
    treeAt: function (x, z, h, slope, rnd) {
      var b = this.biomeAt(x, z), n = this.noise, dens = n.fbm(x / 1500, z / 1500, 3);
      switch (b) {
        case 'plains': return dens > 0.58 && slope < 0.4 && h > 2 ? { kind: 'round', col: [0.20, 0.36, 0.16] } : null;
        case 'mountains': return h < 1500 && h > 660 && slope < 0.9 && dens > 0.38 ? { kind: 'pine', col: [0.12, 0.26, 0.14] } : null;
        case 'island': return h > 3 && h < 90 && dens > 0.35 ? { kind: 'round', col: [0.20, 0.48, 0.18] } : null;
        case 'desert': return dens > 0.5 && slope < 0.2 && rnd() < 0.5 ? { kind: 'shrub', col: [0.42, 0.46, 0.25] } : null;
        case 'arctic': return h < 420 && h > 2 && slope < 0.7 && dens > 0.45 ? { kind: 'pine', col: [0.12, 0.22, 0.16] } : null;
      }
      return null;
    },

    // ------- roads -------
    buildRoads: function () {
      var self = this; this.roads = [];
      FA.ROADS.forEach(function (rd) {
        var pts = [];
        // split into pieces of at most 1.5 km
        for (var i = 0; i < rd.pts.length - 1; i++) {
          var a = rd.pts[i], b = rd.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 1500);
          for (var k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
        }
        pts.push(rd.pts[rd.pts.length - 1]);
        // gently smoothed road elevations that follow the ground
        var el = pts.map(function (p) { return Math.max(self.blendRaw(p[0], p[1]), 3); });
        for (var pass = 0; pass < 3; pass++) el = el.map(function (e, i) { return i === 0 || i === el.length - 1 ? e : (el[i - 1] + 2 * e + el[i + 1]) / 4; });
        for (i = 0; i < pts.length - 1; i++) {
          var p = pts[i], q = pts[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
          var hdg = FA.vecHdg(q[0] - p[0], q[1] - p[1]);
          var seg = makeRunway({ name: rd.name, x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, hdg: hdg, len: len, wid: 14, elev: (el[i] + el[i + 1]) / 2, surface: 'road' }, 0, 0, null);
          seg.e0 = el[i]; seg.e1 = el[i + 1]; seg.road = true;
          self.roads.push(seg);
        }
      });
    },
    roadElev: function (rw, along) { var t = FA.clamp(along / rw.len + 0.5, 0, 1); return rw.e0 + (rw.e1 - rw.e0) * t; },

    // ------- airport buildings, towns and lights (world coordinates) -------
    buildAirport: function (ap) {
      var self = this, mb = new FA.MeshBuilder(), rnd = FA.rng(ap.def.seed * 7 + 3);
      var main = ap.runways[0];
      ap.houseLights = []; ap.lights = []; ap.papis = [];
      ap.town = { x: ap.def.town.x + ap.x, z: ap.def.town.z + ap.z };
      function place(along, across, fn) { var p = self.toWorld(main, along, across); fn(p[0], main.elev, p[1], Math.atan2(main.dir[1], main.dir[0])); }
      var side = -(main.wid / 2);
      [-330, -270, -210].forEach(function (a) { place(a, side - 100, function (x, y, z, rot) { mb.box(x, y, z, 26, 10, 22, rot, [0.62, 0.66, 0.70], [0.52, 0.55, 0.6]); }); });
      place(-40, side - 104, function (x, y, z, rot) { mb.box(x, y, z, 54, 8, 18, rot, [0.86, 0.84, 0.80], [0.5, 0.5, 0.52]); });
      place(110, side - 96, function (x, y, z, rot) {
        mb.box(x, y, z, 5, 18, 5, rot, [0.82, 0.82, 0.80]); mb.box(x, y + 18, z, 8, 4, 8, rot, [0.20, 0.30, 0.40]); mb.box(x, y + 22, z, 9, 0.8, 9, rot, [0.5, 0.5, 0.52]);
        ap.towerTop = [x, y + 21, z];
      });
      // fuel truck
      place(-150, side - 70, function (x, y, z, rot) { mb.box(x, y, z, 8, 2.8, 2.6, rot, [0.86, 0.20, 0.18], [0.9, 0.9, 0.9]); });
      var roofs = [[0.62, 0.25, 0.20], [0.40, 0.30, 0.25], [0.35, 0.37, 0.42], [0.55, 0.42, 0.30]];
      var walls = [[0.92, 0.90, 0.85], [0.85, 0.80, 0.70], [0.80, 0.84, 0.86], [0.95, 0.93, 0.88]];
      for (var i = 0; i < 70; i++) {
        var ang = rnd() * Math.PI * 2, dist = Math.sqrt(rnd()) * 650;
        var x = ap.town.x + Math.cos(ang) * dist, z = ap.town.z + Math.sin(ang) * dist;
        if (this.nearRunway(x, z) < 250) continue;
        var h = this.heightAt(x, z);
        if (h < 2 || this.slopeAt(x, z) > 0.25) continue;
        var sx = 8 + rnd() * 8, sz = 7 + rnd() * 6, sy = 4 + rnd() * 3, rot = Math.round(rnd() * 4) * Math.PI / 4;
        mb.box(x, h - 1, z, sx, sy + 1, sz, rot, walls[i % 4]);
        mb.roof(x, h + sy, z, sx, sz, 3 + rnd() * 2, rot, ap.biome === 'arctic' ? [0.9, 0.92, 0.95] : roofs[i % 4]);
        ap.houseLights.push([x, h + 2.5, z]);
      }
      ap.objectData = mb.array();
      // runway lights and glide path lights
      ap.runways.forEach(function (rw) {
        function push(along, across, col, size, yOff) {
          var p = self.toWorld(rw, along, across), y = rw.elev;
          if (Math.abs(along) > rw.len / 2 + 1) y = self.groundAt(p[0], p[1]);
          ap.lights.push({ p: [p[0], y + (yOff || 0.6), p[1]], c: col, s: size || 1.2 });
        }
        var big = rw.surface === 'asphalt', half = rw.len / 2, a, k;
        var edge = big ? [1.0, 0.92, 0.72] : [1.0, 0.8, 0.45];
        for (a = -half; a <= half + 0.1; a += 60) { push(a, -rw.wid / 2 - 2, edge); push(a, rw.wid / 2 + 2, edge); }
        for (k = -rw.wid / 2; k <= rw.wid / 2 + 0.1; k += big ? 4 : 5) { push(-half - 1, k, [0.35, 1.0, 0.45]); push(half + 1, k, [0.35, 1.0, 0.45]); }
        if (big) [-1, 1].forEach(function (s) {
          for (a = 60; a <= 480; a += 30) {
            for (k = -4; k <= 4; k += 2) push(s * (half + a), k, [1, 1, 0.95], 1.0, 1.5);
            if (a === 300) for (k = -14; k <= 14; k += 2) push(s * (half + a), k, [1, 1, 0.95], 1.0, 1.5);
          }
        });
        [0, 1].forEach(function (end) {
          var s = end === 0 ? 1 : -1, along = s * (-half + 300), lights = [];
          for (var i = 0; i < 4; i++) { var p = self.toWorld(rw, along, s * -(rw.wid / 2 + 14 + i * 9)); lights.push([p[0], rw.elev + 1.0, p[1]]); }
          ap.papis.push({ rw: rw, end: end, lights: lights, dirSign: s });
        });
      });
    }
  };

  // ------------------------------------------------------------------ terrain tiles
  // Quadtree: level 0 tiles are 16 km, level 3 tiles are 2 km. Every tile has 24x24 cells.
  var N = 24, ROOT = 16000, MAXL = 3;
  function Tiles(W) { this.W = W; this.map = {}; this.queue = []; this.building = null; this.frame = 0; this.count = 0; }
  Tiles.prototype = {
    key: function (l, i, j) { return l + ':' + i + ':' + j; },
    get: function (l, i, j) {
      var k = this.key(l, i, j), t = this.map[k];
      if (!t) { t = this.map[k] = { l: l, i: i, j: j, size: ROOT / (1 << l), ready: false, queued: false, used: 0 }; t.x0 = i * t.size; t.z0 = j * t.size; this.count++; }
      return t;
    },
    request: function (t, prio) { t.prio = prio; if (!t.ready && !t.queued) { t.queued = true; this.queue.push(t); } },
    // which tiles to draw this frame (and request any missing detail)
    select: function (cam, maxDist) {
      var out = [], self = this, cx = cam.pos[0], cz = cam.pos[2], f = cam.f, R = Math.ceil((maxDist + ROOT) / ROOT);
      var i0 = Math.floor(cx / ROOT), j0 = Math.floor(cz / ROOT), lim = this.W.EXTENT / ROOT;
      this.frame++;
      function visit(t) {
        var hx = t.x0 + t.size / 2 - cx, hz = t.z0 + t.size / 2 - cz, d = Math.sqrt(hx * hx + hz * hz), rad = t.size * 0.72;
        if (d - rad > maxDist) return;
        if (d > rad * 1.2 && (hx * f[0] + hz * f[2]) / d < -0.45 && d - rad > 300) return; // behind the camera
        var split = t.l < MAXL && d < t.size * 1.35 + Math.max(0, cam.pos[1] - 2500) * 0.5;
        if (split) {
          var kids = [], ok = true, ci = t.i * 2, cj = t.j * 2;
          for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) { var k = self.get(t.l + 1, ci + a, cj + b); kids.push(k); if (!k.ready) { ok = false; self.request(k, d); } }
          if (ok) { kids.forEach(visit); return; }
        }
        if (t.ready) { t.used = self.frame; out.push(t); } else self.request(t, d - 1e5);
      }
      for (var i = i0 - R; i <= i0 + R; i++) for (var j = j0 - R; j <= j0 + R; j++) {
        if (i < -lim || j < -lim || i >= lim || j >= lim) continue;
        visit(this.get(0, i, j));
      }
      return out;
    },
    // build queued tiles for up to `ms` milliseconds
    work: function (ms) {
      var t0 = performance.now();
      while (performance.now() - t0 < ms) {
        if (!this.building) {
          if (!this.queue.length) return;
          this.queue.sort(function (a, b) { return a.prio - b.prio; });
          this.building = this.queue.shift();
          this.building.row = 0; this.building.H = new Float32Array((N + 3) * (N + 3));
        }
        var t = this.building, S = N + 3, c = t.size / N, W = this.W;
        if (t.row < S) {
          for (var i = 0; i < S; i++) t.H[t.row * S + i] = W.finalHeight(t.x0 + (i - 1) * c, t.z0 + (t.row - 1) * c);
          t.row++;
        } else { this.finish(t); this.building = null; }
      }
    },
    prebuild: function (cam, maxDist) {
      for (var guard = 0; guard < 6; guard++) {
        this.select(cam, maxDist);
        if (!this.queue.length && !this.building) break;
        this.work(1e9);
      }
    },
    finish: function (t) {
      var W = this.W, S = N + 3, H = t.H, c = t.size / N, V1 = N + 1;
      var skirt = c * 0.6 + 15, nv = V1 * V1 + 4 * V1;
      var data = new Float32Array(nv * 9), o = 0, i, j;
      for (j = 0; j < V1; j++) for (i = 0; i < V1; i++) {
        var x = t.x0 + i * c, z = t.z0 + j * c, h = H[(j + 1) * S + i + 1];
        var nrm = V.norm([H[(j + 1) * S + i] - H[(j + 1) * S + i + 2], 2 * c, H[j * S + i + 1] - H[(j + 2) * S + i + 1]]);
        var slope = Math.sqrt(Math.max(0, 1 - nrm[1] * nrm[1])) / nrm[1], col = W.colorAt(x, z, h, slope);
        data[o++] = x; data[o++] = h; data[o++] = z; data[o++] = nrm[0]; data[o++] = nrm[1]; data[o++] = nrm[2]; data[o++] = col[0]; data[o++] = col[1]; data[o++] = col[2];
      }
      // skirts hang below the tile edges so neighbouring tiles of different detail never show gaps
      var edges = [];
      for (i = 0; i < V1; i++) edges.push(i, (V1 - 1) * V1 + i, i * V1, i * V1 + V1 - 1);
      for (var e = 0; e < edges.length; e++) {
        var src = edges[e] * 9;
        for (var q = 0; q < 9; q++) data[o + q] = data[src + q];
        data[o + 1] -= skirt; o += 9;
      }
      var idx = [];
      for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
        var a = j * V1 + i, b = a + 1, cc = a + V1, d = cc + 1;
        idx.push(a, cc, d, a, d, b);
      }
      var base = V1 * V1;
      for (i = 0; i < N; i++) {
        var top = [i, i + 1], bot = [(V1 - 1) * V1 + i, (V1 - 1) * V1 + i + 1], lef = [i * V1, (i + 1) * V1], rig = [i * V1 + V1 - 1, (i + 1) * V1 + V1 - 1];
        var sk = [base + i * 4, base + (i + 1) * 4];
        idx.push(top[0], sk[0], sk[1], top[0], sk[1], top[1]);
        idx.push(bot[0], sk[0] + 1, sk[1] + 1, bot[0], sk[1] + 1, bot[1]);
        idx.push(lef[0], sk[0] + 2, sk[1] + 2, lef[0], sk[1] + 2, lef[1]);
        idx.push(rig[0], sk[0] + 3, sk[1] + 3, rig[0], sk[1] + 3, rig[1]);
      }
      t.data = data; t.idx = new Uint16Array(idx);
      var hmin = 1e9, hmax = -1e9; for (i = 0; i < H.length; i++) { if (H[i] < hmin) hmin = H[i]; if (H[i] > hmax) hmax = H[i]; }
      t.hmin = hmin; t.hmax = hmax;
      // trees on the finest tiles
      if (t.l === MAXL) {
        var mb = new FA.MeshBuilder(), rnd = FA.rng((t.i * 7919) ^ (t.j * 104729) ^ 0x5bd1e995), tries = 260;
        for (var k = 0; k < tries; k++) {
          var tx = t.x0 + rnd() * t.size, tz = t.z0 + rnd() * t.size;
          var gi = (tx - t.x0) / c, gj = (tz - t.z0) / c, ii = Math.floor(gi), jj = Math.floor(gj);
          var th = H[(jj + 1) * S + ii + 1] + (H[(jj + 1) * S + ii + 2] - H[(jj + 1) * S + ii + 1]) * (gi - ii) + (H[(jj + 2) * S + ii + 1] - H[(jj + 1) * S + ii + 1]) * (gj - jj);
          var sl = Math.hypot(H[(jj + 1) * S + ii + 2] - H[(jj + 1) * S + ii + 1], H[(jj + 2) * S + ii + 1] - H[(jj + 1) * S + ii + 1]) / c;
          var tr = W.treeAt(tx, tz, th, sl, rnd);
          if (!tr || !W.clearForTrees(tx, tz)) continue;
          var sc = 0.7 + rnd() * 0.7, r0 = rnd() * 6;
          if (tr.kind === 'pine') mb.cone(tx, th - 1, tz, 3.2 * sc, 16 * sc, 5, tr.col, r0);
          else if (tr.kind === 'round') { mb.cone(tx, th - 1, tz, 4.5 * sc, 7 * sc, 5, tr.col, r0); mb.cone(tx, th + 6 * sc, tz, 4.5 * sc, -3 * sc, 5, [tr.col[0] * 1.2, tr.col[1] * 1.2, tr.col[2] * 1.2], r0); }
          else mb.cone(tx, th - 0.4, tz, 1.8 * sc, 2.2 * sc, 4, tr.col, r0);
        }
        t.trees = mb.count() ? mb.array() : null;
      }
      t.H = null; t.ready = true; t.queued = false;
    },
    reset: function () { this.map = {}; this.queue = []; this.building = null; this.count = 0; },
    // free tiles that haven't been drawn for a while
    trim: function (gl) {
      if (this.count < 420) return;
      var self = this, old = this.frame - 900;
      Object.keys(this.map).forEach(function (k) {
        var t = self.map[k];
        if (t.l > 0 && t.ready && t.used < old && !t.queued) {
          if (t.gpu && gl) { gl.deleteBuffer(t.gpu.vb); gl.deleteBuffer(t.gpu.ib); if (t.gpu.tb) gl.deleteBuffer(t.gpu.tb); }
          delete self.map[k]; self.count--;
        }
      });
    }
  };

  FA.Tiles = Tiles;
  FA.Region = Region;
})();
