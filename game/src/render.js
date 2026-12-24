'use strict';
/* Emberfall Vale — all canvas rendering: world, characters, HUD, minimap. */
window.EF = window.EF || {};
(function (EF) {
  const VW = 1280, VH = 720;
  EF.MINIMAP = { x: 1280 - 286, y: 720 - 226, w: 268, h: 208 };
  let ctx = null;

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(str, x, y, size, color, align, weight) {
    ctx.font = `${weight || 700} ${size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  function shadowText(str, x, y, size, color, align) {
    ctx.font = `800 ${size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,32,22,0.75)';
    ctx.strokeText(str, x, y); ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- terrain ---------- */
  function drawGround(G) {
    const { cam } = G;
    const grad = ctx.createLinearGradient(0, 0, 0, VH);
    grad.addColorStop(0, '#86bd63'); grad.addColorStop(1, '#6da653');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, VW, VH);
    // Mown patches for texture.
    const rnd = EF.rng(77);
    for (let i = 0; i < 130; i++) {
      const x = rnd() * EF.WORLD.w - cam.x, y = rnd() * EF.WORLD.h - cam.y;
      if (x < -260 || y < -200 || x > VW + 260 || y > VH + 200) continue;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,210,0.07)' : 'rgba(30,80,40,0.08)';
      ctx.beginPath(); ctx.ellipse(x, y, 90 + rnd() * 170, 50 + rnd() * 90, rnd() * 3, 0, 6.29); ctx.fill();
    }
    // Wheat / crop fields with furrows.
    for (const f of EF.FIELDS) {
      const x = f.x - cam.x, y = f.y - cam.y;
      if (x > VW || y > VH || x + f.w < 0 || y + f.h < 0) continue;
      ctx.fillStyle = f.crop; rr(x, y, f.w, f.h, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(120,85,30,0.35)'; ctx.lineWidth = 3;
      for (let ry = y + 16; ry < y + f.h - 8; ry += 24) {
        ctx.beginPath(); ctx.moveTo(x + 10, ry); ctx.lineTo(x + f.w - 10, ry); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(90,60,25,0.55)'; ctx.lineWidth = 5; rr(x, y, f.w, f.h, 18); ctx.stroke();
    }
    // Grass tufts & flowers.
    for (const t of EF.TUFTS) {
      const x = t.x - cam.x, y = t.y - cam.y;
      if (x < -20 || y < -20 || x > VW + 20 || y > VH + 20) continue;
      if (t.k < 0.72) {
        ctx.strokeStyle = 'rgba(46,110,52,0.8)'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x - 4 * t.s, y - 9 * t.s);
        ctx.moveTo(x + 3, y); ctx.lineTo(x + 3, y - 11 * t.s);
        ctx.moveTo(x + 6, y); ctx.lineTo(x + 10 * t.s, y - 8 * t.s);
        ctx.stroke();
      } else {
        ctx.fillStyle = ['#ffd166', '#ff8fab', '#ffffff', '#c3a6ff'][Math.floor(t.k * 40) % 4];
        ctx.beginPath(); ctx.arc(x, y, 3.2 * t.s, 0, 6.29); ctx.fill();
      }
    }
  }

  function drawWater(G) {
    const { cam, t } = G;
    // River ribbon.
    ctx.beginPath();
    for (let y = -40; y <= EF.WORLD.h + 40; y += 40) {
      const x = EF.riverX(y) - EF.RIVER_HALF - cam.x;
      y === -40 ? ctx.moveTo(x, y - cam.y) : ctx.lineTo(x, y - cam.y);
    }
    for (let y = EF.WORLD.h + 40; y >= -40; y -= 40)
      ctx.lineTo(EF.riverX(y) + EF.RIVER_HALF - cam.x, y - cam.y);
    ctx.closePath();
    const rg = ctx.createLinearGradient(1600 - cam.x, 0, 1950 - cam.x, 0);
    rg.addColorStop(0, '#4d9ec4'); rg.addColorStop(0.5, '#6fc3dd'); rg.addColorStop(1, '#4d9ec4');
    ctx.fillStyle = rg; ctx.fill();
    ctx.strokeStyle = 'rgba(240,220,170,0.8)'; ctx.lineWidth = 7; ctx.stroke();
    // Lake.
    const lx = EF.LAKE.x - cam.x, ly = EF.LAKE.y - cam.y;
    const lg = ctx.createRadialGradient(lx - 80, ly - 60, 60, lx, ly, EF.LAKE.rx);
    lg.addColorStop(0, '#8fd4e8'); lg.addColorStop(0.75, '#5aa8cc'); lg.addColorStop(1, '#478fb8');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(lx, ly, EF.LAKE.rx, EF.LAKE.ry, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(245,225,175,0.9)'; ctx.lineWidth = 9; ctx.stroke();
    // Shimmer strokes.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const rnd = EF.rng(31);
    for (let i = 0; i < 90; i++) {
      const inRiver = i < 40;
      const wx = inRiver ? EF.riverX(rnd() * EF.WORLD.h) + (rnd() - 0.5) * 90 : EF.LAKE.x + (rnd() - 0.5) * 720;
      const wy = inRiver ? rnd() * EF.WORLD.h : EF.LAKE.y + (rnd() - 0.5) * 470;
      if (!inRiver && !EF.inLake(wx, wy, -30)) continue;
      const x = wx - cam.x + Math.sin(t * 1.4 + i) * 7, y = wy - cam.y;
      if (x < -60 || y < -20 || x > VW + 60 || y > VH + 20) continue;
      ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x + 16, y); ctx.stroke();
    }
  }

  function drawRoads(G) {
    const { cam } = G;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const pass of [[64, '#c9a86a'], [52, '#dec08a'], [40, '#ecd3a0']]) {
      ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0];
      for (const road of EF.ROADS) {
        ctx.beginPath();
        road.forEach(([x, y], i) => i ? ctx.lineTo(x - cam.x, y - cam.y) : ctx.moveTo(x - cam.x, y - cam.y));
        ctx.stroke();
      }
    }
    // Centre dashes.
    ctx.strokeStyle = 'rgba(150,115,65,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([4, 26]);
    for (const road of EF.ROADS) {
      ctx.beginPath();
      road.forEach(([x, y], i) => i ? ctx.lineTo(x - cam.x, y - cam.y) : ctx.moveTo(x - cam.x, y - cam.y));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Village plaza.
    ctx.fillStyle = '#e6cf9c';
    ctx.beginPath(); ctx.ellipse(720 - cam.x, 1825 - cam.y, 240, 175, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(150,115,65,0.5)'; ctx.lineWidth = 5; ctx.stroke();
  }

  function drawBridge(G) {
    const x = EF.BRIDGE.x - G.cam.x, y = EF.BRIDGE.y - G.cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    rr(x - EF.BRIDGE.w / 2, y - EF.BRIDGE.h / 2 + 12, EF.BRIDGE.w, EF.BRIDGE.h, 10); ctx.fill();
    ctx.fillStyle = '#a97a4c'; rr(x - EF.BRIDGE.w / 2, y - EF.BRIDGE.h / 2, EF.BRIDGE.w, EF.BRIDGE.h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,30,0.6)'; ctx.lineWidth = 3;
    for (let px = x - EF.BRIDGE.w / 2 + 18; px < x + EF.BRIDGE.w / 2; px += 30) {
      ctx.beginPath(); ctx.moveTo(px, y - EF.BRIDGE.h / 2 + 4); ctx.lineTo(px, y + EF.BRIDGE.h / 2 - 4); ctx.stroke();
    }
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#7d5630';
      rr(x - EF.BRIDGE.w / 2, y + s * (EF.BRIDGE.h / 2 - 8) - 6, EF.BRIDGE.w, 12, 6); ctx.fill();
      for (let px = x - EF.BRIDGE.w / 2 + 12; px < x + EF.BRIDGE.w / 2; px += 56) {
        ctx.fillStyle = '#8f6538'; ctx.fillRect(px - 5, y + s * (EF.BRIDGE.h / 2 - 8) - 16, 10, 26);
        ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(px, y + s * (EF.BRIDGE.h / 2 - 8) - 20, 6, 0, 6.29); ctx.fill();
      }
    }
  }

  function drawMountains(G) {
    const { cam } = G;
    const rnd = EF.rng(9);
    const peaks = [];
    for (let x = -80; x < EF.WORLD.w + 80; x += 150) { peaks.push([x + rnd() * 60, 6 + rnd() * 30]); peaks.push([x + rnd() * 60, EF.WORLD.h - 6 - rnd() * 30]); }
    for (let y = 120; y < EF.WORLD.h - 100; y += 160) { peaks.push([4 + rnd() * 26, y]); peaks.push([EF.WORLD.w - 4 - rnd() * 26, y]); }
    for (const [wx, wy] of peaks) {
      const x = wx - cam.x, y = wy - cam.y;
      if (x < -170 || y < -170 || x > VW + 170 || y > VH + 170) continue;
      ctx.fillStyle = '#7d8a99';
      ctx.beginPath(); ctx.moveTo(x - 95, y + 70); ctx.lineTo(x, y - 85); ctx.lineTo(x + 95, y + 70); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#66757f';
      ctx.beginPath(); ctx.moveTo(x, y - 85); ctx.lineTo(x + 95, y + 70); ctx.lineTo(x + 12, y + 70); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f8fb';
      ctx.beginPath(); ctx.moveTo(x - 30, y - 38); ctx.lineTo(x, y - 85); ctx.lineTo(x + 30, y - 38);
      ctx.lineTo(x + 12, y - 48); ctx.lineTo(x, y - 34); ctx.lineTo(x - 14, y - 50); ctx.closePath(); ctx.fill();
    }
  }

  /* ---------- buildings & landmarks ---------- */
  function drawHouse(G, h) {
    const x = h.x - G.cam.x, y = h.y - G.cam.y;
    if (x < -180 || y < -180 || x > VW + 180 || y > VH + 180) return;
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + h.h / 2 + 8, h.w * 0.58, 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f3e5c8'; rr(x - h.w / 2, y - h.h / 2, h.w, h.h, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,55,0.7)'; ctx.lineWidth = 3; ctx.stroke();
    // Roof: two slabs with a ridge.
    ctx.fillStyle = h.roof;
    ctx.beginPath();
    ctx.moveTo(x - h.w / 2 - 14, y - h.h / 2 + 8); ctx.lineTo(x, y - h.h / 2 - 44);
    ctx.lineTo(x + h.w / 2 + 14, y - h.h / 2 + 8); ctx.lineTo(x + h.w / 2 - 6, y - h.h / 2 + 26);
    ctx.lineTo(x - h.w / 2 + 6, y - h.h / 2 + 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - h.w / 2 - 8, y - h.h / 2 + 4); ctx.lineTo(x, y - h.h / 2 - 40); ctx.stroke();
    // Chimney + door + glowing windows.
    ctx.fillStyle = '#9a8a7a'; ctx.fillRect(x + h.w / 4, y - h.h / 2 - 38, 16, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(x + h.w / 4 + 8 + Math.sin(G.t + h.x) * 4, y - h.h / 2 - 52 - (G.t * 14 + h.x) % 26, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7d5630'; rr(x - 13, y + h.h / 2 - 44, 26, 44, 8); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    rr(x - h.w / 2 + 14, y - 6, 22, 24, 4); ctx.fill();
    rr(x + h.w / 2 - 36, y - 6, 22, 24, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,55,0.8)'; ctx.lineWidth = 2;
    rr(x - h.w / 2 + 14, y - 6, 22, 24, 4); ctx.stroke();
    rr(x + h.w / 2 - 36, y - 6, 22, 24, 4); ctx.stroke();
  }

  function drawStall(G, s) {
    const x = s.x - G.cam.x, y = s.y - G.cam.y;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x, y + 30, 52, 14, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#a97a4c'; rr(x - 44, y - 6, 88, 36, 5); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#fff6e0' : s.c;
      ctx.beginPath();
      ctx.moveTo(x - 52 + i * 17.3, y - 34); ctx.lineTo(x - 34.7 + i * 17.3, y - 34);
      ctx.lineTo(x - 40 + i * 17.3, y - 8); ctx.lineTo(x - 57 + i * 17.3, y - 8);
      ctx.closePath(); ctx.fill();
    }
    const goods = ['#e85d5d', '#f2b04d', '#7dc95e', '#c96fd6'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = goods[i % 4];
      ctx.beginPath(); ctx.arc(x - 34 + i * 10, y + 8 + (i % 2) * 9, 6, 0, 6.29); ctx.fill();
    }
  }

  function drawWindmill(G) {
    const x = 1120 - G.cam.x, y = 880 - G.cam.y;
    if (x < -240 || y < -300 || x > VW + 240 || y > VH + 240) return;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x + 14, y + 92, 86, 22, 0, 0, 6.29); ctx.fill();
    const grad = ctx.createLinearGradient(x - 55, y, x + 55, y);
    grad.addColorStop(0, '#e8dcc0'); grad.addColorStop(1, '#c9b48c');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(x - 56, y + 92); ctx.lineTo(x - 34, y - 78);
    ctx.lineTo(x + 34, y - 78); ctx.lineTo(x + 56, y + 92); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,55,0.6)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#8c5a3a';
    ctx.beginPath(); ctx.moveTo(x - 46, y - 74); ctx.lineTo(x, y - 128); ctx.lineTo(x + 46, y - 74); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7d5630'; rr(x - 15, y + 44, 30, 48, 9); ctx.fill();
    ctx.fillStyle = '#ffd98a'; rr(x - 11, y - 34, 22, 26, 4); ctx.fill();
    // Rotating sails.
    ctx.save(); ctx.translate(x, y - 96); ctx.rotate(G.t * 0.45);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = '#7d5630'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -118); ctx.stroke();
      ctx.fillStyle = 'rgba(255,248,225,0.92)';
      ctx.beginPath(); ctx.moveTo(4, -34); ctx.lineTo(40, -48); ctx.lineTo(40, -116); ctx.lineTo(4, -112); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(125,86,48,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#5e4023'; ctx.beginPath(); ctx.arc(x, y - 96, 11, 0, 6.29); ctx.fill();
  }

  function drawObservatory(G) {
    const x = 520 - G.cam.x, y = 470 - G.cam.y;
    if (x < -220 || y < -260 || x > VW + 220 || y > VH + 220) return;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x + 10, y + 78, 80, 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#cfd6e4'; rr(x - 58, y - 26, 116, 104, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(80,95,125,0.7)'; ctx.lineWidth = 3; ctx.stroke();
    const dg = ctx.createLinearGradient(x - 62, y - 110, x + 62, y - 20);
    dg.addColorStop(0, '#7d93c4'); dg.addColorStop(1, '#4a5f92');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.arc(x, y - 24, 64, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,55,90,0.8)'; ctx.stroke();
    // Telescope poking from the dome slit.
    ctx.save(); ctx.translate(x + 18, y - 78); ctx.rotate(-0.6);
    ctx.fillStyle = '#d9b84a'; rr(-8, -64, 17, 72, 6); ctx.fill();
    ctx.fillStyle = '#8c6d1f'; rr(-11, -72, 23, 14, 5); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#5e6d8c'; rr(x - 14, y + 30, 28, 48, 8); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    for (const dx of [-40, 28]) { rr(x + dx, y + 6, 20, 24, 4); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x - 48 + i * 16, y - 44 - Math.sin(i * 2.2) * 22, 2.6, 0, 6.29); ctx.fill(); }
  }

  function drawShrine(G) {
    const x = 2820 - G.cam.x, y = 520 - G.cam.y;
    if (x < -340 || y < -340 || x > VW + 340 || y > VH + 340) return;
    // Stone terrace + steps.
    ctx.fillStyle = '#b8b2a4';
    ctx.beginPath(); ctx.ellipse(x, y + 36, 215, 128, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c9c3b2';
    ctx.beginPath(); ctx.ellipse(x, y + 22, 185, 106, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(100,95,80,0.5)'; ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath(); ctx.ellipse(x, y + 22, 185 - i * 42, 106 - i * 24, 0, 0, 6.29); ctx.stroke();
    }
    // Torii gate.
    ctx.fillStyle = '#b8452e';
    for (const dx of [-86, 86]) ctx.fillRect(x + dx - 11, y + 96, 22, 118);
    rr(x - 138, y + 82, 276, 24, 10); ctx.fill();
    rr(x - 112, y + 126, 224, 16, 8); ctx.fill();
    ctx.fillStyle = '#93351f'; rr(x - 138, y + 82, 276, 8, 4); ctx.fill();
    // Pillars with ember bowls.
    for (const [px, py] of [[-100, -80], [100, -80], [-100, 80], [100, 80]]) {
      ctx.fillStyle = '#8f897b'; rr(x + px - 15, y + py - 44, 30, 66, 6); ctx.fill();
      ctx.fillStyle = '#6e695c'; rr(x + px - 21, y + py - 56, 42, 16, 6); ctx.fill();
      if (G.shrineLit) drawFlame(x + px, y + py - 66, 0.85, G.t + px);
    }
    // Central brazier.
    ctx.fillStyle = '#5e5648';
    ctx.beginPath(); ctx.moveTo(x - 52, y - 6); ctx.lineTo(x + 52, y - 6);
    ctx.lineTo(x + 30, y + 42); ctx.lineTo(x - 30, y + 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3f3a30'; ctx.beginPath(); ctx.ellipse(x, y - 8, 54, 17, 0, 0, 6.29); ctx.fill();
    if (G.shrineLit) {
      drawFlame(x, y - 34, 2.3, G.t);
      const glow = ctx.createRadialGradient(x, y - 30, 10, x, y - 30, 240);
      glow.addColorStop(0, 'rgba(255,170,70,0.4)'); glow.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 30, 240, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = '#2e2a24'; ctx.beginPath(); ctx.ellipse(x, y - 10, 40, 12, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,140,60,0.85)';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x - 26 + i * 13, y - 11 + Math.sin(i * 3) * 4, 3, 0, 6.29); ctx.fill(); }
    }
    // Festival lanterns strung around the terrace.
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      const lx = x + Math.cos(a) * 205, ly = y + 30 + Math.sin(a) * 118;
      ctx.strokeStyle = 'rgba(60,50,40,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, ly - 34); ctx.lineTo(lx, ly - 12); ctx.stroke();
      ctx.fillStyle = ['#ff8a5c', '#ffd166', '#ff6b8a', '#7dd8c9'][i % 4];
      ctx.beginPath(); ctx.ellipse(lx, ly, 11, 14, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,0.85)';
      ctx.beginPath(); ctx.ellipse(lx, ly, 5, 8, 0, 0, 6.29); ctx.fill();
    }
  }

  function drawFlame(x, y, s, t) {
    for (const [c, w, h] of [['rgba(255,110,40,0.9)', 26, 62], ['rgba(255,175,60,0.95)', 18, 46], ['rgba(255,235,170,1)', 10, 30]]) {
      const sway = Math.sin(t * 7 + y) * 4 * s;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x - w * s / 2, y);
      ctx.quadraticCurveTo(x - w * s / 2, y - h * s * 0.55, x + sway, y - h * s);
      ctx.quadraticCurveTo(x + w * s / 2, y - h * s * 0.55, x + w * s / 2, y);
      ctx.quadraticCurveTo(x, y + 8 * s, x - w * s / 2, y);
      ctx.fill();
    }
  }

  function drawHarbor(G) {
    const { cam } = G;
    // Docks reaching into the lake's south-east shore.
    const docks = [[2660, 1860, -0.7], [2740, 1950, -0.45], [2600, 1780, -0.9]];
    for (const [dx, dy, ang] of docks) {
      ctx.save(); ctx.translate(dx - cam.x, dy - cam.y); ctx.rotate(ang);
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(-14, -108, 40, 220);
      ctx.fillStyle = '#a97a4c'; ctx.fillRect(-19, -116, 38, 224);
      ctx.strokeStyle = 'rgba(90,58,30,0.65)'; ctx.lineWidth = 3;
      for (let py = -104; py < 108; py += 24) { ctx.beginPath(); ctx.moveTo(-19, py); ctx.lineTo(19, py); ctx.stroke(); }
      ctx.fillStyle = '#7d5630';
      for (const py of [-104, -40, 30, 96]) { ctx.beginPath(); ctx.arc(-24, py, 7, 0, 6.29); ctx.fill(); ctx.beginPath(); ctx.arc(24, py, 7, 0, 6.29); ctx.fill(); }
      ctx.restore();
    }
    // Moored boats (decorative; the rowboat you can sail is drawn with actors).
    drawBoatHull(2270 - cam.x, 1555 - cam.y, 0.8, '#b8543f', G.t);
    drawBoatHull(2640 - cam.x, 1990 - cam.y, 0.4, '#3f7d8c', G.t + 2);
    // Crates & barrels.
    for (const [cx, cy] of [[2860, 2030], [2895, 2065], [2845, 2075], [3010, 2040]]) {
      const x = cx - cam.x, y = cy - cam.y;
      ctx.fillStyle = '#b08a54'; rr(x - 17, y - 17, 34, 34, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(90,58,30,0.8)'; ctx.lineWidth = 3; rr(x - 17, y - 17, 34, 34, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 17, y - 17); ctx.lineTo(x + 17, y + 17);
      ctx.moveTo(x + 17, y - 17); ctx.lineTo(x - 17, y + 17); ctx.stroke();
    }
    // Lighthouse on the point.
    const lx = 3120 - cam.x, ly = 1960 - cam.y;
    if (lx > -120 && lx < VW + 120 && ly > -220 && ly < VH + 120) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(lx + 8, ly + 62, 52, 15, 0, 0, 6.29); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#e8e2d2' : '#c94f42';
        const wTop = 30 - i * 4, wBot = 34 - i * 4, yy = ly + 58 - i * 34;
        ctx.beginPath(); ctx.moveTo(lx - wBot, yy); ctx.lineTo(lx - wTop, yy - 34);
        ctx.lineTo(lx + wTop, yy - 34); ctx.lineTo(lx + wBot, yy); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#3a3f4a'; rr(lx - 20, ly - 104, 40, 30, 5); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(lx, ly - 89, 11, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#2e333d';
      ctx.beginPath(); ctx.moveTo(lx - 26, ly - 102); ctx.lineTo(lx, ly - 132); ctx.lineTo(lx + 26, ly - 102); ctx.closePath(); ctx.fill();
    }
  }

  function drawBoatHull(x, y, ang, color, t) {
    ctx.save(); ctx.translate(x, y + Math.sin(t * 1.6 + x) * 3); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0,40,60,0.25)';
    ctx.beginPath(); ctx.ellipse(4, 12, 58, 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-58, 0); ctx.quadraticCurveTo(-40, 26, 0, 28);
    ctx.quadraticCurveTo(44, 26, 62, -4); ctx.quadraticCurveTo(30, -14, 0, -14);
    ctx.quadraticCurveTo(-34, -14, -58, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8d9b8';
    ctx.beginPath(); ctx.ellipse(0, -2, 44, 12, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#7d5630'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -64); ctx.stroke();
    ctx.fillStyle = 'rgba(255,248,230,0.95)';
    ctx.beginPath(); ctx.moveTo(3, -62); ctx.lineTo(38, -14); ctx.lineTo(3, -12); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawTree(G, tr) {
    const x = tr.x - G.cam.x, y = tr.y - G.cam.y;
    if (x < -90 || y < -130 || x > VW + 90 || y > VH + 90) return;
    const s = tr.s;
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.beginPath(); ctx.ellipse(x + 10 * s, y + 8 * s, 30 * s, 11 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(x - 4 * s, y - 16 * s, 8 * s, 20 * s);
    if (tr.pine) {
      const greens = ['#2e6b3e', '#35804a', '#3f9455'];
      for (let i = 0; i < 3; i++) {
        const w = (44 - i * 11) * s, top = y - (86 - i * 24) * s, bot = y - (30 - i * 22) * s;
        ctx.fillStyle = greens[i];
        ctx.beginPath(); ctx.moveTo(x - w, bot); ctx.lineTo(x, top); ctx.lineTo(x + w, bot); ctx.closePath(); ctx.fill();
      }
    } else {
      const base = tr.hue < 0.18 ? '#c97b3a' : tr.hue < 0.3 ? '#d9a84a' : '#4a9c52';
      const light = tr.hue < 0.18 ? '#e09a52' : tr.hue < 0.3 ? '#ecc46a' : '#63b96b';
      ctx.fillStyle = base;
      for (const [dx, dy, r] of [[-22, -34, 26], [22, -34, 26], [0, -56, 32], [0, -30, 30]]) {
        ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = light;
      ctx.beginPath(); ctx.arc(x - 10 * s, y - 52 * s, 20 * s, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 16 * s, y - 40 * s, 14 * s, 0, 6.29); ctx.fill();
    }
  }

  function drawLanternPost(G, l) {
    const x = l.x - G.cam.x, y = l.y - G.cam.y;
    if (x < -60 || y < -80 || x > VW + 60 || y > VH + 60) return;
    ctx.strokeStyle = '#5e4630'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 46); ctx.stroke();
    const flick = 0.85 + Math.sin(G.t * 6 + l.x) * 0.15;
    const glow = ctx.createRadialGradient(x, y - 54, 2, x, y - 54, 46 * flick);
    glow.addColorStop(0, 'rgba(255,205,110,0.55)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 54, 46 * flick, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffdf9e'; rr(x - 8, y - 64, 16, 20, 5); ctx.fill();
    ctx.fillStyle = '#8c5a2e'; rr(x - 10, y - 68, 20, 6, 3); ctx.fill();
  }

  /* ---------- actors ---------- */
  function drawPerson(x, y, opts) {
    const { cloak, scarf, face, bob, moving, name, isPlayer } = opts;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 20, 17, 7, 0, 0, 6.29); ctx.fill();
    const b = moving ? Math.abs(Math.sin(bob)) * 4 : Math.sin(bob * 0.4) * 1.2;
    const yy = y - b;
    // Boots stepping.
    ctx.fillStyle = '#4a3626';
    const step = moving ? Math.sin(bob) * 8 : 0;
    ctx.beginPath(); ctx.ellipse(x - 7 + face * step * 0.4, y + 17 - Math.max(0, step) * 0.3, 6, 4.5, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 7 - face * step * 0.4, y + 17 - Math.max(0, -step) * 0.3, 6, 4.5, 0, 0, 6.29); ctx.fill();
    // Cloak.
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(x - 15, yy + 18); ctx.quadraticCurveTo(x - 17, yy - 12, x - 9, yy - 24);
    ctx.lineTo(x + 9, yy - 24); ctx.quadraticCurveTo(x + 17, yy - 12, x + 15, yy + 18);
    ctx.quadraticCurveTo(x, yy + 24, x - 15, yy + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.ellipse(x - 6, yy - 6, 6, 15, 0.25, 0, 6.29); ctx.fill();
    // Belt + satchel.
    ctx.fillStyle = '#5e4630'; ctx.fillRect(x - 13, yy + 2, 26, 5);
    ctx.fillStyle = '#a97a4c'; rr(x + 8, yy + 6, 12, 13, 3); ctx.fill();
    // Hood & face.
    ctx.fillStyle = cloak;
    ctx.beginPath(); ctx.arc(x, yy - 32, 15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath(); ctx.arc(x + face * 3, yy - 30, 10.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a2c22';
    ctx.beginPath(); ctx.arc(x + face * 6 - 3.5, yy - 31, 1.7, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + face * 6 + 3.5, yy - 31, 1.7, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#a86a4a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(x + face * 5, yy - 26, 3.4, 0.25, Math.PI - 0.25); ctx.stroke();
    // Scarf, flowing behind.
    ctx.fillStyle = scarf;
    rr(x - 11, yy - 21, 22, 8, 4); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - face * 9, yy - 16);
    ctx.quadraticCurveTo(x - face * 24, yy - 10 + Math.sin(bob * 1.3) * 3, x - face * 26, yy + 4);
    ctx.lineTo(x - face * 14, yy + 2); ctx.closePath(); ctx.fill();
    if (isPlayer) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(x, yy - 52, 4, 0, 6.29); ctx.fill();
    }
    if (name) shadowText(name, x, yy - 58, 15, '#ffffff', 'center');
  }

  function drawCart(G) {
    const c = G.cart, x = c.x - G.cam.x, y = c.y - G.cam.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate(c.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(2, 26, 62, 18, 0, 0, 6.29); ctx.fill();
    // Wheels.
    for (const [wx, wy] of [[-34, -30], [-34, 30], [36, -30], [36, 30]]) {
      ctx.fillStyle = '#4a3626'; ctx.beginPath(); ctx.arc(wx, wy, 13, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(wx, wy, 8, 0, 6.29); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = c.wheel + i * 2.09;
        ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 11, wy + Math.sin(a) * 11);
      }
      ctx.stroke();
    }
    // Bed + cargo.
    ctx.fillStyle = '#9c6f42'; rr(-52, -30, 108, 60, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(80,52,26,0.8)'; ctx.lineWidth = 3; rr(-52, -30, 108, 60, 9); ctx.stroke();
    ctx.strokeStyle = 'rgba(80,52,26,0.45)'; ctx.lineWidth = 2;
    for (let px = -36; px < 52; px += 18) { ctx.beginPath(); ctx.moveTo(px, -28); ctx.lineTo(px, 28); ctx.stroke(); }
    ctx.fillStyle = '#c94f42'; rr(-46, -22, 30, 20, 5); ctx.fill();
    ctx.fillStyle = '#e8c85a'; ctx.beginPath(); ctx.arc(-30, 14, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7dc95e'; ctx.beginPath(); ctx.arc(-8, -16, 11, 0, 6.29); ctx.fill();
    // Canopy over the driver's bench.
    ctx.fillStyle = '#3f7d8c';
    ctx.beginPath(); ctx.ellipse(34, 0, 30, 36, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.ellipse(26, -12, 16, 20, 0.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,60,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(34, 0, 30, 36, 0, 0, 6.29); ctx.stroke();
    // Corner lanterns.
    for (const [lx, ly] of [[56, -28], [56, 28], [-52, -28], [-52, 28]]) {
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
      glow.addColorStop(0, 'rgba(255,205,110,0.6)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 34, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffdf9e'; ctx.beginPath(); ctx.arc(lx, ly, 6, 0, 6.29); ctx.fill();
    }
    ctx.restore();
    if (G.mode === 'cart')
      drawPerson(x + Math.cos(c.angle) * 30, y + Math.sin(c.angle) * 30 - 14,
        { cloak: '#2e7d6b', scarf: '#ffd166', face: Math.cos(c.angle) >= 0 ? 1 : -1, bob: G.t * 9, moving: Math.abs(c.speed) > 12, isPlayer: true });
  }

  function drawRowboat(G) {
    const b = G.boat, x = b.x - G.cam.x, y = b.y - G.cam.y;
    // Wake.
    if (Math.abs(b.speed) > 20) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.ellipse(x - Math.cos(b.angle) * i * 30, y - Math.sin(b.angle) * i * 30, 18 + i * 13, 8 + i * 6, b.angle, 0, 6.29);
        ctx.stroke();
      }
    }
    ctx.save(); ctx.translate(x, y + Math.sin(G.t * 1.8) * 2.5); ctx.rotate(b.angle);
    ctx.fillStyle = 'rgba(0,40,60,0.28)';
    ctx.beginPath(); ctx.ellipse(3, 13, 60, 21, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7d4a8c';
    ctx.beginPath();
    ctx.moveTo(-60, 0); ctx.quadraticCurveTo(-42, 27, 0, 29);
    ctx.quadraticCurveTo(46, 27, 64, -4); ctx.quadraticCurveTo(32, -15, 0, -15);
    ctx.quadraticCurveTo(-36, -15, -60, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8d9b8';
    ctx.beginPath(); ctx.ellipse(0, -2, 46, 12.5, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#a97a4c'; ctx.fillRect(-30, -9, 13, 15); ctx.fillRect(16, -9, 13, 15);
    // Lantern on the prow.
    const glow = ctx.createRadialGradient(58, -6, 2, 58, -6, 40);
    glow.addColorStop(0, 'rgba(255,205,110,0.65)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(58, -6, 40, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffdf9e'; ctx.beginPath(); ctx.arc(58, -6, 6.5, 0, 6.29); ctx.fill();
    // Oars.
    ctx.strokeStyle = '#7d5630'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const row = G.mode === 'boat' && Math.abs(b.speed) > 8 ? Math.sin(G.t * 4.2) * 0.5 : 0;
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(-4, s * 10); ctx.rotate(s * (0.9 + row));
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(44, 0); ctx.stroke();
      ctx.fillStyle = '#a97a4c'; ctx.beginPath(); ctx.ellipse(48, 0, 9, 4.5, 0, 0, 6.29); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    if (G.mode === 'boat')
      drawPerson(x - Math.cos(b.angle) * 6, y - Math.sin(b.angle) * 6 - 16,
        { cloak: '#2e7d6b', scarf: '#ffd166', face: Math.cos(b.angle) >= 0 ? 1 : -1, bob: G.t * 4, moving: false, isPlayer: true });
  }

  function drawShard(G, s) {
    if (s.taken) return;
    const x = s.x - G.cam.x, y = s.y - G.cam.y + Math.sin(G.t * 2.4 + s.x) * 7;
    if (x < -80 || y < -160 || x > VW + 80 || y > VH + 80) return;
    const beam = ctx.createLinearGradient(0, y - 150, 0, y + 30);
    beam.addColorStop(0, 'rgba(255,170,70,0)'); beam.addColorStop(1, 'rgba(255,170,70,0.4)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.lineTo(x + 20, y - 150); ctx.lineTo(x - 20, y - 150); ctx.closePath(); ctx.fill();
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 58);
    glow.addColorStop(0, 'rgba(255,190,90,0.75)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 58, 0, 6.29); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(G.t * 1.8 + s.x) * 0.35);
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(15, 0); ctx.lineTo(0, 26); ctx.lineTo(-15, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(15, 0); ctx.lineTo(0, 6); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, 6.29); ctx.fill();
    ctx.restore();
    shadowText('◆ Ember Shard', x, y - 44, 16, '#ffe2ae', 'center');
  }

  /* ---------- atmosphere ---------- */
  function drawAtmosphere(G) {
    // Cloud shadows drifting over the vale.
    ctx.fillStyle = 'rgba(40,70,60,0.13)';
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 733 + G.t * 26) % (EF.WORLD.w + 700)) - 350 - G.cam.x;
      const cy = ((i * 479) % EF.WORLD.h) - G.cam.y;
      ctx.beginPath(); ctx.ellipse(cx, cy, 230, 92, 0.3, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 130, cy + 34, 150, 66, 0.3, 0, 6.29); ctx.fill();
    }
    // Birds.
    ctx.strokeStyle = 'rgba(45,60,70,0.8)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 521 + G.t * (34 + i * 5)) % (VW + 240)) - 120;
      const by = 70 + i * 44 + Math.sin(G.t * 1.3 + i * 2) * 16;
      const flap = Math.sin(G.t * 9 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
      ctx.stroke();
    }
    // Fireflies / ember motes.
    for (let i = 0; i < 46; i++) {
      const fx = ((i * 337.7 + Math.sin(G.t * 0.7 + i) * 60) % VW + VW) % VW;
      const fy = ((i * 197.3 + Math.cos(G.t * 0.55 + i * 1.3) * 46) % VH + VH) % VH;
      const a = 0.25 + 0.55 * Math.abs(Math.sin(G.t * 1.6 + i * 2.1));
      ctx.fillStyle = `rgba(255,214,120,${a})`;
      ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, 6.29); ctx.fill();
    }
    // Day-cycle tint: G.clock is hours 0..24.
    const h = G.clock;
    let tint = null;
    if (h < 6 || h > 20) tint = 'rgba(18,26,66,0.42)';
    else if (h < 8) tint = `rgba(255,160,90,${0.20 * (8 - h) / 2})`;
    else if (h > 17.5) tint = `rgba(255,130,70,${0.24 * (h - 17.5) / 2.5})`;
    if (tint) { ctx.fillStyle = tint; ctx.fillRect(0, 0, VW, VH); }
    // Soft vignette.
    const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.52, VW / 2, VH / 2, VH * 0.98);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,25,18,0.28)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  }

  /* ---------- minimap & big map ---------- */
  function mapPoint(x, y, box) {
    return [box.x + x / EF.WORLD.w * box.w, box.y + y / EF.WORLD.h * box.h];
  }
  function drawMapInto(G, box, detailed) {
    const grad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
    grad.addColorStop(0, '#8fbf6e'); grad.addColorStop(1, '#6f9f58');
    ctx.fillStyle = grad; rr(box.x, box.y, box.w, box.h, 12); ctx.fill();
    ctx.save(); rr(box.x, box.y, box.w, box.h, 12); ctx.clip();
    // Fields.
    ctx.fillStyle = 'rgba(232,200,90,0.75)';
    for (const f of EF.FIELDS) {
      const [x, y] = mapPoint(f.x, f.y, box);
      ctx.fillRect(x, y, f.w / EF.WORLD.w * box.w, f.h / EF.WORLD.h * box.h);
    }
    // River + lake.
    ctx.strokeStyle = '#5aa8cc'; ctx.lineWidth = Math.max(3, box.w * 0.016); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = 0; y <= EF.WORLD.h; y += 90) {
      const [x, yy] = mapPoint(EF.riverX(y), y, box);
      y === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
    const [lx, ly] = mapPoint(EF.LAKE.x, EF.LAKE.y, box);
    ctx.fillStyle = '#6fc3dd';
    ctx.beginPath(); ctx.ellipse(lx, ly, EF.LAKE.rx / EF.WORLD.w * box.w, EF.LAKE.ry / EF.WORLD.h * box.h, 0, 0, 6.29); ctx.fill();
    // Roads.
    ctx.strokeStyle = '#ecd3a0'; ctx.lineWidth = Math.max(2.4, box.w * 0.011);
    for (const road of EF.ROADS) {
      ctx.beginPath();
      road.forEach(([wx, wy], i) => {
        const [x, y] = mapPoint(wx, wy, box);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
    }
    // Route: dotted line player -> waypoint (or objective).
    const target = G.waypoint || G.objective;
    if (target && G.quest < 4) {
      const [px, py] = mapPoint(G.player.x, G.player.y, box);
      const [tx, ty] = mapPoint(target.x, target.y, box);
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(60,45,10,0.55)'; ctx.lineWidth = detailed ? 7 : 5.6;
      ctx.setLineDash([0.1, detailed ? 15 : 11]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = '#ffdf5e'; ctx.lineWidth = detailed ? 5 : 4;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffdf5e';
      ctx.beginPath(); ctx.arc(tx, ty, detailed ? 9 : 6.5, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#8c6d1f'; ctx.lineWidth = 2.4; ctx.stroke();
      text('★', tx, ty + 1, detailed ? 15 : 11, '#7d5410', 'center');
    }
    // Shards.
    for (const s of G.shards) {
      if (s.taken) continue;
      const [x, y] = mapPoint(s.x, s.y, box);
      ctx.fillStyle = '#ff9a3c';
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
      const r = detailed ? 7 : 5; ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4); ctx.restore();
    }
    // Landmark icons + labels.
    for (const l of EF.LANDMARKS) {
      const [x, y] = mapPoint(l.x, l.y, box);
      ctx.fillStyle = 'rgba(24,38,28,0.85)';
      ctx.beginPath(); ctx.arc(x, y, detailed ? 15 : 11, 0, 6.29); ctx.fill();
      ctx.strokeStyle = l.color; ctx.lineWidth = 2.4; ctx.stroke();
      text(l.icon, x, y + 1, detailed ? 17 : 13, l.color, 'center');
      if (detailed) shadowText(l.name, x, y - 26, 19, '#ffffff', 'center');
    }
    // Vehicles.
    for (const [v, glyph] of [[G.cart, '▣'], [G.boat, '⛵']]) {
      const [x, y] = mapPoint(v.x, v.y, box);
      text(glyph, x, y, detailed ? 19 : 14, '#ffffff', 'center');
    }
    // Player arrow-dot.
    const [px, py] = mapPoint(G.player.x, G.player.y, box);
    const pulse = 1 + Math.sin(G.t * 4) * 0.18;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(px, py, (detailed ? 14 : 10) * pulse, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2e9e7d';
    ctx.beginPath(); ctx.arc(px, py, detailed ? 9 : 6.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(24,38,28,0.9)'; ctx.lineWidth = 3.4;
    rr(box.x, box.y, box.w, box.h, 12); ctx.stroke();
  }

  /* ---------- HUD ---------- */
  function panel(x, y, w, h, alpha) {
    ctx.fillStyle = `rgba(18,32,26,${alpha || 0.78})`;
    rr(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.55)'; ctx.lineWidth = 2; rr(x, y, w, h, 14); ctx.stroke();
  }

  function drawHUD(G) {
    // Quest tracker, top-left.
    const obj = G.objective;
    panel(18, 16, 470, 122);
    text('✦ THE LANTERN ROAD', 38, 40, 19, '#ffd98a');
    const dist = Math.round(Math.hypot(obj.x - G.player.x, obj.y - G.player.y) / 10);
    wrapText(obj.text, 38, 66, 432, 21, '#ffffff', 25);
    // Shard pips + distance.
    for (let i = 0; i < 5; i++) {
      ctx.save(); ctx.translate(46 + i * 26, 116); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = i < G.shardCount ? '#ff9a3c' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(-7, -7, 14, 14); ctx.restore();
    }
    if (G.quest < 4) text(`➤ ${dist} m`, 196, 116, 19, '#ffe2ae');
    text(G.mode === 'cart' ? 'Driving the lantern cart' : G.mode === 'boat' ? 'Sailing Mirror Lake' : 'On foot',
      470, 116, 17, '#bfe8d8', 'right');

    // Compass strip, top-centre.
    panel(512, 16, 256, 44, 0.88);
    const heading = G.heading; // radians, 0 = east
    const dirs = [['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4],
                  ['W', Math.PI], ['NW', -3 * Math.PI / 4], ['N', -Math.PI / 2], ['NE', -Math.PI / 4]];
    for (const [label, ang] of dirs) {
      let d = ang - heading;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) > 1.15) continue;
      const x = 640 + d / 1.15 * 112;
      text(label, x, 38, label.length > 1 ? 16 : 20, Math.abs(d) < 0.14 ? '#ffd166' : '#d8e8dc', 'center');
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(640, 54); ctx.lineTo(633, 64); ctx.lineTo(647, 64); ctx.closePath(); ctx.fill();

    // Clock + hearts + stamina, top-right.
    panel(1012, 16, 250, 96);
    const hh = Math.floor(G.clock), mm = Math.floor((G.clock - hh) * 60);
    text(`${hh < 6 || hh >= 19 ? '☾' : '☀'} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, 1032, 40, 22, '#ffffff');
    text(G.zone, 1242, 40, 16, '#ffd98a', 'right');
    for (let i = 0; i < 5; i++) text('♥', 1036 + i * 27, 70, 22, i < G.hearts ? '#ff6b8a' : 'rgba(255,255,255,0.3)');
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; rr(1032, 88, 210, 13, 6); ctx.fill();
    ctx.fillStyle = G.stamina > 0.25 ? '#7dd87d' : '#ffb84d';
    if (G.stamina > 0.01) { rr(1032, 88, 210 * clamp(G.stamina, 0, 1), 13, 6); ctx.fill(); }
    text('stamina', 1137, 94.5, 12, '#17301f', 'center');

    // Minimap, bottom-right, with caption.
    drawMapInto(G, EF.MINIMAP, false);
    panel(EF.MINIMAP.x, EF.MINIMAP.y - 34, EF.MINIMAP.w, 28, 0.85);
    text('VALE MAP', EF.MINIMAP.x + 12, EF.MINIMAP.y - 20, 15, '#ffd98a');
    text('F big map · click = waypoint', EF.MINIMAP.x + EF.MINIMAP.w - 10, EF.MINIMAP.y - 20, 13.5, '#e8f2e4', 'right');

    // Controls hint, bottom-left.
    panel(18, 652, 560, 52, 0.62);
    text('WASD move · Shift sprint · E talk / board · Click waypoint', 36, 670, 17, '#e8f2e4');
    text('F map · P pause · M mute · R restart', 36, 692, 17, '#bfe0cc');

    // Location banner.
    if (G.bannerT > 0) {
      const a = clamp(G.bannerT, 0, 1);
      ctx.globalAlpha = a;
      shadowText('✦ ' + G.banner + ' ✦', VW / 2, 170, 42, '#fff3d0', 'center');
      ctx.globalAlpha = 1;
    }
    // Toast.
    if (G.toastT > 0) {
      ctx.globalAlpha = clamp(G.toastT, 0, 1);
      panel(VW / 2 - 260, 612, 520, 42, 0.85);
      text(G.toastMsg, VW / 2, 633, 20, '#ffffff', 'center');
      ctx.globalAlpha = 1;
    }
    // Interact prompt.
    if (G.prompt && !G.dialogue) {
      const label = `[ E ]  ${G.prompt}`;
      ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
      const w = ctx.measureText(label).width + 44;
      panel(VW / 2 - w / 2, 556, w, 44, 0.88);
      text(label, VW / 2, 578, 21, '#ffe2ae', 'center');
    }
    // Dialogue box.
    if (G.dialogue) {
      panel(190, 520, 900, 132, 0.92);
      ctx.fillStyle = G.dialogue.cloak; ctx.beginPath(); ctx.arc(252, 586, 34, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(252, 580, 22, 0, 6.29); ctx.fill();
      ctx.fillStyle = G.dialogue.scarf; rr(230, 598, 44, 13, 6); ctx.fill();
      text(G.dialogue.name, 308, 552, 23, '#ffd98a');
      wrapText(G.dialogue.line, 308, 586, 740, 22, '#ffffff', 28);
      text('E ▸', 1052, 630, 19, '#bfe8d8', 'right');
    }
    // Edge arrow toward waypoint/objective when off-screen.
    const target = G.waypoint || (G.quest < 4 ? G.objective : null);
    if (target) {
      const sx = target.x - G.cam.x, sy = target.y - G.cam.y;
      if (sx < 30 || sy < 30 || sx > VW - 30 || sy > VH - 30) {
        const cx = VW / 2, cy = VH / 2;
        const ang = Math.atan2(sy - cy, sx - cx);
        const ex = clamp(sx, 56, VW - 56), ey = clamp(sy, 160, 596);
        ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
        ctx.fillStyle = '#ffdf5e';
        ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-14, -15); ctx.lineTo(-6, 0); ctx.lineTo(-14, 15); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#8c6d1f'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
        const d = Math.round(Math.hypot(target.x - G.player.x, target.y - G.player.y) / 10);
        shadowText(d + ' m', ex, ey + 34, 17, '#ffdf5e', 'center');
      } else if (G.waypoint) {
        // Waypoint flag in-world.
        ctx.strokeStyle = '#8c6d1f'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 52); ctx.stroke();
        ctx.fillStyle = '#ffdf5e';
        ctx.beginPath(); ctx.moveTo(sx, sy - 52); ctx.lineTo(sx + 34, sy - 42); ctx.lineTo(sx, sy - 32); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,223,94,0.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(sx, sy, 20 + Math.sin(G.t * 4) * 5, 8, 0, 0, 6.29); ctx.stroke();
      }
    }
  }

  function wrapText(str, x, y, maxW, size, color, lineH) {
    ctx.font = `700 ${size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    const words = str.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lineH; }
      else line = test;
    }
    if (line) ctx.fillText(line, x, yy);
    return yy;
  }

  /* ---------- overlays ---------- */
  function drawTitle(G) {
    // Live world behind a soft veil.
    ctx.fillStyle = 'rgba(16,34,30,0.42)'; ctx.fillRect(0, 0, VW, VH);
    panel(290, 96, 700, 520, 0.9);
    text('🏮', VW / 2, 168, 54, '#ffd166', 'center');
    shadowText('EMBERFALL VALE', VW / 2, 232, 58, '#fff3d0', 'center');
    text('— The Lantern Road —', VW / 2, 278, 27, '#ffd98a', 'center');
    wrapText('The Ember Shrine has gone dark. Roam the whole vale — on foot, by lantern cart, and by rowboat — gather the five Ember Shards, and light the Lantern Festival.',
      370, 330, 540, 21, '#e8f2e4', 29);
    const rows = [
      ['WASD / Arrows', 'walk the vale'], ['Shift', 'sprint (stamina)'],
      ['E', 'talk · board cart / boat · light shrine'], ['Click', 'pin a waypoint (route on minimap)'],
      ['F', 'big map'], ['P pause · M mute · R restart', ''],
    ];
    rows.forEach(([k, v], i) => {
      text(k, 440, 420 + i * 30, 19, '#ffd98a', 'right');
      text(v, 460, 420 + i * 30, 19, '#ffffff');
    });
    const pulse = 0.75 + Math.sin(G.t * 3.4) * 0.25;
    ctx.globalAlpha = pulse;
    text('▶  Click or press Enter to begin', VW / 2, 588, 25, '#ffdf5e', 'center');
    ctx.globalAlpha = 1;
  }

  function drawFestival(G) {
    ctx.fillStyle = 'rgba(20,24,52,0.45)'; ctx.fillRect(0, 0, VW, VH);
    // Fireworks.
    for (let i = 0; i < 7; i++) {
      const fx = 140 + (i * 173) % 1020, fy = 90 + (i * 97) % 240;
      const phase = (G.t * 0.55 + i * 0.37) % 1;
      const r = phase * 86;
      ctx.globalAlpha = 1 - phase;
      ctx.strokeStyle = ['#ffd166', '#ff8fab', '#7dd8c9', '#c3a6ff'][i % 4];
      ctx.lineWidth = 3.4;
      for (let s = 0; s < 12; s++) {
        const a = s / 12 * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(fx + Math.cos(a) * r * 0.55, fy + Math.sin(a) * r * 0.55);
        ctx.lineTo(fx + Math.cos(a) * r, fy + Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    panel(330, 196, 620, 350, 0.92);
    text('🏮', VW / 2, 252, 46, '#ffd166', 'center');
    shadowText('THE LANTERN FESTIVAL IS LIT!', VW / 2, 306, 36, '#fff3d0', 'center');
    const mins = Math.floor(G.elapsed / 60), secs = Math.floor(G.elapsed % 60);
    const lines = [
      `◆ Ember Shards gathered: ${G.shardCount} / 5`,
      `⏱ Journey time: ${mins}:${String(secs).padStart(2, '0')}`,
      `🛤 Distance travelled: ${(G.distance / 1000).toFixed(1)} km`,
      `🗺 Landmarks visited: ${G.visited.size} / ${EF.LANDMARKS.length}`,
    ];
    lines.forEach((l, i) => text(l, VW / 2, 362 + i * 38, 23, '#e8f2e4', 'center'));
    text('Press R to roam the vale again', VW / 2, 522, 20, '#ffdf5e', 'center');
  }

  /* ---------- frame ---------- */
  EF.render = function (G, canvas) {
    ctx = canvas.getContext('2d');
    drawGround(G);
    drawWater(G);
    drawRoads(G);
    drawBridge(G);
    drawMountains(G);
    drawHarbor(G);
    drawObservatory(G);
    drawWindmill(G);
    drawShrine(G);
    for (const h of EF.HOUSES) drawHouse(G, h);
    for (const s of EF.STALLS) drawStall(G, s);
    for (const r of EF.ROCKS) {
      const x = r.x - G.cam.x, y = r.y - G.cam.y;
      if (x < -60 || y < -60 || x > VW + 60 || y > VH + 60) continue;
      ctx.fillStyle = '#9aa39c';
      ctx.beginPath(); ctx.ellipse(x, y, 20 * r.s, 14 * r.s, r.rot, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#b8c0b6';
      ctx.beginPath(); ctx.ellipse(x - 5 * r.s, y - 5 * r.s, 12 * r.s, 8 * r.s, r.rot, 0, 6.29); ctx.fill();
    }
    for (const l of EF.LANTERNS) drawLanternPost(G, l);
    for (const s of G.shards) drawShard(G, s);
    // Actors sorted by y so nearer figures overlap farther ones.
    const actors = [];
    for (const n of G.npcs) actors.push({ y: n.y, draw: () => drawPerson(n.x - G.cam.x, n.y - G.cam.y,
      { cloak: n.cloak, scarf: n.scarf, face: n.face, bob: n.bob, moving: n.moving, name: n.name }) });
    actors.push({ y: G.cart.y, draw: () => drawCart(G) });
    actors.push({ y: G.boat.y, draw: () => drawRowboat(G) });
    if (G.mode === 'foot') actors.push({ y: G.player.y, draw: () => drawPerson(
      G.player.x - G.cam.x, G.player.y - G.cam.y,
      { cloak: '#2e7d6b', scarf: '#ffd166', face: G.player.face, bob: G.player.bob, moving: G.player.moving, name: 'You', isPlayer: true }) });
    // Trees interleave by y as well.
    for (const tr of EF.TREES) {
      const sx = tr.x - G.cam.x, sy = tr.y - G.cam.y;
      if (sx < -90 || sy < -130 || sx > VW + 90 || sy > VH + 90) continue;
      actors.push({ y: tr.y, draw: () => drawTree(G, tr) });
    }
    actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());

    drawAtmosphere(G);

    if (G.screen === 'title') { drawTitle(G); return; }
    drawHUD(G);
    if (G.bigMap) {
      ctx.fillStyle = 'rgba(12,26,20,0.72)'; ctx.fillRect(0, 0, VW, VH);
      shadowText('🗺  EMBERFALL VALE', VW / 2, 52, 34, '#fff3d0', 'center');
      drawMapInto(G, { x: 150, y: 84, w: 980, h: 556 }, true);
      text('F or Esc to close · the dotted gold line is your route', VW / 2, 678, 20, '#e8f2e4', 'center');
    }
    if (G.paused) {
      ctx.fillStyle = 'rgba(12,26,20,0.55)'; ctx.fillRect(0, 0, VW, VH);
      shadowText('⏸ PAUSED', VW / 2, 320, 54, '#fff3d0', 'center');
      text('Press P to keep roaming', VW / 2, 382, 24, '#e8f2e4', 'center');
    }
    if (G.screen === 'festival') drawFestival(G);
  };
})(window.EF);
