(() => {
  const FG = (window.FarmGame = window.FarmGame || {});

  class FarmApp {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      FG.buildSprites();
      this.state = FG.world.createInitialState();
      this.particles = new FG.entities.ParticleSystem();
      this.renderer = new FG.Renderer(this.canvas);
      this.ui = new FG.GameUI(this);
      this.onTitleScreen = true;
      this.layoutMode = false;
      this.layoutTool = 'pickup';
      this.sleeping = false;
      this.isTouch = false;
      this.lockedTarget = null;
      this.walkMarker = null;
      this.holdAction = { active: false, source: null, kind: null, label: null, timer: 0 };
      this.input = { up: false, down: false, left: false, right: false };
      this.lastTs = performance.now();
      this.uiSyncTimer = 0;

      this.initTitle();
      this.bindEvents();
      this.bindJoystick();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    initTitle() {
      const saved = FG.world.loadGame();
      const btnContinue = document.getElementById('btn-continue-game');
      const btnStart = document.getElementById('btn-start-game');
      if (saved) {
        btnContinue.hidden = false;
        btnContinue.textContent = `继续第 ${saved.day} 天`;
        btnStart.textContent = '重新开始';
      }
      btnStart.addEventListener('click', () => {
        FG.audio.ensure(); FG.audio.click(); this.startNewGame();
      });
      btnContinue.addEventListener('click', () => {
        FG.audio.ensure(); FG.audio.coin();
        const s = FG.world.loadGame();
        if (s) this.state = s;
        this.enterGame(true);
      });
    }

    startNewGame() {
      this.state = FG.world.createInitialState();
      this.particles = new FG.entities.ParticleSystem();
      this.lockedTarget = null;
      this.stopHoldAction();
      FG.world.saveGame(this.state);
      this.onTitleScreen = false;
      document.getElementById('title-overlay').hidden = true;
      this.ui.startPrologue();
    }

    enterGame(isContinue) {
      this.onTitleScreen = false;
      document.getElementById('title-overlay').hidden = true;
      this.ui.showHud(true);
      if (isContinue && this.state._offlineBonus) {
        const ob = this.state._offlineBonus;
        delete this.state._offlineBonus;
        this.ui.toast(`离开 ${ob.elapsedMin} 分钟期间：完成料理 ${ob.finishedCrafts} 份${ob.hayGift ? ` · 干草+${ob.hayGift}` : ''}！`);
      } else {
        this.ui.toast(`欢迎回到晴风小牧场（第 ${this.state.day} 天）`);
      }
    }

    startHoldAction(source) {
      if (this.onTitleScreen || this.sleeping || this.layoutMode || this.ui.hasOpenDialog()) return;
      const act = this.lockedTarget || FG.entities.getLockedTarget(this.state, this.renderer.hoverTile, this.isTouch);
      if (!act) return;
      const ok = FG.entities.executeAction(this.state, this.particles, this.ui, act);
      if (ok && act.repeatable) {
        this.holdAction = { active: true, source, kind: act.kind, label: act.label, timer: 0.38 };
      } else {
        this.stopHoldAction();
      }
    }

    stopHoldAction() {
      this.holdAction.active = false;
      this.holdAction.source = null;
      this.holdAction.kind = null;
      this.holdAction.label = null;
      this.holdAction.timer = 0;
    }

    bindJoystick() {
      const joy = document.getElementById('virtual-joystick');
      const knob = document.getElementById('joystick-knob');
      let active = false;
      const update = (e) => {
        const rect = joy.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const maxR = rect.width * 0.36;
        const dist = Math.hypot(dx, dy);
        const rx = dist > maxR ? (dx / dist) * maxR : dx;
        const ry = dist > maxR ? (dy / dist) * maxR : dy;
        knob.style.transform = `translate(${rx}px, ${ry}px)`;
        this.input.left = rx < -10;
        this.input.right = rx > 10;
        this.input.up = ry < -10;
        this.input.down = ry > 10;
        if (this.input.left || this.input.right || this.input.up || this.input.down) {
          this.stopHoldAction();
          this.state.player.pendingIntent = null;
          this.state.player.path = [];
        }
      };
      const end = () => {
        active = false;
        knob.style.transform = 'translate(0,0)';
        this.input.left = this.input.right = this.input.up = this.input.down = false;
      };
      joy.addEventListener('pointerdown', (e) => { this.isTouch = true; active = true; joy.setPointerCapture(e.pointerId); update(e); });
      joy.addEventListener('pointermove', (e) => { if (active) update(e); });
      joy.addEventListener('pointerup', end);
      joy.addEventListener('pointercancel', end);
    }

    bindEvents() {
      window.addEventListener('resize', () => this.renderer.resize());

      const setKey = (e, down) => {
        const k = e.key.toLowerCase();
        if (k === 'w' || e.key === 'ArrowUp') this.input.up = down;
        if (k === 's' || e.key === 'ArrowDown') this.input.down = down;
        if (k === 'a' || e.key === 'ArrowLeft') this.input.left = down;
        if (k === 'd' || e.key === 'ArrowRight') this.input.right = down;
      };

      window.addEventListener('keydown', (e) => {
        if (this.onTitleScreen || this.sleeping || this.ui.hasOpenDialog()) {
          this.input.up = this.input.down = this.input.left = this.input.right = false;
          this.stopHoldAction();
          return;
        }
        const k = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
          this.isTouch = false;
          this.stopHoldAction();
          this.state.player.pendingIntent = null;
          this.state.player.path = [];
          setKey(e, true);
          return;
        }
        if (e.key === ' ' || k === 'e') {
          e.preventDefault();
          if (!this.layoutMode && !e.repeat) this.startHoldAction('key');
        } else if (k === '0' || k === '`') {
          this.ui.toggleHandMode();
        } else if (k >= '1' && k <= '9') {
          const idx = Number(k) - 1;
          if (idx === 3 && this.state.selectedSlot === 3) this.ui.cycleSeed();
          else { this.state.selectedSlot = idx; this.state.lastToolSlot = idx; }
          FG.audio.click(); this.ui.refreshHud(true);
        } else if (k === 'r') FG.entities.ringBell(this.state, this.particles, this.ui);
        else if (k === 'f') this.ui.toggleLayoutMode();
        else if (k === 'o') this.ui.openOrdersSafe();
        else if (k === 'c') this.ui.openCraft();
        else if (k === 'b') this.ui.openShopSafe();
        else if (k === 'p') this.ui.openAnimals();
        else if (k === 'j') this.ui.openJournal();
      });

      window.addEventListener('keyup', (e) => {
        setKey(e, false);
        const k = e.key.toLowerCase();
        if ((e.key === ' ' || k === 'e') && this.holdAction.source === 'key') this.stopHoldAction();
      });

      window.addEventListener('blur', () => {
        this.input.up = this.input.down = this.input.left = this.input.right = false;
        this.stopHoldAction();
      });

      // Prevent browser context menu on game canvas so desktop right-click executes tools!
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      this.canvas.addEventListener('mousemove', (e) => {
        if (this.onTitleScreen) return;
        this.isTouch = false;
        this.renderer.hoverTile = this.renderer.screenToTile(e.clientX, e.clientY);
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.onTitleScreen || this.sleeping || this.ui.hasOpenDialog()) return;
        FG.audio.ensure();
        this.isTouch = e.pointerType === 'touch';
        this.stopHoldAction();

        const world = this.renderer.screenToWorld(e.clientX, e.clientY);
        const tile = { x: Math.floor(world.x / FG.CONST.TILE), y: Math.floor(world.y / FG.CONST.TILE) };
        this.renderer.hoverTile = tile;

        if (this.layoutMode) {
          if (e.button === 0 || e.pointerType === 'touch') this.ui.handleLayoutClick(tile.x, tile.y);
          return;
        }

        const p = this.state.player;
        const sx = Math.floor(p.x / FG.CONST.TILE);
        const sy = Math.floor(p.y / FG.CONST.TILE);
        const wx = (tile.x + 0.5) * FG.CONST.TILE;
        const wy = (tile.y + 0.5) * FG.CONST.TILE;
        const distTile = Math.hypot(wx - p.x, wy - p.y);

        // Desktop Right-Click = EXPLICIT tool / context action!
        if (e.button === 2 && e.pointerType === 'mouse') {
          if (distTile <= 52) {
            const act = FG.entities.buildActionForTile(this.state, tile.x, tile.y);
            if (act) {
              const dx = wx - p.x; const dy = wy - p.y;
              p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
              FG.entities.executeAction(this.state, this.particles, this.ui, act);
              return;
            }
          } else {
            this.ui.toast('先走近一点，再右键执行哦～');
          }
          return;
        }

        if (e.button !== 0 && e.pointerType === 'mouse') return;

        // Cancel ANY previous pending intent on every new tap/click!
        p.pendingIntent = null;
        p.pendingClick = null;

        const intent = FG.entities.classifyCanvasClick(this.state, world.x, world.y, tile.x, tile.y);
        this.walkMarker = { x: world.x, y: world.y, life: 0.55 };

        // Optional desktop-only legacy toggle (default OFF!)
        if (this.state.leftClickAutoTool && e.pointerType === 'mouse' && intent.type === 'walk' && distTile <= 46) {
          const act = FG.entities.buildActionForTile(this.state, tile.x, tile.y);
          if (act) {
            const dx = wx - p.x; const dy = wy - p.y;
            p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
            FG.entities.executeAction(this.state, this.particles, this.ui, act);
            return;
          }
        }

        // Exact immediate execution when already within reach for safe autoAct intents ONLY
        if (intent.autoAct) {
          if (intent.type === 'npc') {
            const npc = this.state.npcs?.[intent.npcId];
            if (npc && Math.hypot(npc.x - p.x, npc.y - p.y) <= 28) {
              p.path = [];
              const dx = npc.x - p.x; const dy = npc.y - p.y;
              p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
              this.ui.openNpcChat(intent.npcId);
              return;
            }
          } else if (intent.type === 'ground') {
            const item = this.state.groundItems.find((g) => g.uid === intent.groundUid);
            if (item && Math.hypot(item.x - p.x, item.y - p.y) <= 24) {
              p.path = [];
              const act = FG.entities.buildActionForTile(this.state, Math.floor(item.x / FG.CONST.TILE), Math.floor(item.y / FG.CONST.TILE), { type: 'ground', obj: item });
              if (act) FG.entities.executeAction(this.state, this.particles, this.ui, act);
              return;
            }
          } else if (intent.type === 'harvest') {
            if (distTile <= 32) {
              p.path = [];
              const dx = wx - p.x; const dy = wy - p.y;
              p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
              const act = FG.entities.buildActionForTile(this.state, tile.x, tile.y);
              if (act) FG.entities.executeAction(this.state, this.particles, this.ui, act);
              return;
            }
          } else if (intent.type === 'landmark') {
            const b = FG.CONST.BUILDINGS[intent.lmType === 'orders' ? 'orderBoard' : intent.lmType === 'market' ? 'marketCart' : intent.lmType];
            let dEdge = distTile;
            if (b) {
              const rx1 = b.x * FG.CONST.TILE; const ry1 = b.y * FG.CONST.TILE;
              const rx2 = (b.x + (b.w || 1)) * FG.CONST.TILE; const ry2 = (b.y + (b.h || 1)) * FG.CONST.TILE;
              dEdge = Math.hypot(p.x - Math.max(rx1, Math.min(p.x, rx2)), p.y - Math.max(ry1, Math.min(p.y, ry2)));
            }
            if (dEdge <= 30) {
              p.path = [];
              const dx = wx - p.x; const dy = wy - p.y;
              p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
              if (intent.lmType === 'windmill') { this.ui.openWindmill(); return; }
              const act = FG.entities.buildActionForTile(this.state, tile.x, tile.y);
              if (act && !act.consumes) FG.entities.executeAction(this.state, this.particles, this.ui, act);
              return;
            }
          }
          // Out of reach: pathfind & record cancellable single intent!
          p.path = FG.world.findPath(this.state, sx, sy, intent.tx, intent.ty, false, true);
          p.pendingIntent = { ...intent, lastGoalX: intent.tx, lastGoalY: intent.ty, repathTimer: 0.45 };
          return;
        }

        // Everything else (A-class, wild grass, soil, sprinkler, decor, animals, confirm-only B-class) = PURE WALK ONLY!
        p.path = FG.world.findPath(this.state, sx, sy, tile.x, tile.y, false, true);
        p.pendingIntent = { autoAct: false, type: 'walk', tx: tile.x, ty: tile.y };
      });

      this.canvas.addEventListener('wheel', (e) => {
        if (this.onTitleScreen || this.ui.hasOpenDialog() || this.layoutMode) return;
        const slots = FG.entities.getHotbarSlots(this.state);
        const cur = this.state.selectedSlot < 0 ? 0 : this.state.selectedSlot;
        const next = (cur + (e.deltaY > 0 ? 1 : -1) + slots.length) % slots.length;
        this.state.selectedSlot = next;
        this.state.lastToolSlot = next;
        this.ui.refreshHud(true);
      }, { passive: true });
    }

    loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      if (this.walkMarker) {
        this.walkMarker.life -= dt;
        if (this.walkMarker.life <= 0) this.walkMarker = null;
      }

      const uiPaused = this.ui.hasOpenDialog() || this.layoutMode;
      if (uiPaused && this.holdAction.active) this.stopHoldAction();

      if (!this.onTitleScreen && !this.sleeping) {
        if (!uiPaused) {
          // Gentle ~5 real minutes per day (10 game mins = 3.1 real sec!)
          const prevMin = Math.floor(this.state.minuteOfDay / 10);
          this.state.minuteOfDay = Math.min(23 * 60 + 50, this.state.minuteOfDay + dt * (10 / 3.1));
          if (Math.floor(this.state.minuteOfDay) === 22 * 60 && !this._warnedNight) {
            this._warnedNight = true;
            this.ui.toast('夜色温柔，点农舍或「明天」就可以睡个整觉啦～');
          }
          if (this.state.minuteOfDay < 10 * 60) this._warnedNight = false;

          FG.world.updateNpcSchedules(this.state, dt);
          FG.entities.updatePlayer(dt, this.state, this.input, this.particles, this.ui);
          if (Math.floor(this.state.minuteOfDay / 10) !== prevMin) this.ui.refreshHud(false);

          // Single unified locked target driving highlight box + context button + Space/E!
          this.lockedTarget = FG.entities.getLockedTarget(this.state, this.renderer.hoverTile, this.isTouch);
          this.ui.updateContextHint(this.lockedTarget);

          // Hold-to-repeat farm chores (stops if target gone, non-repeatable, dialog open, moving, or mood low!)
          if (this.holdAction.active) {
            this.holdAction.timer -= dt;
            if (this.holdAction.timer <= 0) {
              if ((this.state.mood ?? 70) <= 15) {
                this.ui.toast('心情有点低啦，去吃口热饭或歇一会儿再继续干活吧～');
                this.stopHoldAction();
              } else if (!this.lockedTarget || !this.lockedTarget.repeatable || (this.holdAction.kind === 'hoe' && this.lockedTarget.label !== this.holdAction.label)) {
                this.stopHoldAction();
              } else {
                const ok = FG.entities.executeAction(this.state, this.particles, this.ui, this.lockedTarget);
                if (!ok) this.stopHoldAction();
                else this.holdAction.timer = 0.38;
              }
            }
          }
        } else {
          this.lockedTarget = null;
          this.ui.updateContextHint(null);
        }

        // Workshops continue smoothly unless inside prologue
        if (document.getElementById('prologue-overlay').hidden) {
          FG.entities.updateStations(dt, this.state, this.particles, this.ui);
        }
        this.uiSyncTimer += dt;
        if (this.uiSyncTimer >= 0.9) { this.uiSyncTimer = 0; this.ui.refreshHud(false); }
      } else {
        this.lockedTarget = null;
        this.ui.updateContextHint(null);
      }

      FG.entities.updateAnimals(dt, this.state, this.particles);
      this.particles.update(dt, this.state);

      this.renderer.render(dt, this.state, this.particles, this);
      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    FG.app = new FarmApp();
  });
})();
