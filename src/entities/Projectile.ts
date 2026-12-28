import * as THREE from 'three';
import type { ElementType, WeaponId } from '../game/types';

export interface ProjectileInit {
  fromPlayer: boolean;
  fromBoss?: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  element: ElementType;
  color: number;
  radius?: number;
  gravity?: number;
  life?: number;
  aoeRadius?: number;
  burnSec?: number;
  poisonSec?: number;
  poisonDps?: number;
  freezeSec?: number;
  slowSec?: number;
  brittleSec?: number;
  brittleMult?: number;
  stunSec?: number;
  acidPool?: boolean;
  firePool?: boolean;
  piercing?: boolean;
  chainOnHit?: boolean;
  knockForce?: number;
  teleportEnemies?: boolean;
  weaponId?: WeaponId;
  isStaffKill?: boolean;
  isCrossbowKill?: boolean;
  isBolt?: boolean;
  isSpirit?: boolean;
  isWave?: boolean;
  isIceOrb?: boolean;
  isEnergyOrb?: boolean;
  isFireOrb?: boolean;
  isDarkOrb?: boolean;
  isBlackHoleOrb?: boolean;
  lifestealPct?: number;
  blackHoleRadius?: number;
  blackHoleDuration?: number;
  blackHoleCollapseDmg?: number;
  ignoreCenterSafe?: { x: number; z: number; r: number };
}

export class Projectile {
  public mesh: THREE.Object3D;
  public pos: THREE.Vector3;
  public vel: THREE.Vector3;
  public fromPlayer: boolean;
  public fromBoss: boolean;
  public damage: number;
  public element: ElementType;
  public color: number;
  public radius: number;
  public gravity: number;
  public life: number;
  public aoeRadius: number;
  public burnSec: number;
  public poisonSec: number;
  public poisonDps: number;
  public freezeSec: number;
  public slowSec: number;
  public brittleSec: number;
  public brittleMult: number;
  public stunSec: number;
  public acidPool: boolean;
  public firePool: boolean;
  public piercing: boolean;
  public chainOnHit: boolean;
  public knockForce: number;
  public teleportEnemies: boolean;
  public weaponId?: WeaponId;
  public isStaffKill: boolean;
  public isCrossbowKill: boolean;
  public isSpirit: boolean;
  public isWave: boolean;
  public isIceOrb: boolean;
  public isEnergyOrb: boolean;
  public isFireOrb: boolean;
  public isDarkOrb: boolean;
  public isBlackHoleOrb: boolean;
  public lifestealPct: number;
  public blackHoleRadius: number;
  public blackHoleDuration: number;
  public blackHoleCollapseDmg: number;
  public hitIds = new Set<string>();
  public ignoreCenterSafe?: { x: number; z: number; r: number };
  public dead = false;
  private baseMaterial!: THREE.MeshBasicMaterial;

