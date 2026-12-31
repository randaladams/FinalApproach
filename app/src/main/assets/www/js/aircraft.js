'use strict';
// Light single-engine aircraft (high wing, ~Cessna class) with a simplified aerodynamic model.
// Body basis: f = nose direction, u = top of the plane, r = right wing. f x u = r.

(function () {
  var V = FA.V, G = FA.G, D = FA.DEG;
  var KL = 0.0105, CL0 = 0.25, CLA = 4.6, CD0 = 0.028, KI = 0.07;
  var FLAP_CL = [0, 0.3, 0.55], FLAP_CD = [0, 0.012, 0.035], GEAR_CD = 0.012;
  var TMAX = 4.0, VPROP = 112; // a little more than a real 172 so cruise power can still climb (the map's mountains are tall)
  var GEAR_H = 1.35, BELLY_H = 0.5;

  FA.PLANE = { vsClean: 26, vsFull: 22, vr: 24, vref: 32, vne: 84 };

  function Aircraft() { this.reset({ pos: [0, 100, 0], hdg: 0, speed: 40 }); }

  Aircraft.prototype.reset = function (o) {
    var h = (o.hdg || 0) * D, p = (o.pitch || 0) * D;
    this.f = [Math.sin(h) * Math.cos(p), Math.sin(p), -Math.cos(h) * Math.cos(p)];
    this.r = V.norm(V.cross(this.f, [0, 1, 0]));
    this.u = V.cross(this.r, this.f);
    this.pos = o.pos.slice();
    this.vel = V.scale([Math.sin(h), 0, -Math.cos(h)], o.speed || 0);
    if (o.vs) this.vel[1] = o.vs;
    this.onGround = !!o.onGround;
    this.gearDown = o.gear !== false; this.gearPos = this.gearDown ? 1 : 0;
    this.flaps = o.flaps || 0; this.flapPos = this.flaps;
    this.throttle = o.throttle || 0; this.engine = this.throttle;
    this.brakeLevel = 0; // 0 off, 1 light, 2 medium, 3 hard
    this.p = 0; this.q = 0; this.yr = 0;
    this.alpha = 0; this.beta = 0; this.ias = o.speed || 0; this.stalled = false; this.wingDrop = 0;
    this.vhatPrev = null; this.propAngle = 0; this.time = 0; this.vtrim = undefined; this.hdgHold = null; this.bankCmd = 0; this.turnHold = null; this.bankPause = 0; this.bankStop = false;
    this.agl = 0; this.surface = 'terrain';
    this.crashed = false;
    this.fuel = o.fuel !== undefined ? o.fuel : 1; // 0..1 of a full tank
    this.engineFailed = false;
    this.burn = 1; // fuel burn multiplier (heavy-load missions)
  };

  Aircraft.prototype.euler = function () {
    var f = this.f, r = this.r, u = this.u;
    return {
      pitch: Math.asin(FA.clamp(f[1], -1, 1)),
      bank: Math.atan2(-r[1], u[1]),
      hdg: FA.vecHdg(f[0], f[2])
    };
  };
  Aircraft.prototype.contactHeight = function () { return this.gearPos > 0.85 ? GEAR_H : BELLY_H; };
  Aircraft.prototype.stallSpeed = function () { return FA.lerp(FA.PLANE.vsClean, FA.PLANE.vsFull, this.flapPos / 2); };

  function CL(alpha, flapCL, as) {
    var neg = -12 * D;
    if (alpha > as) return Math.max(0.55, CL0 + CLA * as - (alpha - as) * 3.2) + flapCL;
    if (alpha < neg) return Math.min(-0.4, CL0 + CLA * neg - (alpha - neg) * 3.2) + flapCL;
    return CL0 + CLA * alpha + flapCL;
  }

  // ctl: {pitch, roll (-1..1), assist}; env: {wind, gust, turb, world, invertible}
  Aircraft.prototype.step = function (dt, ctl, env) {
    var ev = null, self = this;
    this.time += dt;
    // systems
    var dead = this.engineFailed || this.fuel <= 0;
    this.engine += ((dead ? 0 : this.throttle) - this.engine) * Math.min(1, dt * (dead ? 0.8 : 2.2));
    // fuel: a full tank lasts about 25 minutes at full power, 36 at cruise power, hours at idle
    if (!dead) this.fuel = Math.max(0, this.fuel - dt * (0.12 + 0.88 * this.engine) / 2250 * (this.burn || 1)); // full tank: ~37 min at full power, ~53 min at cruise
    this.flapPos += FA.clamp(this.flaps - this.flapPos, -dt * 0.6, dt * 0.6);
    if (this.onGround && !this.gearDown) this.gearDown = true; // can't retract on the ground
    this.gearPos = FA.clamp(this.gearPos + (this.gearDown ? dt : -dt) / 4, 0, 1);
    this.propAngle += (dead ? this.ias * 0.35 : 8 + this.engine * 160) * dt; // a dead engine's prop just windmills

    var f = this.f, u = this.u, r = this.r, t = this.time;
    var turb = env.turb || 0;
    var wind = env.wind.slice();
    // vertical gusts
    wind[1] += turb * 2.4 * (Math.sin(t * 0.83 + 1.1) + 0.6 * Math.sin(t * 2.31 + 4.2) + 0.3 * Math.sin(t * 5.7));
    var va = V.sub(this.vel, wind), Vsp = V.len(va), vhat = Vsp > 0.3 ? V.scale(va, 1 / Vsp) : f.slice();
    var rho = Math.exp(-this.pos[1] / 9000);
    var vf = V.dot(va, f), vu = V.dot(va, u), vr = V.dot(va, r);
    var alpha = Vsp > 2 ? Math.atan2(-vu, Math.max(vf, 0.1)) : 0;
    var beta = Vsp > 2 ? Math.atan2(vr, Math.max(vf, 0.1)) : 0;
    this.alpha = alpha; this.beta = beta; this.ias = Vsp * Math.sqrt(rho);
    var flapCL = FA.lerp(FLAP_CL[Math.floor(this.flapPos)], FLAP_CL[Math.ceil(this.flapPos)], this.flapPos - Math.floor(this.flapPos));
    var flapCD = FA.lerp(FLAP_CD[Math.floor(this.flapPos)], FLAP_CD[Math.ceil(this.flapPos)], this.flapPos - Math.floor(this.flapPos));
    var as = (15 - this.flapPos * 0.8) * D;
    var cl = CL(alpha, flapCL, as);
    var cd = CD0 + KI * cl * cl + flapCD + GEAR_CD * this.gearPos + (alpha > as ? 0.12 : 0);
    var qd = KL * rho * Vsp * Vsp;
    var thrust = TMAX * this.engine * rho * Math.max(0, 1 - Vsp / VPROP);

    var acc = [0, -G, 0];
    acc = V.madd(acc, f, thrust);
    if (Vsp > 0.5) {
      var ld = V.norm(V.cross(r, vhat));
      var dump = this.onGround && this.throttle < 0.5 ? 0.55 : 1;
      acc = V.madd(acc, ld, qd * cl * dump);
      acc = V.madd(acc, vhat, -qd * cd);
      acc = V.madd(acc, r, -vr * 0.5 * Math.min(Vsp / 20, 1));
    }

    // ---- rotation rates ----
    var e = this.euler(), c = FA.clamp(this.ias / 28, 0, 1.25), cc = Math.min(c, 1);
    var pT, qT, yT;
    if (this.onGround) {
      var gs = V.len([this.vel[0], 0, this.vel[2]]);
      pT = -e.bank * 8;
      if (ctl.pitch > 0.05 && this.ias > 17) qT = ctl.pitch * 0.32 * FA.clamp((this.ias - 17) / 8, 0, 1);
      else qT = e.pitch > 0 ? -(e.pitch * 1.6 + 0.03) : 0;
      if (e.pitch < 0) qT = -e.pitch * 10;
      if (e.pitch > 13 * D && qT > 0) qT = 0;
      // nose wheel keeps the plane straight unless you steer (only a slight weathervane with assist off)
      if (Math.abs(ctl.roll) > 0.05 || !this.wasOnGround) { this.hdgHold = null; this.rwAligned = false; }
      if (this.hdgHold === null && Math.abs(ctl.roll) <= 0.05) {
        this.hdgHold = e.hdg;
        // just touched down crabbed on a runway: straighten out along it instead of rolling off the side
        var ra = env && env.rwAlign;
        if (ra && !this.wasOnGround && gs > 12) {
          var dA = FA.wrapAngle((ra.hdg - e.hdg) * D) / D, dB = FA.wrapAngle((ra.hdg + 180 - e.hdg) * D) / D;
          var dd = Math.abs(dA) < Math.abs(dB) ? dA : dB;
          if (Math.abs(dd) < 15) { this.hdgHold = (e.hdg + dd + 360) % 360; this.rwAligned = Math.abs(dA) < Math.abs(dB) ? 1 : -1; this.rwAlignHdg = this.hdgHold; }
        }
      }
      // keep drifting back toward the centreline during the rollout (gentle, a few degrees at most)
      if (this.rwAligned && env && env.rwAlign && gs > 2) this.hdgHold = (this.rwAlignHdg + FA.clamp(-env.rwAlign.across * this.rwAligned * 0.5, -4, 4) + 360) % 360;
      this.wasOnGround = true;
      var hErrG = this.hdgHold === null ? 0 : FA.wrapAngle((this.hdgHold - e.hdg) * D);
      yT = ctl.roll * 0.55 * FA.clamp(gs / 4, 0.25, 1) * (gs > 30 ? 0.5 : 1) + FA.clamp(hErrG * 3, -0.4, 0.4) + (ctl.assist ? 0 : beta * 0.15 * cc);
      this.stalled = false;
      this.vtrim = this.stallSpeed() * 1.35;
    } else {
      if (this.wasOnGround) { this.wasOnGround = false; this.hdgHold = null; this.bankCmd = 0; this.turnHold = null; }
      var gamma = Math.asin(FA.clamp(vhat[1], -1, 1)), cphi = Math.cos(e.bank);
      var pathRate = 0;
      if (this.vhatPrev) pathRate = V.dot(V.cross(this.vhatPrev, vhat), r) / dt;
      if (ctl.assist) {
        var base = cphi > 0.25 ? Math.cos(gamma) / Math.max(cphi, 0.5) : 0;
        // hands off: hold the trimmed airspeed (like a trimmed real plane); throttle then sets climb/descent
        var vsNow = this.stallSpeed();
        if (Math.abs(ctl.pitch) > 0.05 || this.vtrim === undefined) this.vtrim = FA.clamp(Vsp, vsNow * 1.3, 75);
        // Landing mode (gear down, below 500 ft): letting go holds the descent path instead of the speed,
        // so pulling the power back doesn't make the nose drop. In the last 25 ft it flares by itself.
        var approach = this.gearPos > 0.9 && this.agl < 150 && !this.engineFailed;
        var handsOff = Math.abs(ctl.pitch) <= 0.05;
        var spd = !handsOff ? 0 : approach ? -pathRate * Vsp / G * 0.8 : FA.clamp((Vsp - this.vtrim) * 0.05 - pathRate * Vsp / G * 0.8, -0.45, 0.45);
        // hands-off in a turn: hold the altitude (or the climb/descent you rolled in with) instead of the
        // speed, so a long turn doesn't slowly sink. Throttle then sets the speed. Too slow: back to speed hold.
        this.vsAvg = (this.vsAvg || 0) + (this.vel[1] - (this.vsAvg || 0)) * Math.min(1, dt / 4); // smoothed climb rate (ignores gusts)
        var turning = this.bankCmd && Math.abs(e.bank) > 4 * D;
        if (turning && handsOff && !approach && Vsp > vsNow * 1.3) {
          if (!this.turnHold) this.turnHold = Math.abs(this.vsAvg || 0) < 3 ? { alt: this.pos[1] } : { gamma: FA.clamp(Math.asin(FA.clamp((this.vsAvg || 0) / Vsp, -1, 1)), -8 * D, 8 * D) };
          var gHold = this.turnHold.alt !== undefined ? FA.clamp((this.turnHold.alt - this.pos[1]) * 0.003, -3 * D, 3 * D) : this.turnHold.gamma;
          spd = FA.clamp((gHold - gamma) * 6 - pathRate * Vsp / G * 0.8, -0.45, 0.6);
        } else if (this.turnHold && !turning) {
          this.turnHold = null; this.vtrim = FA.clamp(Vsp, vsNow * 1.25, 75); // keep the speed you have after the turn
        } else if (!handsOff) this.turnHold = null;
        var auth = 1.0 + 2.0 * FA.clamp((Vsp - 35) / 35, 0, 1); // gentler at landing speeds, up to +3 g when fast
        var nz = base + spd + (ctl.pitch > 0 ? ctl.pitch * auth : ctl.pitch * 0.75 * auth);
        // climb protection: holding climb raises the nose only until you're at a good climbing speed
        // (about 1.25x stall), then holds that speed so all spare power goes into climbing instead of stalling
        var vClimb = vsNow * 1.3;
        this.dVs = (this.dVs || 0) + (((Vsp - (this.vspPrev || Vsp)) / Math.max(dt, 1e-3)) - (this.dVs || 0)) * Math.min(1, dt * 3); // smoothed speed change
        this.vspPrev = Vsp;
        if (ctl.pitch > 0 && !(approach && this.agl < 30)) {
          var vLead = Vsp + FA.clamp(this.dVs, -6, 3) * 3; // where the speed is heading in ~3 s
          var nzMax = base + FA.clamp((vLead - vClimb) * 0.08, this.agl < 30 ? -0.02 : -0.3, 3) - pathRate * Vsp / G * 0.8;
          if (nz > nzMax) nz = nzMax;
        }
        var flareH = FA.clamp(-this.vel[1] * 2.2, 8, 25); // start sooner when coming down fast
        if ((approach && this.throttle < 0.45 || this.engineFailed && !this.stalled) && this.agl < flareH && this.vel[1] < 1) { // auto-flare, also for a dead-stick landing
          // automatic flare: aim for a gently shallower path the closer the wheels get to the ground
          var gT = -Math.min(3, 0.9 + Math.max(this.agl, 0) * 0.25) * D + ctl.pitch * 2.5 * D;
          nz = base + FA.clamp((gT - gamma) * 7 - pathRate * Vsp / G * 0.6, -0.45, 0.7);
        }
        var Vs = Math.max(Vsp, 8);
        var aCmd = (nz * G / (KL * rho * Vs * Vs) - CL0 - flapCL) / CLA;
        aCmd = FA.clamp(aCmd, -10 * D, as - 1.5 * D); // assist never pulls the wing past its stall angle
        qT = ((aCmd - alpha) * 4 + pathRate) * cc;
      } else {
        qT = ctl.pitch * 0.9 * cc + (3 * D - alpha) * 1.6 * cc + pathRate * 0.8 * cc;
      }
      if (alpha > as) {
        if (!this.stalled) this.wingDrop = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.4);
        this.stalled = true;
        qT -= (alpha - as) * 3 + 0.22;
      } else { this.stalled = false; }
      this.wingDrop *= Math.exp(-dt * 0.8);
      qT = FA.clamp(qT, -1.3, 1.3);
      pT = ctl.roll * 1.7 * cc;
      // assist: Left/Right set a bank angle that stays when you let go, so a turn keeps going on its own.
      // It pauses at the bank for a standard 2-minute turn (3 degrees a second) and at wings level.
      if (ctl.assist && Math.abs(e.pitch) < 45 * D && Math.abs(e.bank) < 1.3) {
        if (this.bankCmd === undefined || this.bankCmd === null) this.bankCmd = 0;
        var std = FA.clamp(Math.atan(3 * D * Vsp / G) * 1.25, 10 * D, 30 * D);
        this.stdBank = std;
        var self = this;
        // move the held bank by d, pausing once at wings level and once at the 2-minute-turn bank per press
        var nudge = function (d, dir) {
          var prev = self.bankCmd, nb = prev + d;
          if (prev !== 0 && prev * nb <= 0 && !self.zeroPassed) { nb = 0; self.bankPause = 0.6; self.zeroPassed = true; } // pause at wings level, then carry on if still held
          else if (!self.stdPassed && Math.abs(prev) < std && Math.abs(nb) >= std && prev * dir >= 0) { nb = Math.sign(nb) * std; self.bankPause = 0.7; self.stdPassed = true; } // 2-minute turn
          self.bankCmd = FA.clamp(nb, -45 * D, 45 * D); // 45 degrees max with assist (a steep turn)
        };
        var rk = ctl.rollKey || 0;
        if (rk && !this.rollKeyPrev && (this.rollIdle || 1) > 0.12) nudge(rk * 4 * D, rk);           // each tap counts: 4 degrees right away
        this.rollIdle = rk ? 0 : (this.rollIdle || 0) + dt; this.rollKeyPrev = rk;
        if (Math.abs(ctl.roll) > 0.05) {
          if (this.bankPause > 0) this.bankPause -= dt;
          else nudge(ctl.roll * 24 * D * dt, Math.sign(ctl.roll));
        } else {
          this.bankPause = 0; this.stdPassed = false; this.zeroPassed = false;
          if (Math.abs(this.bankCmd) < 1 * D) this.bankCmd = 0;
        }
        if (this.bankCmd !== 0 || Math.abs(ctl.roll) > 0.05) pT = FA.clamp((this.bankCmd - e.bank) * 2.0, -0.9, 0.9);
      } else this.bankCmd = 0;
      // assist: bank protection at 67 degrees
      if (ctl.assist && Math.abs(e.bank) > 67 * D && Math.abs(e.bank) < 120 * D && ctl.roll * e.bank > 0) pT = -(e.bank - Math.sign(e.bank) * 67 * D) * 2;
      // assist: level the wings when you let go, then hold that heading with small bank corrections
      if (Math.abs(ctl.roll) > 0.05 || this.bankCmd || Math.abs(e.pitch) > 45 * D || !ctl.assist) this.hdgHold = null;
      // hold the ground track (direction of travel), so a crosswind can't push you off your line
      var track = FA.vecHdg(this.vel[0], this.vel[2]);
      if (this.hdgHold === null && Math.abs(e.bank) < 3 * D) this.hdgHold = track;
      if (ctl.assist && Math.abs(ctl.roll) < 0.05 && !this.bankCmd && Math.abs(e.bank) < 1.3 && !this.stalled) {
        var bankT = this.hdgHold === null ? 0 : FA.clamp(FA.wrapAngle((this.hdgHold - track) * D) * 2.0, -10 * D, 10 * D);
        pT = -(e.bank - bankT) * 1.0;
      }
      if (this.stalled) pT += this.wingDrop;
      yT = beta * 2.6 * cc;
      // turbulence
      pT += turb * 0.12 * (Math.sin(t * 1.37 + 0.4) + 0.5 * Math.sin(t * 3.1 + 2.0));
      qT += turb * 0.08 * (Math.sin(t * 1.11 + 2.5) + 0.5 * Math.sin(t * 2.7 + 0.3));
    }
    this.p += (pT - this.p) * Math.min(1, dt * 6);
    this.q += (qT - this.q) * Math.min(1, dt * 7);
    this.yr += (yT - this.yr) * Math.min(1, dt * 6);
    this.vhatPrev = vhat;

    // ---- integrate ----
    this.vel = V.madd(this.vel, acc, dt);
    this.pos = V.madd(this.pos, this.vel, dt);
    var q = this.q * dt, p = this.p * dt, y = this.yr * dt;
    // pitch about r
    var nf = V.madd(f, u, q), nu = V.madd(u, f, -q);
    f = nf; u = nu;
    // roll about f (positive p = right wing down)
    var nr = V.madd(r, u, -p); nu = V.madd(u, r, p); r = nr; u = nu;
    // yaw about u (positive = nose right)
    nf = V.madd(f, r, y); nr = V.madd(r, f, -y); f = nf; r = nr;
    f = V.norm(f); r = V.norm(V.cross(f, u)); u = V.cross(r, f);
    this.f = f; this.r = r; this.u = u;

    // ---- ground ----
    var W = env.world, gh = W.groundAt(this.pos[0], this.pos[2]), ch = this.contactHeight();
    this.surface = W.surfaceAt(this.pos[0], this.pos[2]);
    this.agl = this.pos[1] - ch - gh;
    if (this.pos[1] <= gh + ch) {
      if (!this.onGround) {
        var e2 = this.euler();
        ev = { type: 'touchdown', vs: -this.vel[1], ias: this.ias, gs: V.len([this.vel[0], 0, this.vel[2]]),
          bank: e2.bank, pitch: e2.pitch, hdg: e2.hdg, x: this.pos[0], z: this.pos[2], gear: this.gearPos > 0.85,
          surface: this.surface, slope: W.slopeAt(this.pos[0], this.pos[2]) };
      }
      this.onGround = true;
      this.pos[1] = gh + ch;
      if (this.vel[1] < 0) this.vel[1] = 0;
      // tire friction
      var fh = V.norm([f[0], 0, f[2]]), rh = [-fh[2], 0, fh[0]];
      var vF = V.dot(this.vel, fh), vS = V.dot(this.vel, rh);
      vS *= Math.exp(-dt * 5);
      var surf = this.surface;
      var roll = { asphalt: 0.22, grass: 0.55, snow: 0.4, terrain: 1.2, water: 6 }[surf] || 1;
      var brake = [0, 0.3, 0.6, 1][this.brakeLevel || 0] * ({ asphalt: 4.6, grass: 3.0, snow: 2.0, terrain: 3.0 }[surf] || 3);
      var dec = (roll + brake) * dt;
      if (Math.abs(vF) <= dec) vF = 0; else vF -= Math.sign(vF) * dec;
      this.vel = [fh[0] * vF + rh[0] * vS, this.vel[1], fh[2] * vF + rh[2] * vS];
      this.agl = 0;
    } else if (this.onGround && this.pos[1] > gh + ch + 0.03) {
      this.onGround = false;
      ev = { type: 'liftoff' };
    }
    return ev;
  };

  FA.Aircraft = Aircraft;

  // ---------- 3D model (model space: +x right, +y up, -z forward, origin = CG) ----------
  FA.buildPlaneMeshes = function () {
    var W = [0.94, 0.95, 0.97], B = [0.17, 0.36, 0.68], R = [0.86, 0.27, 0.22], GL = [0.13, 0.18, 0.25];
    var GR = [0.38, 0.40, 0.44], T = [0.08, 0.08, 0.09];
    var body = new FA.MeshBuilder(), gear = new FA.MeshBuilder(), prop = new FA.MeshBuilder();
    function beam(mb, a, b, w, col) {
      var d = V.norm(V.sub(b, a)), s = V.norm(V.cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), t = V.cross(s, d);
      s = V.scale(s, w); t = V.scale(t, w);
      var a1 = V.add(a, s), a2 = V.add(a, t), a3 = V.sub(a, s), a4 = V.sub(a, t);
      var b1 = V.add(b, s), b2 = V.add(b, t), b3 = V.sub(b, s), b4 = V.sub(b, t);
      mb.quad(a1, b1, b2, a2, col); mb.quad(a2, b2, b3, a3, col); mb.quad(a3, b3, b4, a4, col); mb.quad(a4, b4, b1, a1, col);
    }
    // cowling + cabin
    body.boxMM(-0.5, -0.4, -3.75, 0.5, 0.55, -2.6, W);
    body.boxMM(-0.6, -0.45, -2.6, 0.6, 0.95, 0.9, W);
    body.boxMM(-0.615, 0.35, -2.25, 0.615, 0.86, 0.45, GL);
    body.boxMM(-0.5, 0.56, -2.75, 0.5, 0.9, -2.58, GL);
    body.boxMM(-0.62, -0.08, -3.7, 0.62, 0.1, 0.9, B);
    // tail cone
    var A = [[-0.6, -0.45, 0.9], [0.6, -0.45, 0.9], [0.6, 0.95, 0.9], [-0.6, 0.95, 0.9]];
    var Bq = [[-0.14, 0.38, 4.5], [0.14, 0.38, 4.5], [0.14, 0.72, 4.5], [-0.14, 0.72, 4.5]];
    for (var i = 0; i < 4; i++) { var j = (i + 1) % 4; body.quad(A[i], Bq[i], Bq[j], A[j], W); }
    body.quad(Bq[0], Bq[3], Bq[2], Bq[1], W);
    // wing
    body.boxMM(-5.6, 0.95, -1.75, 5.6, 1.08, -0.3, W);
    body.boxMM(-5.72, 0.94, -1.77, -5.1, 1.09, -0.28, R);
    body.boxMM(5.1, 0.94, -1.77, 5.72, 1.09, -0.28, R);
    beam(body, [-0.6, -0.15, -1.0], [-2.7, 0.95, -1.0], 0.05, GR);
    beam(body, [0.6, -0.15, -1.0], [2.7, 0.95, -1.0], 0.05, GR);
    // tail surfaces
    body.boxMM(-1.85, 0.5, 3.6, 1.85, 0.58, 4.45, W);
    var fin = [[0, 0.7, 3.2], [0, 0.7, 4.5], [0, 2.05, 4.6], [0, 2.05, 4.0]];
    var th = 0.06;
    var fl = fin.map(function (p) { return [p[0] - th, p[1], p[2]]; }), fr = fin.map(function (p) { return [p[0] + th, p[1], p[2]]; });
    body.quad(fl[0], fl[1], fl[2], fl[3], B); body.quad(fr[3], fr[2], fr[1], fr[0], B);
    body.quad(fl[3], fl[2], fr[2], fr[3], B); body.quad(fl[0], fl[3], fr[3], fr[0], B);
    // gear
    beam(gear, [-0.45, -0.4, -0.9], [-1.3, -1.12, -0.9], 0.05, GR);
    beam(gear, [0.45, -0.4, -0.9], [1.3, -1.12, -0.9], 0.05, GR);
    beam(gear, [0, -0.4, -3.05], [0, -1.05, -3.05], 0.05, GR);
    gear.boxMM(-1.42, -1.35, -1.15, -1.18, -0.92, -0.65, T);
    gear.boxMM(1.18, -1.35, -1.15, 1.42, -0.92, -0.65, T);
    gear.boxMM(-0.1, -1.35, -3.27, 0.1, -0.98, -2.83, T);
    // propeller (spins about its own z axis) + spinner
    prop.boxMM(-0.09, -0.95, -0.03, 0.09, 0.95, 0.03, [0.15, 0.15, 0.16]);
    prop.boxMM(-0.17, -0.17, -0.25, 0.17, 0.17, 0.05, R);
    return { body: body.array(), gear: gear.array(), prop: prop.array(), propOffset: [0, 0.07, -3.85],
      navLights: [{ p: [-5.72, 1.0, -1.0], c: [1, 0.2, 0.15] }, { p: [5.72, 1.0, -1.0], c: [0.2, 1, 0.35] }, { p: [0, 2.08, 4.6], c: [1, 1, 1] }] };
  };
})();
