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
      this.sleeping = false;
      this.input = { up: false, down: false, left: false, right: false };
      this.lastTs = performance.now();
      this.uiSyncTimer = 0;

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
        FG.audio.ensure(); FG.audio.coin(); this.startNewGame();
      });
      btnContinue.addEventListener('click', () => {
        FG.audio.ensure(); FG.audio.coin();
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
      this.ui.toast('早安！试着收熟萝卜、点 R 摇铃召唤小鸡，或去工坊烤面包吧～');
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
        } else if (k >= '1' && k <= '8') {
          const idx = Number(k) - 1;
          if (idx === 3 && this.state.selectedSlot === 3) this.ui.cycleSeed();
          else this.state.selectedSlot = idx;
          FG.audio.click();
          this.ui.refreshHud();
        } else if (k === 'r') {
          FG.entities.ringBell(this.state, this.particles, this.ui);
        } else if (k === 'o') this.ui.openOrders();
        else if (k === 'c') this.ui.openCraft();
        else if (k === 'b') this.ui.openShop();
        else if (k === 'p') this.ui.openAnimals();
        else if (k === 'j') this.ui.openJournal();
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
          const dx = wx - this.state.player.x;
          const dy = wy - this.state.player.y;
          this.state.player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 3 : 2) : (dy > 0 ? 0 : 1);
          FG.entities.executeAction(this.state, this.particles, this.ui, tile.x, tile.y);
        } else {
          this.state.player.targetTile = { x: tile.x, y: tile.y };
          this.state.player.pendingClick = { x: tile.x, y: tile.y };
        }
      });

      this.canvas.addEventListener('wheel', (e) => {
        if (this.onTitleScreen || this.ui.hasOpenDialog()) return;
        const slots = FG.entities.getHotbarSlots(this.state);
        this.state.selectedSlot = (this.state.selectedSlot + (e.deltaY > 0 ? 1 : -1) + slots.length) % slots.length;
        this.ui.refreshHud();
      }, { passive: true });
    }

    loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      if (!this.onTitleScreen && !this.sleeping) {
        const prevMin = Math.floor(this.state.minuteOfDay / 10);
        this.state.minuteOfDay = Math.min(23 * 60 + 50, this.state.minuteOfDay + dt * (10 / 2.2));
        // Real-time workshops continue cooking smoothly even while checking menus!
        FG.entities.updateStations(dt, this.state, this.particles, this.ui);
        if (!this.ui.hasOpenDialog()) {
          FG.entities.updatePlayer(dt, this.state, this.input, this.particles, this.ui);
        }
        this.uiSyncTimer += dt;
        if (Math.floor(this.state.minuteOfDay / 10) !== prevMin || this.uiSyncTimer >= 0.9) {
          this.uiSyncTimer = 0;
          this.ui.refreshHud();
        }
      }

      FG.entities.updateAnimals(dt, this.state, this.particles);
      this.particles.update(dt, this.state);

      if (!this.onTitleScreen && !this.sleeping && !this.ui.hasOpenDialog()) {
        const hover = this.renderer.hoverTile;
        const closeHover = hover && Math.hypot((hover.x + 0.5) * 16 - this.state.player.x, (hover.y + 0.5) * 16 - this.state.player.y) <= 44;
        const act = FG.entities.getContextAction(
          this.state, this.particles,
          closeHover ? hover.x : undefined,
          closeHover ? hover.y : undefined,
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