  constructor(init: ProjectileInit) {
    this.fromPlayer = init.fromPlayer;
    this.fromBoss = Boolean(init.fromBoss);
    this.pos = init.pos.clone();
    this.vel = init.vel.clone();
    this.damage = init.damage;
    this.element = init.element;
    this.color = init.color;
    this.radius = init.radius ?? 0.22;
    this.gravity = init.gravity ?? 0;
    this.life = init.life ?? 4.0;
    this.aoeRadius = init.aoeRadius ?? 0;
    this.burnSec = init.burnSec ?? 0;
    this.poisonSec = init.poisonSec ?? 0;
    this.poisonDps = init.poisonDps ?? 6;
    this.freezeSec = init.freezeSec ?? 0;
    this.slowSec = init.slowSec ?? 0;
    this.brittleSec = init.brittleSec ?? 0;
    this.brittleMult = init.brittleMult ?? 1.5;
    this.stunSec = init.stunSec ?? 0;
    this.acidPool = Boolean(init.acidPool);
    this.firePool = Boolean(init.firePool);
    this.piercing = Boolean(init.piercing);
    this.chainOnHit = Boolean(init.chainOnHit);
    this.knockForce = init.knockForce ?? 0;
    this.teleportEnemies = Boolean(init.teleportEnemies);
    this.weaponId = init.weaponId;
    this.isStaffKill = Boolean(init.isStaffKill);
    this.isCrossbowKill = Boolean(init.isCrossbowKill);
    this.isSpirit = Boolean(init.isSpirit);
    this.isWave = Boolean(init.isWave);
    this.isIceOrb = Boolean(init.isIceOrb);
    this.isEnergyOrb = Boolean(init.isEnergyOrb);
    this.isFireOrb = Boolean(init.isFireOrb);
    this.isDarkOrb = Boolean(init.isDarkOrb);
    this.isBlackHoleOrb = Boolean(init.isBlackHoleOrb);
    this.lifestealPct = init.lifestealPct ?? 0;
    this.blackHoleRadius = init.blackHoleRadius ?? 10.5;
    this.blackHoleDuration = init.blackHoleDuration ?? 3.1;
    this.blackHoleCollapseDmg = init.blackHoleCollapseDmg ?? 90;
    this.ignoreCenterSafe = init.ignoreCenterSafe;

    const mat = this.baseMaterial = new THREE.MeshBasicMaterial({ color: init.color });
    if (init.isWave) {
      // Wide glowing crescent ether wave
      const g = new THREE.Group();
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.16, 8, 20, Math.PI * 0.82),
        new THREE.MeshBasicMaterial({ color: init.color, transparent: true, opacity: 0.9 })
      );
      arc.rotation.x = Math.PI * 0.5;
      arc.rotation.z = Math.PI * 0.09;
      arc.scale.set(1.15, 1.0, 1.9);
      const inner = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.09, 6, 16, Math.PI * 0.72),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
      );
      inner.rotation.x = Math.PI * 0.5;
      inner.rotation.z = Math.PI * 0.14;
      g.add(arc, inner);
      g.lookAt(this.vel.clone().setY(0));
      this.mesh = g;
    } else if (init.isIceOrb) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(this.radius * 1.15, 0), mat);
      const halo = new THREE.Mesh(
        new THREE.IcosahedronGeometry(this.radius * 1.65, 1),
        new THREE.MeshBasicMaterial({ color: 0xd8f8ff, wireframe: true, transparent: true, opacity: 0.55 })
      );
      g.add(core, halo);
      this.mesh = g;
    } else if (init.isBlackHoleOrb) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(this.radius * 1.15, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0x030008 })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(this.radius * 1.75, 0.08, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      ring.rotation.x = Math.PI * 0.35;
      const shell = new THREE.Mesh(
        new THREE.IcosahedronGeometry(this.radius * 1.5, 0),
        new THREE.MeshBasicMaterial({ color: 0x9333ea, wireframe: true, transparent: true, opacity: 0.65 })
      );
      g.add(core, ring, shell);
      this.mesh = g;
    } else if (init.isDarkOrb) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(this.radius * 0.95, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x090212 })
      );
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(this.radius * 1.55, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xc026d3, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(this.radius * 1.35, 0.035, 6, 14),
        new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      g.add(core, halo, rim);
      this.mesh = g;
    } else if (init.isFireOrb) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(this.radius * 0.78, 1), new THREE.MeshBasicMaterial({ color: 0xffee9b }));
      const shell = new THREE.Mesh(new THREE.SphereGeometry(this.radius * 1.2, 12, 10), new THREE.MeshBasicMaterial({ color: init.color, transparent: true, opacity: 0.42, depthWrite: false }));
      g.add(core, shell);
      for (let i = 0; i < 7; i++) {
        const tongue = new THREE.Mesh(
          new THREE.ConeGeometry(this.radius * (0.16 + Math.random() * 0.1), this.radius * (0.9 + Math.random() * 0.7), 5),
          new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff7b18 : 0xffd35b, transparent: true, opacity: 0.84 })
        );
        const angle = (i / 7) * Math.PI * 2;
        tongue.position.set(Math.cos(angle) * this.radius * 0.72, Math.sin(angle) * this.radius * 0.72, (Math.random() - 0.5) * this.radius * 0.9);
        tongue.rotation.z = -angle + Math.PI / 2;
        g.add(tongue);
      }
      g.add(new THREE.PointLight(0xff7626, 5.5, 10, 2));
      this.mesh = g;
    } else if (init.isEnergyOrb) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(this.radius, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(this.radius * 1.7, 12, 10),
        new THREE.MeshBasicMaterial({ color: init.color, transparent: true, opacity: 0.5, depthWrite: false })
      );
      const ring = new THREE.Mesh(new THREE.TorusGeometry(this.radius * 1.8, this.radius * 0.07, 8, 28), new THREE.MeshBasicMaterial({ color: 0xd8fbff, transparent: true, opacity: 0.8 }));
      ring.rotation.x = Math.PI / 2;
      g.add(core, halo, ring, new THREE.PointLight(0x73eaff, 7, 15, 2));
      this.mesh = g;
    } else if (init.isBolt) {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.74, 6), mat);
      shaft.rotation.x = Math.PI * 0.5;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.2, 5),
        new THREE.MeshBasicMaterial({ color: init.element === 'acid' ? 0xccff66 : 0xffffff })
      );
      tip.rotation.x = Math.PI * 0.5;
      tip.position.z = 0.42;
      g.add(shaft, tip);
      g.lookAt(this.vel);
      this.mesh = g;
    } else if (init.isSpirit) {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(this.radius * 1.25, 0), mat);
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(this.radius * 1.9, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff99cc, transparent: true, opacity: 0.42 })
      );
      g.add(core, halo);
      this.mesh = g;
    } else {
      const geo = new THREE.SphereGeometry(this.radius, 8, 8);
      this.mesh = new THREE.Mesh(geo, mat);
    }
    this.mesh.position.copy(this.pos);
  }

  public dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.mesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geometries.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((material) => materials.add(material));
        else materials.add(obj.material);
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.add(this.baseMaterial);
    materials.forEach((material) => material.dispose());
  }
}

