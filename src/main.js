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
      this.paused = false;
      this.sleeping = false;
      this.timeSpeed = 1;
      this.input = { up: false, down: false, left: false, right: false };
      this.lastTs = performance.now();

      this.initTitle();
      this.bindEvents();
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
        FG.audio.ensure();
        FG.audio.coin();
        this.startNewGame();
      });
      btnContinue.addEventListener('click', () => {
        FG.audio.ensure();
        FG.audio.coin();
        const s = FG.world.loadGame();
        if (s) this.state = s;
        this.enterGame();
      });
    }

    startNewGame() {
      this.state = FG.world.createInitialState();
      this.particles = new FG.entities.ParticleSystem();
      FG.world.saveGame(this.state);
      this.enterGame();
    }

    enterGame() {
      this.onTitleScreen = false;
      document.getElementById('title-overlay').hidden = true;
      this.ui.showHud(true);
      this.ui.toast('早安！先去摸摸小鸡团子、浇浇地吧 ☀');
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
          FG.entities.executeAction(this.state, this.particles, this.ui);
        } else if (k >= '1' && k <= '7') {
          const idx = Number(k) - 1;
          if (idx === 3 && this.state.selectedSlot === 3) this.ui.cycleSeed();
          else this.state.selectedSlot = idx;
          FG.audio.click();
          this.ui.refreshHud();
        } else if (k === 'b') {
          this.ui.openShop();
        } else if (k === 'p') {
          this.ui.openAnimals();
        } else if (k === 'j') {
          this.ui.openJournal();
        }
      });

      window.addEventListener('keyup', (e) => setKey(e, false));

      this.canvas.addEventListener('mousemove', (e) => {
        if (this.onTitleScreen) return;
        this.renderer.hoverTile = this.renderer.screenToTile(e.clientX, e.clientY);
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || this.onTitleScreen || this.sleeping || this.ui.hasOpenDialog()) return;
        FG.audio.ensure();
        const tile = this.renderer.screenToTile(e.clientX, e.clientY);
        const wx = (tile.x + 0.5) * FG.CONST.TILE;
        const wy = (tile.y + 0.5) * FG.CONST.TILE;
        const dist = Math.hypot(wx - this.state.player.x, wy - this.state.player.y);
        if (dist <= 44) {
          // Face clicked tile & act immediately!
          const dx = wx - this.state.player.x;
          const dy = wy - this.state.player.y;
          if (Math.abs(dx) > Math.abs(dy)) this.state.player.dir = dx > 0 ? 3 : 2;
          else this.state.player.dir = dy > 0 ? 0 : 1;
          FG.entities.executeAction(this.state, this.particles, this.ui, tile.x, tile.y);
        } else {
          // Walk smoothly there and act upon arrival!
          this.state.player.targetTile = { x: tile.x, y: tile.y };
          this.state.player.pendingClick = { x: tile.x, y: tile.y };
        }
      });

      this.canvas.addEventListener('wheel', (e) => {
        if (this.onTitleScreen || this.ui.hasOpenDialog()) return;
        const slots = FG.entities.getHotbarSlots(this.state);
        const dir = e.deltaY > 0 ? 1 : -1;
        this.state.selectedSlot = (this.state.selectedSlot + dir + slots.length) % slots.length;
        this.ui.refreshHud();
      }, { passive: true });
    }

    loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      if (!this.onTitleScreen && !this.sleeping && !this.paused && !this.ui.hasOpenDialog()) {
        // Gentle clock: 10 game mins = 1.8 real sec at 1x
        const prevMin = Math.floor(this.state.minuteOfDay / 10);
        this.state.minuteOfDay = Math.min(23 * 60 + 50, this.state.minuteOfDay + dt * (10 / 1.8) * this.timeSpeed);
        if (Math.floor(this.state.minuteOfDay / 10) !== prevMin) {
          this.ui.refreshHud();
          if (Math.floor(this.state.minuteOfDay) === 20 * 60) {
            this.ui.toast('月亮升起来啦，小动物们回棚睡觉咯，记得回农舍休息。');
          }
        }
        FG.entities.updatePlayer(dt, this.state, this.input, this.particles, this.ui);
      }

      // Keep living world breathing even on title screen!
      FG.entities.updateAnimals(dt, this.state, this.particles);
      this.particles.update(dt, this.state);

      if (!this.onTitleScreen && !this.sleeping && !this.ui.hasOpenDialog()) {
        const hover = this.renderer.hoverTile;
        const act = FG.entities.getContextAction(
          this.state,
          this.particles,
          hover && Math.hypot((hover.x + 0.5) * 16 - this.state.player.x, (hover.y + 0.5) * 16 - this.state.player.y) <= 44 ? hover.x : undefined,
          hover && Math.hypot((hover.x + 0.5) * 16 - this.state.player.x, (hover.y + 0.5) * 16 - this.state.player.y) <= 44 ? hover.y : undefined,
        );
        this.ui.updateContextHint(act ? act.label : '');
      } else {
        this.ui.updateContextHint('');
      }

      this.renderer.render(dt, this.state, this.particles, this.onTitleScreen);
      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    FG.app = new FarmApp();
  });
})();
