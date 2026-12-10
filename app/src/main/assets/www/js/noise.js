'use strict';
// Seeded 2D value noise + fractal helpers for terrain.
FA.Noise = function (seed) {
  var rnd = FA.rng(seed), perm = new Uint16Array(512), vals = new Float32Array(256), i;
  for (i = 0; i < 256; i++) { perm[i] = i; vals[i] = rnd(); }
  for (i = 255; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (i = 0; i < 256; i++) perm[i + 256] = perm[i];

  function v(ix, iz) { return vals[perm[(ix & 255) + perm[iz & 255]]]; }
  function noise(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    var ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    var a = v(ix, iz), b = v(ix + 1, iz), c = v(ix, iz + 1), d = v(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz; // 0..1
  }
  this.n = noise;
  this.fbm = function (x, z, oct) {
    var s = 0, amp = 0.5, f = 1, tot = 0;
    for (var o = 0; o < (oct || 5); o++) { s += noise(x * f + o * 17.1, z * f - o * 9.7) * amp; tot += amp; amp *= 0.5; f *= 2.03; }
    return s / tot; // 0..1
  };
  this.ridged = function (x, z, oct) {
    var s = 0, amp = 0.5, f = 1, tot = 0, w = 1;
    for (var o = 0; o < (oct || 5); o++) {
      var n = 1 - Math.abs(noise(x * f + o * 31.7, z * f + o * 5.3) * 2 - 1);
      n = n * n * w; w = FA.clamp(n * 1.6, 0, 1);
      s += n * amp; tot += amp; amp *= 0.5; f *= 2.1;
    }
    return s / tot; // 0..1
  };
};
