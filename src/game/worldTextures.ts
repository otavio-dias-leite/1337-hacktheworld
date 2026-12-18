import * as THREE from 'three';

export interface WorldTexturePack {
  asphaltMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  facadeStyles: THREE.CanvasTexture[];
  storefrontMap: THREE.CanvasTexture;
  billboardTextures: THREE.CanvasTexture[];
  contactShadowMap: THREE.CanvasTexture;
  terminalScreenMap: THREE.CanvasTexture;
  roomFloorMap: THREE.CanvasTexture;
  roomWallMap: THREE.CanvasTexture;
  roomPosterMap: THREE.CanvasTexture;
  carTaxiStripeMap: THREE.CanvasTexture;
  carPoliceSideMap: THREE.CanvasTexture;
  carVanArtMap: THREE.CanvasTexture;
  carRacingHoodMap: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makePixelCanvas(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function seededNoise(x: number, y: number, salt = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** 2x2 Bayer pixel-art dithering helper */
function bayer2(x: number, y: number): number {
  const m = [
    [0, 2],
    [3, 1],
  ];
  return m[y & 1][x & 1] / 4;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  return makePixelCanvas(32, 32, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / (w / 2);
        if (d < 0.58) {
          ctx.fillStyle = 'rgba(6, 10, 20, 0.58)';
          ctx.fillRect(x, y, 1, 1);
        } else if (d < 0.85 && (x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(6, 10, 20, 0.34)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
}

/**
 * Hand-crafted pixel-art wet asphalt with dithering, oil sheen, pixel rain puddles,
 * storm drain grates, tar cracks, and cyan/amber neon reflections.
 */
function makeVoxelAsphaltTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      const tones = ['#1e2533', '#232c3b', '#283244', '#2e3a4e', '#1a202c'];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const n = seededNoise(x, y, 3);
          const d = bayer2(x, y) * 0.28;
          const idx = Math.min(tones.length - 1, Math.floor((n * 0.72 + d) * tones.length));
          ctx.fillStyle = tones[idx];
          ctx.fillRect(x, y, 1, 1);
        }
      }

      // Hand-drawn pixel tar cracks
      ctx.fillStyle = '#121722';
      for (let i = 0; i < 14; i++) {
        ctx.fillRect(6 + i, 10 + Math.floor(i * 0.4), 1, 1);
        ctx.fillRect(42 + Math.floor(i * 0.6), 4 + i, 1, 1);
      }

      // Rain puddles with crisp cyan & warm amber pixel reflections
      const drawPuddle = (px: number, py: number, pw: number, ph: number, glint: string) => {
        ctx.fillStyle = '#162030';
        ctx.fillRect(px - 1, py, pw + 2, ph);
        ctx.fillRect(px, py - 1, pw, ph + 2);
        ctx.fillStyle = '#2c425e';
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = '#3b5b80';
        ctx.fillRect(px + 1, py + 1, pw - 3, Math.max(1, ph - 3));
        ctx.fillStyle = glint;
        ctx.fillRect(px + 2, py + 1, Math.max(2, Math.floor(pw * 0.45)), 1);
      };
      drawPuddle(9, 18, 12, 5, '#67e8f9');
      drawPuddle(39, 44, 14, 6, '#fcd34d');
      drawPuddle(46, 12, 8, 4, '#f472b6');

      // Detailed pixel manhole & drain grate
      ctx.fillStyle = '#141923';
      ctx.fillRect(26, 26, 10, 10);
      ctx.fillStyle = '#3d4c63';
      ctx.fillRect(27, 27, 8, 8);
      ctx.fillStyle = '#526582';
      ctx.fillRect(27, 27, 8, 1);
      ctx.fillRect(27, 27, 1, 8);
      ctx.fillStyle = '#1a2230';
      for (let gx = 29; gx <= 33; gx += 2) {
        ctx.fillRect(gx, 29, 1, 4);
      }
    },
    22,
    22,
  );
}

/**
 * Hand-crafted beveled cobblestone/concrete pixel sidewalk tiles with subtle leaf litter,
 * tactile yellow curb dots, and warm-cool shading ramps.
 */
function makeVoxelSidewalkTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#536070';
      ctx.fillRect(0, 0, w, h);

