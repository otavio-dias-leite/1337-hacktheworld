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
  // Crisp voxel / pixel-art filtering (inspired by handcrafted low-poly voxel art!)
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

function makeContactShadowTexture(): THREE.CanvasTexture {
  return makePixelCanvas(32, 32, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / (w / 2);
        if (d < 0.62) {
          ctx.fillStyle = 'rgba(7, 11, 20, 0.55)';
          ctx.fillRect(x, y, 1, 1);
        } else if (d < 0.88) {
          ctx.fillStyle = 'rgba(7, 11, 20, 0.25)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  });
}

function makeVoxelAsphaltTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      const tones = ['#232a36', '#28303e', '#2d3646', '#1e2430', '#313c4e'];
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const n = seededNoise(x, y, 3);
          ctx.fillStyle = tones[Math.floor(n * tones.length)];
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Subtle pixel rain-sheen reflections & micro-cracks
      ctx.fillStyle = '#3a4a63';
      ctx.fillRect(8, 12, 10, 4);
      ctx.fillRect(10, 10, 6, 8);
      ctx.fillRect(40, 42, 12, 4);
      ctx.fillStyle = '#475f80';
      ctx.fillRect(10, 12, 4, 2);
      ctx.fillRect(44, 42, 6, 2);

      // Subtle manhole cover pixel detail
      ctx.fillStyle = '#181e28';
      ctx.fillRect(28, 28, 8, 8);
      ctx.fillStyle = '#3a4658';
      ctx.fillRect(29, 29, 6, 6);
      ctx.fillStyle = '#1d2533';
      ctx.fillRect(30, 31, 4, 2);
    },
    22,
    22,
  );
}

function makeVoxelSidewalkTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#6f7c8c';
      ctx.fillRect(0, 0, w, h);

      const tileSize = 16;
      for (let ty = 0; ty < h; ty += tileSize) {
        for (let tx = 0; tx < w; tx += tileSize) {
          const n = seededNoise(tx, ty, 11);
          const base = n > 0.66 ? '#8b98a8' : n > 0.33 ? '#7f8c9c' : '#748191';
          ctx.fillStyle = base;
          ctx.fillRect(tx + 1, ty + 1, tileSize - 2, tileSize - 2);

          // Crisp pixel bevel highlight (top/left) & shade (bottom/right)
          ctx.fillStyle = '#9aa8b8';
          ctx.fillRect(tx + 1, ty + 1, tileSize - 2, 1);
          ctx.fillRect(tx + 1, ty + 1, 1, tileSize - 2);
          ctx.fillStyle = '#5a6573';
          ctx.fillRect(tx + 1, ty + tileSize - 2, tileSize - 2, 1);
          ctx.fillRect(tx + tileSize - 2, ty + 1, 1, tileSize - 2);

          // Tiny pixel speckles
          if (n > 0.5) {
            ctx.fillStyle = '#657282';
            ctx.fillRect(tx + 5, ty + 6, 2, 2);
          }
        }
      }
    },
    10,
    10,
  );
}

function makeVoxelGrassTexture(): THREE.CanvasTexture {
  return makePixelCanvas(
    32,
    32,
    (ctx, w, h) => {
      const greens = ['#2f6b47', '#387d52', '#428f5d', '#285d3d', '#4ea068'];
      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const n = seededNoise(x, y, 21);
          ctx.fillStyle = greens[Math.floor(n * greens.length)];
          ctx.fillRect(x, y, 2, 2);
        }
      }
      // Tiny pixel wildflowers
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(6, 10, 2, 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(22, 24, 2, 2);
    },
    8,
    8,
  );
}

function makeVoxelStorefrontTexture(): THREE.CanvasTexture {
  return makePixelCanvas(64, 32, (ctx, w, h) => {
    // Dark structural brick/steel frame
    ctx.fillStyle = '#202836';
    ctx.fillRect(0, 0, w, h);

    // 4 crisp pixel-art warm shopfront bays
    for (let i = 0; i < 4; i++) {
      const bx = 2 + i * 16;
      // Glowing pixel interior window
      ctx.fillStyle = '#ffdf9e';
      ctx.fillRect(bx, 4, 12, 10);
      ctx.fillStyle = '#f5b963';
      ctx.fillRect(bx, 14, 12, 8);
      ctx.fillStyle = '#b47438';
      ctx.fillRect(bx, 22, 12, 7);

      // Pixel interior silhouettes (shelves, monitors, hanging lamps)
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(bx + 2, 18, 8, 2);
      ctx.fillRect(bx + 3, 23, 6, 6);
      ctx.fillStyle = '#fff4d6';
      ctx.fillRect(bx + 5, 5, 2, 2);

      // Crisp mullion bars & diagonal pixel glass glint
      ctx.fillStyle = '#1b2230';
      ctx.fillRect(bx + 6, 4, 1, 25);
      ctx.fillRect(bx, 12, 12, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + 2, 6, 1, 3);
      ctx.fillRect(bx + 3, 5, 1, 2);
    }

    // Top pixel cornice highlight
    ctx.fillStyle = '#3c4a60';
    ctx.fillRect(0, 0, w, 2);
    ctx.fillStyle = '#111620';
    ctx.fillRect(0, 30, w, 2);
  });
}

