import * as THREE from 'three';
import type { ElementType, EnemyKind, MinimapRect, SurfaceType } from '../game/types';
import type { BiomeAtmosphere } from '../game/Renderer';
import type { PhysicsWorld } from '../game/Physics';
import { textures, type TextureKind } from '../assets/procedural/textures';
import { createBrazierMesh, createTreeMesh } from '../assets/procedural/meshes';
import { PuzzleNode, type IceSpikeTrap, type LeverInit, type MovingDoor, type PrisonerCell } from '../entities/Lever';
import { Pickup, type PickupInit } from '../entities/Pickup';
import { Portal } from '../entities/Portal';
import type { Enemy } from '../entities/Enemy';
import { createEnemy } from '../entities/enemies';

export interface SequencePuzzle {
  group: string;
  order: ElementType[];
  progress: number;
  solved: boolean;
  errorDamage?: number;
  onStep?: (step: number) => void;
  onSolved: () => void;
}

export interface TriggerBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  fired: boolean;
  onEnter: () => void;
}

export interface LevelCallbacks {
  showBanner: (text: string, tone?: 'info' | 'warn' | 'gold' | 'danger' | 'success') => void;
  playSfx: (kind: import('../game/Audio').SfxKind, gain?: number) => void;
  openDoor: (id: string) => void;
  closeDoor: (id: string) => void;
  spawnPickup: (init: PickupInit) => void;
  activateBoss: (kind?: import('../game/types').BossKind) => void;
  addPuzzleSolved: () => void;
  addPortalSeal: (sealId: string) => void;
  setSubObjective: (text: string) => void;
  spawnPack?: (kind: EnemyKind, positions: THREE.Vector3[], tag?: string) => void;
}

export interface SecretPortalInfo {
  portal: Portal;
  targetLevel: number;
  returnPos: THREE.Vector3;
  returnYaw: number;
}

export interface BuiltLevel {
  index: number;
  isBonus: boolean;
  group: THREE.Group;
  atmosphere: BiomeAtmosphere;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  portal: Portal | null;
  secretPortal: SecretPortalInfo | null;
  secretPortals: SecretPortalInfo[];
  altarPos: THREE.Vector3 | null;
  puzzles: PuzzleNode[];
  doors: Map<string, MovingDoor>;
  pickups: Pickup[];
  enemies: Enemy[];
  sequences: Map<string, SequencePuzzle>;
  triggers: TriggerBox[];
  iceTraps: IceSpikeTrap[];
  prisoners: PrisonerCell[];
  flames: THREE.Mesh[];
  scrollMats: THREE.MeshStandardMaterial[];
  ambientPoints: THREE.Points | null;
  minimapRects: MinimapRect[];
  requiredSeals: number;
  menuOrbitCenter: THREE.Vector3;
  initialObjective: string;
  onAllLevers?: () => void;
}

export class LevelBuilder {
  public group = new THREE.Group();
  public puzzles: PuzzleNode[] = [];
  public doors = new Map<string, MovingDoor>();
  public pickups: Pickup[] = [];
  public enemies: Enemy[] = [];
  public sequences = new Map<string, SequencePuzzle>();
  public triggers: TriggerBox[] = [];
  public iceTraps: IceSpikeTrap[] = [];
  public prisoners: PrisonerCell[] = [];
  public flames: THREE.Mesh[] = [];
  public scrollMats: THREE.MeshStandardMaterial[] = [];
  public minimapRects: MinimapRect[] = [];
  public portal: Portal | null = null;
  public secretPortal: SecretPortalInfo | null = null;
  public secretPortals: SecretPortalInfo[] = [];
  public isBonus = false;
  public altarPos: THREE.Vector3 | null = null;
  public ambientPoints: THREE.Points | null = null;
  public spawnPos = new THREE.Vector3(0, 0.1, 10);
  public spawnYaw = 0;
  public menuOrbitCenter = new THREE.Vector3(0, 2.5, -2);
  public requiredSeals = 2;
  public initialObjective = '';
  public onAllLevers?: () => void;
  private pointLightCount = 0;
  private uid = 1;

