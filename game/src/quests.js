'use strict';
/* Emberfall Vale — quest chain, NPCs, Ember Shards. */
window.EF = window.EF || {};
(function (EF) {
  // Five shards, one per far landmark — the quest sends you across the vale.
  EF.SHARDS = [
    { id: 'windmill',    x: 1245, y: 800,  place: 'Windmill Hill' },
    { id: 'observatory', x: 640,  y: 560,  place: 'the Observatory' },
    { id: 'bridge',      x: 1985, y: 1255, place: 'the Old Bridge' },
    { id: 'harbor',      x: 2830, y: 2215, place: 'Mist Harbor' },
    { id: 'forest',      x: 1420, y: 350,  place: 'the Pinewood' },
  ];

  EF.NPCS = [
    { name: 'Elder Mira', x: 700, y: 1745, home: [700, 1745], r: 26, cloak: '#7d4a9c', scarf: '#ffd166',
      lines: ['The Ember Shrine has gone dark, traveler.', 'Gather the five Ember Shards scattered over the vale, light the shrine, and the Lantern Festival can begin!'] },
    { name: 'Bram', x: 820, y: 1860, home: [820, 1860], r: 90, cloak: '#3f7d5c', scarf: '#f2f2f2',
      lines: ['Fresh honey cakes! Two coppers, still warm.', 'Take my lantern cart if your legs give out — it is parked by the stalls.'] },
    { name: 'Sella', x: 590, y: 1865, home: [590, 1865], r: 80, cloak: '#b85a7d', scarf: '#ffe9a8',
      lines: ['I saw a shard glittering up by the windmill.', 'Click anywhere to pin a waypoint — the minimap draws your route.'] },
    { name: 'Old Fen', x: 1180, y: 960, home: [1180, 960], r: 80, cloak: '#6b5a43', scarf: '#c96f4a',
      lines: ['Wind is kind today. The mill turns herself.', 'Pinewood shard? Follow the road north, mind the roots.'] },
    { name: 'Wren', x: 610, y: 540, home: [610, 540], r: 75, cloak: '#3a4a8c', scarf: '#b8c7ff',
      lines: ['The stars said a shard-bearer would come.', 'Hold Shift to sprint — but watch your stamina, hm?'] },
    { name: 'Captain Ilo', x: 2880, y: 2000, home: [2880, 2000], r: 85, cloak: '#2e5e7d', scarf: '#ffdf8e',
      lines: ['Mist Harbor, finest docks on Mirror Lake.', 'My rowboat is moored below. Press E to cast off.'] },
    { name: 'Pip', x: 2680, y: 640, home: [2680, 640], r: 90, cloak: '#c96f2e', scarf: '#7dd8c9',
      lines: ['I keep the shrine steps swept, mostly.', 'Five shards in the brazier and WHOOSH — festival time!'] },
  ];

  // Quest stages: 0 talk to Mira · 1 collect shards · 2 light shrine ·
  // 3 return to Mira · 4 festival (done).
  EF.objective = function (G) {
    const mira = EF.NPCS[0];
    switch (G.quest) {
      case 0: return { text: 'Talk to Elder Mira in Lantern Market', x: mira.x, y: mira.y };
      case 1: {
        let best = null, bd = 1e18;
        for (const s of G.shards) if (!s.taken) {
          const d = Math.hypot(s.x - G.player.x, s.y - G.player.y);
          if (d < bd) { bd = d; best = s; }
        }
        if (best) return { text: `Collect Ember Shards (${G.shardCount}/5) — nearest at ${best.place}`, x: best.x, y: best.y };
        return { text: 'Collect Ember Shards (5/5)', x: G.player.x, y: G.player.y };
      }
      case 2: { const s = EF.landmark('shrine'); return { text: 'Light the Ember Shrine brazier', x: s.x, y: s.y }; }
      case 3: return { text: 'Return to Elder Mira — the festival awaits!', x: mira.x, y: mira.y };
      default: return { text: 'The Lantern Festival is lit. The vale is yours to roam.', x: mira.x, y: mira.y };
    }
  };
})(window.EF);
