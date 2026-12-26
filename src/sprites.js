(() => {
  const FG = (window.FarmGame = window.FarmGame || {});
  const { PAL, ANIMALS } = FG.CONST;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return { c, ctx };
  }

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function dot(ctx, x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  // Round-rect pixel helper
  function rbox(ctx, x, y, w, h, fill, outline) {
    if (outline) {
      px(ctx, x + 1, y, w - 2, h, outline);
      px(ctx, x, y + 1, w, h - 2, outline);
    }
    if (fill) {
      px(ctx, x + 1, y + 1, w - 2, h - 2, fill);
    }
  }

  // Add subtle 4-neighbor warm brown outline around opaque pixels
  function autoOutline(canvas, outlineColor = PAL.outline) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.fillStyle = outlineColor;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = data[(y * w + x) * 4 + 3];
        if (a > 0) continue;
        const n = y > 0 && data[((y - 1) * w + x) * 4 + 3] > 0;
        const s = y < h - 1 && data[((y + 1) * w + x) * 4 + 3] > 0;
        const e = x < w - 1 && data[(y * w + x + 1) * 4 + 3] > 0;
        const we = x > 0 && data[(y * w + x - 1) * 4 + 3] > 0;
        if (n || s || e || we) octx.fillRect(x, y, 1, 1);
      }
    }
    octx.drawImage(canvas, 0, 0);
    return out;
  }

  // ---------------- TILES (16x16) ----------------
  function buildGrassTiles() {
    const variants = [];
    for (let v = 0; v < 4; v++) {
      const { c, ctx } = makeCanvas(16, 16);
      px(ctx, 0, 0, 16, 16, PAL.grass1);
      // Soft painterly patches
      if (v === 0) {
        px(ctx, 2, 3, 5, 3, PAL.grass3);
        px(ctx, 9, 10, 5, 3, PAL.grass2);
        dot(ctx, 4, 12, PAL.grassShade);
        dot(ctx, 5, 11, PAL.grassShade);
        dot(ctx, 12, 4, PAL.grass3);
      } else if (v === 1) {
        px(ctx, 1, 9, 6, 4, PAL.grass2);
        px(ctx, 8, 2, 6, 3, PAL.grass3);
        dot(ctx, 3, 4, PAL.grassShade);
        dot(ctx, 11, 12, PAL.grass3);
      } else if (v === 2) {
        px(ctx, 4, 5, 7, 5, PAL.grass2);
        dot(ctx, 2, 2, PAL.grass3);
        dot(ctx, 13, 13, PAL.grassShade);
        // Tiny clover
        dot(ctx, 11, 6, '#58aa58');
        dot(ctx, 12, 5, '#8ee07b');
        dot(ctx, 10, 5, '#8ee07b');
      } else {
        // Tiny sunlit wildflower
        px(ctx, 3, 2, 4, 3, PAL.grass3);
        px(ctx, 10, 11, 4, 3, PAL.grass2);
        dot(ctx, 7, 9, '#fff7dc');
        dot(ctx, 6, 8, '#fff7dc');
        dot(ctx, 8, 8, '#fff7dc');
        dot(ctx, 7, 7, '#fff7dc');
        dot(ctx, 7, 8, '#ffd45e');
        dot(ctx, 7, 10, '#4f9e53');
      }
      variants.push(c);
    }
    return variants;
  }

  function buildDirtTile(mask) {
    // mask: 1=N, 2=E, 4=S, 8=W connected to dirt
    const { c, ctx } = makeCanvas(16, 16);
    px(ctx, 0, 0, 16, 16, PAL.grass1);
    const n = (mask & 1) !== 0;
    const e = (mask & 2) !== 0;
    const s = (mask & 4) !== 0;
    const w = (mask & 8) !== 0;

    const top = n ? 0 : 2;
    const bot = s ? 16 : 14;
    const left = w ? 0 : 2;
    const right = e ? 16 : 14;

    // Outer edge bevel
    px(ctx, left, top, right - left, bot - top, PAL.dirtEdge);
    // Inner light path
    px(ctx, left + (w ? 0 : 1), top + (n ? 0 : 1), (right - left) - (w ? 0 : 1) - (e ? 0 : 1), (bot - top) - (n ? 0 : 1) - (s ? 0 : 1), PAL.dirtLight);

    // Round corners softly
    if (!n && !w) { px(ctx, 0, 0, 3, 2, PAL.grass1); dot(ctx, 2, 2, PAL.grass1); dot(ctx, 3, 2, PAL.dirtEdge); }
    if (!n && !e) { px(ctx, 13, 0, 3, 2, PAL.grass1); dot(ctx, 13, 2, PAL.grass1); dot(ctx, 12, 2, PAL.dirtEdge); }
    if (!s && !w) { px(ctx, 0, 14, 3, 2, PAL.grass1); dot(ctx, 2, 13, PAL.grass1); dot(ctx, 3, 13, PAL.dirtEdge); }
    if (!s && !e) { px(ctx, 13, 14, 3, 2, PAL.grass1); dot(ctx, 13, 13, PAL.grass1); dot(ctx, 12, 13, PAL.dirtEdge); }

    // Cute pebbles & texture
    px(ctx, 4, 5, 2, 1, PAL.dirtMid);
    px(ctx, 10, 9, 2, 1, PAL.dirtMid);
    dot(ctx, 7, 11, '#f7dfb6');
    dot(ctx, 9, 4, '#f7dfb6');
    return c;
  }

  function buildSoilTile(wet, mask = 0) {
    // mask: 1=N, 2=E, 4=S, 8=W adjacent soil tile
    const { c, ctx } = makeCanvas(16, 16);
    const n = (mask & 1) !== 0;
    const e = (mask & 2) !== 0;
    const s = (mask & 4) !== 0;
    const w = (mask & 8) !== 0;

    const base = wet ? PAL.soilWet1 : PAL.soilDry1;
    const furrow = wet ? PAL.soilWet2 : PAL.soilDry2;
    const rim = wet ? '#4a2b1f' : '#8d5932';
    const hi = wet ? '#966651' : '#d5a06d';

    px(ctx, 0, 0, 16, 16, PAL.grass1);
    const top = n ? 0 : 1;
    const bot = s ? 16 : 15;
    const left = w ? 0 : 1;
    const right = e ? 16 : 15;
    px(ctx, left, top, right - left, bot - top, rim);
    px(ctx, left + (w ? 0 : 1), top + (n ? 0 : 1), (right - left) - (w ? 0 : 1) - (e ? 0 : 1), (bot - top) - (n ? 0 : 1) - (s ? 0 : 1), base);

    // Round outer corners smoothly when unattached
    if (!n && !w) { dot(ctx, 1, 1, PAL.grass1); dot(ctx, 2, 2, rim); }
    if (!n && !e) { dot(ctx, 14, 1, PAL.grass1); dot(ctx, 13, 2, rim); }
    if (!s && !w) { dot(ctx, 1, 14, PAL.grass1); dot(ctx, 2, 13, rim); }
    if (!s && !e) { dot(ctx, 14, 14, PAL.grass1); dot(ctx, 13, 13, rim); }

    // Continuous neat furrow stripes
    for (let y = 3; y <= 12; y += 4) {
      px(ctx, w ? 0 : 2, y, (e ? 16 : 14) - (w ? 0 : 2), 1, furrow);
      px(ctx, w ? 0 : 2, y + 1, (e ? 16 : 14) - (w ? 0 : 2), 1, hi);
    }
    if (wet) {
      dot(ctx, 4, 5, '#8dbad4');
      dot(ctx, 11, 10, '#8dbad4');
    } else {
      dot(ctx, 3, 2, '#d9ab7d');
      dot(ctx, 12, 13, '#8d5932');
    }
    return c;
  }

  function buildWaterFrames() {
    const frames = [];
    for (let f = 0; f < 4; f++) {
      const { c, ctx } = makeCanvas(16, 16);
      px(ctx, 0, 0, 16, 16, PAL.water1);
      // Soft moving wave bands
      const off = f * 2;
      px(ctx, (2 + off) % 16, 3, 5, 1, PAL.waterFoam);
      px(ctx, (9 + off) % 16, 8, 4, 1, PAL.waterFoam);
      px(ctx, (1 + off) % 16, 13, 6, 1, PAL.water2);
      px(ctx, (8 + off) % 16, 5, 5, 1, PAL.water2);
      px(ctx, (4 + f) % 16, 11, 3, 1, PAL.waterDeep);
      frames.push(c);
    }
    return frames;
  }

  function buildBridgeTile(side = 'mid') {
    const { c, ctx } = makeCanvas(16, 16);
    px(ctx, 0, 0, 16, 16, PAL.water1);
    // Horizontal plank deck spanning North-South across creek
    px(ctx, 0, 0, 16, 16, PAL.woodDark);
    for (let y = 0; y < 16; y += 4) {
      px(ctx, 0, y, 16, 3, (y / 4) % 2 === 0 ? PAL.woodLight : '#be8755');
      px(ctx, 0, y + 2, 16, 1, PAL.woodMid);
      dot(ctx, 3, y + 1, PAL.woodDark);
      dot(ctx, 12, y + 1, PAL.woodDark);
    }
    // Sturdy vertical side railings on outer left / right bridge columns!
    if (side === 'left') {
      px(ctx, 0, 0, 3, 16, PAL.woodDark);
      px(ctx, 1, 0, 2, 16, PAL.woodMid);
      px(ctx, 0, 2, 3, 4, PAL.woodLight);
      px(ctx, 0, 10, 3, 4, PAL.woodLight);
      px(ctx, 0, 2, 3, 1, '#f2d9ae');
      px(ctx, 0, 10, 3, 1, '#f2d9ae');
    } else if (side === 'right') {
      px(ctx, 13, 0, 3, 16, PAL.woodDark);
      px(ctx, 13, 0, 2, 16, PAL.woodMid);
      px(ctx, 13, 2, 3, 4, PAL.woodLight);
      px(ctx, 13, 10, 3, 4, PAL.woodLight);
      px(ctx, 13, 2, 3, 1, '#f2d9ae');
      px(ctx, 13, 10, 3, 1, '#f2d9ae');
    }
    return c;
  }

  function buildWildGrassFrames() {
    const frames = [];
    for (let f = 0; f < 2; f++) {
      const { c, ctx } = makeCanvas(16, 16);
      const sway = f === 0 ? 0 : 1;
      // Back dark blades
      px(ctx, 3 + sway, 6, 1, 7, '#3f8a4c');
      px(ctx, 7 + sway, 5, 1, 8, '#3f8a4c');
      px(ctx, 11 + sway, 6, 1, 7, '#3f8a4c');
      // Bright front blades
      px(ctx, 2, 10, 2, 4, '#59b559');
      px(ctx, 4 + sway, 7, 2, 6, '#71cf64');
      px(ctx, 6, 9, 2, 5, '#4ea353');
      px(ctx, 8 + sway, 6, 2, 7, '#8be072');
      px(ctx, 10, 9, 2, 5, '#59b559');
      px(ctx, 12 + sway, 8, 2, 5, '#78d668');
      // Sun tips
      dot(ctx, 4 + sway, 6, '#c5f299');
      dot(ctx, 9 + sway, 5, '#c5f299');
      frames.push(c);
    }
    return frames;
  }

  function buildFenceTile(mask = 10) {
    // mask: 1=N, 2=E, 4=S, 8=W
    const { c, ctx } = makeCanvas(16, 16);
    const n = (mask & 1) !== 0;
    const e = (mask & 2) !== 0;
    const s = (mask & 4) !== 0;
    const w = (mask & 8) !== 0;

    // Horizontal rails (East / West)
    if (w) {
      px(ctx, 0, 5, 8, 3, PAL.woodDark);
      px(ctx, 0, 6, 8, 1, PAL.woodLight);
      px(ctx, 0, 10, 8, 3, PAL.woodDark);
      px(ctx, 0, 11, 8, 1, PAL.woodLight);
    }
    if (e) {
      px(ctx, 8, 5, 8, 3, PAL.woodDark);
      px(ctx, 8, 6, 8, 1, PAL.woodLight);
      px(ctx, 8, 10, 8, 3, PAL.woodDark);
      px(ctx, 8, 11, 8, 1, PAL.woodLight);
    }
    // Vertical rails (North / South)
    if (n) {
      px(ctx, 6, 0, 4, 8, PAL.woodDark);
      px(ctx, 7, 0, 2, 8, PAL.woodLight);
    }
    if (s) {
      px(ctx, 6, 8, 4, 8, PAL.woodDark);
      px(ctx, 7, 8, 2, 8, PAL.woodLight);
    }
    // Center sturdy wooden post with sunlit cap
    rbox(ctx, 5, 2, 6, 13, PAL.woodMid, PAL.woodDark);
    px(ctx, 6, 3, 2, 10, PAL.woodLight);
    px(ctx, 6, 3, 4, 1, '#ebd0a2');
    return c;
  }

  // ---------------- BUILDINGS ----------------
  function buildFarmhouse(nightGlow = false) {
    // 96x80 px (6x5 tiles)
    const { c, ctx } = makeCanvas(96, 80);

    // Stone chimney
    rbox(ctx, 68, 4, 12, 20, PAL.stoneMid, PAL.outline);
    px(ctx, 69, 5, 4, 16, PAL.stoneLight);
    px(ctx, 66, 2, 16, 4, PAL.outline);
    px(ctx, 67, 3, 14, 2, PAL.stoneLight);

    // Roof base silhouette (coral tile cottage)
    px(ctx, 8, 24, 80, 22, PAL.outline);
    px(ctx, 12, 18, 72, 10, PAL.outline);
    px(ctx, 18, 12, 60, 8, PAL.outline);
    px(ctx, 24, 8, 48, 6, PAL.outline);

    // Roof layers with scallop shingles
    px(ctx, 25, 9, 46, 5, PAL.roofRedLight);
    px(ctx, 19, 13, 58, 7, PAL.roofRed);
    px(ctx, 13, 19, 70, 9, PAL.roofRed);
    px(ctx, 9, 25, 78, 19, PAL.roofRed);
    for (let y = 14; y < 42; y += 6) {
      px(ctx, 11, y + 4, 74, 2, PAL.roofRedDark);
      for (let x = 12; x < 84; x += 8) {
        dot(ctx, x, y + 1, PAL.roofRedLight);
        dot(ctx, x + 1, y + 1, PAL.roofRedLight);
      }
    }
    // Cute roof eaves trim
    px(ctx, 7, 42, 82, 4, PAL.outline);
    px(ctx, 8, 43, 80, 2, PAL.cream);

    // Cream cottage wall
    px(ctx, 12, 46, 72, 29, PAL.outline);
    px(ctx, 13, 46, 70, 27, PAL.cream);
    px(ctx, 13, 46, 70, 3, PAL.creamShade); // roof shadow

    // Timber beams
    px(ctx, 13, 46, 4, 27, PAL.woodMid);
    px(ctx, 79, 46, 4, 27, PAL.woodMid);
    px(ctx, 13, 69, 70, 4, PAL.stoneMid);
    px(ctx, 13, 69, 70, 1, PAL.stoneLight);

    // Left cute dormer window on roof
    rbox(ctx, 25, 19, 16, 15, PAL.cream, PAL.outline);
    px(ctx, 23, 17, 20, 4, PAL.roofRedDark);
    px(ctx, 25, 16, 16, 2, PAL.roofRedLight);
    px(ctx, 28, 22, 10, 9, PAL.outline);
    px(ctx, 29, 23, 8, 7, nightGlow ? '#ffd86e' : '#8ed2f0');
    px(ctx, 32, 23, 2, 7, PAL.cream);
    px(ctx, 29, 26, 8, 1, PAL.cream);

    // Main windows (left & right)
    const drawWin = (wx, wy) => {
      rbox(ctx, wx, wy, 16, 15, PAL.woodMid, PAL.outline);
      px(ctx, wx + 2, wy + 2, 12, 10, PAL.outline);
      px(ctx, wx + 3, wy + 3, 10, 8, nightGlow ? '#ffdd73' : '#95d9f4');
      if (!nightGlow) {
        px(ctx, wx + 4, wy + 4, 3, 2, '#eefaff');
      }
      px(ctx, wx + 7, wy + 3, 2, 8, PAL.woodLight);
      px(ctx, wx + 3, wy + 6, 10, 1, PAL.woodLight);
      // Flower box!
      px(ctx, wx + 1, wy + 13, 14, 3, PAL.woodDark);
      px(ctx, wx + 2, wy + 12, 12, 2, '#5eb959');
      dot(ctx, wx + 4, wy + 11, '#ff809a');
      dot(ctx, wx + 7, wy + 11, '#ffe36e');
      dot(ctx, wx + 11, wy + 11, '#ff809a');
    };
    drawWin(21, 51);
    drawWin(59, 51);

    // Arched Wooden Front Door
    rbox(ctx, 41, 52, 14, 21, PAL.woodDark, PAL.outline);
    px(ctx, 43, 54, 10, 18, PAL.woodMid);
    px(ctx, 44, 55, 8, 16, PAL.woodLight);
    px(ctx, 47, 54, 2, 18, PAL.woodMid);
    px(ctx, 50, 62, 2, 2, PAL.gold); // brass knob

    // Porch steps & welcome mat
    px(ctx, 37, 73, 22, 6, PAL.outline);
    px(ctx, 38, 74, 20, 4, PAL.woodLight);
    px(ctx, 41, 74, 14, 3, '#e47a66');
    px(ctx, 43, 75, 10, 1, '#fff0d1');

    // Hanging porch lantern
    px(ctx, 56, 47, 1, 4, PAL.outline);
    rbox(ctx, 54, 50, 5, 6, nightGlow ? '#ffe680' : '#f7d58b', PAL.outline);
    // Climbing ivy accent on left timber corner + chimney brick texture
    px(ctx, 72, 9, 4, 1, PAL.stoneDark);
    px(ctx, 75, 14, 3, 1, PAL.stoneDark);
    px(ctx, 14, 48, 3, 12, '#53a656');
    dot(ctx, 17, 50, '#78cf69'); dot(ctx, 13, 54, '#78cf69'); dot(ctx, 15, 58, '#ff99b0');
    return c;
  }

  function buildCoop() {
    // 80x64 px (5x4 tiles)
    const { c, ctx } = makeCanvas(80, 64);

    // Cute pitched coop roof
    px(ctx, 6, 18, 68, 20, PAL.outline);
    px(ctx, 12, 11, 56, 9, PAL.outline);
    px(ctx, 20, 6, 40, 7, PAL.outline);

    px(ctx, 21, 7, 38, 6, '#f6a77e');
    px(ctx, 13, 12, 54, 8, '#eb865e');
    px(ctx, 7, 19, 66, 17, '#de6f4b');
    for (let y = 20; y < 35; y += 5) {
      px(ctx, 8, y + 3, 64, 1, '#b84c32');
    }
    // White fascia
    px(ctx, 6, 35, 68, 3, PAL.cream);

    // Coop wooden wall
    px(ctx, 10, 38, 60, 22, PAL.outline);
    px(ctx, 11, 38, 58, 20, '#fff2d8');
    // Vertical planks
    for (let x = 16; x < 68; x += 6) {
      px(ctx, x, 39, 1, 18, '#e3cea9');
    }
    px(ctx, 11, 54, 58, 4, '#c48f5c');

    // Chicken emblem sign above door
    rbox(ctx, 33, 21, 14, 12, PAL.cream, PAL.outline);
    px(ctx, 37, 25, 6, 5, '#fffdf7');
    dot(ctx, 39, 24, '#e4584c');
    dot(ctx, 43, 27, '#f2a13e');
    dot(ctx, 41, 26, PAL.outline);

    // Arch chicken door & ramp
    px(ctx, 32, 43, 16, 16, PAL.outline);
    px(ctx, 34, 45, 12, 13, '#57372a');
    // Cute straw ramp
    px(ctx, 31, 57, 18, 5, PAL.outline);
    px(ctx, 32, 58, 16, 3, '#e8bf6a');
    px(ctx, 34, 59, 12, 1, '#f7da8c');

    // Side window
    rbox(ctx, 16, 43, 10, 9, '#94d5f0', PAL.outline);
    px(ctx, 20, 44, 1, 7, PAL.cream);
    px(ctx, 17, 47, 8, 1, PAL.cream);
    rbox(ctx, 54, 43, 10, 9, '#94d5f0', PAL.outline);
    px(ctx, 58, 44, 1, 7, PAL.cream);
    px(ctx, 55, 47, 8, 1, PAL.cream);

    // Side nest box with hay
    rbox(ctx, 56, 50, 14, 10, PAL.woodMid, PAL.outline);
    px(ctx, 57, 51, 12, 4, '#f2cc6b');
    return c;
  }

  function buildBarn() {
    // 96x76 px (6x4.75 tiles)
    const { c, ctx } = makeCanvas(96, 76);

    // Gambrel anime barn roof (sky blue-teal classic contrast OR warm red)
    px(ctx, 4, 24, 88, 18, PAL.outline);
    px(ctx, 10, 14, 76, 12, PAL.outline);
    px(ctx, 20, 6, 56, 10, PAL.outline);
    px(ctx, 30, 2, 36, 6, PAL.outline);

    px(ctx, 31, 3, 34, 5, PAL.roofBlueLight);
    px(ctx, 21, 7, 54, 9, PAL.roofBlue);
    px(ctx, 11, 15, 74, 11, PAL.roofBlue);
    px(ctx, 5, 25, 86, 15, PAL.roofBlue);
    for (let y = 16; y < 38; y += 6) {
      px(ctx, 7, y + 3, 82, 2, PAL.roofBlueDark);
    }
    px(ctx, 4, 39, 88, 4, PAL.cream);

    // Barn wall (warm honey timber + cream trim)
    px(ctx, 8, 43, 80, 29, PAL.outline);
    px(ctx, 9, 43, 78, 27, '#e89d6b');
    for (let x = 14; x < 86; x += 6) {
      px(ctx, x, 44, 1, 25, '#cf7d4e');
    }
    px(ctx, 9, 43, 5, 27, PAL.cream);
    px(ctx, 82, 43, 5, 27, PAL.cream);

    // Hay loft window with peeking hay
    rbox(ctx, 40, 21, 16, 13, '#573628', PAL.outline);
    px(ctx, 42, 29, 12, 3, '#f2cc6b');
    px(ctx, 44, 27, 8, 3, '#f9dd8a');
    // X-trim border
    px(ctx, 40, 21, 16, 1, PAL.cream);
    px(ctx, 40, 33, 16, 1, PAL.cream);

    // Wide open double barn doors
    px(ctx, 33, 47, 30, 25, PAL.outline);
    px(ctx, 35, 49, 26, 22, '#5a3829');
    // Left door leaf swung open
    rbox(ctx, 25, 48, 10, 23, PAL.cream, PAL.outline);
    px(ctx, 27, 50, 6, 19, '#d66b56');
    // Right door leaf swung open
    rbox(ctx, 61, 48, 10, 23, PAL.cream, PAL.outline);
    px(ctx, 63, 50, 6, 19, '#d66b56');
    // Hay inside
    px(ctx, 36, 65, 24, 6, '#e8bc5c');
    px(ctx, 38, 64, 18, 2, '#f9dd8a');

    // Cute cow-bell emblem
    px(ctx, 45, 41, 6, 5, PAL.goldDark);
    px(ctx, 46, 42, 4, 3, PAL.gold);
    return c;
  }

  function buildWell() {
    // 32x40 px
    const { c, ctx } = makeCanvas(32, 40);
    // Support posts
    px(ctx, 5, 11, 3, 18, PAL.outline);
    px(ctx, 6, 12, 1, 16, PAL.woodLight);
    px(ctx, 24, 11, 3, 18, PAL.outline);
    px(ctx, 25, 12, 1, 16, PAL.woodLight);
    // Roof
    px(ctx, 2, 7, 28, 7, PAL.outline);
    px(ctx, 5, 3, 22, 5, PAL.outline);
    px(ctx, 6, 4, 20, 4, PAL.roofBlueLight);
    px(ctx, 3, 8, 26, 5, PAL.roofBlue);
    px(ctx, 3, 12, 26, 2, PAL.roofBlueDark);
    // Hanging rope & bucket
    px(ctx, 15, 13, 2, 8, '#c9a66b');
    rbox(ctx, 13, 19, 6, 5, PAL.woodMid, PAL.outline);
    // Stone base ring
    rbox(ctx, 2, 22, 28, 16, PAL.stoneMid, PAL.outline);
    px(ctx, 4, 24, 24, 7, PAL.waterDeep);
    px(ctx, 6, 25, 18, 4, PAL.water1);
    px(ctx, 8, 26, 7, 1, PAL.waterFoam);
    px(ctx, 4, 32, 24, 4, PAL.stoneLight);
    px(ctx, 10, 32, 1, 5, PAL.stoneDark);
    px(ctx, 21, 32, 1, 5, PAL.stoneDark);
    return c;
  }

  function buildShippingBox() {
    // 32x24 px
    const { c, ctx } = makeCanvas(32, 24);
    rbox(ctx, 2, 5, 28, 17, PAL.woodMid, PAL.outline);
    px(ctx, 4, 7, 24, 5, PAL.woodLight);
    px(ctx, 3, 11, 26, 2, PAL.woodDark);
    // Golden coin emblem on front
    rbox(ctx, 12, 13, 8, 7, PAL.gold, PAL.outline);
    px(ctx, 14, 15, 4, 3, '#fff5b8');
    // Hinges
    px(ctx, 7, 10, 3, 2, PAL.stoneLight);
    px(ctx, 22, 10, 3, 2, PAL.stoneLight);
    return c;
  }

  function buildShopKiosk() {
    // 64x56 px (4x3.5 tiles)
    const { c, ctx } = makeCanvas(64, 56);
    // Wooden poles
    px(ctx, 7, 18, 4, 32, PAL.outline);
    px(ctx, 8, 19, 2, 30, PAL.woodLight);
    px(ctx, 53, 18, 4, 32, PAL.outline);
    px(ctx, 54, 19, 2, 30, PAL.woodLight);

    // Display counter
    rbox(ctx, 4, 34, 56, 20, PAL.woodMid, PAL.outline);
    px(ctx, 5, 34, 54, 5, PAL.woodLight);
    px(ctx, 6, 35, 52, 2, '#eac290');
    // Cute goods on counter (seed packets + bell)
    rbox(ctx, 11, 27, 8, 9, '#ffd6df', PAL.outline);
    dot(ctx, 14, 31, '#e86f8b');
    rbox(ctx, 21, 27, 8, 9, '#ffe9a8', PAL.outline);
    dot(ctx, 24, 31, '#d99a26');
    rbox(ctx, 31, 27, 8, 9, '#d8f5c7', PAL.outline);
    dot(ctx, 34, 31, '#55b04f');
    // Golden shop bell
    rbox(ctx, 46, 29, 7, 6, PAL.gold, PAL.outline);
    dot(ctx, 49, 28, PAL.outline);

    // Striped anime awning (coral & cream)
    px(ctx, 2, 6, 60, 15, PAL.outline);
    for (let x = 3; x < 61; x += 8) {
      const col = ((x - 3) / 8) % 2 === 0 ? PAL.roofRed : PAL.cream;
      px(ctx, x, 7, 8, 12, col);
      // Scallop bottom
      px(ctx, x + 1, 19, 6, 2, col);
      px(ctx, x + 1, 21, 6, 1, PAL.outline);
    }
    px(ctx, 3, 7, 58, 2, 'rgba(255,255,255,0.35)');

    // Wooden signboard + festive mini bunting & flower bucket!
    rbox(ctx, 18, 41, 28, 10, PAL.cream, PAL.outline);
    px(ctx, 22, 45, 20, 2, PAL.woodMid);
    dot(ctx, 20, 43, PAL.gold); dot(ctx, 43, 43, PAL.gold);
    px(ctx, 54, 44, 6, 8, PAL.woodMid);
    px(ctx, 53, 40, 8, 5, '#59b559');
    dot(ctx, 55, 41, '#ff85a2'); dot(ctx, 58, 42, '#ffe36e');
    return c;
  }

  // ---------------- TREES & DECOR ----------------
  function snapAlpha(canvas, threshold = 128) {
    const ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < threshold) {
        d[i + 3] = 0;
      } else {
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  function buildTree(hueShift = 0) {
    // 48x56 px lush fluffy anime oak tree (crisp quantized pixels!)
    const { c, ctx } = makeCanvas(48, 56);
    const dark = hueShift === 2 ? '#b85a3a' : '#3d8b4d';
    const mid = hueShift === 2 ? '#de7f4b' : '#63bd5c';
    const hi = hueShift === 2 ? '#f7b46a' : '#95e272';
    const top = hueShift === 2 ? '#ffd98a' : '#c0f293';

    // Trunk
    rbox(ctx, 19, 34, 10, 20, PAL.woodMid, PAL.outline);
    px(ctx, 20, 35, 3, 17, PAL.woodLight);
    px(ctx, 26, 37, 2, 14, PAL.woodDark);
    // Root flare
    px(ctx, 16, 51, 16, 3, PAL.outline);
    px(ctx, 17, 52, 14, 1, PAL.woodMid);

    // Foliage puffs snapped to crisp 1-bit alpha before warm outline
    const canopy = makeCanvas(48, 56);
    const k = canopy.ctx;
    const blob = (cx, cy, r, col) => {
      k.fillStyle = col;
      k.beginPath();
      k.arc(cx, cy, r, 0, Math.PI * 2);
      k.fill();
    };
    blob(24, 21, 17, dark);
    blob(13, 25, 11, dark);
    blob(35, 25, 11, dark);
    blob(24, 19, 15, mid);
    blob(14, 23, 9, mid);
    blob(34, 23, 9, mid);
    blob(21, 14, 11, hi);
    blob(14, 19, 6, hi);
    blob(31, 17, 7, hi);
    blob(20, 11, 6, top);
    snapAlpha(canopy.c, 128);
    // Crisp little blossoms in spring!
    if (hueShift === 0) {
      px(k, 16, 20, 2, 1, '#ffd4e3'); dot(k, 17, 19, '#fff2f7');
      px(k, 31, 22, 2, 1, '#ffd4e3'); dot(k, 27, 13, '#fff2f7');
      dot(k, 22, 25, '#ffd4e3');
    }
    // Crisp sunlit leaf accents
    px(k, 12, 26, 2, 1, dark);
    px(k, 28, 28, 3, 1, dark);
    px(k, 25, 11, 2, 1, top);
    const outlined = autoOutline(canopy.c, PAL.outline);
    ctx.drawImage(outlined, 0, 0);
    return c;
  }

  function buildDecorFlower() {
    const { c, ctx } = makeCanvas(16, 16);
    rbox(ctx, 2, 6, 12, 9, PAL.woodMid, PAL.outline);
    px(ctx, 3, 7, 10, 4, PAL.soilWet1);
    px(ctx, 3, 5, 10, 3, '#5cb858');
    // Pink/yellow/white blossoms
    px(ctx, 4, 3, 3, 3, '#ff89a6'); dot(ctx, 5, 4, '#fff2a6');
    px(ctx, 9, 2, 3, 3, '#fff4cf'); dot(ctx, 10, 3, '#ffba42');
    px(ctx, 7, 5, 2, 2, '#92dcff');
    return c;
  }

  function buildDecorLantern(lit = true) {
    const { c, ctx } = makeCanvas(16, 24);
    px(ctx, 7, 8, 2, 14, PAL.outline);
    px(ctx, 7, 8, 1, 13, PAL.stoneMid);
    rbox(ctx, 5, 20, 6, 3, PAL.stoneMid, PAL.outline);
    px(ctx, 4, 3, 8, 3, PAL.outline);
    px(ctx, 5, 4, 6, 1, PAL.stoneLight);
    rbox(ctx, 5, 6, 6, 6, lit ? '#ffdf78' : '#e0d3be', PAL.outline);
    if (lit) px(ctx, 7, 8, 2, 2, '#fff9d6');
    return c;
  }

  function buildDecorHayBale() {
    const { c, ctx } = makeCanvas(20, 18);
    rbox(ctx, 1, 4, 18, 13, '#e8bc5c', PAL.outline);
    px(ctx, 3, 5, 14, 5, '#f9dc84');
    px(ctx, 5, 4, 2, 13, '#b8763c'); // twine
    px(ctx, 13, 4, 2, 13, '#b8763c');
    dot(ctx, 3, 12, '#c8923d');
    dot(ctx, 15, 11, '#c8923d');
    return c;
  }

  // ---------------- PLAYER (20x28) ----------------
  function buildPlayerFrame(dir, step) {
    // dir: 0=down, 1=up, 2=left, 3=right; step: 0=idle, 1=walkA, 2=walkB, 3=action
    const { c, ctx } = makeCanvas(20, 28);
    const bob = step === 1 || step === 2 ? -1 : 0;
    const legL = step === 1 ? -1 : step === 2 ? 1 : 0;
    const legR = step === 1 ? 1 : step === 2 ? -1 : 0;

    // Legs & warm brown boots
    px(ctx, 6, 22 + legL, 3, 4, '#5e88b8');
    px(ctx, 11, 22 + legR, 3, 4, '#5e88b8');
    px(ctx, 6, 25 + legL, 3, 2, '#7d4a31');
    px(ctx, 11, 25 + legR, 3, 2, '#7d4a31');

    // Overalls body
    px(ctx, 5, 15 + bob, 10, 8, '#fff7e6'); // cream shirt
    px(ctx, 6, 17 + bob, 8, 6, '#5c96cc'); // denim overalls
    px(ctx, 6, 15 + bob, 2, 3, '#5c96cc'); // straps
    px(ctx, 12, 15 + bob, 2, 3, '#5c96cc');
    dot(ctx, 7, 18 + bob, '#ffd966'); // brass buttons
    dot(ctx, 12, 18 + bob, '#ffd966');

    // Arms
    const armOff = step === 3 ? -3 : step === 1 ? 1 : step === 2 ? -1 : 0;
    px(ctx, 3, 16 + bob + armOff, 2, 5, '#fff7e6');
    px(ctx, 3, 20 + bob + armOff, 2, 2, '#ffd6b8');
    px(ctx, 15, 16 + bob - armOff, 2, 5, '#fff7e6');
    px(ctx, 15, 20 + bob - armOff, 2, 2, '#ffd6b8');

    // Head
    px(ctx, 5, 7 + bob, 10, 8, '#ffdfc4');
    // Hair back/sides
    px(ctx, 4, 6 + bob, 12, 6, '#7a4b37');
    if (dir === 0) {
      // Soft anime bangs & eyes
      px(ctx, 5, 9 + bob, 10, 6, '#ffdfc4');
      px(ctx, 5, 7 + bob, 10, 3, '#7a4b37');
      px(ctx, 6, 10 + bob, 2, 2, '#432b24');
      px(ctx, 12, 10 + bob, 2, 2, '#432b24');
      dot(ctx, 6, 10 + bob, '#fff'); // eye sparkle
      dot(ctx, 12, 10 + bob, '#fff');
      // Rosy cheeks!
      dot(ctx, 5, 12 + bob, '#ff9aa8');
      dot(ctx, 14, 12 + bob, '#ff9aa8');
      px(ctx, 9, 13 + bob, 2, 1, '#d97a72');
    } else if (dir === 1) {
      // Hair back view
      px(ctx, 5, 7 + bob, 10, 8, '#7a4b37');
      px(ctx, 6, 9 + bob, 8, 5, '#663c2c');
    } else if (dir === 2) {
      px(ctx, 5, 9 + bob, 9, 6, '#ffdfc4');
      px(ctx, 6, 7 + bob, 9, 3, '#7a4b37');
      px(ctx, 6, 10 + bob, 2, 2, '#432b24');
      dot(ctx, 6, 10 + bob, '#fff');
      dot(ctx, 6, 12 + bob, '#ff9aa8');
      px(ctx, 11, 8 + bob, 4, 7, '#7a4b37');
    } else {
      px(ctx, 6, 9 + bob, 9, 6, '#ffdfc4');
      px(ctx, 5, 7 + bob, 9, 3, '#7a4b37');
      px(ctx, 12, 10 + bob, 2, 2, '#432b24');
      dot(ctx, 13, 10 + bob, '#fff');
      dot(ctx, 13, 12 + bob, '#ff9aa8');
      px(ctx, 5, 8 + bob, 4, 7, '#7a4b37');
    }

    // Iconic sunny straw hat with red ribbon!
    px(ctx, 2, 6 + bob, 16, 2, '#f2c968');
    px(ctx, 3, 5 + bob, 14, 2, '#fae08c');
    px(ctx, 5, 2 + bob, 10, 4, '#f2c968');
    px(ctx, 6, 1 + bob, 8, 2, '#fae08c');
    px(ctx, 5, 4 + bob, 10, 2, '#e25e56'); // ribbon
    if (dir === 1) px(ctx, 9, 5 + bob, 2, 2, '#ff8f85'); // ribbon tail

    return autoOutline(c, PAL.outline);
  }

  // ---------------- CHICKENS (16x16) ----------------
  function buildChickenFrame(variant, isBaby, pose) {
    // pose: 'idle', 'walk', 'peck', 'sleep'
    const { c, ctx } = makeCanvas(16, 16);
    const bob = pose === 'walk' ? -1 : 0;
    const peck = pose === 'peck' ? 2 : 0;

    if (pose === 'sleep') {
      // Cute curled fluff ball!
      const w = isBaby ? 8 : 11;
      const h = isBaby ? 6 : 8;
      const x = Math.floor((16 - w) / 2);
      const y = 13 - h;
      px(ctx, x, y + 1, w, h - 1, variant.body);
      px(ctx, x + 1, y, w - 2, h, variant.body);
      px(ctx, x + 1, y + h - 2, w - 2, 2, variant.shade);
      px(ctx, x + 2, y + 2, 2, 1, PAL.outline); // closed eye
      dot(ctx, x - 1, y + 3, '#f2a13e');
      return autoOutline(c, PAL.outline);
    }

    if (isBaby) {
      // Tiny round chick
      px(ctx, 5, 8 + bob + peck, 6, 5, variant.body);
      px(ctx, 6, 7 + bob + peck, 4, 6, variant.body);
      px(ctx, 5, 11 + bob + peck, 6, 2, variant.shade);
      // Little beak & eye
      dot(ctx, 4, 10 + bob + peck, '#f5a13b');
      dot(ctx, 6, 9 + bob + peck, PAL.outline);
      dot(ctx, 7, 10 + bob + peck, '#ff9aa8');
      // Feet
      px(ctx, 6, 13, 1, 2, '#f09536');
      px(ctx, 9, 13, 1, 2, '#f09536');
    } else {
      // Plump adult hen
      px(ctx, 4, 6 + bob + peck, 8, 7, variant.body);
      px(ctx, 5, 5 + bob + peck, 6, 8, variant.body);
      px(ctx, 11, 5 + bob + peck, 2, 4, variant.body); // cute tail
      px(ctx, 4, 11 + bob + peck, 8, 2, variant.shade);
      // Wing puff
      px(ctx, 7, 8 + bob + peck, 4, 3, variant.wing);
      // Red comb!
      px(ctx, 5, 3 + bob + peck, 2, 2, '#e4584c');
      dot(ctx, 7, 4 + bob + peck, '#e4584c');
      // Beak, wattle, eye & blush
      px(ctx, 2, 8 + bob + peck, 2, 2, '#f5a13b');
      dot(ctx, 3, 10 + bob + peck, '#e4584c');
      dot(ctx, 5, 7 + bob + peck, PAL.outline);
      dot(ctx, 6, 8 + bob + peck, '#ff9aa8');
      // Feet
      px(ctx, 6, 13, 1, 2, '#f09536');
      px(ctx, 9 + (pose === 'walk' ? 1 : 0), 13, 1, 2, '#f09536');
    }
    return autoOutline(c, PAL.outline);
  }

  // ---------------- COWS (32x24) ----------------
  function buildCowFrame(variant, isBaby, pose) {
    // pose: 'idle', 'walk', 'eat', 'sleep'
    const { c, ctx } = makeCanvas(32, 24);
    const bob = pose === 'walk' ? -1 : 0;
    const headDrop = pose === 'eat' ? 3 : 0;

    if (pose === 'sleep') {
      const bx = isBaby ? 8 : 5;
      const bw = isBaby ? 16 : 22;
      const by = isBaby ? 12 : 9;
      const bh = isBaby ? 8 : 11;
      px(ctx, bx, by + 1, bw, bh - 1, variant.body);
      px(ctx, bx + 1, by, bw - 2, bh, variant.body);
      px(ctx, bx + 2, by + bh - 2, bw - 4, 2, variant.shade);
      // Cute spots
      px(ctx, bx + 6, by + 2, 5, 4, variant.spot);
      px(ctx, bx + 13, by + 3, 4, 3, variant.spot);
      // Head tucked on left
      px(ctx, bx - 2, by + 2, 7, 7, variant.body);
      px(ctx, bx - 3, by + 6, 6, 3, '#ffc2cb'); // pink muzzle
      px(ctx, bx, by + 4, 2, 1, PAL.outline); // closed eye
      return autoOutline(c, PAL.outline);
    }

    if (isBaby) {
      // Adorable calf
      // Legs
      px(ctx, 11, 17, 2, 4, variant.body);
      px(ctx, 19, 17, 2, 4, variant.body);
      px(ctx, 11, 20, 2, 2, '#694b40');
      px(ctx, 19, 20, 2, 2, '#694b40');
      // Body
      px(ctx, 10, 11 + bob, 13, 8, variant.body);
      px(ctx, 11, 10 + bob, 11, 9, variant.body);
      px(ctx, 11, 17 + bob, 11, 2, variant.shade);
      // Spots
      px(ctx, 15, 11 + bob, 4, 3, variant.spot);
      dot(ctx, 20, 14 + bob, variant.spot);
      // Tail
      px(ctx, 23, 12 + bob, 2, 4, variant.shade);
      // Head
      px(ctx, 5, 7 + bob + headDrop, 8, 7, variant.body);
      px(ctx, 4, 11 + bob + headDrop, 6, 3, '#ffc2cb');
      dot(ctx, 6, 12 + bob + headDrop, '#b86c79');
      dot(ctx, 8, 12 + bob + headDrop, '#b86c79');
      px(ctx, 7, 9 + bob + headDrop, 1, 2, PAL.outline);
      dot(ctx, 10, 10 + bob + headDrop, '#ff9aa8');
      // Tiny floppy ears
      px(ctx, 11, 7 + bob + headDrop, 2, 2, variant.spot);
      px(ctx, 4, 7 + bob + headDrop, 2, 2, variant.spot);
    } else {
      // Chunky cozy dairy cow
      const legShift = pose === 'walk' ? 1 : 0;
      px(ctx, 11 + legShift, 17, 3, 5, variant.body);
      px(ctx, 16 - legShift, 17, 3, 5, variant.body);
      px(ctx, 22 + legShift, 17, 3, 5, variant.body);
      // Hooves
      px(ctx, 11 + legShift, 21, 3, 2, '#694b40');
      px(ctx, 16 - legShift, 21, 3, 2, '#694b40');
      px(ctx, 22 + legShift, 21, 3, 2, '#694b40');

      // Plump body
      px(ctx, 9, 8 + bob, 18, 10, variant.body);
      px(ctx, 10, 7 + bob, 16, 12, variant.body);
      px(ctx, 10, 16 + bob, 16, 3, variant.shade);
      // Udder
      px(ctx, 18, 18 + bob, 4, 2, '#ffbfd0');
      // Cow spots
      px(ctx, 14, 8 + bob, 6, 4, variant.spot);
      px(ctx, 21, 10 + bob, 5, 5, variant.spot);
      px(ctx, 13, 13 + bob, 3, 3, variant.spot);
      // Tail
      px(ctx, 27, 9 + bob, 1, 6, variant.body);
      px(ctx, 27, 14 + bob, 2, 2, variant.spot);

      // Head
      px(ctx, 3, 4 + bob + headDrop, 9, 9, variant.body);
      px(ctx, 4, 3 + bob + headDrop, 7, 10, variant.body);
      // Cute horns
      px(ctx, 4, 1 + bob + headDrop, 2, 2, '#f5dea9');
      px(ctx, 9, 1 + bob + headDrop, 2, 2, '#f5dea9');
      // Ears
      px(ctx, 2, 4 + bob + headDrop, 2, 3, variant.spot);
      px(ctx, 11, 4 + bob + headDrop, 2, 3, variant.spot);
      // Pink muzzle & nostrils
      px(ctx, 2, 9 + bob + headDrop, 7, 4, '#ffc2cb');
      dot(ctx, 4, 11 + bob + headDrop, '#b86c79');
      dot(ctx, 7, 11 + bob + headDrop, '#b86c79');
      // Expressive anime eyes
      px(ctx, 5, 6 + bob + headDrop, 2, 2, PAL.outline);
      dot(ctx, 5, 6 + bob + headDrop, '#fff');
      px(ctx, 9, 6 + bob + headDrop, 1, 2, PAL.outline);
      // Collar & gold cowbell
      px(ctx, 9, 12 + bob, 3, 2, '#e25e56');
      px(ctx, 9, 14 + bob, 2, 2, PAL.gold);
    }
    return autoOutline(c, PAL.outline);
  }

  // ---------------- CROPS (16x24) ----------------
  function buildCropStage(cropId, stage) {
    // stage: 0=seed, 1=sprout, 2=growing, 3=mature
    const { c, ctx } = makeCanvas(16, 24);
    if (stage === 0) {
      // Neat planted seed dots
      px(ctx, 4, 17, 2, 2, '#e8cfa0');
      px(ctx, 9, 16, 2, 2, '#e8cfa0');
      px(ctx, 7, 19, 2, 2, '#d4b379');
      return c;
    }
    if (stage === 1) {
      // Cute sprout!
      px(ctx, 7, 16, 2, 5, '#4da64c');
      px(ctx, 4, 14, 3, 2, '#7ce067');
      px(ctx, 9, 13, 3, 3, '#94eb7c');
      return autoOutline(c, PAL.outline);
    }

    if (cropId === 'radish') {
      if (stage === 2) {
        px(ctx, 6, 13, 4, 7, '#5ec258');
        px(ctx, 4, 12, 3, 4, '#88e372');
        px(ctx, 9, 11, 3, 5, '#88e372');
      } else {
        // Plump rosy-white radish peeking out
        px(ctx, 4, 15, 8, 6, '#fff6f0');
        px(ctx, 5, 14, 6, 7, '#fff6f0');
        px(ctx, 4, 15, 8, 2, '#f07fa0');
        px(ctx, 5, 18, 2, 2, '#ffdde6');
        // Leafy crown
        px(ctx, 6, 9, 4, 6, '#50ad4e');
        px(ctx, 3, 8, 4, 4, '#83de6d');
        px(ctx, 9, 8, 4, 4, '#83de6d');
        dot(ctx, 7, 7, '#aef294');
      }
    } else if (cropId === 'wheat') {
      if (stage === 2) {
        for (const x of [4, 7, 10]) {
          px(ctx, x, 10, 2, 11, '#84cc5a');
          px(ctx, x, 8, 2, 3, '#d6de6d');
        }
      } else {
        for (const x of [3, 6, 9, 12]) {
          const h = x % 2 === 0 ? 15 : 13;
          px(ctx, x, 21 - h, 2, h, '#e3ad42');
          px(ctx, x, 21 - h, 2, 6, '#ffd966');
          dot(ctx, x, 20 - h, '#fff4b0');
        }
      }
    } else if (cropId === 'carrot') {
      if (stage === 2) {
        px(ctx, 5, 12, 6, 8, '#5ab854');
        px(ctx, 3, 10, 3, 5, '#82db6b');
        px(ctx, 10, 10, 3, 5, '#82db6b');
      } else {
        // Bright orange carrot top + feathery greens
        px(ctx, 5, 15, 6, 6, '#f58438');
        px(ctx, 6, 14, 4, 7, '#ffa24d');
        px(ctx, 7, 19, 2, 2, '#d96226');
        px(ctx, 6, 9, 4, 6, '#4ba848');
        px(ctx, 3, 7, 4, 5, '#7de067');
        px(ctx, 9, 7, 4, 5, '#7de067');
      }
    } else if (cropId === 'tomato') {
      // Wooden trellis stake
      px(ctx, 7, 6, 2, 15, PAL.woodMid);
      px(ctx, 4, 10, 8, 10, '#4ca64a');
      px(ctx, 3, 8, 10, 8, '#66c95b');
      if (stage === 3) {
        // Plump shiny red tomatoes!
        px(ctx, 3, 13, 4, 4, '#ea5247'); dot(ctx, 4, 14, '#ffb5a8');
        px(ctx, 9, 10, 4, 4, '#ea5247'); dot(ctx, 10, 11, '#ffb5a8');
        px(ctx, 6, 16, 4, 4, '#ea5247'); dot(ctx, 7, 17, '#ffb5a8');
      } else {
        dot(ctx, 5, 11, '#ffe46b');
        dot(ctx, 10, 14, '#ffe46b');
      }
    } else if (cropId === 'strawberry') {
      px(ctx, 4, 13, 8, 8, '#4ea649');
      px(ctx, 3, 11, 10, 6, '#6cd45f');
      if (stage === 2) {
        dot(ctx, 5, 13, '#fff9e6');
        dot(ctx, 10, 15, '#fff9e6');
        dot(ctx, 8, 12, '#ffe169');
      } else {
        // Plump sweet red strawberries!
        px(ctx, 3, 14, 4, 4, '#f04f64'); dot(ctx, 4, 16, '#ffe59c'); dot(ctx, 4, 14, '#ffa8b5');
        px(ctx, 9, 13, 4, 4, '#f04f64'); dot(ctx, 10, 15, '#ffe59c');
        px(ctx, 6, 16, 4, 5, '#e03e55'); dot(ctx, 7, 18, '#ffe59c');
        dot(ctx, 5, 11, '#fff9e6'); dot(ctx, 11, 11, '#fff9e6');
      }
    } else if (cropId === 'sunflower') {
      px(ctx, 7, 9, 2, 12, '#4ba649');
      px(ctx, 4, 14, 3, 3, '#6fd160');
      px(ctx, 9, 15, 3, 3, '#6fd160');
      if (stage === 2) {
        px(ctx, 5, 7, 6, 5, '#8ee069');
        px(ctx, 6, 6, 4, 4, '#ffe36e');
      } else {
        // Big cheerful anime sunflower!
        px(ctx, 3, 3, 10, 10, '#ffd447');
        px(ctx, 5, 1, 6, 14, '#ffd447');
        px(ctx, 1, 5, 14, 6, '#ffd447');
        px(ctx, 5, 5, 6, 6, '#7a4b32');
        px(ctx, 6, 6, 4, 4, '#9e623f');
        dot(ctx, 4, 4, '#fff7a8');
        dot(ctx, 11, 4, '#fff7a8');
      }
    }
    return autoOutline(c, PAL.outline);
  }

  // ---------------- ICONS & PICKUPS (16x16) ----------------
  function buildIcon(kind) {
    const { c, ctx } = makeCanvas(16, 16);
    if (kind === 'hoe') {
      // Diagonal handle + steel blade
      for (let i = 0; i < 9; i++) px(ctx, 3 + i, 12 - i, 2, 2, PAL.woodMid);
      px(ctx, 8, 2, 6, 3, PAL.stoneLight);
      px(ctx, 12, 4, 3, 4, PAL.stoneMid);
      return autoOutline(c);
    }
    if (kind === 'watering_can') {
      rbox(ctx, 5, 6, 8, 7, '#64b8de', PAL.outline);
      px(ctx, 6, 7, 3, 4, '#99daf5');
      // Spout
      px(ctx, 2, 8, 4, 2, '#64b8de');
      px(ctx, 1, 6, 2, 3, '#99daf5');
      // Handle
      px(ctx, 12, 7, 2, 4, PAL.outline);
      px(ctx, 7, 4, 5, 2, PAL.outline);
      return c;
    }
    if (kind === 'scythe') {
      for (let i = 0; i < 10; i++) px(ctx, 3 + i, 12 - i, 2, 2, PAL.woodMid);
      px(ctx, 4, 2, 8, 3, PAL.stoneLight);
      px(ctx, 2, 4, 4, 3, PAL.stoneLight);
      return autoOutline(c);
    }
    if (kind === 'hand') {
      rbox(ctx, 4, 6, 8, 7, '#ffdcc0', PAL.outline);
      px(ctx, 5, 3, 2, 4, '#ffdcc0');
      px(ctx, 8, 2, 2, 5, '#ffdcc0');
      px(ctx, 11, 4, 2, 4, '#ffdcc0');
      dot(ctx, 7, 9, '#ff9aa8');
      return autoOutline(c);
    }
    if (kind === 'egg') {
      px(ctx, 5, 4, 6, 9, '#fff9ee');
      px(ctx, 4, 6, 8, 6, '#fff9ee');
      px(ctx, 6, 3, 4, 1, '#fff9ee');
      px(ctx, 5, 11, 6, 2, '#e6d7c1');
      dot(ctx, 6, 5, '#ffffff');
      return autoOutline(c);
    }
    if (kind === 'golden_egg') {
      px(ctx, 5, 4, 6, 9, '#ffd659');
      px(ctx, 4, 6, 8, 6, '#ffd659');
      px(ctx, 6, 3, 4, 1, '#fff1a6');
      px(ctx, 5, 11, 6, 2, '#d69725');
      dot(ctx, 6, 5, '#fffdf0');
      return autoOutline(c);
    }
    if (kind === 'milk' || kind === 'golden_milk') {
      const tint = kind === 'golden_milk' ? '#ffe99e' : '#ffffff';
      const shade = kind === 'golden_milk' ? '#e3b952' : '#d8eaf5';
      px(ctx, 5, 5, 6, 9, tint);
      px(ctx, 6, 2, 4, 3, shade);
      px(ctx, 5, 2, 6, 2, kind === 'golden_milk' ? '#ff9d42' : '#e25e56'); // bottle cap
      px(ctx, 5, 8, 6, 3, '#94d0f2'); // label
      px(ctx, 7, 9, 2, 1, '#fff');
      return autoOutline(c);
    }
    if (kind === 'fertilizer') {
      rbox(ctx, 3, 5, 10, 9, '#8c5c3e', PAL.outline);
      px(ctx, 5, 3, 6, 3, '#a87450');
      px(ctx, 5, 8, 6, 4, '#d9f0a8');
      dot(ctx, 7, 9, '#55a64a');
      return c;
    }
    if (kind === 'hay') {
      rbox(ctx, 2, 5, 12, 8, '#ebbf5e', PAL.outline);
      px(ctx, 4, 6, 8, 3, '#fae08c');
      px(ctx, 6, 5, 1, 8, '#b5743c');
      px(ctx, 10, 5, 1, 8, '#b5743c');
      return c;
    }
    if (kind === 'coin') {
      rbox(ctx, 3, 3, 10, 10, '#ffd452', PAL.outline);
      px(ctx, 5, 5, 6, 6, '#fff09e');
      px(ctx, 7, 6, 2, 4, '#d9931c');
      return c;
    }
    if (kind === 'heart') {
      px(ctx, 4, 5, 3, 3, '#ff6e82');
      px(ctx, 9, 5, 3, 3, '#ff6e82');
      px(ctx, 3, 6, 10, 4, '#ff6e82');
      px(ctx, 4, 9, 8, 2, '#ff6e82');
      px(ctx, 6, 11, 4, 2, '#ff6e82');
      px(ctx, 7, 13, 2, 1, '#ff6e82');
      dot(ctx, 5, 6, '#ffd2d9');
      return autoOutline(c);
    }
    if (kind === 'sunny') {
      px(ctx, 5, 5, 6, 6, '#ffd954');
      px(ctx, 7, 2, 2, 2, '#ffba3b');
      px(ctx, 7, 12, 2, 2, '#ffba3b');
      px(ctx, 2, 7, 2, 2, '#ffba3b');
      px(ctx, 12, 7, 2, 2, '#ffba3b');
      dot(ctx, 4, 4, '#ffe57a'); dot(ctx, 11, 4, '#ffe57a');
      dot(ctx, 4, 11, '#ffe57a'); dot(ctx, 11, 11, '#ffe57a');
      return autoOutline(c, '#a86416');
    }
    if (kind === 'breeze') {
      px(ctx, 3, 6, 8, 5, '#e8f3fa');
      px(ctx, 5, 4, 5, 4, '#ffffff');
      px(ctx, 2, 11, 9, 1, '#6cc2e8');
      px(ctx, 5, 13, 8, 1, '#9ad9f2');
      return autoOutline(c, '#58829e');
    }
    if (kind === 'rain') {
      px(ctx, 3, 3, 10, 6, '#b7cde0');
      px(ctx, 5, 2, 6, 4, '#dce8f2');
      px(ctx, 5, 10, 1, 3, '#4aaee3');
      px(ctx, 8, 11, 1, 3, '#4aaee3');
      px(ctx, 11, 10, 1, 3, '#4aaee3');
      return autoOutline(c, '#49637d');
    }
    if (kind === 'radish') {
      px(ctx, 4, 7, 8, 7, '#fff6f0');
      px(ctx, 4, 7, 8, 3, '#f07fa0');
      px(ctx, 6, 2, 4, 5, '#64c95b');
      return autoOutline(c);
    }
    if (kind === 'wheat') {
      px(ctx, 4, 5, 2, 9, '#e0a93a');
      px(ctx, 7, 3, 2, 11, '#ffd966');
      px(ctx, 10, 5, 2, 9, '#e0a93a');
      return autoOutline(c);
    }
    if (kind === 'carrot') {
      px(ctx, 6, 6, 5, 7, '#f58438');
      px(ctx, 7, 12, 3, 2, '#d96226');
      px(ctx, 6, 2, 4, 4, '#64c95b');
      return autoOutline(c);
    }
    if (kind === 'tomato') {
      px(ctx, 3, 5, 10, 8, '#ea5247');
      px(ctx, 5, 4, 6, 10, '#ea5247');
      px(ctx, 6, 3, 4, 2, '#55b34c');
      dot(ctx, 5, 7, '#ffc2b8');
      return autoOutline(c);
    }
    if (kind === 'sunflower') {
      px(ctx, 4, 3, 8, 8, '#ffd447');
      px(ctx, 6, 5, 4, 4, '#7a4b32');
      px(ctx, 7, 11, 2, 4, '#55b34c');
      return autoOutline(c);
    }
    if (kind === 'strawberry') {
      px(ctx, 5, 6, 6, 7, '#f04f64');
      px(ctx, 4, 7, 8, 4, '#f04f64');
      px(ctx, 6, 13, 4, 1, '#d9384e');
      px(ctx, 5, 4, 6, 2, '#5cc254');
      dot(ctx, 6, 8, '#ffe699'); dot(ctx, 9, 9, '#ffe699'); dot(ctx, 8, 11, '#ffe699');
      dot(ctx, 5, 7, '#ffb0bd');
      return autoOutline(c);
    }
    if (kind === 'badge') {
      px(ctx, 5, 2, 6, 10, '#ffd452');
      px(ctx, 3, 4, 10, 6, '#ffd452');
      px(ctx, 6, 4, 4, 6, '#fff3a8');
      px(ctx, 6, 12, 2, 3, '#e45e6a');
      px(ctx, 8, 12, 2, 3, '#e45e6a');
      return autoOutline(c);
    }
    if (kind === 'bell') {
      px(ctx, 6, 3, 4, 2, '#ffd659');
      px(ctx, 4, 5, 8, 6, '#f5bc3b');
      px(ctx, 3, 10, 10, 2, '#d9961f');
      px(ctx, 6, 12, 4, 2, '#8a5724');
      px(ctx, 5, 5, 2, 4, '#fff4ad');
      return autoOutline(c);
    }
    if (kind === 'sprinkler') {
      px(ctx, 7, 6, 2, 8, '#6fa358');
      px(ctx, 3, 4, 10, 3, '#b8e07c');
      px(ctx, 6, 1, 4, 10, '#8dd479');
      px(ctx, 6, 4, 4, 3, '#ffd966');
      return autoOutline(c);
    }
    if (kind === 'bread') {
      px(ctx, 3, 6, 10, 7, '#d9964e');
      px(ctx, 4, 4, 8, 3, '#f0b86e');
      px(ctx, 6, 5, 1, 3, '#fff0c4');
      px(ctx, 9, 5, 1, 3, '#fff0c4');
      return autoOutline(c);
    }
    if (kind === 'egg_toast') {
      rbox(ctx, 2, 4, 12, 10, '#d9974f', PAL.outline);
      px(ctx, 4, 6, 8, 6, '#fffdf5');
      px(ctx, 6, 7, 4, 4, '#ffbe3d');
      dot(ctx, 7, 8, '#fff5b3');
      return c;
    }
    if (kind === 'cheese') {
      px(ctx, 3, 6, 10, 7, '#ffd24a');
      px(ctx, 5, 4, 8, 3, '#ffe785');
      dot(ctx, 5, 9, '#d9951f'); dot(ctx, 9, 10, '#d9951f'); dot(ctx, 8, 7, '#d9951f');
      return autoOutline(c);
    }
    if (kind === 'berry_shake') {
      px(ctx, 5, 5, 6, 9, '#ff9eb5');
      px(ctx, 4, 4, 8, 3, '#fff6fa');
      px(ctx, 9, 1, 2, 4, '#5ec769');
      px(ctx, 6, 7, 2, 4, '#ffd4e0');
      return autoOutline(c);
    }
    if (kind === 'pudding') {
      px(ctx, 4, 6, 8, 7, '#ffe88a');
      px(ctx, 5, 4, 6, 3, '#8f4d2e'); // caramel top!
      px(ctx, 3, 12, 10, 2, '#fff9ed'); // plate
      dot(ctx, 7, 3, '#f04f64'); // cherry!
      return autoOutline(c);
    }
    if (kind === 'growth_dew') {
      px(ctx, 6, 2, 4, 3, '#d9b57c');
      px(ctx, 4, 5, 8, 8, '#7be0d6');
      px(ctx, 4, 8, 8, 5, '#92a8ff');
      px(ctx, 6, 6, 2, 4, '#eafffd');
      return autoOutline(c);
    }
    if (kind === 'page') {
      rbox(ctx, 3, 2, 10, 12, '#fff5cc', PAL.outline);
      px(ctx, 5, 5, 6, 1, '#d98a3b');
      px(ctx, 5, 8, 6, 1, '#e8a856');
      px(ctx, 5, 11, 4, 1, '#e8a856');
      dot(ctx, 11, 3, '#ff6e82');
      return c;
    }
    if (kind === 'bottle') {
      px(ctx, 6, 2, 4, 2, '#b8834b');
      px(ctx, 5, 4, 6, 9, '#9ce8f5');
      px(ctx, 6, 6, 4, 5, '#fff4cf');
      dot(ctx, 6, 5, '#ffffff');
      return autoOutline(c);
    }
    if (kind === 'fish') {
      px(ctx, 3, 6, 8, 5, '#ff9a52');
      px(ctx, 11, 5, 3, 7, '#ff7742');
      dot(ctx, 5, 7, PAL.outline);
      px(ctx, 6, 9, 3, 1, '#ffe599');
      return autoOutline(c);
    }
    if (kind === 'shell') {
      px(ctx, 3, 6, 10, 7, '#ffc2dc');
      px(ctx, 5, 4, 6, 9, '#ffe3f0');
      px(ctx, 6, 12, 4, 2, '#d482a6');
      dot(ctx, 7, 6, '#ffffff');
      return autoOutline(c);
    }
    if (kind === 'happy_cookie') {
      px(ctx, 4, 4, 8, 8, '#e8ad66');
      px(ctx, 3, 5, 10, 6, '#e8ad66');
      dot(ctx, 6, 7, '#6e3f28'); dot(ctx, 9, 7, '#6e3f28');
      px(ctx, 7, 9, 2, 1, '#ff8599');
      return autoOutline(c);
    }
    // Seed bag helper: seed_<cropId>
    if (kind.startsWith('seed_')) {
      const id = kind.slice(5);
      const bagColor = {
        radish: '#ffd9e2',
        wheat: '#fff0b3',
        carrot: '#ffd7b3',
        tomato: '#ffc8c2',
        strawberry: '#ffc7d6',
        sunflower: '#fff5b8',
      }[id] || '#f5e1bf';
      rbox(ctx, 3, 2, 10, 12, bagColor, PAL.outline);
      px(ctx, 4, 3, 8, 2, '#fffdf7');
      const mini = buildIcon(id);
      ctx.drawImage(mini, 4, 5, 8, 8);
      return c;
    }
    return c;
  }

  // ---------------- NEW WORKSHOP & RANCH OBJECTS ----------------
  function buildSkillet(frame = 0) {
    const { c, ctx } = makeCanvas(24, 28);
    // Cozy brick hearth
    rbox(ctx, 3, 12, 18, 14, '#c77758', PAL.outline);
    px(ctx, 4, 13, 16, 3, '#e09978');
    // Firebox opening
    rbox(ctx, 7, 17, 10, 7, '#3b241d', PAL.outline);
    // Flickering warm flame!
    px(ctx, 9, 20 - (frame % 2), 6, 3 + (frame % 2), '#ff8c3b');
    px(ctx, 10, 21 - (frame % 2), 4, 2, '#ffe169');
    // Cast-iron skillet on top
    rbox(ctx, 4, 7, 16, 6, '#565c6b', PAL.outline);
    px(ctx, 19, 8, 4, 2, '#434857'); // handle
    px(ctx, 6, 8, 12, 3, '#737a8c');
    // Sunny-side egg glint when lit
    if (frame === 1) {
      px(ctx, 9, 8, 5, 2, '#fffdf5');
      dot(ctx, 11, 8, '#ffbe3d');
    }
    return c;
  }

  function buildChurn(frame = 0) {
    const { c, ctx } = makeCanvas(24, 28);
    const tilt = frame === 1 ? 1 : 0;
    // Wooden butter barrel
    rbox(ctx, 5 + tilt, 9, 14, 16, PAL.woodMid, PAL.outline);
    px(ctx, 7 + tilt, 10, 4, 13, PAL.woodLight);
    // Iron hoops
    px(ctx, 5 + tilt, 12, 14, 2, PAL.stoneMid);
    px(ctx, 5 + tilt, 20, 14, 2, PAL.stoneMid);
    // Handle plunger bobbing
    px(ctx, 11 + tilt, 3 - frame, 2, 7 + frame, PAL.woodLight);
    px(ctx, 8 + tilt, 2 - frame, 8, 2, PAL.cream);
    return autoOutline(c, PAL.outline);
  }

  function buildCompost(frame = 0) {
    const { c, ctx } = makeCanvas(24, 28);
    rbox(ctx, 4, 10, 16, 15, '#7e6346', PAL.outline);
    px(ctx, 5, 11, 14, 3, '#523b2a');
    px(ctx, 6, 11, 12, 2, '#75533a');
    // Magic sprout pulsing on top!
    px(ctx, 11, 6 - frame, 2, 6 + frame, '#5ec95b');
    px(ctx, 7, 5 - frame, 4, 3, '#8de876');
    px(ctx, 13, 4 - frame, 4, 3, '#aef294');
    // Cute flower emblem
    dot(ctx, 9, 18, '#b8f28a'); dot(ctx, 14, 17, '#ffe680');
    return c;
  }

  function buildBellPost(swing = 0) {
    const { c, ctx } = makeCanvas(20, 32);
    // Timber post + crossbar
    rbox(ctx, 8, 6, 4, 24, PAL.woodMid, PAL.outline);
    px(ctx, 9, 7, 1, 22, PAL.woodLight);
    rbox(ctx, 4, 5, 14, 4, PAL.woodDark, PAL.outline);
    // Golden swinging ranch bell!
    const bx = 11 + swing;
    px(ctx, bx, 9, 2, 2, PAL.outline);
    px(ctx, bx - 2, 11, 6, 6, '#f5bc3b');
    px(ctx, bx - 3, 16, 8, 2, '#d9961f');
    px(ctx, bx - 1, 12, 2, 4, '#fff4ad');
    dot(ctx, bx, 18, PAL.outline);
    return autoOutline(c, PAL.outline);
  }

  function buildIncubator(hasEgg = false, wob = 0) {
    const { c, ctx } = makeCanvas(20, 20);
    // Cozy woven straw nest
    px(ctx, 2, 10, 16, 8, '#d49d46');
    px(ctx, 4, 8, 12, 9, '#f2ca6b');
    px(ctx, 5, 10, 10, 4, '#a87131');
    if (hasEgg) {
      px(ctx, 7 + wob, 5, 6, 8, '#fff9ee');
      px(ctx, 6 + wob, 7, 8, 5, '#fff9ee');
      dot(ctx, 8 + wob, 8, '#ffbfcc');
      dot(ctx, 11 + wob, 9, '#ffd659');
      dot(ctx, 7 + wob, 6, '#ffffff');
    }
    return autoOutline(c, PAL.outline);
  }

  function buildOrderBoard() {
    const { c, ctx } = makeCanvas(36, 32);
    // Wooden stand legs with base shoes
    px(ctx, 6, 20, 3, 11, PAL.woodDark);
    px(ctx, 27, 20, 3, 11, PAL.woodDark);
    px(ctx, 4, 29, 7, 2, PAL.woodMid);
    px(ctx, 25, 29, 7, 2, PAL.woodMid);
    // Pitched mini awning roof with shingle shadow
    px(ctx, 2, 4, 32, 6, PAL.roofRed);
    px(ctx, 4, 2, 28, 3, PAL.roofRedLight);
    px(ctx, 3, 8, 30, 1, PAL.roofRedDark);
    px(ctx, 2, 9, 32, 2, PAL.cream);
    // Cork board with subtle wood grain
    rbox(ctx, 4, 11, 28, 14, '#c78c54', PAL.outline);
    px(ctx, 5, 12, 26, 2, '#d9a166');
    // 3 cute pinned order notes with tiny text lines!
    px(ctx, 6, 13, 6, 9, '#fff9e6'); dot(ctx, 9, 13, '#e4584c'); px(ctx, 7, 16, 4, 1, '#c9b495'); px(ctx, 7, 18, 3, 1, '#c9b495');
    px(ctx, 15, 13, 6, 9, '#ffeef2'); dot(ctx, 18, 13, '#5c96cc'); px(ctx, 16, 16, 4, 1, '#d1a8b2'); px(ctx, 16, 18, 3, 1, '#d1a8b2');
    px(ctx, 24, 13, 6, 9, '#eefae6'); dot(ctx, 27, 13, '#f2a13e'); px(ctx, 25, 16, 4, 1, '#9fc493'); px(ctx, 25, 18, 3, 1, '#9fc493');
    // Cute tiny hanging lantern on right corner
    px(ctx, 33, 11, 1, 3, PAL.outline);
    px(ctx, 32, 13, 3, 4, '#ffd966');
    return autoOutline(c, PAL.outline);
  }

  function buildSprinkler(frame = 0) {
    const { c, ctx } = makeCanvas(16, 16);
    px(ctx, 7, 6, 2, 9, PAL.outline);
    px(ctx, 7, 7, 1, 7, '#7dbf60');
    if (frame === 0) {
      px(ctx, 3, 5, 10, 2, '#c8e884');
      px(ctx, 7, 1, 2, 10, '#8dd479');
    } else {
      px(ctx, 4, 2, 2, 2, '#c8e884');
      px(ctx, 10, 8, 2, 2, '#c8e884');
      px(ctx, 10, 2, 2, 2, '#8dd479');
      px(ctx, 4, 8, 2, 2, '#8dd479');
      px(ctx, 5, 4, 6, 4, '#a6df74');
    }
    px(ctx, 6, 4, 4, 4, '#ffd966');
    return autoOutline(c, PAL.outline);
  }

  // ---------------- V3 WINDMILL, BASKET, NEST, CART & PORTRAITS ----------------
  function buildWindmillTower() {
    const { c, ctx } = makeCanvas(64, 72);
    // Tapered cream plaster tower with warm shading
    px(ctx, 16, 46, 32, 24, PAL.cream);
    px(ctx, 18, 30, 28, 18, PAL.cream);
    px(ctx, 20, 18, 24, 14, PAL.cream);
    px(ctx, 40, 46, 8, 24, PAL.creamShade);
    px(ctx, 39, 30, 7, 18, PAL.creamShade);
    px(ctx, 38, 18, 6, 14, PAL.creamShade);
    // Timber horizontal bands & cross-beams!
    px(ctx, 17, 45, 30, 2, PAL.woodMid);
    px(ctx, 19, 29, 26, 2, PAL.woodMid);
    px(ctx, 20, 31, 2, 14, PAL.woodLight);
    px(ctx, 42, 31, 2, 14, PAL.woodDark);
    // Rich stone masonry plinth
    px(ctx, 13, 61, 38, 9, PAL.stoneMid);
    px(ctx, 14, 62, 36, 2, PAL.stoneLight);
    px(ctx, 20, 66, 6, 1, PAL.stoneDark);
    px(ctx, 36, 67, 7, 1, PAL.stoneDark);
    // Shingled coral cap roof
    px(ctx, 18, 12, 28, 8, PAL.roofRed);
    px(ctx, 18, 18, 28, 2, PAL.roofRedDark);
    px(ctx, 22, 6, 20, 7, PAL.roofRedLight);
    px(ctx, 28, 2, 8, 5, PAL.roofRedLight);
    px(ctx, 31, 0, 2, 3, PAL.gold); // golden finial!
    // Arched wooden door + tiny flower planters!
    rbox(ctx, 25, 49, 14, 19, PAL.woodMid, PAL.outline);
    px(ctx, 27, 51, 10, 15, PAL.woodLight);
    px(ctx, 31, 51, 2, 15, PAL.woodMid);
    dot(ctx, 34, 59, PAL.gold);
    px(ctx, 19, 58, 5, 4, PAL.woodMid); dot(ctx, 20, 57, '#59b559'); dot(ctx, 22, 57, '#ff8aa3');
    px(ctx, 40, 58, 5, 4, PAL.woodMid); dot(ctx, 41, 57, '#59b559'); dot(ctx, 43, 57, '#ffe36e');
    // Middle window + flower box
    rbox(ctx, 27, 34, 10, 9, '#94d5f0', PAL.outline);
    px(ctx, 31, 35, 1, 7, PAL.cream);
    px(ctx, 28, 38, 8, 1, PAL.cream);
    px(ctx, 26, 43, 12, 2, PAL.woodDark);
    dot(ctx, 28, 42, '#ff85a2'); dot(ctx, 32, 42, '#ffe36e'); dot(ctx, 35, 42, '#59b559');
    // Upper axle housing
    rbox(ctx, 27, 18, 10, 10, PAL.woodDark, PAL.outline);
    return autoOutline(c, PAL.outline);
  }

  function buildWindmillBlades() {
    const { c, ctx } = makeCanvas(64, 64);
    const arm = (x, y, w, h, clothX, clothY, cw, ch, horiz) => {
      px(ctx, clothX, clothY, cw, ch, '#fff8e6');
      px(ctx, clothX + 1, clothY + 1, Math.max(1, cw - 2), Math.max(1, ch - 2), '#fae6ba');
      // Crisp wooden sail lattice bars!
      if (!horiz) {
        for (let gy = clothY + 5; gy < clothY + ch; gy += 6) px(ctx, clothX, gy, cw, 1, '#c99362');
        px(ctx, clothX + 4, clothY, 1, ch, '#d9ab78');
      } else {
        for (let gx = clothX + 5; gx < clothX + cw; gx += 6) px(ctx, gx, clothY, 1, ch, '#c99362');
        px(ctx, clothX, clothY + 4, cw, 1, '#d9ab78');
      }
      px(ctx, x, y, w, h, PAL.woodDark);
    };
    arm(31, 4, 2, 28, 33, 5, 9, 22, false);
    arm(31, 32, 2, 28, 22, 37, 9, 22, false);
    arm(32, 31, 28, 2, 37, 33, 22, 9, true);
    arm(4, 31, 28, 2, 5, 22, 22, 9, true);
    rbox(ctx, 28, 28, 8, 8, PAL.woodMid, PAL.outline);
    px(ctx, 30, 30, 4, 4, PAL.gold);
    dot(ctx, 31, 31, '#fff8d4');
    return autoOutline(c, PAL.outline);
  }

  function buildEggBasket(hasItems = false) {
    const { c, ctx } = makeCanvas(20, 20);
    rbox(ctx, 3, 9, 14, 9, '#c99357', PAL.outline);
    px(ctx, 4, 11, 12, 2, '#a8703b');
    px(ctx, 4, 14, 12, 2, '#a8703b');
    px(ctx, 4, 5, 2, 5, PAL.woodDark);
    px(ctx, 14, 5, 2, 5, PAL.woodDark);
    px(ctx, 5, 4, 10, 2, PAL.woodLight);
    if (hasItems) {
      px(ctx, 5, 7, 4, 5, '#fff9ee');
      px(ctx, 10, 6, 4, 6, '#ffd659');
      dot(ctx, 6, 8, '#ffffff');
    }
    return autoOutline(c, PAL.outline);
  }

  function buildCalfNest(active = false) {
    const { c, ctx } = makeCanvas(32, 20);
    px(ctx, 2, 7, 28, 11, '#d9a44c');
    px(ctx, 4, 5, 24, 11, '#f4cf73');
    px(ctx, 6, 8, 20, 6, '#a87131');
    if (active) {
      px(ctx, 8, 7, 16, 8, '#ffd4e0');
      px(ctx, 10, 9, 4, 3, '#fff6fa');
      px(ctx, 17, 10, 4, 3, '#ff9eb5');
    }
    return autoOutline(c, PAL.outline);
  }

  function buildMarketCart() {
    const { c, ctx } = makeCanvas(52, 44);
    rbox(ctx, 8, 32, 10, 10, PAL.woodDark, PAL.outline);
    px(ctx, 11, 35, 4, 4, PAL.woodLight);
    rbox(ctx, 34, 32, 10, 10, PAL.woodDark, PAL.outline);
    px(ctx, 37, 35, 4, 4, PAL.woodLight);
    rbox(ctx, 6, 20, 40, 16, '#c4834c', PAL.outline);
    px(ctx, 8, 22, 36, 4, '#e3a66f');
    px(ctx, 3, 5, 46, 12, PAL.outline);
    for (let x = 4; x < 48; x += 7) {
      const col = Math.floor((x - 4) / 7) % 2 === 0 ? '#f5b249' : PAL.cream;
      px(ctx, x, 6, 7, 10, col);
      px(ctx, x + 1, 16, 5, 2, col);
    }
    rbox(ctx, 12, 18, 6, 6, '#ff9eb5', PAL.outline);
    rbox(ctx, 21, 18, 6, 6, '#87d8f5', PAL.outline);
    rbox(ctx, 31, 17, 7, 7, '#ffe066', PAL.outline);
    return autoOutline(c, PAL.outline);
  }

  function buildDecorPicnic() {
    const { c, ctx } = makeCanvas(28, 20);
    for (let y = 2; y < 18; y += 4) {
      for (let x = 2; x < 26; x += 4) {
        px(ctx, x, y, 4, 4, ((x + y) / 4) % 2 === 0 ? '#f07878' : '#fff7eb');
      }
    }
    px(ctx, 10, 7, 4, 4, '#fffdf7'); dot(ctx, 11, 8, '#f0a642');
    px(ctx, 16, 8, 5, 4, '#e0a058');
    return autoOutline(c, PAL.outline);
  }

  function buildDecorBench() {
    const { c, ctx } = makeCanvas(28, 18);
    px(ctx, 4, 11, 3, 6, PAL.woodDark);
    px(ctx, 21, 11, 3, 6, PAL.woodDark);
    rbox(ctx, 2, 4, 24, 5, PAL.woodLight, PAL.outline);
    rbox(ctx, 2, 8, 24, 5, PAL.woodMid, PAL.outline);
    px(ctx, 3, 9, 22, 1, '#ebd0a2');
    return c;
  }

  function buildDecorSakura() {
    const { c, ctx } = makeCanvas(18, 24);
    rbox(ctx, 5, 16, 8, 6, '#d97a5a', PAL.outline);
    px(ctx, 8, 11, 2, 6, PAL.woodDark);
    px(ctx, 3, 4, 12, 8, '#ffb5cc');
    px(ctx, 5, 2, 8, 10, '#ffd4e3');
    dot(ctx, 6, 4, '#fff7fa'); dot(ctx, 11, 6, '#ff85ab'); dot(ctx, 9, 3, '#fff7fa');
    return autoOutline(c, PAL.outline);
  }

  function buildPortrait(charId) {
    const { c, ctx } = makeCanvas(24, 24);
    const bg = { maiya: '#ffe4dc', oak: '#f2e4ce', suzuran: '#def2fc', captain: '#fff0d4' }[charId] || '#fff5e0';
    px(ctx, 0, 0, 24, 24, bg);
    if (charId === 'captain') {
      px(ctx, 6, 4, 4, 4, '#f09c48'); px(ctx, 14, 4, 4, 4, '#f09c48');
      px(ctx, 7, 5, 2, 2, '#ffb5c4'); px(ctx, 15, 5, 2, 2, '#ffb5c4');
      px(ctx, 5, 7, 14, 11, '#f5ab56');
      px(ctx, 7, 12, 10, 6, '#fff4df');
      px(ctx, 8, 10, 2, 2, PAL.outline); px(ctx, 14, 10, 2, 2, PAL.outline);
      dot(ctx, 8, 10, '#fff'); dot(ctx, 14, 10, '#fff');
      dot(ctx, 11, 13, '#e8788a'); px(ctx, 12, 13, 1, 1, '#e8788a');
      px(ctx, 5, 17, 14, 5, '#e25e56');
      px(ctx, 14, 19, 3, 5, '#e25e56');
      return c;
    }
    const hair = charId === 'maiya' ? '#d96c4e' : charId === 'oak' ? '#eef0f5' : '#6380b8';
    const shirt = charId === 'maiya' ? '#fff7e8' : charId === 'oak' ? '#8c6042' : '#d6f0ff';
    px(ctx, 5, 17, 14, 7, shirt);
    if (charId === 'maiya') px(ctx, 8, 18, 8, 6, '#e25e56');
    px(ctx, 6, 6, 12, 11, '#ffe0c7');
    px(ctx, 5, 4, 14, 6, hair);
    px(ctx, 4, 7, 2, 7, hair); px(ctx, 18, 7, 2, 7, hair);
    px(ctx, 8, 11, 2, 2, PAL.outline); px(ctx, 14, 11, 2, 2, PAL.outline);
    dot(ctx, 8, 11, '#fff'); dot(ctx, 14, 11, '#fff');
    dot(ctx, 7, 13, '#ff9aa8'); dot(ctx, 16, 13, '#ff9aa8');
    if (charId === 'oak') {
      px(ctx, 6, 14, 12, 5, '#eef0f5');
      px(ctx, 8, 18, 8, 3, '#dce0ea');
    } else if (charId === 'suzuran') {
      px(ctx, 4, 2, 16, 4, '#5e96cc');
      px(ctx, 7, 1, 10, 2, '#82b9eb');
      px(ctx, 10, 14, 4, 1, '#d97a72');
    } else {
      px(ctx, 5, 3, 14, 3, '#fff9ed');
      px(ctx, 10, 14, 4, 1, '#d96f68');
    }
    return c;
  }

  function buildNpcSprite(npcId, frame = 0) {
    const bob = frame === 1 ? -1 : 0;
    if (npcId === 'captain') {
      const { c, ctx } = makeCanvas(18, 18);
      // Cute orange cat with red scarf & swaying tail!
      const tailOff = frame === 1 ? 1 : 0;
      px(ctx, 13, 8 + tailOff, 2, 5, '#f09c48');
      px(ctx, 14, 6 + tailOff, 2, 3, '#f09c48');
      // Body & paws
      px(ctx, 5, 10 + bob, 9, 6, '#f5ab56');
      px(ctx, 6, 15, 2, 2, '#fff4df');
      px(ctx, 11, 15, 2, 2, '#fff4df');
      // Red scarf!
      px(ctx, 5, 10 + bob, 8, 2, '#e25e56');
      dot(ctx, 12, 12 + bob, '#e25e56');
      // Head & ears
      px(ctx, 4, 4 + bob, 10, 7, '#f5ab56');
      px(ctx, 4, 2 + bob, 3, 3, '#f09c48'); dot(ctx, 5, 3 + bob, '#ffb5c4');
      px(ctx, 11, 2 + bob, 3, 3, '#f09c48'); dot(ctx, 12, 3 + bob, '#ffb5c4');
      px(ctx, 6, 8 + bob, 6, 3, '#fff4df');
      dot(ctx, 6, 6 + bob, PAL.outline); dot(ctx, 11, 6 + bob, PAL.outline);
      dot(ctx, 9, 8 + bob, '#e8788a');
      return autoOutline(c, PAL.outline);
    }

    const { c, ctx } = makeCanvas(20, 28);
    // Boots & legs
    px(ctx, 6, 22, 3, 4, npcId === 'oak' ? '#634332' : '#7398c4');
    px(ctx, 11, 22, 3, 4, npcId === 'oak' ? '#634332' : '#7398c4');
    px(ctx, 6, 25, 3, 2, '#5c3828');
    px(ctx, 11, 25, 3, 2, '#5c3828');

    if (npcId === 'suzuran') {
      // Sky-blue dress & cream cardigan
      px(ctx, 5, 15 + bob, 10, 8, '#8ecbf0');
      px(ctx, 6, 15 + bob, 8, 3, '#fff8ea');
      px(ctx, 4, 20 + bob, 12, 3, '#72b4de');
      px(ctx, 3, 16 + bob, 2, 5, '#fff8ea');
      px(ctx, 15, 16 + bob, 2, 5, '#fff8ea');
      // Head, blue-grey hair & sky beret
      px(ctx, 5, 7 + bob, 10, 8, '#ffdfc4');
      px(ctx, 4, 6 + bob, 12, 5, '#6380b8');
      px(ctx, 4, 9 + bob, 2, 6, '#6380b8');
      px(ctx, 14, 9 + bob, 2, 6, '#6380b8');
      px(ctx, 6, 10 + bob, 2, 2, PAL.outline); dot(ctx, 6, 10 + bob, '#fff');
      px(ctx, 12, 10 + bob, 2, 2, PAL.outline); dot(ctx, 12, 10 + bob, '#fff');
      dot(ctx, 5, 12 + bob, '#ff9aa8'); dot(ctx, 14, 12 + bob, '#ff9aa8');
      px(ctx, 3, 3 + bob, 14, 4, '#5e96cc');
      px(ctx, 6, 2 + bob, 8, 2, '#8ac7f5');
    } else {
      // 老橡木: warm carpenter apron & white beard & tiny hammer!
      px(ctx, 5, 15 + bob, 10, 8, '#8c6042');
      px(ctx, 6, 16 + bob, 8, 7, '#d4a16a'); // apron
      px(ctx, 3, 16 + bob, 2, 5, '#8c6042');
      px(ctx, 15, 16 + bob, 2, 5, '#8c6042');
      // Hammer in hand
      px(ctx, 16, 13 + bob, 1, 6, PAL.woodDark);
      px(ctx, 15, 12 + bob, 3, 2, PAL.stoneLight);
      // Head & fluffy white beard
      px(ctx, 5, 7 + bob, 10, 8, '#f5d2b5');
      px(ctx, 4, 5 + bob, 12, 4, '#eef0f5');
      px(ctx, 6, 10 + bob, 2, 1, PAL.outline);
      px(ctx, 12, 10 + bob, 2, 1, PAL.outline);
      px(ctx, 5, 12 + bob, 10, 4, '#eef0f5');
      px(ctx, 7, 15 + bob, 6, 2, '#dce0ea');
    }
    return autoOutline(c, PAL.outline);
  }

  function buildWinterTree() {
    const { c, ctx } = makeCanvas(48, 56);
    rbox(ctx, 19, 34, 10, 20, PAL.woodMid, PAL.outline);
    px(ctx, 20, 35, 3, 17, PAL.woodLight);
    px(ctx, 16, 51, 16, 3, PAL.outline);
    const canopy = makeCanvas(48, 56);
    const k = canopy.ctx;
    const blob = (cx, cy, r, col) => { k.fillStyle = col; k.beginPath(); k.arc(cx, cy, r, 0, Math.PI * 2); k.fill(); };
    blob(24, 21, 17, '#7d9db8'); blob(13, 25, 11, '#7d9db8'); blob(35, 25, 11, '#7d9db8');
    blob(24, 19, 15, '#b6d1e6'); blob(14, 23, 9, '#b6d1e6'); blob(34, 23, 9, '#b6d1e6');
    blob(21, 14, 11, '#e8f4fc'); blob(31, 17, 7, '#e8f4fc'); blob(20, 11, 6, '#ffffff');
    snapAlpha(canopy.c, 128);
    ctx.drawImage(autoOutline(canopy.c, PAL.outline), 0, 0);
    return c;
  }

  function buildMailbox(hasMail = false) {
    const { c, ctx } = makeCanvas(16, 22);
    px(ctx, 7, 10, 2, 11, PAL.woodDark);
    rbox(ctx, 3, 5, 10, 7, '#649fd1', PAL.outline);
    px(ctx, 4, 6, 8, 2, '#9cd0f5');
    if (hasMail) {
      px(ctx, 13, 3, 2, 5, '#e25e56'); // raised red flag!
      px(ctx, 5, 1, 6, 4, '#fff9eb');
      dot(ctx, 8, 3, '#e25e56');
    }
    return autoOutline(c, PAL.outline);
  }

  function buildStorageBox() {
    const { c, ctx } = makeCanvas(20, 18);
    rbox(ctx, 2, 4, 16, 13, PAL.woodMid, PAL.outline);
    px(ctx, 3, 5, 14, 4, PAL.woodLight);
    px(ctx, 2, 9, 16, 2, PAL.woodDark);
    rbox(ctx, 8, 8, 4, 4, PAL.gold, PAL.outline);
    return c;
  }

  function buildTrough(filled = false) {
    const { c, ctx } = makeCanvas(20, 14);
    rbox(ctx, 2, 5, 16, 8, PAL.woodMid, PAL.outline);
    px(ctx, 3, 6, 14, 4, '#5a3829');
    if (filled) {
      px(ctx, 3, 3, 14, 5, '#f0c559');
      px(ctx, 5, 2, 10, 3, '#ffe38a');
    }
    return autoOutline(c, PAL.outline);
  }

  function buildVines() {
    const { c, ctx } = makeCanvas(40, 28);
    const leaf = (x, y, col) => { px(ctx, x, y, 4, 3, col); dot(ctx, x + 1, y - 1, '#7bd968'); };
    px(ctx, 6, 22, 28, 3, '#3c7a44');
    px(ctx, 10, 14, 3, 10, '#3c7a44');
    px(ctx, 28, 12, 3, 12, '#3c7a44');
    leaf(6, 19, '#4ea353'); leaf(14, 17, '#5eb85b'); leaf(22, 19, '#4ea353');
    leaf(29, 14, '#5eb85b'); leaf(9, 10, '#4ea353'); leaf(18, 22, '#6fd160');
    return autoOutline(c, PAL.outline);
  }

  function buildBush(hasBerries = false) {
    const { c, ctx } = makeCanvas(24, 18);
    const blob = (cx, cy, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); };
    blob(12, 11, 7, '#3f8a4c'); blob(7, 12, 5, '#3f8a4c'); blob(17, 12, 5, '#3f8a4c');
    blob(12, 9, 6, '#62bd5c'); blob(7, 10, 4, '#62bd5c'); blob(16, 10, 4, '#62bd5c');
    blob(10, 7, 3, '#97e374'); blob(15, 8, 2, '#97e374');
    snapAlpha(c, 128);
    if (hasBerries) {
      px(ctx, 8, 9, 2, 2, '#eb586f'); dot(ctx, 8, 9, '#ffd6de');
      px(ctx, 14, 11, 2, 2, '#eb586f'); dot(ctx, 14, 11, '#ffd6de');
      dot(ctx, 11, 7, '#ffe36e');
    }
    return autoOutline(c, PAL.outline);
  }

  function buildFlowerPatch(variant = 0) {
    const { c, ctx } = makeCanvas(16, 16);
    const cols = [['#ff99b8', '#ffe36e'], ['#fff5c4', '#ffab91'], ['#99d6ff', '#ffffff']][variant % 3];
    const put = (x, y, col) => { dot(ctx, x, y + 1, '#4ea353'); dot(ctx, x, y, col); dot(ctx, x + 1, y, col); };
    put(3, 4, cols[0]); put(10, 6, cols[1]); put(6, 11, cols[0]); put(12, 12, cols[1]);
    return c;
  }

  function buildSteppingStone() {
    const { c, ctx } = makeCanvas(16, 16);
    px(ctx, 3, 5, 10, 7, '#c5cbd4');
    px(ctx, 4, 4, 8, 9, '#dce1e8');
    px(ctx, 5, 5, 6, 3, '#eef2f7');
    px(ctx, 4, 11, 8, 1, '#9fa8b5');
    return c;
  }

  function buildWaterLily() {
    const { c, ctx } = makeCanvas(16, 16);
    px(ctx, 3, 6, 10, 6, '#3f9c5b');
    px(ctx, 5, 5, 6, 8, '#5bbf6c');
    px(ctx, 9, 8, 4, 2, PAL.water1); // cute notch!
    px(ctx, 5, 6, 3, 3, '#ffb3cb');
    dot(ctx, 6, 7, '#fff7fa');
    return c;
  }

  function buildSignpost() {
    const { c, ctx } = makeCanvas(20, 22);
    px(ctx, 9, 9, 2, 11, PAL.woodDark);
    rbox(ctx, 3, 4, 13, 6, PAL.woodLight, PAL.outline);
    px(ctx, 15, 5, 2, 4, PAL.woodLight); dot(ctx, 17, 6, PAL.outline);
    px(ctx, 5, 6, 8, 2, '#f5e1bc');
    rbox(ctx, 5, 11, 11, 5, PAL.woodMid, PAL.outline);
    return autoOutline(c, PAL.outline);
  }

  function buildAll() {
    const sprites = {
      grass: buildGrassTiles(),
      dirt: [],
      soilDry: [],
      soilWet: [],
      water: buildWaterFrames(),
      bridge: buildBridgeTile('mid'),
      bridgeLeft: buildBridgeTile('left'),
      bridgeRight: buildBridgeTile('right'),
      bush: buildBush(false),
      berryBush: buildBush(true),
      flowerPatch: [buildFlowerPatch(0), buildFlowerPatch(1), buildFlowerPatch(2)],
      steppingStone: buildSteppingStone(),
      waterLily: buildWaterLily(),
      signpost: buildSignpost(),
      wildGrass: buildWildGrassFrames(),
      fences: [],
      houseDay: buildFarmhouse(false),
      houseNight: buildFarmhouse(true),
      coop: buildCoop(),
      barn: buildBarn(),
      well: buildWell(),
      shipping: buildShippingBox(),
      shop: buildShopKiosk(),
      orderBoard: buildOrderBoard(),
      windmillTower: buildWindmillTower(),
      windmillBlades: buildWindmillBlades(),
      eggBasketEmpty: buildEggBasket(false),
      eggBasketFull: buildEggBasket(true),
      calfNestEmpty: buildCalfNest(false),
      calfNestActive: buildCalfNest(true),
      marketCart: buildMarketCart(),
      mailboxEmpty: buildMailbox(false),
      mailboxFull: buildMailbox(true),
      storageBox: buildStorageBox(),
      troughEmpty: buildTrough(false),
      troughFilled: buildTrough(true),
      windmillVines: buildVines(),
      skillet: [buildSkillet(0), buildSkillet(1)],
      churn: [buildChurn(0), buildChurn(1)],
      compost: [buildCompost(0), buildCompost(1)],
      bell: [buildBellPost(0), buildBellPost(-1), buildBellPost(1)],
      incubator: {
        empty: buildIncubator(false, 0),
        egg0: buildIncubator(true, 0),
        egg1: buildIncubator(true, 1),
      },
      sprinkler: [buildSprinkler(0), buildSprinkler(1)],
      trees: [buildTree(0), buildTree(1), buildTree(2), buildWinterTree()],
      npcs: {
        suzuran: [buildNpcSprite('suzuran', 0), buildNpcSprite('suzuran', 1)],
        oak: [buildNpcSprite('oak', 0), buildNpcSprite('oak', 1)],
        captain: [buildNpcSprite('captain', 0), buildNpcSprite('captain', 1)],
      },
      decor: {
        flower_bed: buildDecorFlower(),
        lantern_day: buildDecorLantern(false),
        lantern_night: buildDecorLantern(true),
        hay_bale: buildDecorHayBale(),
        picnic_mat: buildDecorPicnic(),
        bench: buildDecorBench(),
        sakura_pot: buildDecorSakura(),
      },
      portraits: {},
      portraitUrls: {},
      player: [],
      chickens: {},
      cows: {},
      crops: {},
      icons: {},
      iconUrls: {},
    };

    for (let m = 0; m < 16; m++) {
      sprites.dirt.push(buildDirtTile(m));
      sprites.soilDry.push(buildSoilTile(false, m));
      sprites.soilWet.push(buildSoilTile(true, m));
      sprites.fences.push(buildFenceTile(m));
    }

    // Player frames [dir][step]
    for (let d = 0; d < 4; d++) {
      const row = [];
      for (let s = 0; s < 4; s++) row.push(buildPlayerFrame(d, s));
      sprites.player.push(row);
    }

    // Chicken sprites by variant -> baby/adult -> pose
    for (const v of ANIMALS.chicken.variants) {
      sprites.chickens[v.id] = { baby: {}, adult: {} };
      for (const pose of ['idle', 'walk', 'peck', 'sleep']) {
        sprites.chickens[v.id].baby[pose] = buildChickenFrame(v, true, pose);
        sprites.chickens[v.id].adult[pose] = buildChickenFrame(v, false, pose);
      }
    }

    // Cow sprites by variant -> baby/adult -> pose
    for (const v of ANIMALS.cow.variants) {
      sprites.cows[v.id] = { baby: {}, adult: {} };
      for (const pose of ['idle', 'walk', 'eat', 'sleep']) {
        sprites.cows[v.id].baby[pose] = buildCowFrame(v, true, pose);
        sprites.cows[v.id].adult[pose] = buildCowFrame(v, false, pose);
      }
    }

    // Crops
    for (const id of Object.keys(FG.CONST.CROPS)) {
      sprites.crops[id] = [0, 1, 2, 3].map((s) => buildCropStage(id, s));
    }

    // Icons
    const iconKeys = [
      'hoe', 'watering_can', 'scythe', 'hand',
      'egg', 'golden_egg', 'milk', 'golden_milk',
      'fertilizer', 'hay', 'coin', 'heart', 'badge', 'bell', 'sprinkler',
      'page', 'bottle', 'fish', 'shell',
      'sunny', 'breeze', 'rain',
      'radish', 'wheat', 'carrot', 'tomato', 'strawberry', 'sunflower',
      'seed_radish', 'seed_wheat', 'seed_carrot', 'seed_tomato', 'seed_strawberry', 'seed_sunflower',
      'bread', 'egg_toast', 'cheese', 'berry_shake', 'pudding', 'growth_dew', 'happy_cookie',
    ];
    for (const k of iconKeys) {
      sprites.icons[k] = buildIcon(k);
      sprites.iconUrls[k] = sprites.icons[k].toDataURL();
    }
    // Special preview icons for shop
    sprites.iconUrls.chicken_white = sprites.chickens.white.adult.idle.toDataURL();
    sprites.iconUrls.chicken_cream = sprites.chickens.cream.adult.idle.toDataURL();
    sprites.iconUrls.chicken_caramel = sprites.chickens.caramel.adult.idle.toDataURL();
    sprites.iconUrls.cow_holstein = sprites.cows.holstein.adult.idle.toDataURL();
    sprites.iconUrls.cow_milktea = sprites.cows.milktea.adult.idle.toDataURL();
    sprites.iconUrls.cow_strawberry = sprites.cows.strawberry.adult.idle.toDataURL();
    sprites.iconUrls.decor_flower = sprites.decor.flower_bed.toDataURL();
    sprites.iconUrls.decor_lantern = sprites.decor.lantern_night.toDataURL();
    sprites.iconUrls.decor_haybale = sprites.decor.hay_bale.toDataURL();
    sprites.iconUrls.decor_picnic = sprites.decor.picnic_mat.toDataURL();
    sprites.iconUrls.decor_bench = sprites.decor.bench.toDataURL();
    sprites.iconUrls.decor_sakura = sprites.decor.sakura_pot.toDataURL();
    for (const cid of ['maiya', 'oak', 'suzuran', 'captain']) {
      sprites.portraits[cid] = buildPortrait(cid);
      sprites.portraitUrls[cid] = sprites.portraits[cid].toDataURL();
    }

    FG.sprites = sprites;
    return sprites;
  }

  FG.buildSprites = buildAll;
})();