function makeVoxelFacadeStyle(
  wallBase: string,
  wallHighlight: string,
  wallShade: string,
  litWarm: string,
  litCool: string,
  salt: number,
): THREE.CanvasTexture {
  return makePixelCanvas(
    64,
    64,
    (ctx, w, h) => {
      // Base pixel masonry / modular panel grid
      ctx.fillStyle = wallBase;
      ctx.fillRect(0, 0, w, h);

      for (let y = 0; y < h; y += 8) {
        ctx.fillStyle = wallShade;
        ctx.fillRect(0, y, w, 1);
        ctx.fillStyle = wallHighlight;
        ctx.fillRect(0, y + 1, w, 1);
      }
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = wallHighlight;
        ctx.fillRect(x, 0, 1, h);
        ctx.fillStyle = wallShade;
        ctx.fillRect(x + 15, 0, 1, h);
      }

      // 4x4 grid of crisp pixel-art windows with interior blinds & reflections
      const cols = 4;
      const rows = 4;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const wx = c * 16 + 3;
          const wy = r * 16 + 3;
          const ww = 10;
          const wh = 10;
          const n = seededNoise(c + salt * 3, r + salt * 5, salt);

          // Recessed window frame
          ctx.fillStyle = '#121824';
          ctx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);

          if (n < 0.36) {
            ctx.fillStyle = litWarm;
            ctx.fillRect(wx, wy, ww, wh);
            ctx.fillStyle = '#fff5d1';
            ctx.fillRect(wx + 1, wy + 1, ww - 2, 3);
            ctx.fillStyle = 'rgba(92, 58, 28, 0.45)';
            ctx.fillRect(wx + 2, wy + 6, 4, 4);
          } else if (n < 0.52) {
            ctx.fillStyle = litCool;
            ctx.fillRect(wx, wy, ww, wh);
            ctx.fillStyle = '#bae6fd';
            ctx.fillRect(wx + 1, wy + 1, 3, 2);
            ctx.fillStyle = '#0e4a6b';
            ctx.fillRect(wx, wy + 6, ww, 4);
          } else {
            ctx.fillStyle = '#1f2d40';
            ctx.fillRect(wx, wy, ww, wh);
            ctx.fillStyle = '#2d415c';
            ctx.fillRect(wx + 1, wy + 1, ww - 2, 4);
            // Crisp diagonal pixel reflection
            ctx.fillStyle = '#4c6b94';
            ctx.fillRect(wx + 2, wy + 2, 2, 1);
            ctx.fillRect(wx + 1, wy + 3, 2, 1);
          }

          // Window sill highlight
          ctx.fillStyle = wallHighlight;
          ctx.fillRect(wx - 1, wy + wh + 1, ww + 2, 1);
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
    // Crisp stepped pixel gradient background
    ctx.fillStyle = bgTop;
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = bgBot;
    ctx.fillRect(0, h / 2, w, h / 2);

    // Pixel dither stripe in the middle
    ctx.fillStyle = bgTop;
    for (let x = 0; x < w; x += 4) {
      ctx.fillRect(x, h / 2, 2, 2);
      ctx.fillRect(x + 2, h / 2 + 2, 2, 2);
    }

    // Outer neon pixel border
    ctx.fillStyle = accent;
    ctx.fillRect(2, 2, w - 4, 2);
    ctx.fillRect(2, h - 4, w - 4, 2);
    ctx.fillRect(2, 2, 2, h - 4);
    ctx.fillRect(w - 4, 2, 2, h - 4);

    // Handcrafted pixel art icon on the right side
    const ix = 94;
    const iy = 14;
    ctx.fillStyle = accent;
    if (iconKind === 'grid') {
      ctx.fillRect(ix + 6, iy, 12, 4);
      ctx.fillRect(ix + 2, iy + 4, 4, 16);
      ctx.fillRect(ix + 18, iy + 4, 4, 16);
      ctx.fillRect(ix + 6, iy + 20, 12, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ix + 9, iy + 9, 6, 6);
    } else if (iconKind === 'soda') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(ix + 6, iy + 2, 12, 4);
      ctx.fillStyle = accent;
      ctx.fillRect(ix + 4, iy + 6, 16, 22);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ix + 6, iy + 12, 12, 6);
    } else if (iconKind === 'car') {
      ctx.fillRect(ix + 4, iy + 8, 16, 6);
      ctx.fillRect(ix, iy + 14, 24, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ix + 2, iy + 16, 4, 3);
      ctx.fillRect(ix + 18, iy + 16, 4, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ix + 3, iy + 22, 5, 4);
      ctx.fillRect(ix + 16, iy + 22, 5, 4);
    } else if (iconKind === 'coffee') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(ix + 4, iy + 10, 14, 16);
      ctx.fillRect(ix + 18, iy + 13, 4, 8);
      ctx.fillStyle = accent;
      ctx.fillRect(ix + 6, iy + 4, 2, 4);
      ctx.fillRect(ix + 11, iy + 2, 2, 6);
    } else {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(ix + 6, iy + 6, 12, 8);
      ctx.fillRect(ix + 2, iy + 10, 20, 10);
      ctx.fillStyle = accent;
      ctx.fillRect(ix + 6, iy + 22, 12, 3);
    }

    // Crisp retro pixel typography
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(brand, 9, 28);
    ctx.fillStyle = accent;
    ctx.font = 'bold 8px monospace';
    ctx.fillText(tagline, 9, 44);
  });
}