      const tileSize = 16;
      for (let ty = 0; ty < h; ty += tileSize) {
        for (let tx = 0; tx < w; tx += tileSize) {
          const n = seededNoise(tx, ty, 11);
          const base =
            n > 0.72 ? '#8f9fb2' : n > 0.45 ? '#8292a5' : n > 0.2 ? '#768699' : '#6c7c8f';
          ctx.fillStyle = base;
          ctx.fillRect(tx + 1, ty + 1, tileSize - 2, tileSize - 2);

          // Crisp hand-shaded top/left bevel highlight & bottom/right shadow
          ctx.fillStyle = '#a8b7c9';
          ctx.fillRect(tx + 1, ty + 1, tileSize - 2, 1);
          ctx.fillRect(tx + 1, ty + 1, 1, tileSize - 2);
          ctx.fillStyle = '#b9c7d9';
          ctx.fillRect(tx + 1, ty + 1, 2, 1);

          ctx.fillStyle = '#4e5b6b';
          ctx.fillRect(tx + 1, ty + tileSize - 2, tileSize - 2, 1);
          ctx.fillRect(tx + tileSize - 2, ty + 1, 1, tileSize - 2);

          // Pixel texture grain & tiny cracks
          for (let py = 3; py < tileSize - 3; py += 2) {
            for (let px = 3; px < tileSize - 3; px += 2) {
              const pn = seededNoise(tx + px, ty + py, 17);
              if (pn > 0.86) {
                ctx.fillStyle = '#9aaac0';
                ctx.fillRect(tx + px, ty + py, 1, 1);
              } else if (pn < 0.1) {
                ctx.fillStyle = '#5f6d7e';
                ctx.fillRect(tx + px, ty + py, 1, 1);
              }
            }
          }

          if (n > 0.82) {
            // Tiny fallen autumn/green pixel leaf
            ctx.fillStyle = '#34d399';
            ctx.fillRect(tx + 5, ty + 9, 2, 1);
            ctx.fillStyle = '#059669';
            ctx.fillRect(tx + 6, ty + 10, 1, 1);
          }
        }
      }
    },
    10,
    10,
  );
}

/** Lush hand-drawn pixel-art park grass with individual pixel blades, clover, and wildflowers */
function makeVoxelGrassTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      const greens = ['#265c3b', '#2f7047', '#388554', '#439960', '#204d32'];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const n = seededNoise(x >> 1, y >> 1, 21);
          const d = bayer2(x, y) * 0.25;
          ctx.fillStyle = greens[Math.min(greens.length - 1, Math.floor((n * 0.78 + d) * greens.length))];
          ctx.fillRect(x, y, 1, 1);
        }
      }
      // Hand-drawn pixel grass tufts
      for (let i = 0; i < 24; i++) {
        const gx = Math.floor(seededNoise(i, 1, 91) * 58) + 2;
        const gy = Math.floor(seededNoise(i, 2, 91) * 58) + 2;
        ctx.fillStyle = '#57b874';
        ctx.fillRect(gx, gy, 1, 3);
        ctx.fillRect(gx + 2, gy + 1, 1, 2);
        ctx.fillStyle = '#1b422a';
        ctx.fillRect(gx, gy + 3, 3, 1);
      }
      // Pixel wildflowers (yellow, cyan, pink)
      const flowers: Array<[number, number, string]> = [
        [10, 14, '#fde047'],
        [44, 18, '#38bdf8'],
        [24, 48, '#f472b6'],
        [52, 42, '#fde047'],
        [16, 36, '#ffffff'],
      ];
      for (const [fx, fy, col] of flowers) {
        ctx.fillStyle = '#14532d';
        ctx.fillRect(fx, fy + 2, 2, 2);
        ctx.fillStyle = col;
        ctx.fillRect(fx - 1, fy, 3, 2);
        ctx.fillRect(fx, fy - 1, 1, 3);
      }
    },
    8,
    8,
  );
}

