'use strict';
// Boot, screen scaling, input routing and the frame loop.

(function () {
  FA.fatal = function (e) {
    var el = document.getElementById('fatal');
    if (el) el.textContent = 'Something went wrong:\n' + ((e && (e.stack || e.message)) || e);
    if (window.console) console.error(e);
  };
  window.addEventListener('error', function (ev) { FA.fatal(ev.error || ev.message); });

  var S = FA.Save.load();
  var glc = document.getElementById('gl'), hudc = document.getElementById('hud'), uiRoot = document.getElementById('ui');
  var R, A = new FA.Audio(), G, H, U;
  try { R = new FA.Renderer(glc); } catch (e) { FA.fatal(e); return; }
  A.setVolumes(S.settings);
  G = new FA.Game(R, A);
  FA.debugGame = G;
  if (FA.Radio) FA.radio = new FA.Radio(A); // tower radio (optional feature, see radio.js)
  H = new FA.HUD(hudc);
  U = new FA.UI(uiRoot, G, A);
  G.onReport = function (L) { U.show('report', L); };
  G.onCrash = function (info) {
    if (G.mission && !G.mission.done) { G.mission.done = true; U.show('mresult', { ok: false, crashed: true, def: G.mission.def, reason: info.reason, earned: [] }); }
    else U.show('crash', info);
  };
  G.onMission = function (r) { setTimeout(function () { U.show('mresult', r); }, r.ok ? 2500 : 1200); };

  // ---- layout: 1280x720 design scaled to the screen; GL resolution from the quality setting
  function layout() {
    var w = window.innerWidth, h = window.innerHeight, s = Math.min(w / 1280, h / 720);
    var ox = (w - 1280 * s) / 2, oy = (h - 720 * s) / 2;
    uiRoot.style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + s + ')';
    var hc = H ? H.c : hudc;
    hc.style.left = ox + 'px'; hc.style.top = oy + 'px'; hc.style.width = (1280 * s) + 'px'; hc.style.height = (720 * s) + 'px';
    var q = [[960, 540], [1280, 720], [1920, 1080]][FA.Save.data.settings.quality] || [1280, 720];
    var dpr = window.devicePixelRatio || 1, maxW = Math.round(w * dpr), rw = Math.min(q[0], maxW), rh = Math.round(rw * h / w);
    R.resize(rw, rh);
  }
  FA.onQuality = layout;
  // coming back from the Fire TV home screen: re-measure the screen, rebuild the ground around the plane
  var lastResume = 0;
  window.FA_resume = function () {
    var now = performance.now();
    if (now - lastResume < 500) return; lastResume = now;
    H.rebuild(); layout(); hudWasOn = true;
  };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) FA_resume(); });
  R.onRestored = function () { H.rebuild(); layout(); if (G.active && G.world) G.world.tiles.prebuild({ pos: G.plane.pos, f: G.plane.f }, 20000); };
  window.addEventListener('resize', layout);
  layout();

  // ---- input
  function pause() {
    if (G.active && G.mode === 'flight' && !U.visible()) { G.mode = 'paused'; A.silence(); if (FA.radio) FA.radio.silence(); U.show('pause'); }
  }
  window.FA_pause = pause;
  window.FA_map = function () {
    if (G.active && G.mode === 'flight' && !U.visible()) { G.mode = 'paused'; G.keys = {}; A.silence(); if (FA.radio) FA.radio.silence(); U.show('map'); }
  };
  function handleKey(name, down) {
    A.init();
    if (U.visible()) {
      if (down) U.key(name);
      if (!down) G.onKey(name, false);
      return;
    }
    if (G.active) {
      if (name === 'BACK') { if (down) pause(); return; }
      G.onKey(name, down);
    }
  }
  window.FA_key = handleKey;

  // keyboard (for testing on a computer)
  var KB = { ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Enter: 'SELECT', ' ': 'SELECT',
    Escape: 'BACK', Backspace: 'BACK', m: 'MENU', M: 'MENU', p: 'PLAYPAUSE', P: 'PLAYPAUSE', g: 'PLAYPAUSE', G: 'PLAYPAUSE',
    '[': 'REWIND', ',': 'REWIND', ']': 'FASTFWD', '.': 'FASTFWD' };
  var held = {};
  window.addEventListener('keydown', function (e) {
    var k = KB[e.key]; if (!k) return;
    e.preventDefault();
    if (held[e.key]) return; held[e.key] = true;
    handleKey(k, true);
  });
  window.addEventListener('keyup', function (e) {
    var k = KB[e.key]; if (!k) return;
    e.preventDefault(); delete held[e.key];
    handleKey(k, false);
  });

  // ---- frame loop
  var last = performance.now(), hudWasOn = false;
  FA.stats = { fps: 0, frames: 0, t: 0 };
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    FA.stats.frames++; FA.stats.t += dt;
    if (FA.stats.t > 1) { FA.stats.fps = FA.stats.frames / FA.stats.t; FA.stats.frames = 0; FA.stats.t = 0; }
    try {
      if (!G.active) { if (hudWasOn) { H.clear(); hudWasOn = false; } if (FA.radio) { if (FA.radio.f) { FA.radio.silence(); FA.radio.f = null; } FA.radio.menuTick(); } return; }
      var running = G.mode !== 'paused';
      if (running) { var sp = G.speedNow(); G.update(dt * sp); }
      if (running && FA.Map && G.mode === 'flight') FA.Map.work(G, 2); // map terrain, painted a little each frame
      if (FA.radio && running) FA.radio.update(G, dt);
      var cam = G.camera(running ? dt : 0);
      R.render(cam, G.scene(cam), G.env, running ? dt : 0);
      if (G.mode === 'flight' && !U.visible()) { H.draw(G); hudWasOn = true; }
      else if (hudWasOn) { H.clear(); hudWasOn = false; }
      var P = G.plane;
      A.update({ active: G.mode === 'flight' && !G.flight.crashed, rpm: P.engine, ias: P.ias, cockpit: G.camMode === 1,
        precip: G.wx.precip === 'snow' ? 0.12 : G.wx.precip ? (G.wx.id === 'storm' ? 1 : 0.6) : 0, horn: !!G.hornOn });
    } catch (e) { FA.fatal(e); G.active = false; }
  }
  U.show('main');
  A.init(); // start audio right away where allowed (Fire TV), so the welcome can play
  requestAnimationFrame(frame);
  FA.debug = { G: G, R: R, U: U, H: H, A: A };
})();
