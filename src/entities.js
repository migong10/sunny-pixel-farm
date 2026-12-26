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

  function getDecorAt(state, tx, ty) {
    return (state.decors || []).find((d) => d.x === tx && d.y === ty) || null;
  }

  function getDecorState(state, d) {
    if (!state.decorState) state.decorState = {};
    const k = `${d.x},${d.y}`;
    if (!state.decorState[k]) state.decorState[k] = {};
    return state.decorState[k];
  }

  function getLandmarkAt(state, tx, ty, strictCreek = true) {
    const mb = BUILDINGS.mailbox;
    if (tx === mb.x && ty === mb.y) return { type: 'mailbox', rect: mb };
    const sb = BUILDINGS.storageBox;
    if (tx === sb.x && ty === sb.y) return { type: 'storageBox', rect: sb };
    const ct = BUILDINGS.coopTrough;
    if (tx === ct.x && ty === ct.y) return { type: 'coopTrough', rect: ct };
    const bt = BUILDINGS.barnTrough;
    if (tx === bt.x && ty === bt.y) return { type: 'barnTrough', rect: bt };
    const h = BUILDINGS.house;
    if (tx >= h.x && tx < h.x + h.w && ty >= h.y && ty < h.y + h.h + 1) return { type: 'house', rect: { x: h.doorX, y: h.doorY, w: 1, h: 1 } };
    const ob = BUILDINGS.orderBoard;
    if (tx >= ob.x && tx < ob.x + ob.w && ty >= ob.y && ty <= ob.y + 1) return { type: 'orders', rect: ob };
    const wm = BUILDINGS.windmill;
    if (tx >= wm.x && tx < wm.x + wm.w && ty >= wm.y && ty < wm.y + wm.h) return { type: 'windmill', rect: wm };
    const bell = BUILDINGS.bell;
    if (tx === bell.x && ty === bell.y) return { type: 'bell', rect: bell };
    const inc = BUILDINGS.incubator;
    if (tx === inc.x && ty === inc.y) return { type: 'incubator', rect: inc };
    const eb = BUILDINGS.eggBasket;
    if (tx === eb.x && ty === eb.y) return { type: 'eggBasket', rect: eb };
    const cn = BUILDINGS.calfNest;
    if (tx >= cn.x && tx < cn.x + cn.w && ty === cn.y) return { type: 'calfNest', rect: cn };
    const sh = BUILDINGS.shop;
    if (tx >= sh.x && tx < sh.x + sh.w && ty >= sh.y && ty < sh.y + sh.h + 1) return { type: 'shop', rect: sh };
    if (FG.world.isMarketDay(state)) {
      const mc = BUILDINGS.marketCart;
      if (tx >= mc.x && tx < mc.x + mc.w && ty >= mc.y && ty <= mc.y + mc.h) return { type: 'market', rect: mc };
    }
    for (const st of Object.values(STATIONS)) {
      if (tx === st.x && ty === st.y) return { type: 'station', stationId: st.id, rect: { x: st.x, y: st.y, w: 1, h: 1 } };
    }
    // Creek fishing bubbles — exact tile match (no sloppy grab!)
    const ck = state.creekSpots.find((s) => !s.caught && (strictCreek ? (s.x === tx && s.y === ty) : (Math.abs(s.x - tx) <= 1 && Math.abs(s.y - ty) <= 1)));
    if (ck) return { type: 'creek', spot: ck, rect: { x: ck.x, y: ck.y, w: 1, h: 1 } };
    return null;
  }

  function findEntityAtPoint(state, wx, wy) {
    // Exact visual hitbox check (NO sloppy radius grab!)
    for (const npcId of ['suzuran', 'oak', 'captain']) {
      const npc = state.npcs?.[npcId];
      if (!npc) continue;
      const isCat = npcId === 'captain';
      const hw = isCat ? 8 : 9;
      const hTop = isCat ? 18 : 26;
      if (Math.abs(wx - npc.x) <= hw && wy >= npc.y - hTop && wy <= npc.y + 4) {
        return { type: 'npc', id: npcId, obj: npc };
      }
    }
    for (const item of state.groundItems) {
      if (Math.hypot(wx - item.x, wy - (item.y - 5)) <= 9) {
        return { type: 'ground', obj: item };
      }
    }
    for (const a of state.animals) {
      const isCow = a.kind === 'cow';
      const hw = isCow ? 12 : 8;
      const hTop = isCow ? 20 : 14;
      if (Math.abs(wx - a.x) <= hw && wy >= a.y - hTop && wy <= a.y + 4) {
        return { type: 'animal', obj: a };
      }
    }
    return null;
  }

  function findEntityInTile(state, tx, ty, strictUnderfoot = false) {
    const cx = (tx + 0.5) * TILE;
    const cy = (ty + 0.5) * TILE;
    const r = strictUnderfoot ? 11 : 10;
    for (const npcId of ['suzuran', 'oak', 'captain']) {
      const npc = state.npcs?.[npcId];
      if (!npc) continue;
      if (Math.hypot(npc.x - cx, npc.y - cy) <= r + 4) return { type: 'npc', id: npcId, obj: npc };
    }
    for (const item of state.groundItems) {
      if (Math.hypot(item.x - cx, item.y - cy) <= r) return { type: 'ground', obj: item };
    }
    for (const a of state.animals) {
      const rad = a.kind === 'cow' ? r + 4 : r;
      if (Math.hypot(a.x - cx, a.y - cy) <= rad) return { type: 'animal', obj: a };
    }
    return null;
  }

  function classifyCanvasClick(state, wx, wy, tx, ty) {
    // 1. Exact entity hitbox takes highest precision
    const ent = findEntityAtPoint(state, wx, wy);
    if (ent) {
      if (ent.type === 'npc') {
        return { autoAct: true, type: 'npc', npcId: ent.id, tx: Math.floor(ent.obj.x / TILE), ty: Math.floor(ent.obj.y / TILE) };
      }
      if (ent.type === 'ground') {
        return { autoAct: true, type: 'ground', groundUid: ent.obj.uid, tx: Math.floor(ent.obj.x / TILE), ty: Math.floor(ent.obj.y / TILE) };
      }
      return { autoAct: false, type: 'animal', tx: Math.floor(ent.obj.x / TILE), ty: Math.floor(ent.obj.y / TILE) };
    }

    // 2. Exact building / landmark tile
    const lm = getLandmarkAt(state, tx, ty, true);
    if (lm) {
      const confirmOnly = lm.type === 'bell' || lm.type === 'coopTrough' || lm.type === 'barnTrough' || lm.type === 'incubator' || lm.type === 'calfNest';
      return { autoAct: !confirmOnly, type: confirmOnly ? 'landmark_confirm' : 'landmark', lmType: lm.type, tx, ty, spot: lm.spot, stationId: lm.stationId };
    }

    // 3. Exact mature crop tile
    const t = state.tiles[ty]?.[tx];
    if (t?.crop && t.crop.days >= CROPS[t.crop.id].growDays) {
      return { autoAct: true, type: 'harvest', tx, ty };
    }

    // 4. Everything else (wildGrass, soil, immature crop, sprinkler, decor, empty grass) = PURE WALK!
    return { autoAct: false, type: 'walk', tx, ty };
  }

  function tileHighlight(tx, ty, color = 'green', w = 1, h = 1) {
    return { shape: 'tile', tx, ty, w, h, color };
  }

  function entityHighlight(obj, color = 'green', isCow = false) {
    return { shape: 'entity', x: obj.x, y: obj.y, rx: isCow ? 13 : 9, ry: isCow ? 18 : 14, color };
  }

  function buildActionForTile(state, tx, ty, explicitEntity = null) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return null;
    const slotIdx = state.selectedSlot; // -1 = empty hand!
    const slots = getHotbarSlots(state);
    const slot = slotIdx >= 0 ? slots[slotIdx] : null;

    // Priority 1: Exact Landmark
    const lm = getLandmarkAt(state, tx, ty, true);
    if (lm) {
      const r = lm.rect || { x: tx, y: ty, w: 1, h: 1 };
      if (lm.type === 'mailbox') {
        return { kind: 'mailbox', label: state.hasUnreadMail ? '打开信箱（有新信）' : '打开信箱', shortBtn: '信箱', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      }
      if (lm.type === 'storageBox') return { kind: 'storageBox', label: '打开储物木箱', shortBtn: '木箱', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      if (lm.type === 'house') return { kind: 'house', label: '进入农舍', shortBtn: '进屋', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      if (lm.type === 'orders') return { kind: 'orders', label: '查看今日订单', shortBtn: '订单', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      if (lm.type === 'windmill') {
        const wp = state.windmillProject || {};
        if (!wp.vinesCleared && slot?.id === 'scythe') {
          return { kind: 'windmill_clear', label: '清理风车藤蔓', shortBtn: '清藤', consumes: true, highlight: tileHighlight(r.x, r.y, 'coral', r.w, r.h) };
        }
        return { kind: 'windmill', label: `查看风车 (${(wp.mountedPages || []).length}/7 盏)`, shortBtn: '风车', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      }
      if (lm.type === 'bell') return { kind: 'bell', label: '摇牧场铜铃', shortBtn: '摇铃', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      if (lm.type === 'shop') return { kind: 'shop', label: '打开小卖部', shortBtn: '小卖部', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      if (lm.type === 'market') return { kind: 'market', label: '打开集市摊', shortBtn: '集市', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      if (lm.type === 'eggBasket') {
        const cnt = state.eggBasket.reduce((s, row) => s + row.count, 0);
        return { kind: 'eggBasket', label: cnt > 0 ? `收取拾蛋篮 (${cnt}份)` : '查看拾蛋篮（空）', shortBtn: '拾蛋', consumes: false, highlight: tileHighlight(r.x, r.y, 'green', r.w, r.h) };
      }
      if (lm.type === 'coopTrough') {
        return state.coopTroughFilled
          ? { kind: 'trough_full', label: '鸡舍食槽已满', shortBtn: '已满', consumes: false, highlight: tileHighlight(r.x, r.y, 'green', r.w, r.h) }
          : { kind: 'coopTrough', label: `填干草喂鸡群 (剩${state.hay})`, shortBtn: `添草(${state.hay})`, consumes: true, highlight: tileHighlight(r.x, r.y, 'coral', r.w, r.h) };
      }
      if (lm.type === 'barnTrough') {
        return state.barnTroughFilled
          ? { kind: 'trough_full', label: '牛棚食槽已满', shortBtn: '已满', consumes: false, highlight: tileHighlight(r.x, r.y, 'green', r.w, r.h) }
          : { kind: 'barnTrough', label: `填干草喂牛群 (剩${state.hay})`, shortBtn: `添草(${state.hay})`, consumes: true, highlight: tileHighlight(r.x, r.y, 'coral', r.w, r.h) };
      }
      if (lm.type === 'incubator') {
        if (state.incubator.active) return { kind: 'incubator_info', label: `查看孵化窝 (${state.incubator.daysLeft}天)`, shortBtn: '孵化', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
        const eggCnt = FG.world.getBagCount(state, 'egg', true);
        return { kind: 'incubator_put', label: `放鸡蛋孵鸡 (剩${eggCnt})`, shortBtn: `孵蛋(${eggCnt})`, consumes: true, highlight: tileHighlight(r.x, r.y, 'coral', r.w, r.h) };
      }
      if (lm.type === 'calfNest') {
        if (!state.chaptersDone.ch2) return { kind: 'calfNest_locked', label: '查看牛暖草窝（未解锁）', shortBtn: '牛窝', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
        if (state.calfNest.active) return { kind: 'calfNest_info', label: `查看牛暖草窝 (${state.calfNest.daysLeft}天)`, shortBtn: '牛窝', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
        const ckCnt = FG.world.getExactBagCount(state, 'happy_cookie');
        return { kind: 'calfNest_put', label: `放小饼干孕育 (剩${ckCnt})`, shortBtn: `孕育(${ckCnt})`, consumes: true, highlight: tileHighlight(r.x, r.y, 'coral', r.w, r.h) };
      }
      if (lm.type === 'station') {
        const st = state.stations[lm.stationId];
        const stDef = STATIONS[lm.stationId];
        if (st.ready) return { kind: 'station_collect', stationId: lm.stationId, label: `收取${ITEMS[st.ready.itemId].name}`, shortBtn: '收取', consumes: false, highlight: tileHighlight(r.x, r.y, 'green', r.w, r.h) };
        return { kind: 'station_open', stationId: lm.stationId, label: `打开${stDef.name}`, shortBtn: '工坊', consumes: false, highlight: tileHighlight(r.x, r.y, 'gold', r.w, r.h) };
      }
      if (lm.type === 'creek') {
        return { kind: 'creek', spot: lm.spot, label: lm.spot.isBottle ? '捞起漂流瓶' : '小溪垂钓', shortBtn: lm.spot.isBottle ? '捞瓶' : '钓鱼', consumes: false, highlight: tileHighlight(r.x, r.y, 'blue', r.w, r.h) };
      }
    }

    // Priority 2: Explicit Entity / Entity strictly inside this tile
    const ent = explicitEntity || findEntityInTile(state, tx, ty, false);
    if (ent) {
      if (ent.type === 'npc') {
        const name = FG.CONST.CHARACTERS[ent.id]?.name || ent.id;
        return { kind: 'npc', npcId: ent.id, obj: ent.obj, label: `与${name}聊天`, shortBtn: `聊${name}`, consumes: false, highlight: entityHighlight(ent.obj, 'gold', false) };
      }
      if (ent.type === 'ground') {
        const names = { egg: '捡起鸡蛋', golden_egg: '捡起金蛋', fertilizer: '拾取有机肥' };
        return { kind: 'pickup', obj: ent.obj, label: names[ent.obj.kind] || '拾取物品', shortBtn: '拾取', consumes: false, repeatable: true, highlight: entityHighlight(ent.obj, 'green', false) };
      }
      if (ent.type === 'animal') {
        const a = ent.obj;
        const isCow = a.kind === 'cow';
        // Feeding requires EXPLICIT tool selection! Never auto-consume!
        if (slot?.kind === 'cookie') {
          const ckCnt = FG.world.getExactBagCount(state, 'happy_cookie');
          return ckCnt > 0
            ? { kind: 'feed_cookie', obj: a, label: `喂小饼干 (剩${ckCnt})`, shortBtn: `喂饼(${ckCnt})`, consumes: true, highlight: entityHighlight(a, 'coral', isCow) }
            : { kind: 'no_cookie', obj: a, label: '小饼干已用完', shortBtn: '缺饼', consumes: false, highlight: entityHighlight(a, 'coral', isCow) };
        }
        if (slot?.kind === 'hay' && !a.fedToday) {
          return state.hay >= ANIMALS[a.kind].feedNeed
            ? { kind: 'feed_hay', obj: a, label: `喂干草 (剩${state.hay})`, shortBtn: `喂草(${state.hay})`, consumes: true, highlight: entityHighlight(a, 'coral', isCow) }
            : { kind: 'no_hay', obj: a, label: '干草用完啦', shortBtn: '缺草', consumes: false, highlight: entityHighlight(a, 'coral', isCow) };
        }
        if (isCow && a.productReady) return { kind: 'milk', obj: a, label: `挤${a.name}牛奶`, shortBtn: '挤奶', consumes: false, highlight: entityHighlight(a, 'blue', true) };
        if (isCow && a.pettedToday && !a.brushedToday) return { kind: 'brush', obj: a, label: `给${a.name}刷毛`, shortBtn: '刷毛', consumes: false, highlight: entityHighlight(a, 'green', true) };
        return { kind: 'pet', obj: a, label: a.pettedToday ? `陪${a.name}玩` : `摸摸${a.name}`, shortBtn: '摸摸', consumes: false, highlight: entityHighlight(a, 'green', isCow) };
      }
    }

    // Priority 3: Decorations (A-class: explicit button/Space/E/right-click ONLY)
    const dec = getDecorAt(state, tx, ty);
    if (dec) {
      const ds = getDecorState(state, dec);
      if (dec.id === 'bench') return { kind: 'decor_bench', decor: dec, label: '坐长椅歇脚', shortBtn: '歇脚', consumes: false, highlight: tileHighlight(tx, ty, 'gold') };
      if (dec.id === 'lantern') return { kind: 'decor_lantern', decor: dec, label: ds.lanternCool ? '切回暖黄灯' : '切换冷光灯', shortBtn: '切灯', consumes: false, highlight: tileHighlight(tx, ty, 'blue') };
      if (dec.id === 'picnic_mat') {
        if (ds.picnicSnack) return { kind: 'decor_info', msg: '小伙伴正闻香靠近野餐垫！', label: '野餐茶点中', shortBtn: '野餐', consumes: false, highlight: tileHighlight(tx, ty, 'green') };
        const snack = state.bag.find((r) => ITEMS[r.id]?.category === 'dish' || r.id === 'happy_cookie');
        return snack
          ? { kind: 'decor_picnic', decor: dec, label: `摆${ITEMS[snack.id].name} (剩${snack.count})`, shortBtn: '摆茶点', consumes: true, highlight: tileHighlight(tx, ty, 'coral') }
          : { kind: 'decor_picnic', decor: dec, label: '铺野餐垫晒太阳', shortBtn: '野餐', consumes: false, highlight: tileHighlight(tx, ty, 'green') };
      }
      if (dec.id === 'flower_bed' || dec.id === 'sakura_pot') {
        return ds.wateredToday
          ? { kind: 'decor_info', msg: '花盆今天已浇水啦～', label: '花盆已浇水', shortBtn: '花盆', consumes: false, highlight: tileHighlight(tx, ty, 'green') }
          : { kind: 'decor_flower', decor: dec, label: '给花盆浇水', shortBtn: '浇花', consumes: false, highlight: tileHighlight(tx, ty, 'blue') };
      }
      if (dec.id === 'hay_bale') {
        return ds.hayPulledToday
          ? { kind: 'decor_info', msg: '干草垛今天已摸过啦～', label: '干草垛已空', shortBtn: '草垛', consumes: false, highlight: tileHighlight(tx, ty, 'gold') }
          : { kind: 'decor_hay', decor: dec, label: '摸出干草 (+1)', shortBtn: '摸草', consumes: false, highlight: tileHighlight(tx, ty, 'green') };
      }
    }

    // Priority 4: Crops, Wild Grass, Farm Soil (smart recommendations + explicit consumables!)
    const t = state.tiles[ty]?.[tx];
    if (!t) return null;
    const spr = state.sprinklers.find((s) => s.x === tx && s.y === ty);

    if (t.crop && t.crop.days >= CROPS[t.crop.id].growDays) {
      return { kind: 'harvest', tx, ty, label: `收获${CROPS[t.crop.id].shortName}`, shortBtn: '收获', consumes: false, repeatable: true, highlight: tileHighlight(tx, ty, 'green') };
    }

    // Explicit consumables ONLY when selected!
    if (slot?.kind === 'fert' && t.soil > 0 && !t.fertilized) {
      const cnt = FG.world.getExactBagCount(state, 'fertilizer');
      if (cnt > 0) return { kind: 'fertilize', tx, ty, label: `施有机肥 (剩${cnt})`, shortBtn: `施肥(${cnt})`, consumes: true, repeatable: true, highlight: tileHighlight(tx, ty, 'coral') };
    }
    if (slot?.kind === 'dew' && t.crop && t.crop.days < CROPS[t.crop.id].growDays) {
      const cnt = FG.world.getExactBagCount(state, 'growth_dew');
      if (cnt > 0) return { kind: 'use_dew', tx, ty, label: `滴彩虹露 (剩${cnt})`, shortBtn: `滴露(${cnt})`, consumes: true, repeatable: true, highlight: tileHighlight(tx, ty, 'coral') };
    }
    if (slot?.kind === 'sprinkler') {
      const inFarmPlot = tx >= FARM_PLOT.x && tx < FARM_PLOT.x + FARM_PLOT.w && ty >= FARM_PLOT.y && ty < FARM_PLOT.y + FARM_PLOT.h;
      const cnt = state.sprinklerInventory || 0;
      if (cnt > 0 && (t.soil > 0 || inFarmPlot) && !t.crop && !t.fence && !spr) {
        return { kind: 'place_sprinkler', tx, ty, label: `放洒水器 (剩${cnt})`, shortBtn: `洒水(${cnt})`, consumes: true, highlight: tileHighlight(tx, ty, 'coral') };
      }
    }

    // Smart recommendations (auto-switch basic tools when triggered!)
    if (t.wildGrass) {
      return { kind: 'scythe', tx, ty, autoTool: 2, label: '割野草 (+1)', shortBtn: '割野草', consumes: false, repeatable: true, highlight: tileHighlight(tx, ty, 'green') };
    }
    if (t.soil === 1 && t.crop) {
      return { kind: 'water', tx, ty, autoTool: 1, label: '给作物浇水', shortBtn: '浇水', consumes: false, repeatable: true, highlight: tileHighlight(tx, ty, 'blue') };
    }
    if (t.soil > 0 && !t.crop) {
      if (slot?.id === 'hoe') {
        return { kind: 'hoe', tx, ty, label: '复原草地', shortBtn: '复原', consumes: false, repeatable: true, highlight: tileHighlight(tx, ty, 'gold') };
      }
      if (slot?.id === 'watering_can' && t.soil === 1) {
        return { kind: 'water', tx, ty, autoTool: 1, label: '给空地浇水', shortBtn: '浇水', consumes: false, repeatable: true, highlight: tileHighlight(tx, ty, 'blue') };
      }
      const seedCnt = state.seeds[state.activeSeed] || 0;
      if ((slot?.id === 'seed' || slotIdx === -1) && seedCnt > 0) {
        const sName = CROPS[state.activeSeed]?.shortName || '种子';
        return { kind: 'plant', tx, ty, autoTool: 3, label: `播${sName} (剩${seedCnt})`, shortBtn: `播(${seedCnt})`, consumes: true, repeatable: true, highlight: tileHighlight(tx, ty, 'coral') };
      }
    }
    // Plain un-tilled grass: ONLY when explicitly holding Hoe! (NO sprinkler pickup here!)
    if (slot?.id === 'hoe' && !spr && t.type === 'grass' && t.soil === 0 && !t.fence && !t.wildGrass) {
      return { kind: 'hoe', tx, ty, label: '翻开耕地', shortBtn: '翻地', consumes: false, repeatable: true, highlight: tileHighlight(tx, ty, 'green') };
    }
    return null;
  }

  function getLockedTarget(state, hoverTile, isTouch) {
    const p = state.player;
    // Desktop: prefer hovered tile if reachable!
    if (!isTouch && hoverTile && hoverTile.x >= 0 && hoverTile.y >= 0 && hoverTile.x < MAP_W && hoverTile.y < MAP_H) {
      const dist = Math.hypot((hoverTile.x + 0.5) * TILE - p.x, (hoverTile.y + 0.5) * TILE - p.y);
      if (dist <= 46) {
        const act = buildActionForTile(state, hoverTile.x, hoverTile.y);
        if (act) return act;
      }
    }
    // Strictly facing 1 tile ahead
    const facing = getFacingTile(state);
    const fAct = buildActionForTile(state, facing.x, facing.y);
    if (fAct) return fAct;

    // Strictly underfoot tile / closest entity within <= 11px
    const ptx = Math.floor(p.x / TILE);
    const pty = Math.floor(p.y / TILE);
    const underEnt = findEntityInTile(state, ptx, pty, true);
    if (underEnt && Math.hypot(underEnt.obj.x - p.x, underEnt.obj.y - p.y) <= 14) {
      const eAct = buildActionForTile(state, ptx, pty, underEnt);
      if (eAct) return eAct;
    }
    return buildActionForTile(state, ptx, pty);
  }

  // Backward-compatible alias for any callers
  function getContextAction(state, particles, tx, ty) {
    if (tx !== undefined && ty !== undefined) return buildActionForTile(state, tx, ty);
    return getLockedTarget(state, null, true);
  }

  function ringBell(state, particles, ui) {
    state.bellSwingTimer = 1.6;
    FG.audio.bell();
    particles.burst((BUILDINGS.bell.x + 0.5) * TILE, (BUILDINGS.bell.y - 0.5) * TILE, 'note', 4);
    particles.floatText(state.player.x, state.player.y - 26, '叮铃铃～ 大家快来！', '#ffe680');
    const px = Math.floor(state.player.x / TILE);
    const py = Math.floor(state.player.y / TILE);
    const isRain = state.weather === 'rain';
    for (const a of state.animals) {
      if (a.state !== 'sleep') {
        a.state = 'rush';
        a.stateTimer = 8.0;
        a.bounce = 0.9;
        const gx = isRain ? (a.kind === 'chicken' ? BUILDINGS.coop.doorX : BUILDINGS.barn.doorX) : px;
        const gy = isRain ? (a.kind === 'chicken' ? PASTURE.y + 0.5 : PASTURE.y + 1.0) : py;
        // Real A* path around pasture fences & gates!
        a.path = FG.world.findPath(state, Math.floor(a.x / TILE), Math.floor(a.y / TILE), gx, gy, true, true);
        particles.burst(a.x, a.y - 14, 'sparkle', 2);
      }
    }
    ui?.toast?.(isRain ? '叮铃铃！下雨啦，小鸡和小牛正跑回屋檐下躲雨～' : '叮铃铃！小鸡和小牛正绕过牧场门朝你跑来～');
  }

  function executeAction(state, particles, ui, optTxOrAct, optTy) {
    const act = (optTxOrAct && typeof optTxOrAct === 'object')
      ? optTxOrAct
      : getContextAction(state, particles, optTxOrAct, optTy);
    if (!act) return false;
    // Smart auto-tool switch for recommended basic tools!
    if (act.autoTool !== undefined && state.selectedSlot !== act.autoTool) {
      state.lastToolSlot = act.autoTool;
      state.selectedSlot = act.autoTool;
      ui?.refreshHud?.(true);
    }
    const p = state.player;
    p.actionTimer = 0.22; p.bounce = 0.55;

    if (act.kind === 'house') { ui.openIndoor(); return true; }
    if (act.kind === 'mailbox') { state.hasUnreadMail = false; ui.openPhone(); return true; }
    if (act.kind === 'storageBox') { ui.openStorage(); return true; }
    if (act.kind === 'trough_full') { ui.toast('食槽里还是满满的金黄干草，小伙伴都吃饱啦！'); return true; }
    if (act.kind === 'decor_info') { ui.toast(act.msg); return true; }
    if (act.kind === 'coopTrough' || act.kind === 'barnTrough') {
      const animalKind = act.kind === 'coopTrough' ? 'chicken' : 'cow';
      const list = state.animals.filter((a) => a.kind === animalKind);
      const unfed = list.filter((a) => !a.fedToday);
      const needEach = ANIMALS[animalKind].feedNeed;
      const totalNeed = Math.max(needEach, unfed.length * needEach);
      if (state.hay < needEach) {
        FG.audio.error();
        ui.toast('干草不够啦！用镰刀割野草或去小卖部补货吧～');
        return false;
      }
      const spent = Math.min(state.hay, totalNeed);
      state.hay -= spent;
      if (animalKind === 'chicken') state.coopTroughFilled = true;
      else state.barnTroughFilled = true;
      let fedCnt = 0;
      let remain = spent;
      for (const a of unfed) {
        if (remain >= needEach) {
          remain -= needEach; a.fedToday = true; a.mood = Math.min(100, a.mood + 18); a.bounce = 1;
          particles.burst(a.x, a.y - 10, 'heart', 1); fedCnt++;
        }
      }
      state.mood = Math.min(100, (state.mood || 70) + 8);
      FG.audio.plant();
      const b = BUILDINGS[act.kind];
      particles.burst((b.x + 0.5) * TILE, (b.y + 0.5) * TILE, 'grass', 10);
      particles.floatText((b.x + 0.5) * TILE, b.y * TILE, `添满干草！喂饱 ${fedCnt} 只`, '#d9ff9e');
      ui.toast(`已填入 ${spent} 份干草！${animalKind === 'chicken' ? '鸡群' : '牛群'}吃得暖洋洋～`);
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'windmill_clear') {
      state.windmillProject = state.windmillProject || { vinesCleared: false, bladesFixed: false, mountedPages: [] };
      state.windmillProject.vinesCleared = true;
      state.mood = Math.min(100, (state.mood || 70) + 10);
      FG.audio.scythe();
      particles.burst((BUILDINGS.windmill.x + 2) * TILE, (BUILDINGS.windmill.y + 2) * TILE, 'grass', 14);
      particles.floatText((BUILDINGS.windmill.x + 2) * TILE, BUILDINGS.windmill.y * TILE, '藤蔓清干净啦！', '#d9ff9e');
      ui.toast('清理了风车底座的藤蔓！再点风车查看修复进度吧～');
      ui.openWindmill();
      ui.refreshHud();
      return true;
    }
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
    if (act.kind === 'windmill') { ui.openWindmill(); return true; }
    if (act.kind === 'bell') { ringBell(state, particles, ui); return true; }
    if (act.kind === 'no_hay') { FG.audio.error(); ui.toast('干草用完啦！用镰刀割野草或去小卖部补货吧～'); return false; }
    if (act.kind === 'no_cookie') { FG.audio.error(); ui.toast('小饼干用完啦！可以去奇趣堆肥做或小卖部买～'); return false; }

    if (act.kind === 'decor_bench') {
      state.mood = Math.min(100, (state.mood || 70) + 10);
      FG.audio.birds();
      particles.burst((act.decor.x + 0.5) * TILE, act.decor.y * TILE, 'petal', 6);
      particles.floatText((act.decor.x + 0.5) * TILE, (act.decor.y - 0.3) * TILE, '歇了会儿 · 心情+10', '#ffe999');
      ui.toast('坐在长椅上吹了会儿晴风，肩膀都松下来了～');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'decor_lantern') {
      const ds = getDecorState(state, act.decor);
      ds.lanternCool = !ds.lanternCool;
      FG.audio.click();
      particles.burst((act.decor.x + 0.5) * TILE, act.decor.y * TILE, 'sparkle', 5);
      ui.toast(ds.lanternCool ? '庭院灯已切换为「微风冷光」' : '庭院灯已切回「暖黄灯光」');
      return true;
    }
    if (act.kind === 'decor_flower') {
      const ds = getDecorState(state, act.decor);
      ds.wateredToday = true;
      state.mood = Math.min(100, (state.mood || 70) + 6);
      FG.audio.water();
      particles.burst((act.decor.x + 0.5) * TILE, act.decor.y * TILE, 'petal', 10);
      particles.floatText((act.decor.x + 0.5) * TILE, (act.decor.y - 0.4) * TILE, '花瓣飞舞 · 心情+6', '#ffc2d9');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'decor_hay') {
      const ds = getDecorState(state, act.decor);
      ds.hayPulledToday = true;
      state.hay += 1;
      FG.audio.scythe();
      particles.burst((act.decor.x + 0.5) * TILE, act.decor.y * TILE, 'grass', 6);
      particles.floatText((act.decor.x + 0.5) * TILE, (act.decor.y - 0.4) * TILE, '干草 +1', '#e8ff9c');
      ui.refreshHud();
      return true;
    }
    if (act.kind === 'decor_picnic') {
      const snack = state.bag.find((r) => ITEMS[r.id]?.category === 'dish' || r.id === 'happy_cookie');
      const ds = getDecorState(state, act.decor);
      if (snack) FG.world.removeBagItem(state, snack.id, snack.quality, 1);
      ds.picnicSnack = true;
      state.mood = Math.min(100, (state.mood || 70) + 14);
      FG.audio.heart();
      particles.burst((act.decor.x + 0.5) * TILE, act.decor.y * TILE, 'heart', 4);
      particles.floatText((act.decor.x + 0.5) * TILE, (act.decor.y - 0.4) * TILE, '草坪茶点 · 心情+14', '#ffb8ca');
      const px = act.decor.x; const py = act.decor.y;
      for (const a of state.animals) {
        if (Math.hypot(a.x - (px + 0.5) * TILE, a.y - (py + 0.5) * TILE) < 110) {
          a.mood = Math.min(100, a.mood + 12); a.friendship = Math.min(100, a.friendship + 5);
          a.state = 'rush'; a.stateTimer = 4; a.path = FG.world.findPath(state, Math.floor(a.x / TILE), Math.floor(a.y / TILE), px, py, true, true);
        }
      }
      ui.toast(snack ? `摆上了「${ITEMS[snack.id].name}」，附近的小伙伴都蹭过来啦！` : '铺好野餐垫晒太阳，心情变得轻飘飘～');
      ui.refreshHud();
      return true;
    }

    if (act.kind === 'creek') {
      const sp = act.spot;
      if (sp.isBottle && state.bottlesRead.length < BOTTLES.length) {
        sp.caught = true;
        state.stats.fished += 1;
        if (state.todayLog) state.todayLog.fished += 1;
        state.mood = Math.min(100, (state.mood || 70) + 6);
        FG.audio.splash();
        particles.burst((sp.x + 0.5) * TILE, (sp.y + 0.5) * TILE, 'water', 10);
        const nextB = BOTTLES[state.bottlesRead.length];
        state.bottlesRead.push(nextB.id);
        particles.floatText((sp.x + 0.5) * TILE, sp.y * TILE, '捞到漂流瓶信！', '#b8f2ff');
        ui.showDialogue([{ speaker: 'suzuran', text: `【漂流瓶 · ${nextB.title}】${nextB.text}` }], '小溪漂流瓶');
        FG.world.checkStoryProgress(state, ui);
        ui.checkPendingStory();
        ui.refreshHud();
        return true;
      }
      ui.startFishingQte(sp);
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
    if (act.kind === 'brush') {
      const a = act.obj;
      a.brushedToday = true;
      a.friendship = Math.min(100, a.friendship + 4);
      a.mood = Math.min(100, a.mood + 10);
      a.bounce = 1; a.state = 'happy'; a.stateTimer = 1.4;
      state.mood = Math.min(100, (state.mood || 70) + 6);
      FG.audio.heart();
      particles.burst(a.x, a.y - 12, 'sparkle', 9);
      particles.floatText(a.x, a.y - 26, '刷毛好舒服！亲密+4', '#fff29c');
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
    p.x = Math.max(16, Math.min((MAP_W - 1) * TILE, p.x));
    p.y = Math.max(20, Math.min((MAP_H - 1) * TILE, p.y));
  }

  function distanceToIntent(p, intent) {
    const lmRect = intent.lmType && BUILDINGS[intent.lmType === 'orders' ? 'orderBoard' : intent.lmType === 'market' ? 'marketCart' : intent.lmType];
    if (lmRect) {
      const rx1 = lmRect.x * TILE; const ry1 = lmRect.y * TILE;
      const rx2 = (lmRect.x + (lmRect.w || 1)) * TILE; const ry2 = (lmRect.y + (lmRect.h || 1)) * TILE;
      const cx = Math.max(rx1, Math.min(p.x, rx2));
      const cy = Math.max(ry1, Math.min(p.y, ry2));
      return Math.hypot(p.x - cx, p.y - cy);
    }
    return Math.hypot((intent.tx + 0.5) * TILE - p.x, (intent.ty + 0.5) * TILE - p.y);
  }

  function resolveArrivalIntent(state, particles, ui, intent) {
    const p = state.player;
    const dx = (intent.tx + 0.5) * TILE - p.x; const dy = (intent.ty + 0.5) * TILE - p.y;
    p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
    if (!intent.autoAct) return;
    if (distanceToIntent(p, intent) > 36) {
      ui?.toast?.('走不到那个位置旁边，换个角度点试试吧～');
      return;
    }
    if (intent.type === 'landmark' && intent.lmType === 'windmill') {
      ui.openWindmill();
      return;
    }
    const act = buildActionForTile(state, intent.tx, intent.ty);
    if (act && !act.consumes) executeAction(state, particles, ui, act);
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

    // Manual WASD / Joystick immediately cancels ANY path & pending intent!
    if (ix !== 0 || iy !== 0) {
      p.path = []; p.pendingClick = null; p.pendingIntent = null;
    } else if (p.pendingIntent) {
      const intent = p.pendingIntent;
      // Moving NPC re-pathing!
      if (intent.type === 'npc') {
        const npc = state.npcs?.[intent.npcId];
        if (!npc) {
          p.pendingIntent = null; p.path = [];
        } else {
          const distNow = Math.hypot(npc.x - p.x, npc.y - p.y);
          if (distNow <= 28) {
            p.pendingIntent = null; p.path = [];
            const dx = npc.x - p.x; const dy = npc.y - p.y;
            p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
            ui.openNpcChat(intent.npcId);
          } else {
            intent.repathTimer = (intent.repathTimer || 0) - dt;
            const ntx = Math.floor(npc.x / TILE); const nty = Math.floor(npc.y / TILE);
            if (intent.repathTimer <= 0 || intent.lastGoalX !== ntx || intent.lastGoalY !== nty) {
              intent.repathTimer = 0.45;
              intent.lastGoalX = ntx; intent.lastGoalY = nty;
              const sx = Math.floor(p.x / TILE); const sy = Math.floor(p.y / TILE);
              const np = FG.world.findPath(state, sx, sy, ntx, nty, false, true);
              const end = np.length > 0 ? np[np.length - 1] : { x: sx, y: sy };
              if (Math.hypot(end.x - ntx, end.y - nty) > 2.2) {
                p.pendingIntent = null; p.path = [];
                ui?.toast?.('现在过不去那边，换条路或等 TA 走过来再聊吧～');
              } else {
                p.path = np;
              }
            }
          }
        }
      } else if (intent.type === 'ground') {
        const item = state.groundItems.find((g) => g.uid === intent.groundUid);
        if (!item) { p.pendingIntent = null; p.path = []; }
        else if (Math.hypot(item.x - p.x, item.y - p.y) <= 22) {
          p.pendingIntent = null; p.path = [];
          executeAction(state, particles, ui, buildActionForTile(state, Math.floor(item.x / TILE), Math.floor(item.y / TILE), { type: 'ground', obj: item }));
        }
      } else if (p.path.length === 0) {
        // Reached destination tile for B-class / exact mature crop intent!
        p.pendingIntent = null;
        resolveArrivalIntent(state, particles, ui, intent);
      }
    }

    if (ix === 0 && iy === 0 && p.path && p.path.length > 0) {
      const wp = p.path[0];
      const wx = (wp.x + 0.5) * TILE;
      const wy = (wp.y + 0.5) * TILE;
      const dist = Math.hypot(wx - p.x, wy - p.y);
      if (dist <= 4) {
        p.path.shift();
        // Also check arrival right when last waypoint clears for landmark/harvest intents
        if (p.path.length === 0 && p.pendingIntent && p.pendingIntent.type !== 'npc' && p.pendingIntent.type !== 'ground') {
          const intent = p.pendingIntent;
          p.pendingIntent = null;
          resolveArrivalIntent(state, particles, ui, intent);
        }
      } else {
        ix = (wx - p.x) / dist;
        iy = (wy - p.y) / dist;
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
        const homeX = (a.kind === 'chicken' ? BUILDINGS.coop.doorX : BUILDINGS.barn.doorX) * TILE;
        const homeY = (a.kind === 'chicken' ? PASTURE.y + 0.4 : PASTURE.y + 1.0) * TILE;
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
    ParticleSystem, getHotbarSlots, getFacingTile, getLandmarkAt,
    findEntityAtPoint, classifyCanvasClick, buildActionForTile, getLockedTarget,
    getContextAction, ringBell, executeAction, updatePlayer, updateStations, updateAnimals,
  };
})();