function makeVoxelTerminalTexture(): THREE.CanvasTexture {
  return makePixelCanvas(96, 64, (ctx, w, h) => {
    ctx.fillStyle = '#071320';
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
      // Crisp voxel wood-plank / dark slate parquet for cozy hacker bedroom!
      for (let y = 0; y < h; y += 8) {
        const offset = (y / 8) % 2 === 0 ? 0 : 16;
        for (let x = -16; x < w; x += 32) {
          const n = seededNoise(x + offset, y, 42);
          ctx.fillStyle = n > 0.65 ? '#354052' : n > 0.33 ? '#2c3647' : '#262f3e';
          ctx.fillRect(x + offset, y, 31, 7);
          ctx.fillStyle = '#404e63';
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
      ctx.fillStyle = '#1d2636';
      ctx.fillRect(0, 0, w, h);
      // Pixel acoustic wall panels
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = '#243044';
        ctx.fillRect(x + 1, 4, 14, h - 10);
        ctx.fillStyle = '#141b26';
        ctx.fillRect(x, 0, 1, h);
      }
      // Baseboard trim
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, h - 6, w, 6);
      ctx.fillStyle = '#475569';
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

    // Pixel sunset + voxel skyline poster art!
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(18, 12, 28, 22);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(18, 24, 28, 10);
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

export function createWorldTexturePack(_renderer: THREE.WebGLRenderer): WorldTexturePack {
  const asphaltMap = makeVoxelAsphaltTexture();
  const sidewalkMap = makeVoxelSidewalkTexture();
  const grassMap = makeVoxelGrassTexture();
  const storefrontMap = makeVoxelStorefrontTexture();

  const facadeStyles = [
    makeVoxelFacadeStyle('#5b6778', '#707e92', '#444e5c', '#f5cb7f', '#5bb8de', 1),
    makeVoxelFacadeStyle('#6b5a55', '#826e68', '#524440', '#ffda96', '#67e8f9', 2),
    makeVoxelFacadeStyle('#415169', '#556987', '#303c4f', '#fbbf24', '#38bdf8', 3),
    makeVoxelFacadeStyle('#55606e', '#6c798a', '#3d4652', '#fde68a', '#34d399', 4),
  ];

  // 100% original / witty parody billboards (zero third-party IP!)
  const billboardTextures = [
    makeVoxelBillboardTexture('GRIDOS 9', 'REDE URBANA LIVE', '#0f2947', '#08172b', '#38bdf8', 'grid'),
    makeVoxelBillboardTexture('BYTECOLA', 'OVERCLOCK 0% SONO', '#451233', '#24081b', '#f472b6', 'soda'),
    makeVoxelBillboardTexture('PIXELCAR', 'PILOTO AUTÔNOMO', '#3d280f', '#1f1407', '#fbbf24', 'car'),
    makeVoxelBillboardTexture('CAFÉ 404', 'PING BAIXO 24H', '#12382b', '#081c15', '#34d399', 'coffee'),
    makeVoxelBillboardTexture('NUVEMCORP', 'SERVIDOR NA BRISA', '#1e244d', '#0f132e', '#818cf8', 'cloud'),
  ];

  const contactShadowMap = makeContactShadowTexture();
  const terminalScreenMap = makeVoxelTerminalTexture();
  const roomFloorMap = makeRoomFloorTexture();
  const roomWallMap = makeRoomWallTexture();
  const roomPosterMap = makeRoomPosterTexture();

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
    },
  };
}
