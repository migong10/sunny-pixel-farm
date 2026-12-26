(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const {
    CAREERS, CHARACTERS, WIND_PAGES, CHAPTERS, BOTTLES, PROLOGUE_BEATS, ENDING_CHOICES,
    CROPS, ITEMS, STATIONS, RECIPES, PERSONALITIES, ANIMALS,
    FARM_LEVELS, QUALITY_MULT, QUALITY_LABEL, SEASONS, WEATHERS,
    SHOP_SUPPLIES, SHOP_DECORS, ITEM_SOURCES, BUILDINGS, TILE,
  } = FG.CONST;

  class GameUI {
    constructor(app) {
      this.app = app;
      this.ordersTab = 'orders';
      this.craftTab = 'skillet';
      this.shopTab = 'seeds';
      this.journalTab = 'bag';
      this.lastHotbarSig = '';
      this.dialogueLines = [];
      this.dialogueIdx = 0;
      this.dialoguePerk = '';
      this.activeNpcId = null;
      this.prologueIdx = 0;
      this.hideOnboarding = false;
      this.bindStatic();
      this.setupDialogFallbacks();
    }

    $(id) { return document.getElementById(id); }

    bindStatic() {
      this.$('btn-bell').addEventListener('click', () => { FG.audio.ensure(); FG.entities.ringBell(this.app.state, this.app.particles, this); });
      this.$('btn-open-phone').addEventListener('click', () => { FG.audio.click(); this.openPhone(); });
      this.$('btn-open-orders').addEventListener('click', () => { FG.audio.click(); this.openOrdersSafe(); });
      this.$('btn-open-craft').addEventListener('click', () => { FG.audio.click(); this.openCraft(); });
      this.$('btn-open-shop').addEventListener('click', () => { FG.audio.click(); this.openShopSafe(); });
      this.$('btn-open-market').addEventListener('click', () => { FG.audio.click(); this.openMarket(); });
      this.$('btn-layout').addEventListener('click', () => { FG.audio.click(); this.toggleLayoutMode(); });
      this.$('btn-layout-exit').addEventListener('click', () => { FG.audio.click(); this.toggleLayoutMode(false); });
      this.$('btn-open-animals').addEventListener('click', () => { FG.audio.click(); this.openAnimals(); });
      this.$('btn-open-journal').addEventListener('click', () => { FG.audio.click(); this.openJournal(); });
      this.$('btn-sleep').addEventListener('click', () => { FG.audio.click(); this.confirmSleep(); });
      this.$('btn-confirm-sleep').addEventListener('click', () => { this.$('modal-sleep-confirm').close(); this.triggerSleep(); });
      this.$('btn-mute').addEventListener('click', () => this.toggleMute());
      this.$('btn-story-next').addEventListener('click', () => this.advanceDialogue());
      this.$('btn-hide-onboarding').addEventListener('click', () => { this.hideOnboarding = true; this.$('onboarding-card').hidden = true; });

      // Standalone Hand / Walk Mode toggle button (remember last tool!)
      this.$('btn-hand-mode').addEventListener('click', () => {
        FG.audio.ensure();
        FG.audio.click();
        this.toggleHandMode();
      });

      // Big mobile touch action button with hold-to-repeat for farm chores!
      const actBtn = this.$('touch-action-btn');
      const stopBtnHold = () => this.app.stopHoldAction();
      actBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        FG.audio.ensure();
        actBtn.setPointerCapture?.(e.pointerId);
        this.app.startHoldAction('button');
      });
      actBtn.addEventListener('pointerup', stopBtnHold);
      actBtn.addEventListener('pointercancel', stopBtnHold);
      actBtn.addEventListener('pointerleave', stopBtnHold);

      // Hotbar scroll arrows for 360px portrait screens
      this.$('hotbar-prev').addEventListener('click', () => { this.$('hud-hotbar').scrollLeft -= 160; });
      this.$('hotbar-next').addEventListener('click', () => { this.$('hud-hotbar').scrollLeft += 160; });

      // Mobile menu drawer
      this.$('btn-mobile-menu').addEventListener('click', () => {
        FG.audio.click();
        this.$('menu-btn-market').hidden = !FG.world.isMarketDay(this.app.state);
        this.$('menu-btn-mute').textContent = FG.audio.muted ? '音效：关' : '音效：开';
        this.$('modal-menu').showModal();
      });
      document.querySelectorAll('[data-menu-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const act = btn.getAttribute('data-menu-act');
          this.$('modal-menu').close();
          if (act === 'bell') FG.entities.ringBell(this.app.state, this.app.particles, this);
          if (act === 'phone') this.openPhone();
          if (act === 'orders') this.openOrdersSafe();
          if (act === 'craft') this.openCraft();
          if (act === 'shop') this.openShopSafe();
          if (act === 'market') this.openMarket();
          if (act === 'layout') this.toggleLayoutMode();
          if (act === 'animals') this.openAnimals();
          if (act === 'journal') this.openJournal();
          if (act === 'mute') this.toggleMute();
          if (act === 'sleep') this.confirmSleep();
        });
      });

      // City Prologue controls
      this.$('btn-skip-prologue').addEventListener('click', () => this.finishPrologue());
      this.$('btn-prologue-next').addEventListener('click', () => this.advancePrologue());

      // NPC gift toggle
      this.$('btn-npc-gift-toggle').addEventListener('click', () => {
        FG.audio.click();
        this.renderNpcGiftBar(this.activeNpcId);
      });

      // V5 Fishing QTE controls
      this.$('btn-fish-reel').addEventListener('click', () => this.onFishReel());
      this.$('btn-fish-cancel').addEventListener('click', () => this.cancelFishingQte());
      this.$('modal-fish-qte').addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.onFishReel(); }
      });

      document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
        btn.addEventListener('click', () => {
          FG.audio.click();
          const id = btn.getAttribute('data-close-dialog');
          this.$(id)?.close();
          if (id === 'modal-story') setTimeout(() => this.checkPendingStory(), 180);
        });
      });

      this.$('orders-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]'); if (!b) return;
        FG.audio.click(); this.ordersTab = b.getAttribute('data-tab'); this.renderOrders();
      });
      this.$('craft-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]'); if (!b) return;
        FG.audio.click(); this.craftTab = b.getAttribute('data-tab'); this.renderCraft();
      });
      this.$('shop-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]'); if (!b) return;
        FG.audio.click(); this.shopTab = b.getAttribute('data-tab'); this.renderShop();
      });
      this.$('journal-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]'); if (!b) return;
        FG.audio.click(); this.journalTab = b.getAttribute('data-tab'); this.renderJournal();
      });
    }

    toggleMute() {
      const muted = FG.audio.toggleMute();
      this.$('btn-mute').textContent = muted ? '静音中' : '音效开';
      this.$('btn-mute').classList.toggle('active-toggle', muted);
      if (!muted) FG.audio.click();
    }

    openOrdersSafe() {
      if (this.app.state.day === 1 && !this.app.state.chaptersDone.ch1) {
        return this.toast('明天清晨「今日订单」正式开放！今天先收菜、做顿热饭、找铃兰和团长聊聊天吧～');
      }
      this.ordersTab = 'orders'; this.openOrders();
    }

    openShopSafe() {
      if (this.app.state.day === 1 && !this.app.state.chaptersDone.ch1) {
        return this.toast('明天清晨「晴风小卖部」正式开门！今天先安安心心熟悉院子吧～');
      }
      this.openShop();
    }

    setupDialogFallbacks() {
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        const outside = (e, dialog) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
          let pressedOutside = false;
          dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
          dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
        }
      }
      for (const dialog of document.querySelectorAll('dialog')) {
        dialog.addEventListener('close', () => { dialog.returnValue = ''; });
      }
    }

    hasOpenDialog() {
      return !!document.querySelector('dialog[open]') || !this.$('prologue-overlay').hidden;
    }

    iconImg(key, cls = 'pixel-icon') {
      const url = FG.sprites.iconUrls[key];
      return url ? `<img src="${url}" class="${cls}" alt="">` : '';
    }

    showHud(visible) {
      this.$('hud-top').hidden = !visible;
      this.$('hotbar-wrap').hidden = !visible;
      this.$('action-dock').hidden = !visible;
      this.$('virtual-joystick').hidden = !visible || !this.app.state?.virtualJoystick;
      if (visible) this.refreshHud(true);
    }

    toast(msg) {
      const wrap = this.$('toast-container');
      const el = document.createElement('div');
      el.className = 'toast-item';
      el.textContent = msg;
      wrap.appendChild(el);
      setTimeout(() => el.remove(), 2700);
    }

    formatTime(mins) {
      const hh = Math.floor(mins / 60) % 24;
      const mm = Math.floor((mins % 60) / 10) * 10;
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }

    // ---- CITY PROLOGUE ----
    startPrologue() {
      this.prologueIdx = 0;
      this.$('prologue-overlay').hidden = false;
      this.renderPrologueBeat();
      FG.audio.alarm();
    }

    renderPrologueBeat() {
      const beat = PROLOGUE_BEATS[this.prologueIdx];
      const ov = this.$('prologue-overlay');
      ov.className = `prologue-overlay bg-${beat.bg}`;
      this.$('prologue-time').textContent = beat.time;
      this.$('prologue-icon').textContent = beat.icon;
      this.$('prologue-title').textContent = beat.title;
      this.$('prologue-text').textContent = beat.text;
      const msgEl = this.$('prologue-msg');
      if (beat.msg) { msgEl.hidden = false; msgEl.textContent = beat.msg; }
      else msgEl.hidden = true;

      const careersEl = this.$('prologue-careers');
      if (beat.id === 'night') {
        careersEl.hidden = false;
        careersEl.innerHTML = Object.values(CAREERS).map((c) => `
          <button type="button" class="career-option ${this.app.state.career === c.id ? 'selected' : ''}" data-career="${c.id}">
            <strong>${c.name}</strong><div style="font-size:12px;opacity:0.86;">${c.desc}</div>
          </button>
        `).join('');
        careersEl.querySelectorAll('[data-career]').forEach((b) => {
          b.addEventListener('click', () => {
            FG.audio.click();
            this.app.state.career = b.getAttribute('data-career');
            this.renderPrologueBeat();
          });
        });
      } else careersEl.hidden = true;
      this.$('btn-prologue-next').textContent = beat.btn;
    }

    advancePrologue() {
      if (this.prologueIdx < PROLOGUE_BEATS.length - 1) {
        this.prologueIdx += 1;
        const b = PROLOGUE_BEATS[this.prologueIdx];
        if (b.id === 'tunnel') FG.audio.birds();
        else FG.audio.msgPing();
        this.renderPrologueBeat();
      } else {
        this.finishPrologue();
      }
    }

    finishPrologue() {
      this.$('prologue-overlay').hidden = true;
      this.app.state.prologueDone = true;
      FG.world.saveGame(this.app.state);
      FG.audio.birds();
      this.showHud(true);
      this.toast('大巴驶出隧道——欢迎回到晴风小牧场！先去院子里走走吧。');
    }

    // ---- SURGICAL HUD REFRESH (NO DOM THRASHING!) ----
    refreshHud(forceHotbar = false) {
      const s = this.app.state;
      if (!s) return;
      const season = SEASONS[s.seasonIdx] || SEASONS[0];
      const w = WEATHERS[s.weather] || WEATHERS.sunny;
      const lv = FG.world.getFarmLevel(s.badges);

      this.$('hud-day').textContent = `第 ${s.day} 天`;
      const seasonEl = this.$('hud-season');
      seasonEl.textContent = season.name;
      seasonEl.className = `tag-season ${season.id}`;
      this.$('hud-time').textContent = this.formatTime(s.minuteOfDay);
      this.$('hud-weather-text').textContent = w.name;
      if (this._lastWeather !== w.id) {
        this._lastWeather = w.id;
        this.$('hud-weather-icon').innerHTML = this.iconImg(w.id);
      }
      if (!this._staticIconsSet) {
        this._staticIconsSet = true;
        this.$('hud-page-icon').innerHTML = this.iconImg('page');
        this.$('hud-coin-icon').innerHTML = this.iconImg('coin');
        this.$('hud-hay-icon').innerHTML = this.iconImg('hay');
      }
      this.$('hud-level').textContent = `Lv.${lv.level}`;
      this.$('hud-pages').textContent = `残页 ${s.windPages.length}/7`;
      this.$('hud-gold').textContent = `${s.gold}G`;
      this.$('hud-hay').textContent = `${s.hay}`;
      this.$('hud-mood').textContent = `${Math.round(s.mood ?? 72)}`;

      this.$('btn-open-market').hidden = !FG.world.isMarketDay(s);
      this.$('virtual-joystick').hidden = this.app.onTitleScreen || this.hasOpenDialog() || !s.virtualJoystick;

      const buffEl = this.$('hud-buff-pill');
      const buffs = [];
      if (s.buffs.speed > 0) buffs.push(`轻快 ${Math.ceil(s.buffs.speed)}s`);
      if (s.buffs.bond > 0) buffs.push(`人缘 ${Math.ceil(s.buffs.bond)}s`);
      if (s.buffs.luck > 0) buffs.push(`幸运 ${Math.ceil(s.buffs.luck)}s`);
      if (buffs.length > 0) { buffEl.hidden = false; buffEl.textContent = `✨ ${buffs[0]}`; }
      else buffEl.hidden = true;

      this.$('orders-dot').hidden = s.day === 1 || !s.orders.some((o) => FG.world.canCompleteOrder(s, o));
      this.$('craft-dot').hidden = !Object.values(s.stations).some((st) => !!st.ready);
      this.$('phone-dot').hidden = !(s.hasUnreadMail || s.phoneMessages?.some((m) => m.day === s.day));

      // Day 1 Onboarding Suggestion Card
      const ob = this.$('onboarding-card');
      if (s.day === 1 && !this.hideOnboarding && !this.app.onTitleScreen && !this.hasOpenDialog() && !this.app.layoutMode) {
        const chatted = (s.todayLog?.chatted || []).length > 0;
        const tilled = (s.todayLog?.tilledCount || 0) > 0 || (s.todayLog?.harvested || []).length > 0;
        const planted = (s.todayLog?.plantedCount || 0) > 0 || (s.todayLog?.wateredCount || 0) > 0;
        const cooked = (s.todayLog?.cooked || []).length > 0;
        ob.hidden = false;
        this.$('onboarding-list').innerHTML = [
          [chatted, '找铃兰或团长打个招呼'],
          [tilled, '收熟萝卜 / 翻一小块地'],
          [planted, '播一颗种子并浇水'],
          [cooked, '去暖心小炉做一顿热饭'],
          [false, '回农舍安心睡一觉'],
        ].map(([d, t]) => `<span class="${d ? 'done' : ''}">${d ? '✓' : '○'} ${t}</span>`).join('');
      } else {
        ob.hidden = true;
      }

      // Standalone Hand Mode circular button state
      const handBtn = this.$('btn-hand-mode');
      const isHand = s.selectedSlot === -1;
      handBtn.classList.toggle('active', isHand);
      this.$('hand-mode-label').textContent = isHand ? '空手' : '收手';
      this.$('action-dock').hidden = this.app.onTitleScreen || this.hasOpenDialog() || this.app.layoutMode;

      // Hotbar diff update
      const slots = FG.entities.getHotbarSlots(s);
      const sig = `${s.selectedSlot}|${slots.map((x) => `${x.id}:${x.name}:${x.count ?? ''}`).join(',')}`;
      if (forceHotbar || sig !== this.lastHotbarSig) {
        this.lastHotbarSig = sig;
        const hotbar = this.$('hud-hotbar');
        hotbar.innerHTML = slots.map((slot, i) => `
          <button type="button" class="hotbar-slot ${i === s.selectedSlot ? 'selected' : ''}" data-slot="${i}" title="${slot.name}">
            <span class="slot-key">${i + 1}</span>
            ${slot.count !== undefined ? `<span class="slot-count">${slot.count}</span>` : ''}
            ${this.iconImg(slot.icon)}
            <span class="slot-name">${slot.name}</span>
          </button>
        `).join('');
        hotbar.querySelectorAll('[data-slot]').forEach((btn) => {
          btn.addEventListener('click', () => {
            FG.audio.click();
            const idx = Number(btn.getAttribute('data-slot'));
            if (idx === 3 && s.selectedSlot === 3) this.cycleSeed();
            else { s.selectedSlot = idx; s.lastToolSlot = idx; }
            this.refreshHud(true);
          });
        });
      }

      if (this.$('modal-craft').open) this.updateCraftTimerInPlace();
    }

    toggleHandMode() {
      const s = this.app.state;
      if (s.selectedSlot >= 0) {
        s.lastToolSlot = s.selectedSlot;
        s.selectedSlot = -1;
        this.toast('已切为空手散步模式');
      } else {
        const back = typeof s.lastToolSlot === 'number' && s.lastToolSlot >= 0 && s.lastToolSlot <= 8 ? s.lastToolSlot : 0;
        s.selectedSlot = back;
        const nm = FG.entities.getHotbarSlots(s)[back]?.name || '工具';
        this.toast(`已切回「${nm}」`);
      }
      this.refreshHud(true);
    }

    autoSelectNextSeed() {
      const s = this.app.state;
      for (const k of Object.keys(CROPS)) {
        if ((s.seeds[k] || 0) > 0) { s.activeSeed = k; return; }
      }
    }

    cycleSeed() {
      const s = this.app.state;
      const keys = Object.keys(CROPS);
      const idx = keys.indexOf(s.activeSeed);
      for (let i = 1; i <= keys.length; i++) {
        const next = keys[(idx + i) % keys.length];
        if ((s.seeds[next] || 0) > 0 || i === keys.length) {
          s.activeSeed = next;
          this.toast(`切换种子：${CROPS[next].name}`);
          break;
        }
      }
    }

    updateContextHint(act) {
      const el = this.$('context-hint');
      const touchBtn = this.$('touch-action-btn');
      const show = !!act && !this.hasOpenDialog() && !this.app.onTitleScreen && !this.app.layoutMode;
      if (!show) {
        if (this._lastTouchBtnSig !== 'hidden') {
          this._lastTouchBtnSig = 'hidden';
          el.hidden = true;
          touchBtn.hidden = true;
        }
        return;
      }
      const keyHint = act.consumes ? '[空格/E/右键 · 消耗]' : '[空格/E/右键]';
      const labelTxt = `${keyHint} ${act.label}`;
      const btnTxt = act.shortBtn || act.label.slice(0, 6);
      const col = act.highlight?.color || 'coral';
      const sig = `${labelTxt}|${btnTxt}|${col}`;
      if (sig !== this._lastTouchBtnSig) {
        this._lastTouchBtnSig = sig;
        el.hidden = false;
        el.textContent = labelTxt;
        touchBtn.hidden = false;
        touchBtn.textContent = btnTxt;
        touchBtn.className = `touch-action-btn tone-${col}`;
      }
    }

    // ---- NPC CHAT & GIFTING ----
    openNpcChat(npcId) {
      const s = this.app.state;
      const def = CHARACTERS[npcId];
      const npc = s.npcs?.[npcId];
      if (!def || !npc) return;
      this.activeNpcId = npcId;
      FG.audio.chat();

      if (!npc.chattedToday) {
        npc.chattedToday = true;
        npc.friendship = Math.min(100, npc.friendship + 12);
        s.mood = Math.min(100, (s.mood || 70) + 6);
        if (s.todayLog && !s.todayLog.chatted.includes(npcId)) s.todayLog.chatted.push(npcId);
        this.toast(`和「${def.name}」聊了会儿天，好感 +12 · 心情 +6！`);
      }

      const hearts = Math.min(5, Math.floor(npc.friendship / 20));
      this.$('npc-dialog-title').textContent = `${def.name} · ${def.role}`;
      this.$('npc-portrait').src = FG.sprites.portraitUrls[npcId] || '';
      this.$('npc-speaker').textContent = def.name;
      this.$('npc-hearts').textContent = `${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)}`;
      this.$('npc-text').textContent = FG.world.getNpcDialogue(s, npcId);
      this.$('npc-gift-bar').innerHTML = '';
      this.refreshHud();
      const d = this.$('modal-npc');
      if (!d.open) d.showModal();
    }

    renderNpcGiftBar(npcId) {
      const s = this.app.state;
      const def = CHARACTERS[npcId];
      const npc = s.npcs?.[npcId];
      const bar = this.$('npc-gift-bar');
      if (npc.giftedToday) {
        bar.innerHTML = `<span class="badge green">今天已经送过礼物啦～</span>`;
        return;
      }
      if (s.bag.length === 0) {
        bar.innerHTML = `<span class="badge">背包里还没有可以送的小礼物哦</span>`;
        return;
      }
      bar.innerHTML = s.bag.slice(0, 6).map((row) => `
        <button type="button" class="wood-btn small-btn" data-gift="${row.id}|${row.quality}">
          送 ${ITEMS[row.id]?.name || row.id}
        </button>
      `).join('');
      bar.querySelectorAll('[data-gift]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [id, qs] = btn.getAttribute('data-gift').split('|');
          if (!FG.world.removeBagItem(s, id, Number(qs), 1)) return;
          npc.giftedToday = true;
          const isFav = def.favs?.includes(id);
          const isLike = def.likes?.includes(id);
          const gain = isFav ? 28 : isLike ? 18 : 10;
          npc.friendship = Math.min(100, npc.friendship + gain);
          s.mood = Math.min(100, (s.mood || 70) + (isFav ? 10 : 5));
          FG.audio.heart();
          this.$('npc-text').textContent = isFav
            ? `哇！竟然是${ITEMS[id].name}！这正是我最喜欢的，太谢谢你啦！`
            : `收下啦，你真用心！`;
          const hearts = Math.min(5, Math.floor(npc.friendship / 20));
          this.$('npc-hearts').textContent = `${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)}`;
          bar.innerHTML = `<span class="badge pink">好感 +${gain}！</span>`;
          this.refreshHud();
        });
      });
    }

    // ---- MORNING PHONE MESSAGES ----
    openPhone() {
      const s = this.app.state;
      s.hasUnreadMail = false;
      const msgs = s.phoneMessages || [];
      this.$('phone-body').innerHTML = msgs.map((m) => `
        <div class="msg-item ${m.tag}">
          <div style="display:flex;justify-content:space-between;font-weight:800;margin-bottom:3px;">
            <span>${m.from}</span><span style="font-size:11px;opacity:0.65;">第 ${m.day} 天</span>
          </div>
          <div>${m.text}</div>
        </div>
      `).join('');
      this.refreshHud();
      const d = this.$('modal-phone');
      if (!d.open) d.showModal();
    }

    // ---- V5 WINDMILL STAGED RESTORATION PROJECT ----
    openWindmill() {
      const s = this.app.state;
      if (!s.windmillProject) s.windmillProject = { vinesCleared: false, bladesFixed: false, mountedPages: [] };
      const wp = s.windmillProject;
      const hayHave = s.hay || 0;
      const shellHave = FG.world.getBagCount(s, 'shell', true);
      const canFixBlades = wp.vinesCleared && !wp.bladesFixed && hayHave >= 4 && s.gold >= 80 && shellHave >= 1;
      const unmounted = s.windPages.filter((pid) => !wp.mountedPages.includes(pid));
      const allLit = wp.bladesFixed && wp.mountedPages.length >= 7;

      const lanternsHtml = WIND_PAGES.map((p, idx) => {
        const lit = wp.mountedPages.includes(p.id) || s.chaptersDone.finale;
        return `<div class="wm-lantern ${lit ? 'lit' : ''}" title="${p.title}">${lit ? '★' : idx + 1}</div>`;
      }).join('');

      let html = `
        <div class="wm-lantern-row">${lanternsHtml}</div>
        <div class="summary-line"><span>风车状态</span><strong>${s.chaptersDone.finale ? '欢快转动中！' : wp.bladesFixed ? '扇叶已修好，等待点亮 7 盏风灯' : wp.vinesCleared ? '藤蔓已清，等待修缮扇叶' : '被藤蔓缠住静止中'}</strong></div>
        <div class="wm-step ${wp.vinesCleared ? 'done' : ''}">
          <div><strong>第一步：清理底座藤蔓</strong><div class="item-desc">${wp.vinesCleared ? '已完成！风车可以轻轻晃动了。' : '手动清理缠在风车底座的老藤蔓（也可以持镰刀直接点风车）。'}</div></div>
          ${wp.vinesCleared ? '<span class="badge green">已完成</span>' : '<button type="button" class="wood-btn small-btn primary-btn" id="btn-wm-vines">清理藤蔓</button>'}
        </div>
        <div class="wm-step ${wp.bladesFixed ? 'done' : ''}">
          <div><strong>第二步：修缮破损扇叶</strong><div class="item-desc">需 <span class="badge ${hayHave >= 4 ? 'green' : ''}">干草 ${hayHave}/4</span> <span class="badge ${s.gold >= 80 ? 'green' : ''}">金币 ${s.gold}/80G</span> <span class="badge ${shellHave >= 1 ? 'green' : ''}">彩虹河贝 ${shellHave}/1</span></div></div>
          ${wp.bladesFixed ? '<span class="badge green">已修好</span>' : `<button type="button" class="wood-btn small-btn ${canFixBlades ? 'primary-btn' : 'unaffordable'}" id="btn-wm-fix" ${canFixBlades ? '' : 'disabled'}>敲击修缮</button>`}
        </div>
        <div class="wm-step ${wp.mountedPages.length >= 7 ? 'done' : ''}">
          <div><strong>第三步：嵌回 7 张《风物谱》残页</strong><div class="item-desc">已镶嵌 <strong>${wp.mountedPages.length}/7</strong> 张，已找到未镶嵌 <strong>${unmounted.length}</strong> 张。</div></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
            ${unmounted.length > 0 ? `<button type="button" class="wood-btn small-btn primary-btn" id="btn-wm-mount">嵌回残页 (${unmounted.length})</button>` : '<button type="button" class="wood-btn small-btn" id="btn-wm-codex">查看进度</button>'}
          </div>
        </div>
        ${allLit && !s.chaptersDone.finale ? `<div class="summary-total"><span>🌟 7 盏风灯全亮！可以重启风车了</span><button type="button" class="wood-btn small-btn primary-btn" id="btn-wm-restart">推动开关！</button></div>` : ''}
      `;
      this.$('windmill-body').innerHTML = html;

      this.$('btn-wm-vines')?.addEventListener('click', () => {
        wp.vinesCleared = true; s.mood = Math.min(100, (s.mood || 70) + 10);
        FG.audio.scythe();
        this.app.particles.burst((BUILDINGS.windmill.x + 2) * TILE, (BUILDINGS.windmill.y + 2) * TILE, 'grass', 14);
        this.toast('藤蔓清干净啦！风车叶子开始轻轻晃动～');
        this.openWindmill(); this.refreshHud();
      });
      this.$('btn-wm-fix')?.addEventListener('click', () => {
        if (s.hay < 4 || s.gold < 80 || FG.world.getBagCount(s, 'shell', true) < 1) return;
        s.hay -= 4; s.gold -= 80; FG.world.consumeIngredient(s, 'shell', 1, true);
        wp.bladesFixed = true; s.mood = Math.min(100, (s.mood || 70) + 15);
        FG.audio.goal();
        this.app.particles.burst((BUILDINGS.windmill.x + 2) * TILE, (BUILDINGS.windmill.y + 1.5) * TILE, 'sparkle', 14);
        this.toast('咔嗒！风车扇叶修好了，慢慢试转了起来！');
        this.openWindmill(); this.refreshHud();
      });
      this.$('btn-wm-mount')?.addEventListener('click', () => {
        for (const pid of unmounted) if (!wp.mountedPages.includes(pid)) wp.mountedPages.push(pid);
        FG.audio.magic();
        this.app.particles.burst((BUILDINGS.windmill.x + 2) * TILE, (BUILDINGS.windmill.y + 2) * TILE, 'gold', 12);
        this.toast(`嵌回了 ${unmounted.length} 张《风物谱》，风灯逐一点亮！`);
        this.openWindmill(); this.refreshHud();
      });
      this.$('btn-wm-codex')?.addEventListener('click', () => {
        this.$('modal-windmill').close();
        this.openJournal('pages');
      });
      this.$('btn-wm-restart')?.addEventListener('click', () => {
        this.$('modal-windmill').close();
        FG.world.checkStoryProgress(s, this);
        if (!s.chaptersDone.finale) {
          s.chaptersDone.finale = true;
          this.showDialogue(CHAPTERS.finale.lines, CHAPTERS.finale.title, CHAPTERS.finale.perk, true);
        } else {
          this.checkPendingStory();
        }
      });

      const d = this.$('modal-windmill'); if (!d.open) d.showModal();
    }

    // ---- V5 GARDEN STORAGE BOX ----
    openStorage() {
      const s = this.app.state;
      const bagHtml = s.bag.length === 0
        ? `<div class="empty-note" style="padding:12px;">背包空空的</div>`
        : s.bag.map((r) => `
          <div class="item-card" style="padding:7px 9px;">
            <div class="item-icon-box" style="width:34px;height:34px;">${this.iconImg(r.id)}</div>
            <div class="item-meta">
              <div class="item-title" style="font-size:12.5px;">${ITEMS[r.id]?.name || r.id}${QUALITY_LABEL[r.quality || 0]} ×${r.count}</div>
            </div>
            <button type="button" class="wood-btn small-btn" data-st-put="${r.id}|${r.quality}" style="padding:3px 7px;font-size:11px;">存1</button>
          </div>
        `).join('');
      const boxHtml = (!s.storageBox || s.storageBox.length === 0)
        ? `<div class="empty-note" style="padding:12px;">木箱里还没有东西哦</div>`
        : s.storageBox.map((r) => `
          <div class="item-card" style="padding:7px 9px;">
            <div class="item-icon-box" style="width:34px;height:34px;">${this.iconImg(r.id)}</div>
            <div class="item-meta">
              <div class="item-title" style="font-size:12.5px;">${ITEMS[r.id]?.name || r.id}${QUALITY_LABEL[r.quality || 0]} ×${r.count}</div>
            </div>
            <button type="button" class="wood-btn small-btn primary-btn" data-st-take="${r.id}|${r.quality}" style="padding:3px 7px;font-size:11px;">取1</button>
          </div>
        `).join('');
      this.$('storage-body').innerHTML = `
        <div class="storage-cols">
          <div class="storage-col"><h3>我的背包</h3>${bagHtml}</div>
          <div class="storage-col"><h3>耕作区木箱</h3>${boxHtml}</div>
        </div>
      `;
      this.$('storage-body').querySelectorAll('[data-st-put]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [id, qs] = btn.getAttribute('data-st-put').split('|');
          if (FG.world.storeToBox(s, id, Number(qs), 1)) { FG.audio.click(); this.openStorage(); this.refreshHud(); }
        });
      });
      this.$('storage-body').querySelectorAll('[data-st-take]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [id, qs] = btn.getAttribute('data-st-take').split('|');
          if (FG.world.takeFromBox(s, id, Number(qs), 1)) { FG.audio.click(); this.openStorage(); this.refreshHud(); }
        });
      });
      const d = this.$('modal-storage'); if (!d.open) d.showModal();
    }

    // ---- V5 MINI FARMHOUSE INTERIOR ----
    openIndoor() {
      const s = this.app.state;
      const mountedCnt = (s.windmillProject?.mountedPages || []).length;
      const dishes = s.bag.filter((r) => ITEMS[r.id]?.buff);
      this.$('indoor-body').innerHTML = `
        <div class="indoor-scene">
          <button type="button" class="indoor-hotspot" id="hs-bed">
            <span class="hs-emoji">🛏️</span>
            <strong>温暖小床</strong>
            <span>睡个整觉，迎接明天</span>
          </button>
          <button type="button" class="indoor-hotspot" id="hs-table">
            <span class="hs-emoji">🍽️</span>
            <strong>木餐桌</strong>
            <span>${dishes.length > 0 ? `有 ${dishes.length} 样热料理可品尝` : '去背包查看或工坊做顿饭'}</span>
          </button>
          <button type="button" class="indoor-hotspot" id="hs-desk">
            <span class="hs-emoji">📖</span>
            <strong>风物书桌</strong>
            <span>残页 ${s.windPages.length}/7 · 漂流信 ${s.bottlesRead.length}/5</span>
          </button>
          <button type="button" class="indoor-hotspot" id="hs-wall">
            <span class="hs-emoji">🏮</span>
            <strong>装裱纪念墙</strong>
            <span>风车已点亮 ${mountedCnt}/7 盏灯</span>
          </button>
        </div>
        <div class="summary-line" style="font-size:12px;gap:8px;flex-wrap:wrap;"><span style="white-space:nowrap;">当前心情：<strong>${Math.round(s.mood ?? 72)}</strong></span><span>屋檐外风声轻轻，点 × 出门</span></div>
      `;
      this.$('hs-bed').addEventListener('click', () => { this.$('modal-indoor').close(); this.confirmSleep(); });
      this.$('hs-table').addEventListener('click', () => {
        if (dishes.length === 0) { this.$('modal-indoor').close(); this.openCraft('skillet'); return this.toast('餐桌还空着，先去暖心小炉做顿热饭吧～'); }
        const r = dishes[0];
        if (!FG.world.removeBagItem(s, r.id, r.quality, 1)) return;
        const b = ITEMS[r.id].buff;
        s.buffs[b.kind] = Math.max(s.buffs[b.kind] || 0, Math.round(b.dur * ((r.quality || 0) === 2 ? 1.5 : 1) * (s.chaptersDone.ch3 ? 1.5 : 1)));
        s.mood = Math.min(100, (s.mood || 70) + 14);
        FG.audio.magic();
        this.toast(`在餐桌慢慢吃掉了「${ITEMS[r.id].name}」，心情 +14 · 获得「${b.name}」！`);
        this.openIndoor(); this.refreshHud();
      });
      this.$('hs-desk').addEventListener('click', () => { this.$('modal-indoor').close(); this.openJournal('bottles'); });
      this.$('hs-wall').addEventListener('click', () => { this.$('modal-indoor').close(); this.openWindmill(); });
      const d = this.$('modal-indoor'); if (!d.open) d.showModal();
    }

    // ---- V5 CREEK FISHING BITE QTE ----
    startFishingQte(spot) {
      if (this._fishTimer) clearTimeout(this._fishTimer);
      if (this._fishMissTimer) clearTimeout(this._fishMissTimer);
      this._fishSpot = spot;
      this._fishBiting = false;
      this.$('fish-bobber').classList.remove('bite');
      this.$('fish-alert').hidden = true;
      this.$('fish-qte-status').textContent = '浮标轻轻晃动，等「！」出现时点击收竿～';
      this.$('btn-fish-reel').textContent = '静静等鱼咬钩…';
      FG.audio.splash();
      const d = this.$('modal-fish-qte'); if (!d.open) d.showModal();
      const waitMs = 1000 + Math.random() * 1100;
      this._fishTimer = setTimeout(() => {
        this._fishBiting = true;
        this.$('fish-bobber').classList.add('bite');
        this.$('fish-alert').hidden = false;
        this.$('fish-qte-status').textContent = '咬钩啦！快点击「收竿！」（或按空格）';
        this.$('btn-fish-reel').textContent = '收竿！！';
        FG.audio.egg();
        const windowMs = (this.app.state.mood || 70) >= 80 ? 2500 : 2100;
        this._fishMissTimer = setTimeout(() => {
          this._fishBiting = false;
          this.$('fish-bobber').classList.remove('bite');
          this.$('fish-alert').hidden = true;
          this.$('fish-qte-status').textContent = '小鱼轻轻溜走啦，再抛一次试试吧～';
          this.$('btn-fish-reel').textContent = '再试一次';
        }, windowMs);
      }, waitMs);
    }

    onFishReel() {
      const sp = this._fishSpot;
      if (!sp) return this.cancelFishingQte();
      if (this.$('btn-fish-reel').textContent === '再试一次') {
        return this.startFishingQte(sp);
      }
      if (!this._fishBiting) {
        if (this._fishTimer) clearTimeout(this._fishTimer);
        this.$('fish-qte-status').textContent = '拉早了一点点！等「！」冒出来再拉～';
        this.$('btn-fish-reel').textContent = '再试一次';
        return;
      }
      if (this._fishMissTimer) clearTimeout(this._fishMissTimer);
      this._fishBiting = false;
      this.$('modal-fish-qte').close();
      const s = this.app.state;
      sp.caught = true;
      s.stats.fished += 1;
      if (s.todayLog) s.todayLog.fished += 1;
      s.mood = Math.min(100, (s.mood || 70) + 6);
      const got = Math.random() < 0.42 ? 'shell' : 'fish';
      const cnt = s.buffs.luck > 0 && Math.random() < 0.35 ? 2 : 1;
      FG.world.addBagItem(s, got, 0, cnt);
      FG.audio.harvest();
      this.app.particles.burst((sp.x + 0.5) * TILE, (sp.y + 0.5) * TILE, 'water', 12);
      this.app.particles.floatText((sp.x + 0.5) * TILE, sp.y * TILE, `${ITEMS[got].name} ×${cnt}`, '#ffe999');
      this.toast(`🎣 好手感！钓到了「${ITEMS[got].name}」×${cnt}！`);
      FG.world.checkStoryProgress(s, this);
      this.checkPendingStory();
      this.refreshHud();
    }

    cancelFishingQte() {
      if (this._fishTimer) clearTimeout(this._fishTimer);
      if (this._fishMissTimer) clearTimeout(this._fishMissTimer);
      this._fishBiting = false;
      this._fishSpot = null;
      this.$('modal-fish-qte').close();
    }

    // ---- WINTER FINALE 3 ACTIVE CHOICES ----
    openEndingChoices() {
      const body = this.$('ending-body');
      body.innerHTML = `<div class="empty-note" style="font-size:13px;">风车重新转起来了，城里的邀请也刚好发到手机上。这一次，你来决定接下来的节奏——<strong>任何选择都不会锁定继续游玩。</strong></div>`
        + ENDING_CHOICES.map((c) => `
          <div class="item-card">
            <div class="item-meta">
              <div class="item-title">${c.title}</div>
              <div class="item-desc">${c.desc}</div>
            </div>
            <button type="button" class="wood-btn small-btn primary-btn" data-end="${c.id}">选这个</button>
          </div>
        `).join('');
      body.querySelectorAll('[data-end]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ch = ENDING_CHOICES.find((x) => x.id === btn.getAttribute('data-end'));
          this.app.state.endingChoice = ch.id;
          this.$('modal-ending').close();
          this.showDialogue([{ speaker: 'maiya', text: ch.epilogue }], `尾声 · ${ch.title}`, '恭喜通关！晴风自由季永久开启');
          FG.world.saveGame(this.app.state);
        });
      });
      this.$('modal-ending').showModal();
    }

    // ---- STORY DIALOGUE ----
    checkPendingStory() {
      const s = this.app.state;
      if (this.hasOpenDialog() || this.app.onTitleScreen || this.app.sleeping) return;
      if (s.pendingStoryQueue && s.pendingStoryQueue.length > 0) {
        const chId = s.pendingStoryQueue.shift();
        const ch = CHAPTERS[chId];
        if (ch) {
          s.chaptersDone[chId] = true;
          this.showDialogue(ch.lines, ch.title, ch.perk || '', chId === 'finale');
        }
      }
    }

    showDialogue(lines, title = '晴风小剧场', perk = '', isFinale = false) {
      this.dialogueLines = lines; this.dialogueIdx = 0; this.dialoguePerk = perk; this._afterFinale = isFinale;
      this.$('story-title').textContent = title;
      this.renderDialogueLine();
      const d = this.$('modal-story');
      if (!d.open) d.showModal();
    }

    renderDialogueLine() {
      const line = this.dialogueLines[this.dialogueIdx]; if (!line) return;
      const ch = CHARACTERS[line.speaker] || CHARACTERS.maiya;
      this.$('story-portrait').src = FG.sprites.portraitUrls[ch.id] || '';
      this.$('story-speaker').textContent = ch.name;
      this.$('story-text').textContent = line.text;
      const isLast = this.dialogueIdx >= this.dialogueLines.length - 1;
      const perkEl = this.$('story-perk');
      if (isLast && this.dialoguePerk) { perkEl.hidden = false; perkEl.textContent = `🌟 ${this.dialoguePerk}`; }
      else perkEl.hidden = true;
      this.$('btn-story-next').textContent = isLast ? '收下心意' : '下一句';
    }

    advanceDialogue() {
      FG.audio.click();
      if (this.dialogueIdx < this.dialogueLines.length - 1) {
        this.dialogueIdx += 1; this.renderDialogueLine();
      } else {
        this.$('modal-story').close();
        if (this._afterFinale && !this.app.state.endingChoice) {
          this._afterFinale = false;
          setTimeout(() => this.openEndingChoices(), 200);
        } else {
          setTimeout(() => this.checkPendingStory(), 220);
        }
      }
    }

    // ---- LAYOUT MODE ----
    toggleLayoutMode(force) {
      const next = force !== undefined ? force : !this.app.layoutMode;
      this.app.layoutMode = next;
      this.app.stopHoldAction();
      this.$('layout-bar').hidden = !next;
      this.$('hotbar-wrap').hidden = next;
      this.$('action-dock').hidden = next;
      if (next) {
        this.app.layoutTool = 'pickup';
        this.renderLayoutBar();
        this.toast('点击空地放置，点击已有装饰或洒水器收回！');
      }
    }

    renderLayoutBar() {
      const s = this.app.state;
      const items = [{ id: 'pickup', label: '收回', count: '↩' }];
      if ((s.sprinklerInventory || 0) > 0) items.push({ id: 'sprinkler', label: '洒水器', count: s.sprinklerInventory });
      for (const dec of SHOP_DECORS) {
        const cnt = s.decorInventory[dec.id] || 0;
        if (cnt > 0) items.push({ id: dec.id, label: dec.name, count: cnt });
      }
      const wrap = this.$('layout-items');
      wrap.innerHTML = items.map((it) => `
        <button type="button" class="wood-btn small-btn ${this.app.layoutTool === it.id ? 'primary-btn' : ''}" data-ltool="${it.id}">${it.label}(${it.count})</button>
      `).join('');
      wrap.querySelectorAll('[data-ltool]').forEach((btn) => {
        btn.addEventListener('click', () => { FG.audio.click(); this.app.layoutTool = btn.getAttribute('data-ltool'); this.renderLayoutBar(); });
      });
    }

    handleLayoutClick(tx, ty) {
      const s = this.app.state;
      const tool = this.app.layoutTool;
      if (tool === 'pickup') {
        const spIdx = s.sprinklers.findIndex((x) => x.x === tx && x.y === ty);
        if (spIdx !== -1) { s.sprinklers.splice(spIdx, 1); s.sprinklerInventory = (s.sprinklerInventory || 0) + 1; FG.audio.click(); this.renderLayoutBar(); this.refreshHud(true); return this.toast('已收回竹筒洒水器！'); }
        const dIdx = s.decors.findIndex((x) => x.x === tx && x.y === ty);
        if (dIdx !== -1) { const rm = s.decors.splice(dIdx, 1)[0]; s.decorInventory[rm.id] = (s.decorInventory[rm.id] || 0) + 1; FG.audio.click(); this.renderLayoutBar(); return this.toast('已收回装饰！'); }
        return;
      }
      if (FG.world.isBlocked(s, tx, ty, false)) { FG.audio.error(); return this.toast('这里有障碍物，换个绿框位置试试！'); }
      if (tool === 'sprinkler') {
        if ((s.sprinklerInventory || 0) <= 0) return;
        s.sprinklerInventory -= 1; s.sprinklers.push({ x: tx, y: ty });
        FG.world.applySprinklers(s); FG.audio.water();
        if (s.sprinklerInventory === 0) this.app.layoutTool = 'pickup';
        this.renderLayoutBar(); this.refreshHud(true); return this.toast('已放置竹筒洒水器！');
      }
      if ((s.decorInventory[tool] || 0) > 0 && !s.decors.some((d) => d.x === tx && d.y === ty)) {
        s.decorInventory[tool] -= 1; s.decors.push({ id: tool, x: tx, y: ty }); FG.audio.place();
        if (s.decorInventory[tool] === 0) this.app.layoutTool = 'pickup';
        this.renderLayoutBar();
      }
    }

    // ---- ORDERS, CRAFT, MARKET, SHOP ----
    openOrders() { this.renderOrders(); const d = this.$('modal-orders'); if (!d.open) d.showModal(); }
    renderOrders() {
      const s = this.app.state;
      this.$('orders-tabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === this.ordersTab));
      const body = this.$('orders-body');
      if (this.ordersTab === 'orders') {
        const allDone = s.orders.every((o) => o.done);
        let html = `<div class="settings-row" style="font-size:12px;">
          <span>金蛋/星奶兼容普通配方且<strong>收益×1.5</strong></span>
          <label style="white-space:nowrap;font-weight:700;cursor:pointer;"><input type="checkbox" id="chk-prefer-normal" ${s.preferNormal ? 'checked' : ''}> 优先用普通蛋奶</label>
        </div>`;
        html += s.orders.map((ord) => {
          const can = FG.world.canCompleteOrder(s, ord);
          const isHot = s.weather === 'rain' && !!(ord.items.bread || ord.items.egg_toast || ord.items.pudding);
          const showGold = isHot ? Math.round(ord.gold * 1.2) : ord.gold;
          const reqHtml = Object.entries(ord.items).map(([id, need]) => {
            const have = FG.world.getBagCount(s, id, true);
            return `<span class="badge ${have >= need ? 'green' : ''}">${ITEMS[id].name} ${have}/${need}</span>`;
          }).join(' ');
          return `<div class="item-card ${ord.done ? 'done' : ''}">
            <div class="item-icon-box">${this.iconImg(ord.done ? 'badge' : Object.keys(ord.items)[0])}</div>
            <div class="item-meta">
              <div class="item-title">${ord.customer} <span class="badge">${showGold}G</span>${isHot ? '<span class="badge rain-bonus-badge">雨天热食+20%</span>' : ''}<span class="badge pink">徽章+${ord.badges}</span></div>
              <div class="item-desc">需求：${reqHtml}</div>
            </div>
            <button type="button" class="wood-btn small-btn ${can ? 'primary-btn' : 'unaffordable'}" data-deliver="${ord.uid}" ${ord.done || !can ? 'disabled' : ''}>${ord.done ? '已完成' : '交付'}</button>
          </div>`;
        }).join('');
        if (allDone) {
          html += `<div class="summary-total"><span>🎉 今日委托圆满！</span>${!s.ordersRefreshUsedToday ? `<button type="button" class="wood-btn small-btn primary-btn" id="btn-refresh-orders">再领3单</button>` : `<span class="badge green">已加单</span>`}</div>`;
        }
        body.innerHTML = html;
        this.$('chk-prefer-normal')?.addEventListener('change', (e) => { s.preferNormal = e.target.checked; });
        this.$('btn-refresh-orders')?.addEventListener('click', () => {
          s.ordersRefreshUsedToday = true; s.ordersClearBonusClaimed = false;
          s.orders = FG.world.generateOrders(s, 3); FG.audio.click(); this.renderOrders(); this.refreshHud();
        });
        body.querySelectorAll('[data-deliver]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const res = FG.world.deliverOrder(s, btn.getAttribute('data-deliver'), this);
            if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
            FG.audio.orderDone();
            const isRainHot = s.weather === 'rain' && res.order && (res.order.items.bread || res.order.items.egg_toast || res.order.items.pudding);
            this.toast(`完成委托！+${res.finalGold}G${res.usedGolden ? '（金星×1.5!）' : ''}${isRainHot ? '（雨天热食+20%!）' : ''}`);
            this.renderOrders(); this.refreshHud();
            setTimeout(() => this.checkPendingStory(), 150);
          });
        });
      } else {
        if (s.bag.length === 0) { body.innerHTML = `<div class="empty-note">背包空空的～</div>`; return; }
        body.innerHTML = `<div class="card-grid">${s.bag.map((row) => {
          const item = ITEMS[row.id]; if (!item) return '';
          const unit = Math.round(item.sellPrice * QUALITY_MULT[row.quality || 0]);
          return `<div class="item-card"><div class="item-icon-box">${this.iconImg(row.id)}</div>
            <div class="item-meta"><div class="item-title">${item.name}${QUALITY_LABEL[row.quality || 0]} <span class="badge green">×${row.count}</span></div><div class="item-desc">单价 ${unit}G</div></div>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <button type="button" class="wood-btn small-btn primary-btn" data-sell="${row.id}|${row.quality}|1">卖1</button>
              ${row.count > 1 ? `<button type="button" class="wood-btn small-btn" data-sell="${row.id}|${row.quality}|${row.count}" style="font-size:11px;padding:3px 7px;">全卖</button>` : ''}
            </div></div>`;
        }).join('')}</div>`;
        body.querySelectorAll('[data-sell]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const [id, qs, cs] = btn.getAttribute('data-sell').split('|'); const q = Number(qs); const cnt = Number(cs);
            if (!FG.world.removeBagItem(s, id, q, cnt)) return;
            const gain = Math.round(ITEMS[id].sellPrice * QUALITY_MULT[q]) * cnt;
            s.gold += gain; FG.audio.coin();
            if (cnt > 1) this.toast(`批量卖出 ${ITEMS[id].name} ×${cnt}，入账 +${gain}G！`);
            this.renderOrders(); this.refreshHud();
          });
        });
      }
    }

    openCraft(stationId) { if (stationId) this.craftTab = stationId; this.renderCraft(); const d = this.$('modal-craft'); if (!d.open) d.showModal(); }
    updateCraftTimerInPlace() {
      const s = this.app.state; const st = s.stations[this.craftTab]; const timerEl = this.$('craft-timer-text');
      if (st?.recipeId && !st.ready && timerEl) {
        timerEl.textContent = `${Math.min(100, Math.round((st.elapsed / st.duration) * 100))}% · 剩余 ${Math.max(0, Math.ceil(st.duration - st.elapsed))}s`;
      } else if ((st?.ready && !this.$('btn-collect-station')) || (!st?.recipeId && timerEl)) this.renderCraft();
    }
    renderCraft() {
      const s = this.app.state; const lv = FG.world.getFarmLevel(s.badges).level;
      this.$('craft-tabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === this.craftTab));
      const st = s.stations[this.craftTab]; const stDef = STATIONS[this.craftTab];
      st.queue = st.queue || [];
      const recipes = RECIPES.filter((r) => r.station === this.craftTab);
      const qTxt = st.queue.length > 0
        ? ` · 排队 ${st.queue.length}/2（${st.queue.map((q) => ITEMS[RECIPES.find((x) => x.id === q.recipeId)?.output]?.name || '').join('、')}）`
        : '';
      let statusHtml = `<div class="summary-line"><span><strong>${stDef.name}</strong>：${stDef.desc}${qTxt}</span><span class="badge green">空闲</span></div>`;
      if (st.ready) statusHtml = `<div class="summary-total"><span>✨ 已做好：${ITEMS[st.ready.itemId].name}${QUALITY_LABEL[st.ready.quality || 0]} ×${st.ready.count}${qTxt}</span><button type="button" class="wood-btn small-btn primary-btn" id="btn-collect-station">领取</button></div>`;
      else if (st.recipeId) {
        const r = RECIPES.find((x) => x.id === st.recipeId);
        statusHtml = `<div class="summary-line"><span>制作中：<strong>${ITEMS[r.output].name}</strong>${qTxt}</span><span id="craft-timer-text">${Math.round((st.elapsed / st.duration) * 100)}% · 剩余 ${Math.ceil(st.duration - st.elapsed)}s</span></div>`;
      }
      const busy = !!st.recipeId || !!st.ready;
      this.$('craft-body').innerHTML = statusHtml + `<div class="card-grid">${recipes.map((r) => {
        const locked = lv < r.unlockLevel;
        const queueFull = busy && st.queue.length >= 2;
        const missing = Object.entries(r.inputs).filter(([id, n]) => FG.world.getBagCount(s, id, true) < n);
        const can = !locked && !queueFull && missing.length === 0;
        const inp = Object.entries(r.inputs).map(([id, n]) => `<span class="badge ${FG.world.getBagCount(s, id, true) >= n ? 'green' : ''}">${ITEMS[id].name} ${FG.world.getBagCount(s, id, true)}/${n}</span>`).join(' ');
        const srcHint = missing.length > 0 && ITEM_SOURCES[missing[0][0]]
          ? `<div class="source-hint">缺 ${ITEMS[missing[0][0]].name}：${ITEM_SOURCES[missing[0][0]]}</div>` : '';
        return `<div class="item-card" style="${locked ? 'opacity:0.65;' : ''}"><div class="item-icon-box">${this.iconImg(r.output)}</div>
          <div class="item-meta"><div class="item-title">${ITEMS[r.output].name} ×${r.outCount} <span class="badge">${r.duration}s</span> ${locked ? `<span class="badge pink">Lv.${r.unlockLevel}</span>` : ''}</div><div class="item-desc">${inp}${srcHint}</div></div>
          <button type="button" class="wood-btn small-btn ${can ? 'primary-btn' : 'unaffordable'}" data-craft="${r.id}" ${!can ? 'disabled' : ''}>${busy && !queueFull ? '排队' : '制作'}</button></div>`;
      }).join('')}</div>`;
      this.$('btn-collect-station')?.addEventListener('click', () => {
        const got = FG.world.collectStation(s, this.craftTab);
        if (got) {
          FG.audio.harvest(); s.mood = Math.min(100, (s.mood || 70) + 10);
          if (s.todayLog) s.todayLog.cooked.push(ITEMS[got.itemId].name);
          this.toast(`收到「${ITEMS[got.itemId].name}」×${got.count}！`);
          FG.world.checkStoryProgress(s, this); this.renderCraft(); this.refreshHud();
        }
      });
      this.$('craft-body').querySelectorAll('[data-craft]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = FG.world.startRecipe(s, btn.getAttribute('data-craft'));
          if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
          FG.audio.sizzle();
          if (res.queued) this.toast(`已加入排队！当前完成会自动开始下一份～`);
          this.renderCraft(); this.refreshHud();
        });
      });
    }

    openMarket() {
      const s = this.app.state; const hots = s.marketHotItems || [];
      if (!s.marketStall) s.marketStall = { slots: [], soldToday: 0 };
      const slots = s.marketStall.slots || [];
      const stallSlotsHtml = [0, 1, 2].map((i) => {
        const it = slots[i];
        if (!it) return `<div class="stall-slot"><span>摊位 ${i + 1}</span><span style="opacity:0.65;font-size:11px;">点下方摆货</span></div>`;
        return `<div class="stall-slot filled">${this.iconImg(it.id)}<span>${ITEMS[it.id]?.name || it.id}</span></div>`;
      }).join('');

      let html = `<div class="story-content" style="padding:4px 0 8px;"><img src="${FG.sprites.portraitUrls.captain}" class="story-portrait" style="width:50px;height:50px;" alt="">
        <div class="story-text" style="font-size:13px;">喵呜～ 今天热门 <strong>${hots.map((k) => ITEMS[k]?.name || k).join('、')}</strong>（<strong>1.4×</strong>）！摆摊开张额外 +10% 热闹溢价。累计集市：<strong>${s.marketGoldEarned}G</strong></div></div>
        <div class="stall-slot-row">${stallSlotsHtml}</div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          ${slots.length > 0 ? `<button type="button" class="wood-btn small-btn" id="btn-stall-clear">撤回摆货</button>` : ''}
          <button type="button" class="wood-btn small-btn primary-btn ${slots.length === 0 ? 'unaffordable' : ''}" id="btn-stall-open" ${slots.length === 0 ? 'disabled' : ''}>敲铃开摊 (${slots.length}/3)</button>
        </div>
        <div class="card-grid"><div class="item-card"><div class="item-icon-box">${this.iconImg('golden_egg')}</div>
        <div class="item-meta"><div class="item-title">稀有彩蛋 <span class="badge pink">必出焦糖小鸡</span></div></div>
        <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 220 ? 'unaffordable' : ''}" id="btn-buy-rare-chicken">220G</button></div>
        ${s.bag.map((row) => {
          const it = ITEMS[row.id]; if (!it) return '';
          const hot = hots.includes(row.id);
          const price = Math.round(it.sellPrice * QUALITY_MULT[row.quality || 0] * (hot ? 1.4 : 1));
          return `<div class="item-card ${hot ? 'done' : ''}"><div class="item-icon-box">${this.iconImg(row.id)}</div>
            <div class="item-meta"><div class="item-title">${it.name}${QUALITY_LABEL[row.quality]} ${hot ? '<span class="badge pink">1.4x</span>' : ''} ×${row.count}</div><div class="item-desc">摊位价 ≈${Math.round(price * 1.1)}G</div></div>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <button type="button" class="wood-btn small-btn" data-mput="${row.id}|${row.quality}|${price}" ${slots.length >= 3 ? 'disabled' : ''} style="font-size:11px;padding:3px 7px;">摆上摊</button>
              <button type="button" class="wood-btn small-btn primary-btn" data-msell="${row.id}|${row.quality}|${price}" style="font-size:11px;padding:3px 7px;">直卖</button>
            </div></div>`;
        }).join('')}</div>`;
      this.$('market-body').innerHTML = html;
      this.$('btn-stall-clear')?.addEventListener('click', () => {
        for (const it of slots) FG.world.addBagItem(s, it.id, it.quality || 0, 1);
        s.marketStall.slots = []; FG.audio.click(); this.openMarket(); this.refreshHud();
      });
      this.$('btn-stall-open')?.addEventListener('click', () => {
        if (slots.length === 0) return;
        let total = 0;
        const buyers = ['铃兰', '老橡木', '游客小栗', '山谷邮差'];
        const lines = [];
        for (const it of slots) {
          const gain = Math.round(it.price * 1.1);
          total += gain;
          lines.push(`${buyers[Math.floor(Math.random() * buyers.length)]}买走了「${ITEMS[it.id]?.name || it.id}」+${gain}G`);
        }
        s.gold += total;
        s.marketGoldEarned += total;
        s.marketStall.soldToday = (s.marketStall.soldToday || 0) + slots.length;
        s.marketStall.slots = [];
        s.mood = Math.min(100, (s.mood || 70) + 12);
        FG.audio.bell();
        setTimeout(() => FG.audio.coin(), 160);
        this.toast(`🎪 敲铃开摊大卖 +${total}G！（${lines[0]}…）`);
        FG.world.checkStoryProgress(s, this); this.openMarket(); this.refreshHud();
      });
      this.$('btn-buy-rare-chicken')?.addEventListener('click', () => {
        if (s.gold < 220) { FG.audio.error(); return this.toast('金币不足 220G！'); }
        if (s.animals.filter((a) => a.kind === 'chicken').length >= FG.world.animalCap(s, 'chicken')) { FG.audio.error(); return this.toast('鸡舍满啦！'); }
        s.gold -= 220; const a = FG.world.spawnAnimal(s, 'chicken', { variant: 'caramel' });
        FG.audio.goal(); this.toast(`迎来焦糖小鸡「${a.name}」！`); this.openMarket(); this.refreshHud();
      });
      this.$('market-body').querySelectorAll('[data-mput]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (slots.length >= 3) return;
          const [id, qs, ps] = btn.getAttribute('data-mput').split('|');
          if (!FG.world.removeBagItem(s, id, Number(qs), 1)) return;
          slots.push({ id, quality: Number(qs), price: Number(ps) });
          FG.audio.place(); this.openMarket(); this.refreshHud();
        });
      });
      this.$('market-body').querySelectorAll('[data-msell]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [id, qs, ps] = btn.getAttribute('data-msell').split('|');
          if (!FG.world.removeBagItem(s, id, Number(qs), 1)) return;
          s.gold += Number(ps); s.marketGoldEarned += Number(ps); FG.audio.coin();
          FG.world.checkStoryProgress(s, this); this.openMarket(); this.refreshHud();
        });
      });
      const d = this.$('modal-market'); if (!d.open) d.showModal();
    }

    openShop() { this.renderShop(); const d = this.$('modal-shop'); if (!d.open) d.showModal(); }
    renderShop() {
      const s = this.app.state; this.$('shop-gold').textContent = `${s.gold}G`;
      this.$('shop-tabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === this.shopTab));
      const body = this.$('shop-body');
      if (this.shopTab === 'seeds') {
        body.innerHTML = `<div class="card-grid">${Object.values(CROPS).map((c) => `
          <div class="item-card"><div class="item-icon-box">${this.iconImg(`seed_${c.id}`)}</div>
            <div class="item-meta"><div class="item-title">${c.name} <span class="badge">${c.growDays}天</span><span class="badge green">持有${s.seeds[c.id] || 0}</span></div><div class="item-desc">${c.desc}</div></div>
            <button type="button" class="wood-btn small-btn ${s.gold < c.seedPrice ? 'unaffordable' : ''}" data-buy-seed="${c.id}">${c.seedPrice}G</button></div>`).join('')}</div>`;
        body.querySelectorAll('[data-buy-seed]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const c = CROPS[btn.getAttribute('data-buy-seed')];
            if (s.gold < c.seedPrice) { FG.audio.error(); return this.toast('金币不足！'); }
            s.gold -= c.seedPrice; s.seeds[c.id] = (s.seeds[c.id] || 0) + 1; s.activeSeed = c.id; s.selectedSlot = 3;
            FG.audio.coin(); this.renderShop(); this.refreshHud(true);
          });
        });
      } else if (this.shopTab === 'animals') {
        body.innerHTML = `<div class="card-grid">
          <div class="item-card"><div class="item-icon-box">${this.iconImg('chicken_cream')}</div>
            <div class="item-meta"><div class="item-title">领养小鸡 <span class="badge">${s.animals.filter((a) => a.kind === 'chicken').length}/${FG.world.animalCap(s, 'chicken')}</span></div><div class="item-desc">随机性格+毛色</div></div>
            <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 120 ? 'unaffordable' : ''}" data-adopt="chicken">120G</button></div>
          <div class="item-card"><div class="item-icon-box">${this.iconImg('cow_holstein')}</div>
            <div class="item-meta"><div class="item-title">领养小牛 <span class="badge">${s.animals.filter((a) => a.kind === 'cow').length}/${FG.world.animalCap(s, 'cow')}</span></div><div class="item-desc">产牛奶与云朵星奶</div></div>
            <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 360 ? 'unaffordable' : ''}" data-adopt="cow">360G</button></div></div>`;
        body.querySelectorAll('[data-adopt]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const res = FG.world.adoptAnimal(s, btn.getAttribute('data-adopt'));
            if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
            FG.audio.goal(); this.toast(res.msg); FG.world.checkStoryProgress(s, this); this.renderShop(); this.refreshHud();
          });
        });
      } else if (this.shopTab === 'supplies') {
        body.innerHTML = `<div class="card-grid">${SHOP_SUPPLIES.map((item) => {
          const owned = (item.id === 'coop_upgrade' && s.upgrades.coopLevel >= 2) || (item.id === 'barn_upgrade' && s.upgrades.barnLevel >= 2);
          return `<div class="item-card ${owned ? 'done' : ''}"><div class="item-icon-box">${this.iconImg(item.icon)}</div>
            <div class="item-meta"><div class="item-title">${item.name}</div><div class="item-desc">${item.desc}</div></div>
            <button type="button" class="wood-btn small-btn ${!owned && s.gold < item.price ? 'unaffordable' : ''}" data-buy-sup="${item.id}" ${owned ? 'disabled' : ''}>${owned ? '已拥有' : `${item.price}G`}</button></div>`;
        }).join('')}</div>`;
        body.querySelectorAll('[data-buy-sup]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const def = SHOP_SUPPLIES.find((x) => x.id === btn.getAttribute('data-buy-sup'));
            if (!def || s.gold < def.price) { FG.audio.error(); return this.toast('金币不足！'); }
            s.gold -= def.price;
            if (def.id === 'sprinkler_item') { s.sprinklerInventory = (s.sprinklerInventory || 0) + 1; s.selectedSlot = 8; }
            if (def.id === 'hay_pack') s.hay += 6;
            if (def.id === 'fert_pack') FG.world.addBagItem(s, 'fertilizer', 0, 3);
            if (def.id === 'dew_pack') FG.world.addBagItem(s, 'growth_dew', 0, 1);
            if (def.id === 'cookie_pack') FG.world.addBagItem(s, 'happy_cookie', 0, 2);
            if (def.id === 'coop_upgrade') s.upgrades.coopLevel = 2;
            if (def.id === 'barn_upgrade') s.upgrades.barnLevel = 2;
            FG.audio.coin(); this.toast(`已购入：${def.name}`); this.renderShop(); this.refreshHud(true);
          });
        });
      } else {
        body.innerHTML = `<div class="card-grid">${SHOP_DECORS.map((item) => `
          <div class="item-card"><div class="item-icon-box">${this.iconImg(item.icon)}</div>
            <div class="item-meta"><div class="item-title">${item.name} <span class="badge green">库存${s.decorInventory[item.id] || 0}</span></div><div class="item-desc">${item.desc}</div></div>
            <button type="button" class="wood-btn small-btn ${s.gold < item.price ? 'unaffordable' : ''}" data-buy-decor="${item.id}">${item.price}G</button></div>`).join('')}</div>`;
        body.querySelectorAll('[data-buy-decor]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const def = SHOP_DECORS.find((x) => x.id === btn.getAttribute('data-buy-decor'));
            if (!def || s.gold < def.price) { FG.audio.error(); return this.toast('金币不足！'); }
            s.gold -= def.price; s.decorInventory[def.id] = (s.decorInventory[def.id] || 0) + 1;
            FG.audio.coin(); this.toast(`已存入布置栏！`); this.renderShop();
          });
        });
      }
    }

    // ---- ROSTER: BOTH NPCs & ANIMALS ----
    openAnimals() {
      const s = this.app.state;
      const body = this.$('animals-body');
      const npcHtml = `<div class="summary-line"><strong>小镇伙伴（地图上可点击聊天/送礼）</strong></div>
      <div class="card-grid">${['suzuran', 'oak', 'captain'].map((id) => {
        const def = CHARACTERS[id]; const n = s.npcs[id];
        const hearts = Math.min(5, Math.floor((n?.friendship || 0) / 20));
        return `<div class="item-card">
          <div class="item-icon-box"><img src="${FG.sprites.portraitUrls[id]}" style="width:36px;height:36px;border-radius:8px;image-rendering:pixelated;" alt=""></div>
          <div class="item-meta">
            <div class="item-title">${def.name} <span class="badge">${n?.spot || ''}</span></div>
            <div class="hearts-row">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)}</div>
            <div class="item-desc">最爱：${def.favs.slice(0, 2).map((k) => ITEMS[k]?.name || k).join('、')}</div>
          </div>
        </div>`;
      }).join('')}</div>`;

      const chC = s.animals.filter((a) => a.kind === 'chicken').length;
      const cwC = s.animals.filter((a) => a.kind === 'cow').length;
      const animalHtml = `<div class="summary-line" style="margin-top:6px;">
        <span>鸡舍 <strong>${chC}/${FG.world.animalCap(s, 'chicken')}</strong></span>
        <span>牛棚 <strong>${cwC}/${FG.world.animalCap(s, 'cow')}</strong></span>
      </div><div class="card-grid">${s.animals.map((a) => {
        const def = ANIMALS[a.kind]; const pDef = PERSONALITIES[a.personality];
        const hearts = Math.min(5, Math.floor(a.friendship / 20));
        return `<div class="item-card"><div class="item-icon-box">${this.iconImg(a.kind === 'chicken' ? `chicken_${a.variant}` : `cow_${a.variant}`)}</div>
          <div class="item-meta">
            <div class="item-title">${a.name} <span class="badge ${pDef.badge}">${pDef.name}</span></div>
            <div class="hearts-row">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)} <span style="font-size:11px;color:#7b5a45;">心情${a.mood}</span></div>
            <div class="item-desc"><span class="badge ${a.fedToday ? 'green' : ''}">${a.fedToday ? '已吃饱' : '待喂食'}</span> <span class="badge ${a.pettedToday ? 'pink' : ''}">${a.pettedToday ? '已抚摸' : '待抚摸'}</span></div>
            <div style="display:flex;gap:6px;margin-top:5px;">
              <button type="button" class="wood-btn small-btn" data-rename="${a.uid}" style="font-size:11px;padding:2px 7px;">改名</button>
              <button type="button" class="wood-btn small-btn" data-rehome="${a.uid}" style="font-size:11px;padding:2px 7px;">托付(+${Math.round(def.price * 0.6)}G)</button>
            </div>
          </div></div>`;
      }).join('')}</div>`;

      body.innerHTML = npcHtml + animalHtml;
      body.querySelectorAll('[data-rename]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const a = s.animals.find((x) => x.uid === btn.getAttribute('data-rename'));
          if (!a) return;
          const next = prompt(`给「${a.name}」起新名字：`, a.name);
          if (next?.trim()) { a.name = next.trim().slice(0, 6); this.openAnimals(); }
        });
      });
      body.querySelectorAll('[data-rehome]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = FG.world.rehomeAnimal(s, btn.getAttribute('data-rehome'));
          if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
          FG.audio.coin(); this.toast(`团长已把「${res.name}」托付给幸福新家 +${res.refund}G`); this.openAnimals(); this.refreshHud();
        });
      });
      const d = this.$('modal-animals'); if (!d.open) d.showModal();
    }

    // ---- JOURNAL / DIARY / SHARE CARD / EXPORT / IMPORT ----
    openJournal(tab) { if (tab) this.journalTab = tab; this.renderJournal(); const d = this.$('modal-journal'); if (!d.open) d.showModal(); }
    exportDiaryCard(entry) {
      const c = document.createElement('canvas'); c.width = 600; c.height = 360;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff6e5'; ctx.fillRect(0, 0, 600, 360);
      ctx.strokeStyle = '#8b5a3c'; ctx.lineWidth = 10; ctx.strokeRect(14, 14, 572, 332);
      ctx.fillStyle = '#df6b5b'; ctx.font = 'bold 28px sans-serif'; ctx.fillText('晴风小牧场 · 晚间日记', 42, 68);
      ctx.fillStyle = '#7b5a45'; ctx.font = 'bold 18px sans-serif'; ctx.fillText(`第 ${entry.day} 天 · ${entry.season} · 心情 ${entry.mood}`, 42, 108);
      ctx.fillStyle = '#432b24'; ctx.font = '20px sans-serif';
      const line = entry.text;
      for (let i = 0; i < line.length; i += 22) ctx.fillText(line.slice(i, i + 22), 42, 165 + (i / 22) * 34);
      ctx.fillStyle = '#8b5a3c'; ctx.font = '15px sans-serif'; ctx.fillText('人可以换一种节奏生活 · sunny-pixel-farm', 42, 315);
      const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = `晴风日记_第${entry.day}天.png`; a.click();
      this.toast('已生成日记分享卡 PNG！');
    }

    renderJournal() {
      const s = this.app.state;
      this.$('journal-tabs').querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === this.journalTab));
      const body = this.$('journal-body');
      if (this.journalTab === 'bag') {
        if (s.bag.length === 0) body.innerHTML = `<div class="empty-note">背包空空的～</div>`;
        else {
          body.innerHTML = `<div class="card-grid">${s.bag.map((row) => {
            const it = ITEMS[row.id]; if (!it) return '';
            return `<div class="item-card"><div class="item-icon-box">${this.iconImg(row.id)}</div>
              <div class="item-meta"><div class="item-title">${it.name}${QUALITY_LABEL[row.quality || 0]} <span class="badge green">×${row.count}</span></div><div class="item-desc">${it.desc}</div></div>
              ${it.buff ? `<button type="button" class="wood-btn small-btn primary-btn" data-eat="${row.id}|${row.quality}">品尝</button>` : ''}</div>`;
          }).join('')}</div>`;
          body.querySelectorAll('[data-eat]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const [id, qs] = btn.getAttribute('data-eat').split('|'); const q = Number(qs);
              if (!FG.world.removeBagItem(s, id, q, 1)) return;
              const b = ITEMS[id].buff;
              s.buffs[b.kind] = Math.max(s.buffs[b.kind] || 0, Math.round(b.dur * (q === 2 ? 1.5 : 1) * (s.chaptersDone.ch3 ? 1.5 : 1)));
              s.mood = Math.min(100, (s.mood || 70) + 12);
              FG.audio.magic(); this.toast(`品尝「${ITEMS[id].name}」，心情 +12 · 获得「${b.name}」！`);
              this.renderJournal(); this.refreshHud();
            });
          });
        }
      } else if (this.journalTab === 'diary') {
        const list = s.diaryEntries || [];
        body.innerHTML = list.length === 0
          ? `<div class="empty-note">睡一觉后会自动写下今天的牧场日记，也能生成分享卡哦！</div>`
          : list.map((e, i) => `<div class="diary-card">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>第 ${e.day} 天 · ${e.season}（心情 ${e.mood}）</strong>
                <button type="button" class="wood-btn small-btn" data-share-diary="${i}">生成分享卡</button>
              </div>
              <div style="font-size:14px;line-height:1.6;">${e.text}</div>
            </div>`).join('');
        body.querySelectorAll('[data-share-diary]').forEach((btn) => {
          btn.addEventListener('click', () => this.exportDiaryCard(list[Number(btn.getAttribute('data-share-diary'))]));
        });
      } else if (this.journalTab === 'pages') {
        body.innerHTML = `<div class="summary-line"><span><strong>《晴风四季风物谱》</strong></span><strong>${s.windPages.length} / 7 页</strong></div>
        <div class="card-grid">${WIND_PAGES.map((p) => {
          const got = s.windPages.includes(p.id);
          return `<div class="item-card ${got ? 'done' : ''}"><div class="item-icon-box">${got ? this.iconImg('page') : '🔒'}</div>
            <div class="item-meta"><div class="item-title">${p.num}. ${p.title} <span class="badge blue">${p.season}·${p.theme}</span></div><div class="item-desc">${p.hint}</div></div></div>`;
        }).join('')}</div>`;
      } else if (this.journalTab === 'codex') {
        const dishKeys = [...new Set(RECIPES.map((r) => r.output))];
        body.innerHTML = `<div class="card-grid">
          ${Object.values(CROPS).map((c) => { const ok = !!s.discovered.crops?.[c.id]; return `<div class="item-card ${ok ? 'done' : ''}"><div class="item-icon-box">${ok ? this.iconImg(c.id) : '？'}</div><div class="item-meta"><div class="item-title">${ok ? c.name : '未发现作物'}</div><div class="item-desc">${ok ? c.desc : '收获后解锁'}</div></div></div>`; }).join('')}
          ${dishKeys.map((k) => { const ok = !!s.discovered.items?.[k]; return `<div class="item-card ${ok ? 'done' : ''}"><div class="item-icon-box">${ok ? this.iconImg(k) : '？'}</div><div class="item-meta"><div class="item-title">${ok ? ITEMS[k].name : '未制作料理'}</div><div class="item-desc">${ok ? ITEMS[k].desc : '工坊制作解锁'}</div></div></div>`; }).join('')}
        </div>`;
      } else if (this.journalTab === 'pets') {
        const coats = [...ANIMALS.chicken.variants.map((v) => ({ key: `chicken_${v.id}`, name: `小鸡·${v.label}` })), ...ANIMALS.cow.variants.map((v) => ({ key: `cow_${v.id}`, name: `小牛·${v.label}` }))];
        body.innerHTML = `<div class="summary-line"><strong>毛色图鉴 ${Object.keys(s.discovered.coats || {}).length}/6</strong></div>
        <div class="card-grid">${coats.map((c) => `<div class="item-card ${s.discovered.coats?.[c.key] ? 'done' : ''}"><div class="item-icon-box">${s.discovered.coats?.[c.key] ? this.iconImg(c.key) : '？'}</div><div class="item-meta"><div class="item-title">${s.discovered.coats?.[c.key] ? c.name : '未知毛色'}</div></div></div>`).join('')}</div>
        <div class="summary-line" style="margin-top:6px;"><strong>性格图鉴 ${Object.keys(s.discovered.personalities || {}).length}/4</strong></div>
        <div class="card-grid">${Object.values(PERSONALITIES).map((p) => `<div class="item-card ${s.discovered.personalities?.[p.id] ? 'done' : ''}"><div class="item-icon-box">${s.discovered.personalities?.[p.id] ? '🐾' : '？'}</div><div class="item-meta"><div class="item-title">${p.name}</div><div class="item-desc">${p.desc}</div></div></div>`).join('')}</div>`;
      } else if (this.journalTab === 'bottles') {
        body.innerHTML = `<div class="card-grid">${BOTTLES.map((b) => { const ok = s.bottlesRead.includes(b.id); return `<div class="item-card ${ok ? 'done' : ''}"><div class="item-icon-box">${ok ? this.iconImg('bottle') : '🌊'}</div><div class="item-meta"><div class="item-title">${ok ? b.title : '未打捞漂流信'}</div><div class="item-desc">${ok ? b.text : '去小溪木桥垂钓打捞'}</div></div></div>`; }).join('')}</div>`;
      } else {
        body.innerHTML = `
          <div class="settings-row">
            <div><strong>虚拟摇杆（触屏移动）</strong><div class="item-desc">开启后左下角出现摇杆；也可以直接点地面自动走路。</div></div>
            <button type="button" class="wood-btn small-btn ${s.virtualJoystick ? 'primary-btn' : ''}" id="btn-toggle-joy">${s.virtualJoystick ? '已开启' : '已关闭'}</button>
          </div>
          <div class="settings-row">
            <div><strong>左键自动用工具（桌面端）</strong><div class="item-desc">默认关闭以防路过误割草/误翻地；右键/空格/E 随时可执行工具。</div></div>
            <button type="button" class="wood-btn small-btn ${s.leftClickAutoTool ? 'primary-btn' : ''}" id="btn-toggle-left-tool">${s.leftClickAutoTool ? '已开启' : '已关闭'}</button>
          </div>
          <div class="settings-row">
            <div><strong>麦芽的城市职业</strong><div class="item-desc">${CAREERS[s.career]?.name || '设计师'} — ${CAREERS[s.career]?.autumnAction || ''}</div></div>
          </div>
          <div class="settings-row">
            <div><strong>本地存档与跨设备存档码</strong><div class="item-desc">自动双备份，无需服务器。</div></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="wood-btn small-btn" id="btn-save-now">保存</button>
              <button type="button" class="wood-btn small-btn" id="btn-export-code">导出码</button>
              <button type="button" class="wood-btn small-btn" id="btn-import-code">导入码</button>
            </div>
          </div>
          <div class="settings-row">
            <div><strong>重开新牧场</strong><div class="item-desc">清空当前存档，重新体验城市序章。</div></div>
            <button type="button" class="wood-btn small-btn" id="btn-reset-save">重置</button>
          </div>
        `;
        this.$('btn-toggle-joy')?.addEventListener('click', () => { s.virtualJoystick = !s.virtualJoystick; FG.world.saveGame(s); this.renderJournal(); this.refreshHud(); });
        this.$('btn-toggle-left-tool')?.addEventListener('click', () => { s.leftClickAutoTool = !s.leftClickAutoTool; FG.world.saveGame(s); this.renderJournal(); });
        this.$('btn-save-now')?.addEventListener('click', () => { FG.world.saveGame(s); FG.audio.click(); this.toast('已保存双份本地存档！'); });
        this.$('btn-export-code')?.addEventListener('click', () => {
          const code = FG.world.exportSaveCode(s);
          navigator.clipboard?.writeText(code).catch(() => {});
          prompt('复制下方存档码（可粘贴到另一台设备导入）：', code);
        });
        this.$('btn-import-code')?.addEventListener('click', () => {
          const code = prompt('粘贴之前导出的存档码：');
          if (!code) return;
          const loaded = FG.world.importSaveCode(code);
          if (!loaded) { FG.audio.error(); return this.toast('存档码无效，请检查是否复制完整。'); }
          this.app.state = loaded; this.$('modal-journal').close(); this.refreshHud(true);
          this.toast(`导入成功！回到第 ${loaded.day} 天～`);
        });
        this.$('btn-reset-save')?.addEventListener('click', () => { FG.world.clearSave(); this.$('modal-journal').close(); this.app.startNewGame(); });
      }
    }

    // ---- SLEEP & DAWN SUMMARY ----
    confirmSleep() {
      const s = this.app.state;
      const readyStations = Object.values(s.stations).filter((st) => !!st.ready).length;
      const readyOrders = s.day > 1 ? s.orders.filter((o) => FG.world.canCompleteOrder(s, o)).length : 0;
      const tips = [];
      if (readyStations > 0) tips.push(`工坊里有 <strong>${readyStations}</strong> 份成品还没领哦！`);
      if (readyOrders > 0) tips.push(`公告板有 <strong>${readyOrders}</strong> 张订单可以交付！`);
      if (s.minuteOfDay >= 22 * 60 + 30) tips.push('夜挺深啦，明早会晚点自然醒（不扣钱不丢东西）。');
      this.$('sleep-confirm-body').innerHTML = tips.length > 0
        ? tips.map((t) => `<div class="summary-line"><span>${t}</span></div>`).join('')
        : `<div class="empty-note">今晚应该能睡个整觉，晚安！</div>`;
      this.$('modal-sleep-confirm').showModal();
    }

    triggerSleep() {
      if (this.app.sleeping) return;
      this.app.sleeping = true; FG.audio.sleep();
      const veil = this.$('day-veil');
      this.$('veil-day-label').textContent = `第 ${this.app.state.day + 1} 天`;
      this.$('veil-sub-label').textContent = '今晚睡个好觉，风车在等天亮…';
      veil.hidden = false; requestAnimationFrame(() => veil.classList.add('visible'));
      setTimeout(() => {
        const sum = FG.world.performDayTick(this.app.state, this);
        this.refreshHud(true);
        this.$('veil-sub-label').textContent = `今天是${WEATHERS[sum.weatherToday]?.name || '晴朗'}的清晨！`;
        setTimeout(() => {
          veil.classList.remove('visible');
          setTimeout(() => { veil.hidden = true; this.app.sleeping = false; this.showSummary(sum); }, 420);
        }, 650);
      }, 580);
    }

    showSummary(sum) {
      const lines = [
        `<div class="summary-line"><span>今日天气</span><strong>${WEATHERS[sum.weatherToday]?.name || '晴朗'}${sum.weatherToday === 'rain' ? '（全图自动浇水）' : ''}</strong></div>`,
        `<div class="summary-line" style="gap:10px;align-items:flex-start;"><span style="white-space:nowrap;flex-shrink:0;">昨晚日记</span><span style="text-align:right;">${sum.diaryText}</span></div>`,
        `<div class="summary-line"><span>竹筒洒水器浇灌</span><strong>${sum.sprinklerWatered} 格</strong></div>`,
        `<div class="summary-line"><span>昨晚成长的作物</span><strong>${sum.grownCount} 株</strong></div>`,
      ];
      if (sum.day === 2) lines.push(`<div class="summary-total"><span>🎉 今日开放「今日订单」&「晴风小卖部」！</span><span>快去看看吧</span></div>`);
      if (sum.marketOpen) lines.push(`<div class="summary-total"><span>🎪 今日开启「晴风周末集市」！</span><span>找团长领惊喜</span></div>`);
      if (sum.hatchedName) lines.push(`<div class="summary-total"><span>🐣 破壳迎来新小鸡</span><span>「${sum.hatchedName}」</span></div>`);
      if (sum.bornCalfName) lines.push(`<div class="summary-total"><span>🐮 暖草窝诞生小牛犊</span><span>「${sum.bornCalfName}」</span></div>`);
      if (sum.craftsDoneOvernight > 0) lines.push(`<div class="summary-line"><span>过夜自动完成料理</span><strong>${sum.craftsDoneOvernight} 份</strong></div>`);
      if (sum.eggsSpawned > 0) lines.push(`<div class="summary-line"><span>鸡舍新产鸡蛋</span><strong>${sum.eggsSpawned} 颗</strong></div>`);
      if (sum.milkReadyCount > 0) lines.push(`<div class="summary-line"><span>牛棚今日可挤牛奶</span><strong>${sum.milkReadyCount} 份</strong></div>`);
      if (sum.fertDropped > 0) lines.push(`<div class="summary-line"><span>牧场掉落有机肥</span><strong>${sum.fertDropped} 份</strong></div>`);
      if (sum.basketStored > 0) lines.push(`<div class="summary-line"><span>超额产出已自动存进拾蛋篮</span><strong>${sum.basketStored} 份</strong></div>`);
      if (sum.grownAnimals.length > 0) lines.push(`<div class="summary-line"><span>长大成年的伙伴</span><strong>${sum.grownAnimals.join('、')} 🎉</strong></div>`);
      if (sum.morningMsgs?.length) lines.push(`<div class="empty-note">📱 新收到 ${sum.morningMsgs.length} 条早安手机消息，点「消息」查看！</div>`);
      if (sum.giftMsg) lines.push(`<div class="empty-note">${sum.giftMsg}</div>`);
      this.$('summary-body').innerHTML = lines.join('');
      const d = this.$('modal-summary'); if (!d.open) d.showModal();
      d.addEventListener('close', () => setTimeout(() => this.checkPendingStory(), 180), { once: true });
    }
  }

  FG.GameUI = GameUI;
})();
