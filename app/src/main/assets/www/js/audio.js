'use strict';
// All sounds are synthesized with WebAudio (no audio files).
FA.Audio = function () { this.ctx = null; this.vols = { engine: 0.7, env: 0.7, fx: 0.7, radio: 0.25 }; this.active = false; };
FA.Audio.prototype = {
  init: function () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    var c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 1;
    // soft limiter so loud thunder booms without crackling
    var lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.25;
    this.master.connect(lim); lim.connect(c.destination);
    // three mixer channels, each with its own volume setting
    this.bus = {};
    for (var b in this.vols) { this.bus[b] = c.createGain(); this.bus[b].gain.value = this.vols[b]; this.bus[b].connect(this.master); }
    // noise source shared by wind, rain and effects
    var len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // engine
    this.engGain = c.createGain(); this.engGain.gain.value = 0;
    this.engFilter = c.createBiquadFilter(); this.engFilter.type = 'lowpass'; this.engFilter.frequency.value = 600;
    this.osc1 = c.createOscillator(); this.osc1.type = 'sawtooth'; this.osc1.frequency.value = 40;
    this.osc2 = c.createOscillator(); this.osc2.type = 'square'; this.osc2.frequency.value = 20;
    var o2g = c.createGain(); o2g.gain.value = 0.35;
    this.lfo = c.createOscillator(); this.lfo.frequency.value = 20;
    this.lfoGain = c.createGain(); this.lfoGain.gain.value = 0.25;
    var am = c.createGain(); am.gain.value = 0.75;
    this.lfo.connect(this.lfoGain); this.lfoGain.connect(am.gain);
    this.osc1.connect(this.engFilter); this.osc2.connect(o2g); o2g.connect(this.engFilter);
    this.engFilter.connect(am); am.connect(this.engGain); this.engGain.connect(this.bus.engine);
    this.osc1.start(); this.osc2.start(); this.lfo.start();
    // wind
    this.wind = this.loopNoise('bandpass', 400, 0.8);
    // rain
    this.rain = this.loopNoise('bandpass', 1000, 0.35);
    // stall / warning horn
    this.horn = c.createOscillator(); this.horn.type = 'square'; this.horn.frequency.value = 430;
    this.hornGain = c.createGain(); this.hornGain.gain.value = 0;
    var hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 1400;
    this.horn.connect(hf); hf.connect(this.hornGain); this.hornGain.connect(this.bus.fx); this.horn.start();
  },
  loopNoise: function (type, freq, q) {
    var c = this.ctx, src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    var f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    var g = c.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.bus.env); src.start();
    return { f: f, g: g };
  },
  // settings: volEngine / volEnv / volFx, each 0..10
  setVolumes: function (st) {
    this.vols = { engine: st.volEngine / 10, env: st.volEnv / 10, fx: st.volFx / 10, radio: Math.pow((st.volRadio === undefined ? 6 : st.volRadio) / 10, 2) * 0.7 }; // radio: gentle curve, 1 is a whisper
    if (this.bus) for (var b in this.vols) this.bus[b].gain.value = this.vols[b];
  },
  set: function (param, value, tc) {
    if (!this.ctx) return;
    param.setTargetAtTime(value, this.ctx.currentTime, tc || 0.08);
  },
  // s: {active, rpm, ias, cockpit, precip(0..1), horn(bool)}
  update: function (s) {
    if (!this.ctx) return;
    var on = s.active ? 1 : 0, rpm = s.rpm;
    var f0 = 26 + rpm * 64;
    this.set(this.osc1.frequency, f0); this.set(this.osc2.frequency, f0 * 0.5);
    this.set(this.lfo.frequency, f0 * 0.5);
    this.set(this.engFilter.frequency, 280 + rpm * 1500);
    this.set(this.engGain.gain, on * (0.05 + rpm * 0.13) * (s.cockpit ? 1.25 : 0.8));
    var w = FA.clamp(s.ias / 75, 0, 1.4);
    this.set(this.wind.f.frequency, 250 + s.ias * 14);
    this.set(this.wind.g.gain, on * w * w * (s.cockpit ? 0.12 : 0.22));
    this.set(this.rain.g.gain, on * s.precip * (s.cockpit ? 0.045 : 0.022));
    this.set(this.hornGain.gain, on && s.horn ? 0.05 : 0, 0.02);
  },
  silence: function () { this.update({ active: false, rpm: 0, ias: 0, precip: 0, horn: false }); },
  burst: function (type, freq, q, dur, vol, attack, bus) {
    if (!this.ctx) return;
    var c = this.ctx, t = c.currentTime, src = c.createBufferSource(); src.buffer = this.noiseBuf;
    var f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    var g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.bus[bus || 'fx']); src.start(t, Math.random()); src.stop(t + dur + 0.1);
  },
  tone: function (freq, dur, vol, type, delay) {
    if (!this.ctx) return;
    var c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus.fx); o.start(t); o.stop(t + dur + 0.05);
  },
  touchdown: function (k) { this.burst('bandpass', 1900, 2, 0.35, 0.18 * k + 0.05); this.tone(70, 0.25, 0.25 * k, 'sine'); },
  crash: function () { this.burst('lowpass', 500, 0.7, 2.2, 0.9, 0.02); this.burst('lowpass', 120, 0.7, 3.0, 0.8, 0.05); },
  thunder: function (delay, k) {
    var self = this;
    // close strikes get a sharp crack first; every strike gets a big rolling rumble
    setTimeout(function () {
      if (delay < 2) { self.burst('bandpass', 1400, 0.5, 0.35, 0.9 * k, 0.005, 'env'); self.burst('lowpass', 600, 0.7, 0.9, 1.1 * k, 0.01, 'env'); }
      self.burst('lowpass', 180, 0.6, 3.8, 1.5 * k, 0.12, 'env');
      self.burst('lowpass', 75, 0.6, 4.5, 1.5 * k, 0.3, 'env');
      setTimeout(function () { self.burst('lowpass', 120, 0.6, 3.0, 1.0 * k, 0.4, 'env'); }, 700);
    }, delay * 1000);
  },
  chime: function () { this.tone(880, 0.25, 0.18); this.tone(1318, 0.45, 0.16, 'sine', 0.12); },
  click: function () { this.tone(720, 0.05, 0.08, 'triangle'); },
  move: function () { this.tone(520, 0.035, 0.05, 'triangle'); },
  beep: function () { this.tone(1000, 0.08, 0.07, 'square'); },
  radioClick: function () { this.burst('bandpass', 2300, 1.2, 0.1, 0.12, 0.005, 'radio'); },
  sputter: function () { var self = this; [0, 0.35, 0.8, 1.4].forEach(function (d, i) { setTimeout(function () { self.burst('lowpass', 260, 0.8, 0.25, 0.5 - i * 0.1, 0.01, 'engine'); }, d * 1000); }); },
  motor: function () { this.tone(140, 0.7, 0.04, 'sawtooth'); }
};
