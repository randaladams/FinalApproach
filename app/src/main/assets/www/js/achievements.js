'use strict';
// Saved progress: achievements, pilot stats and settings (localStorage on the device).
FA.Save = {
  KEY: 'finalapproach_save_v1',
  data: null,
  defaults: function () {
    return {
      v: 1, ach: {},
      missions: {},
      stats: { flights: 0, landings: 0, crashes: 0, softest: null, aStreak: 0, airports: {}, flightTime: 0 },
      settings: { pitchMode: 'pilot', assist: true, volEngine: 7, volEnv: 7, volFx: 7, quality: 1, units: 'aviation', lightning: 'soft', approachDist: 'mid', rings: false, radio: true, volRadio: 6, engineTest: false }
    };
  },
  load: function () {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { d = null; }
    var def = this.defaults();
    if (!d || d.v !== 1) d = def;
    d.ach = d.ach || {};
    d.missions = d.missions || {};
    d.stats = Object.assign(def.stats, d.stats || {});
    var old = d.settings && d.settings.volume;
    d.settings = Object.assign(def.settings, d.settings || {});
    if (old !== undefined && d.settings.volume !== undefined) { // older saves had one volume
      d.settings.volEngine = d.settings.volEnv = d.settings.volFx = old; delete d.settings.volume;
    }
    this.data = d;
    return d;
  },
  save: function () { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* storage full or blocked */ } },
  reset: function () { this.data = this.defaults(); this.save(); },
  has: function (id) { return !!this.data.ach[id]; },
  unlock: function (id) {
    if (this.data.ach[id]) return false;
    this.data.ach[id] = Date.now();
    this.save();
    return true;
  },
  count: function () { return Object.keys(this.data.ach).length; },
  progress: function (id) {
    var s = this.data.stats;
    if (id === 'smooth_operator') return Math.min(s.aStreak, 3);
    if (id === 'globetrotter') return Object.keys(s.airports).length;
    return null;
  },
  def: function (id) { for (var i = 0; i < FA.ACHIEVEMENTS.length; i++) if (FA.ACHIEVEMENTS[i].id === id) return FA.ACHIEVEMENTS[i]; return null; }
};

// Small inline SVG icons used by the menus (stroke icons, no emoji).
FA.icon = function (name, color, size) {
  color = color || '#1A1206'; size = size || 26;
  var p = {
    star: '<path d="M13 2 L16 9 L24 10 L18 15 L20 23 L13 19 L6 23 L8 15 L2 10 L10 9 Z" fill="' + color + '"/>',
    plane: '<path d="M3 14 L23 12 L25 14 L23 16 L3 14 Z M11 13 L7 4 L10 4 L16 13 Z M11 15 L8 22 L11 22 L15 15 Z" fill="' + color + '"/>',
    up: '<path d="M13 3 L21 13 H16 V23 H10 V13 H5 Z" fill="' + color + '"/>',
    bolt: '<path d="M15 2 L6 15 H12 L10 24 L20 10 H14 Z" fill="' + color + '"/>',
    roll: '<path d="M5 13 a8 8 0 1 1 3 6" fill="none" stroke="' + color + '" stroke-width="2.6"/><path d="M3 17 L8 20 L9 14 Z" fill="' + color + '"/>',
    loop: '<path d="M4 20 C4 6 22 6 22 13 C22 20 10 20 13 12" fill="none" stroke="' + color + '" stroke-width="2.6"/>',
    warn: '<path d="M13 3 L24 22 H2 Z" fill="none" stroke="' + color + '" stroke-width="2.4"/><path d="M13 10 V15 M13 18 V19.5" stroke="' + color + '" stroke-width="2.6"/>',
    road: '<path d="M9 3 L4 23 M17 3 L22 23" stroke="' + color + '" stroke-width="2.4" fill="none"/><path d="M13 4 V8 M13 11 V15 M13 18 V22" stroke="' + color + '" stroke-width="2"/>',
    land: '<path d="M3 22 H23" stroke="' + color + '" stroke-width="2.4"/><path d="M4 11 L20 15 L22 18 L6 15 Z" fill="' + color + '"/>',
    target: '<circle cx="13" cy="13" r="10" fill="none" stroke="' + color + '" stroke-width="2.2"/><circle cx="13" cy="13" r="4" fill="' + color + '"/>',
    stop: '<rect x="6" y="6" width="14" height="14" rx="2" fill="' + color + '"/>',
    drop: '<path d="M13 3 C8 11 6 14 6 18 a7 7 0 0 0 14 0 c0 -4 -2 -7 -7 -15 z" fill="' + color + '"/>',
    wind: '<path d="M3 10 H18 a3 3 0 1 0 -3 -3 M3 15 H22 a3 3 0 1 1 -3 3 M3 20 H12" fill="none" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round"/>',
    snow: '<path d="M13 3 V23 M4 8 L22 18 M22 8 L4 18" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round"/>',
    fog: '<path d="M3 8 H23 M5 13 H21 M3 18 H23" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round"/>',
    moon: '<path d="M17 3 A10 10 0 1 0 23 17 A8 8 0 0 1 17 3 Z" fill="' + color + '"/>',
    sun: '<circle cx="13" cy="15" r="5" fill="' + color + '"/><path d="M2 21 H24 M13 5 V7 M5 9 L6.5 10.5 M21 9 L19.5 10.5" stroke="' + color + '" stroke-width="2.2"/>',
    globe: '<circle cx="13" cy="13" r="10" fill="none" stroke="' + color + '" stroke-width="2.2"/><path d="M3 13 H23 M13 3 C8 8 8 18 13 23 C18 18 18 8 13 3" fill="none" stroke="' + color + '" stroke-width="2"/>',
    tree: '<path d="M13 2 L21 16 H5 Z" fill="' + color + '"/><rect x="11.5" y="16" width="3" height="7" fill="' + color + '"/>',
    lock: '<rect x="6" y="12" width="14" height="11" rx="2" fill="none" stroke="' + color + '" stroke-width="2"/><path d="M9 12 V9 a4 4 0 0 1 8 0 V12" fill="none" stroke="' + color + '" stroke-width="2"/>',
    left: '<path d="M16 5 L8 13 L16 21" fill="none" stroke="' + color + '" stroke-width="3"/>',
    right: '<path d="M10 5 L18 13 L10 21" fill="none" stroke="' + color + '" stroke-width="3"/>'
  }[name] || '';
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 26 26" aria-hidden="true">' + p + '</svg>';
};
