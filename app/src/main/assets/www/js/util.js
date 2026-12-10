'use strict';
// Shared math helpers. Coordinates: x = east, y = up, z = south (north is -z).
var FA = window.FA = {};

FA.DEG = Math.PI / 180;
FA.KT = 1.943844;      // m/s -> knots
FA.FT = 3.28084;       // m -> feet
FA.FPM = 196.8504;     // m/s -> feet per minute
FA.G = 9.81;

FA.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
FA.lerp = function (a, b, t) { return a + (b - a) * t; };
FA.smooth = function (e0, e1, x) {
  var t = FA.clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
FA.wrapAngle = function (a) { // radians -> (-PI, PI]
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
};
FA.hdgVec = function (deg) { var h = deg * FA.DEG; return [Math.sin(h), -Math.cos(h)]; };
FA.vecHdg = function (x, z) { var d = Math.atan2(x, -z) / FA.DEG; return (d + 360) % 360; };
FA.fmtHdg = function (d) { d = Math.round(d) % 360; if (d === 0) d = 360; return ('00' + d).slice(-3); };
FA.fmtInt = function (n) { n = Math.round(n); var s = Math.abs(n).toString(); s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (n < 0 ? '-' : '') + s; };

FA.rng = function (seed) { // mulberry32
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// --- vec3 (plain arrays) ---
var V = FA.V = {
  add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
  sub: function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
  scale: function (a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
  madd: function (a, b, s) { return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; },
  dot: function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
  cross: function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; },
  len: function (a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); },
  norm: function (a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
};

// --- mat4, column-major Float32Array ---
var M4 = FA.M4 = {
  perspective: function (fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far), m = new Float32Array(16);
    m[0] = f / aspect; m[5] = f; m[10] = (far + near) * nf; m[11] = -1; m[14] = 2 * far * near * nf;
    return m;
  },
  // view matrix from camera position and orthonormal basis (right, up, forward)
  view: function (eye, r, u, f) {
    var m = new Float32Array(16);
    m[0] = r[0]; m[4] = r[1]; m[8] = r[2];
    m[1] = u[0]; m[5] = u[1]; m[9] = u[2];
    m[2] = -f[0]; m[6] = -f[1]; m[10] = -f[2];
    m[12] = -V.dot(r, eye); m[13] = -V.dot(u, eye); m[14] = V.dot(f, eye); m[15] = 1;
    return m;
  },
  // model matrix: model +x -> r, +y -> u, -z -> f, then translate
  model: function (pos, r, u, f) {
    var m = new Float32Array(16);
    m[0] = r[0]; m[1] = r[1]; m[2] = r[2];
    m[4] = u[0]; m[5] = u[1]; m[6] = u[2];
    m[8] = -f[0]; m[9] = -f[1]; m[10] = -f[2];
    m[12] = pos[0]; m[13] = pos[1]; m[14] = pos[2]; m[15] = 1;
    return m;
  },
  mul: function (a, b) {
    var o = new Float32Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  identity: function () { var m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }
};

// basis helpers
FA.basisLookAt = function (from, to, upHint) {
  var f = V.norm(V.sub(to, from));
  var r = V.cross(f, upHint || [0, 1, 0]);
  if (V.len(r) < 1e-4) r = [1, 0, 0];
  r = V.norm(r);
  var u = V.cross(r, f);
  return { r: r, u: u, f: f };
};
