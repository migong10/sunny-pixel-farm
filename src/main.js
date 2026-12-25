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
      };
      const end = () => {
        active = false;
        knob.style.transform = 'translate(0,0)';
        this.input.left = this.input.right = this.input.up = this.input.down = false;
      };
      joy.addEventListener('pointerdown', (e) => { active = true; joy.setPointerCapture(e.pointerId); update(e); });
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
          return;
        }
        setKey(e, true);
        const k = e.key.toLowerCase();
        if (e.key === ' ' || k === 'e') {
          e.preventDefault();
          if (!this.layoutMode) FG.entities.executeAction(this.state, this.particles, this.ui);
        } else if (k >= '1' && k <= '9') {
          const idx = Number(k) - 1;
          if (idx === 3 && this.state.selectedSlot === 3) this.ui.cycleSeed();
          else this.state.selectedSlot = idx;
          FG.audio.click(); this.ui.refreshHud(true);
        } else if (k === 'r') FG.entities.ringBell(this.state, this.particles, this.ui);
        else if (k === 'f') this.ui.toggleLayoutMode();
        else if (k === 'o') this.ui.openOrdersSafe();
        else if (k === 'c') this.ui.openCraft();
        else if (k === 'b') this.ui.openShopSafe();
        else if (k === 'p') this.ui.openAnimals();
        else if (k === 'j') this.ui.openJournal();
      });

      window.addEventListener('keyup', (e) => setKey(e, false));

      this.canvas.addEventListener('mousemove', (e) => {
        if (this.onTitleScreen) return;
        this.renderer.hoverTile = this.renderer.screenToTile(e.clientX, e.clientY);
      });

      // Touch & Mouse click-to-walk-and-act!
      this.canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (this.onTitleScreen || this.sleeping || this.ui.hasOpenDialog()) return;
        FG.audio.ensure();
        const tile = this.renderer.screenToTile(e.clientX, e.clientY);
        if (this.layoutMode) { this.ui.handleLayoutClick(tile.x, tile.y); return; }

        const wx = (tile.x + 0.5) * FG.CONST.TILE;
        const wy = (tile.y + 0.5) * FG.CONST.TILE;
        const dist = Math.hypot(wx - this.state.player.x, wy - this.state.player.y);
        const sx = Math.floor(this.state.player.x / FG.CONST.TILE);
        const sy = Math.floor(this.state.player.y / FG.CONST.TILE);
        if (dist <= 38) {
          const dx = wx - this.state.player.x; const dy = wy - this.state.player.y;
          this.state.player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
          const did = FG.entities.executeAction(this.state, this.particles, this.ui, tile.x, tile.y);
          if (!did) {
            this.state.player.path = FG.world.findPath(this.state, sx, sy, tile.x, tile.y, false, true);
            this.state.player.pendingClick = null;
          }
        } else {
          this.state.player.path = FG.world.findPath(this.state, sx, sy, tile.x, tile.y, false, true);
          this.state.player.pendingClick = { x: tile.x, y: tile.y };
        }
      });

      this.canvas.addEventListener('wheel', (e) => {
        if (this.onTitleScreen || this.ui.hasOpenDialog() || this.layoutMode) return;
        const slots = FG.entities.getHotbarSlots(this.state);
        this.state.selectedSlot = (this.state.selectedSlot + (e.deltaY > 0 ? 1 : -1) + slots.length) % slots.length;
        this.ui.refreshHud(true);
      }, { passive: true });
    }

    loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      const uiPaused = this.ui.hasOpenDialog() || this.layoutMode;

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
        }
        // Workshops continue smoothly unless inside prologue
        if (document.getElementById('prologue-overlay').hidden) {
          FG.entities.updateStations(dt, this.state, this.particles, this.ui);
        }
        this.uiSyncTimer += dt;
        if (this.uiSyncTimer >= 0.9) { this.uiSyncTimer = 0; this.ui.refreshHud(false); }
      }

      FG.entities.updateAnimals(dt, this.state, this.particles);
      this.particles.update(dt, this.state);

      if (!this.onTitleScreen && !this.sleeping && !uiPaused) {
        const hover = this.renderer.hoverTile;
        const closeHover = hover && Math.hypot((hover.x + 0.5) * 16 - this.state.player.x, (hover.y + 0.5) * 16 - this.state.player.y) <= 44;
        const act = FG.entities.getContextAction(
          this.state, this.particles,
          closeHover ? hover.x : undefined,
          closeHover ? hover.y : undefined,
        );
        this.ui.updateContextHint(act);
      } else {
        this.ui.updateContextHint(null);
      }

      this.renderer.render(dt, this.state, this.particles, this);
      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    FG.app = new FarmApp();
  });
})();
