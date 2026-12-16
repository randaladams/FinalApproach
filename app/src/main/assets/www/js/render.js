'use strict';
// WebGL 1 renderer tuned for the Fire TV Stick 4K (PowerVR GE8300).

(function () {
  var V = FA.V, M4 = FA.M4;
  var PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  var FOG = 'uniform vec3 uFogCol; uniform float uFogDen; uniform vec3 uCam;\n' +
    'vec3 applyFog(vec3 c, vec3 w, float amt){ float d=length(w-uCam)*uFogDen; float f=1.0-exp(-d*d); return mix(c,uFogCol,clamp(f*amt,0.0,1.0)); }\n';

  var SRC = {
    litV: 'attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol; uniform mat4 uVP; uniform mat4 uM;' +
      'varying vec3 vCol; varying vec3 vN; varying vec3 vW;' +
      'void main(){ vec4 w=uM*vec4(aPos,1.0); vW=w.xyz; vN=(uM*vec4(aNrm,0.0)).xyz; vCol=aCol; gl_Position=uVP*w; }',
    litF: PREC + FOG +
      'uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyAmb; uniform vec3 uGndAmb; uniform float uFlash;' +
      'uniform vec4 uLand; uniform vec3 uLandDir; uniform float uAlpha; uniform float uSpec; uniform float uUnlit;' +
      'varying vec3 vCol; varying vec3 vN; varying vec3 vW;' +
      'void main(){ if(uUnlit>0.5){ gl_FragColor=vec4(vCol,uAlpha); return; }' +
      ' vec3 n=normalize(vN); float d=max(dot(n,uSunDir),0.0);' +
      ' vec3 lit=vCol*(mix(uGndAmb,uSkyAmb,n.y*0.5+0.5)+uSunCol*d);' +
      ' if(uLand.w>0.0){ vec3 L=vW-uLand.xyz; float dist=length(L); vec3 Ld=L/max(dist,0.01);' +
      '  float cone=smoothstep(0.88,0.98,dot(Ld,uLandDir)); lit+=vCol*uLand.w*cone*max(dot(n,-Ld),0.0)/(1.0+dist*dist*0.00009); }' +
      ' if(uSpec>0.0){ vec3 vd=normalize(uCam-vW); vec3 h=normalize(vd+uSunDir); lit+=uSunCol*pow(max(dot(n,h),0.0),90.0)*uSpec; }' +
      ' lit+=vCol*uFlash; gl_FragColor=vec4(applyFog(lit,vW,1.0),uAlpha); }',
    texV: 'attribute vec3 aPos; attribute vec2 aUV; uniform mat4 uVP; varying vec2 vUV; varying vec3 vW;' +
      'void main(){ vW=aPos; vUV=aUV; gl_Position=uVP*vec4(aPos,1.0); }',
    texF: PREC + FOG +
      'uniform sampler2D uTex; uniform vec3 uLight; uniform vec4 uTint; uniform vec4 uLand; uniform vec3 uLandDir; uniform float uFogAmt;' +
      'varying vec2 vUV; varying vec3 vW;' +
      'void main(){ vec4 t=texture2D(uTex,vUV); vec3 c=t.rgb*uTint.rgb*uLight;' +
      ' if(uLand.w>0.0){ vec3 L=vW-uLand.xyz; float dist=length(L); float cone=smoothstep(0.88,0.98,dot(L/max(dist,0.01),uLandDir));' +
      '  c+=t.rgb*uLand.w*cone*0.8/(1.0+dist*dist*0.00009); }' +
      ' gl_FragColor=vec4(applyFog(c,vW,uFogAmt),t.a*uTint.a); }',
    sprV: 'attribute vec3 aCenter; attribute vec2 aCorner; attribute float aSize; attribute vec4 aColor;' +
      'uniform mat4 uVP; uniform vec3 uCamR; uniform vec3 uCamU; uniform vec3 uCamP; uniform float uPx; uniform float uMinPx; uniform float uPull;' +
      'varying vec2 vUV; varying vec4 vColor; varying vec3 vW;' +
      'void main(){ float dist=length(aCenter-uCamP); float s=max(aSize,dist*uPx*uMinPx);' +
      ' vec3 p=aCenter+(aCorner.x*uCamR+aCorner.y*uCamU)*s+normalize(uCamP-aCenter)*s*uPull; vW=aCenter; vUV=aCorner*0.5+0.5; vColor=aColor; gl_Position=uVP*vec4(p,1.0); }',
    sprF: PREC + FOG +
      'uniform sampler2D uTex; uniform float uFogAmt; uniform float uAdd; varying vec2 vUV; varying vec4 vColor; varying vec3 vW;' +
      'void main(){ vec4 t=texture2D(uTex,vUV); float a=t.a*vColor.a; vec3 c=vColor.rgb*t.rgb;' +
      ' if(uAdd>0.5){ float d=length(vW-uCam)*uFogDen; float f=exp(-d*d*uFogAmt); gl_FragColor=vec4(c*a*f,1.0); }' +
      ' else gl_FragColor=vec4(applyFog(c,vW,uFogAmt),a); }',
    skyV: 'attribute vec2 aPos; varying vec2 vP; void main(){ vP=aPos; gl_Position=vec4(aPos,0.9999,1.0); }',
    skyF: PREC +
      'uniform vec3 uR; uniform vec3 uU; uniform vec3 uF; uniform float uTan; uniform float uAsp;' +
      'uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uGnd; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uStars; uniform vec3 uMoon; uniform float uSunVis; uniform float uFlash;' +
      'varying vec2 vP;' +
      'float hash(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }' +
      'void main(){ vec3 d=normalize(uF+vP.x*uTan*uAsp*uR+vP.y*uTan*uU); float t=d.y;' +
      ' vec3 c=mix(uHor,uZen,pow(clamp(t,0.0,1.0),0.55));' +
      ' if(t<0.0) c=mix(uHor,uGnd,smoothstep(0.0,-0.08,t));' +
      ' float s=max(dot(d,uSunDir),0.0); c+=uSunCol*(pow(s,900.0)*6.0+pow(s,12.0)*0.35)*uSunVis;' +
      ' if(uStars>0.0 && t>0.0){ vec3 q=floor(d*420.0); float h=hash(q); c+=vec3(smoothstep(0.996,1.0,h))*uStars*0.9;' +
      '  float m=max(dot(d,uMoon),0.0); c+=vec3(0.85,0.88,0.95)*smoothstep(0.9996,0.9998,m)+vec3(0.12,0.14,0.2)*pow(m,30.0); }' +
      ' c+=vec3(uFlash*0.6); gl_FragColor=vec4(c,1.0); }',
    lineV: 'attribute vec3 aPos; attribute vec4 aColor; uniform mat4 uVP; uniform float uPt; varying vec4 vC;' +
      'void main(){ vC=aColor; gl_Position=uVP*vec4(aPos,1.0); gl_PointSize=uPt; }',
    lineF: PREC + 'varying vec4 vC; void main(){ gl_FragColor=vC; }'
  };

  function Renderer(canvas) {
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl', { antialias: false, alpha: false });
    if (!gl) throw new Error('WebGL is not available on this device.');
    this.gl = gl; this.canvas = canvas;
    // The Fire TV can take the graphics away when you press Home. Keep the context restorable and
    // rebuild everything when it comes back, instead of drawing with dead resources (which flickers).
    var self = this;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.lost = true; }, false);
    canvas.addEventListener('webglcontextrestored', function () { self.restore(); }, false);
    this.initResources();
  }

  Renderer.prototype.initResources = function () {
    var gl = this.gl, k, i;
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    this.P = {};
    for (k in { lit: 1, tex: 1, spr: 1, sky: 1, line: 1 }) this.P[k] = this.program(SRC[k + 'V'], SRC[k + 'F']);
    this.skyBuf = this.buffer(new Float32Array([-1, -1, 3, -1, -1, 3]));
    this.glowTex = this.makeGlowTexture();
    this.puffTex = this.makePuffTexture();
    this.layerTex = this.makeLayerTexture();
    this.concreteTex = this.makeConcreteTexture();
    var plane = FA.buildPlaneMeshes();
    this.planeMesh = { body: this.mesh(plane.body), gear: this.mesh(plane.gear), prop: this.mesh(plane.prop) };
    this.planeInfo = plane;
    // index buffer for up to 4000 quads (sprites)
    var idx = new Uint16Array(4000 * 6);
    for (i = 0; i < 4000; i++) { idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    this.quadIdx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    this.sprBuf = gl.createBuffer();
    this.lineBuf = gl.createBuffer();
    this.dynBuf = gl.createBuffer();
    this.ringBuf = gl.createBuffer(); this.ringCount = 0;
    this.markUBuf = gl.createBuffer(); this.markUCount = 0; this.markLBuf = gl.createBuffer(); this.markLCount = 0;
    this.flash = this.flash || 0;
  };

  Renderer.prototype.restore = function () {
    this.initResources();
    var w = this.world;
    if (w) {
      w.tiles.reset();                       // tile meshes lived on the GPU: rebuild them
      this.world = null; this.setWorld(w);
      if (this.lastWeather) this.setWeather.apply(this, this.lastWeather);
    }
    this.lost = false;
    if (this.onRestored) this.onRestored();
  };

  var RP = {
    program: function (vs, fs) {
      var gl = this.gl;
      function sh(type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader: ' + gl.getShaderInfoLog(s));
        return s;
      }
      var p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link: ' + gl.getProgramInfoLog(p));
      var info = { p: p, a: {}, u: {} }, n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES), i;
      for (i = 0; i < n; i++) { var a = gl.getActiveAttrib(p, i); info.a[a.name] = gl.getAttribLocation(p, a.name); }
      n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (i = 0; i < n; i++) { var u = gl.getActiveUniform(p, i); info.u[u.name] = gl.getUniformLocation(p, u.name); }
      return info;
    },
    buffer: function (data, target) {
      var gl = this.gl, b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER;
      gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b;
    },
    mesh: function (data) { return { buf: this.buffer(data), count: data.length / 9 }; },
    texture: function (canvas, repeat) {
      var gl = this.gl, t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      var w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    },
    canvas2d: function (w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
    makeGlowTexture: function () {
      var c = this.canvas2d(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.9)'); g.addColorStop(0.45, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return this.texture(c);
    },
    makePuffTexture: function () {
      var c = this.canvas2d(128, 128), x = c.getContext('2d'), rnd = FA.rng(9);
      for (var i = 0; i < 26; i++) {
        var px = 64 + (rnd() - 0.5) * 60, py = 64 + (rnd() - 0.5) * 50, r = 18 + rnd() * 26;
        var g = x.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      }
      return this.texture(c);
    },
    makeLayerTexture: function () {
      var S = 256, c = this.canvas2d(S, S), x = c.getContext('2d'), img = x.createImageData(S, S), n = new FA.Noise(77);
      for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) {
        // tileable: blend noise on a torus
        var a = i / S * Math.PI * 2, b = j / S * Math.PI * 2;
        var v = n.fbm(Math.cos(a) * 2 + 10, Math.sin(a) * 2 + Math.cos(b) * 2, 4) * 0.5 + n.fbm(Math.sin(b) * 2 + 4, Math.cos(b) * 2 + Math.sin(a), 4) * 0.5;
        var k = (j * S + i) * 4, al = FA.clamp((v - 0.32) * 3.2, 0.35, 1);
        img.data[k] = img.data[k + 1] = img.data[k + 2] = 200 + v * 55; img.data[k + 3] = al * 255;
      }
      x.putImageData(img, 0, 0); return this.texture(c, true);
    },
    makeConcreteTexture: function () {
      var c = this.canvas2d(64, 64), x = c.getContext('2d'), rnd = FA.rng(5);
      x.fillStyle = '#7d8086'; x.fillRect(0, 0, 64, 64);
      for (var i = 0; i < 300; i++) { var g = 110 + rnd() * 30; x.fillStyle = 'rgba(' + g + ',' + g + ',' + (g + 4) + ',0.35)'; x.fillRect(rnd() * 64, rnd() * 64, 1.5, 1.5); }
      x.strokeStyle = 'rgba(60,62,66,0.5)'; x.strokeRect(0.5, 0.5, 63, 63);
      return this.texture(c, true);
    },
    makeRunwayTexture: function (rw) {
      var Wd = 128, Ht = 2048, c = this.canvas2d(Wd, Ht), x = c.getContext('2d'), rnd = FA.rng(rw.len + rw.hdg);
      var pxW = Wd / rw.wid, pxL = Ht / rw.len;
      function rect(ax, ay, w, h) { x.fillRect(ax * pxW, ay * pxL, w * pxW, h * pxL); } // meters, y from far end
      var surf = rw.surface;
      if (surf === 'asphalt') {
        x.fillStyle = '#3b3e45'; x.fillRect(0, 0, Wd, Ht);
        for (var i = 0; i < 2500; i++) { var g = 50 + rnd() * 30; x.fillStyle = 'rgba(' + g + ',' + g + ',' + (g + 6) + ',0.5)'; x.fillRect(rnd() * Wd, rnd() * Ht, 1, 2); }
        x.fillStyle = 'rgba(25,25,28,0.35)'; // tire marks near touchdown zones
        rect(rw.wid / 2 - 4, 60, 8, 420); rect(rw.wid / 2 - 4, rw.len - 480, 8, 420);
        x.fillStyle = '#e8ecf0';
        rect(1, 0, 0.9, rw.len); rect(rw.wid - 1.9, 0, 0.9, rw.len);
        for (var a = 70; a < rw.len - 70; a += 60) rect(rw.wid / 2 - 0.45, a, 0.9, 32);
        [0, 1].forEach(function (end) {
          var y0 = end === 0 ? rw.len - 36 : 6; // piano keys (y measured from far end)
          for (var k = 0; k < 4; k++) { rect(3 + k * 2.6, y0, 1.6, 30); rect(rw.wid - 4.6 - k * 2.6, y0, 1.6, 30); }
          var aim = end === 0 ? rw.len - 300 - 45 : 300;
          rect(rw.wid / 2 - 8, aim, 4.5, 45); rect(rw.wid / 2 + 3.5, aim, 4.5, 45);
          var tz = end === 0 ? rw.len - 150 - 22 : 150;
          rect(rw.wid / 2 - 7, tz, 1.8, 22); rect(rw.wid / 2 - 4.5, tz, 1.8, 22); rect(rw.wid / 2 + 2.7, tz, 1.8, 22); rect(rw.wid / 2 + 5.2, tz, 1.8, 22);
        });
      } else {
        var grass = surf === 'grass';
        x.fillStyle = grass ? '#5b8a3a' : '#e9eef4'; x.fillRect(0, 0, Wd, Ht);
        for (var s = 0; s < rw.len; s += 24) { x.fillStyle = grass ? 'rgba(120,170,80,0.35)' : 'rgba(190,205,220,0.5)'; rect(0, s, rw.wid, 12); }
        for (i = 0; i < 1500; i++) { x.fillStyle = grass ? 'rgba(40,70,25,0.4)' : 'rgba(170,185,200,0.4)'; x.fillRect(rnd() * Wd, rnd() * Ht, 1, 2); }
        x.fillStyle = grass ? '#f2f2ea' : '#d2452f';
        for (a = 0; a <= rw.len; a += 50) { rect(0, a, 1.5, 3); rect(rw.wid - 1.5, a, 1.5, 3); }
        rect(0, 1, rw.wid, 1.5); rect(0, rw.len - 2.5, rw.wid, 1.5);
      }
      // runway numbers
      x.fillStyle = surf === 'snow' ? '#d2452f' : '#e8ecf0';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      var hNum = surf === 'asphalt' ? 18 : 12, fy = surf === 'asphalt' ? 52 : 18;
      x.save();
      x.translate(Wd / 2, (rw.len - fy - hNum / 2) * pxL); x.scale(1, hNum * pxL / 40);
      x.font = 'bold 40px sans-serif'; x.fillText(rw.ident[0], 0, 0);
      x.restore(); x.save();
      x.translate(Wd / 2, (fy + hNum / 2) * pxL); x.rotate(Math.PI); x.scale(1, hNum * pxL / 40);
      x.font = 'bold 40px sans-serif'; x.fillText(rw.ident[1], 0, 0);
      x.restore();
      return this.texture(c);
    },

    // ---------------- world setup ----------------
    setWorld: function (world) {
      var gl = this.gl, self = this;
      this.world = world;
      // buildings and towns, one mesh per airport
      world.airports.forEach(function (ap) { ap.gpu = self.mesh(ap.objectData); });
      // sea level water (big quad that follows the camera)
      this.waterBuf = gl.createBuffer();
      // runways, aprons and roads
      this.flat = [];
      world.runways.forEach(function (rw) {
        var hw = rw.wid / 2, hl = rw.len / 2, y = rw.elev + 0.12;
        var c = [world.toWorld(rw, hl, -hw), world.toWorld(rw, hl, hw), world.toWorld(rw, -hl, hw), world.toWorld(rw, -hl, -hw)];
        var data = new Float32Array([c[0][0], y, c[0][1], 0, 0, c[1][0], y, c[1][1], 1, 0, c[2][0], y, c[2][1], 1, 1,
          c[0][0], y, c[0][1], 0, 0, c[2][0], y, c[2][1], 1, 1, c[3][0], y, c[3][1], 0, 1]);
        self.flat.push({ buf: self.buffer(data), tex: self.makeRunwayTexture(rw), count: 6, off: 1, x: rw.x, z: rw.z });
        if (rw.main) {
          var quads = [[-370, 200, -hw - 62, -hw - 128], [-90, -60, -hw, -hw - 62]];
          quads.forEach(function (q) {
            var p = [world.toWorld(rw, q[1], q[2]), world.toWorld(rw, q[1], q[3]), world.toWorld(rw, q[0], q[3]), world.toWorld(rw, q[0], q[2])];
            var uS = Math.abs(q[2] - q[3]) / 20, vS = Math.abs(q[1] - q[0]) / 20, yy = rw.elev + 0.1;
            var dd = new Float32Array([p[0][0], yy, p[0][1], 0, 0, p[1][0], yy, p[1][1], uS, 0, p[2][0], yy, p[2][1], uS, vS,
              p[0][0], yy, p[0][1], 0, 0, p[2][0], yy, p[2][1], uS, vS, p[3][0], yy, p[3][1], 0, vS]);
            self.flat.push({ buf: self.buffer(dd), tex: self.concreteTex, count: 6, off: 0, x: rw.x, z: rw.z });
          });
        }
      });
      var roadTex = this.makeRoadTexture();
      world.roads.forEach(function (rd) {
        var hw = rd.wid / 2, hl = rd.len / 2, y0 = rd.e0 + 0.12, y1 = rd.e1 + 0.12, rep = rd.len / 24;
        var c = [world.toWorld(rd, hl, -hw), world.toWorld(rd, hl, hw), world.toWorld(rd, -hl, hw), world.toWorld(rd, -hl, -hw)];
        var data = new Float32Array([c[0][0], y1, c[0][1], 0, 0, c[1][0], y1, c[1][1], 1, 0, c[2][0], y0, c[2][1], 1, rep,
          c[0][0], y1, c[0][1], 0, 0, c[2][0], y0, c[2][1], 1, rep, c[3][0], y0, c[3][1], 0, rep]);
        self.flat.push({ buf: self.buffer(data), tex: roadTex, count: 6, off: 1, x: rd.x, z: rd.z });
      });
      // cloud layer quad
      var L = 30000;
      this.layerBuf = this.buffer(new Float32Array([-L, 0, -L, 0, 0, L, 0, -L, 12, 0, L, 0, L, 12, 12, -L, 0, -L, 0, 0, L, 0, L, 12, 12, -L, 0, L, 0, 12]));
    },

    makeRoadTexture: function () {
      var c = this.canvas2d(64, 64), x = c.getContext('2d'), rnd = FA.rng(11);
      x.fillStyle = '#45484e'; x.fillRect(0, 0, 64, 64);
      for (var i = 0; i < 400; i++) { var g = 55 + rnd() * 30; x.fillStyle = 'rgba(' + g + ',' + g + ',' + (g + 5) + ',0.5)'; x.fillRect(rnd() * 64, rnd() * 64, 1, 1); }
      x.fillStyle = '#e8e2c8'; x.fillRect(2, 0, 2, 64); x.fillRect(60, 0, 2, 64);   // edge lines
      x.fillStyle = '#e6c34a'; x.fillRect(30, 0, 1.5, 36); x.fillRect(32.5, 0, 1.5, 36); // dashed yellow center
      return this.texture(c, true);
    },

    setWeather: function (wx, env, rnd) {
      this.lastWeather = [wx, env, rnd];
      // clouds: clusters of puffs
      var puffs = this.puffs = [], W = this.world, base = env.cloudBase;
      this.puffCenter = null;
      for (var i = 0; i < wx.clouds; i++) {
        var cx = (rnd() * 2 - 1) * 14000, cz = (rnd() * 2 - 1) * 14000, cy = base + rnd() * 250;
        var n = 5 + Math.floor(rnd() * 7);
        for (var k = 0; k < n; k++) {
          var s = 160 + rnd() * 260, oy = (rnd() - 0.3) * 120;
          var shade = FA.clamp(0.75 + oy / 400 + rnd() * 0.1, 0.55, 1);
          puffs.push({ p: [cx + (rnd() - 0.5) * 900, cy + oy + s * 0.3, cz + (rnd() - 0.5) * 700], s: s, shade: shade });
        }
      }
      this.layerAlt = wx.layer ? env.layerAlt : null;
      // precipitation particles around the camera
      this.precip = wx.precip;
      this.drops = [];
      var count = wx.precip === 'snow' ? 1200 : (wx.id === 'storm' ? 1000 : 900);
      if (!wx.precip) count = 0;
      for (i = 0; i < count; i++) this.drops.push([(rnd() * 2 - 1) * 60, (rnd() * 2 - 1) * 40, (rnd() * 2 - 1) * 60, rnd()]);
      this.dropArr = new Float32Array(count * 2 * 7);
    },

    // ---------------- per-frame ----------------
    resize: function (w, h) {
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
      this.gl.viewport(0, 0, w, h);
    },

    render: function (cam, sc, env, dt) {
      if (this.lost || this.gl.isContextLost()) return;
      var gl = this.gl, W = this.world, P = this.P;
      var w = this.canvas.width, h = this.canvas.height, asp = w / h;
      var proj = M4.perspective(cam.fov, asp, cam.near, 45000);
      var view = M4.view(cam.pos, cam.r, cam.u, cam.f);
      var vp = M4.mul(proj, view);
      var fogDen = env.fogDen, fogCol = env.fogCol, flash = this.flash;
      // inside clouds?
      var whiteout = 0;
      if (this.layerAlt !== null && this.layerAlt !== undefined) whiteout = 1 - FA.smooth(10, 45, Math.abs(cam.pos[1] - this.layerAlt));
      if (this.puffs) for (var i = 0; i < this.puffs.length; i++) {
        var pf = this.puffs[i], dd = V.len(V.sub(pf.p, cam.pos));
        if (dd < pf.s * 0.5) whiteout = Math.max(whiteout, 1 - dd / (pf.s * 0.5));
      }
      if (whiteout > 0) {
        fogDen = FA.lerp(fogDen, 1 / 35, whiteout);
        fogCol = V.lerp(fogCol, env.cloudCol, whiteout);
      }
      // ease in/out of clouds instead of jumping frame to frame
      if (this.whiteSm === undefined) this.whiteSm = whiteout;
      this.whiteSm += (whiteout - this.whiteSm) * Math.min(1, (dt || 0) * 3);
      this.whiteout = whiteout = this.whiteSm;
      gl.clearColor(fogCol[0], fogCol[1], fogCol[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // ---- sky ----
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      var p = P.sky; gl.useProgram(p.p);
      gl.uniform3fv(p.u.uR, cam.r); gl.uniform3fv(p.u.uU, cam.u); gl.uniform3fv(p.u.uF, cam.f);
      gl.uniform1f(p.u.uTan, Math.tan(cam.fov / 2)); gl.uniform1f(p.u.uAsp, asp);
      gl.uniform3fv(p.u.uZen, whiteout > 0 ? V.lerp(env.zenith, fogCol, whiteout) : env.zenith);
      gl.uniform3fv(p.u.uHor, V.lerp(env.horizon, fogCol, Math.max(whiteout, env.skyFog)));
      gl.uniform3fv(p.u.uGnd, fogCol);
      gl.uniform3fv(p.u.uSunDir, env.sunDir); gl.uniform3fv(p.u.uSunCol, env.sunGlow);
      gl.uniform1f(p.u.uSunVis, env.sunVis * (1 - whiteout)); gl.uniform1f(p.u.uStars, env.stars * (1 - whiteout));
      gl.uniform3fv(p.u.uMoon, env.moonDir); gl.uniform1f(p.u.uFlash, flash);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
      gl.enableVertexAttribArray(p.a.aPos); gl.vertexAttribPointer(p.a.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(p.a.aPos);

      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);

      // ---- lit geometry ----
      p = P.lit; gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u.uVP, false, vp);
      gl.uniform3fv(p.u.uSunDir, env.sunDir); gl.uniform3fv(p.u.uSunCol, env.sunCol);
      gl.uniform3fv(p.u.uSkyAmb, env.skyAmb); gl.uniform3fv(p.u.uGndAmb, env.gndAmb);
      gl.uniform3fv(p.u.uFogCol, fogCol); gl.uniform1f(p.u.uFogDen, fogDen); gl.uniform3fv(p.u.uCam, cam.pos);
      gl.uniform1f(p.u.uFlash, flash * 0.35); gl.uniform1f(p.u.uAlpha, 1); gl.uniform1f(p.u.uSpec, 0); gl.uniform1f(p.u.uUnlit, 0);
      gl.uniform4fv(p.u.uLand, sc.landLight ? sc.landLight.pos.concat([sc.landLight.k]) : [0, 0, 0, 0]);
      gl.uniform3fv(p.u.uLandDir, sc.landLight ? sc.landLight.dir : [0, -1, 0]);
      var I = M4.identity();
      gl.uniformMatrix4fv(p.u.uM, false, I);
      // terrain tiles (streamed) and the trees on nearby tiles
      var maxDist = Math.min(34000, 2.0 / Math.max(fogDen, 1e-6) + 2000);
      var tiles = W.tiles.select(cam, maxDist);
      this.tileCount = tiles.length;
      for (i = 0; i < tiles.length; i++) {
        var tl = tiles[i];
        if (!tl.gpu) { tl.gpu = { vb: this.buffer(tl.data), ib: this.buffer(tl.idx, gl.ELEMENT_ARRAY_BUFFER), n: tl.idx.length }; if (tl.trees) { tl.gpu.tb = this.buffer(tl.trees); tl.gpu.tn = tl.trees.length / 9; } tl.data = null; tl.trees = null; }
        this.drawLit({ buf: tl.gpu.vb, ibuf: tl.gpu.ib, count: tl.gpu.n }, true);
      }
      for (i = 0; i < tiles.length; i++) {
        var tt = tiles[i];
        if (tt.gpu.tb && Math.abs(tt.x0 + 1000 - cam.pos[0]) < 7000 && Math.abs(tt.z0 + 1000 - cam.pos[2]) < 7000) this.drawLit({ buf: tt.gpu.tb, count: tt.gpu.tn });
      }
      W.tiles.work(dt > 0 ? 5 : 2);
      if ((this.frameNo = (this.frameNo || 0) + 1) % 120 === 0) W.tiles.trim(gl);

      // ---- runway + apron (textured, pushed toward camera to avoid z-fighting) ----
      gl.enable(gl.POLYGON_OFFSET_FILL);
      var t = P.tex; gl.useProgram(t.p);
      gl.uniformMatrix4fv(t.u.uVP, false, vp);
      gl.uniform3fv(t.u.uFogCol, fogCol); gl.uniform1f(t.u.uFogDen, fogDen); gl.uniform3fv(t.u.uCam, cam.pos); gl.uniform1f(t.u.uFogAmt, 1);
      gl.uniform3fv(t.u.uLight, V.add(env.skyAmb, V.scale(env.sunCol, Math.max(env.sunDir[1], 0))));
      gl.uniform4fv(t.u.uTint, [1, 1, 1, 1]);
      gl.uniform4fv(t.u.uLand, sc.landLight ? sc.landLight.pos.concat([sc.landLight.k]) : [0, 0, 0, 0]);
      gl.uniform3fv(t.u.uLandDir, sc.landLight ? sc.landLight.dir : [0, -1, 0]);
      gl.activeTexture(gl.TEXTURE0); gl.uniform1i(t.u.uTex, 0);
      for (i = 0; i < this.flat.length; i++) {
        var fq = this.flat[i];
        if (Math.abs(fq.x - cam.pos[0]) > 22000 || Math.abs(fq.z - cam.pos[2]) > 22000) continue;
        gl.polygonOffset(-2 - fq.off * 2, -8 - fq.off * 8);
        gl.bindTexture(gl.TEXTURE_2D, fq.tex);
        gl.bindBuffer(gl.ARRAY_BUFFER, fq.buf);
        gl.enableVertexAttribArray(t.a.aPos); gl.vertexAttribPointer(t.a.aPos, 3, gl.FLOAT, false, 20, 0);
        gl.enableVertexAttribArray(t.a.aUV); gl.vertexAttribPointer(t.a.aUV, 2, gl.FLOAT, false, 20, 12);
        gl.drawArrays(gl.TRIANGLES, 0, fq.count);
      }
      gl.disableVertexAttribArray(t.a.aPos); gl.disableVertexAttribArray(t.a.aUV);
      gl.disable(gl.POLYGON_OFFSET_FILL);

      // ---- objects + plane ----
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u.uM, false, I);
      W.airports.forEach(function (ap) { if (Math.abs(ap.x - cam.pos[0]) < 25000 && Math.abs(ap.z - cam.pos[2]) < 25000) this.drawLit(ap.gpu); }, this);
      if (sc.plane && sc.showPlane) {
        var pl = sc.plane, M = M4.model(pl.pos, pl.r, pl.u, pl.f);
        gl.uniformMatrix4fv(p.u.uM, false, M);
        this.drawLit(this.planeMesh.body);
        if (pl.gearPos > 0.02) {
          var GM = M4.mul(M, this.translateScale([0, (1 - pl.gearPos) * 0.9, 0], [1, Math.max(pl.gearPos, 0.05), 1]));
          gl.uniformMatrix4fv(p.u.uM, false, GM);
          this.drawLit(this.planeMesh.gear);
        }
        var o = this.planeInfo.propOffset, ca = Math.cos(pl.propAngle), sa = Math.sin(pl.propAngle);
        var R = new Float32Array([ca, sa, 0, 0, -sa, ca, 0, 0, 0, 0, 1, 0, o[0], o[1], o[2], 1]);
        gl.uniformMatrix4fv(p.u.uM, false, M4.mul(M, R));
        this.drawLit(this.planeMesh.prop);
        // shadow
        if (pl.agl < 160 && pl.shadowY !== undefined) {
          // shadow = the plane itself flattened straight down onto the ground (same shape as the plane)
          var a = 0.5 * (1 - pl.agl / 160) * (env.night ? 0.4 : 1);
          var F = M4.identity(); F[5] = 0; F[13] = pl.shadowY + 0.12;
          gl.uniform1f(p.u.uUnlit, 1); gl.uniform1f(p.u.uAlpha, a);
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          // depth test LESS + depth writes: where parts overlap the shadow is drawn once (no darker patches)
          gl.depthFunc(gl.LESS); gl.depthMask(true);
          gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-6, -30);
          gl.uniformMatrix4fv(p.u.uM, false, M4.mul(F, M));
          this.drawShadow(this.planeMesh.body);
          if (pl.gearPos > 0.5) { gl.uniformMatrix4fv(p.u.uM, false, M4.mul(F, M)); this.drawShadow(this.planeMesh.gear); }
          gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthFunc(gl.LEQUAL);
          gl.disable(gl.BLEND); gl.uniform1f(p.u.uUnlit, 0); gl.uniform1f(p.u.uAlpha, 1);
        }
      }
      // ---- water ----
      if (cam.pos[1] < 4000 || true) {
        var wc = [0.10, 0.34, 0.50], E = 45000, cx = cam.pos[0], cz = cam.pos[2], wd = [];
        [[-E, -E], [-E, E], [E, E], [-E, -E], [E, E], [E, -E]].forEach(function (q) { wd.push(cx + q[0], 0, cz + q[1], 0, 1, 0, wc[0], wc[1], wc[2]); });
        gl.bindBuffer(gl.ARRAY_BUFFER, this.waterBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(wd), gl.DYNAMIC_DRAW);
        this.waterMesh = { buf: this.waterBuf, count: 6 };
        gl.uniformMatrix4fv(p.u.uM, false, I);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(p.u.uAlpha, 0.8); gl.uniform1f(p.u.uSpec, 1.2);
        this.drawLit(this.waterMesh);
        gl.uniform1f(p.u.uAlpha, 1); gl.uniform1f(p.u.uSpec, 0);
        gl.disable(gl.BLEND);
      }

      // ---- mission markers ----
      if (this.markLCount) { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uM, false, I); this.drawLit({ buf: this.markLBuf, count: this.markLCount }); }
      if (this.markUCount) {
        gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uM, false, I);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.uniform1f(p.u.uUnlit, 1); gl.uniform1f(p.u.uAlpha, 0.9);
        this.drawLit({ buf: this.markUBuf, count: this.markUCount });
        gl.uniform1f(p.u.uUnlit, 0); gl.uniform1f(p.u.uAlpha, 1); gl.depthMask(true); gl.disable(gl.BLEND);
      }
      // ---- glide path rings ----
      if (this.ringCount && sc.rings) {
        gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uM, false, I);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        gl.uniform1f(p.u.uUnlit, 1); gl.uniform1f(p.u.uAlpha, 0.85);
        this.drawLit({ buf: this.ringBuf, count: this.ringCount });
        gl.uniform1f(p.u.uUnlit, 0); gl.uniform1f(p.u.uAlpha, 1); gl.depthMask(true); gl.disable(gl.BLEND);
      }

      gl.enable(gl.BLEND); gl.depthMask(false);
      // ---- overcast layer ----
      if (this.layerAlt !== null && this.layerAlt !== undefined) {
        gl.useProgram(t.p); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        var ox = cam.pos[0] - (cam.pos[0] % 5000), oz = cam.pos[2] - (cam.pos[2] % 5000), la = this.layerAlt, L = 30000;
        var ld = new Float32Array([ox - L, la, oz - L, 0, 0, ox + L, la, oz - L, 12, 0, ox + L, la, oz + L, 12, 12,
          ox - L, la, oz - L, 0, 0, ox + L, la, oz + L, 12, 12, ox - L, la, oz + L, 0, 12]);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.layerBuf); gl.bufferData(gl.ARRAY_BUFFER, ld, gl.DYNAMIC_DRAW);
        gl.uniformMatrix4fv(t.u.uVP, false, vp);
        gl.uniform3fv(t.u.uLight, [1, 1, 1]);
        var below = cam.pos[1] < this.layerAlt;
        var cc = below ? V.scale(env.cloudCol, 0.78) : env.cloudCol;
        gl.uniform4fv(t.u.uTint, [cc[0], cc[1], cc[2], 0.97]);
        gl.uniform4fv(t.u.uLand, [0, 0, 0, 0]); gl.uniform1f(t.u.uFogAmt, 0.7);
        gl.bindTexture(gl.TEXTURE_2D, this.layerTex);
        gl.enableVertexAttribArray(t.a.aPos); gl.vertexAttribPointer(t.a.aPos, 3, gl.FLOAT, false, 20, 0);
        gl.enableVertexAttribArray(t.a.aUV); gl.vertexAttribPointer(t.a.aUV, 2, gl.FLOAT, false, 20, 12);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.disableVertexAttribArray(t.a.aPos); gl.disableVertexAttribArray(t.a.aUV);
      }

      // ---- cloud puffs (sorted far to near) ----
      var s = P.spr; gl.useProgram(s.p);
      gl.uniformMatrix4fv(s.u.uVP, false, vp);
      gl.uniform3fv(s.u.uCamR, cam.r); gl.uniform3fv(s.u.uCamU, cam.u); gl.uniform3fv(s.u.uCamP, cam.pos); gl.uniform3fv(s.u.uCam, cam.pos);
      gl.uniform1f(s.u.uPx, 2 * Math.tan(cam.fov / 2) / h);
      gl.uniform3fv(s.u.uFogCol, fogCol); gl.uniform1f(s.u.uFogDen, fogDen); gl.uniform1i(s.u.uTex, 0);
      if (this.puffs && this.puffs.length) {
        for (i = 0; i < this.puffs.length; i++) {
          var pp = this.puffs[i].p;
          if (pp[0] - cam.pos[0] > 14000) pp[0] -= 28000; else if (pp[0] - cam.pos[0] < -14000) pp[0] += 28000;
          if (pp[2] - cam.pos[2] > 14000) pp[2] -= 28000; else if (pp[2] - cam.pos[2] < -14000) pp[2] += 28000;
        }
        var list = this.puffs.map(function (q) { var d = V.sub(q.p, cam.pos); return { q: q, d: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] }; });
        list.sort(function (a, b) { return b.d - a.d; });
        var cols = [];
        for (i = 0; i < list.length; i++) {
          var q = list[i].q, sh = q.shade;
          cols.push({ p: q.p, s: q.s, c: [env.cloudCol[0] * sh, env.cloudCol[1] * sh, env.cloudCol[2] * sh, 0.95] });
        }
        gl.uniform1f(s.u.uMinPx, 0); gl.uniform1f(s.u.uFogAmt, 0.85); gl.uniform1f(s.u.uAdd, 0); gl.uniform1f(s.u.uPull, 0);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindTexture(gl.TEXTURE_2D, this.puffTex);
        this.drawSprites(cols);
      }

      // ---- crash smoke ----
      if (sc.smoke && sc.smoke.length) {
        var sm = sc.smoke.map(function (o) { var a = FA.clamp(1 - o.t / 6, 0, 1) * 0.8; return { p: o.p, s: o.s, c: [0.12, 0.12, 0.13, a] }; });
        gl.uniform1f(s.u.uMinPx, 0); gl.uniform1f(s.u.uFogAmt, 1); gl.uniform1f(s.u.uAdd, 0); gl.uniform1f(s.u.uPull, 0);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindTexture(gl.TEXTURE_2D, this.puffTex);
        this.drawSprites(sm);
      }

      // ---- lights (additive glow) ----
      var lights = sc.lights;
      if (lights && lights.length) {
        gl.uniform1f(s.u.uMinPx, 3.2); gl.uniform1f(s.u.uFogAmt, 0.18); gl.uniform1f(s.u.uAdd, 1); gl.uniform1f(s.u.uPull, 1.2);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindTexture(gl.TEXTURE_2D, this.glowTex);
        this.drawSprites(lights);
      }

      // ---- precipitation ----
      if (this.drops && this.drops.length) this.drawPrecip(cam, vp, env, sc, dt);

      gl.depthMask(true); gl.disable(gl.BLEND);
    },

    setRings: function (list, right) {
      var gl = this.gl;
      if (!list) { this.ringCount = 0; return; }
      var mb = new FA.MeshBuilder(), N = 28, up = [0, 1, 0];
      var next = null;
      for (var i = 0; i < list.length; i++) if (list[i].state === 0) { next = list[i]; break; } // next ring ahead (list runs far to near)
      list.forEach(function (g) {
        if (g.state === -1) return;
        var col = g.state === 1 ? [0.45, 0.95, 0.55] : g.state === 2 ? [0.95, 0.45, 0.38] : (g === next ? [1.0, 0.78, 0.30] : [0.36, 0.84, 0.94]);
        var R = g.r, w = 1.3 + R * 0.08;
        for (var k = 0; k < N; k++) {
          var a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
          function P(a, rad) { return V.add(g.c, V.add(V.scale(right, Math.cos(a) * rad), V.scale(up, Math.sin(a) * rad))); }
          mb.quad(P(a0, R - w), P(a1, R - w), P(a1, R), P(a0, R), col);
        }
      });
      var data = mb.array();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ringBuf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      this.ringCount = data.length / 9;
    },

    // mission markers: unlit (photo rings) and lit (the boat) triangles, rebuilt by the game now and then
    setMarks: function (unlit, lit) {
      var gl = this.gl;
      this.markUCount = unlit && unlit.length ? unlit.length / 9 : 0;
      this.markLCount = lit && lit.length ? lit.length / 9 : 0;
      if (this.markUCount) { gl.bindBuffer(gl.ARRAY_BUFFER, this.markUBuf); gl.bufferData(gl.ARRAY_BUFFER, unlit instanceof Float32Array ? unlit : new Float32Array(unlit), gl.DYNAMIC_DRAW); }
      if (this.markLCount) { gl.bindBuffer(gl.ARRAY_BUFFER, this.markLBuf); gl.bufferData(gl.ARRAY_BUFFER, lit instanceof Float32Array ? lit : new Float32Array(lit), gl.DYNAMIC_DRAW); }
    },

    translateScale: function (tr, sc) {
      return new Float32Array([sc[0], 0, 0, 0, 0, sc[1], 0, 0, 0, 0, sc[2], 0, tr[0], tr[1], tr[2], 1]);
    },

    // shadow pass: geometry with a black color (reuses the lit program in unlit mode)
    drawShadow: function (m) {
      var gl = this.gl, p = this.P.lit;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
      gl.enableVertexAttribArray(p.a.aPos); gl.vertexAttribPointer(p.a.aPos, 3, gl.FLOAT, false, 36, 0);
      gl.disableVertexAttribArray(p.a.aCol); gl.vertexAttrib3f(p.a.aCol, 0.02, 0.03, 0.03);
      if (p.a.aNrm !== undefined) { gl.disableVertexAttribArray(p.a.aNrm); gl.vertexAttrib3f(p.a.aNrm, 0, 1, 0); }
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
      gl.disableVertexAttribArray(p.a.aPos);
    },

    drawLit: function (m, indexed) {
      var gl = this.gl, p = this.P.lit;
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
      gl.enableVertexAttribArray(p.a.aPos); gl.vertexAttribPointer(p.a.aPos, 3, gl.FLOAT, false, 36, 0);
      gl.enableVertexAttribArray(p.a.aNrm); gl.vertexAttribPointer(p.a.aNrm, 3, gl.FLOAT, false, 36, 12);
      gl.enableVertexAttribArray(p.a.aCol); gl.vertexAttribPointer(p.a.aCol, 3, gl.FLOAT, false, 36, 24);
      if (indexed) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibuf); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0); }
      else gl.drawArrays(gl.TRIANGLES, 0, m.count);
      gl.disableVertexAttribArray(p.a.aPos); gl.disableVertexAttribArray(p.a.aNrm); gl.disableVertexAttribArray(p.a.aCol);
    },

    // sprites: [{p:[x,y,z], s:size, c:[r,g,b,a]}]
    drawSprites: function (arr) {
      var gl = this.gl, s = this.P.spr, n = Math.min(arr.length, 4000), d = new Float32Array(n * 40), k = 0;
      var corners = [-1, -1, 1, -1, 1, 1, -1, 1];
      for (var i = 0; i < n; i++) {
        var o = arr[i];
        for (var c = 0; c < 4; c++) {
          d[k++] = o.p[0]; d[k++] = o.p[1]; d[k++] = o.p[2]; d[k++] = corners[c * 2]; d[k++] = corners[c * 2 + 1];
          d[k++] = o.s; d[k++] = o.c[0]; d[k++] = o.c[1]; d[k++] = o.c[2]; d[k++] = o.c[3];
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sprBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(s.a.aCenter); gl.vertexAttribPointer(s.a.aCenter, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(s.a.aCorner); gl.vertexAttribPointer(s.a.aCorner, 2, gl.FLOAT, false, 40, 12);
      gl.enableVertexAttribArray(s.a.aSize); gl.vertexAttribPointer(s.a.aSize, 1, gl.FLOAT, false, 40, 20);
      gl.enableVertexAttribArray(s.a.aColor); gl.vertexAttribPointer(s.a.aColor, 4, gl.FLOAT, false, 40, 24);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIdx);
      gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
      gl.disableVertexAttribArray(s.a.aCenter); gl.disableVertexAttribArray(s.a.aCorner);
      gl.disableVertexAttribArray(s.a.aSize); gl.disableVertexAttribArray(s.a.aColor);
    },

    drawPrecip: function (cam, vp, env, sc, dt) {
      var gl = this.gl, l = this.P.line, snow = this.precip === 'snow';
      var fall = snow ? [env.wind[0] * 0.6, -1.6, env.wind[2] * 0.6] : [env.wind[0] * 0.3, -9.5, env.wind[2] * 0.3];
      var pv = sc.plane ? sc.plane.vel : [0, 0, 0], rel = V.sub(fall, pv), arr = this.dropArr, k = 0, t = performance.now() / 1000;
      var col = snow ? [0.95, 0.96, 1.0, 0.8] : [0.78, 0.83, 0.90, 0.38];
      if (env.night) col = snow ? [0.55, 0.58, 0.65, 0.7] : [0.45, 0.5, 0.58, 0.3];
      var rl = V.len(rel), streak = snow ? 0 : Math.min(0.045, 1.0 / Math.max(rl, 1)); // streaks at most 1 m long
      for (var i = 0; i < this.drops.length; i++) {
        var d = this.drops[i];
        d[0] += rel[0] * dt; d[1] += rel[1] * dt; d[2] += rel[2] * dt;
        if (snow) { d[0] += Math.sin(t * 1.3 + d[3] * 20) * dt * 0.8; d[2] += Math.cos(t * 1.1 + d[3] * 17) * dt * 0.8; }
        for (var a = 0; a < 3; a++) { var lim = a === 1 ? 40 : 60; if (d[a] > lim) d[a] -= lim * 2; else if (d[a] < -lim) d[a] += lim * 2; }
        var x = cam.pos[0] + d[0], y = cam.pos[1] + d[1], z = cam.pos[2] + d[2];
        // drops right next to the camera would smear across the whole screen: hide them
        var near = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] < 36 ? 0 : 1;
        arr[k++] = x; arr[k++] = y; arr[k++] = z; arr[k++] = col[0]; arr[k++] = col[1]; arr[k++] = col[2]; arr[k++] = col[3] * near;
        arr[k++] = x - rel[0] * streak; arr[k++] = y - rel[1] * streak - (snow ? 0.08 : 0); arr[k++] = z - rel[2] * streak;
        arr[k++] = col[0]; arr[k++] = col[1]; arr[k++] = col[2]; arr[k++] = (snow ? col[3] : 0.03) * near;
      }
      gl.useProgram(l.p); gl.uniformMatrix4fv(l.u.uVP, false, vp); gl.uniform1f(l.u.uPt, 2.5);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(l.a.aPos); gl.vertexAttribPointer(l.a.aPos, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(l.a.aColor); gl.vertexAttribPointer(l.a.aColor, 4, gl.FLOAT, false, 28, 12);
      gl.drawArrays(gl.LINES, 0, this.drops.length * 2);
      gl.disableVertexAttribArray(l.a.aPos); gl.disableVertexAttribArray(l.a.aColor);
    }
  };

  for (var key in RP) Renderer.prototype[key] = RP[key];
  FA.Renderer = Renderer;
})();
