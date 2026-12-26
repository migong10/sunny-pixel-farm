(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const {
    TILE, MAP_W, MAP_H, CROPS, ITEMS, STATIONS, RECIPES, PERSONALITIES,
    ANIMALS, FARM_LEVELS, ORDER_TEMPLATES, QUALITY_MULT, SEASONS,
    CAREERS, CHARACTERS, WIND_PAGES, CHAPTERS, BOTTLES, PHONE_MESSAGES,
    BUILDINGS, FARM_PLOT, PASTURE, SAVE_KEY, SAVE_BAK_KEY, LEGACY_V5_KEY, LEGACY_V4_KEY, LEGACY_V3_KEY,
  } = FG.CONST;

  function hash2(x, y) {
    let n = x * 374761393 + y * 668265263;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) % 1000;
  }

  function pickVariant(kind, boostRare = false) {
    const list = ANIMALS[kind].variants;
    const weights = list.map((v, i) => (boostRare && i === list.length - 1 ? v.weight * 2.2 : v.weight));
    const total = weights.reduce((s, w) => s + w, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i].id;
    }
    return list[0].id;
  }

  function pickPersonality() {
    const keys = Object.keys(PERSONALITIES);
    return keys[Math.floor(Math.random() * keys.length)];
  }

  function getFarmLevel(badges) {
    let cur = FARM_LEVELS[0];
    for (const lv of FARM_LEVELS) if (badges >= lv.badges) cur = lv;
    return cur;
  }

  function getNextLevel(badges) {
    return FARM_LEVELS.find((lv) => lv.badges > badges) || null;
  }

  function isMarketDay(state) {
    return state.day % 7 === 0;
  }

  function hasAdultCow(state) {
    return state.animals.some((a) => a.kind === 'cow' && a.stage === 'adult');
  }

  function generateCreekSpots(tiles) {
    let candidates = [
      { x: 15, y: 22 }, { x: 21, y: 22 }, { x: 13, y: 22 }, { x: 23, y: 22 }, { x: 10, y: 22 },
    ];
    if (tiles) {
      const found = [];
      for (let x = 11; x <= 25; x++) {
        if (x >= 17 && x <= 19) continue; // bridge columns
        for (let y = 20; y <= 23; y++) {
          if (tiles[y]?.[x]?.type === 'water' && (tiles[y - 1]?.[x]?.type !== 'water')) {
            found.push({ x, y });
          }
        }
      }
      if (found.length >= 2) candidates = found;
    }
    const pool = [...candidates];
    const out = [];
    for (let i = 0; i < 2; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const s = pool.splice(idx, 1)[0];
      out.push({ uid: `ck_${i}_${Date.now()}`, x: s.x, y: s.y, caught: false, isBottle: i === 0 && Math.random() < 0.72 });
    }
    return out;
  }

  function rollHotItems() {
    const pool = ['bread', 'egg_toast', 'cheese', 'berry_shake', 'pudding', 'strawberry', 'sunflower', 'carrot', 'golden_egg', 'golden_milk', 'shell'];
    const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const b = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    return [a, b];
  }

  function generateOrders(state, count = 3) {
    const lv = getFarmLevel(state.badges).level;
    const adultCow = hasAdultCow(state);
    const hasFish = (state.stats?.fished || 0) >= 1;
    const pool = ORDER_TEMPLATES.filter((t) => {
      if (t.minLv > lv) return false;
      if (t.req.includes('adultCow') && !adultCow) return false;
      if (t.req.includes('fish') && !hasFish) return false;
      return true;
    });
    const picked = [];
    const used = new Set();
    for (let i = 0; i < count; i++) {
      const avail = pool.filter((t) => !used.has(t.customer));
      const src = avail.length > 0 ? avail : pool;
      const tmpl = src[Math.floor(Math.random() * src.length)];
      used.add(tmpl.customer);
      const bonusPct = lv >= 3 ? 1.15 : 1.0;
      picked.push({
        uid: `ord_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
        customer: tmpl.customer,
        items: { ...tmpl.items },
        gold: Math.round(tmpl.gold * bonusPct),
        badges: tmpl.badges,
        bonusSeed: tmpl.bonusSeed,
        done: false,
      });
    }
    return picked;
  }

  function buildValleyLayout() {
    const tiles = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = [];
      for (let x = 0; x < MAP_W; x++) {
        row.push({
          type: 'grass',
          variant: hash2(x, y) % 100 < 12 ? 3 : (hash2(x + 7, y + 3) % 3),
          soil: 0,
          emptyTilledDays: 0,
          fertilized: false,
          wildGrass: false,
          crop: null,
          fence: false,
        });
      }
      tiles.push(row);
    }

    const paintDirt = (x1, y1, x2, y2) => {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) if (tiles[y]?.[x]) tiles[y][x].type = 'dirt';
      }
    };

    // Winding village path network — WIDE, STRAIGHT, 100% OBSTACLE-FREE!
    paintDirt(5, 7, 12, 9);    // Farmhouse porch → Order board apron
    paintDirt(12, 8, 22, 9);   // Main East-West lane → Windmill → Bell gate
    paintDirt(22, 8, 28, 9);   // Pasture entry lane → Coop front
    paintDirt(26, 6, 27, 8);   // Coop door connector
    paintDirt(33, 7, 35, 8);   // Barn door connector
    paintDirt(27, 8, 35, 8);   // Coop → Barn lane
    paintDirt(16, 5, 19, 8);   // Windmill plaza apron
    paintDirt(17, 9, 19, 20);  // Completely clear 3-tile central highway → Bridge!
    paintDirt(15, 11, 16, 16); // West-side workshop courtyard facing highway!
    paintDirt(12, 19, 31, 20); // Wide southern market & shop promenade
    paintDirt(28, 16, 29, 19); // South pasture gate connector

    // Winding southern creek with scenic western pond widening
    for (let x = 0; x < MAP_W; x++) {
      const shift = Math.sin(x * 0.22) > 0.35 ? -1 : 0;
      const wy = 22 + shift;
      for (let dy = 0; dy <= 1; dy++) {
        if (tiles[wy + dy]?.[x]) tiles[wy + dy][x].type = 'water';
      }
    }
    for (let y = 21; y <= 23; y++) {
      for (let x = 2; x <= 7; x++) if (tiles[y]?.[x]) tiles[y][x].type = 'water';
    }
    // 3-tile-wide wooden bridge spanning North-South
    for (let y = 20; y <= 24; y++) {
      for (let x = 17; x <= 19; x++) {
        if (tiles[y]?.[x]?.type === 'water') tiles[y][x].type = 'bridge';
      }
    }
    // Southern meadow path right off the bridge!
    paintDirt(17, 24, 19, 25);

    // Pasture fence with clean West opening (y=7..9) & wide South (x=27..29) gate
    for (let x = PASTURE.x; x < PASTURE.x + PASTURE.w; x++) {
      if (x < 27 || x > 29) tiles[PASTURE.y + PASTURE.h][x].fence = true;
    }
    for (let y = PASTURE.y + 3; y <= PASTURE.y + PASTURE.h; y++) {
      tiles[y][PASTURE.x - 1].fence = true;
    }

    // Perimeter trees only — interior lawns & roads stay completely open!
    const trees = [
      { x: 0, y: 0, s: 0 }, { x: 10, y: 0, s: 1 }, { x: 20, y: 0, s: 0 }, { x: 28, y: 0, s: 1 }, { x: 36, y: 0, s: 0 },
      { x: 0, y: 7, s: 1 }, { x: 0, y: 15, s: 0 },
      { x: 37, y: 9, s: 0 }, { x: 37, y: 15, s: 1 },
      // Across the creek wildflower slope trees!
      { x: 2, y: 24, s: 0 }, { x: 11, y: 24, s: 1 }, { x: 23, y: 24, s: 0 }, { x: 31, y: 24, s: 1 }, { x: 36, y: 23, s: 0 },
    ];

    const wildSpots = [
      [23, 10], [24, 11], [25, 10], [26, 12], [28, 11], [29, 12], [30, 10], [32, 11], [34, 12], [35, 10], [31, 13], [27, 13],
      [23, 17], [24, 17], [1, 13], [1, 16], [2, 18], [34, 16], [35, 17],
    ];
    for (const [x, y] of wildSpots) {
      if (tiles[y]?.[x] && tiles[y][x].type === 'grass' && tiles[y][x].soil === 0 && !tiles[y][x].fence) {
        tiles[y][x].wildGrass = true;
      }
    }

    const decors = [
      { id: 'flower_bed', x: 4, y: 7 },    // flush under farmhouse left window!
      { id: 'hay_bale', x: 36, y: 7 },     // flush against barn east corner!
      { id: 'lantern', x: 16, y: 7 },      // windmill plaza left edge
      { id: 'lantern', x: 16, y: 10 },     // workshop entrance corner
      { id: 'lantern', x: 16, y: 20 },     // bridge north-west post
      { id: 'lantern', x: 20, y: 20 },     // bridge north-east post
      { id: 'bench', x: 13, y: 20 },       // riverside bench left of bridge
      { id: 'picnic_mat', x: 9, y: 25 },   // southern wildflower bank
      { id: 'sakura_pot', x: 14, y: 10 },  // workshop north corner accent
    ];

    // Environmental storytelling props — tucked neatly against walls, fences & creek bank (NEVER blocking roads!)
    const props = [
      { kind: 'signpost', x: 20, y: 10 },
      // Bushes & berry shrubs framing building gaps & fences
      { kind: 'berryBush', x: 9, y: 5 }, { kind: 'bush', x: 13, y: 5 }, { kind: 'bush', x: 21, y: 5 },
      { kind: 'berryBush', x: 29, y: 5 }, { kind: 'bush', x: 2, y: 6 }, { kind: 'bush', x: 37, y: 6 },
      { kind: 'berryBush', x: 25, y: 15 }, { kind: 'bush', x: 33, y: 18 },
      { kind: 'bush', x: 15, y: 25 }, { kind: 'berryBush', x: 21, y: 25 }, { kind: 'bush', x: 28, y: 25 },
      // Stepping stones guiding eyes along open lawns
      { kind: 'steppingStone', x: 6, y: 10 }, { kind: 'steppingStone', x: 7, y: 10 },
      { kind: 'steppingStone', x: 18, y: 11 }, { kind: 'steppingStone', x: 18, y: 15 },
      { kind: 'steppingStone', x: 18, y: 26 },
      // Wildflower clusters (non-blocking!)
      { kind: 'flowerPatch', v: 0, x: 9, y: 19 }, { kind: 'flowerPatch', v: 1, x: 12, y: 20 },
      { kind: 'flowerPatch', v: 2, x: 25, y: 20 }, { kind: 'flowerPatch', v: 0, x: 35, y: 20 },
      { kind: 'flowerPatch', v: 1, x: 6, y: 25 }, { kind: 'flowerPatch', v: 2, x: 16, y: 25 },
      { kind: 'flowerPatch', v: 0, x: 22, y: 26 }, { kind: 'flowerPatch', v: 1, x: 26, y: 25 },
      { kind: 'flowerPatch', v: 2, x: 34, y: 25 }, { kind: 'flowerPatch', v: 0, x: 14, y: 7 },
      { kind: 'flowerPatch', v: 1, x: 22, y: 7 },
      // Floating creek water lilies
      { kind: 'waterLily', x: 4, y: 22 }, { kind: 'waterLily', x: 6, y: 21 },
      { kind: 'waterLily', x: 12, y: 22 }, { kind: 'waterLily', x: 24, y: 22 }, { kind: 'waterLily', x: 34, y: 22 },
    ];

    return { tiles, trees, decors, props };
  }

  function createInitialState() {
    const { tiles, trees, decors, props } = buildValleyLayout();

    // Starter 3x3 irrigated garden bed centered inside expanded 10x8 FARM_PLOT
    for (let x = 6; x <= 8; x++) {
      for (let y = 13; y <= 15; y++) {
        if (!(x === 7 && y === 14)) tiles[y][x].soil = 2;
      }
    }
    tiles[13][6].crop = { id: 'radish', days: 2, qualityBoost: 0, harvestsLeft: 1 };
    tiles[13][7].crop = { id: 'radish', days: 1, qualityBoost: 0, harvestsLeft: 1 };
    tiles[13][8].crop = { id: 'wheat', days: 3, qualityBoost: 0, harvestsLeft: 1 };
    tiles[15][6].crop = { id: 'carrot', days: 1, qualityBoost: 0, harvestsLeft: 1 };

    const starterAnimals = [
      {
        uid: 'a_1', kind: 'chicken', name: '团子', variant: 'white', personality: 'clingy',
        stage: 'adult', ageDays: 3, friendship: 36, mood: 88,
        fedToday: true, pettedToday: false, snackToday: false, productReady: false,
        fertCounter: 0, curiousTimer: 16, singTimer: 14,
        x: 26.5 * TILE, y: 10.2 * TILE, facing: -1, state: 'idle', stateTimer: 1.2,
        targetX: 0, targetY: 0, path: [], animTimer: 0, bounce: 0,
      },
      {
        uid: 'a_2', kind: 'chicken', name: '布丁', variant: 'cream', personality: 'singer',
        stage: 'baby', ageDays: 1, friendship: 24, mood: 85,
        fedToday: true, pettedToday: false, snackToday: false, productReady: false,
        fertCounter: 0, curiousTimer: 18, singTimer: 8,
        x: 28.2 * TILE, y: 11.4 * TILE, facing: 1, state: 'idle', stateTimer: 1.8,
        targetX: 0, targetY: 0, path: [], animTimer: 0, bounce: 0,
      },
    ];

    const state = {
      version: 6,
      layoutRev: 2,
      day: 1,
      seasonIdx: 0,
      minuteOfDay: 7 * 60,
      weather: 'sunny',
      gold: 160,
      badges: 0,
      mood: 72,
      career: 'designer',
      prologueDone: false,
      endingChoice: null,
      hay: 10,
      preferNormal: true,
      lastSavedAt: Date.now(),
      virtualJoystick: false,
      leftClickAutoTool: false,
      upgrades: { coopLevel: 1, barnLevel: 1 },
      selectedSlot: -1,
      lastToolSlot: 0,
      activeSeed: 'radish',
      seeds: { radish: 5, wheat: 3, carrot: 2, tomato: 0, strawberry: 1, sunflower: 0 },
      sprinklerInventory: 0,
      sprinklers: [{ x: 7, y: 14 }],
      decorInventory: {},
      decorState: {}, // { 'x,y': { wateredToday, lanternCool, hayPulledToday, picnicSnack } }
      windmillProject: { vinesCleared: false, bladesFixed: false, mountedPages: [] },
      coopTroughFilled: false,
      barnTroughFilled: false,
      storageBox: [],
      marketStall: { slots: [], soldToday: 0 },
      hasUnreadMail: true,
      incubator: { active: false, daysLeft: 0 },
      calfNest: { active: false, daysLeft: 0 },
      eggBasket: [],
      stations: {
        skillet: { recipeId: null, elapsed: 0, duration: 0, ready: null, queue: [] },
        churn: { recipeId: null, elapsed: 0, duration: 0, ready: null, queue: [] },
        compost: { recipeId: null, elapsed: 0, duration: 0, ready: null, queue: [] },
      },
      bellSwingTimer: 0,
      buffs: { speed: 0, bond: 0, luck: 0 },
      bag: [{ id: 'wheat', quality: 0, count: 1 }, { id: 'fertilizer', quality: 0, count: 2 }],
      orders: [],
      ordersRefreshUsedToday: false,
      ordersClearBonusClaimed: false,
      ordersCompleted: 0,
      marketHotItems: rollHotItems(),
      marketGoldEarned: 0,
      creekSpots: generateCreekSpots(tiles),
      bottlesRead: [],
      windPages: [],
      chaptersDone: {},
      pendingStoryQueue: [],
      npcs: {
        suzuran: { friendship: 20, chattedToday: false, giftedToday: false, x: 13.5 * TILE, y: 10.2 * TILE, spot: '花田路旁' },
        oak: { friendship: 16, chattedToday: false, giftedToday: false, x: 18.5 * TILE, y: 6.2 * TILE, spot: '大风车下' },
        captain: { friendship: 18, chattedToday: false, giftedToday: false, x: 10.0 * TILE, y: 8.4 * TILE, spot: '农舍屋檐下' },
      },
      phoneMessages: [
        { from: '工作群', tag: 'city', text: '今天谁能顺手把周报模板统一一下？', day: 1 },
        { from: '铃兰', tag: 'village', text: '风车老屋被子晒好啦，先来院子里坐坐吧。', day: 1 },
      ],
      diaryEntries: [],
      todayLog: {
        harvested: [],
        cooked: [],
        chatted: [],
        fished: 0,
        lastHarvestedCrop: null,
        tilledCount: 0,
        wateredCount: 0,
        plantedCount: 0,
      },
      discovered: {
        crops: {},
        items: { wheat: true, fertilizer: true },
        coats: { chicken_white: true, chicken_cream: true },
        personalities: { clingy: true, singer: true },
      },
      lastSummary: null,
      stats: {
        harvested: 0, eggsPicked: 0, milked: 0, cooked: 0, hatched: 0, fished: 0,
        goldCropsHarvested: 0, ordersDone: 0,
      },
      nextAnimalNum: 3,
      tiles,
      trees,
      decors,
      props,
      animals: starterAnimals,
      groundItems: [{ uid: 'g_starter_egg', kind: 'egg', quality: 0, x: 25.8 * TILE, y: 8.2 * TILE, bobPhase: 0.4 }],
      player: {
        x: 7.5 * TILE, y: 9.2 * TILE, dir: 0,
        moving: false, step: 0, animTimer: 0, actionTimer: 0,
        path: [], pendingClick: null, bounce: 0,
      },
    };
    state.orders = generateOrders(state, 3);
    return state;
  }

  function recordDiscovery(state, kind, key) {
    if (!state.discovered) state.discovered = {};
    if (!state.discovered[kind]) state.discovered[kind] = {};
    if (state.discovered[kind][key]) return false;
    state.discovered[kind][key] = true;
    return true;
  }

  function isBlocked(state, tx, ty, forAnimal = false) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    const tile = state.tiles[ty][tx];
    if (tile.type === 'water' || tile.fence) return true;

    for (const [key, b] of Object.entries(BUILDINGS)) {
      if (key === 'marketCart' && !isMarketDay(state)) continue;
      if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) {
        if (forAnimal && (key === 'incubator' || key === 'eggBasket' || key === 'calfNest')) continue;
        return true;
      }
    }
    for (const st of Object.values(STATIONS)) {
      if (tx === st.x && ty === st.y) return true;
    }
    if (!forAnimal) {
      for (const sp of state.sprinklers) {
        if (tx === sp.x && ty === sp.y) return false; // walkable around edge
      }
    }
    for (const tr of state.trees) {
      if (tx === tr.x + 1 && ty === tr.y + 2) return true;
    }
    for (const d of state.decors) {
      if ((d.id === 'hay_bale' || d.id === 'bench') && tx === d.x && ty === d.y) return true;
    }
    for (const pr of (state.props || [])) {
      if ((pr.kind === 'bush' || pr.kind === 'berryBush' || pr.kind === 'signpost') && tx === pr.x && ty === pr.y) return true;
    }
    return false;
  }

  // Fast grid A* pathfinder (handles fences, gates, bell post, trees, stations!)
  function findPath(state, sx, sy, gx, gy, forAnimal = false, allowGoalBlocked = true) {
    sx = Math.max(0, Math.min(MAP_W - 1, sx));
    sy = Math.max(0, Math.min(MAP_H - 1, sy));
    gx = Math.max(0, Math.min(MAP_W - 1, gx));
    gy = Math.max(0, Math.min(MAP_H - 1, gy));
    if (sx === gx && sy === gy) return [];

    const key = (x, y) => y * MAP_W + x;
    const open = [{ x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) }];
    const came = new Map();
    const gScore = new Map([[key(sx, sy), 0]]);
    const closed = new Set();
    let bestClose = { x: sx, y: sy, dist: Math.abs(gx - sx) + Math.abs(gy - sy) };
    let iters = 0;

    while (open.length > 0 && iters++ < 600) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift();
      const ck = key(cur.x, cur.y);
      if (closed.has(ck)) continue;
      closed.add(ck);

      const dGoal = Math.abs(gx - cur.x) + Math.abs(gy - cur.y);
      if (dGoal < bestClose.dist) bestClose = { x: cur.x, y: cur.y, dist: dGoal };
      if ((cur.x === gx && cur.y === gy) || (allowGoalBlocked && dGoal === 1 && isBlocked(state, gx, gy, forAnimal))) {
        const path = [];
        let k = ck;
        let cx = cur.x; let cy = cur.y;
        while (k !== key(sx, sy)) {
          path.push({ x: cx, y: cy });
          const p = came.get(k);
          if (!p) break;
          cx = p.x; cy = p.y; k = key(cx, cy);
        }
        return path.reverse();
      }

      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx; const ny = cur.y + dy;
        const nk = key(nx, ny);
        if (closed.has(nk)) continue;
        if (isBlocked(state, nx, ny, forAnimal) && !(nx === gx && ny === gy && !allowGoalBlocked)) continue;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
        if (isBlocked(state, nx, ny, forAnimal)) continue;
        const ng = cur.g + 1;
        if (ng < (gScore.get(nk) ?? 1e9)) {
          gScore.set(nk, ng);
          came.set(nk, { x: cur.x, y: cur.y });
          open.push({ x: nx, y: ny, g: ng, f: ng + Math.abs(gx - nx) + Math.abs(gy - ny) });
        }
      }
    }

    // Fallback to closest reachable tile
    const path = [];
    let k = key(bestClose.x, bestClose.y);
    let cx = bestClose.x; let cy = bestClose.y;
    while (came.has(k) && k !== key(sx, sy)) {
      path.push({ x: cx, y: cy });
      const p = came.get(k);
      cx = p.x; cy = p.y; k = key(cx, cy);
    }
    return path.reverse();
  }

  function getDirtMask(state, tx, ty) {
    let m = 0;
    const ok = (x, y) => { const t = state.tiles[y]?.[x]; return t && (t.type === 'dirt' || t.type === 'bridge'); };
    if (ok(tx, ty - 1)) m |= 1; if (ok(tx + 1, ty)) m |= 2; if (ok(tx, ty + 1)) m |= 4; if (ok(tx - 1, ty)) m |= 8;
    return m;
  }
  function getSoilMask(state, tx, ty) {
    let m = 0;
    const ok = (x, y) => { const t = state.tiles[y]?.[x]; return t && t.soil > 0; };
    if (ok(tx, ty - 1)) m |= 1; if (ok(tx + 1, ty)) m |= 2; if (ok(tx, ty + 1)) m |= 4; if (ok(tx - 1, ty)) m |= 8;
    return m;
  }
  function getFenceMask(state, tx, ty) {
    let m = 0;
    const ok = (x, y) => { const t = state.tiles[y]?.[x]; return t && t.fence; };
    if (ok(tx, ty - 1)) m |= 1; if (ok(tx + 1, ty)) m |= 2; if (ok(tx, ty + 1)) m |= 4; if (ok(tx - 1, ty)) m |= 8;
    return m;
  }

  function isSprinklerCovered(state, tx, ty) {
    return state.sprinklers.some((s) => Math.abs(s.x - tx) <= 1 && Math.abs(s.y - ty) <= 1);
  }

  function addBagItem(state, id, quality = 0, count = 1) {
    const existing = state.bag.find((b) => b.id === id && b.quality === quality);
    if (existing) existing.count += count;
    else state.bag.push({ id, quality, count });
    recordDiscovery(state, 'items', id);
    if (CROPS[id]) recordDiscovery(state, 'crops', id);
  }

  function removeBagItem(state, id, quality = 0, count = 1) {
    const idx = state.bag.findIndex((b) => b.id === id && b.quality === quality);
    if (idx === -1 || state.bag[idx].count < count) return false;
    state.bag[idx].count -= count;
    if (state.bag[idx].count <= 0) state.bag.splice(idx, 1);
    return true;
  }

  function getExactBagCount(state, id) {
    if (id === 'hay') return state.hay;
    return state.bag.filter((b) => b.id === id).reduce((s, b) => s + b.count, 0);
  }

  // Upward-compatible count: golden_egg counts as egg, golden_milk counts as milk!
  function getBagCount(state, id, allowGoldenAlias = true) {
    if (id === 'hay') return state.hay;
    let total = getExactBagCount(state, id);
    if (allowGoldenAlias && id === 'egg') total += getExactBagCount(state, 'golden_egg');
    if (allowGoldenAlias && id === 'milk') total += getExactBagCount(state, 'golden_milk');
    return total;
  }

  // Returns { ok, usedGolden }
  function consumeIngredient(state, id, count, allowGoldenAlias = true) {
    if (id === 'hay') {
      if (state.hay < count) return { ok: false, usedGolden: false };
      state.hay -= count;
      return { ok: true, usedGolden: false };
    }
    if (getBagCount(state, id, allowGoldenAlias) < count) return { ok: false, usedGolden: false };
    let left = count;
    let usedGolden = false;

    const orderIds = [id];
    if (allowGoldenAlias && id === 'egg') {
      if (state.preferNormal) orderIds.push('golden_egg');
      else orderIds.unshift('golden_egg');
    }
    if (allowGoldenAlias && id === 'milk') {
      if (state.preferNormal) orderIds.push('golden_milk');
      else orderIds.unshift('golden_milk');
    }

    for (const tid of orderIds) {
      for (let q = 0; q <= 2 && left > 0; q++) {
        const row = state.bag.find((b) => b.id === tid && b.quality === q);
        if (!row) continue;
        const take = Math.min(left, row.count);
        row.count -= take;
        left -= take;
        if (tid === 'golden_egg' || tid === 'golden_milk' || q === 2) usedGolden = true;
        if (row.count <= 0) state.bag = state.bag.filter((b) => b !== row);
      }
    }
    return { ok: left === 0, usedGolden };
  }

  function addBadges(state, amount, ui) {
    const before = getFarmLevel(state.badges).level;
    state.badges += amount;
    const afterLv = getFarmLevel(state.badges);
    if (afterLv.level > before) {
      FG.audio.levelUp();
      ui?.toast?.(`🌟 牧场升级！Lv.${afterLv.level} ${afterLv.title} — ${afterLv.perk}`);
    }
  }

  function animalCap(state, kind) {
    const lvBonus = getFarmLevel(state.badges).level >= 2 ? 1 : 0;
    if (kind === 'chicken') return (state.upgrades.coopLevel >= 2 ? 8 : 4) + lvBonus;
    return (state.upgrades.barnLevel >= 2 ? 6 : 3) + lvBonus;
  }

  function spawnAnimal(state, kind, options = {}) {
    const def = ANIMALS[kind];
    const lv = getFarmLevel(state.badges).level;
    const variant = options.variant || pickVariant(kind, lv >= 4 || options.boostRare);
    const personality = options.personality || pickPersonality();
    const used = new Set(state.animals.map((a) => a.name));
    const name = options.name || def.defaultNames.find((n) => !used.has(n)) || `${def.name}${state.nextAnimalNum}`;
    const a = {
      uid: `a_${state.nextAnimalNum++}`,
      kind, name, variant, personality,
      stage: 'baby', ageDays: 0, friendship: 22, mood: 88,
      fedToday: true, pettedToday: false, snackToday: false, productReady: false,
      fertCounter: 0, curiousTimer: 12 + Math.random() * 12, singTimer: 10 + Math.random() * 10,
      x: options.x !== undefined ? options.x : (kind === 'chicken' ? (BUILDINGS.coop.doorX + Math.random() * 2) * TILE : (BUILDINGS.barn.doorX - 1 + Math.random() * 2.5) * TILE),
      y: options.y !== undefined ? options.y : (kind === 'chicken' ? (PASTURE.y + 2 + Math.random() * 2.5) * TILE : (PASTURE.y + 2.5 + Math.random() * 2.5) * TILE),
      facing: Math.random() < 0.5 ? -1 : 1,
      state: 'happy', stateTimer: 1.5, targetX: 0, targetY: 0, path: [], animTimer: 0, bounce: 1,
    };
    state.animals.push(a);
    recordDiscovery(state, 'coats', `${kind}_${variant}`);
    recordDiscovery(state, 'personalities', personality);
    return a;
  }

  function adoptAnimal(state, kind) {
    const def = ANIMALS[kind];
    const activeNest = kind === 'chicken' ? (state.incubator.active ? 1 : 0) : (state.calfNest.active ? 1 : 0);
    const current = state.animals.filter((a) => a.kind === kind).length;
    const cap = animalCap(state, kind);
    if (current + activeNest >= cap) {
      return { ok: false, msg: `${kind === 'chicken' ? '鸡舍' : '牛棚'}住满啦 (${current}/${cap})，可扩建或找团长温柔托付～` };
    }
    if (state.gold < def.price) return { ok: false, msg: `金币不足，需要 ${def.price}G` };
    state.gold -= def.price;
    const a = spawnAnimal(state, kind);
    const vLabel = def.variants.find((v) => v.id === a.variant)?.label || '';
    const pLabel = PERSONALITIES[a.personality]?.name || '';
    return { ok: true, animal: a, msg: `迎来新伙伴「${a.name}」（${vLabel} · ${pLabel}）！` };
  }

  function rehomeAnimal(state, uid) {
    const idx = state.animals.findIndex((a) => a.uid === uid);
    if (idx === -1) return { ok: false, msg: '找不到该伙伴' };
    if (state.animals.length <= 1) return { ok: false, msg: '至少留一只小伙伴陪你嘛～' };
    const a = state.animals.splice(idx, 1)[0];
    const refund = Math.round(ANIMALS[a.kind].price * 0.6);
    state.gold += refund;
    return { ok: true, name: a.name, refund };
  }

  function startRecipe(state, recipeId) {
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r) return { ok: false, msg: '配方不存在' };
    const st = state.stations[r.station];
    st.queue = st.queue || [];
    if (getFarmLevel(state.badges).level < r.unlockLevel) return { ok: false, msg: `需要牧场 Lv.${r.unlockLevel}` };
    const busy = !!st.recipeId || !!st.ready;
    if (busy && st.queue.length >= 2) return { ok: false, msg: '排队已满（最多排 2 份）！' };
    for (const [id, need] of Object.entries(r.inputs)) {
      if (getBagCount(state, id, true) < need) return { ok: false, msg: `材料不足：${ITEMS[id]?.name || id} ×${need}` };
    }
    let anyGold = false;
    for (const [id, need] of Object.entries(r.inputs)) {
      const res = consumeIngredient(state, id, need, true);
      if (res.usedGolden) anyGold = true;
    }
    if (!busy) {
      st.recipeId = r.id; st.elapsed = 0; st.duration = r.duration; st.quality = anyGold ? 2 : 0; st.ready = null;
      return { ok: true, recipe: r, usedGolden: anyGold, queued: false };
    }
    st.queue.push({ recipeId: r.id, quality: anyGold ? 2 : 0 });
    return { ok: true, recipe: r, usedGolden: anyGold, queued: true };
  }

  function collectStation(state, stationId) {
    const st = state.stations[stationId];
    if (!st || !st.ready) return null;
    const { itemId, count, quality } = st.ready;
    addBagItem(state, itemId, quality || 0, count);
    state.stats.cooked += count;
    st.ready = null; st.recipeId = null; st.elapsed = 0; st.duration = 0; st.quality = 0;
    // Auto-start next queued recipe!
    if (st.queue && st.queue.length > 0) {
      const next = st.queue.shift();
      const r = RECIPES.find((x) => x.id === next.recipeId);
      if (r) { st.recipeId = r.id; st.duration = r.duration; st.elapsed = 0; st.quality = next.quality || 0; }
    }
    return { itemId, count, quality: quality || 0 };
  }

  function canCompleteOrder(state, order) {
    if (!order || order.done) return false;
    return Object.entries(order.items).every(([id, need]) => getBagCount(state, id, true) >= need);
  }

  function deliverOrder(state, orderUid, ui) {
    const order = state.orders.find((o) => o.uid === orderUid);
    if (!canCompleteOrder(state, order)) return { ok: false, msg: '材料还没凑齐哦！' };
    let usedGolden = false;
    for (const [id, need] of Object.entries(order.items)) {
      const res = consumeIngredient(state, id, need, true);
      if (res.usedGolden) usedGolden = true;
    }
    order.done = true;
    const isHotOrder = !!(order.items.bread || order.items.egg_toast || order.items.pudding);
    const rainMult = state.weather === 'rain' && isHotOrder ? 1.2 : 1.0;
    const finalGold = Math.round(order.gold * (usedGolden ? 1.5 : 1.0) * rainMult);
    state.gold += finalGold;
    state.ordersCompleted += 1;
    state.stats.ordersDone += 1;
    if (order.bonusSeed) state.seeds[order.bonusSeed] = (state.seeds[order.bonusSeed] || 0) + 1;
    addBadges(state, order.badges, ui);

    // All 3 orders cleared bonus!
    let allClearBonus = false;
    if (!state.ordersClearBonusClaimed && state.orders.every((o) => o.done)) {
      state.ordersClearBonusClaimed = true;
      state.gold += 60;
      addBadges(state, 1, ui);
      allClearBonus = true;
    }
    checkStoryProgress(state, ui);
    return { ok: true, order, finalGold, usedGolden, allClearBonus };
  }

  function grantWindPage(state, pageId, ui) {
    if (state.windPages.includes(pageId)) return false;
    state.windPages.push(pageId);
    const p = WIND_PAGES.find((x) => x.id === pageId);
    FG.audio.pageFound();
    ui?.toast?.(`📜 找到《风物谱》第 ${p.num} 页「${p.title}」！(${state.windPages.length}/7)`);
    return true;
  }

  function queueChapter(state, chId) {
    if (state.chaptersDone[chId]) return false;
    if (state.pendingStoryQueue.includes(chId)) return false;
    state.chaptersDone[chId] = true;
    state.pendingStoryQueue.push(chId);
    return true;
  }

  function checkStoryProgress(state, ui) {
    // 7 deterministic Wind Pages bound to 4 Seasons!
    const cropsFound = Object.keys(state.discovered.crops || {}).length;
    if (cropsFound >= 3) grantWindPage(state, 'page_1', ui);
    if (state.stats.ordersDone >= 3) grantWindPage(state, 'page_2', ui);
    if (state.stats.hatched >= 1) grantWindPage(state, 'page_3', ui);
    if (state.stats.fished >= 3) grantWindPage(state, 'page_4', ui);
    if (state.stats.milked >= 1 && state.animals.some((a) => a.kind === 'cow' && a.friendship >= 60)) {
      grantWindPage(state, 'page_5', ui);
    }
    if ((state.stats.goldCropsHarvested || 0) >= 2) grantWindPage(state, 'page_6', ui);
    if (state.marketGoldEarned >= 260 && state.animals.some((a) => a.kind === 'chicken') && state.animals.some((a) => a.kind === 'cow')) {
      grantWindPage(state, 'page_7', ui);
    }

    const pc = state.windPages.length;
    if (state.stats.ordersDone >= 3 && pc >= 2) queueChapter(state, 'ch1');
    if (state.animals.some((a) => a.kind === 'cow') && state.stats.hatched >= 1 && pc >= 3) queueChapter(state, 'ch2');
    if (state.bottlesRead.length >= 2 && pc >= 4) queueChapter(state, 'ch3');
    if (state.discovered.items?.pudding && pc >= 5) queueChapter(state, 'ch4');
    if (pc >= 7) queueChapter(state, 'finale');
  }

  function updateNpcSchedules(state, dt) {
    const hour = state.minuteOfDay / 60;
    for (const npcId of ['suzuran', 'oak', 'captain']) {
      const def = CHARACTERS[npcId];
      const npc = state.npcs[npcId];
      if (!def || !npc) continue;
      const slot = def.schedule.find((s) => hour >= s.from && hour < s.to) || def.schedule[0];
      npc.spot = slot.spot;
      const tx = slot.x * TILE;
      const ty = slot.y * TILE;
      const dx = tx - npc.x;
      const dy = ty - npc.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 2) {
        const spd = (npcId === 'captain' ? 30 : 24) * dt;
        npc.x += (dx / dist) * Math.min(dist, spd);
        npc.y += (dy / dist) * Math.min(dist, spd);
        npc.moving = true;
      } else {
        npc.moving = false;
      }
    }
  }

  function getNpcDialogue(state, npcId) {
    const def = CHARACTERS[npcId];
    const npc = state.npcs[npcId];
    const seasonId = (SEASONS[state.seasonIdx] || SEASONS[0]).id;
    const career = CAREERS[state.career] || CAREERS.designer;

    // Context-aware greeting!
    if (state.weather === 'rain') return def.rainLine;
    if (npc.friendship >= 80 && Math.random() < 0.45) return def.highBondLine;
    if (state.lastHarvestedCrop && npcId === 'suzuran') {
      const cName = CROPS[state.lastHarvestedCrop]?.name || state.lastHarvestedCrop;
      if (Math.random() < 0.55) return `昨天看你抱了一筐${cName}回来，气色比刚到村里好多了呀！`;
    }
    if (seasonId === 'autumn' && Math.random() < 0.45) {
      return `多亏你以前做${career.name}的本事，${career.autumnAction}，村子一下子就热闹起来了！`;
    }
    const pool = def.greetings[seasonId] || def.greetings.spring;
    return pool[Math.floor((state.day + npc.friendship) % pool.length)];
  }

  function generateMorningMessages(state) {
    const msgs = [];
    const sIdx = state.seasonIdx;
    // Early game: more city pings; later seasons: mostly warm village notes!
    const cityChance = sIdx === 0 ? 0.68 : sIdx === 1 ? 0.45 : sIdx === 2 ? 0.22 : 0.15;
    if (Math.random() < cityChance) {
      const pool = sIdx >= 1 ? PHONE_MESSAGES.cityWaver : PHONE_MESSAGES.cityEarly;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      msgs.push({ ...pick, day: state.day });
    }
    const vPick = PHONE_MESSAGES.village[Math.floor(Math.random() * PHONE_MESSAGES.village.length)];
    msgs.push({ ...vPick, day: state.day });
    return msgs;
  }

  function composeDiaryEntry(state) {
    const log = state.todayLog || {};
    const parts = [];
    const wName = state.weather === 'rain' ? '窗外飘着细雨' : state.weather === 'breeze' ? '今天风很舒服' : '今天阳光暖烘烘的';
    parts.push(wName);
    if (log.harvested?.length) parts.push(`摘了${log.harvested[0]}${log.harvested.length > 1 ? `等 ${log.harvested.length} 份作物` : ''}`);
    if (log.cooked?.length) parts.push(`小炉子里烤好了${log.cooked[0]}`);
    if (log.chatted?.length) {
      const who = CHARACTERS[log.chatted[0]]?.name || log.chatted[0];
      parts.push(`和${who}聊了会儿天`);
    }
    if (log.fished > 0) parts.push(`在桥边钓了 ${log.fished} 次鱼`);
    const tail = state.mood >= 80 ? '今晚应该能睡个整觉。' : state.mood >= 55 ? '慢慢过日子好像挺不错的。' : '早点睡吧，明天再说。';
    const text = `${parts.join('，')}。${tail}`;
    return { day: state.day, season: (SEASONS[state.seasonIdx] || SEASONS[0]).name, text, mood: Math.round(state.mood) };
  }

  function getWindmillSpeed(state) {
    const wp = state.windmillProject;
    if (state.chaptersDone.finale || wp?.mountedPages?.length >= 7) return 2.8;
    if (wp?.bladesFixed) return 0.9 + (wp.mountedPages?.length || 0) * 0.25;
    if (wp?.vinesCleared || state.chaptersDone.ch1) return 0.35;
    return 0;
  }

  function storeToBox(state, id, quality, count = 1) {
    if (!removeBagItem(state, id, quality, count)) return false;
    const ex = state.storageBox.find((b) => b.id === id && b.quality === quality);
    if (ex) ex.count += count; else state.storageBox.push({ id, quality, count });
    return true;
  }

  function takeFromBox(state, id, quality, count = 1) {
    const idx = state.storageBox.findIndex((b) => b.id === id && b.quality === quality);
    if (idx === -1 || state.storageBox[idx].count < count) return false;
    state.storageBox[idx].count -= count;
    if (state.storageBox[idx].count <= 0) state.storageBox.splice(idx, 1);
    addBagItem(state, id, quality, count);
    return true;
  }

  function applySprinklers(state) {
    let watered = 0;
    for (const sp of state.sprinklers) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const t = state.tiles[sp.y + dy]?.[sp.x + dx];
          if (t && t.soil > 0 && t.soil < 2) { t.soil = 2; watered++; }
        }
      }
    }
    return watered;
  }

  function rollWeather() {
    const r = Math.random();
    if (r < 0.62) return 'sunny';
    if (r < 0.84) return 'breeze';
    return 'rain';
  }

  function pushToBasket(state, kind, quality = 0) {
    const ex = state.eggBasket.find((b) => b.kind === kind && b.quality === quality);
    if (ex) ex.count += 1;
    else state.eggBasket.push({ kind, quality, count: 1 });
  }

  function performDayTick(state, ui) {
    // Save tonight's diary before resetting todayLog!
    const diary = composeDiaryEntry(state);
    state.diaryEntries = state.diaryEntries || [];
    state.diaryEntries.unshift(diary);
    if (state.diaryEntries.length > 60) state.diaryEntries.pop();

    // Gentle late-night rule (no gold loss! just wake time & mood!)
    const sleptLate = state.minuteOfDay >= 22 * 60 + 30;
    state.lastHarvestedCrop = state.todayLog?.lastHarvestedCrop || state.lastHarvestedCrop || null;

    state.day += 1;
    state.seasonIdx = Math.floor((state.day - 1) / 7) % SEASONS.length; // 7 days per season!
    state.minuteOfDay = sleptLate ? 8 * 60 : 6 * 60 + 30;
    state.mood = Math.max(40, Math.min(100, sleptLate ? state.mood - 6 : state.mood + 16));
    state.weather = rollWeather();
    state.ordersRefreshUsedToday = false;
    state.ordersClearBonusClaimed = false;
    state.marketHotItems = rollHotItems();
    state.creekSpots = generateCreekSpots(state.tiles);
    state.coopTroughFilled = false;
    state.barnTroughFilled = false;
    for (const stSlot of (state.marketStall?.slots || [])) {
      addBagItem(state, stSlot.id, stSlot.quality || 0, 1);
    }
    state.marketStall = { slots: [], soldToday: 0 };
    state.hasUnreadMail = true;
    for (const ds of Object.values(state.decorState || {})) {
      ds.wateredToday = false; ds.hayPulledToday = false; ds.picnicSnack = false;
    }
    state.todayLog = { harvested: [], cooked: [], chatted: [], fished: 0, lastHarvestedCrop: null, tilledCount: 0, wateredCount: 0, plantedCount: 0 };

    // Reset NPC daily chat/gift flags
    for (const id of ['suzuran', 'oak', 'captain']) {
      if (state.npcs[id]) {
        state.npcs[id].chattedToday = false;
        state.npcs[id].giftedToday = false;
      }
    }
    // Morning phone messages
    const newMsgs = generateMorningMessages(state);
    state.phoneMessages = [...newMsgs, ...(state.phoneMessages || [])].slice(0, 18);

    // 1. Finish any active workshop crafts overnight!
    let craftsDoneOvernight = 0;
    for (const stDef of Object.values(STATIONS)) {
      const st = state.stations[stDef.id];
      if (st && st.recipeId && !st.ready) {
        const r = RECIPES.find((x) => x.id === st.recipeId);
        if (r) {
          st.ready = { itemId: r.output, count: r.outCount, quality: st.quality || 0 };
          st.recipeId = null; st.elapsed = st.duration;
          craftsDoneOvernight++;
        }
      }
    }

    // 2. Crops growth + sprinkler protection (covered empty soil never reverts!)
    let grownCount = 0;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const t = state.tiles[y][x];
        if (t.crop) {
          const def = CROPS[t.crop.id];
          if (t.soil === 2) {
            const inc = t.fertilized && Math.random() < 0.35 ? 2 : 1;
            const prev = t.crop.days;
            t.crop.days = Math.min(def.growDays, t.crop.days + inc);
            if (t.fertilized) t.crop.qualityBoost = Math.min(2, (t.crop.qualityBoost || 0) + 1);
            if (t.crop.days > prev) grownCount++;
          }
          t.emptyTilledDays = 0;
        } else if (t.soil > 0 && !isSprinklerCovered(state, x, y)) {
          t.emptyTilledDays += 1;
          if (t.emptyTilledDays >= 5) { t.soil = 0; t.fertilized = false; t.emptyTilledDays = 0; }
        }
        if (t.soil > 0) t.soil = state.weather === 'rain' ? 2 : 1;

        if (state.weather !== 'rain' && t.wildGrass && Math.random() < 0.14) {
          const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
          const nx = x + dx; const ny = y + dy;
          const nt = state.tiles[ny]?.[nx];
          const inFarm = nx >= FARM_PLOT.x && nx < FARM_PLOT.x + FARM_PLOT.w && ny >= FARM_PLOT.y && ny < FARM_PLOT.y + FARM_PLOT.h;
          if (nt && nt.type === 'grass' && nt.soil === 0 && !nt.wildGrass && !nt.fence && !inFarm && !isBlocked(state, nx, ny, true)) {
            nt.wildGrass = true;
          }
        }
      }
    }
    const sprinklerWatered = applySprinklers(state);

    // 3. Incubator & Calf Nest hatching (safe!)
    let hatchedName = null;
    if (state.incubator.active) {
      state.incubator.daysLeft -= 1;
      if (state.incubator.daysLeft <= 0) {
        if (state.animals.filter((a) => a.kind === 'chicken').length < animalCap(state, 'chicken')) {
          state.incubator.active = false; state.incubator.daysLeft = 0;
          const baby = spawnAnimal(state, 'chicken', { x: (BUILDINGS.coop.doorX - 0.8) * TILE, y: (PASTURE.y + 1.4) * TILE });
          hatchedName = baby.name;
          state.stats.hatched += 1;
        } else {
          // Safe fallback: hold egg instead of deleting!
          state.incubator.daysLeft = 1;
        }
      }
    }
    let bornCalfName = null;
    if (state.calfNest.active) {
      state.calfNest.daysLeft -= 1;
      if (state.calfNest.daysLeft <= 0) {
        if (state.animals.filter((a) => a.kind === 'cow').length < animalCap(state, 'cow')) {
          state.calfNest.active = false; state.calfNest.daysLeft = 0;
          const calf = spawnAnimal(state, 'cow', { x: (BUILDINGS.barn.doorX - 1.5) * TILE, y: (PASTURE.y + 2.0) * TILE, boostRare: true });
          bornCalfName = calf.name;
        } else {
          state.calfNest.daysLeft = 1;
        }
      }
    }

    // 4. Animal overnight tick (with Egg Basket overflow protection + milk count!)
    const grownAnimals = [];
    let eggsSpawned = 0;
    let milkReadyCount = 0;
    let fertDropped = 0;
    let basketStored = 0;
    const lv = getFarmLevel(state.badges).level;

    for (const a of state.animals) {
      if (!a.fedToday) {
        const need = ANIMALS[a.kind].feedNeed;
        if (state.hay >= need) { state.hay -= need; a.fedToday = true; a.mood = Math.min(100, a.mood + 8); }
        else a.mood = Math.max(20, a.mood - 18);
      }
      if (a.fedToday && a.stage === 'baby') {
        a.ageDays += lv >= 4 ? 2 : 1;
        if (a.ageDays >= ANIMALS[a.kind].growDays) { a.stage = 'adult'; grownAnimals.push(a.name); }
      }
      if (a.fedToday) {
        const base = 70 + (a.pettedToday ? 18 : 0) + (a.snackToday ? 14 : 0);
        a.mood = Math.min(100, Math.round(a.mood * 0.3 + base * 0.7));
      }
      a.productReady = false;
      if (a.stage === 'adult' && a.fedToday) {
        const score = a.friendship * 0.6 + a.mood * 0.4;
        const quality = score >= 80 ? 2 : score >= 45 ? 1 : 0;
        const luckBonus = state.buffs.luck > 0 ? 0.25 : 0;
        const doubleDrop = (a.personality === 'foodie' && Math.random() < 0.32 + luckBonus) || (state.buffs.luck > 0 && Math.random() < 0.2) ? 2 : 1;

        if (a.kind === 'chicken') {
          for (let d = 0; d < doubleDrop; d++) {
            const isGold = quality === 2 && Math.random() < 0.45;
            const kind = isGold ? 'golden_egg' : 'egg';
            if (state.groundItems.length < 10) {
              state.groundItems.push({
                uid: `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                kind, quality,
                x: (BUILDINGS.coop.doorX - 1.2 + Math.random() * 3.4) * TILE,
                y: (PASTURE.y + 1.1 + Math.random() * 2.2) * TILE,
                bobPhase: Math.random() * Math.PI * 2,
              });
            } else {
              pushToBasket(state, kind, quality);
              basketStored++;
            }
            eggsSpawned++;
          }
        } else {
          a.productReady = true;
          a.milkQuality = quality;
          a.milkGolden = quality === 2 && Math.random() < 0.45;
          a.milkDouble = doubleDrop;
          milkReadyCount += doubleDrop;
        }
      }
      if (a.fedToday) {
        a.fertCounter = (a.fertCounter || 0) + 1;
        if (a.fertCounter >= ANIMALS[a.kind].fertEveryDays) {
          a.fertCounter = 0;
          if (state.groundItems.length < 10) {
            state.groundItems.push({
              uid: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              kind: 'fertilizer', quality: 0,
              x: a.x + (Math.random() - 0.5) * 14,
              y: a.y + (Math.random() - 0.5) * 10,
              bobPhase: Math.random() * Math.PI * 2,
            });
          } else {
            pushToBasket(state, 'fertilizer', 0);
            basketStored++;
          }
          fertDropped++;
        }
      }
      a.fedToday = false; a.pettedToday = false; a.snackToday = false; a.brushedToday = false;
      a.state = 'idle'; a.path = []; a.stateTimer = 0.8 + Math.random() * 2;
      if (a.kind === 'chicken') {
        a.x = (PASTURE.x + 1.5 + Math.random() * 4.5) * TILE;
        a.y = (state.weather === 'rain' ? PASTURE.y + 0.6 : PASTURE.y + 1.2 + Math.random() * 4.5) * TILE;
      } else {
        a.x = (PASTURE.x + 7.5 + Math.random() * 4.8) * TILE;
        a.y = (state.weather === 'rain' ? PASTURE.y + 1.0 : PASTURE.y + 1.6 + Math.random() * 4.5) * TILE;
      }
    }

    // 5. Refresh dynamic unlock-aware orders
    state.orders = generateOrders(state, 3);

    // 6. Gentle care gift if totally broke
    let giftMsg = '';
    const totalSeeds = Object.values(state.seeds).reduce((s, n) => s + n, 0);
    if (state.gold < 15 && totalSeeds === 0 && !state.tiles.some((r) => r.some((t) => !!t.crop)) && state.bag.length === 0) {
      state.seeds.radish += 3; state.hay += 4;
      giftMsg = '麦芽悄悄在门口放了 3 包萝卜种子和 4 份干草！';
    }

    state.player.x = (BUILDINGS.house.doorX + 0.5) * TILE;
    state.player.y = (BUILDINGS.house.doorY + 0.8) * TILE;
    state.player.dir = 0; state.player.path = []; state.player.pendingClick = null; state.player.pendingIntent = null;
    if (state.selectedSlot >= 0) state.lastToolSlot = state.selectedSlot;
    state.selectedSlot = -1; // Default empty hand every morning!

    checkStoryProgress(state, ui);

    state.lastSummary = {
      day: state.day,
      sleptLate,
      diaryText: diary.text,
      morningMsgs: newMsgs,
      weatherToday: state.weather,
      marketOpen: isMarketDay(state),
      grownCount, sprinklerWatered, craftsDoneOvernight,
      hatchedName, bornCalfName, grownAnimals,
      eggsSpawned, milkReadyCount, fertDropped, basketStored, giftMsg,
    };
    saveGame(state);
    return state.lastSummary;
  }

  function saveGame(state) {
    try {
      state.lastSavedAt = Date.now();
      const raw = JSON.stringify(state);
      const prev = localStorage.getItem(SAVE_KEY);
      if (prev) localStorage.setItem(SAVE_BAK_KEY, prev); // dual-backup!
      localStorage.setItem(SAVE_KEY, raw);
      return true;
    } catch { return false; }
  }

  function normalizeState(p) {
    if (!p || !p.tiles) return null;
    // Migrate older 34x22 map saves cleanly onto the expanded 40x28 valley layout!
    if (p.tiles.length !== MAP_H || p.tiles[0]?.length !== MAP_W) {
      const oldTiles = p.tiles;
      const fresh = buildValleyLayout();
      // Shift player's tilled soils & crops from old FARM_PLOT (2,9) -> new (3,11) (+1, +2)
      for (let oy = 0; oy < oldTiles.length; oy++) {
        for (let ox = 0; ox < (oldTiles[oy]?.length || 0); ox++) {
          const ot = oldTiles[oy][ox];
          if (ot && (ot.soil > 0 || ot.crop)) {
            const nx = ox + 1; const ny = oy + 2;
            if (fresh.tiles[ny]?.[nx] && fresh.tiles[ny][nx].type === 'grass' && !fresh.tiles[ny][nx].fence) {
              fresh.tiles[ny][nx].soil = ot.soil;
              fresh.tiles[ny][nx].crop = ot.crop;
              fresh.tiles[ny][nx].fertilized = ot.fertilized;
              fresh.tiles[ny][nx].emptyTilledDays = ot.emptyTilledDays || 0;
            }
          }
        }
      }
      p.tiles = fresh.tiles;
      p.trees = fresh.trees;
      p.decors = fresh.decors;
      p.props = fresh.props;
      p.sprinklers = (p.sprinklers || []).map((sp) => ({ x: sp.x + 1, y: sp.y + 2 }));
      p.creekSpots = generateCreekSpots(p.tiles);
      p.groundItems = (p.groundItems || []).map((g) => ({
        ...g,
        x: (BUILDINGS.coop.doorX - 0.5 + Math.random() * 3) * TILE,
        y: (PASTURE.y + 1.5 + Math.random() * 2) * TILE,
      }));
      for (const a of (p.animals || [])) {
        a.x = a.kind === 'chicken' ? (PASTURE.x + 2 + Math.random() * 3.5) * TILE : (PASTURE.x + 8 + Math.random() * 4) * TILE;
        a.y = (PASTURE.y + 2 + Math.random() * 3) * TILE;
      }
      for (const id of ['suzuran', 'oak', 'captain']) {
        if (p.npcs?.[id]) {
          const s0 = CHARACTERS[id].schedule[0];
          p.npcs[id].x = s0.x * TILE; p.npcs[id].y = s0.y * TILE; p.npcs[id].spot = s0.spot;
        }
      }
      if (p.player) {
        p.player.x = (BUILDINGS.house.doorX + 0.5) * TILE;
        p.player.y = (BUILDINGS.house.doorY + 1.2) * TILE;
      }
    }
    if (!p.props || (p.layoutRev || 0) < 2) {
      const freshLayout = buildValleyLayout();
      // Preserve player's tilled soils/crops while updating roads/trees/props/decors cleanly!
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const ot = p.tiles[y]?.[x];
          if (ot && (ot.soil > 0 || ot.crop)) {
            freshLayout.tiles[y][x].soil = ot.soil;
            freshLayout.tiles[y][x].crop = ot.crop;
            freshLayout.tiles[y][x].fertilized = ot.fertilized;
            freshLayout.tiles[y][x].emptyTilledDays = ot.emptyTilledDays || 0;
          }
        }
      }
      p.tiles = freshLayout.tiles;
      p.trees = freshLayout.trees;
      p.props = freshLayout.props;
      p.decors = freshLayout.decors;
      p.layoutRev = 2;
      if (p.player && isBlocked(p, Math.floor(p.player.x / TILE), Math.floor(p.player.y / TILE), false)) {
        p.player.x = (BUILDINGS.house.doorX + 0.5) * TILE;
        p.player.y = (BUILDINGS.house.doorY + 1.2) * TILE;
      }
    }
    p.version = 6;
    p.mood = typeof p.mood === 'number' ? p.mood : 75;
    p.career = p.career || 'designer';
    p.prologueDone = p.prologueDone !== undefined ? p.prologueDone : true;
    p.endingChoice = p.endingChoice || null;
    p.virtualJoystick = !!p.virtualJoystick;
    p.leftClickAutoTool = !!p.leftClickAutoTool;
    if (typeof p.lastToolSlot !== 'number' || p.lastToolSlot < 0 || p.lastToolSlot > 8) {
      p.lastToolSlot = typeof p.selectedSlot === 'number' && p.selectedSlot >= 0 && p.selectedSlot <= 8 ? p.selectedSlot : 0;
    }
    if (typeof p.selectedSlot !== 'number' || p.selectedSlot < -1 || p.selectedSlot > 8) p.selectedSlot = -1;
    p.windmillProject = p.windmillProject || { vinesCleared: !!p.chaptersDone?.ch1, bladesFixed: !!p.chaptersDone?.ch2, mountedPages: [...(p.windPages || [])] };
    p.coopTroughFilled = !!p.coopTroughFilled;
    p.barnTroughFilled = !!p.barnTroughFilled;
    p.storageBox = p.storageBox || [];
    p.decorState = p.decorState || {};
    p.marketStall = p.marketStall || { slots: [], soldToday: 0 };
    p.hasUnreadMail = p.hasUnreadMail !== undefined ? p.hasUnreadMail : false;
    for (const st of Object.values(p.stations || {})) if (!st.queue) st.queue = [];
    p.buffs = p.buffs || { speed: 0, bond: 0, luck: 0 };
    p.eggBasket = p.eggBasket || [];
    p.calfNest = p.calfNest || { active: false, daysLeft: 0 };
    p.decorInventory = p.decorInventory || {};
    p.creekSpots = p.creekSpots || generateCreekSpots();
    p.bottlesRead = p.bottlesRead || [];
    p.windPages = p.windPages || [];
    p.chaptersDone = p.chaptersDone || {};
    p.pendingStoryQueue = p.pendingStoryQueue || [];
    p.phoneMessages = p.phoneMessages || [{ from: '铃兰', tag: 'village', text: '欢迎回来，老屋和风车都在等你呢。', day: p.day || 1 }];
    p.diaryEntries = p.diaryEntries || [];
    p.todayLog = p.todayLog || { harvested: [], cooked: [], chatted: [], fished: 0, lastHarvestedCrop: null, tilledCount: 0, wateredCount: 0, plantedCount: 0 };
    p.npcs = p.npcs || {};
    for (const id of ['suzuran', 'oak', 'captain']) {
      if (!p.npcs[id]) {
        const s0 = CHARACTERS[id].schedule[0];
        p.npcs[id] = { friendship: 18, chattedToday: false, giftedToday: false, x: s0.x * TILE, y: s0.y * TILE, spot: s0.spot };
      }
    }
    p.player.path = [];
    p.player.pendingClick = null;
    p.player.pendingIntent = null;
    for (const a of (p.animals || [])) a.path = [];
    return p;
  }

  function applyOfflineBonus(p) {
    if (!p.lastSavedAt) return null;
    const elapsedMin = Math.floor((Date.now() - p.lastSavedAt) / 60000);
    if (elapsedMin < 15) return null;
    let finishedCrafts = 0;
    for (const st of Object.values(p.stations || {})) {
      if (st?.recipeId && !st.ready) {
        st.elapsed = Math.min(st.duration, (st.elapsed || 0) + elapsedMin * 60);
        if (st.elapsed >= st.duration) {
          const r = RECIPES.find((x) => x.id === st.recipeId);
          if (r) { st.ready = { itemId: r.output, count: r.outCount, quality: st.quality || 0 }; st.recipeId = null; finishedCrafts++; }
        }
      }
    }
    const hayGift = elapsedMin >= 60 ? Math.min(4, Math.floor(elapsedMin / 60)) : 0;
    if (hayGift > 0) p.hay = (p.hay || 0) + hayGift;
    return finishedCrafts > 0 || hayGift > 0 ? { elapsedMin, finishedCrafts, hayGift } : null;
  }

  function loadGame() {
    for (const k of [SAVE_KEY, SAVE_BAK_KEY, LEGACY_V5_KEY, LEGACY_V4_KEY, LEGACY_V3_KEY]) {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        const p = normalizeState(JSON.parse(raw));
        if (p) {
          const offline = applyOfflineBonus(p);
          p._offlineBonus = offline;
          return p;
        }
      } catch { /* try backup/legacy */ }
    }
    return null;
  }

  function exportSaveCode(state) {
    try {
      const json = JSON.stringify(state);
      return btoa(unescape(encodeURIComponent(json)));
    } catch { return ''; }
  }

  function importSaveCode(code) {
    try {
      const json = decodeURIComponent(escape(atob(code.trim())));
      const p = normalizeState(JSON.parse(json));
      if (!p) return null;
      saveGame(p);
      return p;
    } catch { return null; }
  }

  function clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(SAVE_BAK_KEY);
      localStorage.removeItem(LEGACY_V5_KEY);
      localStorage.removeItem(LEGACY_V4_KEY);
      localStorage.removeItem(LEGACY_V3_KEY);
    } catch { /* ignore */ }
  }

  FG.world = {
    createInitialState, recordDiscovery, getFarmLevel, getNextLevel,
    isMarketDay, hasAdultCow, generateOrders, generateCreekSpots,
    isBlocked, findPath, getDirtMask, getSoilMask, getFenceMask, isSprinklerCovered,
    addBagItem, removeBagItem, getExactBagCount, getBagCount, consumeIngredient,
    addBadges, animalCap, spawnAnimal, adoptAnimal, rehomeAnimal,
    startRecipe, collectStation, canCompleteOrder, deliverOrder,
    grantWindPage, checkStoryProgress, getWindmillSpeed, applySprinklers,
    storeToBox, takeFromBox,
    updateNpcSchedules, getNpcDialogue, composeDiaryEntry,
    performDayTick, saveGame, loadGame, exportSaveCode, importSaveCode, clearSave, hash2,
  };
})();
