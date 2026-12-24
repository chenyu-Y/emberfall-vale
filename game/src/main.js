'use strict';
/* Emberfall Vale — game state, update loop, vehicles, quest flow,
   autopilot demo (?auto=1), staged screenshots (?shot=1..4), self-test (?test=1). */
(function (EF) {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(location.search);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const G = {
    screen: 'title', paused: false, bigMap: false,
    t: 0, clock: 9.6, elapsed: 0, distance: 0,
    quest: 0, shardCount: 0, shrineLit: false,
    mode: 'foot', hearts: 5, stamina: 1,
    cam: { x: 0, y: 0 }, heading: -Math.PI / 2,
    waypoint: null, dialogue: null, prompt: null,
    banner: '', bannerT: 0, toastMsg: '', toastT: 0,
    zone: 'Lantern Market', visited: new Set(['Lantern Market']),
    objective: null, inputOverride: null, auto: null, shot: 0,
  };
  window.__game = { x: 0, y: 0, quest: 0, shards: 0, mode: 'foot', screen: 'title' };
  window.__done = false;

  function reset() {
    G.screen = 'title'; G.paused = false; G.bigMap = false;
    G.t = 0; G.clock = 9.6; G.elapsed = 0; G.distance = 0;
    G.quest = 0; G.shardCount = 0; G.shrineLit = false;
    G.mode = 'foot'; G.hearts = 5; G.stamina = 1;
    G.waypoint = null; G.dialogue = null; G.prompt = null;
    G.banner = ''; G.bannerT = 0; G.toastMsg = ''; G.toastT = 0;
    G.zone = 'Lantern Market'; G.visited = new Set(['Lantern Market']);
    G.player = { x: 760, y: 1880, vx: 0, vy: 0, face: 1, bob: 0, moving: false };
    G.cart = { x: 968, y: 1846, angle: 0.35, speed: 0, wheel: 0 };
    G.boat = { x: 2640, y: 1900, angle: 2.6, speed: 0 };
    G.shards = EF.SHARDS.map(s => ({ ...s, taken: false }));
    G.npcs = EF.NPCS.map(n => ({ ...n, tx: n.x, ty: n.y, wait: Math.random() * 2, face: 1, bob: Math.random() * 6, moving: false }));
    G.objective = EF.objective(G);
    G.auto = null; G.inputOverride = null;
    updateCamera(1);
    syncHooks();
  }

  function syncHooks() {
    window.__game = {
      x: Math.round(G.player.x), y: Math.round(G.player.y),
      quest: G.quest, shards: G.shardCount, mode: G.mode,
      screen: G.screen, zone: G.zone, shrineLit: G.shrineLit,
      dialogue: G.dialogue ? G.dialogue.name : null, prompt: G.prompt,
    };
    window.__done = G.quest >= 4;
  }

  G.toast = function (msg) { G.toastMsg = msg; G.toastT = 2.6; };
  G.setWaypoint = function (x, y) {
    G.waypoint = { x: clamp(x, 60, EF.WORLD.w - 60), y: clamp(y, 60, EF.WORLD.h - 60) };
    EF.audio.blip();
    G.toast('Waypoint pinned — follow the gold route');
  };
  G.startGame = function () {
    if (G.screen !== 'title') return;
    G.screen = 'play';
    G.banner = 'Lantern Market'; G.bannerT = 2.4;
    EF.audio.start(); EF.audio.chime();
    syncHooks();
  };
  G.restart = function () {
    const wasAuto = !!G.auto;
    reset();
    if (wasAuto) { G.screen = 'play'; startAutopilot(); }
    syncHooks();
  };

  function updateCamera(snap) {
    const tx = clamp(G.player.x - 640, 0, EF.WORLD.w - 1280);
    const ty = clamp(G.player.y - 360, 0, EF.WORLD.h - 720);
    if (snap) { G.cam.x = tx; G.cam.y = ty; }
    else {
      G.cam.x += (tx - G.cam.x) * 0.12;
      G.cam.y += (ty - G.cam.y) * 0.12;
    }
  }

  function tryMove(ent, dx, dy, r, mode) {
    let moved = 0;
    if (!EF.blocked(ent.x + dx, ent.y, r, mode)) { ent.x += dx; moved += Math.abs(dx); }
    if (!EF.blocked(ent.x, ent.y + dy, r, mode)) { ent.y += dy; moved += Math.abs(dy); }
    return moved;
  }

  function say(npc, lines, onEnd) {
    G.dialogue = { name: npc.name, cloak: npc.cloak, scarf: npc.scarf, line: lines[0], queue: lines.slice(1), onEnd: onEnd || null };
    EF.audio.blip();
  }

  /* ---------- interaction ---------- */
  function nearestInteract() {
    const p = G.player;
    if (G.mode === 'cart') return { kind: 'dismount-cart', label: 'Hop off the lantern cart' };
    if (G.mode === 'boat') return { kind: 'dismount-boat', label: 'Step ashore' };
    const shrine = EF.landmark('shrine');
    if (G.quest === 2 && Math.hypot(shrine.x - p.x, shrine.y - p.y) < 235)
      return { kind: 'shrine', label: 'Light the Ember Shrine with 5 shards' };
    const mira = G.npcs[0];
    if ((G.quest === 0 || G.quest === 3) && Math.hypot(mira.x - p.x, mira.y - p.y) < 135)
      return { kind: 'npc', npc: mira, label: `Talk to ${mira.name}` };
    let best = null, bd = 92;
    for (const n of G.npcs) {
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bd) { bd = d; best = { kind: 'npc', npc: n, label: `Talk to ${n.name}` }; }
    }
    if (best) return best;
    if (Math.hypot(G.cart.x - p.x, G.cart.y - p.y) < 100)
      return { kind: 'board-cart', label: 'Drive the lantern cart' };
    if (Math.hypot(G.boat.x - p.x, G.boat.y - p.y) < 150)
      return { kind: 'board-boat', label: 'Cast off in the rowboat' };
    if (Math.hypot(shrine.x - p.x, shrine.y - p.y) < 235)
      return { kind: 'shrine-look', label: G.shrineLit ? 'Warm your hands at the brazier' : 'Examine the cold brazier' };
    return null;
  }

  G.interact = function () {
    if (G.screen !== 'play' || G.paused) return;
    if (G.dialogue) {
      if (G.dialogue.queue.length) { G.dialogue.line = G.dialogue.queue.shift(); EF.audio.blip(); }
      else {
        const cb = G.dialogue.onEnd;
        G.dialogue = null;
        if (cb) cb();
      }
      syncHooks();
      return;
    }
    const it = nearestInteract();
    if (!it) return;
    const p = G.player;
    switch (it.kind) {
      case 'board-cart':
        G.mode = 'cart'; p.x = G.cart.x; p.y = G.cart.y;
        G.toast('Driving! W/S throttle · A/D steer · E hop off');
        EF.audio.rumble(); break;
      case 'dismount-cart': {
        G.mode = 'foot'; G.cart.speed = 0;
        for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
          const nx = G.cart.x + Math.cos(G.cart.angle + a) * 62;
          const ny = G.cart.y + Math.sin(G.cart.angle + a) * 62;
          if (!EF.blocked(nx, ny, 16, 'foot')) { p.x = nx; p.y = ny; break; }
        }
        break;
      }
      case 'board-boat':
        G.mode = 'boat'; p.x = G.boat.x; p.y = G.boat.y;
        G.toast('Sailing! W/S row · A/D steer · E step ashore');
        EF.audio.splash(); break;
      case 'dismount-boat': {
        const spot = findLand(G.boat.x, G.boat.y);
        if (spot) { G.mode = 'foot'; G.boat.speed = 0; p.x = spot.x; p.y = spot.y; EF.audio.splash(); }
        else G.toast('Too far from shore — row closer to a dock');
        break;
      }
      case 'shrine':
        G.shrineLit = true; G.quest = 3;
        EF.audio.fanfare();
        G.banner = 'The Ember Shrine is lit!'; G.bannerT = 3;
        G.toast('The vale glows again — return to Elder Mira');
        break;
      case 'shrine-look':
        G.toast(G.shrineLit ? 'Warm and bright. The festival is coming!' :
          `The brazier is cold. It needs 5 Ember Shards (you have ${G.shardCount}).`);
        break;
      case 'npc': {
        const n = it.npc;
        n.face = p.x >= n.x ? 1 : -1;
        if (n.name === 'Elder Mira' && G.quest === 0) {
          G.quest = G.shardCount >= 5 ? 2 : 1;
          say(n, n.lines);
        } else if (n.name === 'Elder Mira' && G.quest === 3) {
          say(n, ['You did it! Look — every lantern in the vale is answering the shrine!',
                  'Welcome home, shard-bearer. The Lantern Festival begins!'], () => {
            G.quest = 4; G.screen = 'festival'; EF.audio.fanfare();
          });
        } else if (n.name === 'Elder Mira' && G.quest === 1) {
          say(n, [`${G.shardCount} of 5 shards, dear. The minimap diamonds show the rest.`]);
        } else if (n.name === 'Elder Mira' && G.quest === 2) {
          say(n, ['All five! Now climb to the Ember Shrine, north-east, and light the brazier.']);
        } else say(n, n.lines);
        break;
      }
    }
    G.objective = EF.objective(G);
    syncHooks();
  };

  function findLand(x, y) {
    for (let r = 50; r <= 320; r += 26)
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2;
        const nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
        if (!EF.inWater(nx, ny) && !EF.blocked(nx, ny, 16, 'foot')) return { x: nx, y: ny };
      }
    return null;
  }

  /* ---------- update ---------- */
  let stepTimer = 0, rumbleTimer = 0;
  function update(dt) {
    G.t += dt;
    if (G.screen === 'title' || G.screen === 'festival') {
      updateNPCs(dt);
      return;
    }
    if (G.paused) return;
    G.elapsed += dt;
    G.clock = (G.clock + dt / 110) % 24; // a full day in ~44 minutes
    if (G.bannerT > 0) G.bannerT -= dt;
    if (G.toastT > 0) G.toastT -= dt;

    const axis = G.inputOverride || EF.axis();
    const p = G.player;
    const beforeX = p.x, beforeY = p.y;

    if (G.dialogue) {
      p.moving = false;
    } else if (G.mode === 'foot') {
      const wantSprint = axis.sprint && (axis.x || axis.y) && G.stamina > 0.02;
      const speed = wantSprint ? 372 : 238;
      if (wantSprint) G.stamina = Math.max(0, G.stamina - dt * 0.24);
      else G.stamina = Math.min(1, G.stamina + dt * 0.16);
      const tx = axis.x * speed, ty = axis.y * speed;
      p.vx += (tx - p.vx) * Math.min(1, dt * 10);
      p.vy += (ty - p.vy) * Math.min(1, dt * 10);
      tryMove(p, p.vx * dt, p.vy * dt, 16, 'foot');
      p.moving = Math.hypot(p.vx, p.vy) > 26;
      if (p.moving) {
        p.bob += dt * (wantSprint ? 15 : 10.5);
        if (Math.abs(p.vx) > 14) p.face = p.vx > 0 ? 1 : -1;
        G.heading = Math.atan2(p.vy, p.vx);
        stepTimer -= dt;
        if (stepTimer <= 0) { stepTimer = wantSprint ? 0.24 : 0.36; EF.audio.step(); }
      }
    } else {
      // Vehicles: W/S throttle, A/D steer, momentum + friction.
      const v = G.mode === 'cart' ? G.cart : G.boat;
      const maxF = G.mode === 'cart' ? 452 : 308;
      const accel = G.mode === 'cart' ? 300 : 196;
      if (axis.y < 0) v.speed += accel * dt;
      else if (axis.y > 0) v.speed -= accel * 0.85 * dt;
      v.speed -= v.speed * (G.mode === 'cart' ? 0.55 : 0.8) * dt;
      v.speed = clamp(v.speed, -maxF * 0.34, maxF);
      if (Math.abs(v.speed) > 4)
        v.angle += axis.x * 1.85 * dt * clamp(Math.abs(v.speed) / 190, 0, 1) * Math.sign(v.speed);
      const dx = Math.cos(v.angle) * v.speed * dt;
      const dy = Math.sin(v.angle) * v.speed * dt;
      const moved = tryMove(v, dx, dy, G.mode === 'cart' ? 30 : 26, G.mode);
      if (moved < Math.hypot(dx, dy) * 0.35 && Math.abs(v.speed) > 60) v.speed *= 0.45; // bump
      if (G.mode === 'cart') v.wheel += v.speed * dt / 13;
      p.x = v.x; p.y = v.y;
      p.moving = Math.abs(v.speed) > 14;
      p.face = Math.cos(v.angle) >= 0 ? 1 : -1;
      G.heading = v.angle;
      G.stamina = Math.min(1, G.stamina + dt * 0.2);
      rumbleTimer -= dt;
      if (Math.abs(v.speed) > 40 && rumbleTimer <= 0) {
        rumbleTimer = 0.26;
        if (G.mode === 'cart') EF.audio.rumble(); else EF.audio.splash();
      }
    }

    G.distance += Math.hypot(p.x - beforeX, p.y - beforeY);

    // Waypoint reached?
    if (G.waypoint && Math.hypot(G.waypoint.x - p.x, G.waypoint.y - p.y) < 44) {
      G.waypoint = null;
      G.toast('Waypoint reached');
      EF.audio.chime();
    }

    // Shard pickup.
    for (const s of G.shards) {
      if (!s.taken && Math.hypot(s.x - p.x, s.y - p.y) < 46) {
        s.taken = true; G.shardCount++;
        EF.audio.chime();
        G.toast(`◆ Ember Shard gathered (${G.shardCount}/5) — ${s.place}`);
        if (G.quest === 1 && G.shardCount >= 5) {
          G.quest = 2;
          G.banner = 'All 5 shards! To the Ember Shrine'; G.bannerT = 3;
        }
      }
    }

    // Zone banner + visited landmarks.
    const zone = EF.zoneAt(p.x, p.y);
    if (zone !== G.zone) {
      G.zone = zone;
      if (zone !== 'The Lantern Road') {
        G.banner = zone; G.bannerT = 2.6;
        G.visited.add(zone);
      }
    }

    updateNPCs(dt);
    const it = G.dialogue ? null : nearestInteract();
    G.prompt = it ? it.label : null;
    G.objective = EF.objective(G);
    updateCamera(0);
    EF.audio.ambient(dt, G.clock > 6 && G.clock < 19);
    syncHooks();
  }

  function updateNPCs(dt) {
    for (const n of G.npcs) {
      if (G.dialogue && G.dialogue.name === n.name) { n.moving = false; continue; }
      const dx = n.tx - n.x, dy = n.ty - n.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) {
        n.moving = false;
        n.wait -= dt;
        if (n.wait <= 0) {
          n.wait = 1.5 + Math.random() * 3;
          const a = Math.random() * Math.PI * 2, r = Math.random() * n.r;
          n.tx = n.home[0] + Math.cos(a) * r;
          n.ty = n.home[1] + Math.sin(a) * r;
          if (EF.blocked(n.tx, n.ty, 14, 'foot')) { n.tx = n.home[0]; n.ty = n.home[1]; }
        }
      } else {
        const sp = 52;
        tryMove(n, dx / d * sp * dt, dy / d * sp * dt, 14, 'foot');
        n.moving = true;
        n.bob += dt * 8;
        if (Math.abs(dx) > 4) n.face = dx > 0 ? 1 : -1;
      }
    }
  }

  /* ---------- autopilot demo (?auto=1) ---------- */
  function startAutopilot() {
    const route = [
      [700, 1805, 'talk'],                                   // Elder Mira
      [760, 1500], [900, 1200], [1110, 990], [1245, 800],    // windmill shard
      [1110, 990], [860, 650], [640, 560],                   // observatory shard
      [860, 650], [1110, 990], [1260, 640], [1420, 350],     // pinewood shard
      [1260, 640], [1400, 1050], [1760, 1360], [1985, 1255], // bridge shard
      [1760, 1360], [2030, 1440], [1985, 1700], [2050, 2020],
      [2450, 2140], [2830, 2215],                            // harbor shard
      [2920, 2080], [3060, 1600], [3000, 1050], [2820, 672, 'shrine'],
      [3000, 1050], [3060, 1600], [2920, 2080], [2450, 2140],
      [2050, 2020], [1985, 1700], [2030, 1440], [1760, 1360],
      [1400, 1050], [1110, 990], [900, 1200], [760, 1500], [700, 1805, 'talk'],
    ];
    G.auto = { route, i: 0, actTimer: 0, stuckT: 0, lastX: G.player.x, lastY: G.player.y, nudgeT: 0 };
  }

  // A* over a 50px grid of the collision map, so the demo can thread
  // forests, stalls and shorelines instead of steering blindly.
  function findPath(sx, sy, tx, ty) {
    const CELL = 50, GW = Math.ceil(EF.WORLD.w / CELL), GH = Math.ceil(EF.WORLD.h / CELL);
    const free = (gx, gy) => gx >= 0 && gy >= 0 && gx < GW && gy < GH &&
      !EF.blocked(gx * CELL + CELL / 2, gy * CELL + CELL / 2, 16, 'foot');
    const snap = (x, y) => {
      let gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
      if (free(gx, gy)) return [gx, gy];
      for (let r = 1; r < 12; r++)
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++)
            if (free(gx + dx, gy + dy)) return [gx + dx, gy + dy];
      return [gx, gy];
    };
    const [sgx, sgy] = snap(sx, sy), [tgx, tgy] = snap(tx, ty);
    const key = (gx, gy) => gy * GW + gx;
    const open = [{ gx: sgx, gy: sgy, g: 0, f: 0, parent: null }];
    const seen = new Map([[key(sgx, sgy), open[0]]]);
    const dirs = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.41],[1,-1,1.41],[-1,1,1.41],[-1,-1,1.41]];
    let goal = null, guard = 0;
    while (open.length && guard++ < 20000) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur.gx === tgx && cur.gy === tgy) { goal = cur; break; }
      for (const [dx, dy, cost] of dirs) {
        const nx = cur.gx + dx, ny = cur.gy + dy;
        if (!free(nx, ny)) continue;
        if (dx && dy && (!free(cur.gx + dx, cur.gy) || !free(cur.gx, cur.gy + dy))) continue;
        const g = cur.g + cost;
        const prev = seen.get(key(nx, ny));
        if (prev && prev.g <= g) continue;
        const node = { gx: nx, gy: ny, g, f: g + Math.hypot(tgx - nx, tgy - ny), parent: cur };
        seen.set(key(nx, ny), node);
        open.push(node);
      }
    }
    if (!goal) return [];
    const pts = [];
    for (let n = goal; n; n = n.parent) pts.push([n.gx * CELL + CELL / 2, n.gy * CELL + CELL / 2]);
    pts.reverse();
    return pts;
  }
  function driveAutopilot(dt) {
    const A = G.auto;
    if (!A || G.screen !== 'play') { G.inputOverride = null; return; }
    const p = G.player;
    if (A.i >= A.route.length) { G.inputOverride = { x: 0, y: 0, sprint: false }; return; }
    const [tx, ty, act] = A.route[A.i];
    if (A.forTarget !== A.i) {
      A.forTarget = A.i;
      A.path = findPath(p.x, p.y, tx, ty);
      A.pathI = 0;
    }
    while (A.pathI < A.path.length &&
           Math.hypot(A.path[A.pathI][0] - p.x, A.path[A.pathI][1] - p.y) < 56) A.pathI++;
    // Look ahead along the path while the way is clear.
    let steer = A.pathI < A.path.length ? A.path[A.pathI] : [tx, ty];
    for (let j = Math.min(A.pathI + 3, A.path.length - 1); j > A.pathI; j--) {
      const [lx, ly] = A.path[j];
      let clear = true;
      for (let t = 0.25; t < 1; t += 0.25)
        if (EF.blocked(p.x + (lx - p.x) * t, p.y + (ly - p.y) * t, 16, 'foot')) { clear = false; break; }
      if (clear) { steer = A.path[j]; break; }
    }
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 34 || (d < 84 && EF.blocked(tx, ty, 16, 'foot')) || (act === 'talk' && d < (A.actRadius || 72)) || (act === 'shrine' && d < 58)) {
      if (act) {
        A.actTimer -= dt;
        G.inputOverride = { x: 0, y: 0, sprint: false };
        if (A.actTimer <= 0) {
          A.actTimer = 0.45;
          const wasDialogue = !!G.dialogue;
          G.interact();
          if (!wasDialogue && !G.dialogue) {
            if (act === 'shrine' && !G.shrineLit) A.forTarget = -1; // get closer, retry
            else A.i++;
          } else if (wasDialogue && !G.dialogue) {
            if (act === 'talk' && G.quest === 0) { A.actRadius = 38; A.forTarget = -1; }
            else { A.actRadius = 72; A.i++; }
          }
        }
        return;
      }
      A.i++;
      return;
    }
    // Stuck? Sidestep for a moment.
    A.stuckT += dt;
    if (A.stuckT > 1.6) {
      if (Math.hypot(p.x - A.lastX, p.y - A.lastY) < 26) { A.nudgeT = 0.7; A.forTarget = -1; }
      A.stuckT = 0; A.lastX = p.x; A.lastY = p.y;
    }
    let ang = Math.atan2(steer[1] - p.y, steer[0] - p.x);
    if (A.nudgeT > 0) { A.nudgeT -= dt; ang += 1.15; }
    for (const off of [0, 0.85, -0.85, 1.55, -1.55, 2.3, -2.3]) {
      const a = ang + off;
      if (!EF.blocked(p.x + Math.cos(a) * 44, p.y + Math.sin(a) * 44, 16, 'foot')) { ang = a; break; }
    }
    G.inputOverride = {
      x: Math.cos(ang), y: Math.sin(ang),
      sprint: false,
    };
  }

  /* ---------- staged screenshots (?shot=1..4) ---------- */
  function stageShot(n) {
    G.shot = n;
    G.screen = 'play';
    G.t = 14 + n * 3.7;
    const p = G.player;
    const take = ids => G.shards.forEach(s => { if (ids.includes(s.id)) { s.taken = true; G.shardCount++; } });
    if (n === 1) {
      G.clock = 10.2; G.quest = 1; take(['observatory', 'forest']);
      p.x = 742; p.y = 1852; p.face = 1; G.heading = -0.9;
      G.banner = 'Lantern Market'; G.bannerT = 2.4; G.zone = 'Lantern Market';
      G.cart.x = 968; G.cart.y = 1846; G.cart.angle = 0.35;
    } else if (n === 2) {
      G.clock = 11.1; G.quest = 1; take(['observatory']);
      G.mode = 'cart';
      G.cart.x = 1000; G.cart.y = 1048;
      G.cart.angle = Math.atan2(880 - 1048, 1120 - 1000);
      G.cart.speed = 380; G.cart.wheel = 2.2;
      p.x = G.cart.x; p.y = G.cart.y; G.heading = G.cart.angle;
      G.banner = ''; G.bannerT = 0; G.zone = 'Windmill Hill';
      G.waypoint = { x: 1245, y: 800 };
    } else if (n === 3) {
      G.clock = 15.4; G.quest = 1; take(['observatory', 'windmill', 'forest']);
      G.mode = 'boat';
      G.boat.x = 2478; G.boat.y = 1758; G.boat.angle = 0.52; G.boat.speed = 210;
      p.x = G.boat.x; p.y = G.boat.y; G.heading = G.boat.angle;
      G.banner = 'Mist Harbor'; G.bannerT = 2.4; G.zone = 'Mist Harbor';
    } else if (n === 4) {
      G.clock = 18.15; G.quest = 3; take(['observatory', 'windmill', 'forest', 'bridge', 'harbor']);
      G.shrineLit = true;
      p.x = 2820; p.y = 655; p.face = 1; G.heading = -Math.PI / 2;
      G.banner = ''; G.bannerT = 0; G.zone = 'Ember Shrine';
      const pip = G.npcs.find(x => x.name === 'Pip');
      pip.x = 2936; pip.y = 692; pip.face = 1;
    }
    G.elapsed = 754; G.distance = 68400;
    G.objective = EF.objective(G);
    const it = nearestInteract();
    G.prompt = it && G.mode === 'foot' ? it.label : null;
    updateCamera(1);
    syncHooks();
  }

  /* ---------- headless self-test (?test=1) ---------- */
  function runTest() {
    const pass = [], fail = [];
    const check = (name, cond) => (cond ? pass : fail).push(name);
    const steps = (n, axis) => {
      G.inputOverride = axis;
      for (let i = 0; i < n; i++) update(1 / 60);
      G.inputOverride = null;
    };
    try {
      reset(); G.startGame();
      check('start: title -> play', G.screen === 'play');
      // Walk east along the Lantern Road.
      G.player.x = 1000; G.player.y = 1660; G.player.vx = G.player.vy = 0;
      const x0 = G.player.x;
      steps(70, { x: 1, y: 0, sprint: false });
      check('walk: player moves east', G.player.x > x0 + 120);
      // Sprint drains stamina and is faster.
      G.player.x = 1010; G.player.y = 1980; G.player.vx = G.player.vy = 0;
      G.stamina = 1;
      steps(60, { x: 0, y: -1, sprint: true });
      check('sprint: stamina drains', G.stamina < 0.85);
      check('sprint: covers ground', G.player.y < 1980 - 200);
      // Water blocks on foot.
      G.player.x = EF.riverX(1000) - 130; G.player.y = 1000; G.player.vx = G.player.vy = 0;
      steps(150, { x: 1, y: 0, sprint: true });
      check('river: water blocks walking', !EF.inWater(G.player.x, G.player.y));
      // Bridge is crossable.
      G.player.x = 1580; G.player.y = 1360; G.player.vx = G.player.vy = 0; G.stamina = 1;
      steps(260, { x: 1, y: 0, sprint: true });
      check(`bridge: crossed to east bank (x=${Math.round(G.player.x)})`, G.player.x > 1960);
      // House collision.
      G.player.x = 470; G.player.y = 1680; G.player.vx = G.player.vy = 0;
      steps(150, { x: 1, y: 0, sprint: true });
      check('collision: house is solid', G.player.x < 560 - 40);
      // Quest: talk to Mira.
      G.player.x = G.npcs[0].x; G.player.y = G.npcs[0].y + 44;
      G.interact();
      check('quest: Mira starts shard hunt', G.quest === 1 && !!G.dialogue);
      G.interact(); G.interact();
      check('dialogue: advances and closes', !G.dialogue);
      // Collect every shard by standing on it.
      for (const s of G.shards) { G.player.x = s.x; G.player.y = s.y; G.player.vx = G.player.vy = 0; update(1 / 60); }
      check('shards: 5/5 collected', G.shardCount === 5);
      check('quest: advances to shrine', G.quest === 2);
      // Light the shrine.
      G.player.x = 2820; G.player.y = 700;
      G.interact();
      check('shrine: lit, quest advances', G.shrineLit && G.quest === 3);
      // Cart: board, drive, dismount.
      G.cart.x = 1000; G.cart.y = 1680; G.cart.angle = -0.46; G.cart.speed = 0;
      G.player.x = G.cart.x + 40; G.player.y = G.cart.y + 40;
      G.interact();
      check('cart: boarded', G.mode === 'cart');
      const cx = G.cart.x, cy = G.cart.y;
      steps(200, { x: 0, y: -1, sprint: false });
      check('cart: drives with momentum', Math.hypot(G.cart.x - cx, G.cart.y - cy) > 220);
      G.interact();
      check('cart: dismounted to foot', G.mode === 'foot');
      // Boat: board at harbor, sail, stay on the lake, step ashore.
      G.player.x = 2760; G.player.y = 1975;
      G.interact();
      check('boat: boarded', G.mode === 'boat');
      G.boat.angle = Math.PI; // head west across the lake
      steps(200, { x: 0, y: -1, sprint: false });
      check(`boat: sails and stays on lake (x=${Math.round(G.boat.x)} y=${Math.round(G.boat.y)} v=${Math.round(G.boat.speed)})`, EF.inLake(G.boat.x, G.boat.y, 30) && G.boat.x < 2600);
      G.boat.x = 2700; G.boat.y = 1900; G.boat.speed = 0; G.player.x = 2700; G.player.y = 1900;
      G.interact();
      check('boat: stepped ashore', G.mode === 'foot' && !EF.inWater(G.player.x, G.player.y));
      // Waypoint + objective route target.
      G.setWaypoint(1120, 880);
      check('waypoint: pinned for minimap route', !!G.waypoint && G.waypoint.x === 1120);
      G.waypoint = null;
      check('objective: points back to Mira', Math.hypot(G.objective.x - 700, G.objective.y - 1745) < 4);
      // Return to Mira -> festival.
      G.player.x = G.npcs[0].x; G.player.y = G.npcs[0].y + 44;
      G.interact(); G.interact(); G.interact();
      check('festival: quest complete', G.quest === 4 && G.screen === 'festival');
      check('hooks: __game/__done exposed', window.__done === true && window.__game.quest === 4);
    } catch (err) {
      fail.push('exception: ' + (err && err.message));
    }
    window.__test = { pass, fail };
    document.title = `TEST ${fail.length ? 'FAIL' : 'PASS'} ${pass.length}/${pass.length + fail.length}` +
      (fail.length ? ' — ' + fail.join('; ') : '');
    // Leave a clean staged frame behind the result.
    reset(); stageShot(1);
  }

  /* ---------- boot & loop ---------- */
  reset();
  EF.attachInput(G, canvas);
  const shot = parseInt(params.get('shot') || '0', 10);
  if (params.get('test') === '1') runTest();
  else if (shot >= 1 && shot <= 4) stageShot(shot);
  else if (params.get('auto') === '1') { G.startGame(); startAutopilot(); }

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (G.shot || params.get('test') === '1') {
      EF.render(G, canvas); // frozen staged frame for screenshots
      return;
    }
    if (G.auto) {
      // Demo runs at 4x so a full vale crossing is watchable / verifiable.
      for (let i = 0; i < 4; i++) { driveAutopilot(dt); update(dt); }
      document.title = `AUTO quest=${G.quest} shards=${G.shardCount} screen=${G.screen} x=${Math.round(G.player.x)} y=${Math.round(G.player.y)}`;
    } else {
      update(dt);
    }
    EF.render(G, canvas);
  }
  requestAnimationFrame(frame);
})(window.EF);