/** Rich hand-painted pixel-art shopfront with glowing ramen/cyber-cafe counters, neon signs & awnings */
function makeVoxelStorefrontTexture(): THREE.CanvasTexture {
  return makePixelCanvas(128, 64, (ctx, w, h) => {
    // Detailed brick/steel base
    ctx.fillStyle = '#1b2230';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 8) {
        const off = (y / 4) % 2 === 0 ? 0 : 4;
        ctx.fillStyle = (x + y) % 16 === 0 ? '#263145' : '#20293a';
        ctx.fillRect((x + off) % w, y, 7, 3);
      }
    }

    const shopThemes = [
      { neon: '#38bdf8', warmTop: '#fef08a', warmMid: '#f59e0b', warmBot: '#9a3412', awningA: '#0ea5e9', awningB: '#e0f2fe' },
      { neon: '#f472b6', warmTop: '#fde68a', warmMid: '#fb923c', warmBot: '#7c2d12', awningA: '#ec4899', awningB: '#fce7f3' },
      { neon: '#34d399', warmTop: '#d9f99d', warmMid: '#4ade80', warmBot: '#166534', awningA: '#10b981', awningB: '#d1fae5' },
      { neon: '#fbbf24', warmTop: '#fff3c4', warmMid: '#f59e0b', warmBot: '#78350f', awningA: '#f59e0b', awningB: '#fef3c7' },
    ];

    for (let i = 0; i < 4; i++) {
      const bx = 4 + i * 32;
      const th = shopThemes[i];

      // Striped pixel awning above shop window
      for (let sx = 0; sx < 26; sx += 4) {
        ctx.fillStyle = (sx / 4) % 2 === 0 ? th.awningA : th.awningB;
        ctx.fillRect(bx + sx, 4, 4, 7);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bx + sx, 11, 4, 1);
      }

      // Glowing pixel interior window with depth & warm bokeh
      ctx.fillStyle = '#0c111b';
      ctx.fillRect(bx - 1, 13, 28, 45);
      ctx.fillStyle = th.warmTop;
      ctx.fillRect(bx, 14, 26, 14);
      ctx.fillStyle = th.warmMid;
      ctx.fillRect(bx, 28, 26, 14);
      ctx.fillStyle = th.warmBot;
      ctx.fillRect(bx, 42, 26, 15);

      // Hanging pixel lamps & counter stools/monitors
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx + 7, 14, 1, 5);
      ctx.fillRect(bx + 18, 14, 1, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + 6, 19, 3, 2);
      ctx.fillRect(bx + 17, 19, 3, 2);

      // Shelves & holographic display inside shop
      ctx.fillStyle = '#451a03';
      ctx.fillRect(bx + 2, 34, 22, 3);
      ctx.fillRect(bx + 4, 43, 18, 14);
      ctx.fillStyle = th.neon;
      ctx.fillRect(bx + 6, 26, 6, 5);
      ctx.fillRect(bx + 15, 27, 7, 4);

      // Window mullions & diagonal pixel glass specular shine
      ctx.fillStyle = '#141c28';
      ctx.fillRect(bx + 13, 14, 2, 43);
      ctx.fillRect(bx, 31, 26, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(bx + 2, 16, 2, 4);
      ctx.fillRect(bx + 4, 15, 2, 2);

      // Mini neon pixel strip under cornice
      ctx.fillStyle = th.neon;
      ctx.fillRect(bx + 2, 1, 22, 2);
    }
  });
}

/**
 * Hand-crafted architectural pixel-art building facades with brick/panel shading,
 * AC condensers, pixel balconies, blinds, warm/cool glowing rooms, and specular glints.
 */
