(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const {
    CHARACTERS, WIND_PAGES, CHAPTERS, BOTTLES,
    CROPS, ITEMS, STATIONS, RECIPES, PERSONALITIES, ANIMALS,
    FARM_LEVELS, QUALITY_MULT, QUALITY_LABEL, SEASONS, WEATHERS,
    SHOP_SUPPLIES, SHOP_DECORS,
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
      this.bindStatic();
      this.setupDialogFallbacks();
    }

    $(id) { return document.getElementById(id); }

    bindStatic() {
      this.$('btn-bell').addEventListener('click', () => {
        FG.audio.ensure();
        FG.entities.ringBell(this.app.state, this.app.particles, this);
      });
      this.$('btn-open-orders').addEventListener('click', () => { FG.audio.click(); this.ordersTab = 'orders'; this.openOrders(); });
      this.$('btn-open-craft').addEventListener('click', () => { FG.audio.click(); this.openCraft(); });
      this.$('btn-open-shop').addEventListener('click', () => { FG.audio.click(); this.openShop(); });
      this.$('btn-open-market').addEventListener('click', () => { FG.audio.click(); this.openMarket(); });
      this.$('btn-layout').addEventListener('click', () => { FG.audio.click(); this.toggleLayoutMode(); });
      this.$('btn-layout-exit').addEventListener('click', () => { FG.audio.click(); this.toggleLayoutMode(false); });
      this.$('btn-open-animals').addEventListener('click', () => { FG.audio.click(); this.openAnimals(); });
      this.$('btn-open-journal').addEventListener('click', () => { FG.audio.click(); this.openJournal(); });
      this.$('btn-sleep').addEventListener('click', () => { FG.audio.click(); this.confirmSleep(); });
      this.$('btn-confirm-sleep').addEventListener('click', () => {
        this.$('modal-sleep-confirm').close();
        this.triggerSleep();
      });
      this.$('btn-mute').addEventListener('click', () => {
        const muted = FG.audio.toggleMute();
        this.$('btn-mute').textContent = muted ? '静音中' : '音效开';
        this.$('btn-mute').classList.toggle('active-toggle', muted);
        if (!muted) FG.audio.click();
      });
      this.$('btn-story-next').addEventListener('click', () => this.advanceDialogue());

      document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
        btn.addEventListener('click', () => {
          FG.audio.click();
          const id = btn.getAttribute('data-close-dialog');
          this.$(id)?.close();
          if (id === 'modal-story') setTimeout(() => this.checkPendingStory(), 200);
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

    hasOpenDialog() { return !!document.querySelector('dialog[open]'); }

    iconImg(key, cls = 'pixel-icon') {
      const url = FG.sprites.iconUrls[key];
      return url ? `<img src="${url}" class="${cls}" alt="">` : '';
    }

    showHud(visible) {
      this.$('hud-top').hidden = !visible;
      this.$('hud-hotbar').hidden = !visible;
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

    // Surgical HUD update: NO DOM thrashing unless hotbar signature changes!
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

      // Weekend Market button visibility
      this.$('btn-open-market').hidden = !FG.world.isMarketDay(s);

      // Active buff badge
      const buffEl = this.$('hud-buff-pill');
      const buffs = [];
      if (s.buffs.speed > 0) buffs.push(`轻快 ${Math.ceil(s.buffs.speed)}s`);
      if (s.buffs.bond > 0) buffs.push(`人缘 ${Math.ceil(s.buffs.bond)}s`);
      if (s.buffs.luck > 0) buffs.push(`幸运 ${Math.ceil(s.buffs.luck)}s`);
      if (buffs.length > 0) { buffEl.hidden = false; buffEl.textContent = `✨ ${buffs[0]}`; }
      else buffEl.hidden = true;

      this.$('orders-dot').hidden = !s.orders.some((o) => FG.world.canCompleteOrder(s, o));
      this.$('craft-dot').hidden = !Object.values(s.stations).some((st) => !!st.ready);

      // Update Hotbar ONLY when something inside it actually changed!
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
            else s.selectedSlot = idx;
            this.refreshHud(true);
          });
        });
      }

      // In-place craft timer update (NO innerHTML wipe!)
      if (this.$('modal-craft').open) this.updateCraftTimerInPlace();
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

    updateContextHint(text) {
      const el = this.$('context-hint');
      if (!text || this.hasOpenDialog() || this.app.onTitleScreen || this.app.layoutMode) el.hidden = true;
      else { el.hidden = false; el.textContent = `[空格/左键] ${text}`; }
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
          this.showDialogue(ch.lines, ch.title, ch.perk || '');
        }
      }
    }

    showDialogue(lines, title = '晴风小剧场', perk = '') {
      this.dialogueLines = lines;
      this.dialogueIdx = 0;
      this.dialoguePerk = perk;
      this.$('story-title').textContent = title;
      this.renderDialogueLine();
      const d = this.$('modal-story');
      if (!d.open) d.showModal();
    }

    renderDialogueLine() {
      const line = this.dialogueLines[this.dialogueIdx];
      if (!line) return;
      const ch = CHARACTERS[line.speaker] || CHARACTERS.maiya;
      this.$('story-portrait').src = FG.sprites.portraitUrls[ch.id] || '';
      this.$('story-speaker').textContent = ch.name;
      this.$('story-text').textContent = line.text;
      const isLast = this.dialogueIdx >= this.dialogueLines.length - 1;
      const perkEl = this.$('story-perk');
      if (isLast && this.dialoguePerk) {
        perkEl.hidden = false; perkEl.textContent = `🌟 ${this.dialoguePerk}`;
      } else perkEl.hidden = true;
      this.$('btn-story-next').textContent = isLast ? '收下心意' : '下一句';
    }

    advanceDialogue() {
      FG.audio.click();
      if (this.dialogueIdx < this.dialogueLines.length - 1) {
        this.dialogueIdx += 1;
        this.renderDialogueLine();
      } else {
        this.$('modal-story').close();
        setTimeout(() => this.checkPendingStory(), 220);
      }
    }

    // ---- LAYOUT / DECORATION MODE ----
    toggleLayoutMode(force) {
      const next = force !== undefined ? force : !this.app.layoutMode;
      this.app.layoutMode = next;
      this.$('layout-bar').hidden = !next;
      this.$('hud-hotbar').hidden = next;
      if (next) {
        this.app.layoutTool = 'pickup';
        this.renderLayoutBar();
        this.toast('点击空地放置，点击已有装饰或洒水器收回背包！');
      }
    }

    renderLayoutBar() {
      const s = this.app.state;
      const items = [{ id: 'pickup', label: '收回移动', count: '↩' }];
      if ((s.sprinklerInventory || 0) > 0) items.push({ id: 'sprinkler', label: '洒水器', count: s.sprinklerInventory });
      for (const dec of SHOP_DECORS) {
        const cnt = s.decorInventory[dec.id] || 0;
        if (cnt > 0) items.push({ id: dec.id, label: dec.name, count: cnt });
      }
      const wrap = this.$('layout-items');
      wrap.innerHTML = items.map((it) => `
        <button type="button" class="wood-btn small-btn ${this.app.layoutTool === it.id ? 'primary-btn' : ''}" data-ltool="${it.id}">
          ${it.label} (${it.count})
        </button>
      `).join('');
      wrap.querySelectorAll('[data-ltool]').forEach((btn) => {
        btn.addEventListener('click', () => {
          FG.audio.click();
          this.app.layoutTool = btn.getAttribute('data-ltool');
          this.renderLayoutBar();
        });
      });
    }

    handleLayoutClick(tx, ty) {
      const s = this.app.state;
      const tool = this.app.layoutTool;
      if (tool === 'pickup') {
        const spIdx = s.sprinklers.findIndex((x) => x.x === tx && x.y === ty);
        if (spIdx !== -1) {
          s.sprinklers.splice(spIdx, 1);
          s.sprinklerInventory = (s.sprinklerInventory || 0) + 1;
          FG.audio.click(); this.renderLayoutBar(); this.refreshHud(true);
          return this.toast('已收回竹筒洒水器！');
        }
        const dIdx = s.decors.findIndex((x) => x.x === tx && x.y === ty);
        if (dIdx !== -1) {
          const removed = s.decors.splice(dIdx, 1)[0];
          s.decorInventory[removed.id] = (s.decorInventory[removed.id] || 0) + 1;
          FG.audio.click(); this.renderLayoutBar();
          return this.toast('已收回装饰到布置栏！');
        }
        return;
      }
      if (FG.world.isBlocked(s, tx, ty, false)) {
        FG.audio.error(); return this.toast('这里有障碍物，换一格绿框位置试试！');
      }
      if (tool === 'sprinkler') {
        if ((s.sprinklerInventory || 0) <= 0) return;
        s.sprinklerInventory -= 1;
        s.sprinklers.push({ x: tx, y: ty });
        FG.world.applySprinklers(s);
        FG.audio.water();
        if (s.sprinklerInventory === 0) this.app.layoutTool = 'pickup';
        this.renderLayoutBar(); this.refreshHud(true);
        return this.toast('已放置竹筒洒水器！');
      }
      if ((s.decorInventory[tool] || 0) > 0 && !s.decors.some((d) => d.x === tx && d.y === ty)) {
        s.decorInventory[tool] -= 1;
        s.decors.push({ id: tool, x: tx, y: ty });
        FG.audio.place();
        if (s.decorInventory[tool] === 0) this.app.layoutTool = 'pickup';
        this.renderLayoutBar();
      }
    }

    // ---- ORDERS & INSTANT SELL ----
    openOrders() {
      this.renderOrders();
      const d = this.$('modal-orders');
      if (!d.open) d.showModal();
    }

    renderOrders() {
      const s = this.app.state;
      this.$('orders-tabs').querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-tab') === this.ordersTab);
      });
      const body = this.$('orders-body');

      if (this.ordersTab === 'orders') {
        const allDone = s.orders.every((o) => o.done);
        let html = `<div class="settings-row" style="font-size:12px;">
          <span>仅根据你已解锁的动物/作物生成委托！<strong>金蛋/星奶自动兼容且收益 ×1.5</strong></span>
          <label style="white-space:nowrap;font-weight:700;cursor:pointer;">
            <input type="checkbox" id="chk-prefer-normal" ${s.preferNormal ? 'checked' : ''}> 优先用普通蛋奶
          </label>
        </div>`;

        html += s.orders.map((ord) => {
          const can = FG.world.canCompleteOrder(s, ord);
          const reqHtml = Object.entries(ord.items).map(([id, need]) => {
            const have = FG.world.getBagCount(s, id, true);
            return `<span class="badge ${have >= need ? 'green' : ''}">${ITEMS[id].name} ${have}/${need}</span>`;
          }).join(' ');
          return `
            <div class="item-card ${ord.done ? 'done' : ''}">
              <div class="item-icon-box">${this.iconImg(ord.done ? 'badge' : Object.keys(ord.items)[0])}</div>
              <div class="item-meta">
                <div class="item-title">${ord.customer} <span class="badge">${ord.gold}G</span><span class="badge pink">徽章+${ord.badges}</span></div>
                <div class="item-desc">需求：${reqHtml}</div>
                ${ord.bonusSeed ? `<div class="item-desc">附赠：${CROPS[ord.bonusSeed].name}种子 ×1</div>` : ''}
              </div>
              <button type="button" class="wood-btn small-btn ${can ? 'primary-btn' : 'unaffordable'}" data-deliver="${ord.uid}" ${ord.done || !can ? 'disabled' : ''}>${ord.done ? '已完成' : '立刻交付'}</button>
            </div>
          `;
        }).join('');

        if (allDone) {
          html += `<div class="summary-total">
            <span>🎉 今日委托圆满！(+60G + 1 徽章已发放)</span>
            ${!s.ordersRefreshUsedToday ? `<button type="button" class="wood-btn small-btn primary-btn" id="btn-refresh-orders">领取新一批委托</button>` : `<span class="badge green">今日已加单</span>`}
          </div>`;
        }
        body.innerHTML = html;

        this.$('chk-prefer-normal')?.addEventListener('change', (e) => { s.preferNormal = e.target.checked; });
        this.$('btn-refresh-orders')?.addEventListener('click', () => {
          s.ordersRefreshUsedToday = true;
          s.ordersClearBonusClaimed = false;
          s.orders = FG.world.generateOrders(s, 3);
          FG.audio.click(); this.renderOrders(); this.refreshHud();
          this.toast('铃兰又送来了 3 张新委托！');
        });
        body.querySelectorAll('[data-deliver]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const res = FG.world.deliverOrder(s, btn.getAttribute('data-deliver'), this);
            if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
            FG.audio.orderDone();
            this.toast(`完成委托！+${res.finalGold}G${res.usedGolden ? '（金星加成×1.5!）' : ''}${res.allClearBonus ? ' + 全清礼金60G!' : ''}`);
            this.renderOrders(); this.refreshHud();
            setTimeout(() => this.checkPendingStory(), 150);
          });
        });
      } else {
        if (s.bag.length === 0) {
          body.innerHTML = `<div class="empty-note">背包空空的，先去收获作物或料理吧！</div>`; return;
        }
        body.innerHTML = `<div class="card-grid">${s.bag.map((row) => {
          const item = ITEMS[row.id]; if (!item) return '';
          const unit = Math.round(item.sellPrice * QUALITY_MULT[row.quality || 0]);
          return `
            <div class="item-card">
              <div class="item-icon-box">${this.iconImg(row.id)}</div>
              <div class="item-meta">
                <div class="item-title">${item.name}${QUALITY_LABEL[row.quality || 0]} <span class="badge green">×${row.count}</span></div>
                <div class="item-desc">现卖单价 ${unit}G</div>
              </div>
              <button type="button" class="wood-btn small-btn primary-btn" data-sell="${row.id}|${row.quality}">卖1</button>
            </div>`;
        }).join('')}</div>`;
        body.querySelectorAll('[data-sell]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const [id, qs] = btn.getAttribute('data-sell').split('|'); const q = Number(qs);
            if (!FG.world.removeBagItem(s, id, q, 1)) return;
            s.gold += Math.round(ITEMS[id].sellPrice * QUALITY_MULT[q]);
            FG.audio.coin(); this.renderOrders(); this.refreshHud();
          });
        });
      }
    }

    // ---- ANIMATED WORKSHOP (in-place timer update!) ----
    openCraft(stationId) {
      if (stationId) this.craftTab = stationId;
      this.renderCraft();
      const d = this.$('modal-craft');
      if (!d.open) d.showModal();
    }

    updateCraftTimerInPlace() {
      const s = this.app.state;
      const st = s.stations[this.craftTab];
      const timerEl = this.$('craft-timer-text');
      if (st?.recipeId && !st.ready && timerEl) {
        const left = Math.max(0, Math.ceil(st.duration - st.elapsed));
        const pct = Math.min(100, Math.round((st.elapsed / st.duration) * 100));
        timerEl.textContent = `${pct}% · 剩余 ${left}s`;
      } else if ((st?.ready && !this.$('btn-collect-station')) || (!st?.recipeId && timerEl)) {
        this.renderCraft(); // only re-render on state transition!
      }
    }

    renderCraft() {
      const s = this.app.state;
      const lv = FG.world.getFarmLevel(s.badges).level;
      this.$('craft-tabs').querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-tab') === this.craftTab);
      });
      const st = s.stations[this.craftTab];
      const stDef = STATIONS[this.craftTab];
      const recipes = RECIPES.filter((r) => r.station === this.craftTab);

      let statusHtml = `<div class="summary-line"><span><strong>${stDef.name}</strong>：${stDef.desc}</span><span class="badge green">空闲中</span></div>`;
      if (st.ready) {
        statusHtml = `<div class="summary-total">
          <span>✨ 已做好：${ITEMS[st.ready.itemId].name}${QUALITY_LABEL[st.ready.quality || 0]} ×${st.ready.count}</span>
          <button type="button" class="wood-btn small-btn primary-btn" id="btn-collect-station">立刻领取</button>
        </div>`;
      } else if (st.recipeId) {
        const r = RECIPES.find((x) => x.id === st.recipeId);
        const left = Math.max(0, Math.ceil(st.duration - st.elapsed));
        const pct = Math.min(100, Math.round((st.elapsed / st.duration) * 100));
        statusHtml = `<div class="summary-line">
          <span>制作中：<strong>${ITEMS[r.output].name}${QUALITY_LABEL[st.quality || 0]}</strong></span>
          <span id="craft-timer-text">${pct}% · 剩余 ${left}s</span>
        </div>`;
      }

      const listHtml = `<div class="card-grid">${recipes.map((r) => {
        const locked = lv < r.unlockLevel;
        const can = !locked && !st.recipeId && !st.ready && Object.entries(r.inputs).every(([id, n]) => FG.world.getBagCount(s, id, true) >= n);
        const inpText = Object.entries(r.inputs).map(([id, n]) => {
          const have = FG.world.getBagCount(s, id, true);
          return `<span class="badge ${have >= n ? 'green' : ''}">${ITEMS[id].name} ${have}/${n}</span>`;
        }).join(' ');
        return `<div class="item-card" style="${locked ? 'opacity:0.65;background:#f2ece2;' : ''}">
          <div class="item-icon-box">${this.iconImg(r.output)}</div>
          <div class="item-meta">
            <div class="item-title">${ITEMS[r.output].name} ×${r.outCount} <span class="badge">${r.duration}s</span> ${locked ? `<span class="badge pink">Lv.${r.unlockLevel}解锁</span>` : ''}</div>
            <div class="item-desc">${inpText}</div>
          </div>
          <button type="button" class="wood-btn small-btn ${can ? 'primary-btn' : 'unaffordable'}" data-craft="${r.id}" ${!can ? 'disabled' : ''}>制作</button>
        </div>`;
      }).join('')}</div>`;
      this.$('craft-body').innerHTML = statusHtml + listHtml;

      this.$('btn-collect-station')?.addEventListener('click', () => {
        const got = FG.world.collectStation(s, this.craftTab);
        if (got) {
          FG.audio.harvest();
          this.toast(`收到「${ITEMS[got.itemId].name}${QUALITY_LABEL[got.quality]}」×${got.count}！`);
          FG.world.checkStoryProgress(s, this); this.renderCraft(); this.refreshHud();
          setTimeout(() => this.checkPendingStory(), 150);
        }
      });
      this.$('craft-body').querySelectorAll('[data-craft]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = FG.world.startRecipe(s, btn.getAttribute('data-craft'));
          if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
          FG.audio.sizzle();
          this.toast(`开始制作「${ITEMS[res.recipe.output].name}」${res.usedGolden ? '（星光升阶！）' : ''}～`);
          this.renderCraft(); this.refreshHud();
        });
      });
    }

    // ---- WEEKEND MARKET (Captain Orange Cat!) ----
    openMarket() {
      const s = this.app.state;
      const hots = s.marketHotItems || [];
      let html = `<div class="story-content" style="padding:8px 0 12px;">
        <img src="${FG.sprites.portraitUrls.captain}" class="story-portrait" style="width:52px;height:52px;" alt="">
        <div class="story-text" style="font-size:13px;">喵呜～ 今天是<strong>晴风周末集市</strong>！热门收购 <strong>${hots.map((k) => ITEMS[k]?.name || k).join('、')}</strong>（<strong>1.4× 高价！</strong>）。累计集市营业额：<strong>${s.marketGoldEarned}G</strong></div>
      </div>`;

      html += `<div class="card-grid">
        <div class="item-card">
          <div class="item-icon-box">${this.iconImg('golden_egg')}</div>
          <div class="item-meta">
            <div class="item-title">团长稀有彩蛋 <span class="badge pink">必出焦糖小鸡</span></div>
            <div class="item-desc">领养 1 只焦糖棕小鸡！</div>
          </div>
          <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 220 ? 'unaffordable' : ''}" id="btn-buy-rare-chicken">220G</button>
        </div>
        ${s.bag.map((row) => {
          const it = ITEMS[row.id]; if (!it) return '';
          const hot = hots.includes(row.id);
          const price = Math.round(it.sellPrice * QUALITY_MULT[row.quality || 0] * (hot ? 1.4 : 1.0));
          return `<div class="item-card ${hot ? 'done' : ''}">
            <div class="item-icon-box">${this.iconImg(row.id)}</div>
            <div class="item-meta">
              <div class="item-title">${it.name}${QUALITY_LABEL[row.quality]} ${hot ? '<span class="badge pink">热门1.4x</span>' : ''} <span class="badge green">×${row.count}</span></div>
              <div class="item-desc">集市收购 ${price}G</div>
            </div>
            <button type="button" class="wood-btn small-btn primary-btn" data-msell="${row.id}|${row.quality}|${price}">卖出</button>
          </div>`;
        }).join('')}
      </div>`;

      this.$('market-body').innerHTML = html;
      this.$('btn-buy-rare-chicken')?.addEventListener('click', () => {
        if (s.gold < 220) { FG.audio.error(); return this.toast('金币不足 220G！'); }
        const cur = s.animals.filter((a) => a.kind === 'chicken').length;
        if (cur >= FG.world.animalCap(s, 'chicken')) { FG.audio.error(); return this.toast('鸡舍满啦！'); }
        s.gold -= 220;
        const a = FG.world.spawnAnimal(s, 'chicken', { variant: 'caramel' });
        FG.audio.goal(); this.toast(`迎来稀有焦糖小鸡「${a.name}」！`);
        this.openMarket(); this.refreshHud();
      });
      this.$('market-body').querySelectorAll('[data-msell]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [id, qs, ps] = btn.getAttribute('data-msell').split('|');
          if (!FG.world.removeBagItem(s, id, Number(qs), 1)) return;
          const earn = Number(ps); s.gold += earn; s.marketGoldEarned += earn;
          FG.audio.coin();
          FG.world.checkStoryProgress(s, this);
          this.openMarket(); this.refreshHud();
          setTimeout(() => this.checkPendingStory(), 150);
        });
      });
      const d = this.$('modal-market');
      if (!d.open) d.showModal();
    }

    // ---- SHOP ----
    openShop() {
      this.renderShop();
      const d = this.$('modal-shop');
      if (!d.open) d.showModal();
    }

    renderShop() {
      const s = this.app.state;
      this.$('shop-gold').textContent = `${s.gold}G`;
      this.$('shop-tabs').querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-tab') === this.shopTab);
      });
      const body = this.$('shop-body');

      if (this.shopTab === 'seeds') {
        body.innerHTML = `<div class="card-grid">${Object.values(CROPS).map((c) => `
          <div class="item-card">
            <div class="item-icon-box">${this.iconImg(`seed_${c.id}`)}</div>
            <div class="item-meta">
              <div class="item-title">${c.name} <span class="badge">${c.growDays}天</span><span class="badge green">持有${s.seeds[c.id] || 0}</span></div>
              <div class="item-desc">${c.desc}</div>
            </div>
            <button type="button" class="wood-btn small-btn ${s.gold < c.seedPrice ? 'unaffordable' : ''}" data-buy-seed="${c.id}">${c.seedPrice}G</button>
          </div>`).join('')}</div>`;
        body.querySelectorAll('[data-buy-seed]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const c = CROPS[btn.getAttribute('data-buy-seed')];
            if (s.gold < c.seedPrice) { FG.audio.error(); return this.toast('金币不足！'); }
            s.gold -= c.seedPrice; s.seeds[c.id] = (s.seeds[c.id] || 0) + 1;
            s.activeSeed = c.id; s.selectedSlot = 3;
            FG.audio.coin(); this.renderShop(); this.refreshHud(true);
          });
        });
      } else if (this.shopTab === 'animals') {
        const chC = s.animals.filter((a) => a.kind === 'chicken').length;
        const cwC = s.animals.filter((a) => a.kind === 'cow').length;
        body.innerHTML = `<div class="card-grid">
          <div class="item-card">
            <div class="item-icon-box">${this.iconImg('chicken_cream')}</div>
            <div class="item-meta">
              <div class="item-title">领养小鸡 <span class="badge">${chC}/${FG.world.animalCap(s, 'chicken')}</span></div>
              <div class="item-desc">随机性格 + 3种毛色。鸡舍前窝可免费孵蛋！</div>
            </div>
            <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 120 ? 'unaffordable' : ''}" data-adopt="chicken">120G</button>
          </div>
          <div class="item-card">
            <div class="item-icon-box">${this.iconImg('cow_holstein')}</div>
            <div class="item-meta">
              <div class="item-title">领养小牛 <span class="badge">${cwC}/${FG.world.animalCap(s, 'cow')}</span></div>
              <div class="item-desc">产鲜奶与云朵星奶，含稀有草莓粉奶！</div>
            </div>
            <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 360 ? 'unaffordable' : ''}" data-adopt="cow">360G</button>
          </div>
        </div>`;
        body.querySelectorAll('[data-adopt]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const res = FG.world.adoptAnimal(s, btn.getAttribute('data-adopt'));
            if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
            FG.audio.goal(); this.toast(res.msg);
            FG.world.checkStoryProgress(s, this); this.renderShop(); this.refreshHud();
          });
        });
      } else if (this.shopTab === 'supplies') {
        body.innerHTML = `<div class="card-grid">${SHOP_SUPPLIES.map((item) => {
          const owned = (item.id === 'coop_upgrade' && s.upgrades.coopLevel >= 2) || (item.id === 'barn_upgrade' && s.upgrades.barnLevel >= 2);
          return `<div class="item-card ${owned ? 'done' : ''}">
            <div class="item-icon-box">${this.iconImg(item.icon)}</div>
            <div class="item-meta">
              <div class="item-title">${item.name} ${owned ? '<span class="badge green">已扩建</span>' : ''}</div>
              <div class="item-desc">${item.desc}</div>
            </div>
            <button type="button" class="wood-btn small-btn ${!owned && s.gold < item.price ? 'unaffordable' : ''}" data-buy-sup="${item.id}" ${owned ? 'disabled' : ''}>${owned ? '已拥有' : `${item.price}G`}</button>
          </div>`;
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
        body.innerHTML = `<div class="empty-note" style="padding:8px 12px;font-size:12px;">买完会存入布置栏，点击顶部「<strong>布置</strong>」(<code>F</code>) 自由选择绿框位置摆放或收回！</div>
        <div class="card-grid">${SHOP_DECORS.map((item) => `
          <div class="item-card">
            <div class="item-icon-box">${this.iconImg(item.icon)}</div>
            <div class="item-meta">
              <div class="item-title">${item.name} <span class="badge green">库存${s.decorInventory[item.id] || 0}</span></div>
              <div class="item-desc">${item.desc}</div>
            </div>
            <button type="button" class="wood-btn small-btn ${s.gold < item.price ? 'unaffordable' : ''}" data-buy-decor="${item.id}">${item.price}G</button>
          </div>`).join('')}</div>`;
        body.querySelectorAll('[data-buy-decor]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const def = SHOP_DECORS.find((x) => x.id === btn.getAttribute('data-buy-decor'));
            if (!def || s.gold < def.price) { FG.audio.error(); return this.toast('金币不足！'); }
            s.gold -= def.price; s.decorInventory[def.id] = (s.decorInventory[def.id] || 0) + 1;
            FG.audio.coin(); this.toast(`「${def.name}」已放入布置栏！`); this.renderShop();
          });
        });
      }
    }

    // ---- ANIMAL ROSTER (with Fed/Petted/Milk + Rename + Gentle Rehome!) ----
    openAnimals() {
      const s = this.app.state;
      const body = this.$('animals-body');
      const chC = s.animals.filter((a) => a.kind === 'chicken').length;
      const cwC = s.animals.filter((a) => a.kind === 'cow').length;
      body.innerHTML = `
        <div class="summary-line">
          <span>鸡舍 <strong>${chC}/${FG.world.animalCap(s, 'chicken')}</strong></span>
          <span>牛棚 <strong>${cwC}/${FG.world.animalCap(s, 'cow')}</strong></span>
          <span>孵化 <strong>${s.incubator.active ? `${s.incubator.daysLeft}天` : '空'}</strong> · 牛窝 <strong>${s.calfNest.active ? `${s.calfNest.daysLeft}天` : '空'}</strong></span>
        </div>
        <div class="card-grid">${s.animals.map((a) => {
          const def = ANIMALS[a.kind]; const pDef = PERSONALITIES[a.personality];
          const vLabel = def.variants.find((v) => v.id === a.variant)?.label || '';
          const hearts = Math.min(5, Math.floor(a.friendship / 20));
          return `<div class="item-card">
            <div class="item-icon-box">${this.iconImg(a.kind === 'chicken' ? `chicken_${a.variant}` : `cow_${a.variant}`)}</div>
            <div class="item-meta">
              <div class="item-title">${a.name} <span class="badge ${pDef.badge}">${pDef.name}</span><span class="badge">${vLabel}</span></div>
              <div class="hearts-row">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)} <span style="font-size:11px;color:#7b5a45;">心情${a.mood} · ${a.stage === 'baby' ? `幼崽${a.ageDays}/${def.growDays}天` : '成年'}</span></div>
              <div class="item-desc">
                <span class="badge ${a.fedToday ? 'green' : ''}">${a.fedToday ? '已吃饱' : '待喂食'}</span>
                <span class="badge ${a.pettedToday ? 'pink' : ''}">${a.pettedToday ? '已抚摸' : '待抚摸'}</span>
                ${a.productReady ? '<span class="badge blue">可挤奶</span>' : ''}
              </div>
              <div style="display:flex;gap:6px;margin-top:6px;">
                <button type="button" class="wood-btn small-btn" data-rename="${a.uid}" style="font-size:11px;padding:2px 7px;">改名</button>
                <button type="button" class="wood-btn small-btn" data-rehome="${a.uid}" style="font-size:11px;padding:2px 7px;">托付(+${Math.round(def.price * 0.6)}G)</button>
              </div>
            </div>
          </div>`;
        }).join('')}</div>
      `;
      body.querySelectorAll('[data-rename]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const a = s.animals.find((x) => x.uid === btn.getAttribute('data-rename'));
          if (!a) return;
          const next = prompt(`给「${a.name}」起个新名字：`, a.name);
          if (next && next.trim()) { a.name = next.trim().slice(0, 6); this.openAnimals(); }
        });
      });
      body.querySelectorAll('[data-rehome]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = FG.world.rehomeAnimal(s, btn.getAttribute('data-rehome'));
          if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
          FG.audio.coin();
          this.toast(`橘猫团长把「${res.name}」托付给了镇上的新家，返还 ${res.refund}G。`);
          this.openAnimals(); this.refreshHud();
        });
      });
      const d = this.$('modal-animals');
      if (!d.open) d.showModal();
    }

    // ---- FULL 6-TAB CODEX / BAG / STORY / SETTINGS ----
    openJournal(tab) {
      if (tab) this.journalTab = tab;
      this.renderJournal();
      const d = this.$('modal-journal');
      if (!d.open) d.showModal();
    }

    renderJournal() {
      const s = this.app.state;
      this.$('journal-tabs').querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-tab') === this.journalTab);
      });
      const body = this.$('journal-body');

      if (this.journalTab === 'bag') {
        if (s.bag.length === 0) {
          body.innerHTML = `<div class="empty-note">背包空空的，快去收作物、捡蛋或去小溪垂钓吧！</div>`;
        } else {
          body.innerHTML = `<div class="card-grid">${s.bag.map((row) => {
            const it = ITEMS[row.id]; if (!it) return '';
            const canEat = !!it.buff;
            return `<div class="item-card">
              <div class="item-icon-box">${this.iconImg(row.id)}</div>
              <div class="item-meta">
                <div class="item-title">${it.name}${QUALITY_LABEL[row.quality || 0]} <span class="badge green">×${row.count}</span></div>
                <div class="item-desc">${it.desc}</div>
              </div>
              ${canEat ? `<button type="button" class="wood-btn small-btn primary-btn" data-eat="${row.id}|${row.quality}">品尝</button>` : ''}
            </div>`;
          }).join('')}</div>`;
          body.querySelectorAll('[data-eat]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const [id, qs] = btn.getAttribute('data-eat').split('|'); const q = Number(qs);
              if (!FG.world.removeBagItem(s, id, q, 1)) return;
              const b = ITEMS[id].buff;
              const mult = (q === 2 ? 1.5 : 1) * (s.chaptersDone.ch3 ? 1.5 : 1);
              s.buffs[b.kind] = Math.max(s.buffs[b.kind] || 0, Math.round(b.dur * mult));
              FG.audio.magic();
              this.toast(`品尝了「${ITEMS[id].name}」，获得「${b.name}」Buff！`);
              this.renderJournal(); this.refreshHud();
            });
          });
        }
      } else if (this.journalTab === 'pages') {
        body.innerHTML = `<div class="summary-line"><span><strong>《晴风四季风物谱》</strong></span><strong>${s.windPages.length} / 7 页</strong></div>
        <div class="card-grid">${WIND_PAGES.map((p) => {
          const got = s.windPages.includes(p.id);
          return `<div class="item-card ${got ? 'done' : ''}">
            <div class="item-icon-box">${got ? this.iconImg('page') : '🔒'}</div>
            <div class="item-meta">
              <div class="item-title">第 ${p.num} 页 · ${p.title} ${got ? '<span class="badge green">已找回</span>' : ''}</div>
              <div class="item-desc">${p.hint}</div>
            </div>
          </div>`;
        }).join('')}</div>`;
      } else if (this.journalTab === 'codex') {
        const dishKeys = [...new Set(RECIPES.map((r) => r.output))];
        body.innerHTML = `<div class="card-grid">
          ${Object.values(CROPS).map((c) => {
            const ok = !!s.discovered.crops?.[c.id];
            return `<div class="item-card ${ok ? 'done' : ''}">
              <div class="item-icon-box">${ok ? this.iconImg(c.id) : '？'}</div>
              <div class="item-meta"><div class="item-title">${ok ? c.name : '未发现作物'}</div><div class="item-desc">${ok ? c.desc : '收获后解锁'}</div></div>
            </div>`;
          }).join('')}
          ${dishKeys.map((k) => {
            const ok = !!s.discovered.items?.[k];
            return `<div class="item-card ${ok ? 'done' : ''}">
              <div class="item-icon-box">${ok ? this.iconImg(k) : '？'}</div>
              <div class="item-meta"><div class="item-title">${ok ? ITEMS[k].name : '未制作料理'}</div><div class="item-desc">${ok ? ITEMS[k].desc : '小工坊制作解锁'}</div></div>
            </div>`;
          }).join('')}
        </div>`;
      } else if (this.journalTab === 'pets') {
        const allCoats = [
          ...ANIMALS.chicken.variants.map((v) => ({ key: `chicken_${v.id}`, name: `小鸡 · ${v.label}` })),
          ...ANIMALS.cow.variants.map((v) => ({ key: `cow_${v.id}`, name: `小牛 · ${v.label}` })),
        ];
        body.innerHTML = `<div class="summary-line"><span><strong>毛色图鉴</strong></span><strong>${Object.keys(s.discovered.coats || {}).length} / 6</strong></div>
        <div class="card-grid">${allCoats.map((c) => {
          const ok = !!s.discovered.coats?.[c.key];
          return `<div class="item-card ${ok ? 'done' : ''}">
            <div class="item-icon-box">${ok ? this.iconImg(c.key) : '？'}</div>
            <div class="item-meta"><div class="item-title">${ok ? c.name : '未知毛色'} ${ok ? '<span class="badge green">已遇见</span>' : ''}</div></div>
          </div>`;
        }).join('')}</div>
        <div class="summary-line" style="margin-top:6px;"><span><strong>性格图鉴</strong></span><strong>${Object.keys(s.discovered.personalities || {}).length} / 4</strong></div>
        <div class="card-grid">${Object.values(PERSONALITIES).map((p) => {
          const ok = !!s.discovered.personalities?.[p.id];
          return `<div class="item-card ${ok ? 'done' : ''}">
            <div class="item-icon-box" style="font-size:18px;">${ok ? '🐾' : '？'}</div>
            <div class="item-meta"><div class="item-title">${p.name} ${ok ? `<span class="badge ${p.badge}">已遇见</span>` : ''}</div><div class="item-desc">${p.desc}</div></div>
          </div>`;
        }).join('')}</div>`;
      } else if (this.journalTab === 'bottles') {
        body.innerHTML = `<div class="card-grid">${BOTTLES.map((b) => {
          const ok = s.bottlesRead.includes(b.id);
          return `<div class="item-card ${ok ? 'done' : ''}">
            <div class="item-icon-box">${ok ? this.iconImg('bottle') : '🌊'}</div>
            <div class="item-meta">
              <div class="item-title">${ok ? b.title : '未打捞漂流信'}</div>
              <div class="item-desc">${ok ? b.text : '去南边小溪木桥捞发光漂流瓶'}</div>
            </div>
          </div>`;
        }).join('')}</div>`;
      } else {
        body.innerHTML = `
          <div class="settings-row">
            <div><strong>牧场等级</strong><div class="item-desc">当前 Lv.${FG.world.getFarmLevel(s.badges).level}（${s.badges} 晴风徽章） · ${FG.world.getFarmLevel(s.badges).perk}</div></div>
          </div>
          <div class="settings-row">
            <div><strong>手动保存</strong><div class="item-desc">每天清晨也会自动保存到当前浏览器。</div></div>
            <button type="button" class="wood-btn small-btn" id="btn-save-now">立即保存</button>
          </div>
          <div class="settings-row">
            <div><strong>重开新牧场</strong><div class="item-desc">清空当前存档，从序章第 1 天重新开始。</div></div>
            <button type="button" class="wood-btn small-btn" id="btn-reset-save">重置存档</button>
          </div>
        `;
        this.$('btn-save-now')?.addEventListener('click', () => { FG.world.saveGame(s); FG.audio.click(); this.toast('进度已保存！'); });
        this.$('btn-reset-save')?.addEventListener('click', () => { FG.world.clearSave(); this.$('modal-journal').close(); this.app.startNewGame(); });
      }
    }

    // ---- SLEEP CONFIRMATION & DAWN BRIEF ----
    confirmSleep() {
      const s = this.app.state;
      const readyStations = Object.values(s.stations).filter((st) => !!st.ready).length;
      const readyOrders = s.orders.filter((o) => FG.world.canCompleteOrder(s, o)).length;
      const tips = [];
      if (readyStations > 0) tips.push(`工坊里有 <strong>${readyStations}</strong> 份成品还没领哦！`);
      if (readyOrders > 0) tips.push(`公告板有 <strong>${readyOrders}</strong> 张订单已经可以立刻交付！`);
      if (Object.values(s.stations).some((st) => !!st.recipeId)) tips.push('正在制作中的料理，睡一觉会自动完成～');
      this.$('sleep-confirm-body').innerHTML = tips.length > 0
        ? tips.map((t) => `<div class="summary-line"><span>${t}</span></div>`).join('')
        : `<div class="empty-note">一切都安排妥当啦，晚安，明天见！</div>`;
      this.$('modal-sleep-confirm').showModal();
    }

    triggerSleep() {
      if (this.app.sleeping) return;
      this.app.sleeping = true;
      FG.audio.sleep();
      const veil = this.$('day-veil');
      this.$('veil-day-label').textContent = `第 ${this.app.state.day + 1} 天`;
      this.$('veil-sub-label').textContent = '晚风轻轻吹，风车在等天亮…';
      veil.hidden = false;
      requestAnimationFrame(() => veil.classList.add('visible'));

      setTimeout(() => {
        const sum = FG.world.performDayTick(this.app.state, this);
        this.refreshHud(true);
        this.$('veil-sub-label').textContent = `今天是${WEATHERS[sum.weatherToday]?.name || '晴朗'}的清晨！`;
        setTimeout(() => {
          veil.classList.remove('visible');
          setTimeout(() => {
            veil.hidden = true;
            this.app.sleeping = false;
            this.showSummary(sum);
          }, 420);
        }, 650);
      }, 600);
    }

    showSummary(sum) {
      const lines = [
        `<div class="summary-line"><span>今日天气</span><strong>${WEATHERS[sum.weatherToday]?.name || '晴朗'}${sum.weatherToday === 'rain' ? '（全图自动浇水！）' : ''}</strong></div>`,
        `<div class="summary-line"><span>竹筒洒水器浇灌</span><strong>${sum.sprinklerWatered} 格</strong></div>`,
        `<div class="summary-line"><span>昨晚成长的作物</span><strong>${sum.grownCount} 株</strong></div>`,
      ];
      if (sum.marketOpen) lines.push(`<div class="summary-total"><span>🎉 今日开启「晴风周末集市」！</span><span>快去桥头找团长</span></div>`);
      if (sum.hatchedName) lines.push(`<div class="summary-total"><span>🐣 破壳迎来新小鸡</span><span>「${sum.hatchedName}」</span></div>`);
      if (sum.bornCalfName) lines.push(`<div class="summary-total"><span>🐮 暖草窝诞生小牛犊</span><span>「${sum.bornCalfName}」</span></div>`);
      if (sum.craftsDoneOvernight > 0) lines.push(`<div class="summary-line"><span>过夜自动完成料理</span><strong>${sum.craftsDoneOvernight} 份</strong></div>`);
      if (sum.eggsSpawned > 0) lines.push(`<div class="summary-line"><span>鸡舍新产鸡蛋</span><strong>${sum.eggsSpawned} 颗</strong></div>`);
      if (sum.milkReadyCount > 0) lines.push(`<div class="summary-line"><span>牛棚今日可挤牛奶</span><strong>${sum.milkReadyCount} 份</strong></div>`);
      if (sum.fertDropped > 0) lines.push(`<div class="summary-line"><span>牧场掉落有机肥</span><strong>${sum.fertDropped} 份</strong></div>`);
      if (sum.basketStored > 0) lines.push(`<div class="summary-line"><span>超额产出已自动存进拾蛋篮</span><strong>${sum.basketStored} 份</strong></div>`);
      if (sum.grownAnimals.length > 0) lines.push(`<div class="summary-line"><span>长大成年的伙伴</span><strong>${sum.grownAnimals.join('、')} 🎉</strong></div>`);
      if (sum.giftMsg) lines.push(`<div class="empty-note">${sum.giftMsg}</div>`);
      this.$('summary-body').innerHTML = lines.join('');
      const d = this.$('modal-summary');
      if (!d.open) d.showModal();
      d.addEventListener('close', () => setTimeout(() => this.checkPendingStory(), 180), { once: true });
    }
  }

  FG.GameUI = GameUI;
})();