  constructor(public physics: PhysicsWorld, public cb: LevelCallbacks) {}

  public floor(
    cx: number,
    yTop: number,
    cz: number,
    w: number,
    d: number,
    tex: TextureKind,
    surface: SurfaceType = 'stone',
    thickness = 1.0,
    mapKind: MinimapRect['kind'] | null = 'floor'
  ): THREE.Mesh {
    const mat = textures.getMaterial(tex, Math.max(1, w / 4), Math.max(1, d / 4));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, d), mat);
    mesh.position.set(cx, yTop - thickness * 0.5, cz);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.physics.addBox(cx, yTop - thickness * 0.5, cz, w, thickness, d, surface);
    if (mapKind) {
      this.minimapRects.push({ x: cx - w * 0.5, z: cz - d * 0.5, w, d, kind: mapKind });
    }
    return mesh;
  }

  public ceiling(cx: number, yBottom: number, cz: number, w: number, d: number, tex: TextureKind): void {
    const mat = textures.getMaterial(tex, Math.max(1, w / 5), Math.max(1, d / 5));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, d), mat);
    mesh.position.set(cx, yBottom + 0.4, cz);
    this.group.add(mesh);
    this.physics.addBox(cx, yBottom + 0.4, cz, w, 0.8, d, 'stone');
  }

  public wall(
    cx: number,
    yBottom: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    tex: TextureKind,
    showOnMap = true
  ): THREE.Mesh {
    const span = Math.max(w, d);
    const mat = textures.getMaterial(tex, Math.max(1, span / 4), Math.max(1, h / 4));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, yBottom + h * 0.5, cz);
    mesh.castShadow = h <= 14;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.physics.addBox(cx, yBottom + h * 0.5, cz, w, h, d, 'stone');
    if (showOnMap) {
      this.minimapRects.push({ x: cx - w * 0.5, z: cz - d * 0.5, w, d, kind: 'wall' });
    }
    return mesh;
  }

  /** Draws a wall segment strictly on the minimap (no 3D mesh/collider) to conceal a secret doorway */
  public fakeMapWall(cx: number, cz: number, w: number, d: number): void {
    this.minimapRects.push({ x: cx - w * 0.5, z: cz - d * 0.5, w, d, kind: 'wall' });
  }

  /** Builds a wall along X (at z) with an optional centered doorway opening of width `openW` */
  public wallX(
    cx: number,
    y: number,
    z: number,
    totalW: number,
    h: number,
    tex: TextureKind,
    openW = 0,
    openH = 4.2,
    thick = 1.0,
    openOffset = 0,
    showOnMap = true
  ): void {
    if (openW <= 0) {
      this.wall(cx, y, z, totalW, h, thick, tex, showOnMap);
      return;
    }
    const leftEdge = cx - totalW * 0.5;
    const rightEdge = cx + totalW * 0.5;
    const oL = cx + openOffset - openW * 0.5;
    const oR = cx + openOffset + openW * 0.5;
    if (oL - leftEdge > 0.2) {
      this.wall((leftEdge + oL) * 0.5, y, z, oL - leftEdge, h, thick, tex, showOnMap);
    }
    if (rightEdge - oR > 0.2) {
      this.wall((oR + rightEdge) * 0.5, y, z, rightEdge - oR, h, thick, tex, showOnMap);
    }
    if (h - openH > 0.2) {
      this.wall(cx + openOffset, y + openH, z, openW, h - openH, thick, tex, false);
    }
  }

  /** Builds a wall along Z (at x) with an optional centered doorway opening of width `openW` */
  public wallZ(
    x: number,
    y: number,
    cz: number,
    totalD: number,
    h: number,
    tex: TextureKind,
    openW = 0,
    openH = 4.2,
    thick = 1.0,
    openOffset = 0,
    showOnMap = true
  ): void {
    if (openW <= 0) {
      this.wall(x, y, cz, thick, h, totalD, tex, showOnMap);
      return;
    }
    const nEdge = cz - totalD * 0.5;
    const sEdge = cz + totalD * 0.5;
    const oN = cz + openOffset - openW * 0.5;
    const oS = cz + openOffset + openW * 0.5;
    if (oN - nEdge > 0.2) {
      this.wall(x, y, (nEdge + oN) * 0.5, thick, h, oN - nEdge, tex, showOnMap);
    }
    if (sEdge - oS > 0.2) {
      this.wall(x, y, (oS + sEdge) * 0.5, thick, h, sEdge - oS, tex, showOnMap);
    }
    if (h - openH > 0.2) {
      this.wall(x, y + openH, cz + openOffset, thick, h - openH, openW, tex, false);
    }
  }

  public room(
    cx: number,
    y: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    floorTex: TextureKind,
    wallTex: TextureKind,
    opts?: {
      surface?: SurfaceType;
      ceil?: TextureKind | false;
      openN?: number;
      openS?: number;
      openE?: number;
      openW?: number;
      openH?: number;
      skipFloor?: boolean;
      zoneName?: string;
      mapKind?: MinimapRect['kind'];
      hiddenOnMap?: boolean;
    }
  ): void {
    const surf = opts?.surface ?? 'stone';
    const oh = opts?.openH ?? 4.2;
    const onMap = !opts?.hiddenOnMap;
    if (!opts?.skipFloor) {
      this.floor(cx, y, cz, w, d, floorTex, surf, 1.0, onMap ? (opts?.mapKind ?? 'floor') : null);
    }
    this.wallX(cx, y, cz - d * 0.5, w, h, wallTex, opts?.openN ?? 0, oh, 1.0, 0, onMap);
    this.wallX(cx, y, cz + d * 0.5, w, h, wallTex, opts?.openS ?? 0, oh, 1.0, 0, onMap);
    this.wallZ(cx + w * 0.5, y, cz, d, h, wallTex, opts?.openE ?? 0, oh, 1.0, 0, onMap);
    this.wallZ(cx - w * 0.5, y, cz, d, h, wallTex, opts?.openW ?? 0, oh, 1.0, 0, onMap);
    if (opts?.ceil) {
      this.ceiling(cx, y + h, cz, w, d, opts.ceil);
    }
    if (opts?.zoneName) {
      this.zone(cx, y, cz, w, d, h, surf, opts.zoneName);
    }
  }

  public zone(
    cx: number,
    yBottom: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    surface: SurfaceType,
    zoneName?: string,
    isSandstorm = false
  ): void {
    this.physics.addZone({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      minY: yBottom - 0.8,
      maxY: yBottom + h,
      surface,
      zoneName,
      isSandstorm,
    });
  }

  public liquid(
    cx: number,
    yTop: number,
    cz: number,
    w: number,
    d: number,
    tex: 'poison_water' | 'heal_water' | 'lava' | 'quicksand',
    surface: SurfaceType
  ): void {
    const mat = textures.getMaterial(tex, Math.max(1, w / 5), Math.max(1, d / 5));
    if (tex !== 'quicksand' && !this.scrollMats.includes(mat)) this.scrollMats.push(mat);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.set(cx, yTop + 0.04, cz);
    this.group.add(mesh);
    this.zone(cx, yTop - 0.25, cz, w, d, 0.48, surface);
    const mk: MinimapRect['kind'] = tex === 'lava' ? 'lava' : tex === 'heal_water' ? 'heal' : 'water';
    this.minimapRects.push({ x: cx - w * 0.5, z: cz - d * 0.5, w, d, kind: mk });
  }

  public stairs(
    cx: number,
    cz: number,
    yStart: number,
    yEnd: number,
    width: number,
    length: number,
    dir: 'n' | 's' | 'e' | 'w',
    tex: TextureKind,
    surface: SurfaceType = 'stone'
  ): void {
    const dy = yEnd - yStart;
    const count = Math.max(4, Math.ceil(Math.abs(dy) / 0.32));
    const stepLen = length / count;
    const stepH = dy / count;
    const alongZ = dir === 'n' || dir === 's';
    const sign = dir === 's' || dir === 'e' ? 1 : -1;
    const mat = textures.getMaterial(tex, Math.max(1, width / 3), 1);

    for (let i = 0; i < count; i++) {
      const topY = yStart + stepH * (i + 1);
      const offset = -length * 0.5 * sign + (i + 0.5) * stepLen * sign;
      const sx = alongZ ? cx : cx + offset;
      const sz = alongZ ? cz + offset : cz;
      const sw = alongZ ? width : stepLen + 0.14;
      const sd = alongZ ? stepLen + 0.14 : width;
      const baseBottom = Math.min(yStart, yEnd) - 0.5;
      const thickness = Math.max(0.6, topY - baseBottom);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sw, thickness, sd), mat);
      mesh.position.set(sx, topY - thickness * 0.5, sz);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.physics.addBox(sx, topY - thickness * 0.5, sz, sw, thickness, sd, surface);
    }
    this.minimapRects.push({
      x: cx - (alongZ ? width : length) * 0.5,
      z: cz - (alongZ ? length : width) * 0.5,
      w: alongZ ? width : length,
      d: alongZ ? length : width,
      kind: 'stairs',
    });
  }

  public spiralStairs(
    cx: number,
    cz: number,
    yStart: number,
    yEnd: number,
    radius: number,
    turns: number,
    startAngle: number,
    tex: TextureKind
  ): void {
    const dy = yEnd - yStart;
    const steps = Math.max(12, Math.ceil(Math.abs(dy) / 0.28));
    const mat = textures.getMaterial(tex, 1, 1);
    const minY = Math.min(yStart, yEnd);
    const colH = Math.abs(dy) + 4.5;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, colH, 10), mat);
    col.position.set(cx, minY + colH * 0.5, cz);
    this.group.add(col);
    this.physics.addBox(cx, minY + colH * 0.5, cz, 1.5, colH, 1.5, 'stone');

    const stepSize = 2.15;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = startAngle + t * turns * Math.PI * 2;
      const sx = cx + Math.cos(ang) * radius;
      const sz = cz + Math.sin(ang) * radius;
      const sy = yStart + dy * t;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(stepSize, 0.36, stepSize), mat);
      mesh.position.set(sx, sy - 0.18, sz);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.physics.addBox(sx, sy - 0.18, sz, stepSize, 0.36, stepSize, 'stone');
    }
    this.minimapRects.push({ x: cx - radius - 1, z: cz - radius - 1, w: (radius + 1) * 2, d: (radius + 1) * 2, kind: 'stairs' });
  }

  public pillar(cx: number, y: number, cz: number, radius: number, h: number, tex: TextureKind): void {
    const mat = textures.getMaterial(tex, 1, Math.max(1, h / 3));
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.06, h, 10), mat);
    shaft.position.set(cx, y + h * 0.5, cz);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.4, 0.45, radius * 2.4), mat);
    base.position.set(cx, y + 0.22, cz);
    const cap = base.clone();
    cap.position.y = y + h - 0.22;
    this.group.add(shaft, base, cap);
    this.physics.addBox(cx, y + h * 0.5, cz, radius * 1.85, h, radius * 1.85, 'stone');
  }

  public arch(cx: number, y: number, cz: number, span: number, h: number, rotY: number, tex: TextureKind): void {
    const g = new THREE.Group();
    g.position.set(cx, y, cz);
    g.rotation.y = rotY;
    const mat = textures.getMaterial(tex, 1, 2);
    for (const sx of [-span * 0.5, span * 0.5]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 1.2), mat);
      p.position.set(sx, h * 0.5, 0);
      g.add(p);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(span + 1.6, 1.0, 1.4), mat);
    lintel.position.set(0, h + 0.4, 0);
    g.add(lintel);
    this.group.add(g);
  }

  public door(
    id: string,
    cx: number,
    y: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    style: 'gate' | 'stone' | 'seal' | 'waterfall' | 'sarcophagus' | 'hatch' = 'gate',
    openDelta?: [number, number, number]
  ): MovingDoor {
    const g = new THREE.Group();
    const closedPos = new THREE.Vector3(cx, y + h * 0.5, cz);
    g.position.copy(closedPos);

    if (style === 'gate' || style === 'hatch') {
      const iron = textures.getMaterial('iron_gate', 1, 1);
      if (style === 'hatch') {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), iron);
        g.add(frame);
      } else {
        const alongX = w >= d;
        const span = alongX ? w : d;
        const bars = Math.max(4, Math.floor(span / 0.65));
        for (let i = 0; i <= bars; i++) {
          const off = -span * 0.5 + (i / bars) * span;
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, h, 6), iron);
          bar.position.set(alongX ? off : 0, 0, alongX ? 0 : off);
          g.add(bar);
        }
        for (const ry of [-h * 0.35, 0, h * 0.35]) {
          const cross = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), iron);
          cross.position.y = ry;
          g.add(cross);
        }
      }
    } else if (style === 'seal') {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ color: 0xb44cff, transparent: true, opacity: 0.58 })
      );
      g.add(m);
    } else if (style === 'waterfall') {
      const wfMat = textures.getMaterial('waterfall', 2, 2, { transparent: true, opacity: 0.86 });
      if (!this.scrollMats.includes(wfMat)) this.scrollMats.push(wfMat);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wfMat);
      g.add(m);
    } else {
      const tex = style === 'sarcophagus' ? 'gold_trim' : 'castle_wall';
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), textures.getMaterial(tex, 1, 1));
      g.add(m);
    }

    this.group.add(g);
    const colliderId = this.physics.addBox(cx, y + h * 0.5, cz, w, h, d, 'stone', `door_${id}`, 'door');
    const delta = openDelta ?? (style === 'hatch' ? [w + 0.5, 0, 0] : style === 'sarcophagus' ? [0, 0, -2.5] : [0, h + 0.4, 0]);
    const door: MovingDoor = {
      id,
      mesh: g,
      colliderId,
      closedPos,
      openPos: closedPos.clone().add(new THREE.Vector3(...delta)),
      isOpen: false,
      progress: 0,
      speed: 1.4,
    };
    this.doors.set(id, door);
    this.minimapRects.push({ x: cx - w * 0.5, z: cz - d * 0.5, w: Math.max(w, 0.8), d: Math.max(d, 0.8), kind: 'door' });
    return door;
  }

  /** Hinged drawbridge crossing along Z from south (hinge at north edge cz - len/2) */
  public drawbridge(id: string, cx: number, y: number, cz: number, w: number, len: number): void {
    const pivot = new THREE.Group();
    pivot.position.set(cx, y, cz - len * 0.5);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.38, len), textures.getMaterial('wood', 2, 3));
    plank.position.set(0, -0.19, len * 0.5);
    pivot.add(plank);
    pivot.rotation.x = -Math.PI * 0.46; // raised vertically
    this.group.add(pivot);

    // Invisible blocker when raised, walkable bridge when lowered
    const blockerId = this.physics.addBox(cx, y + 2.5, cz - len * 0.5 + 0.3, w, 5, 0.6, 'wood', `db_block_${id}`);
    const bridgeCol = this.physics.addBox(cx, y - 0.25, cz, w, 0.5, len + 0.6, 'wood', `db_floor_${id}`);
    this.physics.setBoxEnabled(bridgeCol, false);

    this.doors.set(id, {
      id,
      mesh: pivot,
      colliderId: blockerId,
      bridgeColliderId: bridgeCol,
      closedPos: pivot.position.clone(),
      openPos: pivot.position.clone(),
      isDrawbridge: true,
      closedRotX: -Math.PI * 0.46,
      openRotX: 0,
      isOpen: false,
      progress: 0,
      speed: 0.9,
    });
  }

  public brazier(x: number, y: number, z: number, color = 0xff8c24, withLight = true): void {
    const b = createBrazierMesh(color);
    b.group.position.set(x, y, z);
    this.group.add(b.group);
    this.flames.push(b.flame);
    if (withLight && this.pointLightCount < 9) {
      this.pointLightCount++;
      const light = new THREE.PointLight(color, 18, 16, 1.5);
      light.position.set(x, y + 2.0, z);
      this.group.add(light);
    }
  }

  public sign(x: number, y: number, z: number, rotY: number, title: string, symbol: string, color = '#f0c878', size = 1.6, postToY?: number): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(size + 0.14, size + 0.14, 0.14),
      textures.getMaterial('moss_stone', 1, 1)
    );
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: textures.getSignTexture(title, symbol, color) })
    );
    face.position.z = 0.08;
    g.add(back, face);
    if (postToY !== undefined && y > postToY) {
      const ph = y - postToY - size * 0.4;
      if (ph > 0.1) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, ph, 0.26),
          textures.getMaterial('moss_stone', 1, 1)
        );
        post.position.y = -size * 0.4 - ph * 0.5;
        g.add(post);
      }
    }
    this.group.add(g);
  }

  public floorRune(x: number, y: number, z: number, element: ElementType, orderLabel?: string, size = 1.5): void {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: textures.getRuneTexture(element, orderLabel), side: THREE.DoubleSide })
    );
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.set(x, y + 0.05, z);
    this.group.add(mesh);
  }

  public floorCrack(x1: number, z1: number, x2: number, z2: number, y: number, color = 0xd99b43): void {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, len),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    m.rotation.x = -Math.PI * 0.5;
    m.rotation.z = -Math.atan2(x2 - x1, z2 - z1);
    m.position.set((x1 + x2) * 0.5, y + 0.04, (z1 + z2) * 0.5);
    this.group.add(m);
  }

  public tree(x: number, y: number, z: number, variant: 'oak' | 'giant_oak' | 'dead' | 'palm' | 'swamp', solid = true): void {
    const t = createTreeMesh(variant);
    t.position.set(x, y, z);
    t.rotation.y = ((x * 13 + z * 7) % 6) * 0.9;
    this.group.add(t);
    if (solid) {
      const r = variant === 'giant_oak' ? 2.4 : variant === 'palm' ? 0.8 : 1.1;
      this.physics.addBox(x, y + 3, z, r, 6, r, 'wood');
    }
  }

  public puzzle(init: LeverInit): PuzzleNode {
    const node = new PuzzleNode(init, this.physics);
    this.group.add(node.mesh);
    this.puzzles.push(node);
    return node;
  }

  public pickup(init: Omit<PickupInit, 'id'> & { id?: string }): Pickup {
    const p = new Pickup({ ...init, id: init.id ?? `pk_${this.uid++}` });
    this.group.add(p.mesh);
    this.pickups.push(p);
    return p;
  }

  public enemy(kind: EnemyKind, x: number, y: number, z: number, tag?: string): Enemy {
    const e = createEnemy(kind, new THREE.Vector3(x, y, z), tag);
    this.group.add(e.rig.root);
    this.enemies.push(e);
    return e;
  }

  /** Places a raptor-hound (Stalker) guardian in a hidden alcove / behind a cracked wall / in the bonus maze */
  public stalkerGuard(x: number, y: number, z: number, hp = 30, tag = 'secret_guard', scale = 1): Enemy {
    const e = this.enemy('stalker', x, y, z, tag);
    e.maxHp = hp;
    e.hp = hp;
    if (scale !== 1) {
      e.setScale(scale);
      e.damage = Math.round(e.damage * (1 + (scale - 1) * 1.4));
    }
    return e;
  }

  public addBoss(boss: Enemy): Enemy {
    this.group.add(boss.rig.root);
    this.enemies.push(boss);
    return boss;
  }

  public setPortal(x: number, y: number, z: number, rotY: number, leverCount: number, theme: 'default' | 'void' = 'default', scale = 1): void {
    this.portal = new Portal(new THREE.Vector3(x, y, z), rotY, leverCount, theme, scale);
    this.group.add(this.portal.mesh);
    this.requiredSeals = leverCount;
  }

  public setSecretPortal(
    x: number,
    y: number,
    z: number,
    rotY: number,
    targetLevel: number,
    returnPos: THREE.Vector3,
    returnYaw: number,
    scale = 0.78
  ): void {
    const portal = new Portal(new THREE.Vector3(x, y, z), rotY, 1, 'void', scale);
    portal.sync(1, 1, true); // always swirling & ready once discovered
    this.group.add(portal.mesh);
    const info = { portal, targetLevel, returnPos, returnYaw };
    if (!this.secretPortal) this.secretPortal = info;
    this.secretPortals.push(info);
  }

  public trigger(id: string, cx: number, y: number, cz: number, w: number, h: number, d: number, onEnter: () => void): void {
    this.triggers.push({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minY: y - 1,
      maxY: y + h,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      fired: false,
      onEnter,
    });
  }

  public iceTrap(x: number, y: number, z: number, phase = 0): void {
    const grate = new THREE.Mesh(
      new THREE.CircleGeometry(1.4, 8),
      new THREE.MeshBasicMaterial({ color: 0x1e4e68, side: THREE.DoubleSide })
    );
    grate.rotation.x = -Math.PI * 0.5;
    grate.position.set(x, y + 0.04, z);
    const spikes = new THREE.Group();
    const sMat = new THREE.MeshStandardMaterial({ color: 0xbff4ff, emissive: 0x38bdf8, emissiveIntensity: 0.7, roughness: 0.1 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.65;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.35, 5), sMat);
      sp.position.set(Math.cos(a) * r, 0.65, Math.sin(a) * r);
      spikes.add(sp);
    }
    spikes.position.set(x, y - 1.4, z);
    this.group.add(grate, spikes);
    this.iceTraps.push({ pos: new THREE.Vector3(x, y, z), radius: 1.45, spikes, phase, cooldown: 0 });
  }

  public ambientMotes(color: number, count: number, spread: number, height: number): void {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * spread;
      arr[i * 3 + 1] = 0.5 + Math.random() * height;
      arr[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({ color, size: 0.18, transparent: true, opacity: 0.75 });
    this.ambientPoints = new THREE.Points(geo, mat);
    this.group.add(this.ambientPoints);
  }

  public finalize(index: number, atmosphere: BiomeAtmosphere): BuiltLevel {
    return {
      index,
      isBonus: this.isBonus,
      group: this.group,
      atmosphere,
      spawnPos: this.spawnPos,
      spawnYaw: this.spawnYaw,
      portal: this.portal,
      secretPortal: this.secretPortal,
      secretPortals: this.secretPortals,
      altarPos: this.altarPos,
      puzzles: this.puzzles,
      doors: this.doors,
      pickups: this.pickups,
      enemies: this.enemies,
      sequences: this.sequences,
      triggers: this.triggers,
      iceTraps: this.iceTraps,
      prisoners: this.prisoners,
      flames: this.flames,
      scrollMats: this.scrollMats,
      ambientPoints: this.ambientPoints,
      minimapRects: this.minimapRects,
      requiredSeals: this.requiredSeals,
      menuOrbitCenter: this.menuOrbitCenter,
      initialObjective: this.initialObjective,
      onAllLevers: this.onAllLevers,
    };
  }
}