function makeVoxelFacadeStyle(
  wallBase: string,
  wallHighlight: string,
  wallShade: string,
  litWarm: string,
  litCool: string,
  accentTrim: string,
  salt: number,
): THREE.CanvasTexture {
  return makePixelCanvas(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = wallBase;
      ctx.fillRect(0, 0, w, h);

      // Hand-painted brick/stone dithered wall texture
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const n = seededNoise(x, y, salt * 19);
          if (n > 0.8) {
            ctx.fillStyle = wallHighlight;
            ctx.fillRect(x, y, 2, 2);
          } else if (n < 0.16) {
            ctx.fillStyle = wallShade;
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }

      // Floor ledges & vertical architectural pilasters
      for (let y = 0; y < h; y += 32) {
        ctx.fillStyle = wallShade;
        ctx.fillRect(0, y, w, 2);
        ctx.fillStyle = wallHighlight;
        ctx.fillRect(0, y + 2, w, 2);
      }
      for (let x = 0; x < w; x += 32) {
        ctx.fillStyle = wallHighlight;
        ctx.fillRect(x, 0, 2, h);
        ctx.fillStyle = wallShade;
        ctx.fillRect(x + 30, 0, 2, h);
      }

      // 4x4 rich pixel-art windows with curtains, monitors, AC units & sills
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const wx = c * 32 + 6;
          const wy = r * 32 + 6;
          const ww = 20;
          const wh = 19;
          const n = seededNoise(c + salt * 3, r + salt * 7, salt);

          // Recessed dark frame
          ctx.fillStyle = '#0e1420';
          ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

          if (n < 0.34) {
            // Cozy warm lit apartment
            ctx.fillStyle = litWarm;
            ctx.fillRect(wx, wy, ww, wh);
            ctx.fillStyle = '#fff9db';
            ctx.fillRect(wx + 2, wy + 2, ww - 4, 5);
            // Blinds & silhouette of desk/plant
            ctx.fillStyle = 'rgba(120, 62, 20, 0.5)';
            ctx.fillRect(wx, wy, ww, 3);
            ctx.fillRect(wx + 3, wy + 12, 6, 7);
            ctx.fillRect(wx + 13, wy + 14, 5, 5);
          } else if (n < 0.54) {
            // Cool cyan/blue hacker studio window
            ctx.fillStyle = litCool;
            ctx.fillRect(wx, wy, ww, wh);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillRect(wx + 2, wy + 2, 7, 4);
            ctx.fillStyle = '#0c4a6e';
            ctx.fillRect(wx, wy + 11, ww, 8);
            ctx.fillStyle = accentTrim;
            ctx.fillRect(wx + 4, wy + 12, 11, 3);
          } else {
            // Dark reflective glass with crisp pixel diagonal sheen
            ctx.fillStyle = '#182436';
            ctx.fillRect(wx, wy, ww, wh);
            ctx.fillStyle = '#243652';
            ctx.fillRect(wx + 1, wy + 1, ww - 2, 8);
            ctx.fillStyle = '#4f74a3';
            ctx.fillRect(wx + 3, wy + 3, 5, 2);
            ctx.fillRect(wx + 2, wy + 5, 4, 2);
            ctx.fillRect(wx + 12, wy + 12, 4, 2);
          }

          // Center pixel window crossbars
          ctx.fillStyle = '#101826';
          ctx.fillRect(wx + 9, wy, 2, wh);
          ctx.fillRect(wx, wy + 9, ww, 1);

          // Stepped pixel windowsill + occasional mini AC box
          ctx.fillStyle = wallHighlight;
          ctx.fillRect(wx - 2, wy + wh + 2, ww + 4, 2);
          ctx.fillStyle = wallShade;
          ctx.fillRect(wx - 2, wy + wh + 4, ww + 4, 1);

          if (n > 0.72) {
            // Mini pixel AC box below window
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(wx + 12, wy + wh + 1, 7, 5);
            ctx.fillStyle = '#334155';
            ctx.fillRect(wx + 13, wy + wh + 2, 3, 3);
          }
        }
      }
    },
    1,
    2,
  );
}