export interface HazardPool {
  mesh: THREE.Group;
  discMat: THREE.MeshBasicMaterial;
  flames: { mesh: THREE.Mesh; baseH: number; phase: number }[];
  pos: THREE.Vector3;
  radius: number;
  kind: 'fire' | 'acid';
  fromPlayer: boolean;
  weaponId?: WeaponId;
  dps: number;
  life: number;
  maxLife: number;
  tickTimer: number;
}

export interface FlamePillar {
  mesh: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  targetScaleY: number;
  spin: number;
}

export interface FireWave {
  mesh: THREE.Group;
  flames: THREE.Object3D[];
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  traveled: number;
  maxDist: number;
  baseWidth: number;
  height: number;
  damage: number;
  burnSec: number;
  knockForce: number;
  poolDps: number;
  poolDuration: number;
  nextPoolDist: number;
  hitIds: Set<string>;
  weaponId: WeaponId;
  isMelee: boolean;
  age: number;
}

export interface AirTornado {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  dps: number;
  stunSec: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  spin: number;
}

export interface MeteorTelegraph {
  ring: THREE.Mesh;
  rock: THREE.Mesh;
  pos: THREE.Vector3;
  radius: number;
  damage: number;
  timer: number;
  duration: number;
}

export interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface BlackHole {
  mesh: THREE.Group;
  core: THREE.Mesh;
  diskA: THREE.Mesh;
  diskB: THREE.Mesh;
  halo: THREE.Mesh;
  shards: { mesh: THREE.Mesh; angle: number; dist: number; yOff: number; speed: number }[];
  pos: THREE.Vector3;
  radius: number;
  dps: number;
  collapseDmg: number;
  lifestealPct: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  capturedIds: Set<string>;
  collapseSounded: boolean;
}

export interface SiphonOrb {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  age: number;
  duration: number;
  arcOffset: THREE.Vector3;
  start: THREE.Vector3;
}

