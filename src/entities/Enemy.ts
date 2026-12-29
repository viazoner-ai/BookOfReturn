import * as THREE from 'three';
import type { BossHudInfo, BossKind, ElementType, EnemyKind, WeaponId } from '../game/types';
import type { PhysicsWorld } from '../game/Physics';
import type { FxManager, ProjectileInit } from './Projectile';
import type { SfxKind } from '../game/Audio';
import { animateCreatureRig, createEnemyRig, type ArticulatedRig } from '../assets/procedural/meshes';

export type EnemyState = 'idle' | 'chase' | 'strafe' | 'telegraph' | 'attack' | 'stunned' | 'frozen' | 'dead';

export interface EnemyArchetype {
  kind: EnemyKind;
  hp: number;
  damage: number;
  speed: number;
  radius: number;
  height: number;
  weakness: ElementType;
  secondaryWeakness?: ElementType;
  immunities?: ElementType[];
  resistances?: ElementType[];
  flying?: boolean;
  hoverHeight?: number;
  aggroRange: number;
  attackRange: number;
  preferredMinRange?: number;
  attackCooldown: number;
  telegraphSec: number;
  undead?: boolean;
  style:
    | 'melee'
    | 'melee_aoe'
    | 'dash_melee'
    | 'archer'
    | 'poison_spit'
    | 'fan3'
    | 'teleport_melee'
    | 'scream'
    | 'fireball'
    | 'bishop'
    | 'ice_bolt'
    | 'serpent'
    | 'coconut';
}

export interface CombatContext {
  physics: PhysicsWorld;
  fx: FxManager;
  playerPos: THREE.Vector3;
  playerEye: THREE.Vector3;
  playerYaw: number;
  playerInvisible: boolean;
  cameraPos: THREE.Vector3;
  time: number;
  enemyCountMult?: number;
  enemies?: Enemy[];
  spawnProjectile: (init: ProjectileInit) => void;
  damagePlayer: (
    amount: number,
    opts?: {
      burnSec?: number;
      poisonSec?: number;
      slowSec?: number;
      stunSec?: number;
      knockDir?: THREE.Vector3;
      knockForce?: number;
      attacker?: Enemy;
      isMelee?: boolean;
      fromBoss?: boolean;
      isEnv?: boolean;
    }
  ) => void;
  spawnEnemy: (kind: EnemyKind, pos: THREE.Vector3, tag?: string) => Enemy;
  countEnemiesByTag: (tag: string) => number;
  playSfx: (sfx: SfxKind, gain?: number) => void;
  showBanner: (text: string, tone?: 'info' | 'warn' | 'gold' | 'danger' | 'success') => void;
  openDoor: (id: string) => void;
  spawnBossDrop: (kind: BossKind, pos: THREE.Vector3) => void;
  onEnemyDeath?: (enemy: Enemy) => void;
  getBossByKind: (kind: BossKind) => Enemy | undefined;
  countAliveTriad: () => number;
  addShake: (amount: number) => void;
}

export interface DamageInfo {
  amount: number;
  element: ElementType;
  hitPoint?: THREE.Vector3;
  isMelee?: boolean;
  isStaff?: boolean;
  isCrossbow?: boolean;
  weaponId?: WeaponId;
  burnSec?: number;
  poisonSec?: number;
  poisonDps?: number;
  freezeSec?: number;
  slowSec?: number;
  brittleSec?: number;
  brittleMult?: number;
  stunSec?: number;
  knockDir?: THREE.Vector3;
  knockForce?: number;
  lifestealPct?: number;
  fromAoe?: boolean;
  fromPool?: boolean;
}

export interface DamageResult {
  dealt: number;
  killed: boolean;
  weakpoint: boolean;
  elementWeak: boolean;
  brittleHit?: boolean;
  immune?: boolean;
  resisted?: boolean;
  blocked: boolean;
  label?: string;
}

export function lerpAngle(current: number, target: number, maxStep: number): { angle: number; delta: number } {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = Math.max(-maxStep, Math.min(maxStep, diff));
  return { angle: current + step, delta: diff };
}

let nextEnemyUid = 1;

export class Enemy {
  public id: string;
  public kind: EnemyKind | BossKind;
  public isBoss = false;
  public bossKind?: BossKind;
  public tag?: string;
  public pos: THREE.Vector3;
  public homePos: THREE.Vector3;
  public vel = new THREE.Vector3();
  public yaw = 0;
  public hp: number;
  public maxHp: number;
  public damage: number;
  public speed: number;
  public radius: number;
  public height: number;
  public baseHeight: number;
  public snakeDodgeTimer = 0;
  public snakeDodgeSign = 1;
  public snakeDodgePending = false;
  public weakness: ElementType;
  public secondaryWeakness?: ElementType;
  public immunities: ElementType[];
  public resistances: ElementType[];
  public flying: boolean;
  public hoverHeight: number;
  public aggroRange: number;
  public attackRange: number;
  public preferredMinRange: number;
  public attackCooldown: number;
  public telegraphSec: number;
  public undead: boolean;
  public style: EnemyArchetype['style'];
  public state: EnemyState = 'idle';
  public stateTimer = 0;
  public monkeyMode: 'perch' | 'crouch' | 'climb_down' | 'ground_run' | 'pounce' | 'ground_escape' | 'climb_up' | 'evade' = 'perch';
  public monkeyTimer = 2.5;
  public monkeyEvadePending = false;
  public monkeyStart = new THREE.Vector3();
  public monkeyTarget = new THREE.Vector3();
  public monkeyTreePos = new THREE.Vector3();
  public monkeyTrunkOffset = 0;
  /** Palm perches only: x=perch X, y=signed trunk offset, z=perch Z. */
  public monkeyPalmSites: THREE.Vector3[] = [];
  public monkeyTargetTrunkOffset = 0;
  public cdTimer = 0.6;
  public specialTimer = 4.0;
  public burnTimer = 0;
  public burnTick = 0;
  public poisonTimer = 0;
  public poisonDps = 6;
  public poisonTick = 0;
  public freezeTimer = 0;
  public slowTimer = 0;
  public brittleTimer = 0;
  public brittleMult = 1.5;
  public stunTimer = 0;
  public flashTimer = 0;
  public flinchTimer = 0;
  public attackAnim = 0;
  public deathProgress = 0;
  public deathSide = Math.random() < 0.5 ? -1 : 1;
  public dead = false;
  public active = true;
  public hidden = false;
  public baseScale = 1;
  public voidPullTimer = 0;
  public voidCaptured = false;
  public usedNonFistsAgainst = false;
  public lastHitMeta: { isMelee?: boolean; isStaff?: boolean; isCrossbow?: boolean } = {};
  public rig: ArticulatedRig;
  public onDeath?: () => void;
  protected strafeSign = Math.random() < 0.5 ? -1 : 1;
  protected animPhase = Math.random() * Math.PI * 2;
  protected stridePhase = Math.random() * Math.PI * 2;
  protected weavePhase = Math.random() * Math.PI * 2;
  protected lastTurnDelta = 0;
  protected isGrounded = true;
  protected wanderTarget: THREE.Vector3 | null = null;
  protected wanderTimer = 1.0 + Math.random() * 2.5;
  protected aggroGrowled = false;
  protected baseEmissives: { color: number; intensity: number }[] = [];