function makeVoxelBillboardTexture(
  brand: string,
  tagline: string,
  bgTop: string,
  bgBot: string,
  accent: string,
  iconKind: 'grid' | 'soda' | 'car' | 'coffee' | 'cloud',
): THREE.CanvasTexture {
  return makePixelCanvas(128, 64, (ctx, w, h) => {
    ctx.fillStyle = bgTop;
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = bgBot;
    ctx.fillRect(0, h / 2, w, h / 2);

    // Rich pixel scanlines & checkerboard dither band
    ctx.fillStyle = bgTop;
    for (let x = 0; x < w; x += 4) {
      ctx.fillRect(x, h / 2, 2, 2);
      ctx.fillRect(x + 2, h / 2 + 2, 2, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }

    // Double pixel neon frame
    ctx.fillStyle = accent;
    ctx.fillRect(2, 2, w - 4, 2);
    ctx.fillRect(2, h - 4, w - 4, 2);
    ctx.fillRect(2, 2, 2, h - 4);
    ctx.fillRect(w - 4, 2, 2, h - 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4, 4, 4, 2);
    ctx.fillRect(w - 8, h - 6, 4, 2);

    const ix = 92;
    const iy = 13;
    ctx.fillStyle = accent;
    if (iconKind === 'grid') {
      ctx.fillRect(ix + 6, iy, 14, 4);
      ctx.fillRect(ix + 2, iy + 4, 4, 18);
      ctx.fillRect(ix + 20, iy + 4, 4, 18);
      ctx.fillRect(ix + 6, iy + 22, 14, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix + 10, iy + 10, 6, 6);
    } else if (iconKind === 'soda') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ix + 6, iy + 2, 14, 4);
      ctx.fillStyle = accent;
      ctx.fillRect(ix + 4, iy + 6, 18, 22);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix + 6, iy + 12, 14, 6);
    } else if (iconKind === 'car') {
      ctx.fillRect(ix + 4, iy + 8, 18, 6);
      ctx.fillRect(ix, iy + 14, 26, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix + 2, iy + 16, 4, 3);
      ctx.fillRect(ix + 20, iy + 16, 4, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ix + 3, iy + 22, 5, 4);
      ctx.fillRect(ix + 18, iy + 22, 5, 4);
    } else if (iconKind === 'coffee') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix + 4, iy + 10, 14, 16);
      ctx.fillRect(ix + 18, iy + 13, 4, 8);
      ctx.fillStyle = accent;
      ctx.fillRect(ix + 6, iy + 4, 2, 4);
      ctx.fillRect(ix + 11, iy + 2, 2, 6);
    } else {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(ix + 6, iy + 6, 14, 8);
      ctx.fillRect(ix + 2, iy + 10, 22, 10);
      ctx.fillStyle = accent;
      ctx.fillRect(ix + 6, iy + 22, 14, 3);
    }

    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(brand, 10, 29);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(brand, 9, 28);
    ctx.fillStyle = accent;
    ctx.font = 'bold 8px monospace';
    ctx.fillText(tagline, 9, 45);
  });
}

function makeVoxelTerminalTexture(): THREE.CanvasTexture {
  return makePixelCanvas(96, 64, (ctx, w, h) => {
    ctx.fillStyle = '#06111e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(2, 2, w - 4, 2);
    ctx.fillRect(2, h - 4, w - 4, 2);
    ctx.fillRect(2, 2, 2, h - 4);
    ctx.fillRect(w - 4, 2, 2, h - 4);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('1337://GRIDOS', 7, 15);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(7, 21, 56, 3);
    ctx.fillRect(7, 28, 42, 3);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(7, 35, 68, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(7, 42, 36, 3);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(7, 50, 12, 4);
  });
}

function makeRoomFloorTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      for (let y = 0; y < h; y += 8) {
        const offset = (y / 8) % 2 === 0 ? 0 : 16;
        for (let x = -16; x < w; x += 32) {
          const n = seededNoise(x + offset, y, 42);
          ctx.fillStyle = n > 0.65 ? '#425066' : n > 0.33 ? '#354154' : '#2c3748';
          ctx.fillRect(x + offset, y, 31, 7);
          ctx.fillStyle = '#52637d';
          ctx.fillRect(x + offset, y, 31, 1);
          ctx.fillStyle = '#1b222e';
          ctx.fillRect(x + offset, y + 7, 32, 1);
          ctx.fillRect(x + offset + 31, y, 1, 8);
        }
      }
    },
    3,
    3,
  );
}

function makeRoomWallTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#1b2434';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = '#253247';
        ctx.fillRect(x + 1, 4, 14, h - 10);
        ctx.fillStyle = '#2e3e58';
        ctx.fillRect(x + 1, 4, 14, 1);
        ctx.fillStyle = '#121824';
        ctx.fillRect(x, 0, 1, h);
      }
      ctx.fillStyle = '#36465e';
      ctx.fillRect(0, h - 6, w, 6);
      ctx.fillStyle = '#536785';
      ctx.fillRect(0, h - 6, w, 1);
    },
    3,
    1,
  );
}

function makeRoomPosterTexture(): THREE.CanvasTexture {
  return makePixelCanvas(64, 80, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, 2, w - 4, 2);
    ctx.fillRect(2, h - 4, w - 4, 2);
    ctx.fillRect(2, 2, 2, h - 4);
    ctx.fillRect(w - 4, 2, 2, h - 4);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(16, 12, 32, 22);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(16, 24, 32, 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(8, 34, 10, 28);
    ctx.fillRect(20, 26, 12, 36);
    ctx.fillRect(34, 30, 10, 32);
    ctx.fillRect(46, 36, 10, 26);

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(22, 30, 3, 3);
    ctx.fillRect(27, 36, 3, 3);
    ctx.fillRect(36, 34, 3, 3);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('1337', 16, 72);
  });
}

/** Crisp pixel-art yellow taxi checkered side stripe */
function makeCarTaxiStripeTexture(): THREE.CanvasTexture {
  return makePixelCanvas(64, 16, (ctx, w, h) => {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, w, 4);
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = (x / 4) % 2 === 0 ? '#0f172a' : '#f8fafc';
      ctx.fillRect(x, 6, 4, 3);
      ctx.fillStyle = (x / 4) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(x, 9, 4, 3);
    }
  });
}

/** Crisp pixel-art GridOS Patrol police side livery */
function makeCarPoliceSideTexture(): THREE.CanvasTexture {
  return makePixelCanvas(64, 16, (ctx, w, h) => {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(18, 1, 28, 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 7, w, 2);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 7px monospace';
    ctx.fillText('GRID', 23, 10);
  });
}

/** Crisp pixel-art ByteCola Food-Truck side menu */
function makeCarVanArtTexture(): THREE.CanvasTexture {
  return makePixelCanvas(64, 32, (ctx, w, h) => {
    ctx.fillStyle = '#be185d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(8, 8, 48, 14);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('BYTECOLA', 12, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 25, w, 3);
  });
}

/** Crisp pixel-art twin racing stripe hood texture for sport & muscle cars */
function makeCarRacingHoodTexture(): THREE.CanvasTexture {
  return makePixelCanvas(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(10, 0, 4, h);
    ctx.fillRect(18, 0, 4, h);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(11, 0, 2, h);
    ctx.fillRect(19, 0, 2, h);
  });
}

/** Moody dark neo-noir pixel-art ocean water surrounding Tech City island */
function makeDarkWaterTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      const blues = ['#060f1d', '#091629', '#0c1d33', '#0e233d', '#050c17'];
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const n = seededNoise(x, y, 77);
          ctx.fillStyle = blues[Math.floor(n * blues.length)];
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Crisp horizontal pixel wave crests & faint city reflection glints
      ctx.fillStyle = '#18385c';
      for (let i = 0; i < 16; i++) {
        const wx = Math.floor(seededNoise(i, 3, 88) * 52);
        const wy = Math.floor(seededNoise(i, 9, 88) * 60);
        ctx.fillRect(wx, wy, 10, 2);
      }
      ctx.fillStyle = '#2a628f';
      ctx.fillRect(10, 14, 6, 1);
      ctx.fillRect(38, 42, 8, 1);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(12, 14, 2, 1);
    },
    34,
    34,
  );
}

