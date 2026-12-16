'use strict';
// 2D heads-up display drawn on a 1280x720 canvas over the 3D view.

(function () {
  var D = FA.DEG, SANS = 'Roboto, "Segoe UI", Helvetica, Arial, sans-serif', MONO = '"Roboto Mono", "Droid Sans Mono", "DejaVu Sans Mono", monospace';
  var CY = '#5CD6F0', AM = '#FFB547', TX = '#E8EEF6', MU = '#9AACC4', GR = '#7FE3A0', RD = '#FF5A4E';

  function HUD(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); }

  function rr(x, X, y, w, h, r) { // rounded rect path
    x.beginPath(); x.moveTo(X + r, y); x.lineTo(X + w - r, y); x.quadraticCurveTo(X + w, y, X + w, y + r);
    x.lineTo(X + w, y + h - r); x.quadraticCurveTo(X + w, y + h, X + w - r, y + h); x.lineTo(X + r, y + h);
    x.quadraticCurveTo(X, y + h, X, y + h - r); x.lineTo(X, y + r); x.quadraticCurveTo(X, y, X + r, y); x.closePath();
  }
  function panel(x, X, y, w, h, r, fill) { rr(x, X, y, w, h, r || 10); x.fillStyle = fill || 'rgba(5,10,20,0.62)'; x.fill(); }
  function text(x, s, X, y, font, col, align) { x.font = font; x.fillStyle = col; x.textAlign = align || 'left'; x.fillText(s, X, y); }

  HUD.prototype.clear = function () { this.x.clearRect(0, 0, 1280, 720); };
  // Replace the instrument layer with a brand-new canvas. After the Fire TV home screen the old
  // canvas layer can get stuck flickering; a fresh one starts clean.
  HUD.prototype.rebuild = function () {
    var old = this.c, n = document.createElement('canvas');
    n.id = 'hud'; n.width = 1280; n.height = 720; n.style.cssText = old.style.cssText;
    old.parentNode.replaceChild(n, old);
    this.c = n; this.x = n.getContext('2d');
  };

  HUD.prototype.draw = function (g) {
    var x = this.x, P = g.plane, e = P.euler(), t = g.updateTarget(), cockpit = g.camMode === 1;
    x.clearRect(0, 0, 1280, 720);
    x.textBaseline = 'alphabetic';
    if (cockpit) this.cockpitFrame(x);
    this.headingTape(x, e.hdg);
    if (g.mission && !g.mission.done) this.missionCard(x, g, t, e.hdg); else this.targetCard(x, t, e.hdg);
    if (g.engineOut && !P.onGround) this.engineOutBox(x, g);
    var sp = g.speedNow();
    if (g.simSpeed > 1) { var lbl = sp > 1 ? sp + 'x SPEED' : '1x · ' + g.speedWhy; x.font = '700 14px ' + SANS; var cw = x.measureText(lbl).width + 26; panel(x, 868, 24, cw, 36, 10, sp > 1 ? 'rgba(92,214,240,0.85)' : 'rgba(5,10,20,0.62)'); text(x, lbl, 868 + cw / 2, 48, '700 14px ' + SANS, sp > 1 ? '#06202A' : MU, 'center'); }
    this.minimap(x, g, e.hdg);
    this.panel(x, g, e, cockpit);
    if (t.gs !== undefined) this.approach(x, t);
    this.warnings(x, g, e, t);
    this.overlays(x, g);
  };

  HUD.prototype.cockpitFrame = function (x) {
    x.fillStyle = '#14181E';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(1280, 0); x.lineTo(1280, 18); x.lineTo(0, 18); x.fill();
    x.beginPath(); x.moveTo(0, 0); x.lineTo(54, 0); x.lineTo(118, 560); x.lineTo(0, 560); x.fill();
    x.beginPath(); x.moveTo(1280, 0); x.lineTo(1226, 0); x.lineTo(1162, 560); x.lineTo(1280, 560); x.fill();
    x.fillStyle = '#1B2027';
    x.beginPath(); x.moveTo(0, 548); x.quadraticCurveTo(640, 500, 1280, 548); x.lineTo(1280, 720); x.lineTo(0, 720); x.fill();
  };

  HUD.prototype.headingTape = function (x, hdg) {
    var W = 420, X = 640 - W / 2, Y = 20;
    panel(x, X, Y, W, 44, 10);
    x.save(); rr(x, X, Y, W, 44, 10); x.clip();
    var pxPer = 3.2;
    for (var d = Math.floor((hdg - 70) / 10) * 10; d <= hdg + 70; d += 5) {
      var px = 640 + (d - hdg) * pxPer, dd = ((d % 360) + 360) % 360;
      x.fillStyle = MU;
      if (dd % 10 === 0) {
        x.fillRect(px - 1, Y + 34, 2, 10);
        var lbl = dd === 0 ? 'N' : dd === 90 ? 'E' : dd === 180 ? 'S' : dd === 270 ? 'W' : FA.fmtHdg(dd);
        if (dd % 30 === 0 || lbl.length === 1) text(x, lbl, px, Y + 27, '500 15px ' + MONO, '#B4C3D6', 'center');
      } else x.fillRect(px - 1, Y + 38, 2, 6);
    }
    x.restore();
    panel(x, 640 - 34, Y + 4, 68, 30, 6, TX);
    text(x, FA.fmtHdg(hdg), 640, Y + 26, 'bold 19px ' + MONO, '#0A1424', 'center');
  };

  HUD.prototype.targetCard = function (x, t, hdg) {
    panel(x, 32, 20, 310, 96, 12);
    text(x, 'HEADING TO', 50, 44, '500 12px ' + SANS, MU);
    var rel = (t.brg - hdg) * D;
    x.save(); x.translate(70, 80); x.rotate(rel);
    x.fillStyle = CY; x.beginPath(); x.moveTo(0, -16); x.lineTo(9, 13); x.lineTo(0, 7); x.lineTo(-9, 13); x.closePath(); x.fill();
    x.restore();
    var name = t.rw.name; if (name.length > 18) name = name.slice(0, 17) + '…';
    text(x, name + ' ' + t.ident, 98, 76, '600 19px ' + SANS, TX);
    var nm = t.dist / 1852;
    text(x, (nm < 10 ? nm.toFixed(1) : Math.round(nm)) + ' NM · RWY ' + FA.fmtHdg(t.landHdg), 98, 100, '500 14px ' + MONO, '#9BE7F7');
  };

  HUD.prototype.missionCard = function (x, g, t, hdg) {
    var M = g.mission, m = M.def, L = m.legs[M.leg], P = g.plane;
    panel(x, 32, 20, 360, 126, 12);
    text(x, 'LEG ' + (M.leg + 1) + ' OF ' + m.legs.length + ' · ' + m.type.toUpperCase(), 50, 42, '600 12px ' + SANS, AM);
    var task = L.task; if (task.length > 34) task = task.slice(0, 33) + '…';
    text(x, task, 50, 66, '600 17px ' + SANS, TX);
    var wpA = g.missionWaypoint && g.missionWaypoint();
    var rel = ((wpA ? FA.vecHdg(wpA.x - P.pos[0], wpA.z - P.pos[2]) : t.brg) - hdg) * D;
    x.save(); x.translate(64, 100); x.rotate(rel);
    x.fillStyle = CY; x.beginPath(); x.moveTo(0, -14); x.lineTo(8, 11); x.lineTo(0, 6); x.lineTo(-8, 11); x.closePath(); x.fill();
    x.restore();
    var gs = Math.max(20, Math.hypot(P.vel[0], P.vel[2])), nm = t.dist / 1852, eta = t.dist / gs / 60;
    var wp = g.missionWaypoint && g.missionWaypoint();
    if (wp) { // photo ring, search area or boat instead of a runway
      var wd = Math.hypot(wp.x - P.pos[0], wp.z - P.pos[2]);
      text(x, wp.name, 88, 96, '600 15px ' + SANS, TX);
      text(x, ((wd / 1852) < 10 ? (wd / 1852).toFixed(1) : Math.round(wd / 1852)) + ' NM · ' + wp.sub, 88, 118, '500 14px ' + MONO, '#9BE7F7');
    } else if (t.rw.road || !t.rw.airport) {
      text(x, t.rw.name, 88, 96, '600 15px ' + SANS, TX);
      text(x, (nm < 10 ? nm.toFixed(1) : Math.round(nm)) + ' NM · ETA ' + Math.max(1, Math.round(eta)) + ' min', 88, 118, '500 14px ' + MONO, '#9BE7F7');
    } else {
    text(x, (t.rw.surface !== 'asphalt' ? t.rw.name : t.rw.airport.name) + ' ' + t.ident, 88, 96, '600 15px ' + SANS, TX);
    text(x, (nm < 10 ? nm.toFixed(1) : Math.round(nm)) + ' NM · ETA ' + Math.max(1, Math.round(eta)) + ' min', 88, 118, '500 14px ' + MONO, '#9BE7F7');
    }
    var left = g.missionTimeLeft();
    if (left !== null) {
      var mm = Math.max(0, Math.floor(left / 60)), ss = Math.max(0, Math.floor(left % 60));
      text(x, 'TIME ' + mm + ':' + ('0' + ss).slice(-2), 372, 42, '700 14px ' + MONO, left < 300 ? RD : TX, 'right');
    }
    if (m.comfort) text(x, 'COMFORT ' + Math.round(M.comfort) + '%', 372, 138, '600 12px ' + SANS, M.comfort < 60 ? AM : GR, 'right');
  };

  HUD.prototype.engineOutBox = function (x, g) {
    var P = g.plane, W = g.world, range = Math.max(0, P.agl) * 9, best = null, road = null;
    W.runways.forEach(function (rw) { var d = Math.hypot(rw.x - P.pos[0], rw.z - P.pos[2]) - rw.len / 2; if (!best || d < best.d) best = { d: d, rw: rw }; });
    W.roads.forEach(function (rd) { var d = Math.hypot(rd.x - P.pos[0], rd.z - P.pos[2]) - rd.len / 2; if (!road || d < road.d) road = { d: d, rw: rd }; });
    var Y = g.mission && !g.mission.done ? 160 : 130;
    panel(x, 32, Y, 360, 124, 12, 'rgba(60,12,10,0.85)');
    x.lineWidth = 2; x.strokeStyle = RD; rr(x, 32, Y, 360, 124, 12); x.stroke();
    text(x, g.engineOut === 'fuel' ? 'OUT OF FUEL' : 'ENGINE FAILURE', 50, Y + 26, '800 16px ' + SANS, RD);
    text(x, 'Glide at 65 kt · range about ' + (range / 1852).toFixed(1) + ' NM', 50, Y + 50, '500 15px ' + SANS, TX);
    function opt(o, label, yy) {
      if (!o) return;
      var nm = Math.max(0, o.d) / 1852, ok = o.d < range;
      text(x, label + ': ' + (o.rw.airport ? o.rw.name : o.rw.name) + ' ' + nm.toFixed(1) + ' NM', 50, yy, '500 14px ' + SANS, ok ? GR : '#B4C3D6');
      text(x, ok ? 'IN REACH' : 'too far', 374, yy, '700 12px ' + SANS, ok ? GR : MU, 'right');
    }
    opt(best, 'Runway', Y + 76); opt(road, 'Road', Y + 98);
    text(x, 'Or a flat field: slow to about 55 kt', 50, Y + 118, '500 12px ' + SANS, MU);
  };

  HUD.prototype.minimap = function (x, g, hdg) {
    var cx = 1163, cy = 105, R = 85, P = g.plane, W = g.world, range = 9000, s = (R - 8) / range;
    x.save();
    x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fillStyle = 'rgba(5,10,20,0.62)'; x.fill();
    x.lineWidth = 2; x.strokeStyle = 'rgba(232,238,246,0.25)'; x.stroke();
    x.clip();
    x.translate(cx, cy); x.rotate(-hdg * D);
    x.strokeStyle = 'rgba(232,238,246,0.12)'; x.lineWidth = 1;
    x.beginPath(); x.arc(0, 0, R * 0.5, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = 'rgba(230,195,74,0.7)'; x.lineWidth = 2;
    W.roads.forEach(function (rd) {
      if (Math.abs(rd.x - P.pos[0]) > range * 1.5 || Math.abs(rd.z - P.pos[2]) > range * 1.5) return;
      var a = W.toWorld(rd, -rd.len / 2, 0), b = W.toWorld(rd, rd.len / 2, 0);
      x.beginPath(); x.moveTo((a[0] - P.pos[0]) * s, (a[1] - P.pos[2]) * s); x.lineTo((b[0] - P.pos[0]) * s, (b[1] - P.pos[2]) * s); x.stroke();
    });
    W.runways.forEach(function (rw) {
      if (Math.abs(rw.x - P.pos[0]) > range * 1.5 || Math.abs(rw.z - P.pos[2]) > range * 1.5) return;
      var dx = (rw.x - P.pos[0]) * s, dz = (rw.z - P.pos[2]) * s;
      x.save(); x.translate(dx, dz); x.rotate(rw.hdg * D);
      x.fillStyle = rw.surface === 'asphalt' ? TX : '#8DB35E';
      x.fillRect(-Math.max(rw.wid * s, 2.5), -rw.len * s / 2, Math.max(rw.wid * s * 2, 5), rw.len * s);
      x.restore();
    });
    var t = g.target;
    if (t) {
      var th = W.toWorld(t.rw, (t.end === 0 ? -1 : 1) * t.rw.len / 2, 0);
      x.fillStyle = CY; x.beginPath(); x.arc((th[0] - P.pos[0]) * s, (th[1] - P.pos[2]) * s, 3.5, 0, Math.PI * 2); x.fill();
    }
    // north marker
    x.fillStyle = '#B4C3D6'; x.font = '600 12px ' + MONO; x.textAlign = 'center';
    x.save(); x.translate(0, -R + 14); x.rotate(hdg * D); x.fillText('N', 0, 4); x.restore();
    x.restore();
    // own plane
    x.fillStyle = AM; x.beginPath(); x.moveTo(cx, cy - 10); x.lineTo(cx + 8, cy + 10); x.lineTo(cx, cy + 5); x.lineTo(cx - 8, cy + 10); x.closePath(); x.fill();
    // wind
    var wn = g.windNow || { kt: 0, from: 0 };
    var wtxt = wn.kt < 1 ? 'WIND CALM' : 'WIND ' + FA.fmtHdg(wn.from) + '° ' + Math.round(wn.kt) + ' KT';
    x.save(); x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 4;
    text(x, wtxt, cx, cy + R + 22, '600 13px ' + MONO, TX, 'center');
    x.restore();
    if (wn.kt >= 1) {
      x.save(); x.translate(cx - 70, cy + R + 16); x.rotate((wn.from + 180 - hdg) * D);
      x.strokeStyle = TX; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 8); x.lineTo(0, -8); x.moveTo(-5, -3); x.lineTo(0, -8); x.lineTo(5, -3); x.stroke();
      x.restore();
    }
  };

  HUD.prototype.panel = function (x, g, e, cockpit) {
    var P = g.plane, Y = 570, H = 150;
    if (!cockpit) { x.fillStyle = 'rgba(5,10,20,0.78)'; x.fillRect(0, Y, 1280, H); }
    var kt = P.ias * FA.KT, alt = P.pos[1] * FA.FT, agl = Math.max(0, P.agl) * FA.FT, vs = P.vel[1] * FA.FPM;
    var box = function (X, w, label, value, unit, col) {
      if (cockpit) { panel(x, X - w / 2, Y + 18, w, 112, 12, '#0B0F14'); }
      text(x, label, X, Y + 40, '500 12px ' + SANS, MU, 'center');
      text(x, value, X, Y + 84, 'bold ' + (value.length > 5 ? 32 : 38) + 'px ' + MONO, col || TX, 'center');
      text(x, unit, X, Y + 110, '500 13px ' + SANS, MU, 'center');
    };
    // fuel
    var fu = P.fuel, burn = (0.12 + 0.88 * P.engine) / 1500, mins = burn > 0 ? fu / burn / 60 : 0;
    var fcol = fu < 0.12 ? RD : fu < 0.25 ? AM : CY;
    text(x, 'FUEL', 70, Y + 40, '500 12px ' + SANS, MU);
    panel(x, 70, Y + 52, 120, 16, 5, 'rgba(232,238,246,0.12)');
    x.fillStyle = fcol; x.fillRect(72, Y + 54, 116 * fu, 12);
    text(x, Math.round(fu * 100) + '%', 70, Y + 92, 'bold 22px ' + MONO, fu < 0.12 ? RD : TX);
    text(x, g.engineOut ? 'engine off' : '~' + Math.round(mins) + ' min', 190, Y + 92, '500 13px ' + SANS, MU, 'right');
    if (g.refuel && g.refuel.active) text(x, 'REFUELING…', 70, Y + 118, '700 13px ' + SANS, CY);
    var vs1 = P.stallSpeed() * FA.KT;
    box(300, 140, 'AIRSPEED', String(Math.round(kt)), 'knots', kt < vs1 * 1.05 && !P.onGround ? RD : (kt > 160 ? AM : TX));
    this.attitude(x, 430, Y + 75, e);
    // held bank (assist): shows the turn keeps going on its own, and when it's a standard 2-minute turn
    if (P.bankCmd && !P.onGround) {
      var bc = P.bankCmd / FA.DEG, two = P.stdBank && Math.abs(P.bankCmd - Math.sign(P.bankCmd) * P.stdBank) < 0.6 * FA.DEG;
      var bl = (bc > 0 ? 'TURN R ' : 'TURN L ') + Math.round(Math.abs(bc)) + '°' + (two ? ' · 2 MIN' : '');
      text(x, bl, 430, Y + 146, '700 13px ' + SANS, two ? GR : CY, 'center');
    }
    box(570, 160, 'ALTITUDE', FA.fmtInt(alt), P.onGround ? 'ft · on ground' : 'ft · ' + FA.fmtInt(agl) + ' above ground');
    var vsr = Math.round(vs / 10) * 10;
    box(710, 120, vs >= 0 ? 'CLIMB' : 'DESCENT', (vsr > 0 ? '+' : '') + FA.fmtInt(vsr), 'ft / min', vs > 150 ? GR : (vs < -900 ? AM : TX));
    x.fillStyle = 'rgba(232,238,246,0.18)'; x.fillRect(790, Y + 27, 1, 96);
    // throttle
    text(x, 'THROTTLE', 840, Y + 40, '500 12px ' + SANS, MU, 'center');
    panel(x, 825, Y + 50, 30, 70, 6, 'rgba(232,238,246,0.12)');
    x.fillStyle = CY; var th = 70 * P.throttle; x.fillRect(825, Y + 120 - th, 30, th);
    text(x, Math.round(P.throttle * 100) + '%', 840, Y + 140, '500 14px ' + MONO, TX, 'center');
    // flaps / gear / status
    var cx = 905;
    text(x, 'FLAPS', cx, Y + 46, '500 12px ' + SANS, MU);
    ['UP', '1', 'FULL'].forEach(function (l, i) {
      var X = cx + 66 + i * 58, on = P.flaps === i;
      if (on) panel(x, X - 6, Y + 28, l.length > 2 ? 52 : (l.length > 1 ? 40 : 30), 26, 6, 'rgba(92,214,240,0.22)');
      text(x, l, X, Y + 46, '600 14px ' + MONO, on ? '#9BE7F7' : '#7F92AB');
    });
    text(x, 'GEAR', cx, Y + 84, '500 12px ' + SANS, MU);
    var gp = P.gearPos, gcol = gp > 0.99 ? GR : (gp < 0.01 ? '#7F92AB' : AM);
    for (var i = 0; i < 3; i++) { x.fillStyle = gcol; x.beginPath(); x.arc(cx + 72 + i * 20, Y + 79, 7, 0, Math.PI * 2); x.fill(); }
    text(x, gp > 0.99 ? 'DOWN' : (gp < 0.01 ? 'UP' : 'MOVING'), cx + 140, Y + 84, '600 14px ' + MONO, gcol);
    var bl = P.brakeLevel || 0;
    var status = bl ? 'BRAKES ' + ['', 'LIGHT', 'MEDIUM', 'HARD'][bl] + ' · Select for more'
      : (P.onGround ? 'Select = brakes · ' : '') + ['Chase view', 'Cockpit view', 'Tower view', 'Looking left', 'Looking right'][g.camMode] + ' · Menu to change · hold for map';
    text(x, status, cx, Y + 122, (bl ? '700' : '500') + ' 14px ' + SANS, bl ? AM : '#B4C3D6');
  };

  HUD.prototype.attitude = function (x, cx, cy, e) {
    var R = 56;
    x.save();
    x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.clip();
    x.translate(cx, cy); x.rotate(-e.bank);
    var off = e.pitch / D * 2.4;
    x.fillStyle = '#3D78B8'; x.fillRect(-200, -400 + off, 400, 400);
    x.fillStyle = '#8A5A34'; x.fillRect(-200, off, 400, 400);
    x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(-200, off); x.lineTo(200, off); x.stroke();
    x.lineWidth = 1.2;
    for (var p = -30; p <= 30; p += 10) {
      if (p === 0) continue;
      var y = off - p * 2.4, w = p % 20 === 0 ? 22 : 12;
      x.beginPath(); x.moveTo(-w, y); x.lineTo(w, y); x.stroke();
    }
    x.restore();
    x.strokeStyle = '#E8EEF6'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = AM; x.lineWidth = 4; x.beginPath();
    x.moveTo(cx - 32, cy); x.lineTo(cx - 10, cy); x.lineTo(cx - 6, cy + 6); x.moveTo(cx + 32, cy); x.lineTo(cx + 10, cy); x.lineTo(cx + 6, cy + 6); x.stroke();
    x.fillStyle = AM; x.beginPath(); x.arc(cx, cy, 3, 0, Math.PI * 2); x.fill();
  };

  HUD.prototype.approach = function (x, t) {
    // glide slope (right side): diamond moves down when you are HIGH (fly toward the diamond)
    var X = 1100, Y = 262, H = 210;
    panel(x, X, Y, 40, H, 8, 'rgba(5,10,20,0.55)');
    for (var i = -2; i <= 2; i++) {
      if (i === 0) { x.fillStyle = TX; x.fillRect(X + 7, Y + H / 2 - 1.5, 26, 3); continue; }
      x.strokeStyle = TX; x.lineWidth = 2; x.beginPath(); x.arc(X + 20, Y + H / 2 + i * 40, 5, 0, Math.PI * 2); x.stroke();
    }
    var dy = Y + H / 2 + t.gs * 40;
    x.fillStyle = '#FF66D9'; x.beginPath(); x.moveTo(X + 20, dy - 12); x.lineTo(X + 32, dy); x.lineTo(X + 20, dy + 12); x.lineTo(X + 8, dy); x.closePath(); x.fill();
    text(x, 'GLIDE PATH', X + 20, Y + H + 20, '600 12px ' + SANS, TX, 'center');
    var rs = FA.Save.data.settings.rings && FA.debugGame ? FA.debugGame.ringScore() : null;
    if (rs) text(x, 'RINGS ' + rs.hit + '/' + rs.total, X + 20, Y + H + 40, '700 13px ' + MONO, '#7FE3A0', 'center');
    var gsTxt = t.gs > 0.7 ? 'HIGH' : t.gs < -0.7 ? 'LOW' : 'ON PATH';
    text(x, gsTxt, X + 20, Y - 10, '700 13px ' + SANS, t.gs < -1.2 ? RD : (Math.abs(t.gs) <= 0.7 ? GR : AM), 'center');
    // localizer (above the panel): diamond moves left when you are right of centerline
    var LX = 640, LY = 528, Wd = 260;
    panel(x, LX - Wd / 2, LY - 18, Wd, 36, 8, 'rgba(5,10,20,0.55)');
    for (i = -2; i <= 2; i++) {
      if (i === 0) { x.fillStyle = TX; x.fillRect(LX - 1.5, LY - 12, 3, 24); continue; }
      x.strokeStyle = TX; x.lineWidth = 2; x.beginPath(); x.arc(LX + i * 50, LY, 5, 0, Math.PI * 2); x.stroke();
    }
    var dx = LX - t.loc * 50;
    x.fillStyle = '#FF66D9'; x.beginPath(); x.moveTo(dx - 12, LY); x.lineTo(dx, LY - 12); x.lineTo(dx + 12, LY); x.lineTo(dx, LY + 12); x.closePath(); x.fill();
  };

  HUD.prototype.warnings = function (x, g, e, t) {
    var P = g.plane, raw = [];
    var list = raw;
    if (!P.onGround && !g.flight.crashed) {
      if (P.stalled || P.ias < P.stallSpeed() * 1.03 && P.agl > 3) list.push(['STALL', RD]);
      var near = t.dist < 2500 && P.gearPos > 0.9;
      if (P.vel[1] < -6 && P.agl / -P.vel[1] < 5 && !near) list.push(['PULL UP', RD]);
      if (P.gearPos < 0.5 && P.agl < 150 && (P.flaps > 0 || P.vel[1] < -2) && t.dist < 6000) list.push(['GEAR UP', AM]);
      if (P.ias > FA.PLANE.vne) list.push(['OVERSPEED', AM]);
      if (P.fuel < 0.12 && P.fuel > 0) list.push(['LOW FUEL', AM]);
    }
    if (Math.abs(P.pos[0]) > 88000 || Math.abs(P.pos[2]) > 88000) list.push(['LEAVING AREA · TURN BACK', AM]);
    // steady warnings with hysteresis: must persist 0.3 s to appear, stay 1 s after clearing (no flicker in turbulence)
    var W = g.warnState = g.warnState || {}, now = g.time, shown = [];
    raw.forEach(function (w) { var s = W[w[0]] = W[w[0]] || {}; if (!s.since) s.since = now; s.last = now; s.col = w[1]; });
    Object.keys(W).forEach(function (k) {
      var s = W[k];
      if (now - s.last > 1.0) { delete W[k]; return; }
      if (now - s.since >= 0.3) shown.push([k, s.col]);
    });
    list = shown;
    g.hornOn = list.some(function (w) { return w[0] !== 'LEAVING AREA · TURN BACK' && w[0] !== 'OVERSPEED' && w[0] !== 'LOW FUEL'; });
    var pulse = 2.5 + 1.5 * Math.sin(now * 5);
    // ongoing conditions (low fuel, overspeed, leaving the area) sit in the lower right, out of the way;
    // urgent ones (stall, pull up, gear up) show above the middle so the runway stays visible
    var ONGOING = { 'LOW FUEL': 1, 'OVERSPEED': 1, 'LEAVING AREA · TURN BACK': 1 }, ui = 0, oi = 0;
    for (var i = 0; i < list.length; i++) {
      var w, y;
      if (ONGOING[list[i][0]]) {
        x.font = 'bold 17px ' + SANS; w = x.measureText(list[i][0]).width + 36; y = 520 - oi * 44; oi++;
        panel(x, 1085 - w, y, w, 36, 9, 'rgba(10,20,36,0.82)');
        x.lineWidth = 2; x.strokeStyle = list[i][1]; rr(x, 1085 - w, y, w, 36, 9); x.stroke();
        text(x, list[i][0], 1085 - w / 2, y + 24, 'bold 17px ' + SANS, list[i][1], 'center');
      } else {
        w = list[i][0].length * 22 + 50; y = 172 + ui * 60; ui++;
        panel(x, 640 - w / 2, y, w, 50, 10, 'rgba(10,20,36,0.82)');
        x.lineWidth = pulse; x.strokeStyle = list[i][1]; rr(x, 640 - w / 2, y, w, 50, 10); x.stroke();
        text(x, list[i][0], 640, y + 35, 'bold 28px ' + SANS, list[i][1], 'center');
      }
    }
  };

  HUD.prototype.overlays = function (x, g) {
    // achievement / landing toasts
    var q = g.toasts[0];
    if (q) {
      var a = Math.min(1, q.t * 2, (4.5 - q.t) * 4);
      x.save(); x.globalAlpha = FA.clamp(a, 0, 1);
      x.font = '600 20px ' + SANS; var w = Math.max(x.measureText(q.title).width, (q.sub || '').length * 8.2) + 110;
      var X = 640 - w / 2, Y = 84, col = q.kind === 'ach' ? AM : CY;
      panel(x, X, Y, w, 70, 14, 'rgba(10,20,36,0.92)');
      x.lineWidth = 2; x.strokeStyle = col; rr(x, X, Y, w, 70, 14); x.stroke();
      panel(x, X + 13, Y + 13, 44, 44, 10, col);
      x.fillStyle = '#1A1206';
      if (q.kind === 'ach') {
        x.beginPath(); var sx = X + 35, sy = Y + 35;
        for (var i = 0; i < 10; i++) { var r = i % 2 ? 7 : 15, an = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(sx + Math.cos(an) * r, sy + Math.sin(an) * r); }
        x.closePath(); x.fill();
      } else { x.fillRect(X + 23, Y + 45, 24, 3); x.beginPath(); x.moveTo(X + 22, Y + 28); x.lineTo(X + 48, Y + 36); x.lineTo(X + 24, Y + 36); x.fill(); }
      text(x, q.kind === 'ach' ? 'ACHIEVEMENT UNLOCKED' : 'LANDING', X + 70, Y + 28, '500 12px ' + SANS, col);
      text(x, q.title + (q.kind === 'ach' ? '' : ''), X + 70, Y + 52, '600 20px ' + SANS, TX);
      if (q.kind !== 'ach' && q.sub) text(x, q.sub, X + w - 18, Y + 28, '500 13px ' + SANS, '#B4C3D6', 'right');
      x.restore();
    }
    // instructions message
    var m = g.messages[0];
    if (m && !q) {
      x.save(); x.globalAlpha = FA.clamp(m.t, 0, 1);
      x.font = '500 17px ' + SANS; var tw = Math.max(x.measureText(m.text).width, 300) + 48;
      panel(x, 640 - tw / 2, 84, tw, 74, 12, 'rgba(10,20,36,0.85)');
      text(x, m.title, 640, 112, '700 20px ' + SANS, TX, 'center');
      text(x, m.text, 640, 140, '500 17px ' + SANS, '#B4C3D6', 'center');
      x.restore();
    }
    // tower radio caption (optional feature, see radio.js)
    var rc = FA.radio && FA.radio.caption;
    if (rc) {
      x.font = '500 17px ' + SANS;
      var words = rc.text.split(' '), lines = [''], maxW = 420;
      words.forEach(function (wd) { var tl = lines[lines.length - 1]; if (x.measureText(tl + ' ' + wd).width > maxW && tl) lines.push(wd); else lines[lines.length - 1] = tl ? tl + ' ' + wd : wd; });
      if (lines.length > 5) { lines = lines.slice(0, 5); lines[4] += '…'; }
      var bh = 34 + lines.length * 23, by = 548 - bh, live = !!(FA.radio.current);
      x.save(); x.globalAlpha = live ? 1 : FA.clamp(rc.hold / 1.2, 0, 1);
      panel(x, 32, by, 455, bh, 12, 'rgba(10,20,36,0.86)');
      x.fillStyle = live ? '#7FE3A0' : '#7F92AB'; x.beginPath(); x.arc(52, by + 20, 5, 0, Math.PI * 2); x.fill();
      text(x, 'TOWER', 64, by + 25, '700 12px ' + SANS, live ? '#7FE3A0' : '#9AACC4');
      lines.forEach(function (ln, i) { text(x, ln, 48, by + 50 + i * 23, '500 17px ' + SANS, TX); });
      x.restore();
    }
    if (g.callout) {
      panel(x, 590, 440, 100, 50, 10, 'rgba(5,10,20,0.66)');
      text(x, g.callout.text, 640, 476, 'bold 30px ' + SANS, TX, 'center');
    }
  };

  FA.HUD = HUD;
})();
