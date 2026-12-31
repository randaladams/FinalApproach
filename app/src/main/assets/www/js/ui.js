'use strict';
// Menu screens (DOM, 1280x720 layout scaled to the TV) with D-pad focus navigation.

FA.keyLabel = function (k) {
  return { FASTFWD: 'Fast-forward', REWIND: 'Rewind', PLAYPAUSE: 'Play/Pause', SELECT: 'Select', MENU: 'Menu', BACK: 'Back' }[k] || k;
};
FA.pitchUpKey = function () { return FA.Save.data.settings.pitchMode === 'pilot' ? 'Down' : 'Up'; };

(function () {
  var ICON_DPAD = '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="none" stroke="#E8EEF6" stroke-width="1.5"/><path d="M13 5 l3 4 h-6 z M13 21 l3 -4 h-6 z" fill="#E8EEF6"/></svg>';
  var ICON_LR = '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="none" stroke="#E8EEF6" stroke-width="1.5"/><path d="M5 13 l4 -3 v6 z M21 13 l-4 -3 v6 z" fill="#E8EEF6"/></svg>';
  var ICON_SEL = '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="none" stroke="#E8EEF6" stroke-width="1.5"/><circle cx="13" cy="13" r="5" fill="#E8EEF6"/></svg>';
  var ICON_BACK = '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="none" stroke="#E8EEF6" stroke-width="1.5"/><path d="M17 17 v-3 a3 3 0 0 0 -3 -3 h-6 M10 8 l-3 3 l3 3" fill="none" stroke="#E8EEF6" stroke-width="1.8"/></svg>';

  function hints(list, right) {
    var map = { move: [ICON_DPAD, 'Move'], change: [ICON_LR, 'Change value'], select: [ICON_SEL, 'Select'], start: [ICON_SEL, 'Start'], back: [ICON_BACK, 'Back'], exit: [ICON_BACK, 'Exit'], resume: [ICON_BACK, 'Resume'] };
    return '<div class="hints">' + list.map(function (k) { return '<span>' + map[k][0] + map[k][1] + '</span>'; }).join('') +
      (right ? '<span class="right">' + right + '</span>' : '') + '</div>';
  }
  // "What's new" box on the main menu the first few times after an update
  function whatsNew() {
    var S = FA.Save.data, v = FA.version(), b = FA.buildOf(v);
    if (S.seenVersion !== v) { S.seenVersion = v; S.newShows = 3; S.newSince = S.lastBuild || 0; S.lastBuild = b; FA.Save.save(); }
    if (FA._wnShow === undefined) { FA._wnShow = !!(S.newShows && b); if (FA._wnShow) { S.newShows--; FA.Save.save(); } } // shown for the first 3 launches after an update
    if (!FA._wnShow) return '';
    var list = FA.CHANGES.filter(function (c) { return c.build <= b && (c.build > S.newSince || c.build === b); }).slice(0, 2);
    if (!list.length) return '';
    return '<div style="position:absolute;right:64px;top:176px;width:420px;padding:18px 22px;border-radius:14px;background:rgba(10,20,36,0.78);border:1px solid rgba(255,181,71,0.35);display:flex;flex-direction:column;gap:6px">' +
      '<span style="font-size:13px;letter-spacing:2px;color:#FFB547">WHAT\'S NEW · ' + esc(v) + '</span>' +
      list.map(function (c, i) { return (i ? '<span style="font-size:12px;letter-spacing:2px;color:#9AACC4;margin-top:6px">BUILD ' + c.build + '</span>' : '') + c.items.map(function (t) { return '<span style="font-size:15px;line-height:1.35;color:#E8EEF6">• ' + esc(t) + '</span>'; }).join(''); }).join('') +
      '</div>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function biomeArt(b, w, h) {
    var P = {
      plains: ['#4f86c6', '#bcd7ea', '#7a9a6a', '#6e9a4e', '#8db35e'],
      mountains: ['#3e6e9e', '#a9c7dd', '#5b6b7c', '#2f5a3c', '#3e7048'],
      island: ['#2f7fc0', '#bfe3f2', '#2a8bb0', '#d9cfa0', '#3e8a3c'],
      desert: ['#4d86c0', '#f2d3a8', '#b5583a', '#c98c55', '#d9a670'],
      arctic: ['#6e8fb5', '#dbe7f2', '#8c9aac', '#e9eef4', '#ffffff']
    }[b];
    var peaks = { plains: 'M0 150 L120 140 L250 146 L380 136 L544 144', mountains: 'M0 150 L70 60 L120 110 L190 30 L250 100 L300 70 L370 130 L430 50 L500 110 L544 80',
      island: 'M0 160 L544 160', desert: 'M0 150 L60 150 L70 105 L170 105 L180 150 L330 150 L340 95 L460 95 L470 150 L544 150',
      arctic: 'M0 150 L60 40 L130 120 L210 20 L280 110 L340 50 L420 120 L480 30 L544 90' }[b];
    var snow = (b === 'mountains' || b === 'arctic') ? '<path d="M190 30 L212 55 L200 52 L190 62 L178 50 Z M430 50 L450 74 L438 70 L428 80 L418 68 Z M210 20 L232 48 L210 44 L196 52 Z" fill="#F2F5F8"/>' : '';
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 544 232" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<defs><linearGradient id="bs' + b + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + P[0] + '"/><stop offset="1" stop-color="' + P[1] + '"/></linearGradient></defs>' +
      '<rect width="544" height="232" fill="url(#bs' + b + ')"/>' +
      '<path d="' + peaks + ' L544 232 L0 232 Z" fill="' + P[2] + '"/>' + snow +
      '<path d="M0 178 L100 160 L200 172 L320 156 L440 170 L544 160 L544 232 L0 232 Z" fill="' + P[3] + '"/>' +
      '<path d="M0 200 L544 192 L544 232 L0 232 Z" fill="' + P[4] + '"/>' +
      '<path d="M262 194 L282 194 L340 232 L204 232 Z" fill="#3A3F48"/>' +
      '<path d="M271 198 L273 198 L274 207 L270 207 Z M270 214 L274 214 L276 229 L268 229 Z" fill="#E8EEF6"/></svg>';
  }

  var MAIN_ART = '<svg aria-hidden="true" width="1280" height="720" viewBox="0 0 1280 720" style="position:absolute;inset:0"><defs>' +
    '<linearGradient id="msky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A1424"/><stop offset="0.55" stop-color="#22315A"/><stop offset="0.8" stop-color="#C46A4A"/><stop offset="1" stop-color="#F2A65A"/></linearGradient>' +
    '<linearGradient id="mfade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0A1424" stop-opacity="0.97"/><stop offset="0.45" stop-color="#0A1424" stop-opacity="0.85"/><stop offset="0.75" stop-color="#0A1424" stop-opacity="0"/></linearGradient></defs>' +
    '<rect width="1280" height="520" fill="url(#msky)"/><circle cx="940" cy="500" r="46" fill="#FFD28A" opacity="0.9"/>' +
    '<path d="M0 470 L120 410 L230 450 L360 380 L470 440 L600 360 L720 430 L830 390 L960 455 L1080 395 L1180 440 L1280 410 L1280 720 L0 720 Z" fill="#2A2F4A"/>' +
    '<path d="M0 520 L160 480 L320 505 L520 470 L700 500 L900 478 L1100 500 L1280 485 L1280 720 L0 720 Z" fill="#1B2A2E"/>' +
    '<path d="M0 560 L1280 540 L1280 720 L0 720 Z" fill="#203528"/><path d="M880 548 L940 548 L1120 720 L700 720 Z" fill="#3A3F48"/>' +
    '<path d="M908 552 L912 552 L914 575 L906 575 Z M902 590 L918 590 L922 625 L898 625 Z M893 650 L927 650 L934 705 L886 705 Z" fill="#E8EEF6" opacity="0.85"/>' +
    '<g fill="#FFD28A"><circle cx="880" cy="548" r="2"/><circle cx="940" cy="548" r="2"/><circle cx="850" cy="577" r="2.5"/><circle cx="970" cy="577" r="2.5"/><circle cx="808" cy="618" r="3"/><circle cx="1012" cy="618" r="3"/><circle cx="752" cy="672" r="3.5"/><circle cx="1068" cy="672" r="3.5"/></g>' +
    '<g transform="translate(1000 250) rotate(-8)" fill="#0A1424"><path d="M-60 0 L60 -4 L72 0 L60 5 Z"/><path d="M-8 -2 L-40 -70 L-24 -70 L14 -2 Z"/><path d="M-8 3 L-30 48 L-18 48 L10 3 Z"/><path d="M-56 -1 L-70 -26 L-62 -26 L-46 -1 Z"/></g>' +
    '<rect width="1280" height="720" fill="url(#mfade)"/></svg>';

  var REMOTE_ART = '<svg width="676" height="560" viewBox="0 0 676 560" aria-hidden="true" style="position:absolute;left:0;top:56px">' +
    '<rect x="70" y="10" width="140" height="530" rx="62" fill="#1B2230" stroke="#3A4558" stroke-width="2"/><circle cx="140" cy="54" r="14" fill="#2C3647"/>' +
    '<circle cx="140" cy="150" r="58" fill="#2C3647" stroke="#5CD6F0" stroke-width="3"/><circle cx="140" cy="150" r="26" fill="#3A4558" stroke="#FFB547" stroke-width="3"/>' +
    '<path d="M140 100 l7 9 h-14 z M140 200 l7 -9 h-14 z M90 150 l9 -7 v14 z M190 150 l-9 -7 v14 z" fill="#E8EEF6"/>' +
    '<circle cx="102" cy="250" r="16" fill="#2C3647"/><path d="M107 255 v-4 a4 4 0 0 0 -4 -4 h-8 M98 243 l-4 4 l4 4" fill="none" stroke="#E8EEF6" stroke-width="2"/>' +
    '<circle cx="140" cy="250" r="16" fill="#2C3647"/><path d="M132 252 l8 -7 l8 7 v7 h-16 z" fill="none" stroke="#7F92AB" stroke-width="2"/>' +
    '<circle cx="178" cy="250" r="16" fill="#2C3647"/><path d="M171 245 h14 M171 250 h14 M171 255 h14" stroke="#E8EEF6" stroke-width="2"/>' +
    '<circle cx="102" cy="300" r="16" fill="#2C3647"/><path d="M108 294 l-7 6 l7 6 z M101 294 l-7 6 l7 6 z" fill="#E8EEF6"/>' +
    '<circle cx="140" cy="300" r="16" fill="#2C3647"/><path d="M133 293 l8 7 l-8 7 z" fill="#E8EEF6"/><path d="M144 293 v14 M148 293 v14" stroke="#E8EEF6" stroke-width="2"/>' +
    '<circle cx="178" cy="300" r="16" fill="#2C3647"/><path d="M172 294 l7 6 l-7 6 z M179 294 l7 6 l-7 6 z" fill="#E8EEF6"/>' +
    '<rect x="122" y="350" width="36" height="80" rx="18" fill="#2C3647"/>' +
    '<g stroke="#5C6B82" stroke-width="1.5" fill="none"><path d="M184 112 L300 64"/><path d="M198 150 L300 136"/><path d="M166 162 L300 208"/>' +
    '<path d="M86 250 L60 250 L60 340 L300 340"/><path d="M194 250 L300 270"/><path d="M178 318 L300 408"/><path d="M140 318 L300 470"/></g></svg>';

  function remoteLabels() {
    var pilot = FA.Save.data.settings.pitchMode === 'pilot';
    var rows = [
      [104, 'Up / Down: Pitch', pilot ? 'Up = nose down, Down = nose up' : 'Up = nose up, Down = nose down'],
      [176, 'Left / Right: Bank and turn', 'Bank stays when you let go · nose wheel on ground'],
      [248, 'Select: Flaps / Brakes', 'Air: tap for flaps. Ground: tap for brakes', true],
      [312, 'Menu: Camera · hold: Map', 'Tap: chase, cockpit, look left, look right, tower'],
      [380, 'Back: Pause', 'Opens the pause menu'],
      [448, 'Rewind / Fast-forward: Throttle', 'Hold to decrease / increase power'],
      [514, 'Play/Pause: Landing gear', 'Up after takeoff, down before landing']
    ];
    return rows.map(function (r) {
      return '<div style="position:absolute;left:310px;top:' + r[0] + 'px;width:350px;display:flex;flex-direction:column;gap:4px">' +
        '<span style="font-size:18px;font-weight:600;' + (r[3] ? 'color:#FFB547' : '') + '">' + r[1] + '</span><span style="font-size:14px;color:#9AACC4">' + r[2] + '</span></div>';
    }).join('');
  }

  function UI(root, game, audio) {
    this.root = root; this.game = game; this.A = audio;
    this.screens = {}; this.cur = null;
    this.setup = { ap: 0, wx: 0, tm: 0, start: 0, runway: 0 };
    var names = ['main', 'setup', 'achievements', 'settings', 'howto', 'pause', 'report', 'crash', 'loading', 'missions', 'mresult', 'confirm', 'map'];
    for (var i = 0; i < names.length; i++) {
      var el = document.createElement('div'); el.className = 'screen'; el.id = 's-' + names[i]; root.appendChild(el);
      this.screens[names[i]] = { el: el, items: [], index: 0 };
    }
  }

  UI.prototype = {
    show: function (name, opts) {
      for (var k in this.screens) this.screens[k].el.classList.remove('on');
      this.cur = name;
      var s = this.screens[name];
      if (this['build_' + name]) this['build_' + name](s, opts || {});
      s.el.classList.add('on');
      this.focus(s, s.index || 0);
    },
    // Yes/No box drawn over the current screen. Focus starts on the safe choice.
    confirm: function (title, text, yesLabel, noLabel, onYes) {
      var self = this, prev = this.cur, s = this.screens.confirm;
      s.el.className = 'screen on'; s.el.style.background = 'rgba(4,10,20,0.62)'; s.el.style.zIndex = 50;
      s.el.innerHTML = '<div style="position:absolute;left:340px;top:200px;width:600px;padding:36px 40px;border-radius:18px;background:#0F1C2E;border:1px solid rgba(232,238,246,0.18);display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 60px rgba(0,0,0,0.5)">' +
        '<div style="font-size:34px;font-weight:700">' + esc(title) + '</div>' +
        '<div style="font-size:19px;line-height:1.45;color:#B4C3D6">' + esc(text) + '</div>' +
        '<div id="cfb" style="display:flex;gap:14px;margin-top:12px"></div></div>';
      var box = s.el.querySelector('#cfb');
      function close() { s.el.classList.remove('on'); self.cur = prev; }
      var items = [[noLabel, function () { close(); }], [yesLabel, function () { close(); onYes(); }]];
      s.nav = 'row';
      s.items = items.map(function (d) { var b = document.createElement('div'); b.className = 'btn'; b.style.height = '58px'; b.style.minWidth = '200px'; b.textContent = d[0]; box.appendChild(b); return { el: b, select: d[1] }; });
      s.index = 0; s.back = close;
      this.cur = 'confirm';
      this.focus(s, 0);
    },
    hide: function () { for (var k in this.screens) this.screens[k].el.classList.remove('on'); this.cur = null; },
    visible: function () { return this.cur !== null; },
    focus: function (s, i) {
      if (!s.items.length) return;
      i = FA.clamp(i, 0, s.items.length - 1);
      if (s.items[s.index] && s.items[s.index].el) s.items[s.index].el.classList.remove('focus');
      s.index = i;
      var it = s.items[i];
      if (it.el) {
        it.el.classList.add('focus');
        if (it.el.scrollIntoView && s.scroller) {
          var r = it.el.offsetTop - s.scroller.scrollTop;
          if (r < 0) s.scroller.scrollTop = it.el.offsetTop - 4;
          else if (r + it.el.offsetHeight > s.scroller.clientHeight) s.scroller.scrollTop = it.el.offsetTop + it.el.offsetHeight - s.scroller.clientHeight + 4;
        }
      }
      if (it.onFocus) it.onFocus();
      if (s.onFocus) s.onFocus();
    },
    key: function (name) {
      var s = this.screens[this.cur]; if (!s) return;
      var it = s.items[s.index], nav = s.nav || 'list';
      if (s.onKey && s.onKey(name)) return;
      if (name === 'BACK') { if (s.back) { this.A.click(); s.back(); } return; }
      if (name === 'SELECT') { if (it && it.select) { this.A.click(); it.select(); } return; }
      var dir = { UP: -1, DOWN: 1, LEFT: -1, RIGHT: 1 }[name];
      if (dir === undefined) return;
      var vertical = name === 'UP' || name === 'DOWN';
      if (nav === 'list') {
        if (vertical) { this.move(s, s.index + dir); }
        else if (it && (dir < 0 ? it.left : it.right)) { this.A.move(); (dir < 0 ? it.left : it.right)(); }
      } else if (nav === 'row') {
        if (!vertical) this.move(s, s.index + dir);
      }
    },
    move: function (s, i) {
      var n = s.items.length;
      if (!n) return;
      i = ((i % n) + n) % n; // wrap around: past the bottom goes to the top, above the top goes to the bottom
      this.A.move(); this.focus(s, i);
    },

    // ------------------------------------------------------------------ main menu
    build_main: function (s) {
      var S = FA.Save.data, st = S.stats, self = this;
      s.el.className = 'screen solid on';
      s.el.innerHTML = MAIN_ART +
        '<div style="position:absolute;left:80px;top:52px;width:560px;display:flex;flex-direction:column;gap:26px">' +
        '<div style="display:flex;flex-direction:column;gap:8px"><div class="kicker mono">FIRE TV FLIGHT SIM</div>' +
        '<h1 style="margin:0;font-weight:700;font-size:72px;line-height:0.95;letter-spacing:-1px">Final<br>Approach</h1>' +
        '<p style="margin:0;font-size:18px;color:#B4C3D6">Take off, fly, and land at five airfields.</p></div>' +
        '<div id="mm" style="display:flex;flex-direction:column;gap:8px;width:440px"></div></div>' +
        '<div style="position:absolute;right:64px;top:64px;display:flex;gap:28px;padding:16px 24px;border-radius:14px;background:rgba(10,20,36,0.72);border:1px solid rgba(232,238,246,0.14)">' +
        '<div class="stat"><span class="k">FLIGHTS</span><span class="v mono">' + st.flights + '</span></div>' +
        '<div class="stat"><span class="k">LANDINGS</span><span class="v mono">' + st.landings + '</span></div>' +
        '<div class="stat"><span class="k">SOFTEST</span><span class="v mono" style="color:#5CD6F0">' + (st.softest === null ? '—' : st.softest + ' fpm') + '</span></div></div>' +
        whatsNew() +
        hints(['move', 'select', 'exit'], 'Final Approach ' + FA.version() + ' · Fire TV');
      var box = s.el.querySelector('#mm');
      var items = [
        ['Missions', '<span class="count mono">' + FA.missionsDone() + ' / ' + FA.MISSIONS.length + '</span>', function () { self.show('missions'); }],
        ['Free Flight', '<span class="sub">Pick airport + weather</span>', function () { self.show('setup'); }],
        ['Quick Landing', '<span class="sub">Random final approach</span>', function () { self.quick(); }],
        ['Achievements', '<span class="count mono">' + FA.Save.count() + ' / ' + FA.ACHIEVEMENTS.length + '</span>', function () { self.show('achievements', { from: 'main' }); }],
        ['How to Fly', '', function () { self.show('howto', { from: 'main' }); }],
        ['Settings', '', function () { self.show('settings', { from: 'main' }); }]
      ];
      s.items = items.map(function (d) {
        var b = document.createElement('div'); b.className = 'btn'; b.style.height = '52px'; b.innerHTML = '<span>' + d[0] + '</span>' + d[1];
        box.appendChild(b); return { el: b, select: d[2] };
      });
      s.back = function () { self.confirm('Exit Final Approach?', 'Your achievements and missions are saved.', 'Exit', 'Stay', function () { if (window.AndroidBridge && AndroidBridge.exit) AndroidBridge.exit(); }); };
    },

    quick: function () {
      var r = Math.random;
      var wxPick = [0, 1, 2, 3, 4, 5, 6][Math.floor(r() * 7)];
      var tm = r() < 0.6 ? 0 : (r() < 0.5 ? 1 : 2);
      var ap = Math.floor(r() * FA.AIRPORTS.length);
      this.launch({ ap: ap, wx: wxPick, tm: tm, start: 'final', runway: r() < 0.25 ? 1 : 0 });
    },

    launch: function (o) {
      var self = this;
      this.lastLaunch = o;
      this.show('loading', { ap: o.ap });
      setTimeout(function () {
        try { self.game.startFlight(o); self.hide(); }
        catch (e) { FA.fatal(e); }
      }, 60);
    },

    build_loading: function (s, o) {
      s.el.className = 'screen solid on';
      var ap = FA.AIRPORTS[o.ap || 0];
      s.el.innerHTML = '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px">' +
        '<div class="kicker mono">PREPARING FLIGHT</div><div style="font-size:40px;font-weight:700">' + esc(ap.name) + '</div>' +
        '<div style="font-size:18px;color:#9AACC4">Building terrain and weather…</div></div>';
      s.items = []; s.back = null;
    },

    // ------------------------------------------------------------------ flight setup
    build_setup: function (s) {
      var self = this, st = this.setup;
      s.el.className = 'screen solid on';
      s.el.innerHTML = '<div style="position:absolute;left:64px;right:64px;top:40px;display:flex;align-items:baseline;gap:16px">' +
        '<div class="h1">Free Flight</div><span style="font-size:17px;color:#9AACC4">Set up your flight</span></div>' +
        '<div id="rows" style="position:absolute;left:64px;top:116px;width:560px;display:flex;flex-direction:column;gap:10px"></div>' +
        '<div id="card" class="card" style="position:absolute;left:672px;top:116px;width:544px"></div>' +
        hints(['move', 'change', 'start', 'back']);
      var rows = s.el.querySelector('#rows'), card = s.el.querySelector('#card');
      var defs = [
        ['AIRPORT', function () { return FA.AIRPORTS[st.ap].name; }, function (d) { st.ap = (st.ap + d + FA.AIRPORTS.length) % FA.AIRPORTS.length; st.runway = 0; }],
        ['RUNWAY', function () { var a = FA.AIRPORTS[st.ap]; return st.runway === 0 ? 'Main (' + a.runways[0].len * 3.28 / 100 * 100 + ')' : a.runways[1].name; }, function (d) { st.runway = 1 - st.runway; }],
        ['WEATHER', function () { return FA.WEATHER[st.wx].name; }, function (d) { st.wx = (st.wx + d + FA.WEATHER.length) % FA.WEATHER.length; }],
        ['TIME OF DAY', function () { return FA.TIMES[st.tm].name; }, function (d) { st.tm = (st.tm + d + FA.TIMES.length) % FA.TIMES.length; }],
        ['START FROM', function () { return FA.STARTS[st.start].name; }, function (d) { st.start = (st.start + d + FA.STARTS.length) % FA.STARTS.length; }],
        ['FLIGHT ASSIST', function () { return FA.Save.data.settings.assist ? 'On' : 'Off'; }, function () { FA.Save.data.settings.assist = !FA.Save.data.settings.assist; FA.Save.save(); }]
      ];
      defs[1][1] = function () { var r = FA.AIRPORTS[st.ap].runways[st.runway]; return st.runway === 0 ? 'Main runway' : r.name; };
      s.items = defs.map(function (d) {
        var el = document.createElement('div'); el.className = 'row';
        el.innerHTML = '<span class="lbl">' + d[0] + '</span><span class="arr">' + FA.icon('left', '#5CD6F0', 22) + '</span><span class="val"></span><span class="arr">' + FA.icon('right', '#5CD6F0', 22) + '</span>';
        rows.appendChild(el);
        var val = el.querySelector('.val');
        var it = { el: el, render: function () { val.textContent = d[1](); } };
        it.left = function () { d[2](-1); refresh(); }; it.right = function () { d[2](1); refresh(); };
        it.select = function () { d[2](1); refresh(); };
        return it;
      });
      var go = document.createElement('div'); go.className = 'btn primary'; go.style.marginTop = '6px'; go.style.height = '62px'; go.textContent = 'Start flight';
      rows.appendChild(go);
      s.items.push({ el: go, select: function () { self.launch({ ap: st.ap, wx: st.wx, tm: st.tm, start: FA.STARTS[st.start].id, runway: st.runway }); } });
      function refresh() {
        s.items.forEach(function (i) { if (i.render) i.render(); });
        var ap = FA.AIRPORTS[st.ap], rw = ap.runways[st.runway], wx = FA.WEATHER[st.wx];
        var a = Math.round(rw.hdg / 10) % 36 || 36, b = (a + 18) % 36 || 36;
        var pips = ''; for (var i = 1; i <= 4; i++) pips += '<span style="width:12px;height:12px;border-radius:3px;background:' + (i <= ap.difficulty ? '#FFB547' : 'rgba(232,238,246,0.2)') + '"></span>';
        var elev = rw.elev === 'auto' ? '' : FA.fmtInt(rw.elev * FA.FT) + ' ft';
        var vis = wx.vis >= 10000 ? '10+ MI' : (wx.vis / 1609).toFixed(1) + ' MI';
        card.innerHTML = biomeArt(ap.biome, 544, 190) +
          '<div style="padding:18px 24px;display:flex;flex-direction:column;gap:12px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-size:26px;font-weight:700">' + esc(ap.name) + '</div>' +
          '<span style="display:flex;align-items:center;gap:6px;font-size:13px;color:#9AACC4">DIFFICULTY ' + pips + '</span></div>' +
          '<div style="font-size:15px;line-height:1.45;color:#B4C3D6">' + esc(ap.desc) + '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">' +
          '<div class="stat"><span class="k">RUNWAY</span><span class="v mono" style="font-size:18px">' + ('0' + a).slice(-2) + ' / ' + ('0' + b).slice(-2) + '</span></div>' +
          '<div class="stat"><span class="k">LENGTH</span><span class="v mono" style="font-size:18px">' + FA.fmtInt(rw.len * FA.FT) + ' ft</span></div>' +
          '<div class="stat"><span class="k">' + (elev ? 'ELEVATION' : 'SURFACE') + '</span><span class="v mono" style="font-size:18px">' + (elev || rw.surface.toUpperCase()) + '</span></div></div>' +
          '<div style="padding:12px 14px;border-radius:10px;background:rgba(255,181,71,0.1);border:1px solid rgba(255,181,71,0.35);font-size:14px;line-height:1.4;color:#FFD9A0" class="mono">' +
          wx.name.toUpperCase() + ' · WIND ' + wx.wind[0] + '-' + wx.wind[1] + ' KT' + (wx.gust ? ' GUSTS' : '') + '<br>VIS ' + vis + ' · ' + FA.TIMES[st.tm].name.toUpperCase() + ' · ' + FA.STARTS[st.start].name.toUpperCase() + '</div>' +
          '<div style="font-size:13px;color:#9AACC4">Also here: ' + esc(ap.runways[1 - st.runway].name) + (st.runway === 0 ? ' (backcountry ' + ap.runways[1].surface + ')' : ' (main runway)') + '</div></div>';
      }
      refresh();
      s.back = function () { self.show('main'); };
    },

    // ------------------------------------------------------------------ achievements
    build_achievements: function (s, o) {
      var self = this; s.from = o.from || s.from || 'main';
      s.cat = s.cat || 0;
      s.el.className = 'screen solid on';
      var n = FA.Save.count(), tot = FA.ACHIEVEMENTS.length;
      s.el.innerHTML = '<div style="position:absolute;left:64px;right:64px;top:36px;display:flex;align-items:center;justify-content:space-between">' +
        '<div style="display:flex;align-items:baseline;gap:18px"><div class="h1">Achievements</div><span class="mono" style="font-size:20px;color:#FFB547">' + n + ' / ' + tot + '</span></div>' +
        '<div style="width:320px;height:10px;border-radius:5px;background:rgba(232,238,246,0.12);overflow:hidden"><div style="width:' + (n / tot * 100) + '%;height:100%;background:#FFB547"></div></div></div>' +
        '<div id="tabs" class="tabs" style="position:absolute;left:64px;top:104px"></div>' +
        '<div id="sc" style="position:absolute;left:64px;right:64px;top:168px;bottom:60px;overflow:hidden"><div id="grid" class="agrid" style="padding:4px 0"></div></div>' +
        hints(['move', 'back'], 'Left / Right on the tabs changes category');
      var tabs = s.el.querySelector('#tabs'), grid = s.el.querySelector('#grid');
      s.scroller = s.el.querySelector('#sc');
      FA.ACH_CATS.forEach(function (c, i) {
        var t = document.createElement('div'); t.className = 'tab' + (i === s.cat ? ' sel' : ''); t.textContent = c; tabs.appendChild(t);
      });
      var list = FA.ACHIEVEMENTS.filter(function (a) { return s.cat === 0 || a.cat === FA.ACH_CATS[s.cat]; });
      var tabItem = { el: tabs.children[s.cat], tab: true };
      s.items = [tabItem];
      list.forEach(function (a) {
        var done = FA.Save.has(a.id), el = document.createElement('div'), prog = FA.Save.progress(a.id);
        el.className = 'ach' + (done ? ' done' : '');
        var bar = (!done && a.target && prog !== null) ? '<div style="display:flex;align-items:center;gap:8px;margin-top:auto"><div class="bar"><div style="width:' + (prog / a.target * 100) + '%"></div></div><span class="mono" style="font-size:12px;color:#9BE7F7">' + prog + ' / ' + a.target + '</span></div>' : '';
        el.innerHTML = '<div class="badge">' + (done ? FA.icon(a.icon, '#1A1206', 26) : FA.icon('lock', '#9AACC4', 22)) + '</div>' +
          '<div style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1"><span class="t">' + esc(a.name) + '</span><span class="d">' + esc(a.desc) + '</span>' + bar + '</div>';
        grid.appendChild(el);
        s.items.push({ el: el });
      });
      s.index = Math.min(s.index || 0, s.items.length - 1);
      s.onKey = function (k) {
        var i = s.index;
        if (i === 0) {
          if (k === 'LEFT' || k === 'RIGHT') {
            s.cat = (s.cat + (k === 'LEFT' ? -1 : 1) + FA.ACH_CATS.length) % FA.ACH_CATS.length; s.index = 0; self.A.move();
            self.build_achievements(s, {}); self.focus(s, 0); return true;
          }
          if (k === 'DOWN') { self.move(s, 1); return true; }
          if (k === 'UP') { self.move(s, s.items.length - 1); return true; }
          return false;
        }
        var g = i - 1, cols = 4;
        if (k === 'LEFT') { self.move(s, g % cols > 0 ? i - 1 : Math.min(i + cols - 1, s.items.length - 1)); return true; }
        if (k === 'RIGHT') { self.move(s, g % cols < cols - 1 && i + 1 < s.items.length ? i + 1 : i - (g % cols)); return true; }
        if (k === 'UP') { self.move(s, g < cols ? 0 : i - cols); return true; }
        if (k === 'DOWN') { if (i + cols < s.items.length) self.move(s, i + cols); else if (Math.floor(g / cols) < Math.floor((s.items.length - 2) / cols)) self.move(s, s.items.length - 1); else self.move(s, 0); return true; }
        return k === 'LEFT' || k === 'RIGHT' || k === 'SELECT';
      };
      s.back = function () { s.index = 0; self.show(s.from); };
    },

    // ------------------------------------------------------------------ settings
    build_settings: function (s, o) {
      var self = this, S = FA.Save.data.settings; s.from = o.from || s.from || 'main';
      s.el.className = 'screen ' + (s.from === 'pause' ? 'dim' : 'solid') + ' on';
      s.el.innerHTML = '<div style="position:absolute;left:64px;top:40px" class="h1">Settings</div>' +
        '<div id="rows" style="position:absolute;left:64px;top:96px;width:720px;height:560px;overflow:hidden;display:flex;flex-direction:column;gap:6px;padding:4px 0;box-sizing:border-box"></div>' +
        '<div id="note" style="position:absolute;left:840px;top:116px;width:376px;font-size:16px;line-height:1.5;color:#B4C3D6"></div>' +
        hints(['move', 'change', 'back'], 'Version ' + FA.version());
      var rows = s.el.querySelector('#rows'), note = s.el.querySelector('#note');
      s.scroller = rows;
      var q = ['Performance (960×540)', 'Balanced (1280×720)', 'Sharp (1920×1080)'];
      var defs = [
        ['PITCH CONTROL', function () { return S.pitchMode === 'pilot' ? 'Pilot: Up = nose down' : 'Arcade: Up = nose up'; }, function () { S.pitchMode = S.pitchMode === 'pilot' ? 'arcade' : 'pilot'; },
          'Pilot style works like a real control stick: push forward (Up) to dive, pull back (Down) to climb. Arcade style flips it.'],
        ['FLIGHT ASSIST', function () { return S.assist ? 'On' : 'Off'; }, function () { S.assist = !S.assist; },
          'With assist on, holding climb raises the nose to the best climbing speed (about 65 kt) and won\'t stall. Left / Right set a bank that stays when you let go (it pauses at a 2-minute turn), turns hold your altitude, and you roll back to level to stop turning. Turn it off for a more hands-on feel.'],
        ['ENGINE VOLUME', function () { return S.volEngine + ' / 10'; }, function (d) { S.volEngine = FA.clamp(S.volEngine + d, 0, 10); self.A.setVolumes(S); },
          'The engine and propeller.'],
        ['ENVIRONMENT VOLUME', function () { return S.volEnv + ' / 10'; }, function (d) { S.volEnv = FA.clamp(S.volEnv + d, 0, 10); self.A.setVolumes(S); },
          'Wind rushing past, rain and thunder.'],
        ['ALERTS + EFFECTS', function () { return S.volFx + ' / 10'; }, function (d) { S.volFx = FA.clamp(S.volFx + d, 0, 10); self.A.setVolumes(S); self.A.beep(); },
          'Stall horn, warnings, altitude call-out beeps, touchdowns, gear and flap motors, and menu sounds.'],
        ['GRAPHICS', function () { return q[S.quality]; }, function (d) { S.quality = (S.quality + d + 3) % 3; if (FA.onQuality) FA.onQuality(); },
          'Balanced is smooth on the Fire TV Stick 4K. Try Sharp if it stays smooth, or Performance if it stutters.'],
        ['APPROACH DISTANCE', function () { return { close: 'Close (1 NM)', mid: 'Mid (2 NM)', far: 'Far (4 NM)' }[S.approachDist]; },
          function (d) { var o = ['close', 'mid', 'far'], i = o.indexOf(S.approachDist); S.approachDist = o[(i + d + 3) % 3]; },
          'How far out final approach practice starts (Quick Landing, Start from: Final approach, and Jump to final approach). Close is about 40 seconds to touchdown, Far about 3 minutes.'],
        ['ENGINE FAILURE TEST', function () { return S.engineTest ? 'On (temporary)' : 'Off'; }, function () { S.engineTest = !S.engineTest; },
          'For trying out emergency landings: when On, the engine quits 30 seconds after you are airborne. Turn it Off again when you are done. (Real failures are very rare and only happen on long flights.)'],
        ['GLIDE PATH RINGS', function () { return S.rings ? 'On' : 'Off'; }, function () { S.rings = !S.rings; },
          'Shows rings along the ideal descent to the runway. Fly through them: the next ring is amber, rings you make turn green, misses turn red.'],
        ['TOWER RADIO', function () { return S.radio !== false ? 'On' : 'Off'; }, function () { S.radio = S.radio === false; if (!S.radio && FA.radio) FA.radio.silence(); },
          'A friendly tower controller talks to you during the flight: clearances, wind, weather, tips and a little small talk. Calls are also shown as captions.'],
        ['TOWER RADIO VOLUME', function () { return (S.volRadio === undefined ? 6 : S.volRadio) + ' / 10'; }, function (d) { S.volRadio = FA.clamp((S.volRadio === undefined ? 6 : S.volRadio) + d, 0, 10); self.A.setVolumes(S); self.A.radioClick(); },
          'Volume of the tower voice and radio clicks. At 0 you still get the captions.'],
        ['LIGHTNING', function () { return S.lightning === 'off' ? 'Off' : 'On'; }, function () { S.lightning = S.lightning === 'off' ? 'soft' : 'off'; },
          'In thunderstorms, lightning bolts appear out in the sky (the screen does not flash). Turn them off if you prefer; you will still hear the thunder.']
      ];
      s.items = defs.map(function (d) {
        var el = document.createElement('div'); el.className = 'row'; el.style.height = '48px';
        el.innerHTML = '<span class="lbl" style="width:210px">' + d[0] + '</span><span class="arr">' + FA.icon('left', '#5CD6F0', 22) + '</span><span class="val"></span><span class="arr">' + FA.icon('right', '#5CD6F0', 22) + '</span>';
        rows.appendChild(el);
        var val = el.querySelector('.val'); val.textContent = d[1]();
        function ch(dir) { d[2](dir); FA.Save.save(); val.textContent = d[1](); }
        return { el: el, left: function () { ch(-1); }, right: function () { ch(1); }, select: function () { ch(1); }, onFocus: function () { note.textContent = d[3]; } };
      });
      // ---- check for updates (GitHub releases): check, then download and open the Fire TV installer
      var upd = document.createElement('div'); upd.className = 'btn'; upd.style.marginTop = '6px'; upd.style.height = '48px';
      rows.appendChild(upd);
      var bridgeOK = !!(window.AndroidBridge && AndroidBridge.checkUpdate);
      var U0 = this;
      function updLabel() {
        var r = U0.updState || {}, t = 'Check for updates', sub = 'You have ' + FA.version(), hint = 'Looks on GitHub for a newer version of Final Approach and installs it.';
        if (!bridgeOK) { sub = 'Only on the Fire TV app'; }
        else if (r.state === 'checking') { t = 'Checking for updates…'; sub = 'Asking GitHub'; }
        else if (r.state === 'latest') { t = 'You\'re up to date'; sub = 'Version 1.0.' + r.current + ' is the newest'; }
        else if (r.state === 'available') { t = 'Install version 1.0.' + r.latest; sub = (r.size ? (r.size / 1048576).toFixed(1) + ' MB · ' : '') + 'you have 1.0.' + r.current; hint = 'Press Select to download it. The Fire TV installer will open: choose Install, then Open. Your progress and settings are kept.'; }
        else if (r.state === 'downloading') { t = 'Downloading… ' + (r.pct >= 0 ? r.pct + '%' : (r.got / 1048576).toFixed(1) + ' MB'); sub = 'Please wait'; }
        else if (r.state === 'installing') { t = 'Opening the installer…'; sub = 'Choose Install, then Open'; hint = 'If the Fire TV asks, allow Final Approach to install apps (Settings > My Fire TV > Developer options > Install unknown apps), then try again.'; }
        else if (r.state === 'permission') { t = 'Allow installs, then try again'; sub = 'Turn on Final Approach in the list'; hint = 'The Fire TV needs your permission for Final Approach to install updates. Turn it on in the screen that opened, come back, and press Select again.'; }
        else if (r.state === 'error') { t = 'Couldn\'t check for updates'; sub = 'Press Select to try again'; hint = r.message || 'Something went wrong.'; }
        upd.innerHTML = '<span>' + esc(t) + '</span><span class="sub">' + esc(sub) + '</span>';
        return hint;
      }
      var updItem = { el: upd, onFocus: function () { note.textContent = updLabel(); },
        select: function () {
          if (!bridgeOK) return;
          var r = U0.updState || {};
          if (r.state === 'checking' || r.state === 'downloading') return;
          if (r.state === 'available') {
            var go = function () { U0.updState = { state: 'downloading', pct: 0, got: 0 }; updItem.onFocus(); AndroidBridge.installUpdate(); };
            if (self.game && self.game.active) self.confirm('Install the update now?', 'Your current flight will end when the installer opens.', 'Install', 'Not now', function () { go(); });
            else go();
            return;
          }
          U0.updState = { state: 'checking' }; updItem.onFocus(); AndroidBridge.checkUpdate();
        } };
      s.items.push(updItem);
      window.FA_update = function (r) { // answers from the Android side
        U0.updState = r;
        if (U0.cur === 'settings') { var foc = U0.screens.settings.items[U0.screens.settings.index] === updItem; var h = updLabel(); if (foc) note.textContent = h; }
      };
      updLabel();

      var reset = document.createElement('div'); reset.className = 'btn danger'; reset.style.marginTop = '6px'; reset.style.height = '48px';
      reset.innerHTML = '<span>Reset all progress</span><span class="sub">Achievements and stats</span>';
      rows.appendChild(reset);
      var armed = false;
      s.items.push({ el: reset, onFocus: function () { note.textContent = 'Erases achievements and pilot stats on this device. Settings are kept.'; },
        select: function () {
          if (!armed) { armed = true; reset.querySelector('span').textContent = 'Press Select again to confirm'; return; }
          var keep = FA.Save.data.settings; FA.Save.reset(); FA.Save.data.settings = keep; FA.Save.save();
          reset.querySelector('span').textContent = 'Progress reset'; armed = false;
        } });
      s.back = function () { self.show(s.from); };
    },

    // ------------------------------------------------------------------ how to fly
    build_howto: function (s, o) {
      var self = this; s.from = o.from || s.from || 'main';
      s.el.className = 'screen ' + (s.from === 'pause' ? 'dim' : 'solid') + ' on';
      var up = FA.pitchUpKey();
      s.el.innerHTML = '<div style="position:absolute;left:64px;top:40px;width:420px;display:flex;flex-direction:column;gap:18px">' +
        '<div class="h1">How to Fly</div>' +
        '<div style="font-size:15px;line-height:1.55;color:#B4C3D6"><b style="color:#FFB547">Take off</b><br>1. Hold Fast-forward for full power.<br>2. At about 50 kt, hold ' + up + ' to raise the nose.<br>3. Climb away, then press Play/Pause to raise the gear.</div>' +
        '<div style="font-size:15px;line-height:1.55;color:#B4C3D6"><b style="color:#FFB547">Land</b><br>1. Line up with the runway using the arrow and mini-map.<br>2. Gear down (Play/Pause), flaps to Full (tap Select twice).<br>3. Fly about 65 kt. Keep the lights beside the runway two white, two red.<br>4. Just above the runway, cut power and raise the nose a little.<br>5. Once down, tap Select to brake: light, medium, hard.</div>' +
        '<div style="font-size:14px;line-height:1.5;color:#9AACC4">Under 300 fpm is a smooth landing. Under 60 fpm is butter. Watch your fuel on long flights: stop on a main runway to refuel. If the engine quits, let go to glide at 65 kt and land on a runway, road or flat field.</div></div>' +
        '<div style="position:absolute;left:540px;top:40px;width:676px;height:620px;border-radius:18px;background:rgba(232,238,246,0.05);border:1px solid rgba(232,238,246,0.12)">' +
        '<span style="position:absolute;left:32px;top:24px;font-size:14px;letter-spacing:3px;color:#9BE7F7">REMOTE CONTROLS</span>' + REMOTE_ART + remoteLabels() + '</div>' +
        hints(['back']);
      s.items = [{ el: null }];
      s.back = function () { self.show(s.from); };
    },

    // ------------------------------------------------------------------ pause
    build_pause: function (s) {
      var self = this, g = this.game;
      s.el.className = 'screen dim on';
      var ft = FA.fmtInt(g.plane.pos[1] * FA.FT);
      s.el.innerHTML = '<div style="position:absolute;left:64px;top:56px;width:420px;display:flex;flex-direction:column;gap:10px">' +
        '<span class="kicker mono">PAUSED' + (g.mission && !g.mission.done ? ' · ' + esc(g.mission.def.title.toUpperCase()) : '') + '</span><div class="h1" style="margin-bottom:14px">' + esc(g.here().name) + ' · ' + ft + ' ft</div><div id="pm" style="display:flex;flex-direction:column;gap:10px"></div></div>' +
        '<div style="position:absolute;left:540px;top:40px;width:676px;height:620px;border-radius:18px;background:rgba(232,238,246,0.05);border:1px solid rgba(232,238,246,0.12)">' +
        '<span style="position:absolute;left:32px;top:24px;font-size:14px;letter-spacing:3px;color:#9BE7F7">REMOTE CONTROLS</span>' + REMOTE_ART + remoteLabels() + '</div>';
      var box = s.el.querySelector('#pm'), o = g.opts;
      var items = [
        ['Resume', function () { self.resume(); }],
        ['Map · nearest places to land', function () { self.show('map'); }],
        ['Flight speed: ' + (g.simSpeed || 1) + 'x', function () { g.simSpeed = { 1: 2, 2: 4, 4: 1 }[g.simSpeed || 1]; this.el.textContent = 'Flight speed: ' + g.simSpeed + 'x' + (g.simSpeed > 1 ? ' (high up, away from airports)' : ''); }],
        g.mission && !g.mission.done ? ['Restart mission', function () { self.launchMission(g.mission.def); }] : ['Restart flight', function () { self.launch(o); }],
        g.mission && !g.mission.done ? null : ['Jump to final approach', function () { var t = g.target; self.launch({ ap: t ? t.rw.airport.idx : o.ap, wx: o.wx, tm: o.tm, start: 'final', runway: t ? t.rw.idx : o.runway, end: t ? t.end : undefined }); }],
        ['Settings', function () { self.show('settings', { from: 'pause' }); }],
        ['Achievements', function () { self.show('achievements', { from: 'pause' }); }],
        ['Quit to main menu', function () {
          var mis = g.mission && !g.mission.done;
          self.confirm(mis ? 'Leave this mission?' : 'Leave this flight?', mis ? 'Your progress on ' + g.mission.def.title + ' will be lost.' : 'You will go back to the main menu.', 'Leave', 'Keep flying', function () { self.quit(); });
        }]
      ];
      s.items = items.filter(Boolean).map(function (d, i) {
        var b = document.createElement('div'); b.className = 'btn'; b.style.height = i === 0 ? '58px' : '50px'; b.textContent = d[0]; box.appendChild(b);
        var it = { el: b }; it.select = function () { d[1].call(it); }; return it;
      });
      s.index = 0;
      s.back = function () { self.resume(); };
    },
    // ------------------------------------------------------------------ map
    build_map: function (s) {
      var self = this, g = this.game, zoom = this.mapZoom || 0;
      s.el.className = 'screen on'; s.el.style.background = 'rgba(4,10,20,0.88)';
      s.el.innerHTML = '<canvas id="mapc" width="820" height="640" style="position:absolute;left:30px;top:40px;width:820px;height:640px;border-radius:14px"></canvas>' +
        '<div style="position:absolute;left:880px;top:40px;width:370px;display:flex;flex-direction:column;gap:8px">' +
        '<span class="kicker mono">' + (zoom === 0 ? 'MAP · NEARBY' : 'MAP · WHOLE REGION') + '</span>' +
        '<div style="font-size:15px;color:#9AACC4;margin-bottom:6px">Nearest places to put down. <span style="color:' + (g.engineOut ? '#FF6B5E' : '#FFB547') + '">Dashed circle: how far you can glide with the engine off.</span></div>' +
        '<div id="mpl" style="display:flex;flex-direction:column;gap:8px"></div></div>' +
        '<div style="position:absolute;left:880px;bottom:28px;width:370px;font-size:14px;line-height:1.5;color:#9AACC4">Up / Down: choose · Select: guide me there<br>Left / Right: nearby or whole region · Menu or Back: close</div>';
      var list = s.el.querySelector('#mpl'), pl = FA.Map.places(g).slice(0, 6), items = [];
      pl.forEach(function (p) {
        var b = document.createElement('div'); b.className = 'btn'; b.style.cssText = 'height:auto;padding:10px 16px;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left';
        var nm = (p.d / 1852), on = g.divert && g.divert.rw === p.rw;
        b.innerHTML = '<span style="font-size:18px;font-weight:700">' + esc(p.name) + (on ? ' <span style="color:#5CD6F0">· guiding</span>' : '') + '</span>' +
          '<span style="font-size:14px;color:#B4C3D6">' + esc(p.kind) + ' · ' + (nm < 10 ? nm.toFixed(1) : Math.round(nm)) + ' NM · heading ' + ('00' + Math.round(p.brg) % 360).slice(-3) + '°' +
          (g.plane.onGround ? '' : p.glide ? ' · <span style="color:#7BE495">glide OK</span>' : ' · <span style="color:#FF8A7E">too far to glide</span>') + '</span>';
        list.appendChild(b);
        items.push({ el: b, place: p, select: function () { g.setDivert(p); self.closeMap(); } });
      });
      if (g.divert) {
        var c = document.createElement('div'); c.className = 'btn'; c.style.height = '48px'; c.textContent = 'Stop guiding (back to normal target)'; list.appendChild(c);
        items.push({ el: c, select: function () { g.setDivert(null); self.closeMap(); } });
      }
      s.items = items; s.nav = 'list'; s.index = 0;
      s.back = function () { self.closeMap(); };
      s.onKey = function (name) {
        if (name === 'MENU') { self.A.click(); self.closeMap(); return true; }
        if (name === 'LEFT' || name === 'RIGHT') { self.A.move(); self.mapZoom = zoom === 0 ? 1 : 0; var keep = s.index; self.show('map'); self.focus(self.screens.map, keep); return true; }
        return false;
      };
      var cv = s.el.querySelector('#mapc'), x = cv.getContext('2d');
      function draw() { var it = s.items[s.index]; FA.Map.draw(x, g, 0, 0, 820, 640, zoom, it && it.place); }
      s.onFocus = draw;
      this.focus(s, 0);
      draw();
    },
    closeMap: function () { this.resume(); },
    resume: function () { this.hide(); this.game.mode = 'flight'; this.game.keys = {}; this.game.selectDown = null; },
    quit: function () { this.game.active = false; this.game.mode = 'menu'; this.A.silence(); this.show('main'); },

    // ------------------------------------------------------------------ landing report
    build_report: function (s, L) {
      var self = this, g = this.game, o = g.opts;
      s.el.className = 'screen dim on';
      var gradeCol = { A: '#5CD6F0', B: '#7FE3A0', C: '#FFB547', D: '#FF9A5E', F: '#FF6B5E' }[L.grade] || '#9AACC4';
      var title = { A: 'Smooth landing!', B: 'Nice landing', C: 'Solid landing', D: 'A firm arrival', F: 'You made it… just' }[L.grade] || (L.road ? 'Highway landing!' : 'Field landing');
      var good = '#7FE3A0', ok = '#FFB547', bad = '#FF6B5E';
      var stats = [];
      if (L.onRunway) {
        var tdz = Math.abs(L.dist - L.aim);
        stats = [
          ['TOUCHDOWN RATE', Math.round(L.fpm) + ' fpm', L.fpm < 60 ? ['Butter', good] : L.fpm < 240 ? ['Soft', good] : L.fpm < 500 ? ['Firm', ok] : ['Hard', bad]],
          ['CENTERLINE', g.offsetText(L.offset), Math.abs(L.offset) < 2 ? ['Excellent', good] : Math.abs(L.offset) < 6 ? ['Good', ok] : ['Off center', bad]],
          ['TOUCHDOWN POINT', FA.fmtInt(L.dist * FA.FT) + ' ft in', tdz < 60 ? ['In the zone', good] : L.dist < 0 ? ['Short', bad] : ['Long', ok]],
          ['BANK AT TOUCHDOWN', Math.round(L.bank) + '°', L.bank < 2 ? ['Level', good] : L.bank < 5 ? ['Slight', ok] : ['Steep', bad]],
          ['SPEED AT TOUCHDOWN', Math.round(L.ias) + ' kt', L.ias < 71 && L.ias > 52 ? ['On target', good] : L.ias >= 71 ? ['A bit fast', ok] : ['Slow', ok]],
          ['STOPPED IN', FA.fmtInt((L.stopDist || 0) * FA.FT) + ' ft', L.stoppedOnRunway ? ['Full stop', good] : ['Left runway', ok]]
        ];
      }
      var earned = (L.earned || []).slice(0, 3).map(function (id) {
        var d = FA.Save.def(id);
        return '<div class="earned"><div class="badge">' + FA.icon(d.icon, '#1A1206', 26) + '</div><div style="display:flex;flex-direction:column"><span style="font-size:19px;font-weight:600">' + esc(d.name) + '</span><span style="font-size:14px;color:#B4C3D6">' + esc(d.desc) + '</span></div></div>';
      }).join('');
      var so = FA.Save.data.stats.aStreak, soDone = FA.Save.has('smooth_operator');
      var next = soDone ? '' : '<div style="padding:14px 16px;border-radius:12px;background:rgba(232,238,246,0.06);display:flex;flex-direction:column;gap:8px">' +
        '<div style="display:flex;justify-content:space-between;font-size:15px"><span>Smooth Operator</span><span class="mono" style="color:#9BE7F7">' + Math.min(so, 3) + ' / 3</span></div>' +
        '<div class="bar" style="flex:none;height:8px"><div style="width:' + (Math.min(so, 3) / 3 * 100) + '%"></div></div><span style="font-size:13px;color:#9AACC4">Three A-grade landings in a row</span></div>';
      var sub = L.onRunway ? 'Score ' + L.score + ' · ' + (L.crosswind >= 1 ? Math.round(L.crosswind) + ' kt crosswind' : 'calm crosswind') + (L.bounced ? ' · bounced' : '') + (L.rings ? ' · rings ' + L.rings.hit + '/' + L.rings.total : '') : 'Land on a runway for a grade';
      s.el.innerHTML = '<div style="position:absolute;left:80px;top:56px;display:flex;align-items:center;gap:28px">' +
        '<div class="report-grade" style="background:' + gradeCol + '">' + L.grade + '</div>' +
        '<div style="display:flex;flex-direction:column;gap:6px"><span style="font-size:14px;letter-spacing:3px;color:#9BE7F7">LANDED · ' + esc((L.runwayName || L.airport).toUpperCase()) + (L.ident ? ' RWY ' + L.ident : '') + '</span>' +
        '<div style="font-size:52px;font-weight:700">' + title + '</div><span style="font-size:18px;color:#B4C3D6">' + sub + '</span></div></div>' +
        '<div style="position:absolute;left:80px;top:236px;width:640px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px">' +
        stats.map(function (r) { return '<div class="rstat"><div class="top"><span>' + r[0] + '</span><span style="font-weight:600;color:' + r[2][1] + '">' + r[2][0] + '</span></div><span class="v mono">' + r[1] + '</span></div>'; }).join('') + '</div>' +
        '<div style="position:absolute;left:768px;top:236px;width:432px;display:flex;flex-direction:column;gap:14px">' +
        (earned ? '<span style="font-size:13px;letter-spacing:2px;color:#FFB547">EARNED THIS FLIGHT</span>' + earned : '') + next + '</div>' +
        '<div id="rb" style="position:absolute;left:80px;bottom:48px;display:flex;gap:14px"></div>';
      var rb = s.el.querySelector('#rb');
      var items = [
        ['Keep flying', function () { self.hide(); g.continueAfterStop(); }],
        ['Take off again', function () { self.launch({ ap: L.rw ? L.rw.airport.idx : o.ap, wx: o.wx, tm: o.tm, start: 'runway', runway: L.rw ? L.rw.idx : o.runway, end: L.rw ? L.end : undefined }); }],
        ['Retry approach', function () { self.launch({ ap: L.rw ? L.rw.airport.idx : o.ap, wx: o.wx, tm: o.tm, start: 'final', runway: L.rw ? L.rw.idx : o.runway, end: L.rw ? L.end : undefined }); }],
        ['Main menu', function () { self.quit(); }]
      ];
      s.nav = 'row';
      s.items = items.map(function (d) {
        var b = document.createElement('div'); b.className = 'btn'; b.style.height = '60px'; b.textContent = d[0]; rb.appendChild(b); return { el: b, select: d[1] };
      });
      s.index = 0;
      s.back = function () { self.quit(); };
    },

    // ------------------------------------------------------------------ missions
    launchMission: function (m) {
      var self = this;
      this.show('loading', { ap: m.start.ap });
      setTimeout(function () { try { self.game.startMission(m); self.hide(); } catch (e) { FA.fatal(e); } }, 60);
    },
    build_missions: function (s) {
      var self = this, S = FA.Save.data.missions;
      s.el.className = 'screen solid on';
      s.el.innerHTML = '<div style="position:absolute;left:64px;right:64px;top:36px;display:flex;align-items:baseline;gap:16px">' +
        '<div class="h1">Missions</div><span class="mono" style="font-size:18px;color:#FFB547">' + FA.missionsDone() + ' / ' + FA.MISSIONS.length + ' complete</span></div>' +
        '<div id="ml" style="position:absolute;left:64px;top:100px;width:500px;height:556px;overflow:hidden;display:flex;flex-direction:column;gap:8px;padding:3px 0;box-sizing:border-box"></div>' +
        '<div id="md" class="card" style="position:absolute;left:600px;top:100px;width:616px;padding:26px 30px;box-sizing:border-box;display:flex;flex-direction:column;gap:14px"></div>' +
        hints(['move', 'start', 'back']);
      var ml = s.el.querySelector('#ml'), md = s.el.querySelector('#md');
      s.scroller = ml;
      var names = FA.AIRPORTS.map(function (a) { return a.name; });
      s.items = FA.MISSIONS.map(function (m) {
        var st = S[m.id], stars = st && st.done ? new Array(st.stars + 1).join('★') + new Array(4 - st.stars).join('☆') : '';
        var el = document.createElement('div'); el.className = 'btn'; el.style.height = '54px'; el.style.flexShrink = '0';
        el.innerHTML = '<span style="display:flex;align-items:center;gap:12px">' + FA.icon(m.icon, '#FFB547', 22) + esc(m.title) + '</span><span class="sub" style="color:#FFB547">' + (stars || m.type) + '</span>';
        ml.appendChild(el);
        return { el: el, select: function () { self.launchMission(m); }, onFocus: function () {
          var route = [m.start.air ? 'In the air, 3,000 ft over the farms' : names[m.start.ap] + (m.start.runway ? ' (' + FA.AIRPORTS[m.start.ap].runways[m.start.runway].name + ')' : '')].concat(m.legs.map(function (L) {
            if (L.type === 'road') return L.road;
            if (L.type === 'photo') return 'Photo rings: ' + L.points.map(function (q) { return q.name; }).join(', ');
            if (L.type === 'search') return 'Search area southeast of ' + names[m.start.ap];
            if (L.type === 'touchgo') return L.count + ' touch-and-gos at ' + names[L.ap];
            return L.runway ? FA.AIRPORTS[L.ap].runways[L.runway].name : names[L.ap];
          }));
          var pips = ''; for (var i = 1; i <= 5; i++) pips += '<span style="width:12px;height:12px;border-radius:3px;background:' + (i <= m.difficulty ? '#FFB547' : 'rgba(232,238,246,0.2)') + '"></span>';
          md.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><span class="kicker mono">' + m.type.toUpperCase() + '</span><span style="display:flex;gap:5px;align-items:center;font-size:12px;color:#9AACC4">DIFFICULTY ' + pips + '</span></div>' +
            '<div style="font-size:32px;font-weight:700">' + esc(m.title) + '</div>' +
            '<div style="font-size:17px;line-height:1.5;color:#C3CFDE">' + esc(m.brief) + '</div>' +
            (m.challenge ? '<div style="font-size:15px;line-height:1.45;color:#E8EEF6;border-left:3px solid #FFB547;padding-left:12px"><b style="color:#FFB547">THE CHALLENGE</b><br>' + esc(m.challenge) + '</div>' : '') +
            '<div style="font-size:15px;line-height:1.7;color:#E8EEF6"><b style="color:#9BE7F7">ROUTE</b><br>' + route.map(esc).join(' &#8594; ') + '</div>' +
            '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">' +
            '<div class="stat"><span class="k">WEATHER</span><span class="v" style="font-size:17px">' + FA.WEATHER[m.wx].name + ', ' + FA.TIMES[m.tm].name.toLowerCase() + '</span></div>' +
            '<div class="stat"><span class="k">FUEL</span><span class="v mono" style="font-size:17px">' + (m.burn ? 'Full · heavy load' : 'Full tank') + '</span></div>' +
            '<div class="stat"><span class="k">' + (m.timeLimit ? 'TIME LIMIT' : 'PASSENGERS') + '</span><span class="v mono" style="font-size:17px">' + (m.timeLimit ? Math.round(m.timeLimit / 60) + ' min' : (m.comfort ? 'Rate comfort' : 'None')) + '</span></div></div>' +
            (st && st.done ? '<div style="font-size:15px;color:#7FE3A0">Completed · best ' + Math.round(st.best) + ' min · ' + new Array(st.stars + 1).join('★') + '</div>' : '<div style="font-size:14px;color:#9AACC4">Tip: stop on any main runway to refuel. Flight speed 2x/4x is in the pause menu.</div>');
        } };
      });
      s.back = function () { self.show('main'); };
    },
    build_mresult: function (s, r) {
      var self = this, m = r.def;
      s.el.className = 'screen dim on';
      var earned = (r.earned || []).slice(0, 3).map(function (id) {
        var d = FA.Save.def(id);
        return '<div class="earned"><div class="badge">' + FA.icon(d.icon, '#1A1206', 26) + '</div><div style="display:flex;flex-direction:column"><span style="font-size:19px;font-weight:600">' + esc(d.name) + '</span><span style="font-size:14px;color:#B4C3D6">' + esc(d.desc) + '</span></div></div>';
      }).join('');
      var body;
      if (r.ok) {
        var stars = new Array(r.stars + 1).join('★') + new Array(4 - r.stars).join('☆');
        body = '<span class="kicker mono" style="color:#7FE3A0">MISSION COMPLETE</span>' +
          '<div style="font-size:56px;font-weight:700">' + esc(m.title) + '</div>' +
          '<div style="font-size:52px;color:#FFB547;letter-spacing:6px">' + stars + '</div>' +
          '<div style="font-size:20px;color:#E8EEF6">' + esc(m.legs[m.legs.length - 1].done) + '</div>' +
          '<div style="font-size:17px;color:#B4C3D6">Time ' + Math.round(r.mins) + ' min · landings ' + (r.grades.length ? r.grades.join(' ') : '—') + (r.comfort !== null ? ' · passenger comfort ' + r.comfort + '%' : '') + '</div>'+
          (r.rewound ? '<div style="font-size:16px;color:#FFB547">You went back in time after a crash, so this run earns 1 star at most.</div>' : '');
      } else {
        body = '<span class="kicker mono" style="color:' + (r.safe ? '#FFB547' : '#FF6B5E') + '">MISSION FAILED</span>' +
          '<div style="font-size:52px;font-weight:700">' + esc(m.title) + '</div>' +
          '<div style="font-size:22px;line-height:1.45;color:#E8EEF6">' + esc(r.reason) + '</div>'+
          (r.crashed && self.game.canRewind() ? '<div style="font-size:17px;color:#B4C3D6">Go back 2 minutes to try that part again. You can still finish, but the mission then earns 1 star at most.</div>' : '');
      }
      s.el.innerHTML = '<div style="position:absolute;left:80px;top:90px;width:700px;display:flex;flex-direction:column;gap:14px">' + body + '</div>' +
        '<div style="position:absolute;left:820px;top:110px;width:380px;display:flex;flex-direction:column;gap:14px">' + (earned ? '<span style="font-size:13px;letter-spacing:2px;color:#FFB547">EARNED</span>' + earned : '') + '</div>' +
        '<div id="rb" style="position:absolute;left:80px;bottom:56px;display:flex;gap:14px"></div>';
      var rb = s.el.querySelector('#rb');
      var items = [];
      if (!r.ok && r.crashed && self.game.canRewind()) items.push(['Go back 2 minutes', function () { self.hide(); self.game.rewind(120); }]);
      items = items.concat([[r.ok ? 'More missions' : 'Restart mission', function () { if (r.ok) { self.game.active = false; self.A.silence(); self.show('missions'); } else self.launchMission(m); }],
        [r.ok ? 'Fly again' : 'Missions', function () { if (r.ok) self.launchMission(m); else { self.game.active = false; self.A.silence(); self.show('missions'); } }],
        ['Main menu', function () { self.quit(); }]]);
      s.nav = 'row';
      s.items = items.map(function (d) { var b = document.createElement('div'); b.className = 'btn'; b.style.height = '60px'; b.textContent = d[0]; rb.appendChild(b); return { el: b, select: d[1] }; });
      s.index = 0;
      s.back = function () { self.quit(); };
    },

    // ------------------------------------------------------------------ crash
    build_crash: function (s, info) {
      var self = this, o = this.game.opts;
      s.el.className = 'screen dim on';
      s.el.innerHTML = '<div style="position:absolute;left:80px;top:120px;width:900px;display:flex;flex-direction:column;gap:16px">' +
        '<span class="kicker mono" style="color:#FF6B5E">CRASH</span><div style="font-size:56px;font-weight:700">That didn\'t go to plan</div>' +
        '<div style="font-size:22px;line-height:1.45;color:#E8EEF6">' + esc(info.reason) + '</div>' +
        '<div style="font-size:16px;color:#9AACC4">Tip: on final, keep about 65 kt with full flaps, follow the glide path lights, and touch down gently.</div></div>' +
        '<div id="cb" style="position:absolute;left:80px;bottom:60px;display:flex;gap:14px"></div>';
      var cb = s.el.querySelector('#cb');
      var t = this.game.target;
      var items = [];
      if (this.game.canRewind()) items.push(['Go back 2 minutes', function () { self.hide(); self.game.rewind(120); }]);
      items = items.concat([
        ['Try again', function () { self.launch(o); }],
        ['Practice the approach', function () { self.launch({ ap: o.ap, wx: o.wx, tm: o.tm, start: 'final', runway: t ? t.rw.idx : o.runway, end: t ? t.end : undefined }); }],
        ['Main menu', function () { self.quit(); }]
      ]);
      s.nav = 'row';
      s.items = items.map(function (d) { var b = document.createElement('div'); b.className = 'btn'; b.style.height = '60px'; b.textContent = d[0]; cb.appendChild(b); return { el: b, select: d[1] }; });
      s.index = 0;
      s.back = function () { self.quit(); };
    }
  };

  FA.UI = UI;
})();