export interface VoidFlashRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export interface LightningBeam {
  line: THREE.Line;
  life: number;
}

const sharedParticleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

export class FxManager {
  public particles: Particle[] = [];
  public pools: HazardPool[] = [];
  public flamePillars: FlamePillar[] = [];
  public fireWaves: FireWave[] = [];
  public tornadoes: AirTornado[] = [];
  public blackHoles: BlackHole[] = [];
  public siphonOrbs: SiphonOrb[] = [];
  public voidFlashes: VoidFlashRing[] = [];
  public meteors: MeteorTelegraph[] = [];
  public beams: LightningBeam[] = [];
  private group: THREE.Group;
  /** Persistent pooled lights so spawning fire waves / black holes never triggers WebGL shader recompilation */
  public fireWaveLight: THREE.PointLight;
  public blackHoleLight: THREE.PointLight;

  constructor(parent: THREE.Scene) {
    this.group = new THREE.Group();
    parent.add(this.group);
    this.fireWaveLight = new THREE.PointLight(0xff7722, 0, 14, 1.4);
    parent.add(this.fireWaveLight);
    this.blackHoleLight = new THREE.PointLight(0xa855f7, 0, 16, 1.3);
    parent.add(this.blackHoleLight);
  }

  public clear(): void {
    while (this.group.children.length > 0) {
      const ch = this.group.children.pop()!;
      this.disposeObj(ch);
    }
    this.particles = [];
    this.pools = [];
    this.flamePillars = [];
    this.fireWaves = [];
    this.fireWaveLight.intensity = 0;
    this.blackHoleLight.intensity = 0;
    this.tornadoes = [];
    this.blackHoles = [];
    this.siphonOrbs = [];
    this.voidFlashes = [];
    this.meteors = [];
    this.beams = [];
  }

  private disposeObj(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
        if (child.geometry !== sharedParticleGeo) child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }

