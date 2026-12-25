(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const {
    TILE, MAP_W, MAP_H, CROPS, ITEMS, STATIONS, RECIPES, PERSONALITIES,
    ANIMALS, FARM_LEVELS, ORDER_TEMPLATES, QUALITY_MULT, SEASONS,
    BUILDINGS, FARM_PLOT, PASTURE, SAVE_KEY,
  } = FG.CONST;

  function hash2(x, y) {
    let n = x * 374761393 + y * 668265263;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) % 1000;
  }

  function pickVariant(kind, boostRare = false) {
    const list = ANIMALS[kind].variants;
    const weights = list.map((v, i) => (boostRare && i === list.length - 1 ? v.weight * 2 : v.weight));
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
    let current = FARM_LEVELS[0];
    for (const lv of FARM_LEVELS) {
      if (badges >= lv.badges) current = lv;
    }
    return current;
  }

  function getNextLevel(badges) {
    return FARM_LEVELS.find((lv) => lv.badges > badges) || null;
  }

  function generateOrders(state, count = 3) {
    const lv = getFarmLevel(state.badges).level;
    const pool = ORDER_TEMPLATES.filter((t) => t.minLv <= lv);
    const picked = [];
    const usedCustomers = new Set();
    for (let i = 0; i < count; i++) {
      const avail = pool.filter((t) => !usedCustomers.has(t.customer));
      const src = avail.length > 0 ? avail : pool;
      const tmpl = src[Math.floor(Math.random() * src.length)];
      usedCustomers.add(tmpl.customer);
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

  function createInitialState() {
    const tiles = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = [];
      for (let x = 0; x < MAP_W; x++) {
        row.push({
          type: 'grass',
          variant: hash2(x, y) % 100 < 12 ? 3 : (hash2(x + 7, y + 3) % 3),
          soil: 0, // 0=none, 1=tilled, 2=watered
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
        for (let x = x1; x <= x2; x++) {
          if (tiles[y]?.[x]) tiles[y][x].type = 'dirt';
        }
      }
    };

    // Scenic dirt paths linking cottage, order board, farm, workshop yard, bell, pasture & shop
    paintDirt(5, 6, 10, 8);
    paintDirt(8, 7, 22, 7);
    paintDirt(15, 7, 17, 18);
    paintDirt(11, 11, 15, 15); // cozy workshop plaza!
    paintDirt(16, 17, 27, 18);
    paintDirt(22, 5, 23, 7);
    paintDirt(28, 6, 30, 7);

    // Gentle winding creek along southern edge
    for (let x = 0; x < MAP_W; x++) {
      const shift = Math.sin(x * 0.25) > 0.35 ? -1 : 0;
      const wy = 19 + shift;
      for (let dy = 0; dy <= 1; dy++) {
        if (tiles[wy + dy]?.[x]) tiles[wy + dy][x].type = 'water';
      }
    }
    for (let y = 18; y <= 20; y++) {
      for (let x = 1; x <= 4; x++) {
        if (tiles[y]?.[x]) tiles[y][x].type = 'water';
      }
    }
    for (let y = 18; y <= 21; y++) {
      for (let x = 15; x <= 17; x++) {
        if (tiles[y]?.[x]?.type === 'water') tiles[y][x].type = 'bridge';
      }
    }

    // Pasture fences with wide open gate
    for (let x = PASTURE.x; x < PASTURE.x + PASTURE.w; x++) {
      if (x < 22 || x > 24) tiles[PASTURE.y + PASTURE.h][x].fence = true;
    }
    for (let y = PASTURE.y; y <= PASTURE.y + PASTURE.h; y++) {
      if (y !== 7 && y !== 8) tiles[y][PASTURE.x - 1].fence = true;
    }

    // Starter cozy irrigated garden bed around a spinning bamboo sprinkler!
    for (let x = 4; x <= 6; x++) {
      for (let y = 10; y <= 12; y++) {
        if (!(x === 5 && y === 11)) {
          tiles[y][x].soil = 2; // already watered by the sprinkler!
        }
      }
    }
    // Immediate joy on Day 1: 1 mature radish + 1 mature wheat + 2 sprouts!
    tiles[10][4].crop = { id: 'radish', days: 2, qualityBoost: 0, harvestsLeft: 1 };
    tiles[10][5].crop = { id: 'radish', days: 1, qualityBoost: 0, harvestsLeft: 1 };
    tiles[10][6].crop = { id: 'wheat', days: 3, qualityBoost: 0, harvestsLeft: 1 };
    tiles[12][4].crop = { id: 'carrot', days: 1, qualityBoost: 0, harvestsLeft: 1 };

    // Lush wild grass patches
    const wildSpots = [
      [19, 8], [20, 8], [21, 9], [22, 10], [23, 9], [24, 11], [26, 8], [27, 9], [28, 10], [29, 8], [30, 10], [25, 11],
      [18, 14], [19, 15], [20, 14], [21, 15], [22, 14],
      [1, 11], [1, 14], [10, 17], [11, 17], [12, 17],
    ];
    for (const [x, y] of wildSpots) {
      if (tiles[y]?.[x] && tiles[y][x].type === 'grass' && tiles[y][x].soil === 0 && !tiles[y][x].fence) {
        tiles[y][x].wildGrass = true;
      }
    }

    const trees = [
      { x: 0, y: 2, s: 0 }, { x: 12, y: 2, s: 1 }, { x: 14, y: 1, s: 0 }, { x: 16, y: 3, s: 1 },
      { x: 0, y: 15, s: 1 }, { x: 32, y: 7, s: 0 }, { x: 32, y: 13, s: 1 },
      { x: 30, y: 16, s: 0 }, { x: 20, y: 16, s: 1 }, { x: 6, y: 17, s: 0 }, { x: 12, y: 4, s: 1 },
    ];

    const decors = [
      { id: 'flower_bed', x: 8, y: 8 },
      { id: 'hay_bale', x: 26, y: 7 },
      { id: 'lantern', x: 14, y: 10 },
      { id: 'lantern', x: 19, y: 12 },
    ];

    const starterAnimals = [
      {
        uid: 'a_1',
        kind: 'chicken',
        name: '团子',
        variant: 'white',
        personality: 'clingy',
        stage: 'adult',
        ageDays: 3,
        friendship: 36,
        mood: 88,
        fedToday: true,
        pettedToday: false,
        snackToday: false,
        productReady: false,
        fertCounter: 0,
        curiousTimer: 16,
        singTimer: 14,
        x: 22.5 * TILE,
        y: 9.0 * TILE,
        facing: -1,
        state: 'idle',
        stateTimer: 1.2,
        targetX: 0,
        targetY: 0,
        animTimer: 0,
        bounce: 0,
      },
      {
        uid: 'a_2',
        kind: 'chicken',
        name: '布丁',
        variant: 'cream',
        personality: 'singer',
        stage: 'baby',
        ageDays: 1,
        friendship: 24,
        mood: 85,
        fedToday: true,
        pettedToday: false,
        snackToday: false,
        productReady: false,
        fertCounter: 0,
        curiousTimer: 18,
        singTimer: 8,
        x: 24.0 * TILE,
        y: 9.8 * TILE,
        facing: 1,
        state: 'idle',
        stateTimer: 1.8,
        targetX: 0,
        targetY: 0,
        animTimer: 0,
        bounce: 0,
      },
    ];

    const state = {
      version: 2,
      day: 1,
      seasonIdx: 0,
      minuteOfDay: 7 * 60,
      weather: 'sunny',
      gold: 160,
      badges: 0,
      hay: 10,
      upgrades: {
        coopLevel: 1,
        barnLevel: 1,
      },
      selectedSlot: 0,
      activeSeed: 'radish',
      seeds: {
        radish: 5,
        wheat: 3,
        carrot: 2,
        tomato: 0,
        strawberry: 1,
        sunflower: 0,
      },
      sprinklerInventory: 0,
      sprinklers: [{ x: 5, y: 11 }], // Starter bamboo windmill sprinkler!
      incubator: {
        active: false,
        daysLeft: 0,
      },
      stations: {
        skillet: { recipeId: null, elapsed: 0, duration: 0, ready: null },
        churn: { recipeId: null, elapsed: 0, duration: 0, ready: null },
        compost: { recipeId: null, elapsed: 0, duration: 0, ready: null },
      },
      bellSwingTimer: 0,
      bag: [
        { id: 'wheat', quality: 0, count: 1 },
      ],
      orders: [],
      ordersCompleted: 0,
      discovered: {
        crops: {},
        items: { wheat: true },
        coats: { chicken_white: true, chicken_cream: true },
        personalities: { clingy: true, singer: true },
      },
      lastSummary: null,
      stats: {
        harvested: 0,
        eggsPicked: 0,
        milked: 0,
        cooked: 0,
        hatched: 0,
        ordersDone: 0,
      },
      nextAnimalNum: 3,
      tiles,
      trees,
      decors,
      animals: starterAnimals,
      groundItems: [
        {
          uid: 'g_starter_egg',
          kind: 'egg',
          quality: 0,
          x: 21.6 * TILE,
          y: 6.8 * TILE,
          bobPhase: 0.4,
        },
      ],
      player: {
        x: 7.5 * TILE,
        y: 8.5 * TILE,
        dir: 0,
        moving: false,
        step: 0,
        animTimer: 0,
        actionTimer: 0,
        actionKind: '',
        targetTile: null,
        pendingClick: null,
        bounce: 0,
      },
    };

    state.orders = generateOrders(state, 3);
    return state;
  }

  function recordDiscovery(state, kind, key) {
    if (!state.discovered) return false;
    if (!state.discovered[kind]) state.discovered[kind] = {};
    if (state.discovered[kind][key]) return false;
    state.discovered[kind][key] = true;
    return true;
  }

  function isBlocked(state, tx, ty, forAnimal = false) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    const tile = state.tiles[ty][tx];
    if (tile.type === 'water') return true;
    if (tile.fence) return true;

    for (const [key, b] of Object.entries(BUILDINGS)) {
      if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) {
        if (forAnimal && key === 'incubator') continue;
        return true;
      }
    }
    for (const st of Object.values(STATIONS)) {
      if (tx === st.x && ty === st.y) return true;
    }
    for (const tr of state.trees) {
      if (tx === tr.x + 1 && ty === tr.y + 2) return true;
    }
    for (const d of state.decors) {
      if (d.id === 'hay_bale' && tx === d.x && ty === d.y) return true;
    }
    return false;
  }

  function getDirtMask(state, tx, ty) {
    let m = 0;
    const ok = (x, y) => {
      const t = state.tiles[y]?.[x];
      return t && (t.type === 'dirt' || t.type === 'bridge');
    };
    if (ok(tx, ty - 1)) m |= 1;
    if (ok(tx + 1, ty)) m |= 2;
    if (ok(tx, ty + 1)) m |= 4;
    if (ok(tx - 1, ty)) m |= 8;
    return m;
  }

  function getSoilMask(state, tx, ty) {
    let m = 0;
    const ok = (x, y) => {
      const t = state.tiles[y]?.[x];
      return t && t.soil > 0;
    };
    if (ok(tx, ty - 1)) m |= 1;
    if (ok(tx + 1, ty)) m |= 2;
    if (ok(tx, ty + 1)) m |= 4;
    if (ok(tx - 1, ty)) m |= 8;
    return m;
  }

  function getFenceMask(state, tx, ty) {
    let m = 0;
    const ok = (x, y) => {
      const t = state.tiles[y]?.[x];
      return t && t.fence;
    };
    if (ok(tx, ty - 1)) m |= 1;
    if (ok(tx + 1, ty)) m |= 2;
    if (ok(tx, ty + 1)) m |= 4;
    if (ok(tx - 1, ty)) m |= 8;
    return m;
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

  function consumeAnyQuality(state, id, count) {
    if (id === 'hay') {
      if (state.hay < count) return false;
      state.hay -= count;
      return true;
    }
    if (getBagCount(state, id) < count) return false;
    let left = count;
    for (let q = 0; q <= 2 && left > 0; q++) {
      const row = state.bag.find((b) => b.id === id && b.quality === q);
      if (!row) continue;
      const take = Math.min(left, row.count);
      row.count -= take;
      left -= take;
      if (row.count <= 0) state.bag = state.bag.filter((b) => b !== row);
    }
    return left === 0;
  }

  function getBagCount(state, id) {
    if (id === 'hay') return state.hay;
    return state.bag.filter((b) => b.id === id).reduce((s, b) => s + b.count, 0);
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
    const variant = options.variant || pickVariant(kind, lv >= 4);
    const personality = options.personality || pickPersonality();
    const usedNames = new Set(state.animals.map((a) => a.name));
    const name = options.name || def.defaultNames.find((n) => !usedNames.has(n)) || `${def.name}${state.nextAnimalNum}`;
    const spawnX = options.x !== undefined ? options.x : (kind === 'chicken' ? (22 + Math.random() * 2) * TILE : (28 + Math.random() * 2.5) * TILE);
    const spawnY = options.y !== undefined ? options.y : (kind === 'chicken' ? (7.5 + Math.random() * 2) * TILE : (8 + Math.random() * 2.5) * TILE);

    const a = {
      uid: `a_${state.nextAnimalNum++}`,
      kind,
      name,
      variant,
      personality,
      stage: 'baby',
      ageDays: 0,
      friendship: 22,
      mood: 88,
      fedToday: true,
      pettedToday: false,
      snackToday: false,
      productReady: false,
      fertCounter: 0,
      curiousTimer: 12 + Math.random() * 12,
      singTimer: 10 + Math.random() * 10,
      x: spawnX,
      y: spawnY,
      facing: Math.random() < 0.5 ? -1 : 1,
      state: 'happy',
      stateTimer: 1.5,
      targetX: spawnX,
      targetY: spawnY,
      animTimer: 0,
      bounce: 1,
    };
    state.animals.push(a);
    recordDiscovery(state, 'coats', `${kind}_${variant}`);
    recordDiscovery(state, 'personalities', personality);
    return a;
  }

  function adoptAnimal(state, kind) {
    const def = ANIMALS[kind];
    if (!def) return { ok: false, msg: '未知牲畜' };
    const current = state.animals.filter((a) => a.kind === kind).length;
    const cap = animalCap(state, kind);
    if (current >= cap) {
      return { ok: false, msg: `${kind === 'chicken' ? '鸡舍' : '牛棚'}已满 (${current}/${cap})，先扩建或升级牧场吧！` };
    }
    if (state.gold < def.price) {
      return { ok: false, msg: `金币不足，需要 ${def.price}G` };
    }
    state.gold -= def.price;
    const a = spawnAnimal(state, kind);
    const varLabel = def.variants.find((v) => v.id === a.variant)?.label || '';
    const pLabel = PERSONALITIES[a.personality]?.name || '';
    return { ok: true, animal: a, msg: `迎来新伙伴「${a.name}」（${varLabel} · ${pLabel}）！` };
  }

  function startRecipe(state, recipeId) {
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r) return { ok: false, msg: '配方不存在' };
    const st = state.stations[r.station];
    if (st.recipeId || st.ready) return { ok: false, msg: '工坊正在忙碌或有成品待领取！' };
    if (getFarmLevel(state.badges).level < r.unlockLevel) {
      return { ok: false, msg: `需要牧场达到 Lv.${r.unlockLevel}` };
    }
    for (const [id, need] of Object.entries(r.inputs)) {
      if (getBagCount(state, id) < need) {
        return { ok: false, msg: `材料不足：${ITEMS[id]?.name || id} ×${need}` };
      }
    }
    for (const [id, need] of Object.entries(r.inputs)) {
      consumeAnyQuality(state, id, need);
    }
    st.recipeId = r.id;
    st.elapsed = 0;
    st.duration = r.duration;
    st.ready = null;
    return { ok: true, recipe: r };
  }

  function collectStation(state, stationId) {
    const st = state.stations[stationId];
    if (!st || !st.ready) return null;
    const { itemId, count } = st.ready;
    addBagItem(state, itemId, 0, count);
    state.stats.cooked += count;
    st.ready = null;
    st.recipeId = null;
    st.elapsed = 0;
    st.duration = 0;
    return { itemId, count };
  }

  function canCompleteOrder(state, order) {
    if (!order || order.done) return false;
    return Object.entries(order.items).every(([id, need]) => getBagCount(state, id) >= need);
  }

  function deliverOrder(state, orderUid, ui) {
    const order = state.orders.find((o) => o.uid === orderUid);
    if (!canCompleteOrder(state, order)) return { ok: false, msg: '材料还没凑齐哦！' };
    for (const [id, need] of Object.entries(order.items)) {
      consumeAnyQuality(state, id, need);
    }
    order.done = true;
    state.gold += order.gold;
    state.ordersCompleted += 1;
    state.stats.ordersDone += 1;
    if (order.bonusSeed) {
      state.seeds[order.bonusSeed] = (state.seeds[order.bonusSeed] || 0) + 1;
    }
    addBadges(state, order.badges, ui);
    return { ok: true, order };
  }

  function applySprinklers(state) {
    let watered = 0;
    for (const sp of state.sprinklers) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const t = state.tiles[sp.y + dy]?.[sp.x + dx];
          if (t && t.soil > 0 && t.soil < 2) {
            t.soil = 2;
            watered++;
          }
        }
      }
    }
    return watered;
  }

  function placeDecor(state, id) {
    const spots = [
      [14, 11], [14, 15], [18, 12], [18, 16], [10, 8], [13, 8], [19, 17],
      [21, 14], [24, 15], [30, 14], [1, 16], [8, 17], [13, 17], [2, 17],
    ];
    for (const [x, y] of spots) {
      const taken = state.decors.some((d) => d.x === x && d.y === y);
      if (!taken && !isBlocked(state, x, y, false)) {
        state.decors.push({ id, x, y });
        return true;
      }
    }
    state.decors.push({ id, x: 14, y: 12 + (state.decors.length % 4) });
    return true;
  }

  function rollWeather() {
    const r = Math.random();
    if (r < 0.62) return 'sunny';
    if (r < 0.84) return 'breeze';
    return 'rain';
  }

  function performDayTick(state) {
    state.day += 1;
    state.seasonIdx = Math.floor((state.day - 1) / 14) % SEASONS.length;
    state.minuteOfDay = 6 * 60 + 30;
    state.weather = rollWeather();

    // 1. Crops growth + moisture reset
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
        } else if (t.soil > 0) {
          t.emptyTilledDays += 1;
          if (t.emptyTilledDays >= 4) {
            t.soil = 0;
            t.fertilized = false;
            t.emptyTilledDays = 0;
          }
        }
        if (t.soil > 0) t.soil = state.weather === 'rain' ? 2 : 1;

        if (state.weather !== 'rain' && t.wildGrass && Math.random() < 0.14) {
          const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          const [dx, dy] = dirs[Math.floor(Math.random() * 4)];
          const nx = x + dx;
          const ny = y + dy;
          const nt = state.tiles[ny]?.[nx];
          const inFarm = nx >= FARM_PLOT.x && nx < FARM_PLOT.x + FARM_PLOT.w && ny >= FARM_PLOT.y && ny < FARM_PLOT.y + FARM_PLOT.h;
          if (nt && nt.type === 'grass' && nt.soil === 0 && !nt.wildGrass && !nt.fence && !inFarm && !isBlocked(state, nx, ny, true)) {
            nt.wildGrass = true;
          }
        }
      }
    }

    // 2. Bamboo sprinklers auto-water 3x3!
    const sprinklerWatered = applySprinklers(state);

    // 3. Incubator egg hatching!
    let hatchedName = null;
    if (state.incubator.active) {
      state.incubator.daysLeft -= 1;
      if (state.incubator.daysLeft <= 0) {
        state.incubator.active = false;
        state.incubator.daysLeft = 0;
        const chCount = state.animals.filter((a) => a.kind === 'chicken').length;
        if (chCount < animalCap(state, 'chicken')) {
          const baby = spawnAnimal(state, 'chicken', { x: 21.2 * TILE, y: 6.4 * TILE });
          hatchedName = baby.name;
          state.stats.hatched += 1;
        }
      }
    }

    // 4. Animal overnight tick
    const grownAnimals = [];
    let eggsSpawned = 0;
    let fertDropped = 0;
    const lv = getFarmLevel(state.badges).level;

    for (const a of state.animals) {
      if (!a.fedToday) {
        const need = ANIMALS[a.kind].feedNeed;
        if (state.hay >= need) {
          state.hay -= need;
          a.fedToday = true;
          a.mood = Math.min(100, a.mood + 8);
        } else {
          a.mood = Math.max(20, a.mood - 20);
        }
      }

      if (a.fedToday && a.stage === 'baby') {
        a.ageDays += lv >= 4 ? 2 : 1;
        if (a.ageDays >= ANIMALS[a.kind].growDays) {
          a.stage = 'adult';
          grownAnimals.push(a.name);
        }
      }

      if (a.fedToday) {
        let base = 70;
        if (a.pettedToday) base += 18;
        if (a.snackToday) base += 14;
        a.mood = Math.min(100, Math.round(a.mood * 0.3 + base * 0.7));
      }

      a.productReady = false;
      if (a.stage === 'adult' && a.fedToday) {
        const score = a.friendship * 0.6 + a.mood * 0.4;
        const quality = score >= 80 ? 2 : score >= 45 ? 1 : 0;
        const doubleDrop = a.personality === 'foodie' && Math.random() < 0.32 ? 2 : 1;

        if (a.kind === 'chicken') {
          for (let d = 0; d < doubleDrop; d++) {
            if (state.groundItems.length >= 18) break;
            const isGold = quality === 2 && Math.random() < 0.45;
            state.groundItems.push({
              uid: `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              kind: isGold ? 'golden_egg' : 'egg',
              quality,
              x: (21.3 + Math.random() * 3.4) * TILE,
              y: (6.3 + Math.random() * 2.1) * TILE,
              bobPhase: Math.random() * Math.PI * 2,
            });
            eggsSpawned++;
          }
        } else if (a.kind === 'cow') {
          a.productReady = true;
          a.milkQuality = quality;
          a.milkGolden = quality === 2 && Math.random() < 0.45;
          a.milkDouble = doubleDrop;
        }
      }

      if (a.fedToday) {
        a.fertCounter = (a.fertCounter || 0) + 1;
        if (a.fertCounter >= ANIMALS[a.kind].fertEveryDays && state.groundItems.length < 18) {
          a.fertCounter = 0;
          state.groundItems.push({
            uid: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'fertilizer',
            quality: 0,
            x: a.x + (Math.random() - 0.5) * 14,
            y: a.y + (Math.random() - 0.5) * 10,
            bobPhase: Math.random() * Math.PI * 2,
          });
          fertDropped++;
        }
      }

      a.fedToday = false;
      a.pettedToday = false;
      a.snackToday = false;
      a.state = 'idle';
      a.stateTimer = 0.8 + Math.random() * 2;
      if (a.kind === 'chicken') {
        a.x = (20.8 + Math.random() * 3.8) * TILE;
        a.y = (state.weather === 'rain' ? 6.0 : 6.6 + Math.random() * 4.0) * TILE;
      } else {
        a.x = (26.5 + Math.random() * 4.2) * TILE;
        a.y = (state.weather === 'rain' ? 7.0 : 7.5 + Math.random() * 4.0) * TILE;
      }
    }

    // 5. Refresh incomplete daily orders!
    state.orders = generateOrders(state, 3);

    // 6. Gentle care gift if totally broke
    let giftMsg = '';
    const totalSeeds = Object.values(state.seeds).reduce((s, n) => s + n, 0);
    const hasCrops = state.tiles.some((r) => r.some((t) => !!t.crop));
    if (state.gold < 15 && totalSeeds === 0 && !hasCrops && state.bag.length === 0) {
      state.seeds.radish += 3;
      state.hay += 4;
      giftMsg = '镇上的面包师悄悄送来了 3 包萝卜种子和 4 份干草！';
    }

    state.player.x = (BUILDINGS.house.doorX + 0.5) * TILE;
    state.player.y = (BUILDINGS.house.doorY + 0.8) * TILE;
    state.player.dir = 0;
    state.player.targetTile = null;
    state.player.pendingClick = null;

    state.lastSummary = {
      day: state.day,
      weatherToday: state.weather,
      grownCount,
      sprinklerWatered,
      hatchedName,
      grownAnimals,
      eggsSpawned,
      fertDropped,
      giftMsg,
    };

    saveGame(state);
    return state.lastSummary;
  }

  function saveGame(state) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 2 || !parsed.tiles) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  }

  FG.world = {
    createInitialState,
    recordDiscovery,
    getFarmLevel,
    getNextLevel,
    isBlocked,
    getDirtMask,
    getSoilMask,
    getFenceMask,
    addBagItem,
    removeBagItem,
    consumeAnyQuality,
    getBagCount,
    addBadges,
    animalCap,
    spawnAnimal,
    adoptAnimal,
    startRecipe,
    collectStation,
    canCompleteOrder,
    deliverOrder,
    applySprinklers,
    placeDecor,
    performDayTick,
    saveGame,
    loadGame,
    clearSave,
    hash2,
  };
})();