export function createWorldTexturePack(_renderer: THREE.WebGLRenderer): WorldTexturePack {
  const asphaltMap = makeVoxelAsphaltTexture();
  const sidewalkMap = makeVoxelSidewalkTexture();
  const grassMap = makeVoxelGrassTexture();
  const storefrontMap = makeVoxelStorefrontTexture();

  const facadeStyles = [
    makeVoxelFacadeStyle('#434d5e', '#59667d', '#2a323f', '#f0be6a', '#48a9d6', '#38bdf8', 1),
    makeVoxelFacadeStyle('#54433e', '#6e5851', '#382c28', '#f5cb78', '#52c7dc', '#f472b6', 2),
    makeVoxelFacadeStyle('#2f3e54', '#435875', '#1f2938', '#e8af38', '#38bdf8', '#22d3ee', 3),
    makeVoxelFacadeStyle('#3f4a54', '#556473', '#293138', '#ebd075', '#2bb885', '#34d399', 4),
  ];

  const billboardTextures = [
    makeVoxelBillboardTexture('GRIDOS 9', 'TECH CITY LIVE', '#0b1d33', '#050e1c', '#38bdf8', 'grid'),
    makeVoxelBillboardTexture('BYTECOLA', 'OVERCLOCK 0% SONO', '#360d28', '#1a0513', '#f472b6', 'soda'),
    makeVoxelBillboardTexture('PIXELCAR', 'TURBO VOXEL 2099', '#2e1d0a', '#160d04', '#fbbf24', 'car'),
    makeVoxelBillboardTexture('CAFÉ 404', 'PING BAIXO 24H', '#0d2920', '#06140f', '#34d399', 'coffee'),
    makeVoxelBillboardTexture('NUVEMCORP', 'SERVIDOR NA BRISA', '#161b3b', '#0a0d21', '#818cf8', 'cloud'),
  ];

  const contactShadowMap = makeContactShadowTexture();
  const terminalScreenMap = makeVoxelTerminalTexture();
  const roomFloorMap = makeRoomFloorTexture();
  const roomWallMap = makeRoomWallTexture();
  const roomPosterMap = makeRoomPosterTexture();
  const carTaxiStripeMap = makeCarTaxiStripeTexture();
  const carPoliceSideMap = makeCarPoliceSideTexture();
  const carVanArtMap = makeCarVanArtTexture();
  const carRacingHoodMap = makeCarRacingHoodTexture();
  const waterMap = makeDarkWaterTexture();

  return {
    asphaltMap,
    sidewalkMap,
    grassMap,
    facadeStyles,
    storefrontMap,
    billboardTextures,
    contactShadowMap,
    terminalScreenMap,
    roomFloorMap,
    roomWallMap,
    roomPosterMap,
    carTaxiStripeMap,
    carPoliceSideMap,
    carVanArtMap,
    carRacingHoodMap,
    waterMap,
    dispose: () => {
      asphaltMap.dispose();
      sidewalkMap.dispose();
      grassMap.dispose();
      facadeStyles.forEach((t) => t.dispose());
      storefrontMap.dispose();
      billboardTextures.forEach((t) => t.dispose());
      contactShadowMap.dispose();
      terminalScreenMap.dispose();
      roomFloorMap.dispose();
      roomWallMap.dispose();
      roomPosterMap.dispose();
      carTaxiStripeMap.dispose();
      carPoliceSideMap.dispose();
      carVanArtMap.dispose();
      carRacingHoodMap.dispose();
      waterMap.dispose();
    },
  };
}
