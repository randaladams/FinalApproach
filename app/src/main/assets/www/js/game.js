'use strict';
// Flight session: spawning, controls, physics stepping, scoring, achievements, cameras.

(function () {
  var V = FA.V, D = FA.DEG;
  var PAPI_ANG = [3.5, 3.17, 2.83, 2.5];

  function Game(renderer, audio) {
    this.R = renderer; this.A = audio;
    this.worlds = {};
    this.plane = new FA.Aircraft();
    this.keys = {};
    this.ctl = { pitch: 0, roll: 0, assist: true };
    this.camMode = 0; // 0 chase, 1 cockpit, 2 tower, 3 look left, 4 look right (Menu cycles: chase, cockpit, left, right, tower)
    this.toasts = [];
    this.messages = [];
    this.active = false;
  }

  // one connected world for everything (built once)
  Game.prototype.getWorld = function () {
    if (!this.region) this.region = new FA.Region();
    return this.region;
  };

  // ------------------------------------------------------------------ environment
  Game.prototype.computeEnv = function (wx, tm, world, rnd, ap) {
    var e = {}, ov = { clear: 0, cloudy: 0.3, windy: 0.15, rain: 0.8, fog: 0.65, snow: 0.7, storm: 1 }[wx.id];
    var se = tm.sunElev * D, sa = tm.sunAz * D;
    var sunDir = [Math.cos(se) * Math.sin(sa), Math.sin(se), -Math.cos(se) * Math.cos(sa)];
    var night = tm.id === 'night';
    var P;
    if (tm.id === 'day') P = { zen: [0.22, 0.45, 0.80], hor: [0.68, 0.80, 0.92], sun: [1.0, 0.96, 0.88], sky: [0.40, 0.46, 0.56], gnd: [0.30, 0.27, 0.23], cloud: [1, 1, 1], glow: [1, 0.9, 0.7] };
    else if (tm.id === 'sunset') P = { zen: [0.20, 0.26, 0.48], hor: [0.98, 0.60, 0.36], sun: [1.0, 0.62, 0.36], sky: [0.34, 0.30, 0.36], gnd: [0.24, 0.17, 0.14], cloud: [1.0, 0.76, 0.62], glow: [1, 0.55, 0.25] };
    else P = { zen: [0.012, 0.02, 0.05], hor: [0.05, 0.07, 0.12], sun: [0.20, 0.23, 0.32], sky: [0.06, 0.07, 0.11], gnd: [0.03, 0.03, 0.045], cloud: [0.12, 0.13, 0.17], glow: [0, 0, 0] };
    var b = night ? 0.12 : (tm.id === 'sunset' ? 0.55 : 1);
    var grayZ = V.scale([0.46, 0.49, 0.54], b), grayH = V.scale([0.64, 0.67, 0.70], b);
    if (wx.id === 'storm') { grayZ = V.scale([0.26, 0.28, 0.32], b); grayH = V.scale([0.40, 0.42, 0.45], b); }
    e.zenith = V.lerp(P.zen, grayZ, ov);
    e.horizon = V.lerp(P.hor, grayH, ov);
    e.sunCol = V.scale(P.sun, 1 - ov * 0.72);
    e.skyAmb = V.lerp(P.sky, V.scale([0.62, 0.64, 0.68], b), ov * 0.8);
    e.gndAmb = P.gnd;
    e.cloudCol = ov > 0.5 ? V.lerp(P.cloud, V.scale(wx.id === 'storm' ? [0.42, 0.44, 0.48] : [0.74, 0.76, 0.80], night ? 0.15 : b), 0.85) : P.cloud;
    e.sunGlow = P.glow;
    e.sunVis = night ? 0 : 1 - ov;
    e.stars = night ? 1 - ov * 0.9 : 0;
    var me = (tm.moonElev || 30) * D, ma = (tm.moonAz || 120) * D;
    e.moonDir = [Math.cos(me) * Math.sin(ma), Math.sin(me), -Math.cos(me) * Math.cos(ma)];
    e.sunDir = night ? e.moonDir : sunDir;
    e.fogCol = e.horizon.slice();
    e.fogDen = 1.732 / wx.vis;
    e.skyFog = Math.min(ov, 0.9);
    e.night = night;
    var main = ap.runways[0];
    e.cloudBase = main.elev + (wx.id === 'cloudy' ? 850 : 1150) + rnd() * 200;
    e.layerAlt = main.elev + wx.layer;
    e.lightsOn = night || tm.id === 'sunset' || wx.vis < 8000;
    e.lightK = night ? 1 : 0.65;
    return e;
  };

  // ------------------------------------------------------------------ start
  Game.prototype.startFlight = function (o) {
    var S = FA.Save.data;
    this.opts = o;
    var world = this.world = this.getWorld();
    if (this.R.world !== world) this.R.setWorld(world);
    var ap0 = this.startAp = world.airports[o.ap];
    var wx = this.wx = FA.WEATHER[o.wx], tm = this.tm = FA.TIMES[o.tm];
    var rnd = this.rnd = FA.rng(Math.floor(Math.random() * 1e9));
    this.env = this.computeEnv(wx, tm, world, rnd, ap0);
    this.env.wind = [0, 0, 0];
    this.R.setWeather(wx, this.env, rnd);

    var rw = ap0.runways[o.runway || 0] || ap0.runways[0];
    // wind
    var spd = wx.wind[0] + rnd() * (wx.wind[1] - wx.wind[0]);
    var from;
    if (wx.cross) from = rw.hdg + (rnd() < 0.5 ? 1 : -1) * (55 + rnd() * 30);
    else from = rw.hdg + (rnd() < 0.5 ? 0 : 180) + (rnd() * 2 - 1) * 65;
    from = (from + 360) % 360;
    this.wind = { from: from, kt: spd, gust: wx.gust, dir: V.scale([-FA.hdgVec(from)[0], 0, -FA.hdgVec(from)[1]], 1) };
    var hv = FA.hdgVec(from), end = (hv[0] * rw.dir[0] + hv[1] * rw.dir[1]) >= 0 ? 0 : 1;
    if (o.end !== undefined) end = o.end;
    // never start an approach that runs into terrain: try the other end, otherwise start higher
    var climbOver = 0;
    if (o.start === 'final') {
      var dMax = (FA.APPROACH_DIST[FA.Save.data.settings.approachDist] || 3704) + 400;
      var c0 = this.approachClearance(world, rw, end, dMax);
      if (c0 < 0) {
        var c1 = this.approachClearance(world, rw, 1 - end, dMax);
        if (c1 >= 0 && o.end === undefined) end = 1 - end;
        else climbOver = -Math.min(c0, c1 >= 0 ? c0 : c1) ;
      }
    }
    var s = end === 0 ? 1 : -1, landHdg = end === 0 ? rw.hdg : (rw.hdg + 180) % 360;
    var aim = rw.surface === 'asphalt' ? 300 : Math.min(120, rw.len * 0.2);
    var P = this.plane, p, y;
    if (o.start === 'runway') {
      p = world.toWorld(rw, s * (-rw.len / 2 + 22), 0);
      P.reset({ pos: [p[0], rw.elev + 1.35, p[1]], hdg: landHdg, speed: 0, onGround: true, gear: true, flaps: rw.surface === 'asphalt' ? 0 : 1, throttle: 0 });
    } else if (o.start === 'final') {
      var Dd = FA.APPROACH_DIST[FA.Save.data.settings.approachDist] || 3704;
      // a little randomness: off the centerline, a bit high or low, angled, faster or slower
      var latOff = (rnd() * 2 - 1) * Dd * 0.02, vOff = (rnd() * 2 - 1) * Dd * Math.tan(0.35 * D);
      p = world.toWorld(rw, s * (-rw.len / 2 + aim - Dd), latOff);
      y = rw.elev + 1.35 + Dd * Math.tan(3 * D) + vOff + climbOver;
      y = Math.max(y, world.groundAt(p[0], p[1]) + 50);
      var spd0 = 36 + (rnd() * 2 - 1) * 2.5;
      P.reset({ pos: [p[0], y, p[1]], hdg: (landHdg + (rnd() * 2 - 1) * 4 + 360) % 360, pitch: 1, speed: spd0, vs: -spd0 * Math.tan(3 * D), gear: true, flaps: 1, throttle: 0.36 });
    } else {
      var off = 7000, ang = (landHdg + 180 + 25) % 360, hvv = FA.hdgVec(ang), th = world.toWorld(rw, s * (-rw.len / 2), 0);
      p = [th[0] + hvv[0] * off, th[1] + hvv[1] * off];
      var clear = 0;
      for (var k = 0; k <= 10; k++) { var q = [p[0] + (th[0] - p[0]) * k / 10, p[1] + (th[1] - p[1]) * k / 10]; clear = Math.max(clear, world.groundAt(q[0], q[1])); }
      y = Math.max(rw.elev + 760, clear + 450);
      P.reset({ pos: [p[0], y, p[1]], hdg: FA.vecHdg(th[0] - p[0], th[1] - p[1]), speed: 50, gear: false, flaps: 0, throttle: 0.68 });
    }
    P.fuel = o.fuel !== undefined ? o.fuel : 1;
    this.engineOut = null; this.airTime = 0; this.simSpeed = 1; this.refuel = null;
    this.mission = null; this.destAp = null; this.destRw = null; this.snaps = []; this.divert = null;
    // make sure the ground around the start is ready before the first frame
    world.tiles.prebuild({ pos: P.pos, f: P.f }, Math.min(30000, wx.vis + 2000));
    this.ctl.pitch = 0; this.ctl.roll = 0; this.ctl.assist = S.settings.assist;
    this.keys = {}; this.selectDown = null;
    this.time = 0; this.camSmooth = null; this.towerPt = null;
    this.flight = {
      startedOnGround: P.onGround, airborneSince: P.onGround ? null : 0, liftoffRunway: null,
      everAirborne: !P.onGround, firstFlightDone: false, landing: null, rollout: null, stoppedT: 0,
      rollAcc: 0, rollIdle: 0, loop: { stage: 0, t: 0 }, stall: null, lowPass: null, callouts: {}, lastTouch: -10,
      crashed: false, crashT: 0, reportShown: false
    };
    if (!P.onGround) this.flight.liftoffRunway = null;
    this.toasts = []; this.messages = []; this.smoke = [];
    this.lightningT = 8 + rnd() * 10; this.R.flash = 0; this.bolt = null;
    S.stats.flights++; FA.Save.save();
    this.active = true; this.mode = 'flight';
    var lbl = rw.ident[end];
    if (o.start === 'runway') this.say(rw.name + ' · Runway ' + lbl, 'Hold ' + FA.keyLabel('FASTFWD') + ' for full power. At 50 kt press ' + FA.pitchUpKey() + ' to lift off.', 7);
    else if (o.start === 'final') this.say('Final approach · Runway ' + lbl, 'Follow the glide path lights: two white, two red. Gear is down.', 7);
    else this.say('Fly to ' + rw.name + ' · Runway ' + lbl, 'Follow the arrow at the top left. Lower the gear (' + FA.keyLabel('PLAYPAUSE') + ') before landing.', 7);
    this.target = { rw: rw, end: end };
    this.preferRw = rw;
    this.rings = null; if (this.R && this.R.setMarks) this.R.setMarks(null, null); this.marksOn = false;
  };

  Game.prototype.makeBolt = function () {
    var r = this.rnd, P = this.plane, W = this.world;
    var fh = V.norm([P.f[0], 0, P.f[2]]), ang = Math.atan2(fh[0], -fh[2]) + (r() - 0.5) * 2.2; // mostly in front
    var dist = 2500 + r() * 4500, x = P.pos[0] + Math.sin(ang) * dist, z = P.pos[2] - Math.cos(ang) * dist;
    var bottom = W.groundAt(x, z), top = this.R.layerAlt !== null && this.R.layerAlt !== undefined ? this.R.layerAlt : this.env.cloudBase;
    if (top - bottom < 300) top = bottom + 700;
    function strand(x0, y0, z0, y1, n, wob) {
      var pts = [[x0, y0, z0]];
      for (var i = 1; i <= n; i++) { x0 += (r() - 0.5) * wob; z0 += (r() - 0.5) * wob; pts.push([x0, y0 + (y1 - y0) * i / n, z0]); }
      return pts;
    }
    var main = strand(x, top, z, bottom, 18, 110), strands = [main];
    for (var b = 0; b < 3; b++) {
      var k = 2 + Math.floor(r() * 9), p0 = main[k];
      strands.push(strand(p0[0], p0[1], p0[2], p0[1] - (top - bottom) * (0.15 + r() * 0.2), 5, 150));
    }
    // sprites along each strand
    var pts = [];
    strands.forEach(function (s, si) {
      for (var i = 0; i < s.length - 1; i++) {
        var a = s[i], c = s[i + 1], n = Math.max(1, Math.round(V.len(V.sub(c, a)) / 9));
        for (var j = 0; j < n; j++) pts.push({ p: V.lerp(a, c, j / n), w: si === 0 ? 1 : 0.6 });
      }
    });
    return { pts: pts, top: [x, top, z], dist: dist, age: 0 };
  };

  // smallest margin (m) between the 3-degree glide path and the terrain, minus what's needed; < 0 means blocked
  Game.prototype.approachClearance = function (world, rw, end, dMax) {
    var s = end === 0 ? 1 : -1, aim = rw.surface === 'asphalt' ? 300 : Math.min(120, rw.len * 0.2), worst = 1e9;
    for (var d = 400; d <= (dMax || 5200); d += 50) {
      var q = world.toWorld(rw, s * (-rw.len / 2 + aim - d), 0), glide = rw.elev + d * Math.tan(3 * D);
      var need = Math.min(90, glide - rw.elev) * 0.6;
      worst = Math.min(worst, glide - world.groundAt(q[0], q[1]) - need);
    }
    return worst;
  };

  // ---- glide path rings: one every 300 m along the 3-degree path to the target runway ----
  Game.prototype.updateRings = function () {
    var P = this.plane, S = FA.Save.data.settings, W = this.world;
    if (!S.rings || !this.target) { if (this.rings) { this.rings = null; this.R.setRings(null); } return; }
    if (P.onGround) { if (this.rings && this.rings.used) { this.rings = null; this.R.setRings(null); } return; }
    var t = this.target, rw = t.rw, end = t.end, key = rw.idx + '-' + end, s = end === 0 ? 1 : -1;
    var aim = rw.surface === 'asphalt' ? 300 : Math.min(120, rw.len * 0.2), tan3 = Math.tan(3 * D);
    var l = W.local(rw, P.pos[0], P.pos[2]), dA = -(s * l.along - (-rw.len / 2 + aim)), lat = s * l.across;
    if (!this.rings || this.rings.key !== key) {
      var list = [];
      for (var d = 7500; d >= 200; d -= 300) {
        var c = W.toWorld(rw, s * (-rw.len / 2 + aim - d), 0);
        list.push({ d: d, c: [c[0], rw.elev + 1.35 + d * tan3, c[1]], r: 9 + d * 0.0025, state: d > dA ? -1 : 0 });
      }
      this.rings = { key: key, list: list, right: [rw.right[0] * s, 0, rw.right[1] * s], prev: dA, dirty: true, used: false };
    }
    var R = this.rings;
    if (Math.abs(lat) < 2500 && R.prev > dA) {
      for (var i = 0; i < R.list.length; i++) {
        var g = R.list[i];
        if (g.state === 0 && R.prev > g.d && dA <= g.d) {
          var off = Math.sqrt(lat * lat + Math.pow(P.pos[1] - g.c[1], 2));
          g.state = off <= g.r ? 1 : 2; R.dirty = true; R.used = true;
          if (g.state === 1) this.A.tone(1250, 0.12, 0.05, 'sine');
        }
      }
    }
    R.prev = dA;
    if (R.dirty) { this.R.setRings(R.list, R.right); R.dirty = false; }
  };
  Game.prototype.ringScore = function () {
    if (!this.rings) return null;
    var hit = 0, tot = 0;
    this.rings.list.forEach(function (g) { if (g.state === 1) hit++; if (g.state >= 1) tot++; });
    return tot ? { hit: hit, total: tot } : null;
  };

  // ---- engine failure (rare, random on long flights; or the test setting) and running out of fuel ----
  Game.prototype.engineCheck = function (dt) {
    var P = this.plane, S = FA.Save.data.settings;
    if (!P.onGround) this.airTime += dt;
    if (this.engineOut) return;
    var why = null;
    if (P.fuel <= 0) why = 'fuel';
    else if (S.engineTest && this.airTime > 30 && P.agl > 150) why = 'test';
    else if (this.airTime > 480 && P.agl > 200 && Math.random() < dt / (60 * 400)) why = 'random'; // ~0.25% per minute after 8 min aloft
    if (why) this.failEngine(why);
  };
  Game.prototype.failEngine = function (why) {
    this.engineOut = why; this.plane.engineFailed = true; this.simSpeed = 1;
    this.plane.vtrim = 33.5; // flight assist settles onto best glide speed (65 kt) when you let go
    this.A.sputter();
    this.say(why === 'fuel' ? 'Out of fuel!' : 'Engine failure!', 'Glide at about 65 kt and pick a runway, a road or a flat field.', 8);
  };
  // refuel while stopped at an airport that has fuel
  Game.prototype.refuelTick = function (dt) {
    var P = this.plane, f = this.flight;
    if (!P.onGround || V.len([P.vel[0], 0, P.vel[2]]) > 0.5 || this.engineOut || !f.canRefuel) { this.refuel = null; return; }
    var r = this.world.runwayAt(P.pos[0], P.pos[2]), ap = r && r.rw.airport;
    if (!ap || !ap.fuel || P.fuel > 0.995) { if (this.refuel && this.refuel.active) { this.refuel.active = false; this.refuel.done = true; this.say('Tanks full', 'Ready when you are.', 4); } return; }
    if (!this.refuel) this.refuel = { t: 0, ap: ap };
    this.refuel.t += dt;
    if (this.refuel.t > 2) { this.refuel.active = true; P.fuel = Math.min(1, P.fuel + dt * 0.12); f.refueled = true; }
  };
  // flight speed (1x/2x/4x) only applies high up and away from airports
  // Flight speed 2x/4x only runs when it's safe to skip ahead:
  // in the air with the engine running, at least 2.7 NM (5 km) from the runway you're heading to,
  // and no ground within 2 NM (3.7 km) ahead or below that comes within 400 ft of your path.
  // Clouds and weather don't count. Ground further than 2 NM away is ignored.
  // Once it drops to 1x it waits until things have been clear for 10 seconds, so it doesn't flicker.
  var SPEED_LOOK = 3704, SPEED_CLEAR = 120;
  Game.prototype.speedNow = function () {
    var P = this.plane, t = this.target, why = '';
    if (this.simSpeed <= 1) { this.speedWhy = ''; return 1; }
    if (this.mode !== 'flight' || P.onGround) why = 'on ground';
    else if (this.engineOut) why = 'engine out';
    else if (t && t.dist < 5000) why = 'near runway';
    else {
      if (!this.aheadT || this.time - this.aheadT > 1 || this.time < this.aheadT) {
        this.aheadT = this.time; this.aheadBlocked = false;
        var vx = P.vel[0], vz = P.vel[2], gs = Math.hypot(vx, vz) || 1;
        for (var d = 0; d <= SPEED_LOOK; d += 200) {
          var gx = P.pos[0] + vx / gs * d, gz = P.pos[2] + vz / gs * d;
          var yAt = P.pos[1] + Math.min(P.vel[1], 0) * (d / gs);
          if (this.world.groundAt(gx, gz) + SPEED_CLEAR > yAt) { this.aheadBlocked = true; break; }
        }
      }
      if (this.aheadBlocked) why = 'terrain within 2 NM';
    }
    var now = performance.now() / 1000;
    if (why) { this.speedClearAt = now + 10; this.speedWhy = why; return 1; }
    if (this.speedClearAt && now < this.speedClearAt) { this.speedWhy = 'resuming'; return 1; }
    this.speedWhy = '';
    return this.simSpeed;
  };
  Game.prototype.continueAfterStop = function () { // free flight: keep flying from where you stopped
    var f = this.flight; this.mode = 'flight'; f.reportShown = false; f.landing = null; f.rollout = null; this.keys = {};
  };

  Game.prototype.nearAirports = function (pos, r) {
    return this.world.airports.filter(function (ap) { return Math.abs(ap.x - pos[0]) < r && Math.abs(ap.z - pos[2]) < r; });
  };
  Game.prototype.here = function () { return this.world.nearestAirport(this.plane.pos[0], this.plane.pos[2]); };

  Game.prototype.say = function (title, text, dur) { this.messages = [{ title: title, text: text, t: dur || 4 }]; };
  Game.prototype.toast = function (title, sub, kind) { this.toasts.push({ title: title, sub: sub, kind: kind || 'ach', t: 4.5 }); };

  Game.prototype.award = function (id) {
    if (FA.Save.unlock(id)) {
      var d = FA.Save.def(id);
      this.toast(d.name, d.desc, 'ach');
      this.A.chime();
      if (this.flight) (this.flight.earned = this.flight.earned || []).push(id);
      return true;
    }
    return false;
  };

  // ------------------------------------------------------------------ input
  Game.prototype.onKey = function (name, down) {
    var P = this.plane;
    if (down) this.keys[name] = true; else delete this.keys[name];
    if (this.mode !== 'flight') return;
    if (!down) {
      if (name === 'SELECT' && this.selectDown !== null) {
        var held = this.time - this.selectDown, wheels = P.onGround && P.gearPos > 0.85;
        if (wheels && held < 0.5) {
          // on the ground: tap steps the brakes Light -> Medium -> Hard -> Off
          P.brakeLevel = (P.brakeLevel + 1) % 4; this.A.click();
        } else if (!wheels && held < 0.5 || wheels && held >= 0.5) {
          P.flaps = (P.flaps + 1) % 3; this.A.motor();
        }
        this.selectDown = null;
      }
      if (name === 'MENU' && this.menuAt && !this.menuLong) { var CYC = [0, 1, 3, 4, 2]; this.camMode = CYC[(CYC.indexOf(this.camMode) + 1) % CYC.length]; this.camSmooth = null; this.towerPt = null; this.A.click(); }
      if (name === 'MENU') this.menuAt = 0;
      return;
    }
    switch (name) {
      case 'SELECT': this.selectDown = this.time; break;
      case 'PLAYPAUSE':
        if (P.onGround) { this.say('Gear', 'The gear stays down on the ground.', 2); break; }
        P.gearDown = !P.gearDown; this.A.motor(); break;
      case 'MENU': {
        // tap: change the view (on release). Hold half a second: open the map.
        var self = this, at = this.menuAt = performance.now(); this.menuLong = false;
        setTimeout(function () { if (self.keys.MENU && self.menuAt === at && self.mode === 'flight' && self.active) { self.menuLong = true; if (window.FA_map) FA_map(); } }, 500);
        break;
      }
      case 'FASTFWD': P.throttle = Math.min(1, P.throttle + 0.05); if (P.brakeLevel) { P.brakeLevel = 0; this.say('Brakes released', 'Adding power releases the brakes.', 2); } break;
      case 'REWIND': P.throttle = Math.max(0, P.throttle - 0.05); break;
    }
  };

  // ------------------------------------------------------------------ update
  Game.prototype.update = function (dt) {
    if (!this.active) return;
    var P = this.plane, K = this.keys, f = this.flight, self = this;
    this.time += dt;
    var S = FA.Save.data;
    if (this.mode === 'flight' && !f.crashed) {
      // controls
      var pilot = S.settings.pitchMode === 'pilot';
      var tp = (K.UP ? 1 : 0) - (K.DOWN ? 1 : 0);
      if (pilot) tp = -tp;
      var tr = (K.RIGHT ? 1 : 0) - (K.LEFT ? 1 : 0);
      this.ctl.pitch += FA.clamp(tp - this.ctl.pitch, -dt * (tp === 0 ? 5 : 2.2), dt * (tp === 0 ? 5 : 2.2));
      this.ctl.roll += FA.clamp(tr - this.ctl.roll, -dt * 5, dt * 5);
      this.ctl.rollKey = tr;
      this.ctl.assist = S.settings.assist;
      if (K.FASTFWD) P.throttle = Math.min(1, P.throttle + dt * 0.45);
      this.engineCheck(dt);
      this.refuelTick(dt);
      if (K.REWIND) P.throttle = Math.max(0, P.throttle - dt * 0.45);
      if (!P.onGround) P.brakeLevel = 0;

      // wind + turbulence
      var w = this.wind, t = this.time;
      var gustK = w.gust * (0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.71 + 1.3));
      var prof = FA.clamp(0.55 + P.agl / 600, 0.55, 1);
      var ms = (w.kt + gustK) / FA.KT * prof;
      var turb = this.wx.turb * (0.6 + 0.4 * prof);
      var bio = this.world.biomeAt(P.pos[0], P.pos[2]);
      if (bio === 'mountains' || bio === 'arctic') turb += 0.12;
      var env = { wind: V.scale(w.dir, ms), turb: P.onGround ? turb * 0.3 : turb, world: this.world };
      // touchdown/rollout helper: the nose wheel lines up with the runway you're on (assist on)
      if (this.ctl.assist && (P.onGround || P.agl < 3)) { var rA = this.world.runwayAt(P.pos[0], P.pos[2]); if (rA) env.rwAlign = { hdg: rA.rw.hdg, across: rA.across }; }
      this.windNow = { kt: (w.kt + gustK) * prof, from: w.from };
      this.env.wind = env.wind;

      var steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
      for (var i = 0; i < steps; i++) {
        var ev = P.step(h, this.ctl, env);
        if (ev) this.handleEvent(ev);
        if (f.crashed) break;
      }
      this.track(dt);
      this.updateRings();
      if (this.missionTick) this.missionTick(dt);
      if (this.missionSnap) this.missionSnap();
    } else if (f.crashed) {
      f.crashT += dt;
      if (f.crashT > 2.2 && !f.reportShown) { f.reportShown = true; this.mode = 'crash'; if (this.onCrash) this.onCrash(f.crashInfo); }
    }
    // smoke
    for (i = this.smoke.length - 1; i >= 0; i--) {
      var s = this.smoke[i]; s.t += dt; s.p[1] += dt * (3 + s.t * 2); s.s += dt * 6;
      if (s.t > 6) this.smoke.splice(i, 1);
    }
    if (f.crashed && f.crashT < 4 && Math.random() < dt * 14) {
      this.smoke.push({ p: [P.pos[0] + (Math.random() - 0.5) * 6, P.pos[1], P.pos[2] + (Math.random() - 0.5) * 6], s: 6, t: 0 });
    }
    // lightning
    if (this.wx.lightning) {
      this.lightningT -= dt;
      if (this.lightningT < 0) {
        // a lightning bolt out in the sky (the screen itself never flashes); can be turned off in Settings
        this.lightningT = 10 + this.rnd() * 18;
        if (FA.Save.data.settings.lightning !== 'off') this.bolt = this.makeBolt();
        this.A.thunder(this.bolt ? this.bolt.dist / 340 * 0.6 + 0.3 : 1.5, 0.6 + this.rnd() * 0.4);
      }
      if (this.bolt) { this.bolt.age += dt; if (this.bolt.age > 0.7) this.bolt = null; }
    }
    this.R.flash = 0;
    // toasts/messages timers
    this.toasts.forEach(function (q, k) { if (k === 0) q.t -= dt; });
    if (this.toasts.length && this.toasts[0].t <= 0) this.toasts.shift();
    this.messages.forEach(function (q) { q.t -= dt; });
    this.messages = this.messages.filter(function (q) { return q.t > 0; });
  };

  // ------------------------------------------------------------------ events: touchdown / liftoff
  Game.prototype.handleEvent = function (ev) {
    var f = this.flight, P = this.plane, W = this.world;
    if (ev.type === 'liftoff') {
      f.airborneSince = this.time;
      if (f.refueled) { this.award('pit_stop'); f.refueled = false; }
      f.canRefuel = false;
      if (f.reportShown) { f.reportShown = false; f.landing = null; f.rollout = null; }
      var r = W.runwayAt(P.pos[0], P.pos[2]);
      if (!f.everAirborne || f.landing) f.liftoffRunway = r ? r.rw : null;
      f.everAirborne = true;
      return;
    }
    if (ev.type !== 'touchdown') return;
    var airTime = f.airborneSince === null ? 0 : this.time - f.airborneSince;
    var bounce = airTime < 2.5 && (this.time - f.lastTouch) < 6;
    f.lastTouch = this.time;
    var fpm = ev.vs * FA.FPM, bank = Math.abs(ev.bank) / D, pitch = ev.pitch / D, kt = ev.gs * FA.KT;
    var rwHit = W.runwayAt(ev.x, ev.z);
    // ---- crash checks ----
    var why = null;
    if (ev.surface === 'water') why = 'You landed in the water.';
    else if (!ev.gear) why = 'Gear-up landing. Lower the gear with ' + FA.keyLabel('PLAYPAUSE') + ' before touchdown.';
    else if (ev.vs > 4.2) why = 'Hit the ground too hard (' + FA.fmtInt(fpm) + ' fpm). Aim for under 500 fpm.';
    else if (bank > 12) why = 'A wingtip hit the ground. Keep the wings level when you touch down.';
    else if (pitch < -6) why = 'Nose-first impact. Raise the nose slightly just before touchdown.';
    else if (kt > 125) why = 'Touched down far too fast (' + Math.round(kt) + ' kt).';
    else if (!rwHit && (ev.slope > 0.18 || kt > 62)) why = ev.slope > 0.18 ? 'The ground was too rough and steep to land on.' : 'Touched down too fast for a field (' + Math.round(kt) + ' kt). Slow to about 55 kt for an off-field landing.';
    else if (rwHit && rwHit.rw.road && kt > 70) why = 'Too fast for a highway landing (' + Math.round(kt) + ' kt).';
    if (why) { this.crash(why); return; }
    if (bounce && f.landing) { f.landing.bounced = true; this.A.touchdown(0.5); return; }
    if (!f.everAirborne || airTime < 1.5) { this.A.touchdown(0.3); return; }
    this.A.touchdown(FA.clamp(ev.vs / 3, 0.2, 1));

    // ---- valid landing ----
    var road = rwHit && rwHit.rw.road;
    var L = { fpm: fpm, kt: kt, ias: ev.ias * FA.KT, bank: bank, onRunway: !!rwHit && !road, road: !!road, airport: rwHit && !road ? rwHit.rw.airport.name : W.nearestAirport(ev.x, ev.z).name, earned: [] };
    f.earned = [];
    if (rwHit && !road) {
      var rw = rwHit.rw, hv = FA.hdgVec(ev.hdg), end = (hv[0] * rw.dir[0] + hv[1] * rw.dir[1]) >= 0 ? 0 : 1, s = end === 0 ? 1 : -1;
      var dist = s * rwHit.along + rw.len / 2, aim = rw.surface === 'asphalt' ? 300 : Math.min(120, rw.len * 0.2);
      var landHdg = end === 0 ? rw.hdg : (rw.hdg + 180) % 360;
      var xw = Math.abs(Math.sin((this.wind.from - landHdg) * D)) * this.windNow.kt;
      var hw = Math.cos((this.wind.from - landHdg) * D) * this.windNow.kt;
      L.rw = rw; L.end = end; L.ident = rw.ident[end]; L.dist = dist; L.aim = aim; L.offset = s * rwHit.across;
      L.crosswind = xw; L.headwind = hw; L.runwayName = rw.name; L.surface = rw.surface;
      // score
      var sc = 0;
      sc += fpm < 60 ? 400 : fpm < 120 ? 370 : fpm < 240 ? 320 : fpm < 400 ? 230 : fpm < 600 ? 120 : 40;
      var off = Math.abs(L.offset);
      sc += off < 2 ? 200 : off < 4 ? 160 : off < 8 ? 100 : 30;
      var tdz = Math.abs(dist - aim);
      sc += tdz < 60 ? 200 : tdz < 200 ? 150 : (dist > 0 && dist < rw.len * 0.5) ? 80 : 20;
      sc += bank < 2 ? 100 : bank < 5 ? 70 : 30;
      var vref = 62; // kt
      sc += (L.ias > vref * 0.85 && L.ias < vref * 1.15) ? 100 : (L.ias < vref * 1.3 ? 60 : 30);
      L.score = sc;
      L.grade = sc >= 860 ? 'A' : sc >= 720 ? 'B' : sc >= 560 ? 'C' : sc >= 400 ? 'D' : 'F';
      // achievements
      var st = FA.Save.data.stats;
      st.landings++;
      if (st.softest === null || fpm < st.softest) st.softest = Math.max(0, Math.round(fpm));
      st.airports[rw.airport.id] = 1;
      if (L.grade === 'A') st.aStreak++; else st.aStreak = 0;
      FA.Save.save();
      this.award('wheels_down');
      if (fpm < 60) this.award('butter');
      if (st.aStreak >= 3) this.award('smooth_operator');
      if (off < 1.83) this.award('centerline');
      if (rw.surface === 'asphalt' && tdz < 30) this.award('on_numbers');
      if (this.wx.precip === 'rain') this.award('rain');
      if (this.wx.precip === 'snow') this.award('snow');
      if (this.wx.id === 'fog') this.award('fog');
      if (this.wx.id === 'storm') this.award('storm');
      if (xw >= 10) this.award('crosswind');
      if (this.tm.id === 'night') this.award('night');
      if (this.tm.id === 'sunset') this.award('sunset');
      if (Object.keys(st.airports).length >= 5) this.award('globetrotter');
      if (rw.surface !== 'asphalt') this.award('bush_pilot');
      if (f.liftoffRunway && f.liftoffRunway !== rw) this.award('hopper');
      if (f.tngRw === rw) { this.award('circuit'); this.circuitT = this.time; f.tngRw = null; }
      this.toast('Touchdown · ' + Math.round(fpm) + ' fpm', 'Grade ' + L.grade + ' · ' + this.offsetText(L.offset) + ' · score ' + sc, 'land');
    } else {
      L.grade = '—'; L.score = 0; L.field = !road;
      if (road) { L.runwayName = rwHit.rw.name; this.award('highway'); }
      if (this.engineOut) this.award('dead_stick');
      this.toast(road ? 'Highway landing on ' + rwHit.rw.name : 'Field landing', this.engineOut ? 'Engine out, and everyone walked away!' : 'Not on a runway, so it is not graded', 'land');
    }
    if (this.engineOut && L.onRunway) this.award('dead_stick');
    L.earned = f.earned;
    L.rings = this.ringScore();
    f.landing = L;
    if (L.onRunway) this.say('Brakes', 'Tap Select to brake: light, medium, hard.', 4);
    f.rollout = { t: 0 };
    f.stoppedT = 0;
  };

  Game.prototype.offsetText = function (m) {
    var ft = Math.abs(m) * FA.FT;
    if (ft < 1) return 'on centerline';
    return Math.round(ft) + ' ft ' + (m < 0 ? 'left' : 'right');
  };

  Game.prototype.crash = function (why) {
    var f = this.flight, P = this.plane;
    f.crashed = true; f.crashT = 0; f.crashInfo = { reason: why };
    P.vel = [0, 0, 0]; P.engine = 0; P.throttle = 0;
    FA.Save.data.stats.crashes++; FA.Save.data.stats.aStreak = 0; FA.Save.save();
    this.A.crash();
    this.shake = 1.2;
  };

  // ------------------------------------------------------------------ per-frame tracking (achievements, rollout)
  Game.prototype.track = function (dt) {
    var P = this.plane, f = this.flight, e = P.euler(), kt = P.ias * FA.KT, W = this.world;
    if (!P.onGround) FA.Save.data.stats.flightTime += dt;
    // first flight
    if (!P.onGround && f.airborneSince !== null && this.time - f.airborneSince > 3 && P.agl > 10 && !f.firstFlightDone) {
      f.firstFlightDone = true;
      if (f.startedOnGround || f.landing) this.award('first_flight');
    }
    if (P.pos[1] * FA.FT > 10000) this.award('high_flyer');
    if (kt >= 160) this.award('speed');
    // barrel roll
    if (!P.onGround) {
      if (Math.abs(P.p) > 0.4) { f.rollAcc += P.p * dt; f.rollIdle = 0; }
      else { f.rollIdle += dt; if (f.rollIdle > 1.5) f.rollAcc = 0; }
      if (Math.abs(f.rollAcc) >= Math.PI * 2 - 0.1) { this.award('barrel_roll'); f.rollAcc = 0; }
      // loop: nose up through vertical, inverted, nose down, level again
      var L = f.loop; L.t += dt;
      if (L.stage > 0 && L.t > 30) { L.stage = 0; }
      if (L.stage === 0 && P.f[1] > 0.85) { L.stage = 1; L.t = 0; }
      else if (L.stage === 1 && P.u[1] < -0.5) L.stage = 2;
      else if (L.stage === 2 && P.f[1] < -0.6) L.stage = 3;
      else if (L.stage === 3 && Math.abs(P.f[1]) < 0.4 && P.u[1] > 0.6) { this.award('loop'); L.stage = 0; }
      // stall recovery
      if (P.stalled && P.agl > 152 && !f.stall) f.stall = { t: 0 };
      if (f.stall) {
        if (P.stalled) f.stall.t = 0; else f.stall.t += dt;
        if (f.stall.t > 2.5 && P.ias > P.stallSpeed() * 1.15 && P.agl > 40) { this.award('stall_recovery'); f.stall = null; }
      }
      // low pass over a runway
      var rh = W.runwayAt(P.pos[0], P.pos[2]);
      if (rh && P.agl < 15.2 && kt >= 80) f.lowPass = { t: this.time };
      if (f.lowPass && this.time - f.lowPass.t > 2.5) {
        if (this.time - f.lastTouch > 4) this.award('low_pass');
        f.lowPass = null;
      }
      // altitude callouts on approach
      if (P.vel[1] < -0.5 && P.gearPos > 0.9) {
        var feet = P.agl * FA.FT, marks = [500, 100, 50, 30, 20, 10];
        for (var i = 0; i < marks.length; i++) {
          var m = marks[i];
          if (feet < m && feet > m - 25 && !f.callouts[m]) { f.callouts[m] = this.time; this.callout = { text: String(m), t: 1.2 }; this.A.beep(); }
        }
      } else if (P.agl * FA.FT > 600) f.callouts = {};
    }
    // go-around: below 200 ft on an approach, then climb back above 500 ft without touching down
    if (!P.onGround) {
      var tg = this.target;
      if (tg && tg.gs !== undefined && tg.dist < 4000 && P.agl < 61 && P.vel[1] < 0 && P.gearPos > 0.5) f.gaArm = this.time;
      if (f.gaArm && P.agl > 152 && P.vel[1] > 0 && f.lastTouch < f.gaArm) { this.award('go_around'); this.goAroundT = this.time; f.gaArm = null; }
    }
    if (f.gaArm && P.onGround) f.gaArm = null;
    if (this.callout) { this.callout.t -= dt; if (this.callout.t <= 0) this.callout = null; }
    // rollout after a landing
    if (f.landing && f.rollout) {
      if (!P.onGround) {
        if (P.agl > 15 && this.time - f.lastTouch > 2) {
          if (f.landing.onRunway) { this.award('touch_go'); f.tngRw = f.landing.rw; if (this.missionTouchGo) this.missionTouchGo(f.landing); }
          f.landing = null; f.rollout = null; f.liftoffRunway = null;
          var rr = W.runwayAt(P.pos[0], P.pos[2]);
          f.firstFlightDone = true;
        }
      } else {
        var gs = V.len([P.vel[0], 0, P.vel[2]]);
        if (gs < 1.0) f.stoppedT += dt; else f.stoppedT = 0;
        if (f.stoppedT > 1.0 && !f.reportShown) {
          var onRw = W.runwayAt(P.pos[0], P.pos[2]);
          if (onRw && f.landing.onRunway) { this.award('full_stop'); f.landing.stopDist = (f.landing.stopDist || 0); }
          f.landing.stoppedOnRunway = !!onRw;
          f.landing.earned = f.earned || [];
          f.landing.stopRw = onRw ? onRw.rw : null;
          f.canRefuel = true; // only after landing somewhere, not at the start of a flight
          f.reportShown = true; this.divert = null; // landed somewhere: map guidance is done
          if (this.mission) this.missionStop(f.landing);
          else { this.mode = 'report'; if (this.onReport) this.onReport(f.landing); }
        }
      }
    }
    if (f.landing && P.onGround && f.landing.rw) {
      var l = W.local(f.landing.rw, P.pos[0], P.pos[2]);
      f.landing.stopDist = Math.max(0, (f.landing.end === 0 ? l.along : -l.along) + f.landing.rw.len / 2 - f.landing.dist);
    }
  };

  // ------------------------------------------------------------------ target runway + approach info
  // chosen on the map: guide to this runway, strip or stretch of highway until you land somewhere
  Game.prototype.setDivert = function (p) {
    if (!p) { this.divert = null; this.say('Guidance', 'Back to your normal target.', 3); return; }
    var rw = p.rw;
    if (rw.road) { // highways are long: aim for the stretch nearest you, as a 1,600 m piece
      var l = this.world.local(rw, p.x, p.z);
      rw = { name: rw.name, x: p.x, z: p.z, hdg: rw.hdg, len: 1600, wid: rw.wid, surface: 'road', road: true, main: false, dir: rw.dir, right: rw.right, ident: rw.ident,
        elev: this.world.roadElev(rw, l.along), airport: null, idx: rw.idx };
    }
    this.divert = { rw: rw, name: p.name };
    this.say('Guiding you to ' + p.name, 'Follow the arrow at the top left. ' + (p.kind === 'Highway' ? 'Land along the road.' : ''), 5);
  };

  Game.prototype.updateTarget = function () {
    var P = this.plane, W = this.world, best = null, fh = V.norm([P.f[0], 0, P.f[2]]), self = this;
    (this.divert ? [this.divert.rw] : W.runways).forEach(function (rw) {
      for (var end = 0; end < 2; end++) {
        var s = end === 0 ? 1 : -1, th = W.toWorld(rw, s * (-rw.len / 2), 0);
        var dx = th[0] - P.pos[0], dz = th[1] - P.pos[2], d = Math.sqrt(dx * dx + dz * dz);
        var align = fh[0] * rw.dir[0] * s + fh[2] * rw.dir[1] * s;
        var score = d + (1 - align) * 2500 + (rw.main ? 0 : 1500) - (rw === self.preferRw ? 9000 : 0) - (self.destAp && rw.airport === self.destAp ? 1e7 : 0) - (self.destRw === rw ? 5e6 : 0);
        if (!best || score < best.score) best = { rw: rw, end: end, score: score, dist: d, th: th };
      }
    });
    if (P.onGround) { var r = W.runwayAt(P.pos[0], P.pos[2]); if (r && !r.rw.road && !this.divert && !(this.destAp && r.rw.airport !== this.destAp)) { var al = fh[0] * r.rw.dir[0] + fh[2] * r.rw.dir[1]; best.rw = r.rw; best.end = al >= 0 ? 0 : 1; } }
    var rw = best.rw, end = best.end, s = end === 0 ? 1 : -1, aim = rw.surface === 'asphalt' ? 300 : Math.min(120, rw.len * 0.2);
    var th = W.toWorld(rw, s * (-rw.len / 2), 0), l = W.local(rw, P.pos[0], P.pos[2]);
    var distAim = -(s * l.along - (-rw.len / 2 + aim)), lateral = s * l.across;
    var dx = th[0] - P.pos[0], dz = th[1] - P.pos[2];
    var t = { rw: rw, end: end, ident: rw.ident[end], dist: Math.sqrt(dx * dx + dz * dz), brg: FA.vecHdg(dx, dz), landHdg: end === 0 ? rw.hdg : (rw.hdg + 180) % 360 };
    if (distAim > 150 && distAim < 14000 && Math.abs(lateral) < distAim * 0.6 + 200 && !P.onGround) {
      var gsAng = Math.atan2(P.pos[1] - 1.35 - rw.elev, distAim) / D;
      t.gs = FA.clamp((gsAng - 3) / 0.7, -2.5, 2.5);       // dots, + = high
      t.loc = FA.clamp(Math.atan2(lateral, distAim) / D / 1.25, -2.5, 2.5); // dots, + = right of centerline
    }
    this.target = t;
    return t;
  };

  // ------------------------------------------------------------------ camera
  Game.prototype.camera = function (dt) {
    var P = this.plane, W = this.world, cam;
    var shake = this.flight && this.flight.crashed ? Math.max(0, 1 - this.flight.crashT / 1.5) : 0;
    if (this.camMode === 1) {
      var c5 = Math.cos(5 * D), s5 = Math.sin(5 * D);
      var f = V.norm(V.sub(V.scale(P.f, c5), V.scale(P.u, s5))), u = V.norm(V.add(V.scale(P.u, c5), V.scale(P.f, s5)));
      var eye = V.add(V.add(V.add(P.pos, V.scale(P.u, 0.78)), V.scale(P.f, 1.3)), V.scale(P.r, -0.3));
      cam = { pos: eye, r: P.r, u: u, f: f, fov: 62 * D, near: 0.35 };
    } else if (this.camMode === 3 || this.camMode === 4) {
      // looking out the side window over the wing, a little downward
      var sd = this.camMode === 4 ? 1 : -1, dn = 14 * D;
      var side = V.scale(P.r, sd);
      var lf = V.norm(V.sub(V.add(V.scale(side, Math.cos(dn)), V.scale(P.f, 0.55)), V.scale(P.u, Math.sin(dn))));
      var eyeS = V.add(V.add(V.add(P.pos, V.scale(P.u, 0.75)), V.scale(P.f, 0.8)), V.scale(P.r, sd * 0.72));
      var lr = V.norm(V.cross(lf, P.u)), lu = V.cross(lr, lf);
      cam = { pos: eyeS, r: lr, u: lu, f: lf, fov: 68 * D, near: 0.25 };
    } else if (this.camMode === 0) {
      var vh = V.len([P.vel[0], 0, P.vel[2]]) > 8 ? V.norm([P.vel[0], 0, P.vel[2]]) : V.norm([P.f[0], 0, P.f[2]]);
      var back = V.norm(V.add(V.scale(vh, 0.6), V.scale(P.f, 0.4)));
      var want = V.add(V.sub(P.pos, V.scale(back, 19)), [0, 4.5, 0]);
      if (!this.camSmooth) this.camSmooth = want;
      var k = 1 - Math.exp(-dt * 4);
      this.camSmooth = V.lerp(this.camSmooth, want, k);
      var gh = W.groundAt(this.camSmooth[0], this.camSmooth[2]) + 2;
      if (this.camSmooth[1] < gh) this.camSmooth[1] = gh;
      var look = V.add(V.add(P.pos, V.scale(P.f, 7)), V.scale(P.u, 1.2));
      var b = FA.basisLookAt(this.camSmooth, look, V.norm(V.lerp([0, 1, 0], P.u, 0.08)));
      cam = { pos: this.camSmooth, r: b.r, u: b.u, f: b.f, fov: 55 * D, near: 1.5 };
    } else {
      // tower when near the main runway, otherwise a fly-by camera
      var nap = W.nearestAirport(P.pos[0], P.pos[2]), tp = nap.towerTop;
      var dT = tp ? V.len(V.sub(tp, P.pos)) : 1e9, pt;
      if (dT < 4500) pt = V.add(tp, [0, 2, 0]);
      else {
        var ahead = V.norm(V.len(P.vel) > 5 ? P.vel : P.f);
        if (!this.towerPt || V.dot(V.sub(P.pos, this.towerPt), ahead) > 350 || V.len(V.sub(P.pos, this.towerPt)) > 1500) {
          var q = V.add(V.add(P.pos, V.scale(ahead, 450)), V.scale(P.r, 55));
          q[1] = Math.max(q[1] + 8, W.groundAt(q[0], q[2]) + 6);
          this.towerPt = q;
        }
        pt = this.towerPt;
      }
      var dist = V.len(V.sub(P.pos, pt));
      var bb = FA.basisLookAt(pt, P.pos, [0, 1, 0]);
      cam = { pos: pt, r: bb.r, u: bb.u, f: bb.f, fov: FA.clamp(2 * Math.atan(22 / Math.max(dist, 1)), 4 * D, 55 * D), near: 2 };
    }
    if (shake > 0) { // crash only; no camera vibration in turbulence
      var amp = shake * 0.6, t = this.time;
      cam.pos = V.add(cam.pos, [Math.sin(t * 37) * amp, Math.sin(t * 43 + 1) * amp, Math.sin(t * 31 + 2) * amp]);
    }
    return cam;
  };

  // ------------------------------------------------------------------ scene for renderer
  Game.prototype.scene = function (cam) {
    var P = this.plane, W = this.world, env = this.env, lights = [], i, j;
    if (env.lightsOn) {
      var k = env.lightK;
      var self = this;
      this.nearAirports(cam.pos, 22000).forEach(function (ap) {
        for (var q = 0; q < ap.lights.length; q++) { var L = ap.lights[q]; lights.push({ p: L.p, s: L.s, c: [L.c[0] * k, L.c[1] * k, L.c[2] * k, 1] }); }
        if (env.night) for (q = 0; q < ap.houseLights.length; q++) lights.push({ p: ap.houseLights[q], s: 1.4, c: [0.9, 0.65, 0.35, 1] });
        var bk = (self.time % 2) < 1; lights.push({ p: V.add(ap.towerTop, [0, 2.5, 0]), s: 3, c: bk ? [0.3, 1, 0.4, 1] : [1, 1, 0.95, 1] });
      });
    }
    // PAPI (always on), only visible from the approach side
    var papis = [];
    this.nearAirports(cam.pos, 16000).forEach(function (ap) { papis = papis.concat(ap.papis); });
    for (i = 0; i < papis.length; i++) {
      var pp = papis[i], rw = pp.rw, l = W.local(rw, cam.pos[0], cam.pos[2]), a = pp.dirSign * l.along, pa = -rw.len / 2 + 300;
      if (a > pa - 30) continue;
      var ang = Math.atan2(cam.pos[1] - (rw.elev + 1), pa - a) / D;
      for (j = 0; j < 4; j++) {
        var white = ang > PAPI_ANG[j];
        lights.push({ p: pp.lights[j], s: 2.2, c: white ? [1.6, 1.6, 1.6, 1] : [1.7, 0.18, 0.12, 1] });
      }
    }
    // aircraft lights
    var showPlane = this.camMode !== 1;
    if ((env.night || this.tm.id === 'sunset') && showPlane) {
      var nav = this.R.planeInfo.navLights, strobe = (this.time % 1.5) < 0.06;
      for (i = 0; i < nav.length; i++) {
        var m = nav[i].p, wp = V.add(V.add(V.add(P.pos, V.scale(P.r, m[0])), V.scale(P.u, m[1])), V.scale(P.f, -m[2]));
        lights.push({ p: wp, s: 0.5, c: nav[i].c.concat([1]) });
        if (strobe && i < 2) lights.push({ p: wp, s: 0.6, c: [1.1, 1.1, 1.1, 1] });
      }
    }
    if (this.flight && this.flight.crashed && this.flight.crashT < 5) {
      var fk = 1 - this.flight.crashT / 5;
      lights.push({ p: V.add(P.pos, [0, 2, 0]), s: 9 * fk + 2, c: [2.0 * fk, 0.8 * fk, 0.2 * fk, 1] });
    }
    if (this.bolt) {
      var ba = this.bolt.age, bk = ba < 0.07 ? 1 : ba < 0.13 ? 0.35 : ba < 0.22 ? 0.9 : Math.max(0, 0.9 * (1 - (ba - 0.22) / 0.45));
      for (i = 0; i < this.bolt.pts.length; i++) { var bp = this.bolt.pts[i]; lights.push({ p: bp.p, s: 5 * bp.w, c: [1.3 * bk, 1.35 * bk, 1.6 * bk, 1] }); }
      lights.push({ p: this.bolt.top, s: 420, c: [0.22 * bk, 0.24 * bk, 0.32 * bk, 1] });
    }
    var landLight = null;
    if (env.night || this.wx.vis < 5000) landLight = { pos: V.add(P.pos, V.scale(P.f, 2)), dir: V.norm(V.sub(P.f, V.scale(P.u, 0.12))), k: env.night ? 1.6 : 0.5 };
    var plane = { pos: P.pos, r: P.r, u: P.u, f: P.f, vel: P.vel, gearPos: P.gearPos, propAngle: P.propAngle, agl: P.agl,
      shadowY: W.groundAt(P.pos[0], P.pos[2]) };
    if (this.flight && this.flight.crashed) showPlane = this.flight.crashT < 0.15 && showPlane;
    var wp = this.missionWaypoint && this.missionWaypoint(), Mx = this.mission;
    if (Mx && !Mx.done && Mx.ls && Mx.ls.boat && Math.sin(this.time * 6) > 0) lights.push({ p: [Mx.ls.boat[0], W.water + 8, Mx.ls.boat[1]], s: 14, c: [1.9, 0.35, 0.2, 1] }); // distress light
    if (wp && wp.y !== undefined) lights.push({ p: [wp.x, wp.y, wp.z], s: 9, c: [1.8, 1.4, 0.5, 1] });
    return { plane: plane, showPlane: showPlane, lights: lights, landLight: landLight, smoke: this.smoke, rings: !!this.rings };
  };

  FA.Game = Game;
})();
