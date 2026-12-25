(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const {
    CROPS, ITEMS, QUALITY_MULT, QUALITY_LABEL, QUALITY_NAME,
    ANIMALS, SEASONS, WEATHERS, GOALS, SHOP_SUPPLIES, SHOP_DECORS,
  } = FG.CONST;

  class GameUI {
    constructor(app) {
      this.app = app;
      this.shopTab = 'seeds';
      this.journalTab = 'goals';
      this.bindStatic();
      this.setupDialogFallbacks();
    }

    $(id) {
      return document.getElementById(id);
    }

    bindStatic() {
      this.$('btn-open-shop').addEventListener('click', () => { FG.audio.click(); this.openShop(); });
      this.$('btn-open-animals').addEventListener('click', () => { FG.audio.click(); this.openAnimals(); });
      this.$('btn-open-journal').addEventListener('click', () => { FG.audio.click(); this.openJournal(); });
      this.$('btn-speed').addEventListener('click', () => {
        FG.audio.click();
        this.app.timeSpeed = this.app.timeSpeed === 1 ? 2 : 1;
        this.$('btn-speed').textContent = `${this.app.timeSpeed}x`;
        this.$('btn-speed').classList.toggle('active-toggle', this.app.timeSpeed === 2);
      });
      this.$('btn-pause').addEventListener('click', () => {
        FG.audio.click();
        this.app.paused = !this.app.paused;
        this.$('btn-pause').textContent = this.app.paused ? '继续' : '暂停';
        this.$('btn-pause').classList.toggle('active-toggle', this.app.paused);
      });
      this.$('btn-mute').addEventListener('click', () => {
        const muted = FG.audio.toggleMute();
        this.$('btn-mute').textContent = muted ? '静音中' : '音效开';
        this.$('btn-mute').classList.toggle('active-toggle', muted);
        if (!muted) FG.audio.click();
      });
      this.$('btn-save').addEventListener('click', () => {
        const ok = FG.world.saveGame(this.app.state);
        FG.audio.click();
        this.toast(ok ? '已保存牧场进度！' : '保存失败，请检查浏览器存储权限。');
      });

      // Close buttons
      document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
        btn.addEventListener('click', () => {
          FG.audio.click();
          const id = btn.getAttribute('data-close-dialog');
          this.$(id)?.close();
        });
      });

      // Tabs
      this.$('shop-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]');
        if (!b) return;
        FG.audio.click();
        this.shopTab = b.getAttribute('data-tab');
        this.renderShop();
      });
      this.$('journal-tabs').addEventListener('click', (e) => {
        const b = e.target.closest('[data-tab]');
        if (!b) return;
        FG.audio.click();
        this.journalTab = b.getAttribute('data-tab');
        this.renderJournal();
      });
    }

    setupDialogFallbacks() {
      // Progressive enhancement fallback for browsers without <dialog closedby="any">
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        const outside = (e, dialog) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
          let pressedOutside = false;
          dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
          dialog.addEventListener('pointerup', (e) => {
            if (pressedOutside && outside(e, dialog)) dialog.close();
          });
        }
      }
      // Reset returnValue on close per modern dialog best practices
      for (const dialog of document.querySelectorAll('dialog')) {
        dialog.addEventListener('close', () => {
          dialog.returnValue = '';
        });
      }
    }

    hasOpenDialog() {
      return !!document.querySelector('dialog[open]');
    }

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
      setTimeout(() => el.remove(), 2500);
    }

    formatTime(mins) {
      const hh = Math.floor(mins / 60) % 24;
      const mm = Math.floor(mins % 60 / 10) * 10;
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }

    refreshHud() {
      const s = this.app.state;
      if (!s) return;
      const season = SEASONS[s.seasonIdx] || SEASONS[0];
      const w = WEATHERS[s.weather] || WEATHERS.sunny;

      this.$('hud-day').textContent = `第 ${s.day} 天`;
      const seasonEl = this.$('hud-season');
      seasonEl.textContent = season.name;
      seasonEl.className = `tag-season ${season.id}`;
      this.$('hud-time').textContent = this.formatTime(s.minuteOfDay);
      this.$('hud-weather-text').textContent = w.name;
      this.$('hud-weather-icon').innerHTML = this.iconImg(w.id);
      this.$('hud-coin-icon').innerHTML = this.iconImg('coin');
      this.$('hud-hay-icon').innerHTML = this.iconImg('hay');
      this.$('hud-gold').textContent = `${s.gold}G`;
      this.$('hud-hay').textContent = `${s.hay}`;

      const pct = Math.max(0, Math.min(100, (s.stamina / s.maxStamina) * 100));
      const bar = this.$('hud-stamina-bar');
      bar.style.width = `${pct}%`;
      bar.classList.toggle('low', pct <= 20);
      this.$('hud-stamina-text').textContent = `${Math.round(s.stamina)}`;

      // Hotbar
      const slots = FG.entities.getHotbarSlots(s);
      const hotbar = this.$('hud-hotbar');
      hotbar.innerHTML = slots.map((slot, i) => `
        <button type="button" class="hotbar-slot ${i === s.selectedSlot ? 'selected' : ''} ${slot.waterBar !== undefined ? 'has-water' : ''}" data-slot="${i}" title="${slot.name}">
          <span class="slot-key">${i + 1}</span>
          ${slot.count !== undefined ? `<span class="slot-count">${slot.count}</span>` : ''}
          ${this.iconImg(slot.icon)}
          <span class="slot-name">${slot.name}</span>
          ${slot.waterBar !== undefined ? `<div class="slot-water-bar"><div class="slot-water-fill" style="width:${Math.round(slot.waterBar * 100)}%"></div></div>` : ''}
        </button>
      `).join('');
      hotbar.querySelectorAll('[data-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          FG.audio.click();
          const idx = Number(btn.getAttribute('data-slot'));
          // Clicking seed slot while already selected cycles owned seeds!
          if (idx === 3 && s.selectedSlot === 3) {
            this.cycleSeed();
          } else {
            s.selectedSlot = idx;
          }
          this.refreshHud();
        });
      });

      // Notify dot on journal if pending summary or goals exist
      const hasAnyGoalLeft = GOALS.some((g) => !s.goalsDone[g.id]);
      this.$('journal-dot').hidden = !hasAnyGoalLeft || Object.keys(s.goalsDone).length > 0;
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
      if (!text || this.hasOpenDialog() || this.app.onTitleScreen) {
        el.hidden = true;
      } else {
        el.hidden = false;
        el.textContent = `[空格/左键] ${text}`;
      }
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
              <div class="item-desc">${c.desc} 售价 ${c.sellPrice}G</div>
            </div>
            <button type="button" class="wood-btn small-btn ${s.gold < c.seedPrice ? 'unaffordable' : ''}" data-buy-seed="${c.id}">${c.seedPrice}G</button>
          </div>
        `).join('')}</div>`;
        body.querySelectorAll('[data-buy-seed]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-buy-seed');
            const c = CROPS[id];
            if (s.gold < c.seedPrice) {
              FG.audio.error();
              return this.toast('金币不够啦，先卖点收获物吧！');
            }
            s.gold -= c.seedPrice;
            s.seeds[id] = (s.seeds[id] || 0) + 1;
            s.activeSeed = id;
            s.selectedSlot = 3;
            FG.audio.coin();
            this.renderShop();
            this.refreshHud();
          });
        });
      } else if (this.shopTab === 'animals') {
        const chCount = s.animals.filter((a) => a.kind === 'chicken').length;
        const chCap = FG.world.animalCap(s, 'chicken');
        const cwCount = s.animals.filter((a) => a.kind === 'cow').length;
        const cwCap = FG.world.animalCap(s, 'cow');
        body.innerHTML = `
          <div class="card-grid">
            <div class="item-card">
              <div class="item-icon-box">${this.iconImg('chicken_cream')}</div>
              <div class="item-meta">
                <div class="item-title">领养小鸡 <span class="badge">${chCount}/${chCap}</span></div>
                <div class="item-desc">3天长大，每天下暖暖鸡蛋（高亲密产金蛋！）。随机毛色：奶油白/浅杏黄/焦糖棕。</div>
              </div>
              <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 120 ? 'unaffordable' : ''}" data-adopt="chicken">120G</button>
            </div>
            <div class="item-card">
              <div class="item-icon-box">${this.iconImg('cow_holstein')}</div>
              <div class="item-meta">
                <div class="item-title">领养小牛 <span class="badge">${cwCount}/${cwCap}</span></div>
                <div class="item-desc">4天长大，每天可亲手挤鲜奶！随机毛色含稀有「草莓粉奶」彩蛋。</div>
              </div>
              <button type="button" class="wood-btn small-btn primary-btn ${s.gold < 380 ? 'unaffordable' : ''}" data-adopt="cow">380G</button>
            </div>
          </div>
          <div class="empty-note">小提示：在牧场放牧吃鲜草比室内干草更开心，还能省饲料钱！</div>
        `;
        body.querySelectorAll('[data-adopt]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const kind = btn.getAttribute('data-adopt');
            const res = FG.world.adoptAnimal(s, kind);
            if (!res.ok) {
              FG.audio.error();
              return this.toast(res.msg);
            }
            FG.audio.goal();
            this.toast(res.msg);
            const unlocked = FG.world.checkGoals(s);
            unlocked.forEach((g) => this.toast(`🎉 达成目标「${g.title}」+${g.reward}G！`));
            this.renderShop();
            this.refreshHud();
          });
        });
      } else if (this.shopTab === 'supplies') {
        body.innerHTML = `<div class="card-grid">${SHOP_SUPPLIES.map((item) => {
          const owned = (item.id === 'copper_can' && s.upgrades.copperCan)
            || (item.id === 'coop_upgrade' && s.upgrades.coopLevel >= 2)
            || (item.id === 'barn_upgrade' && s.upgrades.barnLevel >= 2);
          return `
            <div class="item-card ${owned ? 'done' : ''}">
              <div class="item-icon-box">${this.iconImg(item.icon)}</div>
              <div class="item-meta">
                <div class="item-title">${item.name} ${owned ? '<span class="badge green">已拥有</span>' : ''}</div>
                <div class="item-desc">${item.desc}</div>
              </div>
              <button type="button" class="wood-btn small-btn ${!owned && s.gold < item.price ? 'unaffordable' : ''}" data-buy-sup="${item.id}" ${owned ? 'disabled' : ''}>${owned ? '已升级' : `${item.price}G`}</button>
            </div>
          `;
        }).join('')}</div>`;
        body.querySelectorAll('[data-buy-sup]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-buy-sup');
            const def = SHOP_SUPPLIES.find((x) => x.id === id);
            if (!def || s.gold < def.price) {
              FG.audio.error();
              return this.toast('金币不足！');
            }
            s.gold -= def.price;
            if (id === 'hay_pack') s.hay += 5;
            if (id === 'fert_pack') FG.world.addBagItem(s, 'fertilizer', 0, 3);
            if (id === 'copper_can') { s.upgrades.copperCan = true; s.maxWater = 32; s.waterLevel = 32; }
            if (id === 'coop_upgrade') s.upgrades.coopLevel = 2;
            if (id === 'barn_upgrade') s.upgrades.barnLevel = 2;
            FG.audio.coin();
            this.toast(`购买成功：${def.name}`);
            this.renderShop();
            this.refreshHud();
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
            const id = btn.getAttribute('data-buy-decor');
            const def = SHOP_DECORS.find((x) => x.id === id);
            if (!def || s.gold < def.price) {
              FG.audio.error();
              return this.toast('金币不足！');
            }
            s.gold -= def.price;
            FG.world.placeDecor(s, id);
            FG.audio.coin();
            this.toast(`已把「${def.name}」摆进牧场！`);
            this.renderShop();
            this.refreshHud();
          });
        });
      }
    }

    // ---- ANIMALS ROSTER ----
    openAnimals() {
      const s = this.app.state;
      const body = this.$('animals-body');
      const chCount = s.animals.filter((a) => a.kind === 'chicken').length;
      const cwCount = s.animals.filter((a) => a.kind === 'cow').length;
      body.innerHTML = `
        <div class="summary-line">
          <span>鸡舍：<strong>${chCount} / ${FG.world.animalCap(s, 'chicken')}</strong></span>
          <span>牛棚：<strong>${cwCount} / ${FG.world.animalCap(s, 'cow')}</strong></span>
          <span>干草：<strong>${s.hay} 份</strong></span>
        </div>
        <div class="card-grid">
          ${s.animals.map((a) => {
            const def = ANIMALS[a.kind];
            const vLabel = def.variants.find((v) => v.id === a.variant)?.label || '';
            const hearts = Math.min(5, Math.floor(a.friendship / 20));
            const iconKey = a.kind === 'chicken' ? `chicken_${a.variant}` : `cow_${a.variant}`;
            const stageText = a.stage === 'baby' ? `幼崽 (${a.ageDays}/${def.growDays}天)` : '成年';
            return `
              <div class="item-card">
                <div class="item-icon-box">${this.iconImg(iconKey)}</div>
                <div class="item-meta">
                  <div class="item-title">${a.name} <span class="badge">${vLabel}</span><span class="badge blue">${stageText}</span></div>
                  <div class="hearts-row">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)} <span style="color:#7b5a45;font-size:11px;">心情 ${a.mood}</span></div>
                  <div class="item-desc">
                    ${a.fedToday ? '✅ 已吃饱' : '🍚 饿肚子中'} · ${a.pettedToday ? '💕 已抚摸' : '👋 待抚摸'}
                    ${a.productReady ? ' · <strong>🥛 可挤奶</strong>' : ''}
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      const d = this.$('modal-animals');
      if (!d.open) d.showModal();
    }

    // ---- JOURNAL / BAG / SETTINGS ----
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

      if (this.journalTab === 'goals') {
        body.innerHTML = `<div class="card-grid">${GOALS.map((g) => {
          const done = !!s.goalsDone[g.id];
          return `
            <div class="item-card ${done ? 'done' : ''}">
              <div class="item-icon-box" style="font-size:20px;">${done ? '🌟' : '📋'}</div>
              <div class="item-meta">
                <div class="item-title">${g.title} ${done ? '<span class="badge green">已达成</span>' : `<span class="badge">奖励 ${g.reward}G</span>`}</div>
                <div class="item-desc">${g.desc}</div>
              </div>
            </div>
          `;
        }).join('')}</div>`;
      } else if (this.journalTab === 'bag') {
        if (s.bag.length === 0) {
          body.innerHTML = `<div class="empty-note">背包还是空空的，去田里收获萝卜或去捡鸡蛋吧！</div>`;
        } else {
          body.innerHTML = `<div class="card-grid">${s.bag.map((row) => {
            const item = ITEMS[row.id];
            if (!item) return '';
            const price = Math.round(item.sellPrice * QUALITY_MULT[row.quality || 0]);
            return `
              <div class="item-card">
                <div class="item-icon-box">${this.iconImg(row.id)}</div>
                <div class="item-meta">
                  <div class="item-title">${item.name} ${QUALITY_LABEL[row.quality || 0]} <span class="badge green">×${row.count}</span></div>
                  <div class="item-desc">单价 ${price}G · ${item.edibleEnergy ? `吃掉恢复 ${item.edibleEnergy} 体力` : item.desc}</div>
                </div>
                ${item.edibleEnergy ? `<button type="button" class="wood-btn small-btn" data-eat="${row.id}|${row.quality}">吃掉</button>` : ''}
              </div>
            `;
          }).join('')}</div>`;
          body.querySelectorAll('[data-eat]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const [id, qStr] = btn.getAttribute('data-eat').split('|');
              const q = Number(qStr);
              const item = ITEMS[id];
              if (!FG.world.removeBagItem(s, id, q, 1)) return;
              s.stamina = Math.min(s.maxStamina, s.stamina + item.edibleEnergy);
              FG.audio.harvest();
              this.toast(`吃了${item.name}，恢复 ${item.edibleEnergy} 体力！`);
              this.renderJournal();
              this.refreshHud();
            });
          });
        }
      } else {
        body.innerHTML = `
          <div class="settings-row">
            <div>
              <strong>快速休息到明天</strong>
              <div class="item-desc">不想走路回农舍时，也可以直接在这里睡觉结算。</div>
            </div>
            <button type="button" class="wood-btn small-btn primary-btn" id="btn-sleep-now">去睡觉</button>
          </div>
          <div class="settings-row">
            <div>
              <strong>操作小提示</strong>
              <div class="item-desc">WASD/方向键移动 · 空格/E 或鼠标左键自动判断互动（采收/挤奶/抚摸/捡蛋/进屋/开店）· 数字 1–7 切工具栏。</div>
            </div>
          </div>
          <div class="settings-row">
            <div>
              <strong>重新开始新牧场</strong>
              <div class="item-desc">会清空当前浏览器本地存档并重置为第 1 天。</div>
            </div>
            <button type="button" class="wood-btn small-btn" id="btn-reset-save">重置存档</button>
          </div>
        `;
        this.$('btn-sleep-now')?.addEventListener('click', () => {
          this.$('modal-journal').close();
          this.triggerSleep();
        });
        this.$('btn-reset-save')?.addEventListener('click', () => {
          FG.world.clearSave();
          this.$('modal-journal').close();
          this.app.startNewGame();
          this.toast('已开启全新的晴风小牧场！');
        });
      }
    }

    // ---- SHIPPING BOX ----
    openShipping() {
      this.renderShipping();
      const d = this.$('modal-shipping');
      if (!d.open) d.showModal();
    }

    renderShipping() {
      const s = this.app.state;
      const body = this.$('shipping-body');
      const totalPending = s.shippingBox.reduce((sum, r) => {
        const it = ITEMS[r.id];
        return sum + (it ? Math.round(it.sellPrice * QUALITY_MULT[r.quality || 0]) * r.count : 0);
      }, 0);

      let html = `
        <div class="summary-total">
          <span>箱中待结算（次日清晨到账）</span>
          <span>${totalPending}G</span>
        </div>
      `;

      if (s.shippingBox.length > 0) {
        html += `<div class="settings-row">
          <div>
            <strong>最近投递：</strong>
            ${s.shippingBox.map((r) => `${ITEMS[r.id].name}${QUALITY_LABEL[r.quality]}×${r.count}`).join('、')}
          </div>
          <button type="button" class="wood-btn small-btn" id="btn-undo-ship">撤销最后一件</button>
        </div>`;
      }

      if (s.bag.length === 0) {
        html += `<div class="empty-note">背包里没有可以出货的农产品哦。</div>`;
      } else {
        html += `<div class="card-grid">${s.bag.map((row) => {
          const item = ITEMS[row.id];
          if (!item) return '';
          const unit = Math.round(item.sellPrice * QUALITY_MULT[row.quality || 0]);
          return `
            <div class="item-card">
              <div class="item-icon-box">${this.iconImg(row.id)}</div>
              <div class="item-meta">
                <div class="item-title">${item.name} ${QUALITY_LABEL[row.quality]} <span class="badge green">×${row.count}</span></div>
                <div class="item-desc">${QUALITY_NAME[row.quality || 0]} · 单价 ${unit}G</div>
              </div>
              <button type="button" class="wood-btn small-btn primary-btn" data-ship="${row.id}|${row.quality}">放进箱子</button>
            </div>
          `;
        }).join('')}</div>`;
      }

      body.innerHTML = html;

      this.$('btn-undo-ship')?.addEventListener('click', () => {
        const last = s.shippingBox.pop();
        if (last) {
          FG.world.addBagItem(s, last.id, last.quality, last.count);
          FG.audio.click();
          this.renderShipping();
          this.refreshHud();
        }
      });

      body.querySelectorAll('[data-ship]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [id, qStr] = btn.getAttribute('data-ship').split('|');
          const q = Number(qStr);
          if (!FG.world.removeBagItem(s, id, q, 1)) return;
          const prev = s.shippingBox.find((x) => x.id === id && x.quality === q);
          if (prev) prev.count += 1;
          else s.shippingBox.push({ id, quality: q, count: 1 });
          FG.audio.plant();
          this.renderShipping();
          this.refreshHud();
        });
      });
    }

    // ---- SLEEP & MORNING SUMMARY ----
    triggerSleep() {
      if (this.app.sleeping) return;
      this.app.sleeping = true;
      FG.audio.sleep();
      const veil = this.$('day-veil');
      const nextDay = this.app.state.day + 1;
      this.$('veil-day-label').textContent = `第 ${nextDay} 天`;
      this.$('veil-sub-label').textContent = '晚风轻轻吹，小鸡小牛都在做美梦…';
      veil.hidden = false;
      requestAnimationFrame(() => veil.classList.add('visible'));

      setTimeout(() => {
        const summary = FG.world.performDayTick(this.app.state);
        this.refreshHud();
        const wText = WEATHERS[summary.weatherToday]?.name || '晴朗';
        this.$('veil-sub-label').textContent = `今天是${wText}的清晨！`;

        setTimeout(() => {
          veil.classList.remove('visible');
          setTimeout(() => {
            veil.hidden = true;
            this.app.sleeping = false;
            this.showSummary(summary);
          }, 420);
        }, 700);
      }, 650);
    }

    showSummary(summary) {
      const body = this.$('summary-body');
      const lines = [];
      lines.push(`<div class="summary-line"><span>今日天气</span><strong>${WEATHERS[summary.weatherToday]?.name || '晴朗'}${summary.weatherToday === 'rain' ? '（自动浇水啦！）' : ''}</strong></div>`);
      if (summary.grownCount > 0) {
        lines.push(`<div class="summary-line"><span>昨晚成长的作物</span><strong>${summary.grownCount} 株</strong></div>`);
      }
      if (summary.grownAnimals.length > 0) {
        lines.push(`<div class="summary-line"><span>长大成年的伙伴</span><strong>${summary.grownAnimals.join('、')} 🎉</strong></div>`);
      }
      if (summary.eggsSpawned > 0) {
        lines.push(`<div class="summary-line"><span>鸡舍新下的鸡蛋</span><strong>${summary.eggsSpawned} 颗</strong></div>`);
      }
      if (summary.fertDropped > 0) {
        lines.push(`<div class="summary-line"><span>牧场新掉落有机肥</span><strong>${summary.fertDropped} 份</strong></div>`);
      }
      for (const s of summary.shippedLines) {
        lines.push(`<div class="summary-line"><span>${s.name}${QUALITY_LABEL[s.quality]} ×${s.count}</span><strong>+${s.sum}G</strong></div>`);
      }
      lines.push(`<div class="summary-total"><span>昨日出货总收入</span><span>+${summary.shippedTotal}G</span></div>`);
      if (summary.giftMsg) {
        lines.push(`<div class="empty-note">${summary.giftMsg}</div>`);
      }
      if (summary.goalsUnlocked.length > 0) {
        lines.push(`<div class="empty-note">🎉 新达成手账目标：${summary.goalsUnlocked.join('、')}</div>`);
      }
      body.innerHTML = lines.join('');
      const d = this.$('modal-summary');
      if (!d.open) d.showModal();
    }
  }

  FG.GameUI = GameUI;
})();
