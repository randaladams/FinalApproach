'use strict';
// =====================================================================================
// TOWER RADIO (one-way, friendly tower voice)
// Self-contained feature. To remove it completely:
//   1. delete this file and its <script> line in index.html
//   2. remove the "FA.radio" lines in main.js and hud.js, and the TOWER RADIO rows in ui.js
//   3. (optional) remove the speak/stopSpeaking/ttsAvailable bridge methods in MainActivity.java
// Or turn it off in Settings > Tower radio. The code before this feature is on the
// "pre-tower-voice" branch on GitHub (release build-7).
// =====================================================================================
//
// Voice: Android text-to-speech through the app (AndroidBridge.speak), or the browser's
// speechSynthesis when testing on a computer. Every call is also shown as a caption.
// The radio "watches" the game each frame and decides what to say; the game itself
// doesn't need to know the radio exists.

(function () {
  var D = FA.DEG;
  var CALLSIGN = '24';            // "Skylark two four"
  var DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];

  // Templates: numbers in {braces} are read digit by digit (runways, headings); the rest is read normally.
  function say(t) { return t.replace(/\{([0-9]+)\}/g, function (m, g) { return g.split('').map(function (c) { return DIG[+c]; }).join(' '); }); }
  function show(t) { return t.replace(/\{([0-9]+)\}/g, '$1'); }
  function pick(a, r) { return a[Math.floor((r || Math.random)() * a.length)]; }
  function cs() { return 'Skylark {' + CALLSIGN + '}'; }
  function hdg3(d) { d = Math.round(d / 10) * 10 % 360; if (d === 0) d = 360; return ('00' + d).slice(-3); }
  function compass(deg) { return ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(((deg % 360) + 360) % 360 / 45) % 8]; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function rwy(id) { return '{' + id.replace(/^0/, '') + '}'; }

  function Radio(audio) {
    this.A = audio;
    this.queue = []; this.current = null; this.caption = null; this.gap = 0; this.seq = 0;
    this.native = !!(window.AndroidBridge && AndroidBridge.speak);
    this.web = !this.native && 'speechSynthesis' in window;
    this.f = null;
    var self = this;
    window.FA_radioDone = function (id) { if (self.current && self.current.id === id) self.finish(); };
  }

  Radio.prototype = {
    enabled: function () { return FA.Save.data.settings.radio !== false; },
    volume: function () { var v = FA.Save.data.settings.volRadio; return (v === undefined ? 8 : v) / 10; },

    // ---------------------------------------------------------------- speaking
    post: function (text, opts) {
      opts = opts || {};
      if (!this.enabled()) return;
      var msg = { show: show(text), say: say(text), id: 'r' + (++this.seq), urgent: !!opts.urgent };
      if (msg.urgent) { this.queue = [msg]; this.stop(); }
      else if (this.queue.length < 3) this.queue.push(msg);
    },
    start: function (m) {
      this.current = m; this.caption = { text: m.show, t: 0 };
      var words = m.say.split(/\s+/).length;
      m.maxT = words / 2.4 + 2.5; m.t = 0;
      this.A.radioClick();
      var vol = this.volume();
      try {
        if (this.native && vol > 0) AndroidBridge.speak(m.say, vol, m.id);
        else if (this.web && vol > 0) {
          var u = new SpeechSynthesisUtterance(m.say), self = this;
          u.rate = 1.05; u.volume = vol; u.lang = 'en-US';
          u.onend = function () { if (self.current === m) self.finish(); };
          speechSynthesis.speak(u);
        }
      } catch (e) { /* fall back to caption only */ }
    },
    finish: function () {
      if (!this.current) return;
      this.A.radioClick();
      this.current = null; this.gap = 0.8;
      if (this.caption) this.caption.hold = 2.5;
    },
    stop: function () {
      try { if (this.native) AndroidBridge.stopSpeaking(); else if (this.web) speechSynthesis.cancel(); } catch (e) { }
      this.current = null;
    },
    silence: function () { this.queue = []; this.stop(); this.caption = null; },

    tick: function (dt) {
      if (this.current) {
        this.current.t += dt;
        if (this.current.t > this.current.maxT) this.finish(); // no "done" callback: move on anyway
      } else if (this.gap > 0) this.gap -= dt;
      else if (this.queue.length) this.start(this.queue.shift());
      if (this.caption) {
        this.caption.t += dt;
        if (!this.current && this.caption.hold !== undefined) { this.caption.hold -= dt; if (this.caption.hold <= 0) this.caption = null; }
      }
    },

    // ---------------------------------------------------------------- what the tower says
    ctx: function (G) {
      var t = G.updateTarget(), wx = G.wx, w = G.windNow || { kt: G.wind.kt, from: G.wind.from };
      var kt = Math.round(w.kt), wind;
      if (kt < 3) wind = 'winds are calm';
      else {
        wind = 'wind {' + hdg3(w.from) + '} at ' + kt;
        if (wx.gust >= 5) wind += ', gusting ' + Math.round(kt + wx.gust);
      }
      var landHdg = t ? t.landHdg : 0, xw = Math.sin((w.from - landHdg) * D) * w.kt;
      return {
        ap: G.world.ap.name, rw: t ? rwy(t.ident) : '', strip: t && t.rw.surface !== 'asphalt', stripName: t ? t.rw.name : '',
        wind: wind, xw: Math.abs(xw), xwSide: xw > 0 ? 'right' : 'left', wx: wx.id, tm: G.tm.id, biome: G.world.biome,
        miles: t ? Math.max(1, Math.round(t.dist / 1852)) : 0, dir: t ? compass(t.brg) : ''
      };
    },
    greeting: function (c) {
      return c.tm === 'night' ? pick(['good evening', 'good evening, night owl', 'evening, late one tonight']) :
        c.tm === 'sunset' ? pick(['good evening', 'evening', 'hey there, nice evening for it']) : pick(['good afternoon', 'hey there', 'good day']);
    },
    weatherNote: function (c) {
      var n = {
        clear: ['Beautiful day for flying.', 'Clear skies all the way out.', 'Smooth air today, enjoy it.'],
        cloudy: ['Some clouds around, nothing to worry about.', 'Few clouds out there, ceilings are high.'],
        windy: ['It is gusty today, so stay on your toes.', 'Breezy one today, expect some bumps.'],
        rain: ['Bit wet out there. The runway is damp, so give yourself extra room to stop.', 'Light rain on the field, runway is wet.'],
        fog: ['Visibility is poor in the fog. Trust your instruments and the glide path lights.', 'Pretty foggy out there. The approach lights are on for you.'],
        snow: ['Snow is coming down. The runway was plowed, but braking will be slippery.', 'Snowing on the field, take it easy on the brakes.'],
        storm: ['Heads up, thunderstorms in the area. Expect turbulence.', 'We have storms around the field, so it will be bumpy. Hang in there.']
      }[c.wx] || [''];
      var s = pick(n);
      if (c.tm === 'night' && c.wx !== 'fog') s += ' Runway lights are up for you.';
      return s;
    },
    crosswindNote: function (c) {
      return c.xw >= 9 ? ' Heads up, about ' + Math.round(c.xw) + ' knots of crosswind from the ' + c.xwSide + '.' : '';
    },
    chatter: function (c) {
      var A = {
        plains: ['Crop duster working the fields to the north. He will stay low.', 'Fair warning, geese reported near the river this morning.', 'The diner on the field says the pie is fresh today.'],
        mountains: ['Expect downdrafts near the ridges. Keep your speed up.', 'Pretty view of the peaks today, huh?', 'Ranger station reports elk on the meadow. Stay above them.'],
        island: ['Seaplane traffic in the lagoon, no factor for you.', 'Fishing boats heading out past the reef. Wave if you like.', 'Sea breeze is picking up. Classic island afternoon.'],
        desert: ['High density altitude today, so expect a lazy climb.', 'Hot air balloons were up this morning, all landed now.', 'Watch for thermals over the mesas, they can toss you around.'],
        arctic: ['Ice Field strip was groomed this morning.', 'Cold air means great performance. Enjoy it.', 'Ski plane traffic on the glacier, no factor.']
      }[c.biome] || [];
      var gen = ['Traffic, a Cherokee doing pattern work. He has you in sight.', 'Radio check, loud and clear. Just making sure you are still with me.', 'Still with you. Shout if you need anything.'];
      if (c.wx === 'storm') gen = gen.concat(['Another cell building to the ' + pick(['west', 'south', 'north']) + '. Keep clear of it.']);
      return cs() + ', ' + pick(A.concat(gen));
    },

    // Called every frame while flying. Watches the game and posts calls.
    update: function (G, dt) {
      this.tick(dt);
      if (!this.enabled() || !G.active) return;
      var f = G.flight, P = G.plane, S = this.s;
      if (this.f !== f) { // new flight
        this.f = f; this.queue = []; this.stop(); this.caption = null;
        this.s = S = { t: 0, intro: false, cleared: G.opts.start === 'final', tookOff: false, gearNag: false, high: 0, low: 0, saidHigh: false, saidLow: false,
          lastLanding: null, crash: false, chatT: 70 + Math.random() * 50, chats: 0, stallT: -99, lowPass: null, far: false, bolt: false, gearShort: false, ringsSaid: false };
      }
      if (G.mode !== 'flight' && !f.crashed) return;
      S.t += dt;
      var c = this.ctx(G), t = G.target;
      if (S.t > 60 && !S.highAlt0) S.highAlt0 = true;

      // crash
      if (f.crashed) {
        if (!S.crash) { S.crash = true; this.post(cs() + '! Are you okay? Emergency crews are on their way.', { urgent: true }); }
        return;
      }
      // intro
      if (!S.intro && S.t > 1.5) {
        S.intro = true;
        var g = this.greeting(c), st = G.opts.start;
        if (st === 'runway') this.post(cs() + ', ' + c.ap + ' Tower, ' + g + '. ' + cap(c.wind) + '. Runway ' + c.rw + ', cleared for takeoff. ' + this.weatherNote(c));
        else if (st === 'final') this.post(cs() + ', ' + c.ap + ' Tower, ' + g + '. I have you on a ' + c.miles + ' mile final. Runway ' + c.rw + ', cleared to land, ' + c.wind + '.' + this.crosswindNote(c));
        else this.post(cs() + ', ' + c.ap + ' Tower, ' + g + ', welcome! ' + (c.strip ? c.stripName : 'Runway ' + c.rw) + ' is about ' + c.miles + ' miles to the ' + c.dir + '. Give us a shout on final. ' + this.weatherNote(c));
        if (st === 'final' && c.wx !== 'clear') this.post(this.weatherNote(c));
      }
      // after takeoff
      if (!S.tookOff && !P.onGround && f.liftoffRunway && P.agl > 100) {
        S.tookOff = true; S.cleared = false;
        this.post(pick(['Nice takeoff, ' + cs() + '. The sky is all yours.', cs() + ', looking good. Enjoy the flight, and come back and see us.', 'Smooth departure, ' + cs() + '. Have fun up there.']));
      }
      if (S.tookOff && !S.gearNag && P.gearPos > 0.9 && P.agl > 300 && !S.clearedRecently) {
        S.gearNag = true; this.post(cs() + ', friendly reminder, your wheels are still hanging out. Play/Pause tucks them away.');
      }
      if (S.highAlt0 && P.agl > 3000 * 0.3048 && !S.highAlt) { S.highAlt = true; this.post(cs() + ', you are getting up there. Nice view?'); }

      // approach clearance (inbound from the air, or after a touch and go)
      S.sinceTO = S.tookOff ? (S.sinceTO || 0) + dt : 999;
      if (t && !S.cleared && !P.onGround && S.sinceTO > 40 && t.gs !== undefined && P.vel[1] < 2 && t.dist < 6000 && t.dist > 1300 && Math.abs(FA.wrapAngle((P.euler().hdg - t.landHdg) * D)) < 45 * D) {
        S.cleared = true; S.saidHigh = S.saidLow = false;
        this.post(cs() + ', I see you on about a ' + c.miles + ' mile final. Runway ' + c.rw + ', cleared to land, ' + c.wind + '.' + this.crosswindNote(c));
      }
      // approach coaching
      if (t && t.gs !== undefined && t.dist < 3500 && t.dist > 500 && !P.onGround) {
        S.high = t.gs > 1.8 ? S.high + dt : 0; S.low = t.gs < -1.8 ? S.low + dt : 0;
        if (S.high > 3 && !S.saidHigh) { S.saidHigh = true; this.post(pick(['You are looking a little high, ' + cs() + '. Ease off the power.', 'Bit high on the glide path there. Lower the nose a touch.'])); }
        if (S.low > 3 && !S.saidLow) { S.saidLow = true; this.post(pick([cs() + ', you are getting low. Add some power.', 'Looking low, ' + cs() + '. Bring it up a bit.'])); }
        if (P.gearPos < 0.5 && P.agl < 250 && !S.gearShort) { S.gearShort = true; this.post(cs() + ', check your wheels! Gear looks up from here.', { urgent: true }); }
      }
      // stall
      if (P.stalled && !P.onGround && S.t - S.stallT > 25) { S.stallT = S.t; this.post('Watch your airspeed, ' + cs() + '!', { urgent: true }); }
      // landing
      if (f.landing && f.landing !== S.lastLanding) {
        S.lastLanding = f.landing; var L = f.landing;
        if (!L.onRunway) this.post('Uh, ' + cs() + ', that is not exactly a runway. But we will take it.');
        else {
          var lines = {
            A: ['Ooh, smooth! Nice landing, ' + cs() + '.', 'Wow, we barely saw you touch down. Beautiful.', 'Textbook! Nice one, ' + cs() + '.'],
            B: ['Nice job, ' + cs() + '. Welcome to ' + c.ap + '.', 'Good landing, ' + cs() + '.'],
            C: ['Down and safe. Welcome to ' + c.ap + '.', 'Solid arrival, ' + cs() + '.'],
            D: ['Well, you are down. Welcome to ' + c.ap + '.', 'Firm one there. Everybody still has their teeth?'],
            F: ['That one rattled the windows up here. Welcome to ' + c.ap + '.']
          }[L.grade] || ['Welcome to ' + c.ap + '.'];
          var msg = pick(lines);
          if (L.rings && L.rings.total >= 5 && L.rings.hit === L.rings.total) msg += ' And right through every ring!';
          this.post(msg + ' ' + pick(['Tap Select to brake when ready.', 'Brake when you are ready.', 'Turn off when able.']));
        }
      }
      if (S.lastLanding && !f.landing && !P.onGround) { // touch and go
        S.lastLanding = null; S.cleared = false;
        this.post(pick(['Nice touch and go! Go around and try another.', 'Touch and go, nice. Come on around for another one.']));
      }
      // low pass
      var rh = !P.onGround && G.world.runwayAt(P.pos[0], P.pos[2]);
      if (rh && P.agl < 15 && P.ias * FA.KT > 80) S.lowPass = S.t;
      if (S.lowPass !== null && S.t - S.lowPass > 3 && !P.onGround) { S.lowPass = null; this.post(pick(['Ha! Nice fly-by, ' + cs() + '. The tower crew enjoyed that one.', 'Whoa, low pass! You rattled the coffee cups up here.'])); }
      // leaving the area
      var far = Math.abs(P.pos[0]) > 9000 || Math.abs(P.pos[2]) > 9000;
      if (far && !S.far) { S.far = true; this.post(cs() + ', you are getting pretty far out. Turn back toward the field.'); }
      if (!far && Math.max(Math.abs(P.pos[0]), Math.abs(P.pos[2])) < 8000) S.far = false;
      // lightning
      if (G.bolt && !S.bolt && G.bolt.age < 0.2) { S.bolt = true; var mi = Math.max(1, Math.round(G.bolt.dist / 1609)); this.post('Lightning strike, about ' + mi + ' mile' + (mi > 1 ? 's' : '') + ' out. Stay clear of that cell, ' + cs() + '.'); }
      // background chatter while cruising
      if (!P.onGround && P.agl > 150 && (!t || t.dist > 6500) && !this.current && !this.queue.length) {
        S.chatT -= dt;
        if (S.chatT <= 0 && S.chats < 4) { S.chats++; S.chatT = 80 + Math.random() * 70; this.post(this.chatter(c)); }
      }
    }
  };

  FA.Radio = Radio;
})();
