'use strict';
// =====================================================================================
// TOWER RADIO (one-way, friendly tower voice)
// Self-contained feature. To remove it completely:
//   1. delete radio.js, radio_phrases.js, radio_audio.js and their <script> lines in index.html
//   2. remove the "FA.radio" lines in main.js and hud.js, and the TOWER RADIO rows in ui.js
// Or turn it off in Settings > Tower radio. The code before this feature is on the
// "pre-tower-voice" branch on GitHub (release build-7).
// =====================================================================================
//
// The voice is pre-recorded (tools/make_voice.py) and bundled in radio_audio.js, so it works on
// every Fire TV without a speech engine. Each call is built from recorded pieces (phrases, digits,
// numbers), played back to back through a radio filter, and shown as a caption.
// The radio "watches" the game each frame and decides what to say.

(function () {
  var D = FA.DEG;
  var PH = FA.RADIO_PHRASES;
  var SHOW = { cs: 'Skylark 24,', cs_end: 'Skylark 24.', cs_q: 'Skylark 24!', welcome: 'Welcome!' };
  var STRIP_KEY = { 'Miller Farm Strip': 's_miller', 'Cedar Creek Strip': 's_cedar', 'Pelican Cay Strip': 's_pelican', 'Coyote Wash Strip': 's_coyote', 'Ice Field Strip': 's_icefield' };

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function hdg3(d) { d = Math.round(d / 10) * 10 % 360; if (d === 0) d = 360; return ('00' + d).slice(-3); }
  function num(n) { return { n: FA.clamp(Math.round(n), 0, FA.RADIO_MAXNUM) }; }
  function digits(s) { return { d: String(s) }; }

  function Radio(audio) {
    this.A = audio;
    this.queue = []; this.current = null; this.caption = null; this.gap = 0;
    this.buffer = null; this.decoding = false;
    this.f = null;
  }

  Radio.prototype = {
    enabled: function () { return FA.Save.data.settings.radio !== false; },
    volume: function () { var v = FA.Save.data.settings.volRadio; return (v === undefined ? 6 : v) / 10; },

    // decode the bundled voice once the audio system is running
    loadVoice: function () {
      var c = this.A.ctx, self = this;
      if (!c || this.buffer || this.decoding || !FA.RADIO_AUDIO) return;
      this.decoding = true;
      try {
        var bin = atob(FA.RADIO_AUDIO.data), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        var ok = function (buf) { self.buffer = buf; }, bad = function () { self.decoding = false; self.failed = true; };
        var p = c.decodeAudioData(bytes.buffer, ok, bad);
        if (p && p.catch) p.catch(bad);
      } catch (e) { this.failed = true; }
    },

    // parts: phrase ids, {d:'270'} (read digit by digit) or {n: 14} (read as a number)
    post: function (parts, opts) {
      opts = opts || {};
      if (!this.enabled()) return;
      var show = [], clips = [];
      parts.forEach(function (p) {
        if (typeof p === 'string') { if (!PH[p]) return; show.push(SHOW[p] || PH[p]); clips.push(p); }
        else if (p.d !== undefined) { show.push(p.d); p.d.split('').forEach(function (ch) { clips.push('d' + ch); }); }
        else if (p.n !== undefined) { show.push(String(p.n)); clips.push('n' + p.n); }
        else if (p.p !== undefined && show.length) show[show.length - 1] += p.p; // caption punctuation only
      });
      var text = show.join(' ').replace(/ ([,.!?])/g, '$1');
      text = text.charAt(0).toUpperCase() + text.slice(1);
      var msg = { show: text, clips: clips, urgent: !!opts.urgent };
      if (msg.urgent) { this.queue = [msg]; this.stop(); }
      else if (this.queue.length < 3) this.queue.push(msg);
    },

    start: function (m) {
      this.current = m; this.caption = { text: m.show, t: 0 };
      m.t = 0; m.maxT = m.show.split(/\s+/).length / 2.4 + 2;
      this.A.radioClick();
      var c = this.A.ctx, vol = this.volume(), info = FA.RADIO_AUDIO;
      if (!c || !this.buffer || vol <= 0) return; // caption only
      // radio sound: band-limited, slightly overdriven, with a little static underneath
      var out = c.createGain(); out.gain.value = 0.55;
      var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 320;
      var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3300;
      var sh = c.createWaveShaper(), curve = new Float32Array(256);
      for (var i = 0; i < 256; i++) { var x = i / 128 - 1; curve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
      sh.curve = curve;
      hp.connect(lp); lp.connect(sh); sh.connect(out); out.connect(this.A.bus.radio);
      var t = c.currentTime + 0.14, srcs = [];
      for (var k = 0; k < m.clips.length; k++) {
        var cl = info.clips[m.clips[k]]; if (!cl) continue;
        var s = c.createBufferSource(); s.buffer = this.buffer; s.connect(hp);
        s.start(t, cl[0], cl[1]); srcs.push(s);
        var isNum = /^[dn]\d/.test(m.clips[k]), nextNum = k + 1 < m.clips.length && /^[dn]\d/.test(m.clips[k + 1]);
        t += cl[1] + (isNum && nextNum ? 0.02 : 0.06);
      }
      var st = c.createBufferSource(); st.buffer = this.A.noiseBuf; st.loop = true;
      var sf = c.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1700; sf.Q.value = 0.7;
      var sg = c.createGain(); sg.gain.value = 0.035;
      st.connect(sf); sf.connect(sg); sg.connect(this.A.bus.radio); st.start(c.currentTime + 0.1); st.stop(t + 0.05);
      srcs.push(st);
      m.srcs = srcs; m.maxT = t - c.currentTime + 0.1;
    },
    finish: function () {
      if (!this.current) return;
      this.A.radioClick();
      this.current = null; this.gap = 0.9;
      if (this.caption) this.caption.hold = 2.5;
    },
    stop: function () {
      if (this.current && this.current.srcs) this.current.srcs.forEach(function (s) { try { s.stop(); } catch (e) { } });
      this.current = null;
    },
    silence: function () { this.queue = []; this.stop(); this.caption = null; },

    tick: function (dt) {
      this.loadVoice();
      if (this.current) {
        this.current.t += dt;
        if (this.current.t > this.current.maxT) this.finish();
      } else if (this.gap > 0) this.gap -= dt;
      else if (this.queue.length) this.start(this.queue.shift());
      if (this.caption) {
        this.caption.t += dt;
        if (!this.current && this.caption.hold !== undefined) { this.caption.hold -= dt; if (this.caption.hold <= 0) this.caption = null; }
      }
    },

    // ---------------------------------------------------------------- welcome on the main menu
    // Plays once per launch, as soon as audio is allowed to start (on Fire TV usually right away,
    // otherwise on the first button press). Clean voice, no radio filter. Off when Tower radio is off.
    menuTick: function () {
      this.loadVoice();
      var c = this.A.ctx;
      if (this.welcomed || !this.buffer || !c || c.state !== 'running') return;
      this.welcomed = true;
      if (!this.enabled() || this.volume() <= 0) return;
      var S = FA.Save.data.settings, clips;
      if (!S.heardWelcome) { clips = ['app_first']; S.heardWelcome = true; FA.Save.save(); }
      else {
        var h = new Date().getHours();
        clips = [h >= 5 && h < 12 ? 'app_morning' : h < 17 && h >= 12 ? 'app_afternoon' : h >= 17 && h < 23 ? 'app_evening' : 'app_late', pick(['app_tail_1', 'app_tail_2', 'app_tail_3'])];
      }
      var g = c.createGain(); g.gain.value = 0.5; g.connect(this.A.bus.radio);
      var t = c.currentTime + 0.5, info = FA.RADIO_AUDIO, srcs = [];
      clips.forEach(function (id) {
        var cl = info.clips[id]; if (!cl) return;
        var src = c.createBufferSource(); src.buffer = this.buffer; src.connect(g); src.start(t, cl[0], cl[1]); srcs.push(src);
        t += cl[1] + 0.25;
      }, this);
      this.welcomeSrcs = srcs;
    },
    stopWelcome: function () { (this.welcomeSrcs || []).forEach(function (s) { try { s.stop(); } catch (e) { } }); this.welcomeSrcs = null; },

    // ---------------------------------------------------------------- building calls
    ctx: function (G) {
      var t = G.updateTarget(), w = G.windNow || { kt: G.wind.kt, from: G.wind.from };
      var landHdg = t ? t.landHdg : 0, xw = Math.sin((w.from - landHdg) * D) * w.kt;
      var here = G.here();
      return { G: G, t: t, w: w, ap: (t && t.rw.airport ? t.rw.airport : here).id, here: here, xw: Math.abs(xw), xwSide: xw > 0 ? 'right' : 'left',
        wx: G.wx, tm: G.tm.id, biome: G.world.biomeAt(G.plane.pos[0], G.plane.pos[2]), miles: t ? FA.clamp(Math.round(t.dist / 1852), 1, 9) : 1,
        dir: t ? Math.round(((t.brg % 360) + 360) % 360 / 45) % 8 : 0 };
    },
    wind: function (c) {
      var kt = Math.round(c.w.kt);
      if (kt < 3) return ['calm'];
      var p = ['wind', digits(hdg3(c.w.from)), 'at', num(kt)];
      if (c.wx.gust >= 5) p = p.concat([{ p: ',' }, 'gusting', num(kt + c.wx.gust)]);
      return p.concat([{ p: '.' }]);
    },
    rwy: function (c) { return ['runway', digits(c.t.ident.replace(/^0/, ''))]; },
    dest: function (c) { return c.t.rw.surface !== 'asphalt' && STRIP_KEY[c.t.rw.name] ? [STRIP_KEY[c.t.rw.name]] : this.rwy(c); },
    greeting: function (c) {
      return c.tm === 'night' ? pick(['g_night1', 'g_night2', 'g_eve1']) : c.tm === 'sunset' ? pick(['g_eve1', 'g_eve2']) : pick(['g_day1', 'g_day2', 'g_day3']);
    },
    weatherNote: function (c) {
      var n = { clear: ['wx_clear_1', 'wx_clear_2', 'wx_clear_3'], cloudy: ['wx_cloudy_1', 'wx_cloudy_2'], windy: ['wx_windy_1', 'wx_windy_2'],
        rain: ['wx_rain_1', 'wx_rain_2'], fog: ['wx_fog_1', 'wx_fog_2'], snow: ['wx_snow_1', 'wx_snow_2'], storm: ['wx_storm_1', 'wx_storm_2'] }[c.wx.id];
      var p = n ? [pick(n)] : [];
      if (c.tm === 'night' && c.wx.id !== 'fog') p.push('night_lights');
      return p;
    },
    crosswind: function (c) { return c.xw >= 9 ? ['xw_1', num(c.xw), 'xw_2', c.xwSide] : []; },
    // (phrases carry their own punctuation; {p:','} adds a comma or period to the caption only)
    clearance: function (c, what) { return this.rwy(c).concat([{ p: ',' }, what]); },
    // the runway you're sitting on (for takeoff clearances), named for the direction you're facing
    depRwy: function (G) {
      var P = G.plane, r = G.world.runwayAt(P.pos[0], P.pos[2]);
      if (!r || r.rw.road) return null;
      var f = FA.V.norm([P.f[0], 0, P.f[2]]), end = f[0] * r.rw.dir[0] + f[2] * r.rw.dir[1] >= 0 ? 0 : 1;
      return ['runway', digits(r.rw.ident[end].replace(/^0/, '')), { p: ',' }, 'cl_takeoff'];
    },

    // ---------------------------------------------------------------- watching the flight
    update: function (G, dt) {
      this.tick(dt);
      if (!this.enabled() || !G.active) return;
      var f = G.flight, P = G.plane, S = this.s;
      if (this.f !== f) { // new flight
        this.stopWelcome(); this.welcomed = true;
        this.f = f; this.queue = []; this.stop(); this.caption = null;
        this.s = S = { t: 0, intro: false, cleared: G.opts.start === 'final', tookOff: false, gearNag: false, high: 0, low: 0, saidHigh: false, saidLow: false,
          gaT: G.goAroundT, cT: G.circuitT, legT: G.missionLegT, doneT: G.missionDoneT, towerAp: G.startAp, lowFuel: false, eng: false, eng2: false, fuelOn: false, hurry: false, lastLanding: null, crash: false, chatT: 75 + Math.random() * 50, chats: 0, stallT: -99, lowPass: null, far: false, bolt: false, gearShort: false, sinceTO: 0 };
        // back in time after a crash: carry on quietly, no fresh takeoff clearance
        if (f.resumed) { S.intro = true; S.cleared = true; S.tookOff = f.everAirborne || !P.onGround; S.sinceTO = 999; S.towerAp = this.ctx(G).here || G.startAp; }
      }
      if (G.mode !== 'flight' && !f.crashed) return;
      S.t += dt;
      var c = this.ctx(G), t = c.t, tower = 't_' + c.ap;

      if (f.crashed) { if (!S.crash) { S.crash = true; this.post(['cs_q', 'crash'], { urgent: true }); } return; }
      // handoff: a new airport's tower greets you as you get close
      var here = c.here, hd = Math.hypot(here.x - P.pos[0], here.z - P.pos[2]);
      if (S.intro && here !== S.towerAp && hd < 16000 && !P.onGround) {
        S.towerAp = here; S.cleared = false;
        var tt = G.updateTarget();
        var dest = tt && tt.rw.airport === here ? this.dest(c) : ['runway', digits(here.runways[0].ident[0].replace(/^0/, ''))];
        this.post(['cs', 't_' + here.id, this.greeting(c), 'welcome', 'handoff'].concat(dest, ['is_about', num(Math.max(1, Math.round(hd / 1852))), 'miles_to_the', 'dir_' + Math.round(((FA.vecHdg(here.x - P.pos[0], here.z - P.pos[2])) % 360) / 45) % 8, 'shout'], this.weatherNote(c)));
      }
      // missions, fuel, emergencies
      if (G.missionLegT !== S.legT) { S.legT = G.missionLegT; this.post([pick(['leg_1', 'leg_2'])]); }
      if (G.missionDoneT !== S.doneT) { S.doneT = G.missionDoneT; this.post(G.mission && G.mission.def.id === 'kidney' ? ['m_kidney', 'm_done'] : ['m_done']); }
      if (G.refuel && G.refuel.active && !S.fuelOn) { S.fuelOn = true; this.post(['fuel_1']); }
      if (G.refuel && G.refuel.done && S.fuelOn) { S.fuelOn = false; G.refuel.done = false; this.post(['fuel_2']); }
      if (P.fuel < 0.15 && P.fuel > 0 && !S.lowFuel && !P.onGround) { S.lowFuel = true; this.post(['cs', 'low_fuel']); }
      if (P.fuel > 0.3) S.lowFuel = false;
      if (G.engineOut && !S.eng) { S.eng = true; this.post(['cs', 'engine_out'], { urgent: true }); }
      if (G.engineOut && !S.eng2 && !P.onGround && P.agl < 120) { S.eng2 = true; this.post(['engine_out_2']); }
      var tl = G.missionTimeLeft ? G.missionTimeLeft() : null;
      if (tl !== null && tl < 300 && tl > 0 && !S.hurry) { S.hurry = true; this.post(['cs', 'hurry']); }

      // first call
      if (!S.intro && S.t > 1.5) {
        S.intro = true;
        var st = G.opts.start, g = this.greeting(c);
        if (st === 'runway') { this.post(['cs', 't_' + G.startAp.id, g].concat(this.wind(c), this.depRwy(G) || this.clearance(c, 'cl_takeoff'), this.weatherNote(c))); if (G.mission) this.post(['m_' + G.mission.def.type]); }
        else if (st === 'final') {
          this.post(['cs', tower, g, 'onfinal', num(c.miles), 'mile_final'].concat(this.clearance(c, 'cl_land'), this.wind(c), this.crosswind(c)));
          if (c.wx.id !== 'clear') this.post(this.weatherNote(c));
        } else this.post(['cs', tower, g, 'welcome'].concat(this.dest(c), ['is_about', num(c.miles), 'miles_to_the', 'dir_' + c.dir, 'shout'], this.weatherNote(c)));
      }
      // after takeoff
      if (!S.tookOff && !P.onGround && f.liftoffRunway && P.agl > 100) {
        S.tookOff = true; S.cleared = false; S.sinceTO = 0;
        this.post(pick([['to_1', 'cs_end', 'to_1b'], ['cs', 'to_2'], ['to_3', 'cs_end', 'to_3b']]));
      }
      if (S.tookOff) S.sinceTO += dt;
      if (S.tookOff && !S.gearNag && P.gearPos > 0.9 && P.agl > 300 && S.sinceTO > 20) { S.gearNag = true; this.post(['cs', 'gear_nag']); }
      if (S.t > 60 && P.agl > 914 && !S.highAlt) { S.highAlt = true; this.post(['cs', 'high_alt']); }

      // landing clearance when inbound
      if (t && !S.cleared && !P.onGround && (!S.tookOff || S.sinceTO > 40) && t.gs !== undefined && P.vel[1] < 2 &&
          t.dist < 6000 && t.dist > 1300 && Math.abs(FA.wrapAngle((P.euler().hdg - t.landHdg) * D)) < 45 * D) {
        S.cleared = true; S.saidHigh = S.saidLow = false;
        this.post(['cs', 'seeyou', num(c.miles), 'mile_final'].concat(this.clearance(c, 'cl_land'), this.wind(c), this.crosswind(c)));
      }
      // approach coaching
      if (t && t.gs !== undefined && t.dist < 3500 && t.dist > 500 && !P.onGround) {
        S.high = t.gs > 1.8 ? S.high + dt : 0; S.low = t.gs < -1.8 ? S.low + dt : 0;
        if (S.high > 3 && !S.saidHigh) { S.saidHigh = true; this.post(pick([['high_1', 'cs_end', 'high_1b'], ['high_2']])); }
        if (S.low > 3 && !S.saidLow) { S.saidLow = true; this.post(pick([['cs', 'low_1'], ['low_2', 'cs_end', 'low_2b']])); }
        if (P.gearPos < 0.5 && P.agl < 250 && !S.gearShort) { S.gearShort = true; this.post(['cs', 'gear_short'], { urgent: true }); }
      }
      if (P.stalled && !P.onGround && S.t - S.stallT > 25) { S.stallT = S.t; this.post(['stall', 'cs_end'], { urgent: true }); }

      // landing reactions
      if (f.landing && f.landing !== S.lastLanding) {
        S.lastLanding = f.landing; var L = f.landing, welcome = 'w_' + c.ap;
        if (!L.onRunway) this.post(L.road ? ['cs', 'road_landing'].concat(G.engineOut ? ['safe_down'] : []) : G.engineOut ? ['cs', 'safe_down'] : ['cs', 'offfield']);
        else {
          var lines = {
            A: [['land_A1', 'cs_end'], ['land_A2'], ['land_A3', 'cs_end']],
            B: [['land_B1', 'cs_end', welcome], ['land_B2', 'cs_end']],
            C: [['land_C1', welcome], ['land_C2', 'cs_end']],
            D: [['land_D1', welcome], ['land_D2']],
            F: [['land_F1', welcome]]
          }[L.grade] || [[welcome]];
          var msg = pick(lines).slice();
          if (L.rings && L.rings.total >= 5 && L.rings.hit === L.rings.total) msg.push('rings_all');
          msg.push(pick(['brake_1', 'brake_2', 'brake_3']));
          this.post(msg);
        }
      }
      if (G.goAroundT !== S.gaT) { S.gaT = G.goAroundT; S.cleared = false; this.post([pick(['goaround_1', 'goaround_2'])]); }
      if (G.circuitT !== S.cT) { S.cT = G.circuitT; this.post(['circuit']); }
      if (S.lastLanding && !f.landing && !P.onGround) { S.lastLanding = null; S.cleared = false; S.tookOff = true; S.sinceTO = 0; this.post([pick(['tng_1', 'tng_2'])]); }
      // low pass
      var rh = !P.onGround && G.world.runwayAt(P.pos[0], P.pos[2]);
      if (rh && P.agl < 15 && P.ias * FA.KT > 80) S.lowPass = S.t;
      if (S.lowPass !== null && S.t - S.lowPass > 3 && !P.onGround) { S.lowPass = null; this.post([pick(['lowpass_1', 'lowpass_2'])]); }
      // leaving the area
      var far = Math.abs(P.pos[0]) > 85000 || Math.abs(P.pos[2]) > 85000;
      if (far && !S.far) { S.far = true; this.post(['cs', 'far']); }
      if (Math.max(Math.abs(P.pos[0]), Math.abs(P.pos[2])) < 80000) S.far = false;
      // lightning
      if (G.bolt && !S.bolt && G.bolt.age < 0.2) {
        S.bolt = true; var mi = Math.max(1, Math.round(G.bolt.dist / 1609));
        this.post(['bolt_1', num(mi), mi > 1 ? 'bolt_2' : 'bolt_2s', 'cs_end']);
      }
      // small talk while cruising
      if (!P.onGround && P.agl > 150 && (!t || t.dist > 6500) && !this.current && !this.queue.length) {
        S.chatT -= dt;
        if (S.chatT <= 0 && S.chats < 4) {
          S.chats++; S.chatT = 80 + Math.random() * 70;
          var opts = ['ch_' + c.biome + '_1', 'ch_' + c.biome + '_2', 'ch_' + c.biome + '_3', 'ch_gen_1', 'ch_gen_2', 'ch_gen_3'];
          if (c.wx.id === 'storm') opts.push('ch_storm');
          this.post(['cs', pick(opts)]);
        }
      }
    }
  };

  FA.Radio = Radio;
})();
