import * as THREE from 'three';
import type { ElementType } from '../../game/types';

export type TextureKind =
  | 'grass'
  | 'moss_stone'
  | 'cave_rock'
  | 'cracked_wall'
  | 'void_cracked'
  | 'bark'
  | 'wood'
  | 'swamp_mud'
  | 'poison_water'
  | 'heal_water'
  | 'waterfall'
  | 'bone_dirt'
  | 'crypt_stone'
  | 'sand'
  | 'sandstone'
  | 'tomb_wall'
  | 'castle_wall'
  | 'castle_floor'
  | 'dungeon_wall'
  | 'dungeon_floor'
  | 'ice_floor'
  | 'ice_wall'
  | 'obsidian'
  | 'lava'
  | 'gold_trim'
  | 'iron_gate'
  | 'quicksand'
  | 'crate';

interface CachedTex {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class TextureLibrary {
  private baseCache = new Map<TextureKind, CachedTex>();
  private matCache = new Map<string, THREE.MeshStandardMaterial>();
  private decalCache = new Map<string, THREE.CanvasTexture>();

  private buildBase(kind: TextureKind): CachedTex {
    const existing = this.baseCache.get(kind);
    if (existing) return existing;

    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;

    const b = document.createElement('canvas');
    b.width = size;
    b.height = size;
    const bctx = b.getContext('2d')!;
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    const rng = mulberry32(kind.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7));

