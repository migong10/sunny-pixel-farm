(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const {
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
      this.bindStatic();
      this.setupDialogFallbacks();
    }

    $(id) { return document.getElementById(id); }

    bindStatic() {
      this.$('btn-bell').addEventListener('click', () => {
        FG.audio.ensure();
        FG.entities.ringBell(this.app.state, this.app.particles, this);
      });
      this.$('btn-open-orders').addEventListener('click', () => { FG.audio.click(); this.openOrders(); });
      this.$('btn-open-craft').addEventListener('click', () => { FG.audio.click(); this.openCraft(); });
      this.$('btn-open-shop').addEventListener('click', () => { FG.audio.click(); this.openShop(); });
      this.$('btn-open-animals').addEventListener('click', () => { FG.audio.click(); this.openAnimals(); });
      this.$('btn-open-journal').addEventListener('click', () => { FG.audio.click(); this.openJournal(); });
      this.$('btn-sleep').addEventListener('click', () => { FG.audio.click(); this.triggerSleep(); });
      this.$('btn-mute').addEventListener('click', () => {
        const muted = FG.audio.toggleMute();
        this.$('btn-mute').textContent = muted ? '静音中' : '音效开';
        this.$('btn-mute').classList.toggle('active-toggle', muted);
        if (!muted) FG.audio.click();
      });

      document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
        btn.addEventListener('click', () => {
          FG.audio.click();
          this.$(btn.getAttribute('data-close-dialog'))?.close();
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
      if (visible) this.refreshHud();
    }

    toast(msg) {
      const wrap = this.$('toast-container');
      const el = document.createElement('div');
      el.className = 'toast-item';
      el.textContent = msg;
      wrap.appendChild(el);
      setTimeout(() => el.remove(), 2600);
    }

    formatTime(mins) {
      const hh = Math.floor(mins / 60) % 24;
      const mm = Math.floor((mins % 60) / 10) * 10;
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }

    refreshHud() {
      const s = this.app.state;
      if (!s) return;
      const season = SEASONS[s.seasonIdx] || SEASONS[0];
      const w = WEATHERS[s.weather] || WEATHERS.sunny;
      const lv = FG.world.getFarmLevel(s.badges);
      const next = FG.world.getNextLevel(s.badges);

      this.$('hud-day').textContent = `第 ${s.day} 天`;
      const seasonEl = this.$('hud-season');
      seasonEl.textContent = season.name;
      seasonEl.className = `tag-season ${season.id}`;
      this.$('hud-time').textContent = this.formatTime(s.minuteOfDay);
      this.$('hud-weather-text').textContent = w.name;
      this.$('hud-weather-icon').innerHTML = this.iconImg(w.id);
      this.$('hud-badge-icon').innerHTML = this.iconImg('badge');
      this.$('hud-level').textContent = `Lv.${lv.level}`;
      this.$('hud-badges').textContent = next ? `徽章 ${s.badges}/${next.badges}` : `满级 · ${s.badges}`;
      this.$('hud-coin-icon').innerHTML = this.iconImg('coin');
      this.$('hud-hay-icon').innerHTML = this.iconImg('hay');
      this.$('hud-gold').textContent = `${s.gold}G`;
      this.$('hud-hay').textContent = `${s.hay}`;

      // Red notify dots
      this.$('orders-dot').hidden = !s.orders.some((o) => FG.world.canCompleteOrder(s, o));
      this.$('craft-dot').hidden = !Object.values(s.stations).some((st) => !!st.ready);

      // Hotbar
      const slots = FG.entities.getHotbarSlots(s);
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
          this.refreshHud();
        });
      });

      // Live update open craft modal progress
      if (this.$('modal-craft').open) this.renderCraft();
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
      if (!text || this.hasOpenDialog() || this.app.onTitleScreen) el.hidden = true;
      else { el.hidden = false; el.textContent = `[空格/左键] ${text}`; }
    }

    // ---- DAILY ORDERS & INSTANT SELL ----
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
        body.innerHTML = `<div class="empty-note" style="padding:8px 12px;font-size:12px;">完成订单可<strong>立刻到账金币 + 晴风徽章 + 奖励种子</strong>，徽章用于提升牧场等级并解锁高级甜品配方！</div>`
          + s.orders.map((ord) => {
            const can = FG.world.canCompleteOrder(s, ord);
            const reqHtml = Object.entries(ord.items).map(([id, need]) => {
              const have = FG.world.getBagCount(s, id);
              const ok = have >= need;
              return `<span class="badge ${ok ? 'green' : ''}">${ITEMS[id].name} ${have}/${need}</span>`;
            }).join(' ');
            return `
              <div class="item-card ${ord.done ? 'done' : ''}">
                <div class="item-icon-box">${this.iconImg(ord.done ? 'badge' : Object.keys(ord.items)[0])}</div>
                <div class="item-meta">
                  <div class="item-title">${ord.customer} <span class="badge">奖励 ${ord.gold}G</span><span class="badge pink">徽章 +${ord.badges}</span></div>
                  <div class="item-desc" style="margin-top:4px;">需求：${reqHtml}</div>
                  ${ord.bonusSeed ? `<div class="item-desc">附赠：${CROPS[ord.bonusSeed].name}种子 ×1</div>` : ''}
                </div>
                <button type="button" class="wood-btn small-btn ${can ? 'primary-btn' : 'unaffordable'}" data-deliver="${ord.uid}" ${ord.done || !can ? 'disabled' : ''}>${ord.done ? '已完成' : '立刻交付'}</button>
              </div>
            `;
          }).join('');

        body.querySelectorAll('[data-deliver]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const res = FG.world.deliverOrder(s, btn.getAttribute('data-deliver'), this);
            if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
            FG.audio.orderDone();
            this.toast(`订单完成！获得 ${res.order.gold}G + 徽章 ×${res.order.badges}`);
            this.renderOrders();
            this.refreshHud();
          });
        });
      } else {
        if (s.bag.length === 0) {
          body.innerHTML = `<div class="empty-note">背包里暂时没有可出售的物品，去摘作物、捡蛋或工坊做甜品吧！</div>`;
          return;
        }
        body.innerHTML = `<div class="card-grid">${s.bag.map((row) => {
          const item = ITEMS[row.id]; if (!item) return '';
          const unit = Math.round(item.sellPrice * QUALITY_MULT[row.quality || 0]);
          return `
            <div class="item-card">
              <div class="item-icon-box">${this.iconImg(row.id)}</div>
              <div class="item-meta">
                <div class="item-title">${item.name}${QUALITY_LABEL[row.quality || 0]} <span class="badge green">×${row.count}</span></div>
                <div class="item-desc">现卖单价 ${unit}G（立即到账）</div>
              </div>
              <button type="button" class="wood-btn small-btn primary-btn" data-sell="${row.id}|${row.quality}">卖出 1</button>
            </div>
          `;
        }).join('')}</div>`;
        body.querySelectorAll('[data-sell]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const [id, qs] = btn.getAttribute('data-sell').split('|');
            const q = Number(qs);
            if (!FG.world.removeBagItem(s, id, q, 1)) return;
            const unit = Math.round(ITEMS[id].sellPrice * QUALITY_MULT[q]);
            s.gold += unit;
            FG.audio.coin();
            this.renderOrders();
            this.refreshHud();
          });
        });
      }
    }

    // ---- ANIMATED WORKSHOPS ----
    openCraft(stationId) {
      if (stationId) this.craftTab = stationId;
      this.renderCraft();
      const d = this.$('modal-craft');
      if (!d.open) d.showModal();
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
        statusHtml = `
          <div class="summary-total">
            <span>✨ 已做好：${ITEMS[st.ready.itemId].name} ×${st.ready.count}</span>
            <button type="button" class="wood-btn small-btn primary-btn" id="btn-collect-station">立刻领取</button>
          </div>
        `;
      } else if (st.recipeId) {
        const left = Math.max(0, Math.ceil(st.duration - st.elapsed));
        const pct = Math.min(100, Math.round((st.elapsed / st.duration) * 100));
        const r = RECIPES.find((x) => x.id === st.recipeId);
        statusHtml = `
          <div class="summary-line">
            <span>制作中：<strong>${ITEMS[r.output].name}</strong></span>
            <span>${pct}% · 剩余 ${left}s</span>
          </div>
        `;
      }

      const listHtml = `<div class="card-grid">${recipes.map((r) => {
        const locked = lv < r.unlockLevel;
        const can = !locked && !st.recipeId && !st.ready && Object.entries(r.inputs).every(([id, n]) => FG.world.getBagCount(s, id) >= n);
        const inpText = Object.entries(r.inputs).map(([id, n]) => {
          const have = FG.world.getBagCount(s, id);
          return `<span class="badge ${have >= n ? 'green' : ''}">${ITEMS[id].name} ${have}/${n}</span>`;
        }).join(' ');
        return `
          <div class="item-card ${locked ? 'done' : ''}" style="${locked ? 'opacity:0.65;background:#f2ece2;border-color:#c9b8a1;' : ''}">
            <div class="item-icon-box">${this.iconImg(r.output)}</div>
            <div class="item-meta">
              <div class="item-title">${ITEMS[r.output].name} ×${r.outCount} <span class="badge">${r.duration}s</span> ${locked ? `<span class="badge pink">Lv.${r.unlockLevel}解锁</span>` : ''}</div>
              <div class="item-desc">${inpText}</div>
            </div>
            <button type="button" class="wood-btn small-btn ${can ? 'primary-btn' : 'unaffordable'}" data-craft="${r.id}" ${!can ? 'disabled' : ''}>制作</button>
          </div>
        `;
      }).join('')}</div>`;

      this.$('craft-body').innerHTML = statusHtml + listHtml;

      this.$('btn-collect-station')?.addEventListener('click', () => {
        const got = FG.world.collectStation(s, this.craftTab);
        if (got) {
          FG.audio.harvest();
          this.toast(`收到「${ITEMS[got.itemId].name}」×${got.count}！`);
          this.renderCraft();
          this.refreshHud();
        }
      });

      this.$('craft-body').querySelectorAll('[data-craft]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = FG.world.startRecipe(s, btn.getAttribute('data-craft'));
          if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
          FG.audio.sizzle();
          this.toast(`开始制作「${ITEMS[res.recipe.output].name}」！`);
          this.renderCraft();
          this.refreshHud();
        });
      });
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
              <div class="item-title">${c.name} <span class="badge">${c.growDays}天</span><span class="badge green">持有 ${s.seeds[c.id] || 0}</span></div>
              <div class="item-desc">${c.desc}</div>
            </div>
            <button type="button" class="wood-btn small-btn ${s.gold < c.seedPrice ? 'unaffordable' : ''}" data-buy-seed="${c.id}">${c.seedPrice}G</button>
          </div>
        `).join('')}</div>`;
        body.querySelectorAll('[data-buy-seed]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const c = CROPS[btn.getAttribute('data-buy-seed')];
            if (s.gold < c.seedPrice) { FG.audio.error(); return this.toast('金币不足，先去完成订单或卖料理吧！'); }
            s.gold -= c.seedPrice;
            s.seeds[c.id] = (s.seeds[c.id] || 0) + 1;
            s.activeSeed = c.id; s.selectedSlot = 3;
            FG.audio.coin(); this.renderShop(); this.refreshHud();
          });
        });
      } else if (this.shopTab === 'animals') {
        const chC = s.animals.filter((a) => a.kind === 'chicken').length;
        const chCap = FG.world.animalCap(s, 'chicken');
        const cwC = s.animals.filter((a) => a.kind === 'cow').length;
        const cwCap = FG.world.animalCap(s, 'cow');
        body.innerHTML = `
          <div class="card-grid">
            <div class="item-card">
              <div class="item-icon-box">${this.iconImg('chicken_cream')}</div>
              <div class="item-meta">
                <div class="item-title">领养小鸡 <span class="badge">${chC}/${chCap}</span></div>
                <div class="item-desc">附带随机性格（粘人精/吃货王/好奇宝宝/爱唱歌）！也可把鸡蛋放孵化窝免费孵出。</div>
              </div>
              <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 120 ? 'unaffordable' : ''}" data-adopt="chicken">120G</button>
            </div>
            <div class="item-card">
              <div class="item-icon-box">${this.iconImg('cow_holstein')}</div>
              <div class="item-meta">
                <div class="item-title">领养小牛 <span class="badge">${cwC}/${cwCap}</span></div>
                <div class="item-desc">每天挤鲜奶/云朵星奶，做奶酪、草莓奶昔和晴风布丁！含稀有「草莓粉奶」。</div>
              </div>
              <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 360 ? 'unaffordable' : ''}" data-adopt="cow">360G</button>
            </div>
          </div>
        `;
        body.querySelectorAll('[data-adopt]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const res = FG.world.adoptAnimal(s, btn.getAttribute('data-adopt'));
            if (!res.ok) { FG.audio.error(); return this.toast(res.msg); }
            FG.audio.goal(); this.toast(res.msg); this.renderShop(); this.refreshHud();
          });
        });
      } else if (this.shopTab === 'supplies') {
        body.innerHTML = `<div class="card-grid">${SHOP_SUPPLIES.map((item) => {
          const owned = (item.id === 'coop_upgrade' && s.upgrades.coopLevel >= 2) || (item.id === 'barn_upgrade' && s.upgrades.barnLevel >= 2);
          return `
            <div class="item-card ${owned ? 'done' : ''}">
              <div class="item-icon-box">${this.iconImg(item.icon)}</div>
              <div class="item-meta">
                <div class="item-title">${item.name} ${owned ? '<span class="badge green">已扩建</span>' : ''}</div>
                <div class="item-desc">${item.desc}</div>
              </div>
              <button type="button" class="wood-btn small-btn ${!owned && s.gold < item.price ? 'unaffordable' : ''}" data-buy-sup="${item.id}" ${owned ? 'disabled' : ''}>${owned ? '已拥有' : `${item.price}G`}</button>
            </div>
          `;
        }).join('')}</div>`;
        body.querySelectorAll('[data-buy-sup]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const def = SHOP_SUPPLIES.find((x) => x.id === btn.getAttribute('data-buy-sup'));
            if (!def || s.gold < def.price) { FG.audio.error(); return this.toast('金币不足！'); }
            s.gold -= def.price;
            if (def.id === 'sprinkler_item') { s.sprinklerInventory = (s.sprinklerInventory || 0) + 1; s.selectedSlot = 7; }
            if (def.id === 'hay_pack') s.hay += 6;
            if (def.id === 'dew_pack') FG.world.addBagItem(s, 'growth_dew', 0, 1);
            if (def.id === 'cookie_pack') FG.world.addBagItem(s, 'happy_cookie', 0, 2);
            if (def.id === 'coop_upgrade') s.upgrades.coopLevel = 2;
            if (def.id === 'barn_upgrade') s.upgrades.barnLevel = 2;
            FG.audio.coin(); this.toast(`已购入：${def.name}`); this.renderShop(); this.refreshHud();
          });
        });
      } else {
        body.innerHTML = `<div class="card-grid">${SHOP_DECORS.map((item) => `
          <div class="item-card">
            <div class="item-icon-box">${this.iconImg(item.icon)}</div>
            <div class="item-meta">
              <div class="item-title">${item.name}</div>
              <div class="item-desc">${item.desc}</div>
            </div>
            <button type="button" class="wood-btn small-btn ${s.gold < item.price ? 'unaffordable' : ''}" data-buy-decor="${item.id}">${item.price}G</button>
          </div>
        `).join('')}</div>`;
        body.querySelectorAll('[data-buy-decor]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const def = SHOP_DECORS.find((x) => x.id === btn.getAttribute('data-buy-decor'));
            if (!def || s.gold < def.price) { FG.audio.error(); return this.toast('金币不足！'); }
            s.gold -= def.price; FG.world.placeDecor(s, def.id);
            FG.audio.coin(); this.toast(`已把「${def.name}」摆进牧场！`); this.renderShop(); this.refreshHud();
          });
        });
      }
    }

    // ---- ANIMAL ROSTER ----
    openAnimals() {
      const s = this.app.state;
      const body = this.$('animals-body');
      const chC = s.animals.filter((a) => a.kind === 'chicken').length;
      const cwC = s.animals.filter((a) => a.kind === 'cow').length;
      body.innerHTML = `
        <div class="summary-line">
          <span>鸡舍 <strong>${chC}/${FG.world.animalCap(s, 'chicken')}</strong></span>
          <span>牛棚 <strong>${cwC}/${FG.world.animalCap(s, 'cow')}</strong></span>
          <span>孵化窝 <strong>${s.incubator.active ? `孵化中(${s.incubator.daysLeft}天)` : '空闲'}</strong></span>
        </div>
        <div class="card-grid">${s.animals.map((a) => {
          const def = ANIMALS[a.kind];
          const pDef = PERSONALITIES[a.personality];
          const vLabel = def.variants.find((v) => v.id === a.variant)?.label || '';
          const hearts = Math.min(5, Math.floor(a.friendship / 20));
          return `
            <div class="item-card">
              <div class="item-icon-box">${this.iconImg(a.kind === 'chicken' ? `chicken_${a.variant}` : `cow_${a.variant}`)}</div>
              <div class="item-meta">
                <div class="item-title">${a.name} <span class="badge ${pDef.badge}">${pDef.name}</span><span class="badge">${vLabel}</span></div>
                <div class="hearts-row">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)} <span style="color:#7b5a45;font-size:11px;">心情 ${a.mood} · ${a.stage === 'baby' ? `幼崽${a.ageDays}/${def.growDays}天` : '成年'}</span></div>
                <div class="item-desc">${pDef.desc}</div>
              </div>
            </div>
          `;
        }).join('')}</div>
      `;
      const d = this.$('modal-animals');
      if (!d.open) d.showModal();
    }

    // ---- CODEX / BAG / LEVELS / SETTINGS ----
    openJournal() {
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
          body.innerHTML = `<div class="empty-note">背包空空的，快去收萝卜、捡鸡蛋或在工坊做甜品吧！</div>`;
        } else {
          body.innerHTML = `<div class="card-grid">${s.bag.map((row) => {
            const it = ITEMS[row.id]; if (!it) return '';
            return `
              <div class="item-card">
                <div class="item-icon-box">${this.iconImg(row.id)}</div>
                <div class="item-meta">
                  <div class="item-title">${it.name}${QUALITY_LABEL[row.quality || 0]} <span class="badge green">×${row.count}</span></div>
                  <div class="item-desc">${it.desc}</div>
                </div>
              </div>
            `;
          }).join('')}</div>`;
        }
      } else if (this.journalTab === 'codex') {
        const cropDisc = Object.keys(s.discovered.crops || {}).length;
        const dishKeys = RECIPES.map((r) => r.output);
        const dishDisc = dishKeys.filter((k) => s.discovered.items?.[k]).length;
        const coatDisc = Object.keys(s.discovered.coats || {}).length;
        body.innerHTML = `
          <div class="summary-line">
            <span>作物图鉴 <strong>${cropDisc}/${Object.keys(CROPS).length}</strong></span>
            <span>料理图鉴 <strong>${dishDisc}/${dishKeys.length}</strong></span>
            <span>毛色图鉴 <strong>${coatDisc}/6</strong></span>
          </div>
          <div class="card-grid">
            ${Object.values(CROPS).map((c) => {
              const ok = !!s.discovered.crops?.[c.id];
              return `<div class="item-card ${ok ? 'done' : ''}">
                <div class="item-icon-box">${ok ? this.iconImg(c.id) : '？'}</div>
                <div class="item-meta">
                  <div class="item-title">${ok ? c.name : '未发现作物'}</div>
                  <div class="item-desc">${ok ? c.desc : '种下并收获后点亮图鉴'}</div>
                </div>
              </div>`;
            }).join('')}
            ${dishKeys.map((k) => {
              const ok = !!s.discovered.items?.[k];
              return `<div class="item-card ${ok ? 'done' : ''}">
                <div class="item-icon-box">${ok ? this.iconImg(k) : '？'}</div>
                <div class="item-meta">
                  <div class="item-title">${ok ? ITEMS[k].name : '未制作料理'}</div>
                  <div class="item-desc">${ok ? ITEMS[k].desc : '在牧场小工坊制作解锁'}</div>
                </div>
              </div>`;
            }).join('')}
          </div>
        `;
      } else if (this.journalTab === 'levels') {
        const curLv = FG.world.getFarmLevel(s.badges).level;
        body.innerHTML = `<div class="card-grid">${FARM_LEVELS.map((lv) => `
          <div class="item-card ${curLv >= lv.level ? 'done' : ''}">
            <div class="item-icon-box">${this.iconImg('badge')}</div>
            <div class="item-meta">
              <div class="item-title">Lv.${lv.level} ${lv.title} <span class="badge">${lv.badges} 徽章</span></div>
              <div class="item-desc">${lv.perk}</div>
            </div>
          </div>
        `).join('')}</div>`;
      } else {
        body.innerHTML = `
          <div class="settings-row">
            <div>
              <strong>快速保存进度</strong>
              <div class="item-desc">每日清晨也会自动保存到当前浏览器。</div>
            </div>
            <button type="button" class="wood-btn small-btn" id="btn-save-now">立即保存</button>
          </div>
          <div class="settings-row">
            <div>
              <strong>操作快捷键</strong>
              <div class="item-desc">WASD/点击移动 · 空格/左键互动 · R 摇铃召唤 · O 订单 · C 工坊 · B 小卖部 · P 名册 · J 图鉴 · 1–8 工具栏</div>
            </div>
          </div>
          <div class="settings-row">
            <div>
              <strong>重新开始新牧场</strong>
              <div class="item-desc">清空当前存档，从第 1 天重新体验。</div>
            </div>
            <button type="button" class="wood-btn small-btn" id="btn-reset-save">重置存档</button>
          </div>
        `;
        this.$('btn-save-now')?.addEventListener('click', () => {
          FG.world.saveGame(s); FG.audio.click(); this.toast('进度已保存！');
        });
        this.$('btn-reset-save')?.addEventListener('click', () => {
          FG.world.clearSave(); this.$('modal-journal').close(); this.app.startNewGame();
        });
      }
    }

    // ---- SLEEP & DAWN BRIEF ----
    triggerSleep() {
      if (this.app.sleeping) return;
      this.app.sleeping = true;
      FG.audio.sleep();
      const veil = this.$('day-veil');
      this.$('veil-day-label').textContent = `第 ${this.app.state.day + 1} 天`;
      this.$('veil-sub-label').textContent = '晚风轻轻吹，小鸡小牛都在做美梦…';
      veil.hidden = false;
      requestAnimationFrame(() => veil.classList.add('visible'));

      setTimeout(() => {
        const sum = FG.world.performDayTick(this.app.state);
        this.refreshHud();
        this.$('veil-sub-label').textContent = `今天是${WEATHERS[sum.weatherToday]?.name || '晴朗'}的清晨！`;
        setTimeout(() => {
          veil.classList.remove('visible');
          setTimeout(() => {
            veil.hidden = true;
            this.app.sleeping = false;
            this.showSummary(sum);
          }, 420);
        }, 650);
      }, 620);
    }

    showSummary(sum) {
      const lines = [
        `<div class="summary-line"><span>今日天气</span><strong>${WEATHERS[sum.weatherToday]?.name || '晴朗'}${sum.weatherToday === 'rain' ? '（全图自动浇水！）' : ''}</strong></div>`,
        `<div class="summary-line"><span>竹筒洒水器自动浇灌</span><strong>${sum.sprinklerWatered} 格</strong></div>`,
        `<div class="summary-line"><span>昨晚成长的作物</span><strong>${sum.grownCount} 株</strong></div>`,
      ];
      if (sum.hatchedName) lines.push(`<div class="summary-total"><span>🐣 蛋壳破开！迎来新小鸡</span><span>「${sum.hatchedName}」</span></div>`);
      if (sum.grownAnimals.length > 0) lines.push(`<div class="summary-line"><span>长大成年的伙伴</span><strong>${sum.grownAnimals.join('、')} 🎉</strong></div>`);
      if (sum.eggsSpawned > 0) lines.push(`<div class="summary-line"><span>鸡舍新下的鸡蛋</span><strong>${sum.eggsSpawned} 颗</strong></div>`);
      if (sum.fertDropped > 0) lines.push(`<div class="summary-line"><span>牧场掉落有机肥</span><strong>${sum.fertDropped} 份</strong></div>`);
      if (sum.giftMsg) lines.push(`<div class="empty-note">${sum.giftMsg}</div>`);
      lines.push(`<div class="empty-note">今日 3 张小食订单已焕新，去公告板或点击顶部「订单」查看吧！</div>`);
      this.$('summary-body').innerHTML = lines.join('');
      const d = this.$('modal-summary');
      if (!d.open) d.showModal();
    }
  }

  FG.GameUI = GameUI;
})();
