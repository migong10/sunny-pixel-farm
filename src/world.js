(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const {
    MAP_W, MAP_H, CROPS, ITEMS, QUALITY_MULT, ANIMALS, SEASONS,
    BUILDINGS, FARM_PLOT, PASTURE, GOALS, SAVE_KEY,
  } = FG.CONST;

  function hash2(x, y) {
    let n = x * 374761393 + y * 668265263;
    n = (n ^ (n >> 13)) * 1274126177;
    return ((n ^ (n >> 16)) >>> 0) % 1000;
  }

  function pickVariant(kind) {
    const list = ANIMALS[kind].variants;
    const total = list.reduce((s, v) => s + v.weight, 0);
    let r = Math.random() * total;
    for (const v of list) {
      r -= v.weight;
      if (r <= 0) return v.id;
    }
    return list[0].id;
  }

  function createInitialState() {
    const tiles = [];
    for (let y = 0; y < MAP_H; y++) {
      const row = [];
      for (let x = 0; x < MAP_W; x++) {
        row.push({
          type: 'grass', // grass | dirt | water | bridge
          variant: hash2(x, y) % 100 < 12 ? 3 : (hash2(x + 7, y + 3) % 3),
          soil: 0, // 0=none, 1=tilled, 2=watered
          emptyTilledDays: 0,
          fertilized: false,
          wildGrass: false,
          crop: null, // { id, days, qualityBoost, harvestsLeft }
          fence: false,
        });
      }
      tiles.push(row);
    }

    const paintDirt = (x1, y1, x2, y2) => {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          if (tiles[y] && tiles[y][x]) tiles[y][x].type = 'dirt';
        }
      }
    };

    // Scenic dirt paths linking house, farm, pasture, bridge & shop
    paintDirt(5, 6, 7, 8);
    paintDirt(5, 7, 22, 7); // main sunny lane
    paintDirt(15, 7, 17, 18); // vertical central lane
    paintDirt(16, 17, 27, 18); // road to shop kiosk
    paintDirt(22, 5, 23, 7); // path to coop
    paintDirt(28, 6, 30, 7); // path to barn
    paintDirt(8, 6, 10, 6); // well apron

    // Gentle winding creek along southern edge (y=19..20)
    for (let x = 0; x < MAP_W; x++) {
      const shift = Math.sin(x * 0.25) > 0.35 ? -1 : 0;
      const wy = 19 + shift;
      for (let dy = 0; dy <= 1; dy++) {
        const y = wy + dy;
        if (tiles[y] && tiles[y][x]) tiles[y][x].type = 'water';
      }
    }
    // Small lily pond corner near west-south
    for (let y = 18; y <= 20; y++) {
      for (let x = 1; x <= 4; x++) {
        if (tiles[y]?.[x]) tiles[y][x].type = 'water';
      }
    }
    // Wooden bridge crossing central path
    for (let y = 18; y <= 21; y++) {
      for (let x = 15; x <= 17; x++) {
        if (tiles[y]?.[x]?.type === 'water') tiles[y][x].type = 'bridge';
      }
    }

    // Pasture cozy fences (with open wide gate at x=18..19, y=9..10? No, keep south gate open)
    for (let x = PASTURE.x; x < PASTURE.x + PASTURE.w; x++) {
      // Leave bottom entrance at x=22..24 open so player & animals stroll naturally
      if (x < 22 || x > 24) {
        tiles[PASTURE.y + PASTURE.h][x].fence = true;
      }
    }
    for (let y = PASTURE.y; y <= PASTURE.y + PASTURE.h; y++) {
      if (y !== 7 && y !== 8) {
        tiles[y][PASTURE.x - 1].fence = true;
      }
    }

    // Starter tilled plot & 2 radishes ready soon!
    for (let x = 4; x <= 6; x++) {
      for (let y = 10; y <= 11; y++) {
        tiles[y][x].soil = 1;
      }
    }
    tiles[10][4].crop = { id: 'radish', days: 1, qualityBoost: 0, harvestsLeft: 1 };
    tiles[10][5].crop = { id: 'radish', days: 1, qualityBoost: 0, harvestsLeft: 1 };

    // Lush wild grass patches (free hay source + grazing food!)
    const wildSpots = [
      [19, 8], [20, 8], [21, 9], [22, 10], [23, 9], [24, 11], [26, 8], [27, 9], [28, 10], [29, 8], [30, 10], [25, 11],
      [18, 14], [19, 15], [20, 14], [21, 15], [22, 14],
      [1, 11], [2, 12], [1, 14], [2, 15], [10, 18], [11, 18], [12, 17],
    ];
    for (const [x, y] of wildSpots) {
      if (tiles[y]?.[x] && tiles[y][x].type === 'grass' && tiles[y][x].soil === 0 && !tiles[y][x].fence) {
        tiles[y][x].wildGrass = true;
      }
    }

    // Decorative anime oak trees framing the meadow
    const trees = [
      { x: 0, y: 2, s: 0 }, { x: 12, y: 2, s: 1 }, { x: 14, y: 1, s: 0 }, { x: 16, y: 3, s: 1 },
      { x: 1, y: 8, s: 0 }, { x: 0, y: 15, s: 1 }, { x: 32, y: 7, s: 0 }, { x: 32, y: 13, s: 1 },
      { x: 30, y: 16, s: 0 }, { x: 20, y: 16, s: 1 }, { x: 6, y: 17, s: 0 }, { x: 12, y: 4, s: 1 },
    ];

    const decors = [
      { id: 'flower_bed', x: 8, y: 8 },
      { id: 'hay_bale', x: 26, y: 7 },
      { id: 'lantern', x: 14, y: 7 },
    ];

    const starterChicken = {
      uid: 'a_1',
      kind: 'chicken',
      name: '团子',
      variant: 'white',
      stage: 'baby',
      ageDays: 2, // grows up on Day 2 morning!
      friendship: 28,
      mood: 82,
      fedToday: true,
      pettedToday: false,
      snackToday: false,
      productReady: false,
      fertCounter: 0,
      x: (22.5) * FG.CONST.TILE,
      y: (9.5) * FG.CONST.TILE,
      vx: 0, vy: 0,
      facing: 1,
      state: 'idle',
      stateTimer: 1.5,
      targetX: 0, targetY: 0,
      animTimer: 0,
      bounce: 0,
      blinkTimer: 2,
    };

    const state = {
      version: 1,
      day: 1,
      seasonIdx: 0, // changes every 14 days (cosmetic tint & autumn trees, no wither!)
      minuteOfDay: 6 * 60, // 06:00
      weather: 'sunny',
      gold: 120,
      hay: 8,
      stamina: 100,
      maxStamina: 100,
      waterLevel: 16,
      maxWater: 16,
      upgrades: {
        copperCan: false,
        coopLevel: 1, // cap 4 -> 8
        barnLevel: 1, // cap 3 -> 6
      },
      selectedSlot: 0,
      activeSeed: 'radish',
      seeds: {
        radish: 6,
        wheat: 3,
        carrot: 0,
        tomato: 0,
        sunflower: 0,
      },
      bag: [
        // array of { id, quality, count }
      ],
      shippingBox: [
        // array of { id, quality, count }
      ],
      lastSummary: null,
      goalsDone: {},
      stats: {
        harvested: 0,
        eggsPicked: 0,
        milked: 0,
        shippedGold: 0,
      },
      nextAnimalNum: 2,
      tiles,
      trees,
      decors,
      animals: [starterChicken],
      groundItems: [], // { uid, kind: 'egg'|'golden_egg'|'fertilizer', quality, x, y, bobPhase }
      player: {
        x: 7.5 * FG.CONST.TILE,
        y: 8.5 * FG.CONST.TILE,
        dir: 0, // 0=down,1=up,2=left,3=right
        moving: false,
        step: 0,
        animTimer: 0,
        actionTimer: 0,
        actionKind: '',
        targetTile: null, // click-to-walk target
        pendingClick: null,
        bounce: 0,
      },
    };

    return state;
  }

  function isBlocked(state, tx, ty, forAnimal = false) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    const tile = state.tiles[ty][tx];
    if (tile.type === 'water') return true;
    if (tile.fence && !forAnimal) return true;
    if (tile.fence && forAnimal) return true;

    // Buildings footprint
    for (const [key, b] of Object.entries(BUILDINGS)) {
      if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) {
        return true;
      }
      void key;
    }

    // Tree trunks
    for (const tr of state.trees) {
      if (tx === tr.x + 1 && ty === tr.y + 2) return true;
    }

    // Decor collision (only solid hay bales)
    for (const d of state.decors) {
      if (d.id === 'hay_bale' && tx === d.x && ty === d.y) return true;
    }
    return false;
  }

  function getDirtMask(state, tx, ty) {
    let m = 0;
    const isDirt = (x, y) => {
      const t = state.tiles[y]?.[x];
      return t && (t.type === 'dirt' || t.type === 'bridge');
    };
    if (isDirt(tx, ty - 1)) m |= 1;
    if (isDirt(tx + 1, ty)) m |= 2;
    if (isDirt(tx, ty + 1)) m |= 4;
    if (isDirt(tx - 1, ty)) m |= 8;
    return m;
  }

  function getSoilMask(state, tx, ty) {
    let m = 0;
    const isSoil = (x, y) => {
      const t = state.tiles[y]?.[x];
      return t && t.soil > 0;
    };
    if (isSoil(tx, ty - 1)) m |= 1;
    if (isSoil(tx + 1, ty)) m |= 2;
    if (isSoil(tx, ty + 1)) m |= 4;
    if (isSoil(tx - 1, ty)) m |= 8;
    return m;
  }

  function getFenceMask(state, tx, ty) {
    let m = 0;
    const isFence = (x, y) => {
      const t = state.tiles[y]?.[x];
      return t && t.fence;
    };
    if (isFence(tx, ty - 1)) m |= 1;
    if (isFence(tx + 1, ty)) m |= 2;
    if (isFence(tx, ty + 1)) m |= 4;
    if (isFence(tx - 1, ty)) m |= 8;
    return m;
  }

  function addBagItem(state, id, quality = 0, count = 1) {
    const existing = state.bag.find((b) => b.id === id && b.quality === quality);
    if (existing) existing.count += count;
    else state.bag.push({ id, quality, count });
  }

  function removeBagItem(state, id, quality = 0, count = 1) {
    const idx = state.bag.findIndex((b) => b.id === id && b.quality === quality);
    if (idx === -1) return false;
    if (state.bag[idx].count < count) return false;
    state.bag[idx].count -= count;
    if (state.bag[idx].count <= 0) state.bag.splice(idx, 1);
    return true;
  }

  function getBagCount(state, id) {
    return state.bag.filter((b) => b.id === id).reduce((s, b) => s + b.count, 0);
  }

  function completeGoal(state, goalId) {
    if (state.goalsDone[goalId]) return null;
    const g = GOALS.find((x) => x.id === goalId);
    if (!g) return null;
    state.goalsDone[goalId] = true;
    state.gold += g.reward;
    return g;
  }

  function checkGoals(state) {
    const unlocked = [];
    const tryUnlock = (id, cond) => {
      if (cond && !state.goalsDone[id]) {
        const g = completeGoal(state, id);
        if (g) unlocked.push(g);
      }
    };
    tryUnlock('harvest_crop', state.stats.harvested >= 1);
    tryUnlock('pick_egg', state.stats.eggsPicked >= 1);
    tryUnlock('milk_cow', state.stats.milked >= 1);
    tryUnlock('ship_item', state.stats.shippedGold > 0);
    const chickens = state.animals.filter((a) => a.kind === 'chicken').length;
    const cows = state.animals.filter((a) => a.kind === 'cow').length;
    tryUnlock('adopt_cow', cows >= 1);
    tryUnlock('full_farm', chickens >= 3 && cows >= 2);
    return unlocked;
  }

  function animalCap(state, kind) {
    if (kind === 'chicken') return state.upgrades.coopLevel >= 2 ? 8 : 4;
    return state.upgrades.barnLevel >= 2 ? 6 : 3;
  }

  function adoptAnimal(state, kind) {
    const def = ANIMALS[kind];
    if (!def) return { ok: false, msg: '未知牲畜' };
    const current = state.animals.filter((a) => a.kind === kind).length;
    const cap = animalCap(state, kind);
    if (current >= cap) {
      return { ok: false, msg: `${kind === 'chicken' ? '鸡舍' : '牛棚'}已满 (${current}/${cap})，先去扩建吧！` };
    }
    if (state.gold < def.price) {
      return { ok: false, msg: `金币不足，需要 ${def.price}G` };
    }
    state.gold -= def.price;
    const variant = pickVariant(kind);
    const names = def.defaultNames;
    const usedNames = new Set(state.animals.map((a) => a.name));
    const name = names.find((n) => !usedNames.has(n)) || `${def.name}${state.nextAnimalNum}`;
    const spawnX = kind === 'chicken' ? (22 + Math.random() * 2) * FG.CONST.TILE : (28 + Math.random() * 2.5) * FG.CONST.TILE;
    const spawnY = kind === 'chicken' ? (7.5 + Math.random() * 2) * FG.CONST.TILE : (8 + Math.random() * 2.5) * FG.CONST.TILE;

    const animal = {
      uid: `a_${state.nextAnimalNum++}`,
      kind,
      name,
      variant,
      stage: 'baby',
      ageDays: 0,
      friendship: 20,
      mood: 85,
      fedToday: true, // welcome meal!
      pettedToday: false,
      snackToday: false,
      productReady: false,
      fertCounter: 0,
      x: spawnX,
      y: spawnY,
      vx: 0, vy: 0,
      facing: Math.random() < 0.5 ? -1 : 1,
      state: 'happy',
      stateTimer: 1.5,
      targetX: spawnX, targetY: spawnY,
      animTimer: 0,
      bounce: 1,
      blinkTimer: 1.5 + Math.random() * 2,
    };
    state.animals.push(animal);
    const varLabel = def.variants.find((v) => v.id === variant)?.label || '';
    return { ok: true, animal, varLabel, msg: `欢迎新伙伴「${name}」（${varLabel}）！` };
  }

  function rollWeather() {
    const r = Math.random();
    if (r < 0.65) return 'sunny';
    if (r < 0.85) return 'breeze';
    return 'rain';
  }

  function placeDecor(state, id) {
    const spots = [
      [14, 10], [14, 14], [18, 12], [18, 16], [9, 8], [12, 8], [19, 17],
      [21, 14], [24, 15], [30, 14], [3, 17], [8, 17], [13, 17], [2, 16],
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

  function performDayTick(state) {
    // 1. Settle Shipping Box
    const shippedLines = [];
    let shippedTotal = 0;
    for (const entry of state.shippingBox) {
      const item = ITEMS[entry.id];
      if (!item) continue;
      const unit = Math.round(item.sellPrice * QUALITY_MULT[entry.quality || 0]);
      const sum = unit * entry.count;
      shippedTotal += sum;
      shippedLines.push({
        id: entry.id,
        name: item.name,
        quality: entry.quality || 0,
        count: entry.count,
        sum,
      });
    }
    state.gold += shippedTotal;
    state.stats.shippedGold += shippedTotal;
    state.shippingBox = [];

    // 2. Advance day, season, weather
    state.day += 1;
    state.seasonIdx = Math.floor((state.day - 1) / 14) % SEASONS.length;
    state.minuteOfDay = 6 * 60;
    state.weather = rollWeather();
    state.stamina = state.maxStamina;

    // 3. Crops & Soil tick
    let grownCount = 0;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const t = state.tiles[y][x];
        if (t.crop) {
          const def = CROPS[t.crop.id];
          if (t.soil === 2) {
            let inc = 1;
            if (t.fertilized && Math.random() < 0.35) inc = 2;
            const prev = t.crop.days;
            t.crop.days = Math.min(def.growDays, t.crop.days + inc);
            if (t.fertilized) t.crop.qualityBoost = Math.min(2, (t.crop.qualityBoost || 0) + 1);
            if (t.crop.days > prev) grownCount++;
          }
          t.emptyTilledDays = 0;
        } else if (t.soil > 0) {
          t.emptyTilledDays += 1;
          if (t.emptyTilledDays >= 3) {
            t.soil = 0;
            t.fertilized = false;
            t.emptyTilledDays = 0;
          }
        }
        // Reset moisture; rain auto-waters!
        if (t.soil > 0) {
          t.soil = state.weather === 'rain' ? 2 : 1;
        }
        // Wild grass gentle spread on sunny days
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

    // 4. Animal overnight tick
    const grownAnimals = [];
    let eggsSpawned = 0;
    let fertDropped = 0;
    for (const a of state.animals) {
      // Auto-feed from hay stock if still hungry at end of day
      if (!a.fedToday) {
        const need = ANIMALS[a.kind].feedNeed;
        if (state.hay >= need) {
          state.hay -= need;
          a.fedToday = true;
          a.mood = Math.min(100, a.mood + 8);
        } else {
          a.mood = Math.max(15, a.mood - 22);
          a.friendship = Math.max(0, a.friendship - 3);
        }
      }

      // Grow only if fed
      if (a.fedToday && a.stage === 'baby') {
        a.ageDays += 1;
        if (a.ageDays >= ANIMALS[a.kind].growDays) {
          a.stage = 'adult';
          grownAnimals.push(a.name);
        }
      }

      // Morning mood refresh
      if (a.fedToday) {
        let base = 68;
        if (a.pettedToday) base += 18;
        if (a.snackToday) base += 14;
        a.mood = Math.min(100, Math.round(a.mood * 0.35 + base * 0.65));
      }

      // Produce if adult & fed
      a.productReady = false;
      if (a.stage === 'adult' && a.fedToday) {
        const score = a.friendship * 0.6 + a.mood * 0.4;
        const quality = score >= 80 ? 2 : score >= 45 ? 1 : 0;
        if (a.kind === 'chicken') {
          const isGold = quality === 2 && Math.random() < 0.45;
          const eggKind = isGold ? 'golden_egg' : 'egg';
          // Avoid pile-up of > 12 uncollected ground items
          if (state.groundItems.length < 18) {
            state.groundItems.push({
              uid: `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              kind: eggKind,
              quality,
              x: (21.5 + Math.random() * 3) * FG.CONST.TILE,
              y: (6.2 + Math.random() * 2) * FG.CONST.TILE,
              bobPhase: Math.random() * Math.PI * 2,
            });
            eggsSpawned++;
          }
        } else if (a.kind === 'cow') {
          a.productReady = true;
          a.milkQuality = quality;
          a.milkGolden = quality === 2 && Math.random() < 0.45;
        }
      }

      // Periodic organic fertilizer drop!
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

      // Reset daily interaction flags & wake animals outside coop/barn (or indoors on rain visually tucked near eaves)
      a.fedToday = false;
      a.pettedToday = false;
      a.snackToday = false;
      a.state = 'idle';
      a.stateTimer = 0.8 + Math.random() * 2;
      if (a.kind === 'chicken') {
        a.x = (20.8 + Math.random() * 3.8) * FG.CONST.TILE;
        a.y = (state.weather === 'rain' ? 6.0 : 6.5 + Math.random() * 4.2) * FG.CONST.TILE;
      } else {
        a.x = (26.5 + Math.random() * 4.2) * FG.CONST.TILE;
        a.y = (state.weather === 'rain' ? 7.0 : 7.5 + Math.random() * 4.0) * FG.CONST.TILE;
      }
    }

    // 5. Soft-lock protection gift!
    let giftMsg = '';
    const totalSeeds = Object.values(state.seeds).reduce((s, n) => s + n, 0);
    const hasCrops = state.tiles.some((r) => r.some((t) => !!t.crop));
    if (state.gold < 15 && totalSeeds === 0 && !hasCrops && state.bag.length === 0) {
      state.seeds.radish += 3;
      state.hay += 3;
      giftMsg = '邻村爷爷悄悄送来了 3 包萝卜种子和 3 份干草！';
    }

    // Place player gently outside cottage door
    state.player.x = (BUILDINGS.house.doorX + 0.5) * FG.CONST.TILE;
    state.player.y = (BUILDINGS.house.doorY + 0.7) * FG.CONST.TILE;
    state.player.dir = 0;
    state.player.targetTile = null;
    state.player.pendingClick = null;

    const newGoals = checkGoals(state);

    state.lastSummary = {
      dayClosed: state.day - 1,
      weatherToday: state.weather,
      shippedLines,
      shippedTotal,
      grownCount,
      grownAnimals,
      eggsSpawned,
      fertDropped,
      giftMsg,
      goalsUnlocked: newGoals.map((g) => g.title),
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
      if (!parsed || parsed.version !== 1 || !parsed.tiles) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
  }

  FG.world = {
    createInitialState,
    isBlocked,
    getDirtMask,
    getSoilMask,
    getFenceMask,
    addBagItem,
    removeBagItem,
    getBagCount,
    completeGoal,
    checkGoals,
    animalCap,
    adoptAnimal,
    placeDecor,
    performDayTick,
    saveGame,
    loadGame,
    clearSave,
    hash2,
  };
})();
