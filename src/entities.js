(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const { TILE, MAP_W, MAP_H, CROPS, ITEMS, ANIMALS, BUILDINGS, PASTURE, FARM_PLOT } = FG.CONST;

  class ParticleSystem {
    constructor() {
      this.list = [];
      this.floats = [];
      this.ambients = [];
      this.rainDrops = [];
      this.clouds = [];
      this.smokeTimer = 0;

      // Initialize drifting cozy clouds
      for (let i = 0; i < 4; i++) {
        this.clouds.push({
          x: Math.random() * MAP_W * TILE,
          y: Math.random() * MAP_H * TILE,
          w: 75 + Math.random() * 65,
          h: 36 + Math.random() * 24,
          speed: 7 + Math.random() * 5,
        });
      }
      // Butterflies / fireflies
      for (let i = 0; i < 12; i++) {
        this.ambients.push({
          x: (2 + Math.random() * (MAP_W - 4)) * TILE,
          y: (4 + Math.random() * (MAP_H - 6)) * TILE,
          phase: Math.random() * Math.PI * 2,
          speed: 10 + Math.random() * 10,
          color: i % 3 === 0 ? '#ffe578' : i % 3 === 1 ? '#ffb3cb' : '#fff7e6',
          dirX: Math.random() < 0.5 ? 1 : -1,
        });
      }
      // Rain particles
      for (let i = 0; i < 90; i++) {
        this.rainDrops.push({
          x: Math.random() * MAP_W * TILE,
          y: Math.random() * MAP_H * TILE,
          len: 6 + Math.random() * 5,
          speed: 180 + Math.random() * 60,
        });
      }
    }

    burst(x, y, kind, count = 6) {
      const colors = {
        soil: ['#8a5738', '#c48f5c', '#5e3927'],
        water: ['#7ad7f7', '#d9f6ff', '#48b1e0'],
        grass: ['#73d462', '#a8eb82', '#4c9e4e'],
        sparkle: ['#fff29c', '#ffd659', '#ffffff'],
        milk: ['#ffffff', '#e6f3fa', '#fff8d9'],
        heart: ['#ff758f'],
        note: ['#ffd154', '#7fd4ff'],
        smoke: ['#f7f0e6', '#e6ddd0'],
        gold: ['#ffd659', '#fff4ad', '#f0a629'],
      };
      const pal = colors[kind] || colors.sparkle;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = kind === 'heart' || kind === 'note' ? 6 + Math.random() * 10 : 18 + Math.random() * 34;
        this.list.push({
          kind,
          x,
          y,
          vx: kind === 'heart' || kind === 'note' || kind === 'smoke' ? (Math.random() - 0.5) * 10 : Math.cos(ang) * spd,
          vy: kind === 'heart' || kind === 'note' ? -24 - Math.random() * 14 : kind === 'smoke' ? -14 - Math.random() * 8 : Math.sin(ang) * spd - 16,
          life: kind === 'smoke' ? 2.4 : 0.45 + Math.random() * 0.35,
          maxLife: kind === 'smoke' ? 2.4 : 0.8,
          size: kind === 'smoke' ? 3 + Math.random() * 3 : 2 + Math.random() * 2,
          color: pal[i % pal.length],
          gravity: kind === 'heart' || kind === 'note' || kind === 'smoke' ? 0 : 75,
        });
      }
    }

    floatText(x, y, text, color = '#fff7e0') {
      this.floats.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
    }

    update(dt, state) {
      // Chimney smoke!
      this.smokeTimer += dt;
      if (this.smokeTimer > 0.65) {
        this.smokeTimer = 0;
        const sx = (BUILDINGS.house.x + 4.65) * TILE;
        const sy = (BUILDINGS.house.y - 0.6) * TILE;
        this.burst(sx, sy, 'smoke', 1);
      }

      // Clouds
      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x > MAP_W * TILE + 80) c.x = -c.w - 40;
      }

      // Ambient butterflies / fireflies
      for (const a of this.ambients) {
        a.phase += dt * 3.5;
        a.x += a.dirX * a.speed * dt * (state.weather === 'breeze' ? 1.5 : 0.8);
        a.y += Math.sin(a.phase) * 9 * dt;
        if (a.x < 16) a.dirX = 1;
        if (a.x > (MAP_W - 1) * TILE) a.dirX = -1;
        a.y = Math.max(40, Math.min((MAP_H - 3) * TILE, a.y));
      }

      // Rain
      if (state.weather === 'rain') {
        for (const r of this.rainDrops) {
          r.x -= r.speed * 0.25 * dt;
          r.y += r.speed * dt;
          if (r.y > MAP_H * TILE) {
            r.y = -10;
            r.x = Math.random() * (MAP_W + 6) * TILE;
          }
        }
      }

      // Burst particles
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.list.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'smoke') p.size += dt * 2.5;
      }

      // Floating texts
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i];
        f.life -= dt;
        f.y -= 20 * dt;
        if (f.life <= 0) this.floats.splice(i, 1);
      }
    }
  }

  // Build ordered hotbar slots for UI & input
  function getHotbarSlots(state) {
    const shortCropName = {
      radish: '小萝卜',
      wheat: '小麦',
      carrot: '胡萝卜',
      tomato: '番茄',
      sunflower: '太阳花',
    };
    const slots = [
      { id: 'hoe', kind: 'tool', name: '锄头', icon: 'hoe' },
      { id: 'watering_can', kind: 'tool', name: state.upgrades.copperCan ? '铜水壶' : '水壶', icon: 'watering_can', waterBar: state.waterLevel / state.maxWater },
      { id: 'scythe', kind: 'tool', name: '镰刀', icon: 'scythe' },
      { id: 'seed', kind: 'seed', name: shortCropName[state.activeSeed] || '种子', icon: `seed_${state.activeSeed}`, count: state.seeds[state.activeSeed] || 0 },
      { id: 'hay', kind: 'hay', name: '干草', icon: 'hay', count: state.hay },
    ];
    const fertCount = FG.world.getBagCount(state, 'fertilizer');
    slots.push({ id: 'fertilizer', kind: 'fertilizer', name: '有机肥', icon: 'fertilizer', count: fertCount });

    const carrotCount = FG.world.getBagCount(state, 'carrot');
    const wheatCount = FG.world.getBagCount(state, 'wheat');
    const snackId = carrotCount > 0 ? 'carrot' : wheatCount > 0 ? 'wheat' : 'carrot';
    slots.push({ id: `snack_${snackId}`, kind: 'snack', itemId: snackId, name: shortCropName[snackId] || ITEMS[snackId].name, icon: snackId, count: FG.world.getBagCount(state, snackId) });
    return slots;
  }

  function getFacingTile(state) {
    const p = state.player;
    const tx = Math.floor(p.x / TILE);
    const ty = Math.floor(p.y / TILE);
    const offsets = [[0, 1], [0, -1], [-1, 0], [1, 0]];
    const [ox, oy] = offsets[p.dir] || [0, 1];
    return { x: tx + ox, y: ty + oy };
  }

  function findNearbyEntity(state, px, py, radius = 26) {
    // 1. Ground items (eggs & fertilizer)
    for (const item of state.groundItems) {
      const d = Math.hypot(item.x - px, item.y - py);
      if (d < radius) return { type: 'ground', obj: item, dist: d };
    }
    // 2. Animals
    let bestAnimal = null;
    let bestDist = radius + 6;
    for (const a of state.animals) {
      const r = a.kind === 'cow' ? radius + 12 : radius + 4;
      const d = Math.hypot(a.x - px, a.y - py);
      if (d < r && d < bestDist) {
        bestDist = d;
        bestAnimal = a;
      }
    }
    if (bestAnimal) return { type: 'animal', obj: bestAnimal, dist: bestDist };
    return null;
  }

  function getLandmarkAt(tx, ty) {
    const h = BUILDINGS.house;
    if (tx >= h.x + 1 && tx <= h.x + 4 && ty >= h.y + 3 && ty <= h.y + 4) return 'house';
    const w = BUILDINGS.well;
    if (tx >= w.x && tx < w.x + w.w && ty >= w.y && ty < w.y + w.h) return 'well';
    const s = BUILDINGS.shipping;
    if (tx >= s.x && tx < s.x + s.w && ty >= s.y && ty < s.y + s.h + 1) return 'shipping';
    const sh = BUILDINGS.shop;
    if (tx >= sh.x && tx < sh.x + sh.w && ty >= sh.y && ty < sh.y + sh.h + 1) return 'shop';
    return null;
  }

  function getContextAction(state, particles, tx, ty) {
    const px = tx !== undefined ? (tx + 0.5) * TILE : state.player.x;
    const py = ty !== undefined ? (ty + 0.5) * TILE : state.player.y;
    const pCenterDist = (x, y) => Math.hypot(x - state.player.x, y - state.player.y);

    // Check landmark nearby
    const lookTile = tx !== undefined ? { x: tx, y: ty } : getFacingTile(state);
    const lm = getLandmarkAt(lookTile.x, lookTile.y) || getLandmarkAt(Math.floor(state.player.x / TILE), Math.floor(state.player.y / TILE) - 1);
    if (lm === 'house') return { label: '进入农舍 · 睡觉迎接明天', kind: 'house' };
    if (lm === 'well') return { label: '水井 · 装满水壶', kind: 'well' };
    if (lm === 'shipping') return { label: '出货木箱 · 出售收获物', kind: 'shipping' };
    if (lm === 'shop') return { label: '晴风小卖部 · 买种子 / 领养鸡牛', kind: 'shop' };

    // Ground items near click or player
    const near = findNearbyEntity(state, px, py, 24) || findNearbyEntity(state, state.player.x, state.player.y, 26);
    if (near && pCenterDist(near.obj.x, near.obj.y) < 42) {
      if (near.type === 'ground') {
        const label = near.obj.kind === 'fertilizer' ? '拾取有机肥' : near.obj.kind === 'golden_egg' ? '捡起金蛋！' : '捡起新鲜鸡蛋';
        return { label, kind: 'pickup', obj: near.obj };
      }
      if (near.type === 'animal') {
        const a = near.obj;
        const slot = getHotbarSlots(state)[state.selectedSlot];
        if (a.kind === 'cow' && a.productReady) {
          return { label: `给「${a.name}」挤牛奶`, kind: 'milk', obj: a };
        }
        if (slot && slot.kind === 'hay' && !a.fedToday && state.hay >= ANIMALS[a.kind].feedNeed) {
          return { label: `喂「${a.name}」吃干草 (${ANIMALS[a.kind].feedNeed}份)`, kind: 'feed_hay', obj: a };
        }
        if (slot && slot.kind === 'snack' && !a.snackToday && FG.world.getBagCount(state, slot.itemId) > 0) {
          return { label: `喂「${a.name}」${ITEMS[slot.itemId].name}`, kind: 'feed_snack', obj: a, itemId: slot.itemId };
        }
        if (!a.pettedToday) {
          return { label: `摸摸「${a.name}」`, kind: 'pet', obj: a };
        }
        return { label: `「${a.name}」很开心`, kind: 'pet', obj: a };
      }
    }

    // Tile actions
    const t = state.tiles[lookTile.y]?.[lookTile.x];
    if (t && t.crop && t.crop.days >= CROPS[t.crop.id].growDays) {
      return { label: `收获 ${CROPS[t.crop.id].name}`, kind: 'harvest', tx: lookTile.x, ty: lookTile.y };
    }

    const slot = getHotbarSlots(state)[state.selectedSlot];
    if (t && slot) {
      if (slot.kind === 'tool' && slot.id === 'hoe') {
        if (t.type === 'grass' && t.soil === 0 && !t.fence && !t.wildGrass) return { label: '翻开松软耕地', kind: 'hoe', tx: lookTile.x, ty: lookTile.y };
        if (t.soil > 0 && !t.crop) return { label: '还原为草地', kind: 'hoe', tx: lookTile.x, ty: lookTile.y };
      }
      if (slot.kind === 'tool' && slot.id === 'watering_can' && t.soil > 0) {
        return { label: state.waterLevel > 0 ? '浇水润土' : '水壶空了，去水井装水吧', kind: 'water', tx: lookTile.x, ty: lookTile.y };
      }
      if (slot.kind === 'tool' && slot.id === 'scythe' && t.wildGrass) {
        return { label: '割取野草 (+1 干草)', kind: 'scythe', tx: lookTile.x, ty: lookTile.y };
      }
      if (slot.kind === 'seed' && t.soil > 0 && !t.crop) {
        return { label: `播下 ${CROPS[state.activeSeed].name}`, kind: 'plant', tx: lookTile.x, ty: lookTile.y };
      }
      if (slot.kind === 'fertilizer' && t.soil > 0 && !t.fertilized) {
        return { label: '施有机肥 (催熟升星)', kind: 'fertilize', tx: lookTile.x, ty: lookTile.y };
      }
    }
    return null;
  }

  function spendStamina(state, amount, particles, ui) {
    if (state.stamina < amount) {
      ui.toast('有点累啦，回农舍睡觉或吃颗萝卜恢复体力吧！');
      FG.audio.error();
      return false;
    }
    state.stamina = Math.max(0, state.stamina - amount);
    if (state.stamina <= 15 && state.stamina > 0) {
      particles.floatText(state.player.x, state.player.y - 26, '体力快见底咯', '#ffd180');
    }
    return true;
  }

  function executeAction(state, particles, ui, optTx, optTy) {
    const act = getContextAction(state, particles, optTx, optTy);
    if (!act) return false;
    const p = state.player;
    p.actionTimer = 0.24;
    p.actionKind = act.kind;
    p.bounce = 0.6;

    const unlockCheck = () => {
      const goals = FG.world.checkGoals(state);
      for (const g of goals) {
        FG.audio.goal();
        ui.toast(`🎉 达成目标「${g.title}」+${g.reward}G！`);
      }
    };

    if (act.kind === 'house') {
      ui.triggerSleep();
      return true;
    }
    if (act.kind === 'well') {
      state.waterLevel = state.maxWater;
      FG.audio.refill();
      particles.burst((BUILDINGS.well.x + 1) * TILE, (BUILDINGS.well.y + 1) * TILE, 'water', 10);
      particles.floatText(p.x, p.y - 26, '水壶装满啦！', '#9ee8ff');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'shipping') {
      ui.openShipping();
      return true;
    }
    if (act.kind === 'shop') {
      ui.openShop();
      return true;
    }
    if (act.kind === 'pickup') {
      const item = act.obj;
      const idx = state.groundItems.findIndex((g) => g.uid === item.uid);
      if (idx !== -1) state.groundItems.splice(idx, 1);
      FG.world.addBagItem(state, item.kind, item.quality || 0, 1);
      if (item.kind === 'egg' || item.kind === 'golden_egg') {
        state.stats.eggsPicked += 1;
        FG.audio.egg();
        particles.burst(item.x, item.y - 4, item.kind === 'golden_egg' ? 'gold' : 'sparkle', 8);
        particles.floatText(item.x, item.y - 16, item.kind === 'golden_egg' ? '金蛋 +1！' : '鸡蛋 +1', '#fff4a8');
        if (item.quality === 2) FG.world.completeGoal(state, 'gold_quality');
      } else {
        FG.audio.plant();
        particles.burst(item.x, item.y - 4, 'grass', 6);
        particles.floatText(item.x, item.y - 16, '有机肥 +1', '#d8f5a2');
      }
      unlockCheck();
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'milk') {
      const a = act.obj;
      const prod = a.milkGolden ? 'golden_milk' : 'milk';
      const q = a.milkQuality || 0;
      a.productReady = false;
      a.bounce = 1;
      a.state = 'happy';
      a.stateTimer = 1.4;
      state.stats.milked += 1;
      FG.world.addBagItem(state, prod, q, 1);
      if (q === 2) FG.world.completeGoal(state, 'gold_quality');
      FG.audio.milk();
      particles.burst(a.x, a.y - 8, 'milk', 10);
      particles.burst(a.x, a.y - 16, 'note', 2);
      particles.floatText(a.x, a.y - 26, prod === 'golden_milk' ? '特浓金奶 +1！' : '鲜牛奶 +1', '#fffdf0');
      unlockCheck();
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'feed_hay') {
      const a = act.obj;
      const need = ANIMALS[a.kind].feedNeed;
      state.hay -= need;
      a.fedToday = true;
      a.mood = Math.min(100, a.mood + 18);
      a.bounce = 1;
      a.state = 'eat';
      a.stateTimer = 1.5;
      if (a.kind === 'chicken') FG.audio.chicken();
      else FG.audio.cow();
      particles.burst(a.x, a.y - 8, 'grass', 7);
      particles.floatText(a.x, a.y - 24, '吃饱饱！', '#d9ff9e');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'feed_snack') {
      const a = act.obj;
      const itemId = act.itemId;
      const fav = (a.kind === 'chicken' && ITEMS[itemId].chickenSnack) || (a.kind === 'cow' && ITEMS[itemId].cowSnack);
      const bagRow = state.bag.find((b) => b.id === itemId);
      if (!bagRow) return false;
      FG.world.removeBagItem(state, itemId, bagRow.quality, 1);
      a.snackToday = true;
      a.fedToday = true;
      a.friendship = Math.min(100, a.friendship + (fav ? 15 : 8));
      a.mood = Math.min(100, a.mood + (fav ? 35 : 20));
      a.bounce = 1.1;
      a.state = 'happy';
      a.stateTimer = 1.5;
      FG.audio.heart();
      particles.burst(a.x, a.y - 16, 'heart', fav ? 4 : 2);
      particles.floatText(a.x, a.y - 26, fav ? `超喜欢！亲密+15` : '好吃！亲密+8', '#ffb3c6');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'pet') {
      const a = act.obj;
      a.bounce = 1;
      a.state = 'happy';
      a.stateTimer = 1.2;
      if (a.kind === 'chicken') FG.audio.chicken();
      else FG.audio.cow();
      if (!a.pettedToday) {
        a.pettedToday = true;
        a.friendship = Math.min(100, a.friendship + 8);
        a.mood = Math.min(100, a.mood + 20);
        particles.burst(a.x, a.y - 14, 'heart', 3);
        particles.floatText(a.x, a.y - 24, `「${a.name}」好开心`, '#ffadc0');
        const g = FG.world.completeGoal(state, 'pet_chicken');
        if (g) {
          FG.audio.goal();
          ui.toast(`🎉 达成目标「${g.title}」+${g.reward}G！`);
        }
      } else {
        particles.burst(a.x, a.y - 14, 'note', 1);
      }
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'harvest') {
      const t = state.tiles[act.ty][act.tx];
      const crop = t.crop;
      const def = CROPS[crop.id];
      const q = Math.min(2, crop.qualityBoost || (t.fertilized ? 1 : 0));
      FG.world.addBagItem(state, crop.id, q, 1);
      if (def.hayBonus > 0) state.hay += def.hayBonus;
      state.stats.harvested += 1;
      if (q === 2) FG.world.completeGoal(state, 'gold_quality');
      FG.audio.harvest();
      const wx = (act.tx + 0.5) * TILE;
      const wy = (act.ty + 0.5) * TILE;
      particles.burst(wx, wy - 6, q === 2 ? 'gold' : 'sparkle', 9);
      const qMark = FG.CONST.QUALITY_LABEL[q];
      particles.floatText(wx, wy - 18, `${def.name}${qMark} +1${def.hayBonus ? ` · 干草+${def.hayBonus}` : ''}`, '#fff6b0');

      crop.harvestsLeft -= 1;
      if (def.regrowDays > 0 && crop.harvestsLeft > 0) {
        crop.days = def.growDays - def.regrowDays;
      } else {
        t.crop = null;
        t.fertilized = false;
      }
      unlockCheck();
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'hoe') {
      const t = state.tiles[act.ty][act.tx];
      if (t.soil > 0 && !t.crop) {
        t.soil = 0;
        t.fertilized = false;
        FG.audio.hoe();
        particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'grass', 6);
        return true;
      }
      if (!spendStamina(state, 2, particles, ui)) return false;
      t.soil = state.weather === 'rain' ? 2 : 1;
      t.emptyTilledDays = 0;
      FG.audio.hoe();
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'soil', 8);
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'water') {
      if (state.waterLevel <= 0) {
        FG.audio.error();
        ui.toast('水壶空啦！去农舍旁的小水井装满水吧。');
        return false;
      }
      if (!spendStamina(state, 2, particles, ui)) return false;
      const targets = [{ x: act.tx, y: act.ty }];
      if (state.upgrades.copperCan) {
        const horiz = p.dir === 0 || p.dir === 1;
        targets.push(horiz ? { x: act.tx - 1, y: act.ty } : { x: act.tx, y: act.ty - 1 });
        targets.push(horiz ? { x: act.tx + 1, y: act.ty } : { x: act.tx, y: act.ty + 1 });
      }
      let used = 0;
      for (const tg of targets) {
        const nt = state.tiles[tg.y]?.[tg.x];
        if (nt && nt.soil > 0 && state.waterLevel > 0) {
          nt.soil = 2;
          state.waterLevel -= 1;
          used++;
          particles.burst((tg.x + 0.5) * TILE, (tg.y + 0.5) * TILE, 'water', 7);
        }
      }
      if (used > 0) FG.audio.water();
      ui.refreshHud();
      return used > 0;
    }
    if (act.kind === 'scythe') {
      if (!spendStamina(state, 1, particles, ui)) return false;
      const t = state.tiles[act.ty][act.tx];
      t.wildGrass = false;
      state.hay += 1;
      FG.audio.scythe();
      const wx = (act.tx + 0.5) * TILE;
      const wy = (act.ty + 0.5) * TILE;
      particles.burst(wx, wy, 'grass', 9);
      particles.floatText(wx, wy - 14, '干草 +1', '#e8ff9c');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'plant') {
      const seedId = state.activeSeed;
      if ((state.seeds[seedId] || 0) <= 0) {
        FG.audio.error();
        ui.toast('这种种子用完啦，去小卖部补点吧！');
        return false;
      }
      const t = state.tiles[act.ty][act.tx];
      const def = CROPS[seedId];
      t.crop = { id: seedId, days: 0, qualityBoost: t.fertilized ? 1 : 0, harvestsLeft: def.maxHarvests };
      state.seeds[seedId] -= 1;
      FG.audio.plant();
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'soil', 5);
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'fertilize') {
      if (!FG.world.removeBagItem(state, 'fertilizer', 0, 1)) {
        FG.audio.error();
        ui.toast('没有有机肥啦，养的小鸡小牛会定期掉落哦！');
        return false;
      }
      const t = state.tiles[act.ty][act.tx];
      t.fertilized = true;
      if (t.crop) t.crop.qualityBoost = Math.min(2, (t.crop.qualityBoost || 0) + 1);
      FG.audio.plant();
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'sparkle', 7);
      particles.floatText((act.tx + 0.5) * TILE, (act.ty + 0.2) * TILE, '已施有机肥！', '#d7ff99');
      ui.refreshHud();
      return true;
    }
    return false;
  }

  function movePlayerWithCollision(state, dx, dy) {
    const p = state.player;
    const tryMove = (nx, ny) => {
      const hw = 4.5;
      const points = [
        [nx - hw, ny], [nx + hw, ny],
        [nx - hw, ny - 4], [nx + hw, ny - 4],
      ];
      return points.every(([x, y]) => !FG.world.isBlocked(state, Math.floor(x / TILE), Math.floor(y / TILE), false));
    };
    if (tryMove(p.x + dx, p.y)) p.x += dx;
    if (tryMove(p.x, p.y + dy)) p.y += dy;
    p.x = Math.max(8, Math.min(MAP_W * TILE - 8, p.x));
    p.y = Math.max(12, Math.min(MAP_H * TILE - 8, p.y));
  }

  function updatePlayer(dt, state, input, particles, ui) {
    const p = state.player;
    if (p.actionTimer > 0) p.actionTimer = Math.max(0, p.actionTimer - dt);
    if (p.bounce > 0) p.bounce = Math.max(0, p.bounce - dt * 5);

    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    // Keyboard cancels click-to-walk target
    if (ix !== 0 || iy !== 0) {
      p.targetTile = null;
      p.pendingClick = null;
    } else if (p.targetTile) {
      const tx = (p.targetTile.x + 0.5) * TILE;
      const ty = (p.targetTile.y + 0.5) * TILE;
      const ddx = tx - p.x;
      const ddy = ty - p.y;
      const dist = Math.hypot(ddx, ddy);
      if (dist <= 20) {
        // Face clicked tile & execute!
        if (Math.abs(ddx) > Math.abs(ddy)) p.dir = ddx > 0 ? 3 : 2;
        else p.dir = ddy > 0 ? 0 : 1;
        const click = p.pendingClick;
        p.targetTile = null;
        p.pendingClick = null;
        if (click) executeAction(state, particles, ui, click.x, click.y);
      } else {
        ix = ddx / dist;
        iy = ddy / dist;
        // Abort if stuck against obstacle
        p._stuck = (p._stuck || 0) + dt;
        if (p._stuck > 2.2) {
          p.targetTile = null;
          p.pendingClick = null;
          p._stuck = 0;
        }
      }
    } else {
      p._stuck = 0;
    }

    const len = Math.hypot(ix, iy);
    if (len > 0.01) {
      const nx = ix / len;
      const ny = iy / len;
      const speed = state.stamina <= 10 ? 58 : 82;
      movePlayerWithCollision(state, nx * speed * dt, ny * speed * dt);
      p.moving = true;
      if (Math.abs(nx) > Math.abs(ny)) p.dir = nx > 0 ? 3 : 2;
      else p.dir = ny > 0 ? 0 : 1;
      p.animTimer += dt * 9;
      p.step = Math.floor(p.animTimer) % 2 === 0 ? 1 : 2;
    } else {
      p.moving = false;
      p.step = 0;
    }
  }

  function updateAnimals(dt, state, particles) {
    const isNight = state.minuteOfDay >= 19 * 60 + 30;
    const isRain = state.weather === 'rain';
    const slot = getHotbarSlots(state)[state.selectedSlot];
    const holdingFood = slot && (slot.kind === 'hay' || slot.kind === 'snack');

    for (const a of state.animals) {
      a.animTimer += dt;
      if (a.bounce > 0) a.bounce = Math.max(0, a.bounce - dt * 4);
      a.stateTimer -= dt;

      // Night / rain -> gentle sleep near coop/barn!
      if (isNight) {
        const homeX = a.kind === 'chicken' ? 22.5 * TILE : 28.5 * TILE;
        const homeY = a.kind === 'chicken' ? 6.2 * TILE : 7.0 * TILE;
        const dist = Math.hypot(homeX - a.x, homeY - a.y);
        if (dist > 28) {
          a.state = 'walk';
          const spd = a.kind === 'chicken' ? 26 : 18;
          a.x += ((homeX - a.x) / dist) * spd * dt;
          a.y += ((homeY - a.y) / dist) * spd * dt;
          a.facing = homeX < a.x ? -1 : 1;
        } else {
          a.state = 'sleep';
        }
        continue;
      }

      // Follow player when holding hay or favorite snack!
      const pDist = Math.hypot(state.player.x - a.x, state.player.y - a.y);
      if (holdingFood && !a.fedToday && pDist < 72 && pDist > 18 && !isRain) {
        a.state = 'walk';
        const spd = a.kind === 'chicken' ? 32 : 20;
        a.x += ((state.player.x - a.x) / pDist) * spd * dt;
        a.y += ((state.player.y - a.y) / pDist) * spd * dt;
        a.facing = state.player.x < a.x ? -1 : 1;
        continue;
      }

      if (a.state === 'walk') {
        const dx = a.targetX - a.x;
        const dy = a.targetY - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 3 || a.stateTimer <= 0) {
          a.state = Math.random() < 0.35 ? (a.kind === 'chicken' ? 'peck' : 'eat') : 'idle';
          a.stateTimer = 1.6 + Math.random() * 2.5;
        } else {
          const spd = a.kind === 'chicken' ? 22 : 14;
          const nx = a.x + (dx / d) * spd * dt;
          const ny = a.y + (dy / d) * spd * dt;
          if (!FG.world.isBlocked(state, Math.floor(nx / TILE), Math.floor(ny / TILE), true)) {
            a.x = nx;
            a.y = ny;
            a.facing = dx < 0 ? -1 : 1;
          } else {
            a.state = 'idle';
            a.stateTimer = 1.0;
          }
        }
      } else if (a.stateTimer <= 0) {
        // Hungry? Look for wild grass nearby to graze!
        const tileHere = state.tiles[Math.floor(a.y / TILE)]?.[Math.floor(a.x / TILE)];
        if (!a.fedToday && tileHere && tileHere.wildGrass) {
          tileHere.wildGrass = false;
          a.fedToday = true;
          a.mood = Math.min(100, a.mood + 25);
          a.state = 'happy';
          a.bounce = 1;
          a.stateTimer = 1.4;
          particles.burst(a.x, a.y - 8, 'grass', 6);
          particles.floatText(a.x, a.y - 20, '啃了鲜草 +心情!', '#cfff96');
          continue;
        }

        // Choose wander vs idle/peck/eat
        if (Math.random() < (isRain ? 0.25 : 0.6)) {
          const minX = (a.kind === 'chicken' ? PASTURE.x + 0.6 : PASTURE.x + 4.5) * TILE;
          const maxX = (a.kind === 'chicken' ? PASTURE.x + 6.5 : PASTURE.x + PASTURE.w - 0.8) * TILE;
          const minY = (PASTURE.y + 0.6) * TILE;
          const maxY = (isRain ? PASTURE.y + 2.2 : PASTURE.y + PASTURE.h - 0.8) * TILE;
          a.targetX = minX + Math.random() * (maxX - minX);
          a.targetY = minY + Math.random() * (maxY - minY);
          a.state = 'walk';
          a.stateTimer = 2.2 + Math.random() * 2.5;
        } else {
          a.state = Math.random() < 0.45 ? (a.kind === 'chicken' ? 'peck' : 'eat') : 'idle';
          a.stateTimer = 1.8 + Math.random() * 2.8;
        }
      }
    }
  }

  FG.entities = {
    ParticleSystem,
    getHotbarSlots,
    getFacingTile,
    getContextAction,
    executeAction,
    updatePlayer,
    updateAnimals,
  };
})();
