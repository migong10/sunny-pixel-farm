(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const { TILE, MAP_W, MAP_H, CROPS, STATIONS, BUILDINGS, SEASONS } = FG.CONST;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.camX = 0; this.camY = 0; this.scale = 3;
      this.viewW = 800; this.viewH = 600;
      this.time = 0; this.windmillAngle = 0;
      this.hoverTile = null;
      this.forestRing = this.buildForestRing();
      this.resize();
    }

    buildForestRing() {
      const trees = [];
      const bushes = [];
      const h = (x, y) => {
        let n = Math.floor(x * 13 + 7) * 374761393 + Math.floor(y * 17 + 11) * 668265263;
        n = (n ^ (n >> 13)) * 1274126177;
        return ((n ^ (n >> 16)) >>> 0) % 1000;
      };
      const addTree = (tx, ty, outer = false) => {
        const seed = h(tx, ty);
        const jx = ((seed % 70) - 35) / 100;
        const jy = (((seed >> 4) % 50) - 25) / 100;
        trees.push({
          x: tx + jx,
          y: ty + jy,
          s: seed % 2,
          outer,
        });
      };
      const addBush = (tx, ty) => {
        const seed = h(tx + 31, ty + 19);
        bushes.push({ x: tx, y: ty, berry: seed % 3 === 0 });
      };

      // Dense overlapping northern forest wall (leaves windmill sails clear at x=15..20!)
      for (const rowY of [-4.2, -2.7, -1.3]) {
        const stag = rowY === -2.7 ? 1.0 : 0;
        for (let x = -6 + stag; x <= MAP_W + 5; x += 2.15) {
          addTree(x, rowY, rowY <= -2.7);
        }
      }
      // Curved northern inner canopy flanks framing the clearing naturally
      for (let x = -1; x <= MAP_W - 1; x += 2.4) {
        const inWindmillGap = x >= 14.2 && x <= 20.5;
        const inBuildingBack = (x >= 2.2 && x <= 8.5) || (x >= 23 && x <= 37);
        if (!inWindmillGap && !inBuildingBack) addTree(x, -0.35, false);
        if (!inWindmillGap) addBush(x + 0.6, 0.8);
      }

      // Dense overlapping southern forest wall (frames wildflower picnic meadow!)
      for (const rowY of [MAP_H - 1.1, MAP_H + 0.3, MAP_H + 1.8, MAP_H + 3.2]) {
        const stag = rowY === MAP_H + 0.3 || rowY === MAP_H + 3.2 ? 1.05 : 0;
        for (let x = -6 + stag; x <= MAP_W + 5; x += 2.15) {
          // Gentle curved alcove around picnic meadow & southern path (x=6..23)
          if (rowY === MAP_H - 1.1 && x >= 5.5 && x <= 23.5) {
            if (Math.abs(x - 14.5) > 7.5) addBush(x + 0.5, MAP_H - 1.2);
            continue;
          }
          addTree(x, rowY, rowY >= MAP_H + 1.8);
        }
      }

      // Dense overlapping western forest wall (creek flows through overhanging canopy at y=20..24!)
      for (const colX of [-6.0, -4.3, -2.6, -1.1]) {
        const stag = colX === -4.3 || colX === -1.1 ? 0.95 : 0;
        for (let y = -2 + stag; y <= MAP_H + 2; y += 2.1) {
          // Keep tiny glimpse of river channel open directly under overhanging branches
          if (colX === -1.1 && y >= 20.3 && y <= 22.8) continue;
          addTree(colX, y, colX <= -4.3);
        }
      }
      // Curved western inner understory
      for (let y = 1.5; y <= MAP_H - 2; y += 2.5) {
        if (y >= 19.5 && y <= 23.8) continue;
        addBush(-0.2, y);
      }

      // Dense overlapping eastern forest wall (creek slips into eastern woods at y=20..24!)
      for (const colX of [MAP_W - 1.1, MAP_W + 0.5, MAP_W + 2.1, MAP_W + 3.8, MAP_W + 5.5]) {
        const stag = colX === MAP_W + 0.5 || colX === MAP_W + 3.8 ? 0.95 : 0;
        for (let y = -2 + stag; y <= MAP_H + 2; y += 2.1) {
          if (colX === MAP_W - 1.1 && y >= 20.2 && y <= 22.8) continue;
          if (colX === MAP_W - 1.1 && y >= 1 && y <= 8) continue; // breathing room behind barn
          addTree(colX, y, colX >= MAP_W + 2.1);
        }
      }
      // Curved eastern inner understory
      for (let y = 1.5; y <= MAP_H - 2; y += 2.5) {
        if (y >= 19.5 && y <= 23.8) continue;
        addBush(MAP_W - 0.5, y);
      }

      return { trees, bushes };
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = window.innerWidth; const cssH = window.innerHeight;
      this.canvas.width = Math.floor(cssW * dpr);
      this.canvas.height = Math.floor(cssH * dpr);
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
      this.dpr = dpr; this.cssW = cssW; this.cssH = cssH;
      const raw = Math.min(cssW / 480, cssH / 300);
      this.scale = Math.max(2, Math.min(4, Math.round(raw)));
      this.viewW = cssW / this.scale;
      this.viewH = cssH / this.scale;
    }

    screenToWorld(clientX, clientY) {
      return { x: clientX / this.scale + this.camX, y: clientY / this.scale + this.camY };
    }

    screenToTile(clientX, clientY) {
      const w = this.screenToWorld(clientX, clientY);
      return { x: Math.floor(w.x / TILE), y: Math.floor(w.y / TILE) };
    }

    updateCamera(dt, state, onTitleScreen) {
      const worldW = MAP_W * TILE; const worldH = MAP_H * TILE;
      let tx, ty;
      if (onTitleScreen) {
        tx = worldW * 0.48 + Math.sin(this.time * 0.2) * 50 - this.viewW / 2;
        ty = worldH * 0.40 + Math.cos(this.time * 0.16) * 18 - this.viewH / 2;
      } else {
        tx = state.player.x - this.viewW / 2;
        ty = state.player.y - this.viewH / 2;
      }
      if (worldW <= this.viewW) this.camX = -(this.viewW - worldW) / 2;
      else this.camX += (Math.max(-44, Math.min(worldW - this.viewW + 44, tx)) - this.camX) * Math.min(1, dt * 6);
      if (worldH <= this.viewH) this.camY = -(this.viewH - worldH) / 2;
      else this.camY += (Math.max(-44, Math.min(worldH - this.viewH + 54, ty)) - this.camY) * Math.min(1, dt * 6);
    }

    getLightingOverlay(minuteOfDay, weather) {
      if (weather === 'rain' && minuteOfDay < 19 * 60) return { color: '#5c7c9e', alpha: 0.22, isNight: false };
      if (minuteOfDay < 8 * 60) return { color: '#ffc2a0', alpha: (1 - (minuteOfDay - 360) / 120) * 0.15, isNight: false };
      if (minuteOfDay < 16.5 * 60) return { color: null, alpha: 0, isNight: false };
      if (minuteOfDay < 19.5 * 60) {
        const t = (minuteOfDay - 16.5 * 60) / 180;
        return { color: t < 0.65 ? '#ff965a' : '#7b589c', alpha: 0.08 + t * 0.22, isNight: t > 0.72 };
      }
      return { color: '#273166', alpha: 0.30 + Math.min(1, (minuteOfDay - 19.5 * 60) / 150) * 0.22, isNight: true };
    }

    render(dt, state, particles, app) {
      this.time += dt;
      const wmSpd = FG.world.getWindmillSpeed(state);
      if (wmSpd === 0.45) this.windmillAngle = Math.sin(this.time * 1.4) * 0.18; // gentle wake wobble!
      else this.windmillAngle += dt * wmSpd;

      this.updateCamera(dt, state, app.onTitleScreen);
      const ctx = this.ctx; const sprites = FG.sprites;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#4c8f52';
      ctx.fillRect(0, 0, this.cssW, this.cssH);

      ctx.save();
      ctx.scale(this.scale, this.scale);
      ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

      const waterFrame = Math.floor(this.time * 3) % 4;
      const grassFrame = Math.floor(this.time * (state.weather === 'breeze' ? 3.2 : 1.6)) % 2;
      const spinFrame = Math.floor(this.time * 5) % 2;
      const workFrame = Math.floor(this.time * 4) % 2;
      const lighting = this.getLightingOverlay(state.minuteOfDay, state.weather);

      // 0. Deep seamless forest ground extending far beyond clearing edges!
      for (let y = -6; y < MAP_H + 6; y++) {
        for (let x = -7; x < MAP_W + 7; x++) {
          if (x >= 0 && x < MAP_W && y >= 0 && y < MAP_H) continue;
          ctx.drawImage(sprites.grass[(Math.abs(x * 7 + y * 13) % 3)], x * TILE, y * TILE);
        }
      }
      // Extend creek water channels into western & eastern forest canopy!
      for (let x = -7; x < 0; x++) {
        const wy = 21;
        for (let dy = 0; dy <= 2; dy++) ctx.drawImage(sprites.water[waterFrame], x * TILE, (wy + dy) * TILE);
      }
      for (let x = MAP_W; x < MAP_W + 7; x++) {
        const wy = 21;
        for (let dy = 0; dy <= 1; dy++) ctx.drawImage(sprites.water[waterFrame], x * TILE, (wy + dy) * TILE);
      }
      // Soft dark canopy shade around outer woodland ring (makes the clearing glow warmly!)
      ctx.fillStyle = 'rgba(26, 62, 34, 0.24)';
      ctx.fillRect(-7 * TILE, -6 * TILE, (MAP_W + 14) * TILE, 7 * TILE);
      ctx.fillRect(-7 * TILE, (MAP_H - 0.5) * TILE, (MAP_W + 14) * TILE, 7 * TILE);
      ctx.fillRect(-7 * TILE, TILE, 7.5 * TILE, (MAP_H - 1.5) * TILE);
      ctx.fillRect((MAP_W - 0.5) * TILE, TILE, 7.5 * TILE, (MAP_H - 1.5) * TILE);

      // 1. TERRAIN
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const t = state.tiles[y][x];
          const dx = x * TILE; const dy = y * TILE;
          if (t.type === 'water') {
            ctx.drawImage(sprites.water[waterFrame], dx, dy);
            // Soft grassy creek shoreline lips & foam!
            if (state.tiles[y - 1]?.[x]?.type !== 'water' && state.tiles[y - 1]?.[x]?.type !== 'bridge') {
              ctx.fillStyle = '#5da657'; ctx.fillRect(dx, dy, TILE, 2);
              ctx.fillStyle = 'rgba(217, 246, 255, 0.72)'; ctx.fillRect(dx + 1, dy + 2, TILE - 2, 1);
            }
            if (state.tiles[y + 1]?.[x]?.type !== 'water' && state.tiles[y + 1]?.[x]?.type !== 'bridge') {
              ctx.fillStyle = '#4f9451'; ctx.fillRect(dx, dy + TILE - 2, TILE, 2);
            }
          } else if (t.type === 'bridge') {
            const leftW = state.tiles[y]?.[x - 1]?.type !== 'bridge';
            const rightW = state.tiles[y]?.[x + 1]?.type !== 'bridge';
            ctx.drawImage(leftW ? sprites.bridgeLeft : rightW ? sprites.bridgeRight : sprites.bridge, dx, dy);
          } else if (t.type === 'dirt') ctx.drawImage(sprites.dirt[FG.world.getDirtMask(state, x, y)], dx, dy);
          else {
            ctx.drawImage(sprites.grass[t.variant], dx, dy);
            if (t.soil > 0) ctx.drawImage((t.soil === 2 ? sprites.soilWet : sprites.soilDry)[FG.world.getSoilMask(state, x, y)], dx, dy);
            if (t.fertilized && t.soil > 0) {
              ctx.fillStyle = '#e7ff9e';
              ctx.fillRect(dx + 3, dy + 4, 1, 1); ctx.fillRect(dx + 11, dy + 9, 1, 1);
            }
          }
        }
      }

      // Ground-layer scenery props (stepping stones, wildflower clusters, floating water lilies)
      for (const pr of (state.props || [])) {
        const px = pr.x * TILE; const py = pr.y * TILE;
        if (pr.kind === 'steppingStone') ctx.drawImage(sprites.steppingStone, px, py);
        else if (pr.kind === 'flowerPatch') ctx.drawImage(sprites.flowerPatch[(pr.v || 0) % 3], px, py);
        else if (pr.kind === 'waterLily') ctx.drawImage(sprites.waterLily, px, Math.round(py + Math.sin(this.time * 2 + pr.x) * 0.8));
      }

      ctx.fillStyle = (SEASONS[state.seasonIdx] || SEASONS[0]).tint;
      ctx.fillRect(-7 * TILE, -6 * TILE, (MAP_W + 14) * TILE, (MAP_H + 12) * TILE);

      // Creek glowing fishing bubbles & bobbing drift bottles!
      for (const ck of state.creekSpots) {
        if (ck.caught) continue;
        const cx = (ck.x + 0.5) * TILE;
        const cy = (ck.y + 0.5) * TILE + Math.sin(this.time * 3 + ck.x) * 1.5;
        if (ck.isBottle) {
          ctx.drawImage(sprites.icons.bottle, Math.round(cx - 6), Math.round(cy - 6), 12, 12);
        } else {
          const r = 3 + Math.sin(this.time * 4 + ck.x) * 1.8;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // Sprinkler cyan mist zones
      for (const sp of state.sprinklers) {
        const pulse = 0.08 + Math.sin(this.time * 3 + sp.x) * 0.04;
        ctx.fillStyle = `rgba(120, 220, 255, ${pulse})`;
        ctx.fillRect((sp.x - 1) * TILE, (sp.y - 1) * TILE, TILE * 3, TILE * 3);
      }

      // Garden plot guide border
      const fp = FG.CONST.FARM_PLOT;
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(fp.x * TILE + 0.5, fp.y * TILE + 0.5, fp.w * TILE - 1, fp.h * TILE - 1);

      // Layout / Placement Preview Grid
      if (app.layoutMode && this.hoverTile) {
        const hx = this.hoverTile.x; const hy = this.hoverTile.y;
        const valid = !FG.world.isBlocked(state, hx, hy, false);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        for (let gy = 0; gy < MAP_H; gy += 1) {
          ctx.beginPath(); ctx.moveTo(0, gy * TILE); ctx.lineTo(MAP_W * TILE, gy * TILE); ctx.stroke();
        }
        ctx.fillStyle = valid ? 'rgba(110, 240, 140, 0.35)' : 'rgba(255, 100, 100, 0.35)';
        ctx.fillRect(hx * TILE, hy * TILE, TILE, TILE);
        if (app.layoutTool === 'sprinkler') {
          ctx.strokeStyle = 'rgba(100, 220, 255, 0.8)';
          ctx.strokeRect((hx - 1) * TILE, (hy - 1) * TILE, TILE * 3, TILE * 3);
        }
      } else if (!app.onTitleScreen) {
        // Walk destination ripple ring (gentle tactile feedback!)
        if (app.walkMarker && app.walkMarker.life > 0) {
          const prog = 1 - app.walkMarker.life / 0.55;
          const rx = app.walkMarker.x; const ry = app.walkMarker.y;
          ctx.save();
          ctx.globalAlpha = Math.max(0, app.walkMarker.life / 0.55);
          ctx.strokeStyle = '#fff9df';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.ellipse(rx, ry, 3 + prog * 9, 2 + prog * 5, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        // Single unified locked target highlight (matches context button 100%!)
        const lt = app.lockedTarget;
        if (lt?.highlight) {
          const h = lt.highlight;
          const colorMap = {
            green: '#95f58a',
            gold: '#ffe169',
            blue: '#7ad7ff',
            coral: '#ff8f7a',
          };
          const col = colorMap[h.color] || '#fff5be';
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 2]);
          ctx.lineDashOffset = -this.time * 10;
          if (h.shape === 'entity') {
            ctx.beginPath();
            ctx.ellipse(Math.round(h.x), Math.round(h.y - 3), h.rx, Math.max(5, h.ry * 0.45), 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            // Tiny downward pointer icon above locked entity
            const ty = Math.round(h.y - h.ry - 6 + Math.sin(this.time * 6) * 1.5);
            ctx.fillStyle = col;
            ctx.fillRect(Math.round(h.x - 1), ty, 3, 2);
            ctx.fillRect(Math.round(h.x), ty + 2, 1, 2);
          } else {
            const hx = h.tx * TILE + 1;
            const hy = h.ty * TILE + 1;
            const hw = (h.w || 1) * TILE - 2;
            const hh = (h.h || 1) * TILE - 2;
            ctx.strokeRect(hx, hy, hw, hh);
            ctx.fillStyle = col;
            ctx.globalAlpha = 0.14;
            ctx.fillRect(hx, hy, hw, hh);
            ctx.globalAlpha = 1;
            ctx.setLineDash([]);
            // Consume-item coral badge dot at top-right corner
            if (lt.consumes) {
              ctx.fillStyle = '#ff6b57';
              ctx.fillRect(hx + hw - 4, hy + 1, 3, 3);
            }
          }
          ctx.restore();
        }
      }

      // 2. Y-SORTED DRAWABLES
      const drawables = [];

      // Farmhouse
      drawables.push({
        sortY: (BUILDINGS.house.y + BUILDINGS.house.h) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.house.x * TILE; const by = (BUILDINGS.house.y - 1) * TILE;
          this.drawShadow(ctx, bx + 48, by + 76, 38, 8);
          ctx.drawImage(lighting.isNight ? sprites.houseNight : sprites.houseDay, bx, by);
        },
      });
      // Farmhouse Porch Mailbox
      drawables.push({
        sortY: (BUILDINGS.mailbox.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.mailbox.x * TILE; const by = BUILDINGS.mailbox.y * TILE - 6;
          this.drawShadow(ctx, bx + 8, by + 20, 6, 2);
          ctx.drawImage(state.hasUnreadMail ? sprites.mailboxFull : sprites.mailboxEmpty, bx, by);
          if (state.hasUnreadMail) {
            ctx.fillStyle = '#eb5846';
            ctx.fillRect(bx + 12, by + 2 + Math.round(Math.sin(this.time * 5)), 3, 3);
          }
        },
      });
      // Garden Storage Box
      drawables.push({
        sortY: (BUILDINGS.storageBox.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.storageBox.x * TILE - 2; const by = BUILDINGS.storageBox.y * TILE - 2;
          this.drawShadow(ctx, bx + 10, by + 16, 9, 3);
          ctx.drawImage(sprites.storageBox, bx, by);
        },
      });
      // Coop & Barn Feeding Troughs
      drawables.push({
        sortY: (BUILDINGS.coopTrough.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.coopTrough.x * TILE - 2; const by = BUILDINGS.coopTrough.y * TILE + 2;
          ctx.drawImage(state.coopTroughFilled ? sprites.troughFilled : sprites.troughEmpty, bx, by);
        },
      });
      drawables.push({
        sortY: (BUILDINGS.barnTrough.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.barnTrough.x * TILE - 2; const by = BUILDINGS.barnTrough.y * TILE + 2;
          ctx.drawImage(state.barnTroughFilled ? sprites.troughFilled : sprites.troughEmpty, bx, by);
        },
      });
      // Order Board
      drawables.push({
        sortY: (BUILDINGS.orderBoard.y + 1) * TILE,
        draw: () => {
          const bx = BUILDINGS.orderBoard.x * TILE - 2; const by = BUILDINGS.orderBoard.y * TILE - 16;
          this.drawShadow(ctx, bx + 18, by + 30, 15, 4);
          ctx.drawImage(sprites.orderBoard, bx, by);
          if (state.orders.some((o) => FG.world.canCompleteOrder(state, o))) {
            this.drawBubble(ctx, bx + 18, by - 4 + Math.sin(this.time * 5) * 1.5, sprites.icons.badge);
          }
        },
      });
      // TOWERING WINDMILL with Rotating Sail Blades, Vines & 7 Wind-Lanterns!
      drawables.push({
        sortY: (BUILDINGS.windmill.y + BUILDINGS.windmill.h) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.windmill.x * TILE; const by = (BUILDINGS.windmill.y - 1.5) * TILE;
          const wp = state.windmillProject || {};
          this.drawShadow(ctx, bx + 32, by + 68, 26, 7);
          ctx.drawImage(sprites.windmillTower, bx, by);
          if (!wp.vinesCleared && sprites.windmillVines) {
            ctx.drawImage(sprites.windmillVines, bx + 14, by + 32);
          }
          ctx.save();
          ctx.translate(bx + 32, by + 23);
          ctx.rotate(this.windmillAngle);
          ctx.drawImage(sprites.windmillBlades, -32, -32);
          ctx.restore();
          // 7 Mini Wind-Lanterns around windmill base showing mounted pages!
          const mountedCount = (wp.mountedPages || []).length;
          for (let i = 0; i < 7; i++) {
            const lx = bx + 14 + i * 6;
            const ly = by + 56 + (i % 2 === 0 ? 0 : 2);
            const lit = i < mountedCount || state.chaptersDone.finale;
            ctx.fillStyle = '#432b24'; ctx.fillRect(lx - 1, ly - 1, 5, 5);
            ctx.fillStyle = lit ? (Math.sin(this.time * 4 + i) > -0.2 ? '#ffe97d' : '#ffcf54') : '#5e4b40';
            ctx.fillRect(lx, ly, 3, 3);
          }
          // Tiny page progress badge when not yet finished
          if (!state.chaptersDone.finale && (mountedCount > 0 || state.windPages.length > 0)) {
            ctx.fillStyle = '#432b24'; ctx.fillRect(bx + 18, by - 4, 28, 9);
            ctx.fillStyle = '#fff5cc'; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(`${mountedCount}/7盏`, bx + 32, by + 3);
          }
        },
      });
      // Coop & Barn (with visual expansion upgrades!)
      drawables.push({
        sortY: (BUILDINGS.coop.y + BUILDINGS.coop.h) * TILE - 1,
        draw: () => {
          const bx = BUILDINGS.coop.x * TILE; const by = (BUILDINGS.coop.y - 1) * TILE;
          this.drawShadow(ctx, bx + 40, by + 60, 32, 7);
          ctx.drawImage(sprites.coop, bx, by);
          if ((state.upgrades?.coopLevel || 1) >= 2) {
            const cols = ['#ff8599', '#ffe066', '#82d9ff', '#9be884'];
            for (let i = 0; i < 6; i++) {
              ctx.fillStyle = cols[i % 4];
              ctx.fillRect(bx + 16 + i * 8, by + 22 + (i % 2), 4, 4);
            }
            ctx.fillStyle = '#ffd966'; ctx.fillRect(bx + 62, by + 32, 6, 6);
          }
        },
      });
      drawables.push({
        sortY: (BUILDINGS.barn.y + BUILDINGS.barn.h) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.barn.x * TILE; const by = (BUILDINGS.barn.y - 0.75) * TILE;
          this.drawShadow(ctx, bx + 48, by + 72, 42, 8);
          ctx.drawImage(sprites.barn, bx, by);
          if ((state.upgrades?.barnLevel || 1) >= 2) {
            const cols = ['#ffd659', '#ff9680', '#7ce8d0', '#ffe9a8'];
            for (let i = 0; i < 7; i++) {
              ctx.fillStyle = cols[i % 4];
              ctx.fillRect(bx + 18 + i * 9, by + 22 + (i % 2), 5, 4);
            }
            ctx.fillStyle = '#ffd659'; ctx.fillRect(bx + 44, by + 16, 8, 6);
          }
        },
      });
      // Shop Kiosk
      drawables.push({
        sortY: (BUILDINGS.shop.y + BUILDINGS.shop.h) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.shop.x * TILE; const by = (BUILDINGS.shop.y - 0.5) * TILE;
          this.drawShadow(ctx, bx + 32, by + 53, 28, 6);
          ctx.drawImage(sprites.shop, bx, by);
        },
      });
      // Captain Weekend Market Cart!
      if (FG.world.isMarketDay(state)) {
        drawables.push({
          sortY: (BUILDINGS.marketCart.y + BUILDINGS.marketCart.h) * TILE,
          draw: () => {
            const bx = BUILDINGS.marketCart.x * TILE - 2; const by = BUILDINGS.marketCart.y * TILE - 12;
            this.drawShadow(ctx, bx + 26, by + 40, 22, 6);
            ctx.drawImage(sprites.marketCart, bx, by);
            this.drawBubble(ctx, bx + 26, by - 4 + Math.sin(this.time * 4) * 1.5, sprites.icons.coin);
          },
        });
      }
      // Egg Basket (overflow safety!)
      drawables.push({
        sortY: (BUILDINGS.eggBasket.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.eggBasket.x * TILE - 2; const by = BUILDINGS.eggBasket.y * TILE - 4;
          const cnt = state.eggBasket.reduce((s, r) => s + r.count, 0);
          ctx.drawImage(cnt > 0 ? sprites.eggBasketFull : sprites.eggBasketEmpty, bx, by);
          if (cnt > 0) this.drawBubble(ctx, bx + 10, by - 6 + Math.sin(this.time * 5) * 1.5, sprites.icons.egg);
        },
      });
      // Calf Breeding Nest!
      drawables.push({
        sortY: (BUILDINGS.calfNest.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.calfNest.x * TILE; const by = BUILDINGS.calfNest.y * TILE - 4;
          ctx.drawImage(state.calfNest.active ? sprites.calfNestActive : sprites.calfNestEmpty, bx, by);
          if (state.calfNest.active) {
            ctx.fillStyle = '#fff8dc'; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(`${state.calfNest.daysLeft}天`, bx + 16, by - 1);
          }
        },
      });
      // Bell Post
      drawables.push({
        sortY: (BUILDINGS.bell.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.bell.x * TILE - 2; const by = BUILDINGS.bell.y * TILE - 16;
          this.drawShadow(ctx, bx + 10, by + 30, 8, 3);
          const sf = state.bellSwingTimer > 0 ? (Math.floor(this.time * 12) % 2 === 0 ? 1 : 2) : 0;
          ctx.drawImage(sprites.bell[sf], bx, by);
        },
      });
      // Incubator
      drawables.push({
        sortY: (BUILDINGS.incubator.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.incubator.x * TILE - 2; const by = BUILDINGS.incubator.y * TILE - 4;
          this.drawShadow(ctx, bx + 10, by + 17, 9, 3);
          const img = state.incubator.active ? (Math.floor(this.time * 3) % 2 === 0 ? sprites.incubator.egg0 : sprites.incubator.egg1) : sprites.incubator.empty;
          ctx.drawImage(img, bx, by);
          if (state.incubator.active) {
            ctx.fillStyle = '#fff8dc'; ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(`${state.incubator.daysLeft}天`, bx + 10, by - 1);
          }
        },
      });
      // 3 Workshop Stations
      for (const stDef of Object.values(STATIONS)) {
        const st = state.stations[stDef.id];
        drawables.push({
          sortY: (stDef.y + 1) * TILE - 1,
          draw: () => {
            const bx = stDef.x * TILE - 4; const by = stDef.y * TILE - 12;
            const working = st && st.recipeId && !st.ready;
            this.drawShadow(ctx, bx + 12, by + 26, 10, 3);
            ctx.drawImage(sprites[stDef.id][working ? workFrame : 0], bx, by);
            if (working) {
              const pct = Math.min(1, st.elapsed / Math.max(1, st.duration));
              ctx.fillStyle = '#432b24'; ctx.fillRect(bx + 2, by - 5, 20, 4);
              ctx.fillStyle = '#ffe066'; ctx.fillRect(bx + 3, by - 4, Math.round(18 * pct), 2);
            } else if (st?.ready) {
              this.drawBubble(ctx, bx + 12, by - 4 + Math.sin(this.time * 5) * 1.6, sprites.icons[st.ready.itemId]);
            }
          },
        });
      }
      // Sprinklers
      for (const sp of state.sprinklers) {
        drawables.push({
          sortY: (sp.y + 1) * TILE - 3,
          draw: () => {
            this.drawShadow(ctx, sp.x * TILE + 8, sp.y * TILE + 14, 5, 2);
            ctx.drawImage(sprites.sprinkler[spinFrame], sp.x * TILE, sp.y * TILE - 2);
          },
        });
      }
      // Trees (winter snow trees when seasonIdx === 3!)
      for (const tr of state.trees) {
        const bx = tr.x * TILE; const by = tr.y * TILE - 8;
        const treeIdx = state.seasonIdx === 3 ? 3 : state.seasonIdx === 2 ? 2 : tr.s;
        drawables.push({
          sortY: (tr.y + 3) * TILE - 2,
          draw: () => {
            const sway = Math.sin(this.time * 1.3 + tr.x) * (state.weather === 'breeze' ? 1.2 : 0.45);
            this.drawShadow(ctx, bx + 24, by + 52, 16, 5);
            ctx.drawImage(sprites.trees[treeIdx], Math.round(bx + sway * 0.4), by);
          },
        });
      }
      // Fences, wild grass & crops
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const t = state.tiles[y][x];
          if (t.fence) drawables.push({ sortY: (y + 1) * TILE - 2, draw: () => ctx.drawImage(sprites.fences[FG.world.getFenceMask(state, x, y)], x * TILE, y * TILE) });
          if (t.wildGrass) drawables.push({ sortY: (y + 1) * TILE - 4, draw: () => ctx.drawImage(sprites.wildGrass[(grassFrame + x + y) % 2], x * TILE, y * TILE) });
          if (t.crop) {
            const def = CROPS[t.crop.id];
            const ratio = t.crop.days / def.growDays;
            const stage = ratio >= 1 ? 3 : ratio >= 0.65 ? 2 : ratio >= 0.3 ? 1 : 0;
            drawables.push({
              sortY: (y + 1) * TILE - 2,
              draw: () => {
                const sway = stage >= 2 ? Math.sin(this.time * 2.4 + x * 0.8 + y) * (state.weather === 'breeze' ? 1.3 : 0.6) : 0;
                ctx.drawImage(sprites.crops[t.crop.id][stage], Math.round(x * TILE + sway), y * TILE - 8);
                if (t.fertilized && Math.sin(this.time * 4 + x + y) > 0.1) {
                  ctx.fillStyle = '#ffe56b';
                  ctx.fillRect(x * TILE + 2, y * TILE - 5, 2, 2);
                  ctx.fillStyle = '#fffdf0';
                  ctx.fillRect(x * TILE + 3, y * TILE - 6, 1, 1);
                }
                if (stage === 3 && Math.sin(this.time * 5 + x * 2 + y) > 0.35) {
                  ctx.fillStyle = '#fff9b3';
                  ctx.fillRect(x * TILE + 12, y * TILE - 4 + Math.round(Math.sin(this.time * 4 + x)), 2, 2);
                } else if (stage < 3 && t.soil === 1 && state.minuteOfDay >= 10 * 60 && state.weather !== 'rain') {
                  ctx.fillStyle = '#58c0f0';
                  ctx.fillRect(x * TILE + 7, y * TILE - 6 + Math.sin(this.time * 3 + x), 2, 3);
                }
              },
            });
          }
        }
      }
      // Decorations (picnic mats drawn low under feet!)
      for (const d of state.decors) {
        const low = d.id === 'picnic_mat';
        const ds = state.decorState?.[`${d.x},${d.y}`] || {};
        drawables.push({
          sortY: low ? d.y * TILE : (d.y + 1) * TILE - 2,
          draw: () => {
            const dx = d.x * TILE; const dy = d.y * TILE;
            if (d.id === 'flower_bed') ctx.drawImage(sprites.decor.flower_bed, dx, dy);
            else if (d.id === 'picnic_mat') {
              ctx.drawImage(sprites.decor.picnic_mat, dx - 6, dy - 2);
              if (ds.picnicSnack) {
                ctx.fillStyle = '#fff9e6'; ctx.fillRect(dx + 4, dy + 4, 6, 4);
                ctx.fillStyle = '#f28ca6'; ctx.fillRect(dx + 6, dy + 5, 2, 2);
              }
            }
            else if (d.id === 'bench') { this.drawShadow(ctx, dx + 8, dy + 14, 12, 3); ctx.drawImage(sprites.decor.bench, dx - 6, dy - 2); }
            else if (d.id === 'sakura_pot') { this.drawShadow(ctx, dx + 8, dy + 14, 7, 3); ctx.drawImage(sprites.decor.sakura_pot, dx - 1, dy - 8); }
            else if (d.id === 'hay_bale') { this.drawShadow(ctx, dx + 9, dy + 14, 9, 3); ctx.drawImage(sprites.decor.hay_bale, dx - 2, dy - 2); }
            else if (d.id === 'lantern') { this.drawShadow(ctx, dx + 8, dy + 15, 5, 2); ctx.drawImage(lighting.isNight ? sprites.decor.lantern_night : sprites.decor.lantern_day, dx, dy - 8); }
            if ((d.id === 'flower_bed' || d.id === 'sakura_pot') && ds.wateredToday && Math.sin(this.time * 4 + d.x) > 0.2) {
              ctx.fillStyle = '#b8f0ff'; ctx.fillRect(dx + 6, dy - 2, 2, 2);
            }
          },
        });
      }
      // Ground items
      for (const item of state.groundItems) {
        drawables.push({
          sortY: item.y,
          draw: () => {
            this.drawShadow(ctx, item.x, item.y + 2, 5, 2);
            ctx.drawImage(sprites.icons[item.kind], Math.round(item.x - 6), Math.round(item.y - 10 + Math.sin(this.time * 3 + item.bobPhase)), 12, 12);
          },
        });
      }
      // Animals
      for (const a of state.animals) {
        drawables.push({
          sortY: a.y,
          draw: () => {
            const isBaby = a.stage === 'baby';
            let pose = 'idle';
            if (a.state === 'sleep') pose = 'sleep';
            else if (a.state === 'walk' || a.state === 'rush') pose = Math.floor(a.animTimer * 8) % 2 === 0 ? 'walk' : 'idle';
            else if (a.state === 'peck' || a.state === 'eat') pose = Math.floor(a.animTimer * 4) % 2 === 0 ? (a.kind === 'chicken' ? 'peck' : 'eat') : 'idle';

            const sheet = a.kind === 'chicken'
              ? sprites.chickens[a.variant][isBaby ? 'baby' : 'adult'][pose]
              : sprites.cows[a.variant][isBaby ? 'baby' : 'adult'][pose];
            const jump = Math.sin(a.bounce * Math.PI) * 5;
            const sqX = a.bounce > 0.05 ? 1 + Math.sin(a.bounce * Math.PI * 2) * 0.1 : 1;
            const drawW = sheet.width * sqX; const drawH = sheet.height / sqX;

            if (a.friendship >= 80) {
              ctx.fillStyle = `rgba(255, 235, 130, ${0.18 + Math.sin(this.time * 4) * 0.08})`;
              ctx.beginPath(); ctx.ellipse(Math.round(a.x), Math.round(a.y), a.kind === 'cow' ? 14 : 9, 5, 0, 0, Math.PI * 2); ctx.fill();
            }
            this.drawShadow(ctx, a.x, a.y + 1, a.kind === 'cow' ? (isBaby ? 8 : 11) : (isBaby ? 4 : 6), a.kind === 'cow' ? 4 : 2.5);
            ctx.save();
            ctx.translate(Math.round(a.x), Math.round(a.y - jump));
            if (a.facing === 1) ctx.scale(-1, 1);
            ctx.drawImage(sheet, -drawW / 2, -drawH + 2, drawW, drawH);
            ctx.restore();

            const topY = a.y - (a.kind === 'cow' ? 25 : 18) - jump;
            if (a.state === 'sleep') {
              ctx.fillStyle = '#fff5d6'; ctx.font = 'bold 6px sans-serif';
              ctx.fillText('Z', a.x + 6, topY + Math.sin(this.time * 2 + a.x) * 2);
            } else if (a.state === 'rush') {
              ctx.fillStyle = '#ffe066'; ctx.font = 'bold 8px sans-serif';
              ctx.fillText('!', a.x, topY);
            } else if (a.kind === 'cow' && a.productReady) {
              this.drawBubble(ctx, a.x, topY - 2 + Math.sin(this.time * 4) * 1.5, sprites.icons[a.milkGolden ? 'golden_milk' : 'milk']);
            } else if (!a.pettedToday && Math.hypot(state.player.x - a.x, state.player.y - a.y) < 42) {
              ctx.drawImage(sprites.icons.heart, Math.round(a.x - 4), Math.round(topY + Math.sin(this.time * 5) * 1.5), 8, 8);
            }
          },
        });
      }
      // Embodied Town NPCs (铃兰, 老橡木, 橘猫团长!)
      for (const npcId of ['suzuran', 'oak', 'captain']) {
        const npc = state.npcs?.[npcId];
        if (!npc) continue;
        drawables.push({
          sortY: npc.y,
          draw: () => {
            const f = npc.moving ? (Math.floor(this.time * 6) % 2) : (Math.floor(this.time * 1.5) % 2);
            const spr = sprites.npcs[npcId][f];
            const isCat = npcId === 'captain';
            this.drawShadow(ctx, npc.x, npc.y + 1, isCat ? 6 : 7, 3);
            ctx.drawImage(spr, Math.round(npc.x - spr.width / 2), Math.round(npc.y - spr.height + 2));
            // Nameplate + un-chatted chat dot when player is close!
            const near = Math.hypot(state.player.x - npc.x, state.player.y - npc.y) < 58;
            if (near || !npc.chattedToday) {
              const label = FG.CONST.CHARACTERS[npcId]?.name || npcId;
              const ty = npc.y - (isCat ? 20 : 30) + Math.sin(this.time * 3 + npc.x) * 1;
              if (near) {
                ctx.font = 'bold 6px sans-serif'; ctx.textAlign = 'center';
                ctx.fillStyle = '#432b24'; ctx.fillRect(Math.round(npc.x - 13), Math.round(ty - 6), 26, 8);
                ctx.fillStyle = '#fff9eb'; ctx.fillText(label, Math.round(npc.x), Math.round(ty));
              } else if (!npc.chattedToday) {
                // Soft chat bubble indicator
                ctx.fillStyle = '#fffaf0'; ctx.fillRect(Math.round(npc.x - 3), Math.round(ty - 4), 7, 6);
                ctx.fillStyle = '#432b24'; ctx.fillRect(Math.round(npc.x - 1), Math.round(ty - 2), 1, 1);
                ctx.fillRect(Math.round(npc.x + 1), Math.round(ty - 2), 1, 1);
              }
            }
          },
        });
      }
      // Player
      drawables.push({
        sortY: state.player.y,
        draw: () => {
          const p = state.player;
          const spr = sprites.player[p.dir][p.actionTimer > 0 ? 3 : p.step];
          const jump = Math.sin(p.bounce * Math.PI) * 2.5;
          if (state.buffs.speed > 0 || state.buffs.luck > 0) {
            ctx.fillStyle = `rgba(255, 240, 140, ${0.18 + Math.sin(this.time * 6) * 0.08})`;
            ctx.beginPath(); ctx.ellipse(Math.round(p.x), Math.round(p.y), 9, 4, 0, 0, Math.PI * 2); ctx.fill();
          }
          this.drawShadow(ctx, p.x, p.y + 1, 7, 3);
          ctx.drawImage(spr, Math.round(p.x - 10), Math.round(p.y - 26 - jump));
        },
      });

      // Environmental Y-sorted props (lush bushes, berry shrubs, crossroads signpost)
      for (const pr of (state.props || [])) {
        if (pr.kind !== 'bush' && pr.kind !== 'berryBush' && pr.kind !== 'signpost') continue;
        drawables.push({
          sortY: (pr.y + 1) * TILE - 1,
          draw: () => {
            const px = pr.x * TILE; const py = pr.y * TILE;
            if (pr.kind === 'signpost') {
              this.drawShadow(ctx, px + 8, py + 14, 6, 2);
              ctx.drawImage(sprites.signpost, px - 2, py - 6);
            } else {
              this.drawShadow(ctx, px + 8, py + 13, 9, 3);
              ctx.drawImage(pr.kind === 'berryBush' ? sprites.berryBush : sprites.bush, px - 4, py - 2);
            }
          },
        });
      }

      // Surrounding deep forest ring trees & understory bushes (all 4 sides!)
      const forestSeasonIdx = (tIdx) => (state.seasonIdx === 3 ? 3 : state.seasonIdx === 2 ? 2 : tIdx);
      for (const fb of this.forestRing.bushes) {
        drawables.push({
          sortY: (fb.y + 1) * TILE - 1,
          draw: () => {
            const px = fb.x * TILE; const py = fb.y * TILE;
            this.drawShadow(ctx, px + 8, py + 13, 9, 3);
            ctx.drawImage(fb.berry ? sprites.berryBush : sprites.bush, px - 4, py - 2);
          },
        });
      }
      for (const ft of this.forestRing.trees) {
        drawables.push({
          sortY: (ft.y + 3) * TILE - 2,
          draw: () => {
            const bx = ft.x * TILE; const by = ft.y * TILE - 8;
            const sway = Math.sin(this.time * 1.15 + ft.x * 0.7) * (state.weather === 'breeze' ? 1.0 : 0.35);
            this.drawShadow(ctx, bx + 24, by + 52, 17, 5);
            ctx.drawImage(sprites.trees[forestSeasonIdx(ft.s)], Math.round(bx + sway * 0.35), by);
          },
        });
      }

      drawables.sort((a, b) => a.sortY - b.sortY);
      for (const d of drawables) d.draw();

      // Festive Finale Bunting Flags!
      if (state.chaptersDone.finale) {
        const cols = ['#ff8599', '#ffe066', '#82d9ff', '#9be884'];
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = cols[i % 4];
          ctx.fillRect((13.2 + i * 1.05) * TILE, 8.2 * TILE + Math.sin(i * 0.7) * 3, 5, 4);
        }
      }

      // 3. PARTICLES
      for (const pt of particles.list) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife)) * (pt.kind === 'smoke' || pt.kind === 'steam' ? 0.45 : 1);
        if (pt.kind === 'heart') ctx.drawImage(sprites.icons.heart, Math.round(pt.x - 4), Math.round(pt.y - 4), 8, 8);
        else { ctx.fillStyle = pt.color; ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.max(1, Math.round(pt.size)), Math.max(1, Math.round(pt.size))); }
        ctx.restore();
      }

      // 4. CLOUDS, BUTTERFLIES, RAIN
      if (state.weather !== 'rain') {
        ctx.fillStyle = 'rgba(22, 52, 42, 0.08)';
        for (const cl of particles.clouds) {
          ctx.beginPath(); ctx.ellipse(cl.x, cl.y, cl.w * 0.5, cl.h * 0.4, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      for (const am of particles.ambients) {
        if (state.weather === 'rain') continue;
        if (lighting.isNight) {
          ctx.fillStyle = `rgba(255, 240, 140, ${0.45 + Math.sin(am.phase * 1.4) * 0.45})`;
          ctx.fillRect(Math.round(am.x), Math.round(am.y), 2, 2);
        } else {
          const flap = Math.sin(am.phase * 3) > 0 ? 1 : 0;
          ctx.fillStyle = am.color;
          ctx.fillRect(Math.round(am.x - 1), Math.round(am.y - flap), 2, 2);
          ctx.fillRect(Math.round(am.x + 1), Math.round(am.y - flap), 2, 2);
        }
      }
      // Winter soft snow OR rain streaks
      if (state.seasonIdx === 3 && state.weather !== 'rain') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        for (let i = 0; i < 36; i++) {
          const sx = ((i * 53 + this.time * (12 + (i % 4) * 3)) % (MAP_W * TILE));
          const sy = ((i * 37 + this.time * (18 + (i % 5) * 4)) % (MAP_H * TILE));
          ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
        }
      }
      if (state.weather === 'rain') {
        ctx.strokeStyle = 'rgba(205, 236, 255, 0.55)'; ctx.lineWidth = 1; ctx.beginPath();
        for (const r of particles.rainDrops) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.len * 0.25, r.y + r.len); }
        ctx.stroke();
      }

      // 5. LIGHTING & WARM NIGHT LAMPS
      if (lighting.color && lighting.alpha > 0) {
        ctx.save(); ctx.globalAlpha = lighting.alpha; ctx.fillStyle = lighting.color;
        ctx.fillRect(-7 * TILE, -6 * TILE, (MAP_W + 14) * TILE, (MAP_H + 12) * TILE); ctx.restore();
      }
      if (lighting.isNight) {
        const glow = (gx, gy, r, inner = 'rgba(255, 224, 130, 0.36)', outer = 'rgba(255, 200, 90, 0)') => {
          const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
          g.addColorStop(0, inner); g.addColorStop(1, outer);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill();
        };
        glow((BUILDINGS.house.x + 3) * TILE, (BUILDINGS.house.y + 3) * TILE, 54);
        glow((STATIONS.skillet.x + 0.5) * TILE, (STATIONS.skillet.y + 0.5) * TILE, 36);
        for (const d of state.decors) {
          if (d.id === 'lantern') {
            const cool = !!state.decorState?.[`${d.x},${d.y}`]?.lanternCool;
            if (cool) glow((d.x + 0.5) * TILE, d.y * TILE + 2, 46, 'rgba(150, 225, 255, 0.34)', 'rgba(120, 200, 255, 0)');
            else glow((d.x + 0.5) * TILE, d.y * TILE + 2, 46);
          }
        }
      }

      // 5.5 CROP HOVER TOOLTIP (remaining days!)
      if (!app.onTitleScreen && !app.layoutMode && this.hoverTile) {
        const ht = state.tiles[this.hoverTile.y]?.[this.hoverTile.x];
        if (ht?.crop) {
          const def = CROPS[ht.crop.id];
          const left = Math.max(0, def.growDays - ht.crop.days);
          const txt = left <= 0 ? `${def.shortName} · 已成熟!` : `${def.shortName} · 剩${left}天`;
          const cx = (this.hoverTile.x + 0.5) * TILE;
          const cy = this.hoverTile.y * TILE - 14;
          ctx.font = 'bold 6px "PingFang SC", "Microsoft YaHei", sans-serif';
          const tw = ctx.measureText(txt).width + 8;
          ctx.fillStyle = 'rgba(67, 43, 36, 0.9)';
          ctx.fillRect(Math.round(cx - tw / 2), Math.round(cy - 6), Math.round(tw), 10);
          ctx.fillStyle = left <= 0 ? '#ffe680' : '#fff7e6';
          ctx.textAlign = 'center';
          ctx.fillText(txt, Math.round(cx), Math.round(cy + 1));
        }
      }

      // 6. FLOATING TEXT (crisp warm brown outline)
      ctx.font = 'bold 7px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center'; ctx.lineWidth = 2.2; ctx.strokeStyle = '#432b24'; ctx.lineJoin = 'round';
      for (const f of particles.floats) {
        ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, f.life / f.maxLife));
        ctx.strokeText(f.text, Math.round(f.x), Math.round(f.y));
        ctx.fillStyle = f.color; ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
    }

    drawShadow(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(48, 36, 28, 0.22)';
      ctx.beginPath(); ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    }

    drawBubble(ctx, cx, cy, iconCanvas) {
      const bx = Math.round(cx - 7); const by = Math.round(cy - 12);
      ctx.fillStyle = '#432b24'; ctx.fillRect(bx, by + 1, 14, 12); ctx.fillRect(bx + 1, by, 12, 14);
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(bx + 1, by + 1, 12, 12);
      if (iconCanvas) ctx.drawImage(iconCanvas, bx + 2, by + 2, 10, 10);
    }
  }

  FG.Renderer = Renderer;
})();
