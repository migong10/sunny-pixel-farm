(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const { TILE, MAP_W, MAP_H, CROPS, BUILDINGS, SEASONS } = FG.CONST;

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.camX = 0;
      this.camY = 0;
      this.scale = 3;
      this.viewW = 800;
      this.viewH = 600;
      this.time = 0;
      this.hoverTile = null;
      this.resize();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = window.innerWidth;
      const cssH = window.innerHeight;
      this.canvas.width = Math.floor(cssW * dpr);
      this.canvas.height = Math.floor(cssH * dpr);
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
      this.dpr = dpr;
      this.cssW = cssW;
      this.cssH = cssH;

      // Choose crisp integer pixel scale for wide scenic beauty!
      const rawScale = Math.min(cssW / 480, cssH / 300);
      this.scale = Math.max(2, Math.min(4, Math.round(rawScale)));
      // Keep world view nicely framed
      this.viewW = cssW / this.scale;
      this.viewH = cssH / this.scale;
    }

    screenToTile(clientX, clientY) {
      const wx = clientX / this.scale + this.camX;
      const wy = clientY / this.scale + this.camY;
      return {
        x: Math.floor(wx / TILE),
        y: Math.floor(wy / TILE),
      };
    }

    updateCamera(dt, state, onTitleScreen) {
      const worldW = MAP_W * TILE;
      const worldH = MAP_H * TILE;
      let targetX, targetY;
      if (onTitleScreen) {
        // Gentle scenic pan across the sunlit farm!
        targetX = worldW * 0.5 + Math.sin(this.time * 0.22) * 58 - this.viewW / 2;
        targetY = worldH * 0.44 + Math.cos(this.time * 0.16) * 20 - this.viewH / 2;
      } else {
        targetX = state.player.x - this.viewW / 2;
        targetY = state.player.y - this.viewH / 2;
      }

      if (worldW <= this.viewW) {
        this.camX = -(this.viewW - worldW) / 2;
      } else {
        targetX = Math.max(0, Math.min(worldW - this.viewW, targetX));
        this.camX += (targetX - this.camX) * Math.min(1, dt * 6);
      }
      if (worldH <= this.viewH) {
        this.camY = -(this.viewH - worldH) / 2;
      } else {
        targetY = Math.max(0, Math.min(worldH - this.viewH, targetY));
        this.camY += (targetY - this.camY) * Math.min(1, dt * 6);
      }
    }

    getLightingOverlay(minuteOfDay, weather) {
      // Returns { color, alpha, isNight }
      if (weather === 'rain' && minuteOfDay < 19 * 60) {
        return { color: '#5c7c9e', alpha: 0.22, isNight: false };
      }
      if (minuteOfDay < 8 * 60) {
        const t = (minuteOfDay - 6 * 60) / (2 * 60);
        return { color: '#ffc2a0', alpha: (1 - t) * 0.16, isNight: false };
      }
      if (minuteOfDay < 16.5 * 60) {
        return { color: null, alpha: 0, isNight: false };
      }
      if (minuteOfDay < 19.5 * 60) {
        const t = (minuteOfDay - 16.5 * 60) / (3 * 60);
        return { color: t < 0.65 ? '#ff965a' : '#7b589c', alpha: 0.08 + t * 0.22, isNight: t > 0.72 };
      }
      const t = Math.min(1, (minuteOfDay - 19.5 * 60) / (2.5 * 60));
      return { color: '#273166', alpha: 0.30 + t * 0.22, isNight: true };
    }

    render(dt, state, particles, onTitleScreen) {
      this.time += dt;
      this.updateCamera(dt, state, onTitleScreen);

      const ctx = this.ctx;
      const sprites = FG.sprites;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.imageSmoothingEnabled = false;

      // Backdrop meadow fill (in case viewport wider than map)
      ctx.fillStyle = '#539954';
      ctx.fillRect(0, 0, this.cssW, this.cssH);

      // Integer-snapped world transform
      ctx.save();
      ctx.scale(this.scale, this.scale);
      const ox = -Math.round(this.camX);
      const oy = -Math.round(this.camY);
      ctx.translate(ox, oy);

      const waterFrame = Math.floor(this.time * 3) % 4;
      const grassFrame = Math.floor(this.time * (state.weather === 'breeze' ? 3.2 : 1.6)) % 2;
      const lighting = this.getLightingOverlay(state.minuteOfDay, state.weather);

      // 1. TERRAIN LAYER
      for (let y = 0; y < MAP_H; y++) {
        for (let x = 0; x < MAP_W; x++) {
          const t = state.tiles[y][x];
          const dx = x * TILE;
          const dy = y * TILE;
          if (t.type === 'water') {
            ctx.drawImage(sprites.water[waterFrame], dx, dy);
          } else if (t.type === 'bridge') {
            ctx.drawImage(sprites.bridge, dx, dy);
          } else if (t.type === 'dirt') {
            const mask = FG.world.getDirtMask(state, x, y);
            ctx.drawImage(sprites.dirt[mask], dx, dy);
          } else {
            ctx.drawImage(sprites.grass[t.variant], dx, dy);
            if (t.soil > 0) {
              const sm = FG.world.getSoilMask(state, x, y);
              ctx.drawImage(t.soil === 2 ? sprites.soilWet[sm] : sprites.soilDry[sm], dx, dy);
            }
            if (t.fertilized && t.soil > 0) {
              // Subtle golden soil specks
              ctx.fillStyle = '#e7ff9e';
              ctx.fillRect(dx + 3, dy + 4, 1, 1);
              ctx.fillRect(dx + 11, dy + 9, 1, 1);
              ctx.fillRect(dx + 7, dy + 13, 1, 1);
            }
          }
        }
      }

      // Soft seasonal warmth tint on terrain
      const season = SEASONS[state.seasonIdx] || SEASONS[0];
      ctx.fillStyle = season.tint;
      ctx.fillRect(0, 0, MAP_W * TILE, MAP_H * TILE);

      // Farmable cozy corner signposts (subtle boundary corners around plot)
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.28)';
      ctx.lineWidth = 1;
      const fp = FG.CONST.FARM_PLOT;
      ctx.strokeRect(fp.x * TILE + 0.5, fp.y * TILE + 0.5, fp.w * TILE - 1, fp.h * TILE - 1);

      // Hover / Facing interactive tile cursor
      if (!onTitleScreen) {
        const focus = this.hoverTile && this.hoverTile.x >= 0 && this.hoverTile.y >= 0 && this.hoverTile.x < MAP_W && this.hoverTile.y < MAP_H
          ? this.hoverTile
          : FG.entities.getFacingTile(state);
        const dist = Math.hypot((focus.x + 0.5) * TILE - state.player.x, (focus.y + 0.5) * TILE - state.player.y);
        if (dist < 76) {
          const pulse = 0.55 + Math.sin(this.time * 6) * 0.25;
          ctx.strokeStyle = `rgba(255, 245, 190, ${pulse})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(focus.x * TILE + 1, focus.y * TILE + 1, TILE - 2, TILE - 2);
        }
      }

      // 2. COLLECT Y-SORTED DRAWABLES
      const drawables = [];

      // Buildings
      drawables.push({
        sortY: (BUILDINGS.house.y + BUILDINGS.house.h) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.house.x * TILE;
          const by = (BUILDINGS.house.y - 1) * TILE;
          this.drawShadow(ctx, bx + 48, by + 76, 38, 8);
          ctx.drawImage(lighting.isNight ? sprites.houseNight : sprites.houseDay, bx, by);
        },
      });
      drawables.push({
        sortY: (BUILDINGS.coop.y + BUILDINGS.coop.h) * TILE - 1,
        draw: () => {
          const bx = BUILDINGS.coop.x * TILE;
          const by = (BUILDINGS.coop.y - 1) * TILE;
          this.drawShadow(ctx, bx + 40, by + 60, 32, 7);
          ctx.drawImage(sprites.coop, bx, by);
        },
      });
      drawables.push({
        sortY: (BUILDINGS.barn.y + BUILDINGS.barn.h) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.barn.x * TILE;
          const by = (BUILDINGS.barn.y - 0.75) * TILE;
          this.drawShadow(ctx, bx + 48, by + 72, 42, 8);
          ctx.drawImage(sprites.barn, bx, by);
        },
      });
      drawables.push({
        sortY: (BUILDINGS.well.y + BUILDINGS.well.h) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.well.x * TILE;
          const by = (BUILDINGS.well.y - 0.5) * TILE;
          this.drawShadow(ctx, bx + 16, by + 38, 13, 4);
          ctx.drawImage(sprites.well, bx, by);
        },
      });
      drawables.push({
        sortY: (BUILDINGS.shipping.y + 1) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.shipping.x * TILE;
          const by = BUILDINGS.shipping.y * TILE - 8;
          this.drawShadow(ctx, bx + 16, by + 22, 13, 4);
          ctx.drawImage(sprites.shipping, bx, by);
          if (state.shippingBox.length > 0) {
            // Cute golden badge when items await overnight shipping
            const bob = Math.sin(this.time * 4) * 1.5;
            ctx.drawImage(sprites.icons.coin, bx + 10, by - 9 + bob, 12, 12);
          }
        },
      });
      drawables.push({
        sortY: (BUILDINGS.shop.y + BUILDINGS.shop.h) * TILE - 2,
        draw: () => {
          const bx = BUILDINGS.shop.x * TILE;
          const by = (BUILDINGS.shop.y - 0.5) * TILE;
          this.drawShadow(ctx, bx + 32, by + 53, 28, 6);
          ctx.drawImage(sprites.shop, bx, by);
        },
      });

      // Trees
      for (const tr of state.trees) {
        const bx = tr.x * TILE;
        const by = tr.y * TILE - 8;
        const treeIdx = state.seasonIdx === 2 ? 2 : tr.s;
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
          if (t.fence) {
            const fm = FG.world.getFenceMask(state, x, y);
            drawables.push({
              sortY: (y + 1) * TILE - 2,
              draw: () => ctx.drawImage(sprites.fences[fm], x * TILE, y * TILE),
            });
          }
          if (t.wildGrass) {
            drawables.push({
              sortY: (y + 1) * TILE - 4,
              draw: () => {
                const frame = (grassFrame + x + y) % 2;
                ctx.drawImage(sprites.wildGrass[frame], x * TILE, y * TILE);
              },
            });
          }
          if (t.crop) {
            const def = CROPS[t.crop.id];
            const ratio = t.crop.days / def.growDays;
            const stage = ratio >= 1 ? 3 : ratio >= 0.65 ? 2 : ratio >= 0.3 ? 1 : 0;
            const mature = stage === 3;
            drawables.push({
              sortY: (y + 1) * TILE - 2,
              draw: () => {
                const sway = stage >= 2 ? Math.sin(this.time * 2.4 + x * 0.8 + y) * (state.weather === 'breeze' ? 1.3 : 0.6) : 0;
                const drawX = x * TILE + sway;
                const drawY = y * TILE - 8;
                ctx.drawImage(sprites.crops[t.crop.id][stage], Math.round(drawX), drawY);
                if (mature) {
                  // Gentle harvest sparkle!
                  const twinkle = Math.sin(this.time * 5 + x * 2 + y);
                  if (twinkle > 0.35) {
                    ctx.fillStyle = '#fff9b3';
                    ctx.fillRect(x * TILE + 12, y * TILE - 4 + Math.round(Math.sin(this.time * 4 + x)), 2, 2);
                  }
                } else if (t.soil === 1 && state.minuteOfDay >= 10 * 60 && state.weather !== 'rain') {
                  // Gentle water drop reminder
                  const bob = Math.sin(this.time * 3 + x) * 1;
                  ctx.fillStyle = '#58c0f0';
                  ctx.fillRect(x * TILE + 7, y * TILE - 6 + bob, 2, 3);
                  ctx.fillStyle = '#d9f6ff';
                  ctx.fillRect(x * TILE + 7, y * TILE - 5 + bob, 1, 1);
                }
              },
            });
          }
        }
      }

      // Decorations
      for (const d of state.decors) {
        drawables.push({
          sortY: (d.y + 1) * TILE - 2,
          draw: () => {
            const dx = d.x * TILE;
            const dy = d.y * TILE;
            if (d.id === 'flower_bed') ctx.drawImage(sprites.decor.flower_bed, dx, dy);
            else if (d.id === 'hay_bale') {
              this.drawShadow(ctx, dx + 9, dy + 14, 9, 3);
              ctx.drawImage(sprites.decor.hay_bale, dx - 2, dy - 2);
            } else if (d.id === 'lantern') {
              this.drawShadow(ctx, dx + 8, dy + 15, 5, 2);
              ctx.drawImage(lighting.isNight ? sprites.decor.lantern_night : sprites.decor.lantern_day, dx, dy - 8);
            }
          },
        });
      }

      // Ground items (eggs & organic fertilizer)
      for (const item of state.groundItems) {
        drawables.push({
          sortY: item.y,
          draw: () => {
            const bob = Math.sin(this.time * 3 + item.bobPhase) * 1;
            this.drawShadow(ctx, item.x, item.y + 2, 5, 2);
            ctx.drawImage(sprites.icons[item.kind], Math.round(item.x - 6), Math.round(item.y - 10 + bob), 12, 12);
            if (item.kind === 'golden_egg' && Math.sin(this.time * 7 + item.bobPhase) > 0.2) {
              ctx.fillStyle = '#fff9c4';
              ctx.fillRect(Math.round(item.x + 3), Math.round(item.y - 11 + bob), 2, 2);
            }
          },
        });
      }

      // Animals (chickens & cows)
      for (const a of state.animals) {
        drawables.push({
          sortY: a.y,
          draw: () => {
            const isBaby = a.stage === 'baby';
            let pose = 'idle';
            if (a.state === 'sleep') pose = 'sleep';
            else if (a.state === 'walk') pose = Math.floor(a.animTimer * 7) % 2 === 0 ? 'walk' : 'idle';
            else if (a.state === 'peck' || a.state === 'eat') pose = Math.floor(a.animTimer * 4) % 2 === 0 ? (a.kind === 'chicken' ? 'peck' : 'eat') : 'idle';

            const sheet = a.kind === 'chicken'
              ? sprites.chickens[a.variant][isBaby ? 'baby' : 'adult'][pose]
              : sprites.cows[a.variant][isBaby ? 'baby' : 'adult'][pose];

            // Volume-preserving 1-2px squash & stretch bounce!
            const jump = Math.sin(a.bounce * Math.PI) * 5;
            const sqX = a.bounce > 0.05 ? 1 + Math.sin(a.bounce * Math.PI * 2) * 0.1 : 1;
            const sqY = 1 / sqX;
            const drawW = sheet.width * sqX;
            const drawH = sheet.height * sqY;

            this.drawShadow(ctx, a.x, a.y + 1, a.kind === 'cow' ? (isBaby ? 8 : 11) : (isBaby ? 4 : 6), a.kind === 'cow' ? 4 : 2.5);
            ctx.save();
            ctx.translate(Math.round(a.x), Math.round(a.y - jump));
            if ((a.kind === 'chicken' && a.facing === 1) || (a.kind === 'cow' && a.facing === 1)) {
              ctx.scale(-1, 1);
            }
            ctx.drawImage(sheet, -drawW / 2, -drawH + 2, drawW, drawH);
            ctx.restore();

            // Cute overhead bubbles!
            const topY = a.y - (a.kind === 'cow' ? 25 : 18) - jump;
            if (a.state === 'sleep') {
              const zy = Math.sin(this.time * 2 + a.x) * 2;
              ctx.fillStyle = '#fff5d6';
              ctx.font = 'bold 6px sans-serif';
              ctx.fillText('z', a.x + 4, topY + 2 + zy);
              ctx.fillText('Z', a.x + 8, topY - 2 + zy);
            } else if (a.kind === 'cow' && a.productReady) {
              const by = Math.sin(this.time * 4) * 1.5;
              this.drawBubble(ctx, a.x, topY - 2 + by, sprites.icons[a.milkGolden ? 'golden_milk' : 'milk']);
            } else if (!a.fedToday && state.minuteOfDay >= 14 * 60) {
              // Gentle hungry hint bubble
              const by = Math.sin(this.time * 4 + a.y) * 1;
              ctx.fillStyle = '#fff7e8';
              ctx.fillRect(Math.round(a.x - 4), Math.round(topY - 2 + by), 8, 7);
              ctx.fillStyle = '#432b24';
              ctx.fillRect(Math.round(a.x - 3), Math.round(topY + by), 6, 4);
              ctx.fillStyle = '#fffdf7';
              ctx.fillRect(Math.round(a.x - 2), Math.round(topY + 1 + by), 4, 2);
            } else if (!a.pettedToday && state.player && Math.hypot(state.player.x - a.x, state.player.y - a.y) < 38) {
              ctx.drawImage(sprites.icons.heart, Math.round(a.x - 4), Math.round(topY + Math.sin(this.time * 5) * 1.5), 8, 8);
            }
          },
        });
      }

      // Player
      drawables.push({
        sortY: state.player.y,
        draw: () => {
          const p = state.player;
          const step = p.actionTimer > 0 ? 3 : p.step;
          const spr = sprites.player[p.dir][step];
          const jump = Math.sin(p.bounce * Math.PI) * 2.5;
          this.drawShadow(ctx, p.x, p.y + 1, 7, 3);
          ctx.drawImage(spr, Math.round(p.x - 10), Math.round(p.y - 26 - jump));
        },
      });

      drawables.sort((a, b) => a.sortY - b.sortY);
      for (const d of drawables) d.draw();

      // 3. PARTICLES (soil, water, hearts, sparkles, smoke)
      for (const pt of particles.list) {
        const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.save();
        ctx.globalAlpha = pt.kind === 'smoke' ? alpha * 0.45 : alpha;
        if (pt.kind === 'heart') {
          ctx.drawImage(sprites.icons.heart, Math.round(pt.x - 4), Math.round(pt.y - 4), 8, 8);
        } else {
          ctx.fillStyle = pt.color;
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.max(1, Math.round(pt.size)), Math.max(1, Math.round(pt.size)));
        }
        ctx.restore();
      }

      // 4. CLOUDS & WEATHER
      if (state.weather !== 'rain') {
        ctx.fillStyle = 'rgba(22, 52, 42, 0.08)';
        for (const cl of particles.clouds) {
          ctx.beginPath();
          ctx.ellipse(cl.x, cl.y, cl.w * 0.5, cl.h * 0.4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Butterflies (day) or Fireflies (night!)
      for (const am of particles.ambients) {
        if (state.weather === 'rain') continue;
        if (lighting.isNight) {
          const glow = 0.45 + Math.sin(am.phase * 1.4) * 0.45;
          ctx.fillStyle = `rgba(255, 240, 140, ${glow})`;
          ctx.fillRect(Math.round(am.x), Math.round(am.y), 2, 2);
          ctx.fillStyle = `rgba(255, 230, 110, ${glow * 0.25})`;
          ctx.fillRect(Math.round(am.x - 1), Math.round(am.y - 1), 4, 4);
        } else {
          const flap = Math.sin(am.phase * 3) > 0 ? 1 : 0;
          ctx.fillStyle = am.color;
          ctx.fillRect(Math.round(am.x - 1), Math.round(am.y - flap), 2, 2);
          ctx.fillRect(Math.round(am.x + 1), Math.round(am.y - flap), 2, 2);
        }
      }

      // Rain streaks & puddle ripples
      if (state.weather === 'rain') {
        ctx.strokeStyle = 'rgba(205, 236, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const r of particles.rainDrops) {
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - r.len * 0.25, r.y + r.len);
        }
        ctx.stroke();
      }

      // 5. DAY/NIGHT ATMOSPHERE TINT & WARM NIGHT LAMPS
      if (lighting.color && lighting.alpha > 0) {
        ctx.save();
        ctx.globalAlpha = lighting.alpha;
        ctx.fillStyle = lighting.color;
        ctx.fillRect(0, 0, MAP_W * TILE, MAP_H * TILE);
        ctx.restore();
      }

      if (lighting.isNight) {
        const drawGlow = (gx, gy, r) => {
          const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
          g.addColorStop(0, 'rgba(255, 224, 130, 0.36)');
          g.addColorStop(1, 'rgba(255, 200, 90, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(gx, gy, r, 0, Math.PI * 2);
          ctx.fill();
        };
        // Farmhouse windows & porch lamp
        drawGlow((BUILDINGS.house.x + 3) * TILE, (BUILDINGS.house.y + 3) * TILE, 54);
        drawGlow((BUILDINGS.house.x + 4.5) * TILE, (BUILDINGS.house.y + 3) * TILE, 42);
        // Decorative lanterns
        for (const d of state.decors) {
          if (d.id === 'lantern') {
            drawGlow((d.x + 0.5) * TILE, d.y * TILE + 2, 46);
          }
        }
      }

      // 6. FLOATING POPUP TEXT
      ctx.font = 'bold 7px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      for (const f of particles.floats) {
        const a = Math.max(0, Math.min(1, f.life / f.maxLife));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = '#432b24';
        ctx.fillText(f.text, Math.round(f.x), Math.round(f.y + 1));
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
        ctx.restore();
      }

      ctx.restore();
      ctx.restore();
    }

    drawShadow(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(48, 36, 28, 0.22)';
      ctx.beginPath();
      ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawBubble(ctx, cx, cy, iconCanvas) {
      const bx = Math.round(cx - 7);
      const by = Math.round(cy - 12);
      ctx.fillStyle = '#432b24';
      ctx.fillRect(bx, by + 1, 14, 12);
      ctx.fillRect(bx + 1, by, 12, 14);
      ctx.fillStyle = '#fffaf0';
      ctx.fillRect(bx + 1, by + 1, 12, 12);
      ctx.drawImage(iconCanvas, bx + 2, by + 2, 10, 10);
    }
  }

  FG.Renderer = Renderer;
})();
