'use strict';
/* Emberfall Vale — keyboard & mouse input. */
window.EF = window.EF || {};
(function (EF) {
  EF.keys = {};
  EF.attachInput = function (G, canvas) {
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      EF.keys[k] = true;
      EF.audio.start();
      if (G.screen === 'title' && (k === 'enter' || k === ' ')) { G.startGame(); return; }
      if (k === 'e') G.interact();
      else if (k === 'm') G.toast(EF.audio.toggleMute() ? 'Sound muted (M)' : 'Sound on (M)');
      else if (k === 'p' || k === 'escape') { if (G.screen === 'play') G.paused = !G.paused; }
      else if (k === 'r') G.restart();
      else if (k === 'f') G.bigMap = !G.bigMap;
    });
    window.addEventListener('keyup', e => { EF.keys[e.key.toLowerCase()] = false; });

    canvas.addEventListener('pointerdown', e => {
      EF.audio.start();
      const rect = canvas.getBoundingClientRect();
      // Canvas is letterboxed by object-fit; map through the same fit.
      const scale = Math.min(rect.width / 1280, rect.height / 720);
      const ox = rect.left + (rect.width - 1280 * scale) / 2;
      const oy = rect.top + (rect.height - 720 * scale) / 2;
      const sx = (e.clientX - ox) / scale, sy = (e.clientY - oy) / scale;
      if (sx < 0 || sy < 0 || sx > 1280 || sy > 720) return;
      if (G.screen === 'title') { G.startGame(); return; }
      if (G.screen !== 'play' || G.paused) return;
      // Clicking the minimap pins a waypoint in world space too.
      const mm = EF.MINIMAP;
      if (sx >= mm.x && sx <= mm.x + mm.w && sy >= mm.y && sy <= mm.y + mm.h) {
        G.setWaypoint((sx - mm.x) / mm.w * EF.WORLD.w, (sy - mm.y) / mm.h * EF.WORLD.h);
        return;
      }
      G.setWaypoint(G.cam.x + sx, G.cam.y + sy);
    });
  };
  EF.axis = function () {
    const k = EF.keys;
    let x = 0, y = 0;
    if (k['a'] || k['arrowleft']) x -= 1;
    if (k['d'] || k['arrowright']) x += 1;
    if (k['w'] || k['arrowup']) y -= 1;
    if (k['s'] || k['arrowdown']) y += 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y, sprint: !!(k['shift']) };
  };
})(window.EF);