  constructor(arch: EnemyArchetype, pos: THREE.Vector3, customRig?: ArticulatedRig) {
    this.id = `en_${nextEnemyUid++}`;
    this.kind = arch.kind;
    this.pos = pos.clone();
    this.homePos = pos.clone();
    this.yaw = Math.random() * Math.PI * 2;
    this.hp = arch.hp;
    this.maxHp = arch.hp;
    this.damage = arch.damage;
    this.speed = arch.speed;
    this.radius = arch.radius;
    this.height = arch.height;
    this.baseHeight = arch.height;
    this.weakness = arch.weakness;
    this.secondaryWeakness = arch.secondaryWeakness;
    this.immunities = [...(arch.immunities ?? [])];
    this.resistances = [...(arch.resistances ?? [])];
    this.flying = Boolean(arch.flying);
    this.hoverHeight = arch.hoverHeight ?? 1.2;
    this.aggroRange = arch.aggroRange;
    this.attackRange = arch.attackRange;
    this.preferredMinRange = arch.preferredMinRange ?? 0;
    this.attackCooldown = arch.attackCooldown;
    this.telegraphSec = arch.telegraphSec;
    this.undead = Boolean(arch.undead);
    this.style = arch.style;

    this.rig = customRig ?? createEnemyRig(arch.kind);
    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.y = this.yaw;
    this.baseEmissives = this.rig.hitMats.map((m) => ({
      color: m.emissive.getHex(),
      intensity: m.emissiveIntensity,
    }));
  }

  public setScale(scale: number): void {
    this.baseScale = scale;
    this.radius *= scale;
    this.height *= scale;
    this.rig.root.scale.setScalar(scale);
  }

  public isHiddenGuard(): boolean {
    return this.tag === 'secret_guard' || this.tag === 'unmapped';
  }

  /** Swallows a non-boss monster straight into a collapsing black hole with no corpse left behind */
  public banishIntoVoid(ctx: CombatContext): void {
    if (this.dead || this.isBoss) return;
    this.dead = true;
    this.hp = 0;
    this.state = 'dead';
    this.voidCaptured = false;
    this.deathProgress = 1;
    this.rig.root.visible = false;
    if (this.rig.hpBarBg) this.rig.hpBarBg.visible = false;
    ctx.fx.burst(this.getCenter(), 0xd946ef, 8, 3.8, 0, 0.85);
    ctx.onEnemyDeath?.(this);
    this.onDeath?.();
  }