  public burst(pos: THREE.Vector3, color: number, count = 12, speed = 5.5, gravity = 12, scale = 1): void {
    if (this.particles.length > 260) return;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        sharedParticleGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
      );
      mesh.position.copy(pos);
      mesh.scale.setScalar(scale * (0.6 + Math.random() * 0.9));
      const ang = Math.random() * Math.PI * 2;
      const up = (Math.random() - 0.15) * speed;
      const spd = (0.3 + Math.random() * 0.8) * speed;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, up, Math.sin(ang) * spd),
        life: 0.28 + Math.random() * 0.35,
        maxLife: 0.62,
        gravity,
      });
    }
  }

  public spawnTornado(pos: THREE.Vector3, dir: THREE.Vector3, speed: number, radius: number, dps: number, stunSec: number, duration = 4.6): AirTornado {
    if (this.tornadoes.length >= 3) {
      const old = this.tornadoes.shift()!;
      this.group.remove(old.mesh);
      this.disposeObj(old.mesh);
    }
    const g = new THREE.Group();
    // Swirling multi-ring funnel + translucent cone core
    const funnel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 0.35, 4.4, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
    );
    funnel.position.y = 2.2;
    g.add(funnel);
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const r = 0.42 + t * 1.5;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r, 0.065 + t * 0.04, 6, 16, Math.PI * 1.45),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe0faff : 0x5efce8, transparent: true, opacity: 0.72 })
      );
      ring.rotation.x = Math.PI * 0.5 + (i % 2 === 0 ? 0.14 : -0.14);
      ring.rotation.z = i * 1.1;
      ring.position.y = 0.35 + t * 3.8;
      g.add(ring);
    }
    g.position.copy(pos);
    this.group.add(g);
    const flatDir = new THREE.Vector3(dir.x, 0, dir.z);
    if (flatDir.lengthSq() < 0.001) flatDir.set(0, 0, -1);
    flatDir.normalize();
    const tObj: AirTornado = {
      mesh: g,
      pos: pos.clone(),
      vel: flatDir.multiplyScalar(speed),
      radius,
      dps,
      stunSec,
      life: duration,
      maxLife: duration,
      tickTimer: 0.1,
      spin: 0,
    };
    this.tornadoes.push(tObj);
    return tObj;
  }

  public spawnBlackHole(
    pos: THREE.Vector3,
    radius: number,
    dps: number,
    collapseDmg: number,
    duration = 3.1,
    lifestealPct = 0.25
  ): BlackHole {
    if (this.blackHoles.length >= 2) {
      this.removeBlackHoleAt(0);
    }
    const g = new THREE.Group();
    g.position.copy(pos);

    // Pitch-black event horizon
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0x020005 })
    );
    // Glowing swirling accretion disks
    const diskA = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.22, 10, 28),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    diskA.rotation.x = Math.PI * 0.42;
    diskA.scale.set(1.15, 1.0, 0.35);

    const diskB = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.14, 8, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf5d0fe,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    diskB.rotation.set(Math.PI * 0.38, 0.35, 0.2);

    // Gravitational lensing halo shell
    const halo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.38, 1),
      new THREE.MeshBasicMaterial({
        color: 0x7e22ce,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    g.add(core, diskA, diskB, halo);

    const shards: BlackHole['shards'] = [];
    for (let i = 0; i < 12; i++) {
      const sm = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14 + (i % 3) * 0.05, 0),
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xf0abfc : i % 3 === 1 ? 0x9333ea : 0x1e0836,
          transparent: true,
          opacity: 0.9,
        })
      );
      g.add(sm);
      shards.push({
        mesh: sm,
        angle: (i / 12) * Math.PI * 2,
        dist: 1.6 + (i % 4) * 1.45,
        yOff: ((i % 5) - 2) * 0.42,
        speed: 3.5 + (i % 3) * 1.4,
      });
    }

    g.scale.setScalar(0.15);
    this.group.add(g);
    this.spawnVoidFlash(pos, 0.4, 4.2, 0.32, 0xd946ef);

    const bh: BlackHole = {
      mesh: g,
      core,
      diskA,
      diskB,
      halo,
      shards,
      pos: pos.clone(),
      radius,
      dps,
      collapseDmg,
      lifestealPct,
      life: duration,
      maxLife: duration,
      tickTimer: 0.25,
      capturedIds: new Set<string>(),
      collapseSounded: false,
    };
    this.blackHoles.push(bh);
    return bh;
  }

  public removeBlackHoleAt(index: number): void {
    const bh = this.blackHoles[index];
    if (!bh) return;
    this.group.remove(bh.mesh);
    this.disposeObj(bh.mesh);
    this.blackHoles.splice(index, 1);
  }

  public spawnVoidFlash(pos: THREE.Vector3, startScale: number, endScale: number, duration = 0.36, color = 0xf0abfc): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(startScale);
    this.group.add(mesh);
    this.voidFlashes.push({ mesh, mat, life: duration, maxLife: duration, startScale, endScale });
  }

  public spawnSiphonOrb(from: THREE.Vector3, count = 2): void {
    if (this.siphonOrbs.length > 28) return;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 7, 7),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xf43f5e : 0xe879f9,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      mesh.position.copy(from);
      this.group.add(mesh);
      this.siphonOrbs.push({
        mesh,
        pos: from.clone(),
        start: from.clone(),
        age: 0,
        duration: 0.34 + i * 0.08,
        arcOffset: new THREE.Vector3((Math.random() - 0.5) * 1.8, 0.4 + Math.random() * 1.0, (Math.random() - 0.5) * 1.8),
      });
    }
  }

  public removeTornadoAt(index: number): void {
    const t = this.tornadoes[index];
    if (!t) return;
    this.group.remove(t.mesh);
    this.disposeObj(t.mesh);
    this.tornadoes.splice(index, 1);
  }

  public spawnFlamePillar(pos: THREE.Vector3, height = 2.0, radius = 0.55, duration = 0.48): void {
    if (this.flamePillars.length > 42) {
      const old = this.flamePillars.shift()!;
      this.group.remove(old.mesh);
      this.disposeObj(old.mesh);
    }
    const g = new THREE.Group();
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff5500,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffe875,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outer = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 7), outerMat);
    outer.position.y = height * 0.48;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.55, height * 0.72, 6), innerMat);
    inner.position.y = height * 0.36;
    g.add(outer, inner);
    g.position.copy(pos);
    g.rotation.y = Math.random() * Math.PI * 2;
    g.scale.set(0.85, 0.25, 0.85);
    this.group.add(g);
    this.flamePillars.push({
      mesh: g,
      outerMat,
      innerMat,
      life: duration,
      maxLife: duration,
      targetScaleY: 0.9 + Math.random() * 0.35,
      spin: (Math.random() - 0.5) * 9,
    });
  }

  public spawnFireWave(init: {
    pos: THREE.Vector3;
    dir: THREE.Vector3;
    speed: number;
    maxDist: number;
    width: number;
    height: number;
    damage: number;
    burnSec: number;
    knockForce: number;
    poolDps: number;
    poolDuration: number;
    weaponId?: WeaponId;
    isMelee?: boolean;
    preHitIds?: Iterable<string>;
  }): FireWave {
    if (this.fireWaves.length >= 3) {
      this.removeFireWaveAt(0);
    }
    const flatDir = new THREE.Vector3(init.dir.x, 0, init.dir.z);
    if (flatDir.lengthSq() < 0.001) flatDir.set(0, 0, -1);
    flatDir.normalize();

    const g = new THREE.Group();
    const flames: THREE.Object3D[] = [];
    const count = 7;
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1; // -1..1
      const arch = 1 - Math.abs(t) * 0.42;
      const h = init.height * arch;
      const r = Math.max(0.32, (init.width / count) * 0.92);
      const col = new THREE.Group();
      col.position.set(t * init.width * 0.46, 0, (1 - t * t) * 0.42);
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 7),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xff4500 : 0xff6e14,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      outer.position.y = h * 0.5;
      outer.rotation.x = 0.22; // lean forward as it surges!
      const core = new THREE.Mesh(
        new THREE.ConeGeometry(r * 0.54, h * 0.72, 6),
        new THREE.MeshBasicMaterial({
          color: 0xfff08a,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      core.position.set(0, h * 0.36, 0.06);
      core.rotation.x = 0.2;
      col.add(outer, core);
      g.add(col);
      flames.push(col);
    }

    // Glowing molten crescent on the floor leading the wave
    const crest = new THREE.Mesh(
      new THREE.PlaneGeometry(init.width * 1.15, 1.45),
      new THREE.MeshBasicMaterial({
        color: 0xffaa22,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    crest.rotation.x = -Math.PI * 0.5;
    crest.position.set(0, 0.09, 0.15);
    g.add(crest);

    g.position.copy(init.pos);
    g.rotation.y = Math.atan2(flatDir.x, flatDir.z);
    this.group.add(g);

    const wave: FireWave = {
      mesh: g,
      flames,
      pos: init.pos.clone(),
      dir: flatDir,
      speed: init.speed,
      traveled: 0,
      maxDist: init.maxDist,
      baseWidth: init.width,
      height: init.height,
      damage: init.damage,
      burnSec: init.burnSec,
      knockForce: init.knockForce,
      poolDps: init.poolDps,
      poolDuration: init.poolDuration,
      nextPoolDist: 0.2,
      hitIds: new Set(init.preHitIds ?? []),
      weaponId: init.weaponId ?? 'fists',
      isMelee: init.isMelee ?? true,
      age: 0,
    };
    this.fireWaves.push(wave);
    return wave;
  }

  public removeFireWaveAt(index: number): void {
    const w = this.fireWaves[index];
    if (!w) return;
    this.group.remove(w.mesh);
    this.disposeObj(w.mesh);
    this.fireWaves.splice(index, 1);
  }

  public spawnPool(
    pos: THREE.Vector3,
    radius: number,
    kind: 'fire' | 'acid',
    fromPlayer: boolean,
    dps: number,
    duration: number,
    weaponId?: WeaponId
  ): void {
    if (this.pools.length > 44) {
      const old = this.pools.shift()!;
      this.group.remove(old.mesh);
      this.disposeObj(old.mesh);
    }
    const g = new THREE.Group();
    g.position.set(pos.x, pos.y + 0.06, pos.z);
    const color = kind === 'fire' ? 0xff4d0a : 0x6dff2e;
    const discMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: kind === 'fire' ? 0.72 : 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 14), discMat);
    disc.rotation.x = -Math.PI * 0.5;
    g.add(disc);

    const flames: HazardPool['flames'] = [];
    if (kind === 'fire') {
      const innerDisc = new THREE.Mesh(
        new THREE.CircleGeometry(radius * 0.62, 12),
        new THREE.MeshBasicMaterial({
          color: 0xffc43d,
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      innerDisc.rotation.x = -Math.PI * 0.5;
      innerDisc.position.y = 0.02;
      g.add(innerDisc);

      // Flickering 3D flame tongues rising off the burning ground
      const tongueCount = radius >= 1.6 ? 6 : 4;
      for (let i = 0; i < tongueCount; i++) {
        const a = (i / tongueCount) * Math.PI * 2 + Math.random() * 0.6;
        const dist = i === 0 ? 0 : radius * (0.32 + Math.random() * 0.42);
        const h = (i === 0 ? 1.15 : 0.75) + Math.random() * 0.42;
        const r = (i === 0 ? 0.34 : 0.24) * Math.min(1.25, Math.max(0.75, radius * 0.65));
        const fm = new THREE.Mesh(
          new THREE.ConeGeometry(r, h, 5),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0xff7b14 : 0xffd24c,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        fm.position.set(Math.cos(a) * dist, h * 0.48, Math.sin(a) * dist);
        g.add(fm);
        flames.push({ mesh: fm, baseH: h, phase: Math.random() * Math.PI * 2 });
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.random();
        const d = radius * (0.25 + Math.random() * 0.4);
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xb8ff66, transparent: true, opacity: 0.7, depthWrite: false })
        );
        b.position.set(Math.cos(a) * d, 0.08, Math.sin(a) * d);
        g.add(b);
        flames.push({ mesh: b, baseH: 0.16, phase: Math.random() * Math.PI * 2 });
      }
    }

    this.group.add(g);
    this.pools.push({
      mesh: g,
      discMat,
      flames,
      pos: pos.clone(),
      radius,
      kind,
      fromPlayer,
      weaponId,
      dps,
      life: duration,
      maxLife: duration,
      tickTimer: 0.12,
    });
  }

  public spawnMeteor(target: THREE.Vector3, radius = 3.0, damage = 20, duration = 1.25): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.78, radius, 24),
      new THREE.MeshBasicMaterial({ color: 0xff3d00, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(target.x, target.y + 0.08, target.z);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.75, 0),
      new THREE.MeshBasicMaterial({ color: 0xff7722 })
    );
    rock.position.set(target.x, target.y + 18, target.z);
    this.group.add(ring, rock);
    this.meteors.push({ ring, rock, pos: target.clone(), radius, damage, timer: duration, duration });
  }

  public spawnBeam(from: THREE.Vector3, to: THREE.Vector3, color = 0x70e4ff): void {
    const pts: THREE.Vector3[] = [];
    const segs = 7;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 0.55;
        p.y += (Math.random() - 0.5) * 0.55;
        p.z += (Math.random() - 0.5) * 0.55;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.beams.push({ line, life: 0.18 });
  }

  public update(dt: number, onMeteorImpact: (m: MeteorTelegraph) => void, siphonTarget?: THREE.Vector3): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.disposeObj(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 5;
      p.mesh.rotation.y += dt * 4;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, p.life / (p.maxLife * 0.6));
    }

    for (let i = this.pools.length - 1; i >= 0; i--) {
      const pool = this.pools[i];
      pool.life -= dt;
      if (pool.life <= 0) {
        this.group.remove(pool.mesh);
        this.disposeObj(pool.mesh);
        this.pools.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, pool.life * 1.15);
      pool.discMat.opacity = (0.48 + 0.22 * Math.sin(pool.life * 10)) * fade;
      for (let j = 0; j < pool.flames.length; j++) {
        const fl = pool.flames[j];
        const flicker = 0.72 + 0.38 * Math.sin(pool.life * 16 + fl.phase);
        const sy = Math.max(0.05, flicker * fade);
        fl.mesh.scale.set(0.85 + 0.2 * Math.cos(pool.life * 12 + fl.phase), sy, 0.85 + 0.2 * Math.sin(pool.life * 11 + fl.phase));
        fl.mesh.position.y = fl.baseH * 0.48 * sy;
        fl.mesh.rotation.y += dt * 4.5;
      }
    }

    for (let i = this.flamePillars.length - 1; i >= 0; i--) {
      const fp = this.flamePillars[i];
      fp.life -= dt;
      if (fp.life <= 0) {
        this.group.remove(fp.mesh);
        this.disposeObj(fp.mesh);
        this.flamePillars.splice(i, 1);
        continue;
      }
      const t = 1 - fp.life / fp.maxLife;
      const grow = t < 0.28 ? t / 0.28 : 1 - (t - 0.28) * 0.45;
      const fade = t < 0.35 ? 1 : Math.max(0, (1 - t) / 0.65);
      fp.mesh.scale.set(0.8 + t * 0.45, Math.max(0.1, grow * fp.targetScaleY), 0.8 + t * 0.45);
      fp.mesh.rotation.y += fp.spin * dt;
      fp.outerMat.opacity = 0.88 * fade;
      fp.innerMat.opacity = 0.95 * fade;
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.timer -= dt;
      const frac = Math.max(0, m.timer / m.duration);
      m.rock.position.y = m.pos.y + frac * 18;
      m.rock.rotation.x += dt * 6;
      const s = 0.85 + (1 - frac) * 0.2;
      m.ring.scale.set(s, s, 1);
      if (m.timer <= 0) {
        onMeteorImpact(m);
        this.burst(m.pos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xff6611, 20, 8, 10, 1.4);
        this.group.remove(m.ring, m.rock);
        this.disposeObj(m.ring);
        this.disposeObj(m.rock);
        this.meteors.splice(i, 1);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.group.remove(b.line);
        this.disposeObj(b.line);
        this.beams.splice(i, 1);
      } else {
        (b.line.material as THREE.LineBasicMaterial).opacity = b.life / 0.18;
      }
    }

    for (let i = this.siphonOrbs.length - 1; i >= 0; i--) {
      const so = this.siphonOrbs[i];
      so.age += dt;
      const t = Math.min(1, so.age / so.duration);
      if (t >= 1 || !siphonTarget) {
        this.group.remove(so.mesh);
        this.disposeObj(so.mesh);
        this.siphonOrbs.splice(i, 1);
        continue;
      }
      const ease = t * t;
      so.pos.lerpVectors(so.start, siphonTarget, ease);
      const arc = Math.sin(t * Math.PI);
      so.pos.addScaledVector(so.arcOffset, arc);
      so.mesh.position.copy(so.pos);
      so.mesh.scale.setScalar(0.5 + (1 - t) * 0.7);
    }

    for (let i = this.voidFlashes.length - 1; i >= 0; i--) {
      const vf = this.voidFlashes[i];
      vf.life -= dt;
      if (vf.life <= 0) {
        this.group.remove(vf.mesh);
        this.disposeObj(vf.mesh);
        this.voidFlashes.splice(i, 1);
        continue;
      }
      const t = 1 - vf.life / vf.maxLife;
      vf.mesh.scale.setScalar(THREE.MathUtils.lerp(vf.startScale, vf.endScale, t));
      vf.mat.opacity = (1 - t) * 0.85;
    }
  }
}
