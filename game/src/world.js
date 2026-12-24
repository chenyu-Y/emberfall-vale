'use strict';
/* Emberfall Vale — world data: landmarks, roads, terrain, collision. */
window.EF = window.EF || {};
(function (EF) {
  const W = 3400, H = 2600;
  EF.WORLD = { w: W, h: H };

  // Deterministic RNG so every visit (and every screenshot) sees the same vale.
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  EF.rng = mulberry;

  EF.LANDMARKS = [
    { id: 'market',      name: 'Lantern Market',  x: 700,  y: 1820, icon: '⌂', color: '#ffb84d' },
    { id: 'windmill',    name: 'Windmill Hill',   x: 1120, y: 880,  icon: '✦', color: '#ffe9a8' },
    { id: 'observatory', name: 'Observatory',     x: 520,  y: 470,  icon: '☾', color: '#b8c7ff' },
    { id: 'bridge',      name: 'Old Bridge',      x: 1760, y: 1360, icon: '≋', color: '#a8e0d8' },
    { id: 'harbor',      name: 'Mist Harbor',     x: 2920, y: 2080, icon: '⚓', color: '#8fd0ff' },
    { id: 'shrine',      name: 'Ember Shrine',    x: 2820, y: 520,  icon: '♨', color: '#ff9a5c' },
    { id: 'lake',        name: 'Mirror Lake',     x: 2380, y: 1720, icon: '≈', color: '#7fc8e8' },
    { id: 'forest',      name: 'Pinewood',        x: 1350, y: 420,  icon: '♣', color: '#5da86b' },
  ];
  EF.landmark = id => EF.LANDMARKS.find(l => l.id === id);

  // Roads: polylines joining every landmark; the Lantern Road is the spine.
  EF.ROADS = [
    // Lantern Road: market -> bridge -> harbor
    [[700,1820],[980,1700],[1280,1560],[1520,1440],[1760,1360],[2030,1440],[1985,1700],[2050,2020],[2450,2140],[2920,2080]],
    // market -> windmill -> observatory
    [[700,1820],[760,1500],[900,1200],[1120,880],[860,650],[520,470]],
    // windmill -> bridge -> shrine
    [[1120,880],[1400,1050],[1760,1360],[2250,1200],[2550,820],[2820,520]],
    // harbor -> shrine coast road
    [[2920,2080],[3060,1600],[3000,1050],[2820,520]],
    // market south lane to wheat fields
    [[700,1820],[620,2150],[900,2320],[1400,2280]],
  ];

  EF.LAKE = { x: 2380, y: 1720, rx: 380, ry: 260 };
  EF.BRIDGE = { x: 1760, y: 1360, w: 430, h: 150 };
  // River centreline x as a function of y (gentle S-curve).
  EF.riverX = y => 1760 + Math.sin(y / 620) * 130 + Math.sin(y / 210) * 28;
  EF.RIVER_HALF = 78;

  EF.FIELDS = [
    { x: 260, y: 2050, w: 520, h: 330, crop: '#e8c85a' },
    { x: 980, y: 1980, w: 560, h: 360, crop: '#d9b84a' },
    { x: 1180, y: 1620, w: 420, h: 260, crop: '#9cc45e' },
    { x: 230, y: 1180, w: 430, h: 300, crop: '#a8cc66' },
  ];

  // Houses: market village + harbor cottages + a farmhouse.
  EF.HOUSES = [];
  (function buildHouses() {
    const village = [
      [560,1680,120,92,'#b8543f'],[760,1660,110,88,'#8a5aa8'],[920,1740,116,90,'#3f7d8c'],
      [540,1920,112,88,'#c98a3a'],[880,1940,122,94,'#a84a5e'],[700,1520,104,82,'#5a7d4a'],
    ];
    const harbor = [[2780,1940,108,84,'#3f6d9c'],[3000,1920,104,82,'#9c5a3f'],[3060,2160,112,86,'#5e8c6a']];
    const farm = [[1080,2140,118,90,'#b85a3a']];
    for (const [x,y,w,h,roof] of village.concat(harbor, farm))
      EF.HOUSES.push({ x, y, w, h, roof });
  })();

  EF.STALLS = [
    { x: 640, y: 1780, c: '#e85d75' }, { x: 790, y: 1800, c: '#f2b04d' },
    { x: 700, y: 1910, c: '#4da8a0' }, { x: 850, y: 1870, c: '#8a6fd6' },
  ];

  function distToSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    const cx = ax + t * dx, cy = ay + t * dy;
    return Math.hypot(px - cx, py - cy);
  }
  EF.distToRoad = function (x, y) {
    let best = 1e9;
    for (const road of EF.ROADS)
      for (let i = 0; i < road.length - 1; i++)
        best = Math.min(best, distToSeg(x, y, road[i][0], road[i][1], road[i+1][0], road[i+1][1]));
    return best;
  };

  EF.inLake = function (x, y, pad) {
    const dx = (x - EF.LAKE.x) / (EF.LAKE.rx + (pad || 0));
    const dy = (y - EF.LAKE.y) / (EF.LAKE.ry + (pad || 0));
    return dx * dx + dy * dy < 1;
  };
  EF.onBridge = function (x, y) {
    return Math.abs(x - EF.BRIDGE.x) < EF.BRIDGE.w / 2 && Math.abs(y - EF.BRIDGE.y) < EF.BRIDGE.h / 2;
  };
  EF.inWater = function (x, y) {
    if (EF.onBridge(x, y)) return false;
    if (Math.abs(x - EF.riverX(y)) < EF.RIVER_HALF) return true;
    return EF.inLake(x, y, -6);
  };

  // Trees, rocks, grass tufts, flowers — seeded, kept off roads/water/houses.
  EF.TREES = []; EF.ROCKS = []; EF.TUFTS = []; EF.LANTERNS = [];
  (function scatter() {
    const rnd = mulberry(20261224);
    let guard = 0;
    while (EF.TREES.length < 300 && guard++ < 6000) {
      // Bias toward the Pinewood and the north-east hills.
      let x, y;
      const r = rnd();
      if (r < 0.38) { x = 1050 + rnd() * 700; y = 180 + rnd() * 560; }
      else if (r < 0.55) { x = 2150 + rnd() * 1050; y = 200 + rnd() * 700; }
      else { x = 120 + rnd() * (W - 240); y = 120 + rnd() * (H - 240); }
      if (EF.inWater(x, y) || EF.distToRoad(x, y) < 78) continue;
      if (EF.LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < 150)) continue;
      if (EF.HOUSES.some(h => Math.abs(h.x - x) < 110 && Math.abs(h.y - y) < 100)) continue;
      if (EF.FIELDS.some(f => x > f.x - 20 && x < f.x + f.w + 20 && y > f.y - 20 && y < f.y + f.h + 20)) continue;
      if (EF.TREES.some(t => Math.hypot(t.x - x, t.y - y) < 60)) continue; // keep walkable gaps
      EF.TREES.push({ x, y, s: 0.8 + rnd() * 0.7, pine: rnd() < 0.55, hue: rnd() });
    }
    guard = 0;
    while (EF.ROCKS.length < 90 && guard++ < 2000) {
      const x = 100 + rnd() * (W - 200), y = 100 + rnd() * (H - 200);
      if (EF.inWater(x, y) || EF.distToRoad(x, y) < 60) continue;
      EF.ROCKS.push({ x, y, s: 0.6 + rnd() * 1.1, rot: rnd() * 6.28 });
    }
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * W, y = rnd() * H;
      if (EF.inWater(x, y)) continue;
      EF.TUFTS.push({ x, y, k: rnd(), s: 0.7 + rnd() * 0.9 });
    }
    // Lantern posts along every road, alternating sides.
    for (const road of EF.ROADS) {
      let acc = 0, side = 1;
      for (let i = 0; i < road.length - 1; i++) {
        const [ax, ay] = road[i], [bx, by] = road[i + 1];
        const len = Math.hypot(bx - ax, by - ay);
        for (let d = 130 - acc; d < len; d += 260) {
          const t = d / len, nx = -(by - ay) / len, ny = (bx - ax) / len;
          const x = ax + (bx - ax) * t + nx * 52 * side;
          const y = ay + (by - ay) * t + ny * 52 * side;
          if (!EF.inWater(x, y)) EF.LANTERNS.push({ x, y });
          side = -side;
        }
        acc = (acc + len) % 260;
      }
    }
  })();

  // Solid circles beyond houses/trees: windmill, observatory, shrine pillars, stalls.
  EF.SOLIDS = [
    { x: 1120, y: 880, r: 52 }, { x: 520, y: 470, r: 58 },
    { x: 2820, y: 520, r: 46 }, { x: 2720, y: 600, r: 20 }, { x: 2920, y: 600, r: 20 },
    { x: 2720, y: 440, r: 20 }, { x: 2920, y: 440, r: 20 },
  ].concat(EF.STALLS.map(s => ({ x: s.x, y: s.y, r: 34 })));

  // Can a body of radius r stand/drive at (x,y)? mode: 'foot' | 'cart' | 'boat'
  EF.blocked = function (x, y, r, mode) {
    if (x < 70 + r || y < 70 + r || x > W - 70 - r || y > H - 70 - r) return true;
    if (mode === 'boat') {
      // Boats live on Mirror Lake (and its dock apron).
      return !EF.inLake(x, y, 26);
    }
    if (EF.inWater(x, y)) return true;
    for (const h of EF.HOUSES)
      if (x > h.x - h.w / 2 - r * 0.7 && x < h.x + h.w / 2 + r * 0.7 &&
          y > h.y - h.h / 2 - r * 0.7 && y < h.y + h.h / 2 + r * 0.7) return true;
    for (const s of EF.SOLIDS)
      if (Math.hypot(s.x - x, s.y - y) < s.r + r * 0.7) return true;
    for (const t of EF.TREES)
      if (Math.abs(t.x - x) < 60 && Math.abs(t.y - y) < 60 &&
          Math.hypot(t.x - x, t.y - y) < 12 * t.s + r * 0.7) return true;
    return false;
  };

  EF.zoneAt = function (x, y) {
    let best = null, bd = 1e9;
    for (const l of EF.LANDMARKS) {
      const d = Math.hypot(l.x - x, l.y - y);
      if (d < bd) { bd = d; best = l; }
    }
    return bd < 330 ? best.name : 'The Lantern Road';
  };
})(window.EF);