  public getCenter(): THREE.Vector3 {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.height * 0.52, this.pos.z);
  }

  public getBossHud(): BossHudInfo | null {
    return null;
  }

  public checkHit(point: THREE.Vector3, pad = 0.25): boolean {
    if (this.dead || this.hidden || !this.active) return false;
    const dx = point.x - this.pos.x;
    const dz = point.z - this.pos.z;
    const r = this.radius + pad;
    return dx * dx + dz * dz <= r * r && point.y >= this.pos.y - pad && point.y <= this.pos.y + this.height + pad;
  }

  public applyDifficulty(hpMult: number, speedMult: number): void {
    this.maxHp = Math.max(10, Math.round(this.maxHp * hpMult));
    this.hp = this.maxHp;
    this.speed *= speedMult;
    if (speedMult > 1) {
      this.attackCooldown *= 1 / (1 + (speedMult - 1) * 0.65);
    } else if (speedMult < 1) {
      this.attackCooldown *= 1 + (1 - speedMult) * 0.8;
    }
  }

  public isImmuneTo(element: ElementType): boolean {
    return this.immunities.includes(element);
  }

  protected makeImmuneResult(info: DamageInfo, ctx: CombatContext): DamageResult {
    if (!info.fromPool) {
      ctx.playSfx('block', 0.75);
      ctx.fx.burst(info.hitPoint ?? this.getCenter(), 0xcbd5e1, 7, 4.2, 3, 0.7);
    }
    return {
      dealt: 0,
      killed: false,
      weakpoint: false,
      elementWeak: false,
      immune: true,
      blocked: true,
      label: 'ИММУНИТЕТ',
    };
  }

  public takeDamage(info: DamageInfo, ctx: CombatContext): DamageResult {
    if (this.dead || this.hidden) {
      return { dealt: 0, killed: false, weakpoint: false, elementWeak: false, blocked: true };
    }
    if (this.isImmuneTo(info.element)) {
      return this.makeImmuneResult(info, ctx);
    }
    if (info.weaponId && info.weaponId !== 'fists') {
      this.usedNonFistsAgainst = true;
    }
    if (info.isMelee || info.isStaff || info.isCrossbow) {
      this.lastHitMeta = { isMelee: info.isMelee, isStaff: info.isStaff, isCrossbow: info.isCrossbow };
    }

    let mult = 1.0;
    let elementWeak = false;
    let resisted = false;
    if (this.resistances.includes(info.element)) {
      mult *= 0.45;
      resisted = true;
    } else if (info.element === this.weakness || (this.secondaryWeakness && info.element === this.secondaryWeakness)) {
      mult *= 1.65;
      elementWeak = true;
    }
    if (info.element === 'holy' && this.undead && !resisted) {
      mult *= 1.6;
      elementWeak = true;
    }

    // Brittle bonus (from upgraded Slingshot ice orbs / Ice Sphere): makes enemy fragile to other attacks!
    let brittleHit = false;
    if (this.brittleTimer > 0 && info.amount > 0) {
      mult *= this.brittleMult;
      brittleHit = true;
    }

    // Headshot / weakpoint check (top 28% of body for direct hits)
    let weakpoint = false;
    if (!info.fromAoe && info.hitPoint && info.hitPoint.y >= this.pos.y + this.height * 0.72) {
      weakpoint = true;
      mult *= this.isBoss ? 1.3 : 1.45;
    }

    const dealt = Math.max(1, Math.round(info.amount * mult));
    this.hp = Math.max(0, this.hp - dealt);
    this.flashTimer = 0.12;
    this.flinchTimer = this.isBoss ? 0.1 : 0.24;
    if (this.kind === 'monkey') this.monkeyEvadePending = true;
    if (this.kind === 'ophidian') this.snakeDodgePending = true;

    const fireScale = this.isImmuneTo('fire') ? 0 : this.resistances.includes('fire') ? 0.5 : 1;
    const acidScale = this.isImmuneTo('acid') ? 0 : this.resistances.includes('acid') ? 0.5 : 1;
    const iceScale = this.isImmuneTo('ice') ? 0 : this.resistances.includes('ice') ? 0.5 : 1;
    const litScale = this.isImmuneTo('lightning') ? 0 : this.resistances.includes('lightning') ? 0.5 : 1;

    if (info.burnSec && info.burnSec > 0 && fireScale > 0) {
      this.burnTimer = Math.max(this.burnTimer, info.burnSec * fireScale);
    }
    if (info.poisonSec && info.poisonSec > 0 && acidScale > 0) {
      this.poisonTimer = Math.max(this.poisonTimer, info.poisonSec * acidScale);
      this.poisonDps = Math.max(this.poisonDps, (info.poisonDps ?? 6) * acidScale);
    }
    if (info.freezeSec && info.freezeSec > 0 && iceScale > 0) {
      const dur = (this.isBoss ? info.freezeSec * 0.25 : info.freezeSec) * iceScale;
      this.freezeTimer = Math.max(this.freezeTimer, dur);
    }
    if (info.slowSec && info.slowSec > 0 && iceScale > 0) {
      const dur = (this.isBoss ? info.slowSec * 0.45 : info.slowSec) * iceScale;
      this.slowTimer = Math.max(this.slowTimer, dur);
    }
    let justBrittled = false;
    if (info.brittleSec && info.brittleSec > 0 && iceScale > 0) {
      if (this.brittleTimer <= 0) justBrittled = true;
      this.brittleTimer = Math.max(this.brittleTimer, (this.isBoss ? info.brittleSec * 0.6 : info.brittleSec) * iceScale);
      this.brittleMult = Math.max(this.brittleMult, this.isBoss ? Math.min(1.35, info.brittleMult ?? 1.5) : (info.brittleMult ?? 1.5));
    }
    if (info.stunSec && info.stunSec > 0 && litScale > 0) {
      const dur = (this.isBoss ? info.stunSec * 0.3 : info.stunSec) * litScale;
      this.stunTimer = Math.max(this.stunTimer, dur);
    }
    if (info.knockDir && info.knockForce && !this.isBoss) {
      this.vel.x += info.knockDir.x * info.knockForce;
      this.vel.z += info.knockDir.z * info.knockForce;
    }

    if (this.state === 'idle') this.state = 'chase';

    const killed = this.hp <= 0;
    if (killed) {
      this.die(ctx);
    }
    const label = resisted ? 'СТОЙКОСТЬ' : brittleHit ? 'ХРУПКОСТЬ!' : justBrittled ? 'ХРУПКИЙ' : undefined;
    return { dealt, killed, weakpoint, elementWeak, brittleHit, resisted, blocked: false, label };
  }

  protected die(ctx: CombatContext): void {
    if (this.dead) return;
    this.dead = true;
    this.state = 'dead';
    this.deathProgress = 0.01;
    if (this.rig.hpBarBg) this.rig.hpBarBg.visible = false;
    const wasIcy = this.freezeTimer > 0 || this.brittleTimer > 0;
    if (wasIcy) {
      ctx.fx.burst(this.getCenter(), 0x99f2ff, this.isBoss ? 34 : 18, 7.5, 13, 1.15);
      ctx.playSfx('shatter', 0.9);
      this.rig.root.visible = false;
      this.deathProgress = 1;
    } else {
      ctx.fx.burst(this.getCenter(), this.isBoss ? 0xff7b29 : 0xb83227, this.isBoss ? 36 : 14, this.isBoss ? 9 : 5.5, 11, this.isBoss ? 1.8 : 1.0);
    }
    if (this.isBoss) {
      ctx.playSfx('explosion', 1.2);
      ctx.addShake(0.35);
    }
    ctx.onEnemyDeath?.(this);
    this.onDeath?.();
  }

  public updateDeathAnim(dt: number, time: number): void {
    if (!this.dead || this.deathProgress >= 1) return;
    this.deathProgress = Math.min(1, this.deathProgress + dt * 1.75);
    animateCreatureRig(this.rig, {
      time,
      idlePhase: this.animPhase,
      stridePhase: this.stridePhase,
      speedRatio: 0,
      turnDelta: 0,
      telegraph: 0,
      attack: 0,
      flinch: 0,
      isIdle: false,
      frozen: false,
      brittle: false,
      grounded: true,
      deathProgress: this.deathProgress,
      deathSide: this.deathSide,
    });
    if (this.deathProgress >= 1) {
      this.rig.root.visible = false;
    }
  }

  protected getSpeedMult(): number {
    return this.slowTimer > 0 ? 0.5 : 1.0;
  }

  protected updateCommonTimers(dt: number, ctx: CombatContext): boolean {
    if (this.dead) return false;
    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
    if (this.flinchTimer > 0) this.flinchTimer = Math.max(0, this.flinchTimer - dt);
    if (this.attackAnim > 0) this.attackAnim = Math.max(0, this.attackAnim - dt * 3.8);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.brittleTimer > 0) {
      this.brittleTimer = Math.max(0, this.brittleTimer - dt);
      if (this.brittleTimer <= 0) this.brittleMult = 1.5;
    }
    if (this.cdTimer > 0) this.cdTimer -= dt * (this.slowTimer > 0 ? 0.65 : 1.0);

    // Fire burn DOT (6/sec)
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.burnTick -= dt;
      if (this.burnTick <= 0) {
        this.burnTick = 0.5;
        const dmg = Math.max(1, Math.round(3 * (this.brittleTimer > 0 ? this.brittleMult : 1)));
        this.hp = Math.max(0, this.hp - dmg);
        ctx.fx.burst(this.getCenter(), 0xff6d00, 3, 2.2, -2.5, 0.7);
        if (this.hp <= 0) {
          this.die(ctx);
          return false;
        }
      }
    }

    // Crossbow poison DOT
    if (this.poisonTimer > 0) {
      this.poisonTimer -= dt;
      this.poisonTick -= dt;
      if (this.poisonTick <= 0) {
        this.poisonTick = 0.5;
        const dmg = Math.max(1, Math.round(this.poisonDps * 0.5 * (this.brittleTimer > 0 ? this.brittleMult : 1)));
        this.hp = Math.max(0, this.hp - dmg);
        ctx.fx.burst(this.getCenter(), 0x66ff22, 3, 1.8, -1.5, 0.65);
        if (this.hp <= 0) {
          this.die(ctx);
          return false;
        }
      }
    }

    // Visual tint for hit-flash / freeze / brittle / stun / poison / burn / slow
    for (let i = 0; i < this.rig.hitMats.length; i++) {
      const m = this.rig.hitMats[i];
      if (this.flashTimer > 0) {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 1.35;
      } else if (this.freezeTimer > 0) {
        m.emissive.setHex(0x38bdf8);
        m.emissiveIntensity = 1.05;
      } else if (this.stunTimer > 0) {
        m.emissive.setHex(0xfde047);
        m.emissiveIntensity = 0.9;
      } else if (this.brittleTimer > 0) {
        m.emissive.setHex(0x7ceeff);
        m.emissiveIntensity = 0.65;
      } else if (this.poisonTimer > 0) {
        m.emissive.setHex(0x52e014);
        m.emissiveIntensity = 0.65;
      } else if (this.burnTimer > 0) {
        m.emissive.setHex(0xff5500);
        m.emissiveIntensity = 0.78;
      } else if (this.slowTimer > 0) {
        m.emissive.setHex(0x2299cc);
        m.emissiveIntensity = 0.45;
      } else {
        m.emissive.setHex(this.baseEmissives[i].color);
        m.emissiveIntensity = this.baseEmissives[i].intensity;
      }
    }

    // Mini HP bar billboard for damaged regular enemies
    if (this.rig.hpBarBg && this.rig.hpBarFill) {
      const show = this.hp < this.maxHp && !this.dead;
      this.rig.hpBarBg.visible = show;
      if (show) {
        this.rig.hpBarBg.lookAt(ctx.cameraPos);
        const ratio = Math.max(0.01, this.hp / this.maxHp);
        this.rig.hpBarFill.scale.x = ratio;
        const fm = this.rig.hpBarFill.material as THREE.MeshBasicMaterial;
        fm.color.setHex(this.brittleTimer > 0 ? 0x5ce8ff : this.poisonTimer > 0 ? 0x76ff03 : 0xe53935);
      }
    }

    if (this.freezeTimer > 0) {
      this.freezeTimer -= dt;
      this.applyRigAnim(ctx, 0, 0, 0);
      return false;
    }
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.vel.x *= Math.max(0, 1 - 6 * dt);
      this.vel.z *= Math.max(0, 1 - 6 * dt);
      if (!this.flying) this.vel.y -= 22 * dt;
      ctx.physics.moveCylinder(this.pos, this.vel, this.radius, this.height, dt, 0.55, this.flying);
      this.rig.root.position.copy(this.pos);
      this.applyRigAnim(ctx, 0, 0, 0.35);
      return false;
    }
    return true;
  }

  protected applyRigAnim(ctx: CombatContext, speedRatio: number, telegraph: number, extraFlinch = 0, floorOffset = 0): void {
    animateCreatureRig(this.rig, {
      time: ctx.time,
      idlePhase: this.animPhase,
      stridePhase: this.stridePhase,
      speedRatio,
      turnDelta: this.lastTurnDelta,
      telegraph,
      attack: this.attackAnim,
      flinch: Math.min(1, this.flinchTimer * 4.2 + extraFlinch),
      isIdle: this.state === 'idle',
      frozen: this.freezeTimer > 0,
      brittle: this.brittleTimer > 0,
      grounded: this.isGrounded,
      floorOffset,
    });
  }

  protected turnToward(targetYaw: number, rate: number, dt: number): void {
    const res = lerpAngle(this.yaw, targetYaw, rate * dt);
    this.yaw = res.angle;
    this.lastTurnDelta = res.delta;
  }

  public update(dt: number, ctx: CombatContext): void {
    if (this.dead) {
      this.updateDeathAnim(dt, ctx.time);
      return;
    }
    if (!this.active || this.hidden) return;
    if (this.voidCaptured || this.voidPullTimer > 0) {
      this.voidPullTimer = Math.max(0, this.voidPullTimer - dt);
      if (this.rig.hpBarBg) this.rig.hpBarBg.visible = !this.voidCaptured && this.hp < this.maxHp;
      if (this.voidPullTimer <= 0 && !this.voidCaptured) {
        this.rig.root.scale.setScalar(this.baseScale);
      }
      return;
    }
    if (this.kind === 'monkey') {
      this.updateMonkey(dt, ctx);
      return;
    }
    if (Math.abs(this.rig.root.scale.x - this.baseScale) > 0.01) {
      const s = THREE.MathUtils.lerp(this.rig.root.scale.x, this.baseScale, Math.min(1, dt * 10));
      this.rig.root.scale.setScalar(s);
    }
    if (!this.updateCommonTimers(dt, ctx)) return;
    if (this.kind === 'ophidian') {
      const cobraRaised = this.state === 'telegraph' || this.attackAnim > 0.08;
      this.height = cobraRaised ? this.baseHeight : 0.82;
      this.snakeDodgeTimer = Math.max(0, this.snakeDodgeTimer - dt);
      if (this.snakeDodgePending) {
        this.snakeDodgePending = false;
        this.snakeDodgeTimer = 0.72;
        this.snakeDodgeSign *= -1;
        this.specialTimer = 2.4;
      }
    }

    const slowM = this.getSpeedMult();
    const effSpeed = this.speed * slowM;
    this.animPhase += dt * (this.state === 'idle' ? 1.0 : 1.45) * slowM;
    this.weavePhase += dt * (this.kind === 'stalker' ? 3.2 : 1.7) * slowM;

    const toPlayer = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
    const hDist = Math.hypot(toPlayer.x, toPlayer.z);
    const yDiff = Math.abs(toPlayer.y);
    const hasLos =
      hDist <= this.aggroRange &&
      yDiff < 12 &&
      ctx.physics.hasLineOfSight(this.getCenter(), ctx.playerEye);
    // Idle enemies (especially secret-room guardians behind cracked walls) strictly require LOS!
    const canSee =
      !ctx.playerInvisible &&
      hDist <= this.aggroRange &&
      yDiff < 12 &&
      (hasLos || (this.state !== 'idle' && hDist < 5.0));

    let teleAmt = 0;

    if (this.state === 'idle') {
      // Living idle: gently prowl/pace around home position and pause to sniff/look around
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        if (this.wanderTarget || Math.random() < 0.45) {
          this.wanderTarget = null;
          this.wanderTimer = 1.8 + Math.random() * 2.8;
        } else {
          const a = Math.random() * Math.PI * 2;
          const r = this.isHiddenGuard() ? 0.4 + Math.random() * 0.7 : 1.0 + Math.random() * 2.0;
          const wx = this.homePos.x + Math.cos(a) * r;
          const wz = this.homePos.z + Math.sin(a) * r;
          const fy = ctx.physics.getFloorHeight(wx, this.homePos.y + 0.5, wz, 0.25);
          if (Math.abs(fy - this.homePos.y) < 0.45 && !ctx.physics.pointHitsSolid(wx, this.homePos.y + 0.9, wz, this.radius)) {
            this.wanderTarget = new THREE.Vector3(wx, this.homePos.y, wz);
            this.wanderTimer = 2.4 + Math.random() * 1.8;
          } else {
            this.wanderTimer = 1.4;
          }
        }
      }
      if (this.wanderTarget) {
        const dx = this.wanderTarget.x - this.pos.x;
        const dz = this.wanderTarget.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.35) {
          this.wanderTarget = null;
        } else {
          this.turnToward(Math.atan2(dx, dz), 3.6, dt);
          const ws = effSpeed * 0.3;
          this.vel.x += ((dx / d) * ws - this.vel.x) * Math.min(1, dt * 5);
          this.vel.z += ((dz / d) * ws - this.vel.z) * Math.min(1, dt * 5);
        }
      } else {
        this.vel.x *= Math.max(0, 1 - 7 * dt);
        this.vel.z *= Math.max(0, 1 - 7 * dt);
        this.lastTurnDelta *= 0.85;
      }

      if (canSee) {
        this.state = 'chase';
        this.wanderTarget = null;
        if (!this.aggroGrowled && hDist < 16) {
          this.aggroGrowled = true;
          ctx.playSfx('growl', Math.max(0.25, 1 - hDist / 20));
        }
      }
    } else if (ctx.playerInvisible && hDist > 2.5) {
      this.state = 'idle';
    } else if (this.state === 'telegraph') {
      this.stateTimer -= dt * slowM;
      teleAmt = 1 - Math.max(0, this.stateTimer / Math.max(0.1, this.telegraphSec));
      this.vel.x *= Math.max(0, 1 - 7 * dt);
      this.vel.z *= Math.max(0, 1 - 7 * dt);
      this.turnToward(Math.atan2(toPlayer.x, toPlayer.z), 8.0, dt);
      if (this.stateTimer <= 0) {
        this.attackAnim = 1.0;
        // Agile beast pounce on melee strike
        if ((this.kind === 'stalker' || this.style === 'dash_melee') && hDist > 1.2 && hDist < 4.5 && this.isGrounded) {
          this.vel.x += (toPlayer.x / hDist) * 5.2;
          this.vel.z += (toPlayer.z / hDist) * 5.2;
          this.vel.y = this.kind === 'stalker' ? 3.8 : 1.8;
        }
        this.performAttack(ctx, toPlayer, hDist);
        this.cdTimer = this.attackCooldown;
        this.state = 'chase';
      }
    } else {
      // Chase / organic flanking weave / special mobility
      const dirX = hDist > 0.01 ? toPlayer.x / hDist : 0;
      const dirZ = hDist > 0.01 ? toPlayer.z / hDist : 1;

      this.specialTimer -= dt * slowM;
      if (this.kind === 'ophidian' && this.specialTimer <= 0 && canSee && hDist < 18) {
        this.specialTimer = 2.8 + Math.random() * 1.6;
        this.snakeDodgeTimer = 0.62;
        this.snakeDodgeSign *= -1;
      }
      if (this.style === 'teleport_melee' && this.specialTimer <= 0 && hDist < 16 && hDist > 3.5 && canSee) {
        this.specialTimer = 5.5;
        const backX = ctx.playerPos.x + Math.sin(ctx.playerYaw) * 3.0;
        const backZ = ctx.playerPos.z + Math.cos(ctx.playerYaw) * 3.0;
        if (!ctx.physics.pointHitsSolid(backX, ctx.playerPos.y + 1.0, backZ, 0.5)) {
          ctx.fx.burst(this.getCenter(), 0x66e0ff, 10, 4, 2);
          this.pos.set(backX, ctx.playerPos.y, backZ);
          ctx.fx.burst(this.getCenter(), 0x66e0ff, 10, 4, 2);
          ctx.playSfx('teleport', 0.7);
        }
      } else if (this.style === 'bishop' && this.specialTimer <= 0 && hDist < 18 && canSee) {
        this.specialTimer = 5.0;
        const a = Math.random() * Math.PI * 2;
        const tx = ctx.playerPos.x + Math.cos(a) * 9;
        const tz = ctx.playerPos.z + Math.sin(a) * 9;
        if (!ctx.physics.pointHitsSolid(tx, this.pos.y + 1.0, tz, 0.6)) {
          ctx.fx.burst(this.getCenter(), 0x9933ff, 10, 4, 0);
          this.pos.x = tx;
          this.pos.z = tz;
          ctx.playSfx('teleport', 0.6);
        }
      }

      // Soft pack separation so beasts fan out naturally instead of stacking
      let sepX = 0;
      let sepZ = 0;
      if (ctx.enemies) {
        for (let i = 0; i < ctx.enemies.length; i++) {
          const o = ctx.enemies[i];
          if (o === this || o.dead || o.hidden || !o.active) continue;
          const ox = this.pos.x - o.pos.x;
          const oz = this.pos.z - o.pos.z;
          const minD = this.radius + o.radius + 0.65;
          const dSq = ox * ox + oz * oz;
          if (dSq > 0.001 && dSq < minD * minD) {
            const d = Math.sqrt(dSq);
            const push = (minD - d) / minD;
            sepX += (ox / d) * push * 3.2;
            sepZ += (oz / d) * push * 3.2;
          }
        }
      }

      // Subtle organic weaving/flanking
      const weaveAmt =
        this.kind === 'stalker' ? 0.42 :
        this.kind === 'ophidian' ? 0.36 :
        this.flying ? 0.32 :
        this.style === 'dash_melee' ? 0.22 : 0.1;
      const weave = hDist > 3.2 ? Math.sin(this.weavePhase) * weaveAmt * this.strafeSign : 0;

      let targetVX = 0;
      let targetVZ = 0;
      if (this.preferredMinRange > 0 && hDist < this.preferredMinRange) {
        targetVX = (-dirX + -dirZ * 0.4 * this.strafeSign) * effSpeed * 0.85;
        targetVZ = (-dirZ + dirX * 0.4 * this.strafeSign) * effSpeed * 0.85;
      } else if (hDist > this.attackRange * 0.88) {
        const dash = this.style === 'dash_melee' && hDist < 9 ? 1.55 : 1.0;
        const mx = dirX - dirZ * weave;
        const mz = dirZ + dirX * weave;
        const ml = Math.hypot(mx, mz) || 1;
        targetVX = (mx / ml) * effSpeed * dash;
        targetVZ = (mz / ml) * effSpeed * dash;
      } else {
        targetVX = -dirZ * effSpeed * 0.48 * this.strafeSign;
        targetVZ = dirX * effSpeed * 0.48 * this.strafeSign;
      }
      if (this.kind === 'ophidian' && this.snakeDodgeTimer > 0) {
        const dodgeSpeed = effSpeed * 1.6 * this.snakeDodgeSign;
        targetVX += -dirZ * dodgeSpeed;
        targetVZ += dirX * dodgeSpeed;
      }
      targetVX += sepX;
      targetVZ += sepZ;

      this.vel.x += (targetVX - this.vel.x) * Math.min(1, dt * 6.5);
      this.vel.z += (targetVZ - this.vel.z) * Math.min(1, dt * 6.5);

      const faceYaw =
        hDist > this.attackRange * 1.15 && Math.hypot(this.vel.x, this.vel.z) > 1.2
          ? Math.atan2(this.vel.x, this.vel.z)
          : Math.atan2(toPlayer.x, toPlayer.z);
      const turnRate = this.kind === 'golem' ? 3.8 : this.kind === 'ettin' ? 4.8 : 7.5;
      this.turnToward(faceYaw, turnRate * slowM, dt);

      if (hDist <= this.attackRange && this.cdTimer <= 0 && hasLos) {
        this.state = 'telegraph';
        this.stateTimer = this.telegraphSec;
      } else if (hDist > this.aggroRange * 1.8) {
        this.state = 'idle';
      }
    }

    let floorOffset = 0;
    if (this.flying) {
      const floorY = ctx.physics.getFloorHeight(this.pos.x, this.pos.y + 1.5, this.pos.z, 0.3);
      const desiredY = Math.max(floorY + this.hoverHeight, ctx.playerPos.y + 0.55) + Math.sin(this.animPhase * 1.5) * 0.22;
      this.vel.y = (desiredY - this.pos.y) * 3.0;
      floorOffset = floorY > -40 ? floorY - this.pos.y : -this.hoverHeight;
      this.isGrounded = false;
    } else {
      this.vel.y -= 22 * dt;
    }

    const mv = ctx.physics.moveCylinder(this.pos, this.vel, this.radius, this.height, dt, 0.55, this.flying);
    if (!this.flying) this.isGrounded = mv.grounded;

    // Distance-coupled stride phase so feet NEVER skate across the ground!
    const actualSpeed = Math.hypot(this.vel.x, this.vel.z);
    const strideScale =
      this.rig.gait === 'raptor' ? 2.55 :
      this.rig.gait === 'quadruped' ? 2.15 :
      this.rig.gait === 'biped_heavy' ? 1.55 :
      this.rig.gait === 'slither' ? 2.0 : 2.1;
    this.stridePhase += actualSpeed * strideScale * dt;

    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.order = 'YXZ';
    this.rig.body.rotation.y = this.yaw;
    this.applyRigAnim(ctx, actualSpeed / Math.max(1.5, this.speed), teleAmt, 0, floorOffset);
  }

  protected chooseMonkeyPalm(ctx: CombatContext): THREE.Vector3 | null {
    const current = new THREE.Vector3(this.homePos.x, 0, this.homePos.z);
    const candidates = this.monkeyPalmSites.filter((site) => {
      const d = Math.hypot(site.x - current.x, site.z - current.z);
      return d > 2.5 && d < 10.5;
    });
    if (!candidates.length) return null;
    return candidates.reduce((best, site) => {
      const distance = Math.hypot(site.x - this.pos.x, site.z - this.pos.z);
      const heroDistance = Math.hypot(site.x - ctx.playerPos.x, site.z - ctx.playerPos.z);
      const bestDistance = Math.hypot(best.x - this.pos.x, best.z - this.pos.z);
      const bestHeroDistance = Math.hypot(best.x - ctx.playerPos.x, best.z - ctx.playerPos.z);
      const score = distance + Math.max(0, 8 - heroDistance) * 2.2 + Math.random() * 1.4;
      const bestScore = bestDistance + Math.max(0, 8 - bestHeroDistance) * 2.2;
      return score < bestScore ? site : best;
    });
  }

  protected updateMonkey(dt: number, ctx: CombatContext): void {
    if (!this.updateCommonTimers(dt, ctx)) return;
    const toPlayer = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
    const hDist = Math.hypot(toPlayer.x, toPlayer.z);
    const canThrowCoconut = true;
    const baseY = this.homePos.y;
    let actualSpeed = 0;
    this.animPhase += dt * (this.monkeyMode === 'perch' ? 1.8 : 4.3);

    // A near miss or a hit triggers a fast leap to the next palm along the same tree wall.
    if (this.monkeyEvadePending && this.monkeyMode !== 'evade') {
      const nextPalm = this.chooseMonkeyPalm(ctx);
      this.monkeyEvadePending = false;
      if (nextPalm) {
        this.monkeyStart.copy(this.pos);
        this.monkeyTarget.set(nextPalm.x, baseY, nextPalm.z);
        this.monkeyTargetTrunkOffset = nextPalm.y;
        this.monkeyTimer = 0.62;
        this.monkeyMode = 'evade';
        ctx.playSfx('teleport', 0.35);
      } else {
        // No coconut palm close enough: cling to the nearest trunk/foliage and freeze instead of climbing a wrong tree.
        this.monkeyMode = 'crouch';
        this.monkeyTimer = 2.4;
        this.pos.copy(this.homePos);
        this.pos.y += 0.82;
      }
    }

    if (this.monkeyMode === 'perch' || this.monkeyMode === 'crouch') {
      // Stay pressed into the bark and freeze; only occasionally shift into the foliage to hide.
      const crouched = this.monkeyMode === 'crouch';
      this.pos.x = this.homePos.x;
      this.pos.z = this.homePos.z;
      this.pos.y = baseY + (crouched ? 0.82 : 0);
      const closeEnough = !ctx.playerInvisible && hDist < 6.2 && this.cdTimer <= 0;
      const midRange = !ctx.playerInvisible && crouched && hDist >= 6.2 && hDist < this.attackRange && this.cdTimer <= 0;
      if (closeEnough) {
        // Any canopy monkey can launch a close-range pounce, then flee to another palm.
        this.monkeyMode = 'pounce';
        this.monkeyTimer = 0.64;
        this.monkeyStart.copy(this.pos);
        this.monkeyTarget.copy(ctx.playerPos);
        this.monkeyTarget.y = ctx.playerPos.y + 0.35;
        this.attackAnim = 0.5;
        ctx.playSfx('growl', 0.45);
      } else if (midRange && canThrowCoconut) {
        const crownEye = new THREE.Vector3(this.pos.x, Math.max(this.pos.y + 3.8, 8.8), this.pos.z);
        if (ctx.physics.hasLineOfSight(crownEye, ctx.playerEye)) {
          // It sits in the palm crown and throws with its forepaws, then retreats out of sight.
          this.turnToward(Math.atan2(toPlayer.x, toPlayer.z), 9, dt);
          this.performAttack(ctx, toPlayer, hDist);
          this.cdTimer = this.attackCooldown;
          this.attackAnim = 1;
          const nextPalm = this.chooseMonkeyPalm(ctx);
          if (nextPalm && Math.random() < 0.45) {
            this.monkeyStart.copy(this.pos);
            this.monkeyTarget.set(nextPalm.x, baseY, nextPalm.z);
            this.monkeyTargetTrunkOffset = nextPalm.y;
            this.monkeyTimer = 0.62;
            this.monkeyMode = 'evade';
          } else {
            this.monkeyMode = 'climb_down';
            this.monkeyStart.copy(this.pos);
            this.monkeyTarget.copy(this.pos);
            this.monkeyTarget.y = 2.0;
            this.monkeyTimer = 0.85;
          }
        }
      } else {
        this.monkeyTimer = Math.max(0, this.monkeyTimer - dt);
        if (!crouched && this.monkeyTimer <= 0) {
          this.monkeyMode = 'crouch';
          this.monkeyTimer = 2.0 + Math.random() * 2.4;
        } else if (crouched && this.monkeyTimer <= 0) {
          this.monkeyMode = 'perch';
          this.monkeyTimer = 2.0 + Math.random() * 2.2;
        }
      }
    } else if (this.monkeyMode === 'climb_down' || this.monkeyMode === 'climb_up') {
      this.monkeyTimer = Math.max(0, this.monkeyTimer - dt);
      const duration = this.monkeyMode === 'climb_down' ? 0.85 : 0.95;
      const t = 1 - this.monkeyTimer / duration;
      this.pos.lerpVectors(this.monkeyStart, this.monkeyTarget, t);
      // Arms and legs animate quickly as the monkey hugs and scrambles up the trunk.
      actualSpeed = Math.abs(this.monkeyTarget.y - this.monkeyStart.y) / duration;
      if (this.monkeyTimer <= 0) {
        this.pos.copy(this.monkeyTarget);
        if (this.monkeyMode === 'climb_down') {
          if (canThrowCoconut) {
            this.monkeyMode = 'climb_up';
            this.monkeyStart.copy(this.pos);
            this.monkeyTarget.copy(this.homePos);
            this.monkeyTimer = 0.95;
          } else {
            this.monkeyMode = 'ground_run';
            this.monkeyTimer = 2.5;
          }
        } else {
          this.homePos.copy(this.monkeyTarget);
          this.monkeyMode = 'perch';
          this.monkeyTimer = 2.0 + Math.random() * 2.5;
        }
      }
    } else if (this.monkeyMode === 'ground_run') {
      this.monkeyTimer = Math.max(0, this.monkeyTimer - dt);
      this.pos.y = 0.35;
      if (!ctx.playerInvisible && hDist < 4.4) {
        this.monkeyMode = 'pounce';
        this.monkeyTimer = 0.56;
        this.monkeyStart.copy(this.pos);
        this.monkeyTarget.copy(ctx.playerPos);
        this.monkeyTarget.y = 0.4;
        this.attackAnim = 0.5;
      } else if (this.monkeyTimer <= 0 || ctx.playerInvisible) {
        this.monkeyMode = 'ground_escape';
        const nextPalm = this.chooseMonkeyPalm(ctx);
        if (nextPalm) {
          this.monkeyTarget.set(nextPalm.x, 0.35, nextPalm.z);
          this.monkeyTargetTrunkOffset = nextPalm.y;
        } else {
          this.monkeyTarget.set(this.homePos.x, 0.35, this.homePos.z);
          this.monkeyTargetTrunkOffset = this.monkeyTrunkOffset;
        }
      } else {
        const chase = new THREE.Vector3(ctx.playerPos.x - this.pos.x, 0, ctx.playerPos.z - this.pos.z).normalize();
        this.pos.addScaledVector(chase, dt * 7.8);
        this.yaw = Math.atan2(chase.x, chase.z);
        actualSpeed = 7.8;
      }
    } else if (this.monkeyMode === 'pounce') {
      this.monkeyTimer = Math.max(0, this.monkeyTimer - dt);
      const t = 1 - this.monkeyTimer / 0.56;
      this.pos.lerpVectors(this.monkeyStart, this.monkeyTarget, t);
      this.pos.y += Math.sin(t * Math.PI) * 2.1;
      if (this.monkeyTimer <= 0) {
        if (this.pos.distanceTo(ctx.playerPos) < 3.0 && !ctx.playerInvisible) {
          const knock = new THREE.Vector3().subVectors(ctx.playerPos, this.monkeyStart).setY(0).normalize();
          ctx.damagePlayer(this.damage, { knockDir: knock, knockForce: 4.5, attacker: this, isMelee: true });
          ctx.fx.burst(this.getCenter(), 0xb4e85c, 8, 3.4, 0.4, 0.55);
          ctx.playSfx('punch', 0.55);
        }
        this.monkeyMode = 'ground_escape';
        const nextPalm = this.chooseMonkeyPalm(ctx);
        if (nextPalm) {
          this.monkeyTarget.set(nextPalm.x, 0.35, nextPalm.z);
          this.monkeyTargetTrunkOffset = nextPalm.y;
        } else {
          this.monkeyTarget.set(this.homePos.x, 0.35, this.homePos.z);
          this.monkeyTargetTrunkOffset = this.monkeyTrunkOffset;
        }
        this.cdTimer = 2.2 + Math.random() * 1.2;
        this.attackAnim = 1;
      }
    } else if (this.monkeyMode === 'ground_escape') {
      this.pos.y = 0.35;
      const run = new THREE.Vector3(this.monkeyTarget.x - this.pos.x, 0, this.monkeyTarget.z - this.pos.z);
      const d = run.length();
      if (d < 1.2) {
        this.monkeyMode = 'climb_up';
        this.monkeyStart.copy(this.pos);
        this.homePos.copy(this.monkeyTarget);
        this.homePos.y = baseY;
        this.monkeyTrunkOffset = this.monkeyTargetTrunkOffset;
        this.monkeyTreePos.set(this.homePos.x - this.monkeyTrunkOffset, 0, this.homePos.z);
        this.monkeyTarget.copy(this.homePos);
        this.monkeyTimer = 0.95;
        this.cdTimer = 2.0 + Math.random() * 1.2;
      } else {
        run.normalize();
        this.pos.addScaledVector(run, Math.min(d, dt * 10));
        this.yaw = Math.atan2(run.x, run.z);
        actualSpeed = 10;
      }
    } else if (this.monkeyMode === 'evade') {
      this.monkeyTimer = Math.max(0, this.monkeyTimer - dt);
      const t = 1 - this.monkeyTimer / 0.62;
      this.pos.lerpVectors(this.monkeyStart, this.monkeyTarget, t);
      this.pos.y += Math.sin(t * Math.PI) * 2.0;
      actualSpeed = 14;
      if (this.monkeyTimer <= 0) {
        this.pos.copy(this.monkeyTarget);
        this.homePos.copy(this.monkeyTarget);
        this.monkeyTrunkOffset = this.monkeyTargetTrunkOffset;
        this.monkeyTreePos.set(this.monkeyTarget.x - this.monkeyTrunkOffset, 0, this.monkeyTarget.z);
        this.monkeyMode = 'perch';
        this.monkeyTimer = 2.0 + Math.random() * 2.5;
      }
    }

    const face = hDist > 0.1 ? Math.atan2(toPlayer.x, toPlayer.z) : this.yaw;
    const attachedToTrunk = this.monkeyMode === 'perch' || this.monkeyMode === 'climb_down' || this.monkeyMode === 'climb_up';
    if (attachedToTrunk) {
      const toTrunkX = this.monkeyTreePos.x - this.pos.x;
      const toTrunkZ = this.monkeyTreePos.z - this.pos.z;
      this.turnToward(Math.atan2(toTrunkX, toTrunkZ), 10, dt);
    } else if (this.monkeyMode === 'pounce' || this.monkeyMode === 'evade') {
      this.turnToward(face, 8, dt);
    }
    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.order = 'YXZ';
    this.rig.body.rotation.y = this.yaw;
    const climbing = attachedToTrunk || (this.monkeyMode === 'evade' && this.pos.y > 1.5);
    this.stridePhase += actualSpeed * 2.4 * dt;
    const floorY = ctx.physics.getFloorHeight(this.pos.x, 0.5, this.pos.z, 0.3);
    this.applyRigAnim(ctx, actualSpeed / Math.max(1, this.speed), 0, 0, floorY - this.pos.y);
    // applyRigAnim writes its generic pitch, so set the monkey's upright trunk-cling pose afterwards.
    this.rig.body.rotation.x = climbing ? -Math.PI * 0.5 : 0;
    if (this.rig.head && climbing) this.rig.head.rotation.x = Math.PI * 0.5;
  }

  protected performAttack(ctx: CombatContext, toPlayer: THREE.Vector3, hDist: number): void {
    const origin = this.getCenter();
    const aim = new THREE.Vector3().subVectors(ctx.playerEye, origin);
    aim.y -= 0.22;
    aim.normalize();

    switch (this.style) {
      case 'melee':
      case 'dash_melee':
      case 'teleport_melee':
        if (hDist <= this.attackRange + 0.9 && Math.abs(toPlayer.y) < 2.6) {
          ctx.damagePlayer(this.damage, { knockDir: aim, knockForce: 4, attacker: this, isMelee: true });
        }
        break;
      case 'melee_aoe':
        ctx.playSfx('punch', 0.9);
        ctx.fx.burst(new THREE.Vector3(this.pos.x + aim.x * 1.4, this.pos.y + 0.3, this.pos.z + aim.z * 1.4), 0xc2a882, 8, 4, 8);
        if (hDist <= this.attackRange + 1.3 && Math.abs(toPlayer.y) < 2.8) {
          ctx.damagePlayer(this.damage, { knockDir: aim, knockForce: 7, attacker: this, isMelee: true });
        }
        break;
      case 'archer':
        ctx.playSfx('crossbow', 0.6);
        ctx.spawnProjectile({
          fromPlayer: false,
          pos: origin,
          vel: aim.multiplyScalar(20),
          damage: this.damage,
          element: 'physical',
          color: 0xf5d08a,
          isBolt: true,
        });
        break;
      case 'poison_spit':
        ctx.playSfx('acid', 0.65);
        ctx.spawnProjectile({
          fromPlayer: false,
          pos: origin,
          vel: aim.multiplyScalar(15),
          damage: this.damage,
          element: 'acid',
          color: 0x80ff22,
          poisonSec: 3.5,
        });
        break;
      case 'fan3':
        ctx.playSfx('crossbow', 0.75);
        for (const ang of [-0.18, 0, 0.18]) {
          const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
          ctx.spawnProjectile({
            fromPlayer: false,
            pos: origin,
            vel: d.multiplyScalar(17),
            damage: 10,
            element: 'fire',
            color: 0xff6b2b,
            isBolt: true,
          });
        }
        break;
      case 'scream':
        ctx.playSfx('scream', 0.8);
        ctx.fx.burst(origin, 0xa5f3fc, 16, 7, 0, 1.1);
        if (hDist <= 6.2 && Math.abs(toPlayer.y) < 3.5) {
          ctx.damagePlayer(this.damage, { stunSec: 2.0 });
        }
        break;
      case 'fireball':
        ctx.playSfx('fireball', 0.6);
        ctx.spawnProjectile({
          fromPlayer: false,
          pos: origin,
          vel: aim.multiplyScalar(16),
          damage: this.damage,
          element: 'fire',
          color: 0xff5a14,
          radius: 0.28,
        });
        break;
      case 'bishop':
        ctx.playSfx('portal_shot', 0.55);
        ctx.spawnProjectile({
          fromPlayer: false,
          pos: origin,
          vel: aim.multiplyScalar(15),
          damage: this.damage,
          element: 'dark',
          color: 0x66ff99,
          radius: 0.28,
        });
        break;
      case 'ice_bolt':
        ctx.playSfx('ice', 0.65);
        ctx.spawnProjectile({
          fromPlayer: false,
          pos: origin,
          vel: aim.multiplyScalar(16),
          damage: this.damage,
          element: 'ice',
          color: 0x66e0ff,
          slowSec: 3.0,
        });
        break;
      case 'coconut':
        ctx.playSfx('punch', 0.55);
        ctx.spawnProjectile({
          fromPlayer: false,
          pos: origin,
          vel: aim.multiplyScalar(17),
          damage: this.damage,
          element: 'physical',
          color: 0x80502c,
          radius: 0.42,
        });
        break;
      case 'serpent':
        if (hDist < 3.6) {
          ctx.damagePlayer(12, { poisonSec: 3.0, attacker: this, isMelee: true });
        } else {
          const useFire = Math.random() < 0.6;
          ctx.playSfx(useFire ? 'fireball' : 'acid', 0.65);
          ctx.spawnProjectile({
            fromPlayer: false,
            pos: origin,
            vel: aim.multiplyScalar(16),
            damage: useFire ? 15 : 12,
            element: useFire ? 'fire' : 'acid',
            color: useFire ? 0xff6b1a : 0x7dff42,
            poisonSec: useFire ? 0 : 2.5,
            radius: 0.3,
          });
        }
        break;
    }
  }
}