    const drawNoise = (count: number, minR: number, maxR: number, colors: string[], alpha = 0.25) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
        const x = rng() * size;
        const y = rng() * size;
        const r = minR + rng() * (maxR - minR);
        ctx.fillRect(x, y, r, r);
        const bv = Math.floor(90 + rng() * 110);
        bctx.fillStyle = `rgba(${bv},${bv},${bv},${alpha * 0.8})`;
        bctx.fillRect(x, y, r, r);
      }
      ctx.restore();
    };

    const drawBricks = (
      rows: number,
      cols: number,
      baseColors: string[],
      mortar: string,
      gap = 4,
      mossColor?: string
    ) => {
      ctx.fillStyle = mortar;
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#202020';
      bctx.fillRect(0, 0, size, size);
      const rh = size / rows;
      const cw = size / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const x = col * cw + off + gap * 0.5;
          const y = r * rh + gap * 0.5;
          const w = cw - gap;
          const h = rh - gap;
          ctx.fillStyle = baseColors[Math.floor(rng() * baseColors.length)];
          ctx.fillRect(x, y, w, h);
          // Subtle bevel highlight
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(x, y, w, 2);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(x, y + h - 2, w, 2);
          const bv = Math.floor(145 + rng() * 75);
          bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bctx.fillRect(x, y, w, h);
          if (mossColor && rng() < 0.35) {
            ctx.fillStyle = mossColor;
            ctx.globalAlpha = 0.45;
            ctx.fillRect(x + rng() * w * 0.5, y, w * (0.25 + rng() * 0.35), 4 + rng() * 6);
            ctx.globalAlpha = 1;
          }
        }
      }
    };

    switch (kind) {
      case 'grass':
        ctx.fillStyle = '#38542c';
        ctx.fillRect(0, 0, size, size);
        drawNoise(1400, 2, 8, ['#2d4623', '#436634', '#4e7338', '#334d28', '#5c5334'], 0.35);
        for (let i = 0; i < 240; i++) {
          ctx.fillStyle = rng() > 0.5 ? '#5c8241' : '#2a401f';
          ctx.fillRect(rng() * size, rng() * size, 2, 5 + rng() * 5);
        }
        break;
      case 'moss_stone':
        drawBricks(6, 3, ['#646b60', '#565d53', '#70776b', '#4d544a'], '#2b3027', 4, '#3e6b32');
        drawNoise(600, 1, 5, ['#3d443a', '#838b7d', '#3e6931'], 0.22);
        break;
      case 'cave_rock':
        ctx.fillStyle = '#484542';
        ctx.fillRect(0, 0, size, size);
        drawNoise(1200, 4, 18, ['#383532', '#57534e', '#635d56', '#2e2b29'], 0.38);
        ctx.strokeStyle = 'rgba(18,16,15,0.55)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 18; i++) {
          ctx.beginPath();
          let x = rng() * size;
          let y = rng() * size;
          ctx.moveTo(x, y);
          for (let s = 0; s < 5; s++) {
            x += (rng() - 0.5) * 44;
            y += (rng() - 0.5) * 44;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        break;
      case 'cracked_wall':
        drawBricks(6, 3, ['#7f6951', '#6e5943', '#8c745a', '#614d3a'], '#261b12', 5);
        drawNoise(400, 2, 8, ['#9e8364', '#3b2c1d'], 0.25);
        // Prominent glowing amber-dark fracture lines signaling destructibility (Type E)
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          bctx.beginPath();
          let x = size * (0.2 + rng() * 0.6);
          let y = size * (0.1 + rng() * 0.8);
          ctx.moveTo(x, y);
          bctx.moveTo(x, y);
          for (let s = 0; s < 7; s++) {
            x += (rng() - 0.5) * 65;
            y += (rng() - 0.5) * 65;
            ctx.lineTo(x, y);
            bctx.lineTo(x, y);
          }
          ctx.strokeStyle = '#140c06';
          ctx.lineWidth = 7;
          ctx.stroke();
          ctx.strokeStyle = '#d98a3c';
          ctx.lineWidth = 2;
          ctx.stroke();
          bctx.strokeStyle = '#000000';
          bctx.lineWidth = 8;
          bctx.stroke();
        }
        break;
      case 'void_cracked':
        // Subtle crypt stone with ominous violet-black fractures for the unmapped secret passage
        drawBricks(6, 4, ['#464054', '#3a3447', '#524b63', '#332d40'], '#140e1c', 4);
        drawNoise(420, 2, 7, ['#685c82', '#1f162b'], 0.25);
        for (let i = 0; i < 8; i++) {
          ctx.beginPath();
          bctx.beginPath();
          let x = size * (0.2 + rng() * 0.6);
          let y = size * (0.1 + rng() * 0.8);
          ctx.moveTo(x, y);
          bctx.moveTo(x, y);
          for (let s = 0; s < 7; s++) {
            x += (rng() - 0.5) * 62;
            y += (rng() - 0.5) * 62;
            ctx.lineTo(x, y);
            bctx.lineTo(x, y);
          }
          ctx.strokeStyle = '#090310';
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          bctx.strokeStyle = '#000000';
          bctx.lineWidth = 7;
          bctx.stroke();
        }
        break;
      case 'bark':
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 120; i++) {
          const x = rng() * size;
          const w = 3 + rng() * 8;
          ctx.fillStyle = rng() > 0.5 ? '#362519' : '#5e4430';
          ctx.fillRect(x, 0, w, size);
          bctx.fillStyle = rng() > 0.5 ? '#404040' : '#c0c0c0';
          bctx.fillRect(x, 0, w, size);
        }
        drawNoise(300, 2, 6, ['#3a572a', '#291c12'], 0.22);
        break;
      case 'wood':
        ctx.fillStyle = '#62462c';
        ctx.fillRect(0, 0, size, size);
        for (let r = 0; r < 6; r++) {
          const y = r * (size / 6);
          ctx.fillStyle = r % 2 === 0 ? '#6a4b2f' : '#5a3f27';
          ctx.fillRect(0, y + 2, size, size / 6 - 4);
          ctx.fillStyle = '#26190e';
          ctx.fillRect(0, y, size, 3);
          bctx.fillStyle = '#202020';
          bctx.fillRect(0, y, size, 4);
          for (let g = 0; g < 18; g++) {
            ctx.fillStyle = 'rgba(35,20,10,0.22)';
            ctx.fillRect(0, y + 4 + rng() * (size / 6 - 8), size, 1.5);
          }
        }
        break;
      case 'crate':
        ctx.fillStyle = '#7c5633';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = i % 2 ? '#724d2c' : '#875f39';
          ctx.fillRect(16, 16 + i * 45, size - 32, 41);
        }
        ctx.strokeStyle = '#3d2714';
        ctx.lineWidth = 22;
        ctx.strokeRect(11, 11, size - 22, size - 22);
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(18, 18);
        ctx.lineTo(size - 18, size - 18);
        ctx.stroke();
        break;
      case 'swamp_mud':
        ctx.fillStyle = '#3d4029';
        ctx.fillRect(0, 0, size, size);
        drawNoise(1000, 4, 14, ['#2e311e', '#4f5432', '#3a3222', '#52612f'], 0.35);
        break;
      case 'poison_water':
        ctx.fillStyle = '#2d5c24';
        ctx.fillRect(0, 0, size, size);
        drawNoise(600, 6, 22, ['#3f7d28', '#5fa82e', '#1f4219', '#7dc934'], 0.32);
        for (let i = 0; i < 32; i++) {
          ctx.strokeStyle = 'rgba(170,255,90,0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rng() * size, rng() * size, 3 + rng() * 9, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      case 'heal_water':
        ctx.fillStyle = '#1d8a99';
        ctx.fillRect(0, 0, size, size);
        drawNoise(500, 8, 24, ['#2ab3c2', '#5ce1e6', '#166875'], 0.3);
        for (let i = 0; i < 20; i++) {
          ctx.strokeStyle = 'rgba(200,255,255,0.4)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rng() * size, rng() * size, 6 + rng() * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      case 'waterfall':
        ctx.fillStyle = '#3ca8c9';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 160; i++) {
          ctx.fillStyle = rng() > 0.35 ? 'rgba(210,248,255,0.48)' : 'rgba(35,120,160,0.45)';
          ctx.fillRect(rng() * size, rng() * size, 3 + rng() * 6, 30 + rng() * 90);
        }
        break;
      case 'quicksand':
        ctx.fillStyle = '#7d6c3e';
        ctx.fillRect(0, 0, size, size);
        for (let r = 16; r < 128; r += 18) {
          ctx.strokeStyle = 'rgba(58,46,22,0.45)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(128, 128, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        drawNoise(500, 2, 7, ['#9c874e', '#594b28'], 0.3);
        break;
      case 'bone_dirt':
        ctx.fillStyle = '#2f2d38';
        ctx.fillRect(0, 0, size, size);
        drawNoise(900, 3, 12, ['#24222b', '#3e3b4a', '#4a4554', '#6d6975'], 0.3);
        break;
      case 'crypt_stone':
        drawBricks(6, 4, ['#4b4856', '#3f3c49', '#585466', '#383542'], '#1b1921', 4);
        drawNoise(500, 2, 6, ['#6e697d', '#25222c'], 0.22);
        break;
      case 'sand':
        ctx.fillStyle = '#cfa262';
        ctx.fillRect(0, 0, size, size);
        for (let y = 0; y < size; y += 16) {
          ctx.fillStyle = 'rgba(255,228,175,0.22)';
          ctx.fillRect(0, y, size, 6);
          ctx.fillStyle = 'rgba(140,95,42,0.18)';
          ctx.fillRect(0, y + 6, size, 5);
          bctx.fillStyle = '#b0b0b0';
          bctx.fillRect(0, y, size, 6);
        }
        drawNoise(700, 1, 4, ['#dfb678', '#b58647'], 0.28);
        break;
      case 'sandstone':
        drawBricks(6, 3, ['#c49558', '#b48449', '#d1a366', '#a8783f'], '#694722', 4);
        drawNoise(450, 2, 6, ['#e0b77e', '#825b2d'], 0.22);
        break;
      case 'tomb_wall':
        drawBricks(5, 3, ['#9e7748', '#8c673b', '#ad8452'], '#473018', 5);
        ctx.fillStyle = 'rgba(54, 34, 14, 0.55)';
        ctx.fillRect(0, 108, size, 40);
        ctx.fillStyle = '#e0b354';
        for (let x = 14; x < size; x += 32) {
          ctx.fillRect(x, 118, 12, 20);
          ctx.clearRect(x + 4, 123, 4, 10);
          ctx.fillStyle = '#5c3c1b';
          ctx.fillRect(x + 4, 123, 4, 10);
          ctx.fillStyle = '#e0b354';
        }
        break;
      case 'castle_wall':
        drawBricks(8, 4, ['#646368', '#56555a', '#727076', '#4c4b50'], '#232226', 4);
        drawNoise(500, 2, 5, ['#88868d', '#333236'], 0.2);
        break;
      case 'castle_floor':
        drawBricks(4, 4, ['#57524e', '#4c4743', '#635d58', '#443f3c'], '#221f1d', 5);
        drawNoise(400, 2, 6, ['#78706a', '#2d2926'], 0.2);
        break;
      case 'dungeon_wall':
        drawBricks(7, 3, ['#4d4542', '#3f3835', '#5a504c', '#36302e'], '#171312', 5, '#3b4a33');
        drawNoise(600, 2, 7, ['#26201e', '#6e625c'], 0.25);
        break;
      case 'dungeon_floor':
        drawBricks(4, 4, ['#3f3936', '#49423e', '#35302d'], '#161312', 6);
        drawNoise(500, 2, 6, ['#5c534d', '#1f1b19'], 0.25);
        break;
      case 'ice_floor':
        ctx.fillStyle = '#6ec2e0';
        ctx.fillRect(0, 0, size, size);
        drawNoise(500, 6, 24, ['#8fd8f2', '#4fa3c4', '#b8ecff', '#3c88a8'], 0.28);
        ctx.strokeStyle = 'rgba(230,250,255,0.55)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
          ctx.beginPath();
          const x = rng() * size;
          const y = rng() * size;
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rng() - 0.5) * 90, y + (rng() - 0.5) * 90);
          ctx.stroke();
        }
        break;
      case 'ice_wall':
        drawBricks(6, 3, ['#598fad', '#4a7d9c', '#6ba3c2', '#3f6e8c'], '#203c4f', 4);
        drawNoise(400, 3, 10, ['#a9e2ff', '#2d536b'], 0.24);
        break;
      case 'obsidian':
        drawBricks(6, 3, ['#302438', '#261c2e', '#3c2d47', '#1f1726'], '#0e0912', 5);
        drawNoise(400, 2, 8, ['#5a3d6e', '#150e1c'], 0.25);
        break;
      case 'lava':
        ctx.fillStyle = '#d93800';
        ctx.fillRect(0, 0, size, size);
        drawNoise(600, 6, 24, ['#ff6a00', '#ffb700', '#7a1200', '#380a04'], 0.42);
        break;
      case 'gold_trim':
        ctx.fillStyle = '#b88938';
        ctx.fillRect(0, 0, size, size);
        drawNoise(300, 3, 10, ['#e0b55c', '#7d591e', '#f5d482'], 0.3);
        break;
      case 'iron_gate':
        ctx.fillStyle = '#2d3136';
        ctx.fillRect(0, 0, size, size);
        drawNoise(300, 2, 6, ['#4a4f57', '#5c3b28', '#1a1c1f'], 0.35);
        break;
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;

    const bump = new THREE.CanvasTexture(b);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

    const entry = { map, bump };
    this.baseCache.set(kind, entry);
    return entry;
  }

  public getMaterial(
    kind: TextureKind,
    repeatX = 1,
    repeatY = 1,
    opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number; transparent?: boolean; opacity?: number }
  ): THREE.MeshStandardMaterial {
    const rx = Math.max(0.25, Math.round(repeatX * 2) / 2);
    const ry = Math.max(0.25, Math.round(repeatY * 2) / 2);
    const key = `${kind}_${rx}_${ry}_${opts?.emissive ?? 0}_${opts?.opacity ?? 1}`;
    const cached = this.matCache.get(key);
    if (cached) return cached;

    const base = this.buildBase(kind);
    const map = base.map.clone();
    map.needsUpdate = true;
    map.repeat.set(rx, ry);

    const bump = base.bump.clone();
    bump.needsUpdate = true;
    bump.repeat.set(rx, ry);

    const defaults: Partial<Record<TextureKind, { r: number; m: number; em?: number; ei?: number }>> = {
      ice_floor: { r: 0.14, m: 0.15 },
      ice_wall: { r: 0.28, m: 0.12 },
      gold_trim: { r: 0.32, m: 0.78 },
      iron_gate: { r: 0.48, m: 0.72 },
      lava: { r: 0.6, m: 0.0, em: 0xff4d00, ei: 1.35 },
      poison_water: { r: 0.22, m: 0.05, em: 0x2d6b18, ei: 0.45 },
      heal_water: { r: 0.18, m: 0.08, em: 0x1da8bd, ei: 0.55 },
      waterfall: { r: 0.2, m: 0.05, em: 0x3ea8cf, ei: 0.4 },
      cracked_wall: { r: 0.85, m: 0.05, em: 0x5c2f08, ei: 0.28 },
      void_cracked: { r: 0.78, m: 0.12, em: 0x3b0764, ei: 0.35 },
      obsidian: { r: 0.35, m: 0.25 },
    };
    const d = defaults[kind] ?? { r: 0.86, m: 0.05 };

    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: bump,
      bumpScale: kind === 'ice_floor' || kind === 'heal_water' ? 0.02 : 0.09,
      roughness: opts?.roughness ?? d.r,
      metalness: opts?.metalness ?? d.m,
      emissive: new THREE.Color(opts?.emissive ?? d.em ?? 0x000000),
      emissiveIntensity: opts?.emissiveIntensity ?? d.ei ?? 0,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
    });
    if (kind === 'lava' || kind === 'poison_water' || kind === 'heal_water') {
      mat.emissiveMap = map;
    }
    this.matCache.set(key, mat);
    return mat;
  }

  public getSignTexture(title: string, symbol: string, color = '#f0c878', bg = '#2b221a'): THREE.CanvasTexture {
    const key = `sign_${title}_${symbol}_${color}_${bg}`;
    const hit = this.decalCache.get(key);
    if (hit) return hit;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = color;
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 232, 232);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 208, 208);

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 96px Georgia, serif';
    ctx.fillText(symbol, 128, title ? 108 : 128);

    if (title) {
      ctx.font = 'bold 24px Georgia, serif';
      const lines = title.split('\n');
      lines.forEach((line, i) => {
        ctx.fillText(line, 128, 188 + (i - (lines.length - 1) * 0.5) * 28, 206);
      });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.decalCache.set(key, tex);
    return tex;
  }

  public getRuneTexture(element: ElementType, orderLabel?: string): THREE.CanvasTexture {
    const palette: Record<ElementType, { color: string; sym: string; name: string }> = {
      fire: { color: '#ff6b2b', sym: '▲', name: 'ОГОНЬ' },
      ice: { color: '#62dcff', sym: '❄', name: 'ЛЁД' },
      lightning: { color: '#ffe44d', sym: '⚡', name: 'МОЛНИЯ' },
      acid: { color: '#7dff42', sym: '☣', name: 'КИСЛОТА' },
      dark: { color: '#c47aff', sym: '☠', name: 'ТЬМА' },
      holy: { color: '#fff3b0', sym: '✦', name: 'СВЕТ' },
      arcane: { color: '#6effdc', sym: '◈', name: 'ЭФИР' },
      physical: { color: '#d8cbb8', sym: '⚔', name: 'СТАЛЬ' },
    };
    const p = palette[element];
    return this.getSignTexture(orderLabel ? `${orderLabel} · ${p.name}` : p.name, p.sym, p.color, '#1d1924');
  }

  public getPortalTexture(variant: 'lit' | 'active' | 'void'): THREE.CanvasTexture {
    const key = `portal_${variant}`;
    const hit = this.decalCache.get(key);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    if (variant === 'void') {
      grad.addColorStop(0, '#05010d');
      grad.addColorStop(0.24, '#240544');
      grad.addColorStop(0.52, '#9333ea');
      grad.addColorStop(0.76, '#e879f9');
      grad.addColorStop(0.92, '#3b0764');
      grad.addColorStop(1, 'rgba(12, 2, 24, 0)');
    } else if (variant === 'active') {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, '#72fff0');
      grad.addColorStop(0.62, '#1f8ed9');
      grad.addColorStop(0.88, '#4c28a8');
      grad.addColorStop(1, 'rgba(18, 8, 38, 0)');
    } else {
      grad.addColorStop(0, '#fff0b3');
      grad.addColorStop(0.3, '#ff8c2b');
      grad.addColorStop(0.65, '#a82258');
      grad.addColorStop(0.9, '#3d0e36');
      grad.addColorStop(1, 'rgba(20, 4, 18, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle =
      variant === 'void'
        ? 'rgba(240,171,252,0.72)'
        : variant === 'active'
        ? 'rgba(220,255,250,0.65)'
        : 'rgba(255,210,130,0.6)';
    ctx.lineWidth = 4;
    for (let arm = 0; arm < 5; arm++) {
      ctx.beginPath();
      for (let t = 0; t < 40; t++) {
        const ang = (arm * Math.PI * 2) / 5 + t * 0.16;
        const r = t * 2.9;
        const x = 128 + Math.cos(ang) * r;
        const y = 128 + Math.sin(ang) * r;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.decalCache.set(key, tex);
    return tex;
  }
}

export const textures = new TextureLibrary();
