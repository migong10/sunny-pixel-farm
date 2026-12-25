(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const { TILE, MAP_W, MAP_H, CROPS, ITEMS, STATIONS, PERSONALITIES, ANIMALS, BUILDINGS, FARM_PLOT, PASTURE, BOTTLES } = FG.CONST;

  class ParticleSystem {
    constructor() {
      this.list = [];
      this.floats = [];
      this.ambients = [];
      this.rainDrops = [];
      this.clouds = [];
      this.smokeTimer = 0;

      for (let i = 0; i < 4; i++) {
        this.clouds.push({ x: Math.random() * MAP_W * TILE, y: Math.random() * MAP_H * TILE, w: 75 + Math.random() * 65, h: 36 + Math.random() * 24, speed: 7 + Math.random() * 5 });
      }
      for (let i = 0; i < 16; i++) {
        this.ambients.push({
          x: (2 + Math.random() * (MAP_W - 4)) * TILE,
          y: (4 + Math.random() * (MAP_H - 6)) * TILE,
          phase: Math.random() * Math.PI * 2,
          speed: 10 + Math.random() * 10,
          color: i % 3 === 0 ? '#ffe578' : i % 3 === 1 ? '#ffb3cb' : '#fff7e6',
          dirX: Math.random() < 0.5 ? 1 : -1,
        });
      }
      for (let i = 0; i < 90; i++) {
        this.rainDrops.push({ x: Math.random() * MAP_W * TILE, y: Math.random() * MAP_H * TILE, len: 6 + Math.random() * 5, speed: 180 + Math.random() * 60 });
      }
    }

    burst(x, y, kind, count = 6) {
      const colors = {
        soil: ['#8a5738', '#c48f5c', '#5e3927'],
        water: ['#7ad7f7', '#d9f6ff', '#48b1e0'],
        grass: ['#73d462', '#a8eb82', '#4c9e4e'],
        sparkle: ['#fff29c', '#ffd659', '#ffffff'],
        rainbow: ['#ff8fb1', '#ffe066', '#7ce8d0', '#8fa8ff'],
        milk: ['#ffffff', '#e6f3fa', '#fff8d9'],
        heart: ['#ff758f'],
        note: ['#ffd154', '#7fd4ff'],
        smoke: ['#f7f0e6', '#e6ddd0'],
        steam: ['#ffffff', '#fff5e6'],
        gold: ['#ffd659', '#fff4ad', '#f0a629'],
        petal: ['#ffc2d9', '#fff2f7', '#ffd6e6'],
      };
      const pal = colors[kind] || colors.sparkle;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const floaty = kind === 'heart' || kind === 'note' || kind === 'smoke' || kind === 'steam' || kind === 'petal';
        const spd = floaty ? 6 + Math.random() * 10 : 18 + Math.random() * 34;
        this.list.push({
          kind, x, y,
          vx: kind === 'petal' ? 12 + Math.random() * 10 : floaty ? (Math.random() - 0.5) * 10 : Math.cos(ang) * spd,
          vy: kind === 'petal' ? 10 + Math.random() * 8 : floaty ? -20 - Math.random() * 12 : Math.sin(ang) * spd - 16,
          life: kind === 'smoke' ? 2.4 : kind === 'petal' ? 2.8 : kind === 'steam' ? 0.9 : 0.48 + Math.random() * 0.35,
          maxLife: kind === 'smoke' ? 2.4 : kind === 'petal' ? 2.8 : kind === 'steam' ? 0.9 : 0.82,
          size: kind === 'smoke' || kind === 'steam' ? 3 + Math.random() * 2 : 2 + Math.random() * 2,
          color: pal[i % pal.length],
          gravity: floaty ? 0 : 75,
        });
      }
    }

    floatText(x, y, text, color = '#fff7e0') {
      this.floats.push({ x, y, text, color, life: 1.45, maxLife: 1.45 });
    }

    update(dt, state) {
      this.smokeTimer += dt;
      if (this.smokeTimer > 0.65) {
        this.smokeTimer = 0;
        this.burst((BUILDINGS.house.x + 4.65) * TILE, (BUILDINGS.house.y - 0.6) * TILE, 'smoke', 1);
        for (const stDef of Object.values(STATIONS)) {
          const st = state.stations[stDef.id];
          if (st?.recipeId && !st.ready) this.burst((stDef.x + 0.5) * TILE, (stDef.y - 0.25) * TILE, 'steam', 1);
        }
        // Celebratory petals blowing from restored Windmill!
        if (state.chaptersDone.finale) {
          this.burst((BUILDINGS.windmill.x + 2) * TILE, (BUILDINGS.windmill.y - 0.2) * TILE, 'petal', 2);
        }
      }
      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x > MAP_W * TILE + 80) c.x = -c.w - 40;
      }
      for (const a of this.ambients) {
        a.phase += dt * 3.5;
        a.x += a.dirX * a.speed * dt * (state.weather === 'breeze' ? 1.5 : 0.8);
        a.y += Math.sin(a.phase) * 9 * dt;
        if (a.x < 16) a.dirX = 1;
        if (a.x > (MAP_W - 1) * TILE) a.dirX = -1;
        a.y = Math.max(40, Math.min((MAP_H - 3) * TILE, a.y));
      }
      if (state.weather === 'rain') {
        for (const r of this.rainDrops) {
          r.x -= r.speed * 0.25 * dt; r.y += r.speed * dt;
          if (r.y > MAP_H * TILE) { r.y = -10; r.x = Math.random() * (MAP_W + 6) * TILE; }
        }
      }
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i]; p.life -= dt;
        if (p.life <= 0) { this.list.splice(i, 1); continue; }
        p.vy += p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'smoke' || p.kind === 'steam') p.size += dt * 2.2;
      }
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i]; f.life -= dt; f.y -= 18 * dt;
        if (f.life <= 0) this.floats.splice(i, 1);
      }
    }
  }

  function getHotbarSlots(state) {
    const cropDef = CROPS[state.activeSeed];
    const dewCount = FG.world.getExactBagCount(state, 'growth_dew');
    const cookieCount = FG.world.getExactBagCount(state, 'happy_cookie');
    return [
      { id: 'hoe', kind: 'tool', name: '锄头', icon: 'hoe' },
      { id: 'watering_can', kind: 'tool', name: '云朵壶', icon: 'watering_can' },
      { id: 'scythe', kind: 'tool', name: '镰刀', icon: 'scythe' },
      { id: 'seed', kind: 'seed', name: `${cropDef?.shortName || '种子'}↺`, icon: `seed_${state.activeSeed}`, count: state.seeds[state.activeSeed] || 0 },
      { id: 'hay', kind: 'hay', name: '干草', icon: 'hay', count: state.hay },
      { id: 'fertilizer', kind: 'fert', name: '有机肥', icon: 'fertilizer', count: FG.world.getExactBagCount(state, 'fertilizer') },
      { id: 'growth_dew', kind: 'dew', name: '彩虹露', icon: 'growth_dew', count: dewCount },
      { id: 'happy_cookie', kind: 'cookie', name: '小饼干', icon: 'happy_cookie', count: cookieCount },
      { id: 'sprinkler', kind: 'sprinkler', name: '洒水器', icon: 'sprinkler', count: state.sprinklerInventory || 0 },
    ];
  }

  function getFacingTile(state) {
    const p = state.player;
    const tx = Math.floor(p.x / TILE);
    const ty = Math.floor(p.y / TILE);
    const [ox, oy] = [[0, 1], [0, -1], [-1, 0], [1, 0]][p.dir] || [0, 1];
    return { x: tx + ox, y: ty + oy };
  }

  function getLandmarkAt(state, tx, ty) {
    const h = BUILDINGS.house;
    if (tx >= h.x + 1 && tx <= h.x + 4 && ty >= h.y + 3 && ty <= h.y + 4) return { type: 'house' };
    const ob = BUILDINGS.orderBoard;
    if (tx >= ob.x && tx < ob.x + ob.w && ty >= ob.y && ty <= ob.y + 1) return { type: 'orders' };
    const wm = BUILDINGS.windmill;
    if (tx >= wm.x + 1 && tx < wm.x + wm.w - 1 && ty >= wm.y && ty < wm.y + wm.h) return { type: 'windmill' };
    const bell = BUILDINGS.bell;
    if (tx === bell.x && ty === bell.y) return { type: 'bell' };
    const inc = BUILDINGS.incubator;
    if (tx === inc.x && ty === inc.y) return { type: 'incubator' };
    const eb = BUILDINGS.eggBasket;
    if (tx === eb.x && ty === eb.y) return { type: 'eggBasket' };
    const cn = BUILDINGS.calfNest;
    if (tx >= cn.x && tx < cn.x + cn.w && ty === cn.y) return { type: 'calfNest' };
    const sh = BUILDINGS.shop;
    if (tx >= sh.x && tx < sh.x + sh.w && ty >= sh.y && ty < sh.y + sh.h + 1) return { type: 'shop' };
    if (FG.world.isMarketDay(state)) {
      const mc = BUILDINGS.marketCart;
      if (tx >= mc.x && tx < mc.x + mc.w && ty >= mc.y && ty <= mc.y + mc.h) return { type: 'market' };
    }
    for (const st of Object.values(STATIONS)) {
      if (tx === st.x && ty === st.y) return { type: 'station', stationId: st.id };
    }
    // Creek fishing bubbles!
    const ck = state.creekSpots.find((s) => !s.caught && Math.abs(s.x - tx) <= 1 && Math.abs(s.y - ty) <= 1);
    if (ck) return { type: 'creek', spot: ck };
    return null;
  }

  function findNearbyEntity(state, px, py, radius = 26) {
    // Embodied NPCs (suzuran, oak, captain)
    for (const npcId of ['suzuran', 'oak', 'captain']) {
      const npc = state.npcs?.[npcId];
      if (!npc) continue;
      const d = Math.hypot(npc.x - px, npc.y - py);
      if (d < radius + 6) return { type: 'npc', id: npcId, obj: npc, dist: d };
    }
    for (const item of state.groundItems) {
      const d = Math.hypot(item.x - px, item.y - py);
      if (d < radius) return { type: 'ground', obj: item, dist: d };
    }
    let best = null; let bestDist = radius + 8;
    for (const a of state.animals) {
      const r = a.kind === 'cow' ? radius + 12 : radius + 4;
      const d = Math.hypot(a.x - px, a.y - py);
      if (d < r && d < bestDist) { bestDist = d; best = a; }
    }
    if (best) return { type: 'animal', obj: best, dist: bestDist };
    return null;
  }

  function getContextAction(state, particles, tx, ty) {
    const px = tx !== undefined ? (tx + 0.5) * TILE : state.player.x;
    const py = ty !== undefined ? (ty + 0.5) * TILE : state.player.y;
    const pDist = (x, y) => Math.hypot(x - state.player.x, y - state.player.y);

    // Priority 1: Direct landmarks (so sleeping chicks near incubator NEVER steal Space/click!)
    const look = tx !== undefined ? { x: tx, y: ty } : getFacingTile(state);
    const lm = getLandmarkAt(state, look.x, look.y) || getLandmarkAt(state, Math.floor(state.player.x / TILE), Math.floor(state.player.y / TILE) - 1);
    if (lm) {
      if (lm.type === 'house') return { label: '农舍 · 休息迎接明天', kind: 'house' };
      if (lm.type === 'orders') return { label: '今日小食订单 · 即时交付', kind: 'orders' };
      if (lm.type === 'windmill') return { label: `晴风大风车 (${state.windPages.length}/7 残页)`, kind: 'windmill' };
      if (lm.type === 'bell') return { label: '摇牧场铜铃 · 召唤小鸡小牛！', kind: 'bell' };
      if (lm.type === 'shop') return { label: '晴风小卖部', kind: 'shop' };
      if (lm.type === 'market') return { label: '团长周末集市 · 1.4x 高价收购！', kind: 'market' };
      if (lm.type === 'creek') return { label: lm.spot.isBottle ? '捞起小溪漂流瓶！' : '在小溪垂钓冒泡光鱼', kind: 'creek', spot: lm.spot };
      if (lm.type === 'eggBasket') {
        const cnt = state.eggBasket.reduce((s, r) => s + r.count, 0);
        return { label: cnt > 0 ? `清晨拾蛋篮 · 一键领取 ${cnt} 份产出` : '清晨拾蛋篮（空）', kind: 'eggBasket' };
      }
      if (lm.type === 'incubator') {
        if (state.incubator.active) return { label: `暖暖孵化窝 · 还有 ${state.incubator.daysLeft} 天破壳`, kind: 'incubator_info' };
        return { label: '暖暖孵化窝 · 放1颗鸡蛋免费孵小鸡', kind: 'incubator_put' };
      }
      if (lm.type === 'calfNest') {
        if (!state.chaptersDone.ch2) return { label: '小牛暖草窝（第二章解锁）', kind: 'calfNest_locked' };
        if (state.calfNest.active) return { label: `小牛暖草窝 · 还有 ${state.calfNest.daysLeft} 天诞生小牛犊`, kind: 'calfNest_info' };
        return { label: '小牛暖草窝 · 放1块小饼干免费生小牛犊', kind: 'calfNest_put' };
      }
      if (lm.type === 'station') {
        const st = state.stations[lm.stationId];
        const stDef = STATIONS[lm.stationId];
        if (st.ready) return { label: `收获 ${ITEMS[st.ready.itemId].name}${FG.CONST.QUALITY_LABEL[st.ready.quality || 0]} ×${st.ready.count}`, kind: 'station_collect', stationId: lm.stationId };
        if (st.recipeId) return { label: `${stDef.name}制作中… ${Math.ceil(st.duration - st.elapsed)}s`, kind: 'station_open', stationId: lm.stationId };
        return { label: `打开 ${stDef.name}`, kind: 'station_open', stationId: lm.stationId };
      }
    }

    // Priority 2: Sprinkler pickup/hover
    const spr = state.sprinklers.find((s) => s.x === look.x && s.y === look.y);
    const slot = getHotbarSlots(state)[state.selectedSlot];
    if (spr && slot?.id === 'hoe') {
      return { label: '收回竹筒洒水器到背包', kind: 'pickup_sprinkler', spr };
    }

    // Priority 3: NPCs, Ground items & Animals
    const near = findNearbyEntity(state, px, py, 24) || findNearbyEntity(state, state.player.x, state.player.y, 28);
    if (near && pDist(near.obj.x, near.obj.y) < 48) {
      if (near.type === 'npc') {
        const name = FG.CONST.CHARACTERS[near.id]?.name || near.id;
        return { label: `与「${name}」聊天`, shortBtn: `聊天`, kind: 'npc', npcId: near.id };
      }
      if (near.type === 'ground') {
        const names = { egg: '捡起新鲜鸡蛋', golden_egg: '捡起金蛋！', fertilizer: '拾取有机肥' };
        return { label: names[near.obj.kind] || '拾取', shortBtn: '拾取', kind: 'pickup', obj: near.obj };
      }
      if (near.type === 'animal') {
        const a = near.obj;
        if (a.kind === 'cow' && a.productReady) return { label: `给「${a.name}」挤牛奶`, kind: 'milk', obj: a };
        if (slot?.kind === 'cookie' && FG.world.getExactBagCount(state, 'happy_cookie') > 0) {
          return { label: `喂「${a.name}」心情小饼干`, kind: 'feed_cookie', obj: a };
        }
        if (slot?.kind === 'hay' && !a.fedToday) {
          return state.hay >= ANIMALS[a.kind].feedNeed
            ? { label: `喂「${a.name}」吃干草`, kind: 'feed_hay', obj: a }
            : { label: '干草用完啦！割野草或小卖部补货', kind: 'no_hay' };
        }
        return { label: a.pettedToday ? `陪「${a.name}」玩一会儿` : `摸摸「${a.name}」(${PERSONALITIES[a.personality]?.name})`, kind: 'pet', obj: a };
      }
    }

    // Priority 4: Mature crop harvest & soil tools
    const t = state.tiles[look.y]?.[look.x];
    if (t && t.crop && t.crop.days >= CROPS[t.crop.id].growDays) {
      return { label: `收获 ${CROPS[t.crop.id].name}`, kind: 'harvest', tx: look.x, ty: look.y };
    }
    if (t && slot) {
      const inFarmPlot = look.x >= FARM_PLOT.x && look.x < FARM_PLOT.x + FARM_PLOT.w && look.y >= FARM_PLOT.y && look.y < FARM_PLOT.y + FARM_PLOT.h;
      if (slot.kind === 'tool' && slot.id === 'hoe') {
        if (!spr && t.type === 'grass' && t.soil === 0 && !t.fence && !t.wildGrass) return { label: '翻开耕地', kind: 'hoe', tx: look.x, ty: look.y };
        if (t.soil > 0 && !t.crop) return { label: '复原草地', kind: 'hoe', tx: look.x, ty: look.y };
      }
      if (slot.kind === 'tool' && slot.id === 'watering_can' && t.soil > 0) return { label: '云朵雨露浇水', kind: 'water', tx: look.x, ty: look.y };
      if (slot.kind === 'tool' && slot.id === 'scythe' && t.wildGrass) return { label: '割取野草 (+1 干草)', kind: 'scythe', tx: look.x, ty: look.y };
      if (slot.kind === 'seed' && t.soil > 0 && !t.crop) return { label: `播下 ${CROPS[state.activeSeed].name}`, kind: 'plant', tx: look.x, ty: look.y };
      if (slot.kind === 'fert' && t.soil > 0 && !t.fertilized) return { label: '施有机肥 (催熟+升星)', kind: 'fertilize', tx: look.x, ty: look.y };
      if (slot.kind === 'dew' && t.crop && t.crop.days < CROPS[t.crop.id].growDays) return { label: '滴彩虹生长露 (+1 阶)', kind: 'use_dew', tx: look.x, ty: look.y };
      if (slot.kind === 'sprinkler' && (t.soil > 0 || inFarmPlot) && !t.crop && !t.fence && !spr) {
        return { label: '放置竹筒洒水器 (自动3×3)', kind: 'place_sprinkler', tx: look.x, ty: look.y };
      }
    }
    return null;
  }

  function ringBell(state, particles, ui) {
    state.bellSwingTimer = 1.6;
    FG.audio.bell();
    particles.burst((BUILDINGS.bell.x + 0.5) * TILE, (BUILDINGS.bell.y - 0.5) * TILE, 'note', 4);
    particles.floatText(state.player.x, state.player.y - 26, '叮铃铃～ 大家快来！', '#ffe680');
    const px = Math.floor(state.player.x / TILE);
    const py = Math.floor(state.player.y / TILE);
    for (const a of state.animals) {
      if (a.state !== 'sleep') {
        a.state = 'rush';
        a.stateTimer = 8.0;
        a.bounce = 0.9;
        // Real A* path around pasture fences & gates!
        a.path = FG.world.findPath(state, Math.floor(a.x / TILE), Math.floor(a.y / TILE), px, py, true, true);
        particles.burst(a.x, a.y - 14, 'sparkle', 2);
      }
    }
    ui?.toast?.('叮铃铃！小鸡和小牛正绕过牧场门朝你跑来～');
  }

  function executeAction(state, particles, ui, optTx, optTy) {
    const act = getContextAction(state, particles, optTx, optTy);
    if (!act) return false;
    const p = state.player;
    p.actionTimer = 0.22; p.bounce = 0.55;

    if (act.kind === 'house') { ui.confirmSleep(); return true; }
    if (act.kind === 'orders') {
      if (state.day === 1 && !state.chaptersDone.ch1) {
        ui.toast('明天清晨「今日订单」正式开放！今天先收菜、做顿热饭、找铃兰和团长聊聊天吧～');
        return true;
      }
      ui.openOrders(); return true;
    }
    if (act.kind === 'shop') {
      if (state.day === 1 && !state.chaptersDone.ch1) {
        ui.toast('明天清晨「晴风小卖部」正式开门！今天先体验种地、做饭和安睡吧～');
        return true;
      }
      ui.openShop(); return true;
    }
    if (act.kind === 'npc') { ui.openNpcChat(act.npcId); return true; }
    if (act.kind === 'market') { ui.openMarket(); return true; }
    if (act.kind === 'windmill') { ui.openJournal('pages'); return true; }
    if (act.kind === 'bell') { ringBell(state, particles, ui); return true; }
    if (act.kind === 'no_hay') { FG.audio.error(); ui.toast('干草用完啦！用镰刀割野草或去小卖部补货吧～'); return false; }

    if (act.kind === 'creek') {
      const sp = act.spot;
      sp.caught = true;
      state.stats.fished += 1;
      if (state.todayLog) state.todayLog.fished += 1;
      state.mood = Math.min(100, (state.mood || 70) + 6);
      FG.audio.splash();
      particles.burst((sp.x + 0.5) * TILE, (sp.y + 0.5) * TILE, 'water', 10);
      if (sp.isBottle && state.bottlesRead.length < BOTTLES.length) {
        const nextB = BOTTLES[state.bottlesRead.length];
        state.bottlesRead.push(nextB.id);
        particles.floatText((sp.x + 0.5) * TILE, sp.y * TILE, '捞到漂流瓶信！', '#b8f2ff');
        ui.showDialogue([{ speaker: 'suzuran', text: `【漂流瓶 · ${nextB.title}】${nextB.text}` }], '小溪漂流瓶');
      } else {
        const got = Math.random() < 0.42 ? 'shell' : 'fish';
        const cnt = state.buffs.luck > 0 && Math.random() < 0.35 ? 2 : 1;
        FG.world.addBagItem(state, got, 0, cnt);
        particles.floatText((sp.x + 0.5) * TILE, sp.y * TILE, `${ITEMS[got].name} ×${cnt}`, '#ffe999');
        ui.toast(`🎣 在小溪钓到了「${ITEMS[got].name}」×${cnt}！`);
      }
      FG.world.checkStoryProgress(state, ui);
      ui.checkPendingStory();
      ui.refreshHud();
      return true;
    }

    if (act.kind === 'eggBasket') {
      if (state.eggBasket.length === 0) { ui.toast('清晨拾蛋篮还是空的，溢出时会自动收在这里～'); return true; }
      let total = 0;
      for (const r of state.eggBasket) {
        FG.world.addBagItem(state, r.kind, r.quality, r.count);
        if (r.kind === 'egg' || r.kind === 'golden_egg') state.stats.eggsPicked += r.count;
        total += r.count;
      }
      state.eggBasket = [];
      FG.audio.egg();
      particles.burst((BUILDINGS.eggBasket.x + 0.5) * TILE, BUILDINGS.eggBasket.y * TILE, 'gold', 8);
      ui.toast(`🧺 一次收走了清晨拾蛋篮里的 ${total} 份牧场产出！`);
      ui.refreshHud();
      return true;
    }

    if (act.kind === 'incubator_info') { ui.toast(`暖暖孵化窝里的蛋还有 ${state.incubator.daysLeft} 天破壳！`); return true; }
    if (act.kind === 'incubator_put') {
      const chCount = state.animals.filter((a) => a.kind === 'chicken').length;
      if (chCount >= FG.world.animalCap(state, 'chicken')) {
        FG.audio.error();
        ui.toast('鸡舍已经住满啦！先去小卖部扩建，或找团长温柔托付一只吧。');
        return false;
      }
      if (FG.world.getBagCount(state, 'egg', true) <= 0) {
        FG.audio.error();
        ui.toast('背包里还没有鸡蛋，先去捡一颗蛋吧！');
        return false;
      }
      FG.world.consumeIngredient(state, 'egg', 1, true);
      state.incubator.active = true;
      state.incubator.daysLeft = FG.world.getFarmLevel(state.badges).level >= 4 ? 1 : 2;
      FG.audio.hatch();
      particles.burst((BUILDINGS.incubator.x + 0.5) * TILE, (BUILDINGS.incubator.y + 0.3) * TILE, 'heart', 3);
      ui.toast(`已放入孵化窝！${state.incubator.daysLeft} 天清晨破壳迎来新小鸡～`);
      ui.refreshHud();
      return true;
    }

    if (act.kind === 'calfNest_locked') { ui.toast('完成第二章剧情「咕咕与哞哞的约定」即可解锁小牛暖草窝！'); return true; }
    if (act.kind === 'calfNest_info') { ui.toast(`小牛暖草窝里还有 ${state.calfNest.daysLeft} 天迎来新小牛犊！`); return true; }
    if (act.kind === 'calfNest_put') {
      const adultCows = state.animals.filter((a) => a.kind === 'cow' && a.stage === 'adult').length;
      const cwCount = state.animals.filter((a) => a.kind === 'cow').length;
      if (adultCows < 2) { FG.audio.error(); ui.toast('需要至少 2 头成年小牛才能使用小牛暖草窝哦！'); return false; }
      if (cwCount >= FG.world.animalCap(state, 'cow')) { FG.audio.error(); ui.toast('牛棚住满啦！先扩建或找团长托付一只～'); return false; }
      if (FG.world.getExactBagCount(state, 'happy_cookie') <= 0) { FG.audio.error(); ui.toast('需要 1 块「心情小饼干」作为孕育礼物哦！'); return false; }
      FG.world.consumeIngredient(state, 'happy_cookie', 1, false);
      state.calfNest.active = true; state.calfNest.daysLeft = 3;
      FG.audio.magic();
      particles.burst((BUILDINGS.calfNest.x + 1) * TILE, BUILDINGS.calfNest.y * TILE, 'heart', 5);
      ui.toast('小牛暖草窝已准备妥当！3 天清晨诞生小牛犊（高概率稀有毛色！）');
      ui.refreshHud();
      return true;
    }

    if (act.kind === 'pickup_sprinkler') {
      state.sprinklers = state.sprinklers.filter((s) => !(s.x === act.spr.x && s.y === act.spr.y));
      state.sprinklerInventory = (state.sprinklerInventory || 0) + 1;
      FG.audio.click();
      particles.burst((act.spr.x + 0.5) * TILE, (act.spr.y + 0.5) * TILE, 'water', 6);
      ui.toast('已收回竹筒洒水器到背包，可重新摆放！');
      ui.refreshHud();
      return true;
    }

    if (act.kind === 'station_collect') {
      const got = FG.world.collectStation(state, act.stationId);
      if (got) {
        FG.audio.harvest();
        const stDef = STATIONS[act.stationId];
        state.mood = Math.min(100, (state.mood || 70) + 10);
        if (state.todayLog) state.todayLog.cooked.push(ITEMS[got.itemId].name);
        particles.burst((stDef.x + 0.5) * TILE, stDef.y * TILE, 'gold', 9);
        particles.floatText((stDef.x + 0.5) * TILE, (stDef.y - 0.5) * TILE, `${ITEMS[got.itemId].name}${FG.CONST.QUALITY_LABEL[got.quality]} ×${got.count}！`, '#fff4a8');
        FG.world.checkStoryProgress(state, ui);
        ui.checkPendingStory();
        ui.refreshHud();
      }
      return true;
    }
    if (act.kind === 'station_open') { ui.openCraft(act.stationId); return true; }

    if (act.kind === 'pickup') {
      const item = act.obj;
      state.groundItems = state.groundItems.filter((g) => g.uid !== item.uid);
      FG.world.addBagItem(state, item.kind, item.quality || 0, 1);
      if (item.kind === 'egg' || item.kind === 'golden_egg') {
        state.stats.eggsPicked += 1; FG.audio.egg();
        particles.burst(item.x, item.y - 4, item.kind === 'golden_egg' ? 'gold' : 'sparkle', 8);
        particles.floatText(item.x, item.y - 16, item.kind === 'golden_egg' ? '金蛋 +1！' : '鸡蛋 +1', '#fff4a8');
      } else {
        FG.audio.plant();
        particles.burst(item.x, item.y - 4, 'grass', 6);
        particles.floatText(item.x, item.y - 16, '有机肥 +1', '#d8f5a2');
      }
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'milk') {
      const a = act.obj;
      const prod = a.milkGolden ? 'golden_milk' : 'milk';
      const cnt = a.milkDouble || 1;
      a.productReady = false; a.bounce = 1; a.state = 'happy'; a.stateTimer = 1.4;
      state.stats.milked += cnt;
      FG.world.addBagItem(state, prod, a.milkQuality || 0, cnt);
      FG.audio.milk();
      particles.burst(a.x, a.y - 8, 'milk', 10);
      particles.floatText(a.x, a.y - 26, `${ITEMS[prod].name} ×${cnt}！`, '#fffdf0');
      FG.world.checkStoryProgress(state, ui);
      ui.checkPendingStory();
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'feed_cookie') {
      const a = act.obj;
      if (!FG.world.consumeIngredient(state, 'happy_cookie', 1, false).ok) return false;
      a.fedToday = true; a.snackToday = true;
      a.friendship = Math.min(100, a.friendship + 25); a.mood = 100;
      a.bounce = 1.2; a.state = 'happy'; a.stateTimer = 1.6;
      FG.audio.magic();
      particles.burst(a.x, a.y - 16, 'rainbow', 8);
      particles.floatText(a.x, a.y - 28, '心情拉满！亲密+25', '#ffadc6');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'feed_hay') {
      const a = act.obj;
      state.hay -= ANIMALS[a.kind].feedNeed;
      a.fedToday = true; a.mood = Math.min(100, a.mood + 18);
      a.bounce = 1; a.state = 'eat'; a.stateTimer = 1.5;
      if (a.kind === 'chicken') FG.audio.chicken(); else FG.audio.cow();
      particles.burst(a.x, a.y - 8, 'grass', 7);
      particles.floatText(a.x, a.y - 24, '吃饱饱！', '#d9ff9e');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'pet') {
      const a = act.obj;
      a.bounce = 1; a.state = 'happy'; a.stateTimer = 1.2;
      if (a.kind === 'chicken') FG.audio.chicken(); else FG.audio.cow();
      if (!a.pettedToday) {
        a.pettedToday = true;
        const extra = (a.personality === 'clingy' ? 4 : 0) + (state.buffs.bond > 0 ? 6 : 0);
        a.friendship = Math.min(100, a.friendship + 8 + extra);
        a.mood = Math.min(100, a.mood + 20);
        particles.burst(a.x, a.y - 14, 'heart', 3);
        particles.floatText(a.x, a.y - 24, `「${a.name}」亲密+${8 + extra}`, '#ffadc0');
      } else particles.burst(a.x, a.y - 14, 'note', 1);
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'harvest') {
      const t = state.tiles[act.ty][act.tx];
      const crop = t.crop; const def = CROPS[crop.id];
      const q = Math.min(2, crop.qualityBoost || (t.fertilized ? 1 : 0));
      const cnt = state.buffs.luck > 0 && Math.random() < 0.25 ? 2 : 1;
      FG.world.addBagItem(state, crop.id, q, cnt);
      if (def.hayBonus > 0) state.hay += def.hayBonus;
      state.stats.harvested += cnt;
      state.mood = Math.min(100, (state.mood || 70) + 4);
      if (state.todayLog) {
        state.todayLog.harvested.push(def.name);
        state.todayLog.lastHarvestedCrop = crop.id;
      }
      if (q === 2) state.stats.goldCropsHarvested = (state.stats.goldCropsHarvested || 0) + 1;
      FG.audio.harvest();
      const wx = (act.tx + 0.5) * TILE; const wy = (act.ty + 0.5) * TILE;
      particles.burst(wx, wy - 6, q === 2 ? 'gold' : 'sparkle', 9);
      particles.floatText(wx, wy - 18, `${def.name}${FG.CONST.QUALITY_LABEL[q]} ×${cnt}${def.hayBonus ? ` · 干草+${def.hayBonus}` : ''}`, '#fff6b0');
      crop.harvestsLeft -= 1;
      if (def.regrowDays > 0 && crop.harvestsLeft > 0) crop.days = def.growDays - def.regrowDays;
      else { t.crop = null; t.fertilized = false; }
      FG.world.checkStoryProgress(state, ui);
      ui.checkPendingStory();
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'hoe') {
      const t = state.tiles[act.ty][act.tx];
      if (t.soil > 0 && !t.crop) { t.soil = 0; t.fertilized = false; FG.audio.hoe(); particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'grass', 6); return true; }
      t.soil = state.weather === 'rain' ? 2 : 1; t.emptyTilledDays = 0;
      if (state.todayLog) state.todayLog.tilledCount = (state.todayLog.tilledCount || 0) + 1;
      FG.audio.hoe(); particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'soil', 8);
      return true;
    }
    if (act.kind === 'water') {
      state.tiles[act.ty][act.tx].soil = 2; FG.audio.water();
      if (state.todayLog) state.todayLog.wateredCount = (state.todayLog.wateredCount || 0) + 1;
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'water', 9);
      return true;
    }
    if (act.kind === 'scythe') {
      state.tiles[act.ty][act.tx].wildGrass = false; state.hay += 1; FG.audio.scythe();
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'grass', 9);
      particles.floatText((act.tx + 0.5) * TILE, (act.ty + 0.3) * TILE, '干草 +1', '#e8ff9c');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'plant') {
      const seedId = state.activeSeed;
      if ((state.seeds[seedId] || 0) <= 0) {
        FG.audio.error(); ui.toast('当前种子用完啦！再按 4 自动切换其他种子。');
        return false;
      }
      const def = CROPS[seedId];
      const moodBonus = (state.mood || 70) >= 85 && Math.random() < 0.25 ? 1 : 0;
      state.tiles[act.ty][act.tx].crop = { id: seedId, days: 0, qualityBoost: moodBonus, harvestsLeft: def.maxHarvests };
      state.seeds[seedId] -= 1;
      if (state.todayLog) state.todayLog.plantedCount = (state.todayLog.plantedCount || 0) + 1;
      FG.audio.plant();
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'soil', 5);
      // Auto-switch to another owned seed if empty!
      if (state.seeds[seedId] === 0) ui.autoSelectNextSeed();
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'fertilize') {
      if (!FG.world.consumeIngredient(state, 'fertilizer', 1, false).ok) return false;
      const t = state.tiles[act.ty][act.tx];
      t.fertilized = true;
      if (t.crop) t.crop.qualityBoost = Math.min(2, (t.crop.qualityBoost || 0) + 1);
      FG.audio.magic();
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'gold', 8);
      particles.floatText((act.tx + 0.5) * TILE, (act.ty + 0.2) * TILE, '已施有机肥！升星↑', '#e7ff9e');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'use_dew') {
      if (!FG.world.consumeIngredient(state, 'growth_dew', 1, false).ok) return false;
      const t = state.tiles[act.ty][act.tx]; const def = CROPS[t.crop.id];
      t.crop.days = Math.min(def.growDays, t.crop.days + 1);
      t.crop.qualityBoost = Math.min(2, (t.crop.qualityBoost || 0) + 1);
      t.soil = 2; FG.audio.magic();
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.4) * TILE, 'rainbow', 12);
      particles.floatText((act.tx + 0.5) * TILE, (act.ty + 0.1) * TILE, '噗咻！生长加速！', '#aef7f0');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'place_sprinkler') {
      if ((state.sprinklerInventory || 0) <= 0) return false;
      state.sprinklerInventory -= 1;
      state.sprinklers.push({ x: act.tx, y: act.ty });
      FG.world.applySprinklers(state);
      FG.audio.water();
      particles.burst((act.tx + 0.5) * TILE, (act.ty + 0.5) * TILE, 'water', 14);
      particles.floatText((act.tx + 0.5) * TILE, act.ty * TILE, '自动洒水 3×3！', '#9ee8ff');
      ui.refreshHud();
      return true;
    }
    return false;
  }

  function movePlayerWithCollision(state, dx, dy) {
    const p = state.player;
    const tryMove = (nx, ny) => {
      const hw = 4.5;
      return [[nx - hw, ny], [nx + hw, ny], [nx - hw, ny - 4], [nx + hw, ny - 4]]
        .every(([x, y]) => !FG.world.isBlocked(state, Math.floor(x / TILE), Math.floor(y / TILE), false));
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

    // Tick active料理 Buffs
    for (const k of ['speed', 'bond', 'luck']) {
      if (state.buffs[k] > 0) state.buffs[k] = Math.max(0, state.buffs[k] - dt);
    }

    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (ix !== 0 || iy !== 0) {
      p.path = []; p.pendingClick = null;
    } else if (p.path && p.path.length > 0) {
      const wp = p.path[0];
      const wx = (wp.x + 0.5) * TILE;
      const wy = (wp.y + 0.5) * TILE;
      const dist = Math.hypot(wx - p.x, wy - p.y);
      if (dist <= 4) {
        p.path.shift();
        if (p.path.length === 0 && p.pendingClick) {
          const clk = p.pendingClick;
          p.pendingClick = null;
          const dx = (clk.x + 0.5) * TILE - p.x;
          const dy = (clk.y + 0.5) * TILE - p.y;
          p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
          executeAction(state, particles, ui, clk.x, clk.y);
        }
      } else {
        ix = (wx - p.x) / dist;
        iy = (wy - p.y) / dist;
      }
    } else if (p.pendingClick) {
      const clk = p.pendingClick;
      p.pendingClick = null;
      if (Math.hypot((clk.x + 0.5) * TILE - p.x, (clk.y + 0.5) * TILE - p.y) <= 40) {
        executeAction(state, particles, ui, clk.x, clk.y);
      }
    }

    const len = Math.hypot(ix, iy);
    if (len > 0.01) {
      const spd = state.buffs.speed > 0 ? 112 : 88;
      movePlayerWithCollision(state, (ix / len) * spd * dt, (iy / len) * spd * dt);
      p.moving = true;
      p.dir = Math.abs(ix) > Math.abs(iy) ? (ix > 0 ? 3 : 2) : (iy > 0 ? 0 : 1);
      p.animTimer += dt * (state.buffs.speed > 0 ? 12 : 9.5);
      p.step = Math.floor(p.animTimer) % 2 === 0 ? 1 : 2;
    } else {
      p.moving = false; p.step = 0;
    }
  }

  function updateStations(dt, state, particles, ui) {
    if (state.bellSwingTimer > 0) state.bellSwingTimer = Math.max(0, state.bellSwingTimer - dt);
    for (const stDef of Object.values(STATIONS)) {
      const st = state.stations[stDef.id];
      if (st && st.recipeId && !st.ready) {
        st.elapsed += dt;
        if (st.elapsed >= st.duration) {
          const r = FG.CONST.RECIPES.find((x) => x.id === st.recipeId);
          if (r) {
            st.ready = { itemId: r.output, count: r.outCount, quality: st.quality || 0 };
            st.recipeId = null;
            FG.audio.egg();
            particles.burst((stDef.x + 0.5) * TILE, stDef.y * TILE, 'sparkle', 8);
            ui?.toast?.(`✨ ${stDef.name}做好了「${ITEMS[r.output].name}${FG.CONST.QUALITY_LABEL[st.quality || 0]}」！`);
          }
        }
      }
    }
  }

  function updateAnimals(dt, state, particles) {
    const isNight = state.minuteOfDay >= 19 * 60 + 30;
    const isRain = state.weather === 'rain';
    const slot = getHotbarSlots(state)[state.selectedSlot];
    const holdingFood = slot && (slot.kind === 'hay' || slot.kind === 'cookie');

    for (const a of state.animals) {
      a.animTimer += dt;
      if (a.bounce > 0) a.bounce = Math.max(0, a.bounce - dt * 4);
      a.stateTimer -= dt;

      if (!isNight) {
        if (a.personality === 'singer') {
          a.singTimer = (a.singTimer || 12) - dt;
          if (a.singTimer <= 0) {
            a.singTimer = 14 + Math.random() * 10;
            particles.burst(a.x, a.y - 16, 'note', 2);
            for (const other of state.animals) {
              if (other !== a && Math.hypot(other.x - a.x, other.y - a.y) < 56) other.mood = Math.min(100, other.mood + 5);
            }
          }
        }
        if (a.personality === 'curious') {
          a.curiousTimer = (a.curiousTimer || 18) - dt;
          if (a.curiousTimer <= 0) {
            a.curiousTimer = 24 + Math.random() * 14;
            if (Math.random() < 0.6) {
              state.gold += 14;
              particles.burst(a.x, a.y - 6, 'gold', 5);
              particles.floatText(a.x, a.y - 20, '刨到金币 +14G!', '#ffe578');
            } else {
              state.seeds.radish = (state.seeds.radish || 0) + 1;
              particles.burst(a.x, a.y - 6, 'sparkle', 5);
              particles.floatText(a.x, a.y - 20, '刨到小种子 +1!', '#cfff9e');
            }
          }
        }
      }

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
        } else a.state = 'sleep';
        continue;
      }

      // Real A* bell rush around fences!
      if (a.state === 'rush') {
        if (a.path && a.path.length > 0 && a.stateTimer > 0) {
          const wp = a.path[0];
          const wx = (wp.x + 0.5) * TILE;
          const wy = (wp.y + 0.5) * TILE;
          const d = Math.hypot(wx - a.x, wy - a.y);
          if (d < 4) a.path.shift();
          else {
            const spd = a.kind === 'chicken' ? 44 : 30;
            a.x += ((wx - a.x) / d) * spd * dt;
            a.y += ((wy - a.y) / d) * spd * dt;
            a.facing = wx < a.x ? -1 : 1;
          }
        } else {
          a.state = 'happy'; a.bounce = 0.8; a.stateTimer = 1.4; a.path = [];
        }
        continue;
      }

      const pDist = Math.hypot(state.player.x - a.x, state.player.y - a.y);
      if ((holdingFood || a.personality === 'clingy') && pDist < 72 && pDist > 22 && !isRain) {
        const spd = a.kind === 'chicken' ? 30 : 19;
        const nx = a.x + ((state.player.x - a.x) / pDist) * spd * dt;
        const ny = a.y + ((state.player.y - a.y) / pDist) * spd * dt;
        if (!FG.world.isBlocked(state, Math.floor(nx / TILE), Math.floor(ny / TILE), true)) {
          a.state = 'walk'; a.x = nx; a.y = ny; a.facing = state.player.x < a.x ? -1 : 1;
        }
        continue;
      }

      if (a.state === 'walk') {
        const dx = a.targetX - a.x; const dy = a.targetY - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 3 || a.stateTimer <= 0) {
          a.state = Math.random() < 0.35 ? (a.kind === 'chicken' ? 'peck' : 'eat') : 'idle';
          a.stateTimer = 1.6 + Math.random() * 2.5;
        } else {
          const spd = a.kind === 'chicken' ? 22 : 14;
          const nx = a.x + (dx / d) * spd * dt; const ny = a.y + (dy / d) * spd * dt;
          if (!FG.world.isBlocked(state, Math.floor(nx / TILE), Math.floor(ny / TILE), true)) {
            a.x = nx; a.y = ny; a.facing = dx < 0 ? -1 : 1;
          } else { a.state = 'idle'; a.stateTimer = 1.0; }
        }
      } else if (a.stateTimer <= 0) {
        const tileHere = state.tiles[Math.floor(a.y / TILE)]?.[Math.floor(a.x / TILE)];
        if (!a.fedToday && tileHere && tileHere.wildGrass) {
          tileHere.wildGrass = false; a.fedToday = true; a.mood = Math.min(100, a.mood + 25);
          a.state = 'happy'; a.bounce = 1; a.stateTimer = 1.4;
          particles.burst(a.x, a.y - 8, 'grass', 6);
          particles.floatText(a.x, a.y - 20, '啃了鲜草 +心情!', '#cfff96');
          continue;
        }
        if (Math.random() < (isRain ? 0.25 : 0.6)) {
          const minX = (a.kind === 'chicken' ? PASTURE.x + 0.6 : PASTURE.x + 4.5) * TILE;
          const maxX = (a.kind === 'chicken' ? PASTURE.x + 6.5 : PASTURE.x + PASTURE.w - 0.8) * TILE;
          const minY = (PASTURE.y + 0.6) * TILE;
          const maxY = (isRain ? PASTURE.y + 2.2 : PASTURE.y + PASTURE.h - 0.8) * TILE;
          a.targetX = minX + Math.random() * (maxX - minX);
          a.targetY = minY + Math.random() * (maxY - minY);
          a.state = 'walk'; a.stateTimer = 2.2 + Math.random() * 2.5;
        } else {
          a.state = Math.random() < 0.45 ? (a.kind === 'chicken' ? 'peck' : 'eat') : 'idle';
          a.stateTimer = 1.8 + Math.random() * 2.8;
        }
      }
    }
  }

  FG.entities = {
    ParticleSystem, getHotbarSlots, getFacingTile, getContextAction,
    ringBell, executeAction, updatePlayer, updateStations, updateAnimals,
  };
})();
