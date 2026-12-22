import * as THREE from 'three';
import type {
  AchievementStats,
  ActiveStatusEffects,
  DifficultyId,
  EnemyKind,
  EndingChoice,
  PotionSlot,
  PotionType,
  SaveData,
  StaffAltMode,
  SurfaceType,
  UpgradePartId,
  WeaponId,
  WeaponProgress,
} from './types';
import { createDefaultPotions, createDefaultStats, createDefaultWeapons } from './Save';
import { getDifficultyConfig } from './difficulty';
import { buildWeaponViewmodel, type DarkMatterRigRefs, type FistsRigRefs } from '../assets/procedural/viewmodels';
import { resolveWeaponSpec, WEAPON_ORDER } from '../weapons';

const ALL_UPGRADE_PARTS: UpgradePartId[] = [
  'magic_crystal',
  'unstable_crystal',
  'crossbow_mag',
  'crossbow_mech',
  'acid_tip',
  'flurry_barrel',
  'ether_crystal',
  'rune_stone',
  'spark_wand',
  'lightning_wand',
  'storm_staff',
  'leather_gloves',
];

export class Player {
  public pos = new THREE.Vector3(0, 0.1, 10);
  public vel = new THREE.Vector3();
  public yaw = 0;
  public pitch = 0;
  public readonly radius = 0.52;
  public readonly height = 1.75;
  public readonly eyeHeight = 1.56;

  public hp = 100;
  public maxHp = 100;
  public mana = 100;
  public maxMana = 100;
  public manaFlasks = 0;
  public healthRegenDelay = 0;
  public grounded = false;
  public coyoteTimer = 0;
  public surface: SurfaceType = 'stone';
  public difficulty: DifficultyId = 'normal';

  public pages = new Set<number>();
  public weapons: Record<WeaponId, WeaponProgress> = createDefaultWeapons();
  public activeWeapon: WeaponId = 'fists';
  public parts = new Set<UpgradePartId>();
  public potions: PotionSlot[] = createDefaultPotions();
  public stats: AchievementStats = createDefaultStats();
  public discoveredEnemies = new Set<EnemyKind>();
  public completedEndings = new Set<EndingChoice>();
  public hasAmulet = false;
  public stones = 1;
  public maxUnlockedLevel = 1;

  public fireCooldown = 0;
  public crossbowAmmo = 0;
  public crossbowReserve = 0;
  public readonly crossbowMaxReserve = 90;
  public staffAltMode: StaffAltMode = 'tornado';
  public reloadTimer = 0;
  public recoil = 0;
  public attackAnimTimer = 0;
  public attackAnimDuration = 0.3;
  public attackAnimAlt = false;
  public punchSide: -1 | 1 = 1;
  public punchCombo = 0; // 0 = jab, 1 = cross, 2 = uppercut finisher
  private comboResetTimer = 0;
  private blockBlend = 0;
  public camRoll = 0;
  public camPitchKick = 0;
  public bobPhase = 0;
  public damageFlash = 0;
  public healFlash = 0;
  public sandstormCooldown = 0;
  private dotTick = 0;

  public statuses: ActiveStatusEffects = {
    poison: 0,
    burn: 0,
    slow: 0,
    stun: 0,
    speed: 0,
    invisibility: 0,
    sandstorm: 0,
    fireImbue: 0,
    blocking: false,
  };

  public vmRoot = new THREE.Group();
  private vmKey = '';
  private fistsRig: FistsRigRefs | null = null;
  private darkMatterRig: DarkMatterRigRefs | null = null;

  public resetForNewGame(difficulty: DifficultyId = this.difficulty): void {
    this.difficulty = difficulty;
    this.hp = 100;
    this.maxHp = 100;
    this.mana = 100;
    this.maxMana = 100;
    this.manaFlasks = 0;
    this.healthRegenDelay = 0;
    this.pages.clear();
    this.weapons = createDefaultWeapons();
    this.activeWeapon = 'staff';
    this.parts.clear();
    this.potions = createDefaultPotions();
    this.stats = createDefaultStats();
    this.hasAmulet = false;
    this.stones = 1;
    this.crossbowAmmo = 0;
    this.crossbowReserve = 0;
    this.staffAltMode = 'tornado';
    this.reloadTimer = 0;
    this.attackAnimTimer = 0;
    this.punchCombo = 0;
    this.blockBlend = 0;
    this.camRoll = 0;
    this.camPitchKick = 0;
    this.clearStatuses();
    if (getDifficultyConfig(difficulty).maxWeapons) {
      this.equipArchmageLoadout();
    }
    this.syncViewmodel(true);
  }

  /** Bonus «Архимаг» loadout: every weapon unlocked and upgraded to its maximum stage */
  public equipArchmageLoadout(): void {
    this.weapons = {
      fists: { unlocked: true, stage: 4 },
      staff: { unlocked: true, stage: 4 },
      slingshot: { unlocked: true, stage: 4 },
      crossbow: { unlocked: true, stage: 4, flurry: true },
      firebook: { unlocked: true, stage: 3 },
      acidwand: { unlocked: true, stage: 3 },
      icesphere: { unlocked: true, stage: 2 },
      portalartifact: { unlocked: true, stage: 3 },
      darkmatter: { unlocked: true, stage: 4 },
    };
    this.parts = new Set(ALL_UPGRADE_PARTS);
    this.maxHp = Math.max(this.maxHp, 125);
    this.hp = this.maxHp;
    this.maxMana = Math.max(this.maxMana, 150);
    this.mana = this.maxMana;
    this.crossbowAmmo = 20;
    this.crossbowReserve = this.crossbowMaxReserve;
    this.activeWeapon = 'staff';
    this.addPotion('health', 2);
    this.addPotion('speed', 1);
    this.addPotion('holywater', 1);
    this.syncViewmodel(true);
  }

  /** Prepares an authentic canonical loadout when jumping straight to any level via Level Select */
  public equipPresetForLevel(levelIndex: number, difficulty: DifficultyId = this.difficulty): void {
    this.resetForNewGame(difficulty);
    // Bonus labyrinth (9) sits off Level 3's crypt, so give mid-game Level 4-equivalent gear (pages 1..3)
    const isBonus = levelIndex === 9;
    const gearTier = isBonus ? 4 : levelIndex;
    if (!isBonus) {
      this.maxUnlockedLevel = Math.max(this.maxUnlockedLevel, levelIndex);
    }
    for (let p = 1; p < Math.min(9, gearTier); p++) this.pages.add(p);
    if (getDifficultyConfig(difficulty).maxWeapons) {
      if (gearTier >= 2) {
        this.hasAmulet = true;
        this.stones = 2;
      }
      this.syncViewmodel(true);
      return;
    }
    levelIndex = gearTier;
    if (levelIndex >= 2) {
      this.hasAmulet = true;
      this.weapons.slingshot = { unlocked: true, stage: 1 };
      this.activeWeapon = 'slingshot';
      this.stones = 2;
      this.addPotion('health', 1);
    }
    if (levelIndex >= 3) {
      this.weapons.fists = { unlocked: true, stage: 2 };
      this.parts.add('leather_gloves');
      this.weapons.staff = { unlocked: true, stage: 2 };
      this.parts.add('spark_wand');
      this.weapons.crossbow = { unlocked: true, stage: 1 };
      this.crossbowReserve = 24;
      this.activeWeapon = 'crossbow';
    }
    if (levelIndex >= 4) {
      this.weapons.slingshot = { unlocked: true, stage: 2 };
      this.parts.add('magic_crystal');
      this.weapons.icesphere = { unlocked: true, stage: 2 };
      this.crossbowReserve = 30;
      this.addPotion('firebomb', 3);
      this.activeWeapon = 'crossbow';
    }
    if (levelIndex >= 5) {
      this.weapons.crossbow = { unlocked: true, stage: 2 };
      this.parts.add('crossbow_mag');
      this.crossbowAmmo = 8;
      this.crossbowReserve = 32;
      this.weapons.fists = { unlocked: true, stage: 3 };
      this.stats.meleeKills = 20;
      this.addPotion('holywater', 2);
    }
    if (levelIndex >= 6) {
      this.weapons.firebook = { unlocked: true, stage: 3 };
      this.weapons.staff = { unlocked: true, stage: 3 };
      this.parts.add('lightning_wand');
      this.parts.add('ether_crystal');
      this.stats.staffKills = 30;
      this.crossbowAmmo = 8;
      this.crossbowReserve = 40;
      this.maxMana = 120;
      this.mana = 120;
      this.activeWeapon = 'staff';
    }
    if (levelIndex >= 7) {
      this.weapons.acidwand = { unlocked: true, stage: 3 };
      this.weapons.crossbow = { unlocked: true, stage: 3 };
      this.parts.add('crossbow_mech');
      this.crossbowAmmo = 20;
      this.crossbowReserve = 45;
      this.activeWeapon = 'crossbow';
      this.addPotion('health', 2);
    }
    if (levelIndex >= 8) {
      this.weapons.staff = { unlocked: true, stage: 4 };
      this.parts.add('storm_staff');
      this.weapons.crossbow = { unlocked: true, stage: 4 };
      this.parts.add('acid_tip');
      this.stats.crossbowKills = 15;
      this.crossbowAmmo = 20;
      this.crossbowReserve = 55;
      this.maxHp = 125;
      this.hp = 125;
      this.maxMana = 130;
      this.mana = 130;
      this.addPotion('health', 3);
      this.addPotion('speed', 2);
      this.addPotion('holywater', 2);
    }
    this.syncViewmodel(true);
  }

  public clearStatuses(): void {
    this.statuses = {
      poison: 0,
      burn: 0,
      slow: 0,
      stun: 0,
      speed: 0,
      invisibility: 0,
      sandstorm: 0,
      fireImbue: 0,
      blocking: false,
    };
  }

  public getPotionSlotLimit(): number {
    return this.pages.has(7) ? 5 : 4;
  }

  public addPotion(type: PotionType, count = 1): boolean {
    const limit = this.getPotionSlotLimit();
    for (let i = 0; i < limit; i++) {
      if (this.potions[i].type === type) {
        if (this.potions[i].count >= 9) continue;
        this.potions[i].count = Math.min(9, this.potions[i].count + count);
        return true;
      }
    }
    for (let i = 0; i < limit; i++) {
      if (!this.potions[i].type || this.potions[i].count <= 0) {
        this.potions[i] = { type, count: Math.min(9, count) };
        return true;
      }
    }
    return false;
  }

  public getCrossbowMaxAmmo(): number {
    const st = this.weapons.crossbow.stage;
    return st >= 3 ? 20 : st === 2 ? 8 : 1;
  }

  public getTotalBolts(): number {
    return this.weapons.crossbow.stage >= 2
      ? this.crossbowAmmo + this.crossbowReserve
      : this.crossbowReserve;
  }

  public addBolts(amount: number): number {
    if (amount <= 0) return 0;
    let added = 0;
    let rem = amount;
    if (this.weapons.crossbow.stage >= 2 && this.crossbowAmmo === 0 && this.reloadTimer <= 0) {
      const toMag = Math.min(this.getCrossbowMaxAmmo(), rem);
      this.crossbowAmmo += toMag;
      rem -= toMag;
      added += toMag;
    }
    const space = Math.max(0, this.crossbowMaxReserve - this.crossbowReserve);
    const toRes = Math.min(space, rem);
    this.crossbowReserve += toRes;
    added += toRes;
    return added;
  }

  public consumeBolts(cost: number): boolean {
    if (this.getTotalBolts() < cost) return false;
    if (this.weapons.crossbow.stage < 2) {
      this.crossbowReserve -= cost;
      return true;
    }
    if (this.crossbowAmmo >= cost) {
      this.crossbowAmmo -= cost;
    } else {
      const fromRes = cost - this.crossbowAmmo;
      this.crossbowAmmo = 0;
      this.crossbowReserve = Math.max(0, this.crossbowReserve - fromRes);
    }
    return true;
  }

  public finishReload(): void {
    if (this.weapons.crossbow.stage < 2) return;
    const need = Math.max(0, this.getCrossbowMaxAmmo() - this.crossbowAmmo);
    const take = Math.min(need, this.crossbowReserve);
    this.crossbowAmmo += take;
    this.crossbowReserve -= take;
  }

  public getEyePos(): THREE.Vector3 {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
  }

  public getForward(): THREE.Vector3 {
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp).normalize();
  }

  public selectWeapon(id: WeaponId): boolean {
    if (!this.weapons[id].unlocked) return false;
    if (this.activeWeapon === id) return true;
    this.activeWeapon = id;
    this.reloadTimer = 0;
    this.attackAnimTimer = 0;
    this.blockBlend = 0;
    this.syncViewmodel();
    return true;
  }

  public cycleWeapon(delta: number): void {
    const unlocked = WEAPON_ORDER.filter((id) => this.weapons[id].unlocked);
    if (unlocked.length <= 1) return;
    const idx = unlocked.indexOf(this.activeWeapon);
    const next = (idx + delta + unlocked.length) % unlocked.length;
    this.selectWeapon(unlocked[next]);
  }

  public canBlock(): boolean {
    const spec = resolveWeaponSpec(this.activeWeapon, this.weapons[this.activeWeapon], this.mana, false, this.staffAltMode);
    return Boolean(spec.canBlock);
  }

  public getBlockReduction(): number {
    const spec = resolveWeaponSpec(this.activeWeapon, this.weapons[this.activeWeapon], this.mana, false, this.staffAltMode);
    return spec.blockReduction ?? 0.65;
  }

  /** Starts punch/swing/cast animation and returns the active fist combo step (0, 1, or 2 = uppercut finisher) */
  public triggerAttackAnim(altMode: boolean, cooldown: number): number {
    this.recoil = 1.0;
    this.attackAnimAlt = altMode;
    this.attackAnimDuration = altMode
      ? Math.min(0.46, Math.max(0.32, cooldown * 0.72))
      : Math.min(0.34, Math.max(0.26, cooldown * 0.96));
    this.attackAnimTimer = this.attackAnimDuration;

    if (this.activeWeapon === 'fists') {
      if (altMode) {
        this.camPitchKick = -0.04;
        this.camRoll = 0;
        this.comboResetTimer = 0;
        return -1;
      }
      if (this.comboResetTimer <= 0) {
        this.punchCombo = 0;
        this.punchSide = -1; // lead left jab
      } else {
        this.punchCombo = (this.punchCombo + 1) % 3;
        this.punchSide = this.punchCombo === 0 ? -1 : 1; // left jab -> right cross -> right/left uppercut
        if (this.punchCombo === 2) this.punchSide = -1;
      }
      this.comboResetTimer = 1.05;
      this.camRoll = -this.punchSide * (this.punchCombo === 2 ? 0.036 : 0.026);
      this.camPitchKick = this.punchCombo === 2 ? 0.036 : 0.012;
      return this.punchCombo;
    }
    return 0;
  }

  public syncViewmodel(force = false): void {
    const prog = this.weapons[this.activeWeapon];
    const key = `${this.activeWeapon}_${prog.stage}`;
    if (!force && key === this.vmKey) return;
    this.vmKey = key;
    while (this.vmRoot.children.length > 0) {
      this.vmRoot.remove(this.vmRoot.children[0]);
    }
    const vm = buildWeaponViewmodel(this.activeWeapon, prog.stage);
    this.fistsRig = (vm.userData.fistsRig as FistsRigRefs | undefined) ?? null;
    this.darkMatterRig = (vm.userData.darkMatterRig as DarkMatterRigRefs | undefined) ?? null;
    this.vmRoot.add(vm);
  }

  public updateTimers(dt: number, onDot: (dmg: number) => void): void {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.healFlash > 0) this.healFlash = Math.max(0, this.healFlash - dt * 2.2);
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 5.5);
    if (this.attackAnimTimer > 0) this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
    if (this.comboResetTimer > 0) this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    this.camRoll *= Math.max(0, 1 - dt * 11);
    this.camPitchKick *= Math.max(0, 1 - dt * 11);
    if (this.sandstormCooldown > 0) this.sandstormCooldown = Math.max(0, this.sandstormCooldown - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this.finishReload();
      }
    }

    // Slow passive mana regeneration so collecting mana flasks stays essential (while avoiding puzzle soft-locks)
    const regenRate = getDifficultyConfig(this.difficulty).manaRegen;
    this.mana = Math.min(this.maxMana, this.mana + regenRate * dt);

    const s = this.statuses;
    this.healthRegenDelay = Math.max(0, this.healthRegenDelay - dt);
    const resting = this.grounded && Math.hypot(this.vel.x, this.vel.z) < 0.28;
    if (
      this.healthRegenDelay <= 0 && resting && this.hp < this.maxHp &&
      s.poison <= 0 && s.burn <= 0 && s.stun <= 0 && this.surface !== 'poison' && this.surface !== 'lava'
    ) {
      const before = Math.floor(this.hp);
      this.hp = Math.min(this.maxHp, this.hp + 0.5 * dt); // slow recovery: 1 HP every 2 seconds at rest
      if (Math.floor(this.hp) > before) this.healFlash = Math.max(this.healFlash, 0.12);
    }
    s.poison = Math.max(0, s.poison - dt);
    s.burn = Math.max(0, s.burn - dt);
    s.slow = Math.max(0, s.slow - dt);
    s.stun = Math.max(0, s.stun - dt);
    s.speed = Math.max(0, s.speed - dt);
    s.invisibility = Math.max(0, s.invisibility - dt);
    s.sandstorm = Math.max(0, s.sandstorm - dt);
    s.fireImbue = Math.max(0, s.fireImbue - dt);

    // Surface & status DOT/HOT
    this.dotTick -= dt;
    if (this.dotTick <= 0) {
      this.dotTick = 0.5;
      let dmg = 0;
      if (s.poison > 0) dmg += 2.5; // 5/sec
      if (s.burn > 0) dmg += 2.5;   // 5/sec
      if (this.grounded && this.surface === 'poison') dmg += 2.5; // 5/sec
      if (this.grounded && this.surface === 'lava') dmg += 6.0;   // 12/sec
      if (dmg > 0) onDot(dmg);
      if (this.grounded && this.surface === 'heal' && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 2.5); // +5 HP/sec
        this.healFlash = 0.22;
      }
    }
  }

  public updateViewmodel(dt: number, speed: number, time: number): void {
    const moving = this.grounded && speed > 0.6;
    if (moving) this.bobPhase += dt * Math.min(13, speed * 1.45);
    const bobX = moving ? Math.cos(this.bobPhase * 0.5) * 0.022 : Math.sin(time * 1.6) * 0.004;
    const bobY = moving ? Math.abs(Math.sin(this.bobPhase * 0.5)) * 0.026 : Math.cos(time * 2.2) * 0.006;

    if (this.activeWeapon === 'fists' && this.fistsRig) {
      this.animateFists(this.fistsRig, dt, bobX, bobY, moving, time);
      return;
    }

    if (this.activeWeapon === 'darkmatter' && this.darkMatterRig) {
      const dm = this.darkMatterRig;
      const spinBoost = 1 + this.recoil * (this.attackAnimAlt ? 5.0 : 2.8);
      dm.diskA.rotation.z += dt * 3.8 * spinBoost;
      dm.diskB.rotation.x += dt * 2.9 * spinBoost;
      dm.diskB.rotation.y -= dt * 3.4 * spinBoost;
      dm.shards.rotation.y += dt * 2.2 * spinBoost;
      dm.shards.rotation.z = Math.sin(time * 2.4) * 0.25;
      const pulse = 1 + Math.sin(time * 6.5) * 0.08 + this.recoil * (this.attackAnimAlt ? 0.45 : 0.22);
      dm.core.scale.setScalar(pulse);
      dm.claws.rotation.y = Math.sin(time * 1.6) * 0.08;
      const thrust = this.attackAnimAlt ? Math.sin(this.recoil * Math.PI) * 0.16 : 0;
      this.vmRoot.position.set(bobX - thrust * 0.4, -bobY + this.recoil * 0.05, this.attackAnimAlt ? -thrust : this.recoil * 0.09);
      this.vmRoot.rotation.set(this.attackAnimAlt ? -this.recoil * 0.35 : this.recoil * 0.22, thrust * 0.5, 0);
      return;
    }

    const reloadDip = this.reloadTimer > 0 ? -0.18 : 0;
    const isStaffMelee = this.activeWeapon === 'staff' && this.weapons.staff.stage === 1;
    if (isStaffMelee) {
      const sw = Math.sin(this.recoil * Math.PI);
      this.vmRoot.position.set(bobX - sw * 0.26, -bobY + sw * 0.06, -sw * 0.22);
      this.vmRoot.rotation.set(-sw * 0.72, sw * 0.68, sw * 0.42);
      return;
    }

    this.vmRoot.position.set(bobX, -bobY + reloadDip + this.recoil * 0.04, this.recoil * 0.12);
    this.vmRoot.rotation.set(this.recoil * 0.28, 0, this.reloadTimer > 0 ? 0.35 : 0);
  }

  private animateFists(rig: FistsRigRefs, dt: number, bobX: number, bobY: number, moving: boolean, time: number): void {
    this.vmRoot.position.set(bobX * 0.5, -bobY * 0.4, 0);
    this.vmRoot.rotation.set(0, 0, 0);

    const active = this.attackAnimTimer > 0;
    const u = active ? 1 - this.attackAnimTimer / Math.max(0.01, this.attackAnimDuration) : 1;
    const wantBlock = this.statuses.blocking && (!active || (this.attackAnimAlt && u > 0.52));
    this.blockBlend += ((wantBlock ? 1 : 0) - this.blockBlend) * Math.min(1, dt * 14);

    // Base boxer guard with subtle alternating bounce
    const idleL = Math.sin(time * 2.8) * 0.012 + (moving ? Math.sin(this.bobPhase * 0.5) * 0.024 : 0);
    const idleR = Math.sin(time * 2.8 + 1.4) * 0.012 - (moving ? Math.sin(this.bobPhase * 0.5) * 0.024 : 0);

    const poseHand = (hand: THREE.Group, sx: -1 | 1, idleY: number) => {
      const gx = sx * 0.29;
      const gy = -0.19 + idleY;
      const gz = -0.43;
      const grx = 0.16;
      const gry = -sx * 0.22;
      const grz = -sx * 0.16;

      // Crossed defensive guard (RMB hold)
      const bx = sx * 0.135;
      const by = -0.075;
      const bz = -0.37;
      const brx = 0.62;
      const bry = -sx * 0.32;
      const brz = sx * 0.52;

      const b = this.blockBlend;
      hand.position.set(
        THREE.MathUtils.lerp(gx, bx, b),
        THREE.MathUtils.lerp(gy, by, b),
        THREE.MathUtils.lerp(gz, bz, b)
      );
      hand.rotation.set(
        THREE.MathUtils.lerp(grx, brx, b),
        THREE.MathUtils.lerp(gry, bry, b),
        THREE.MathUtils.lerp(grz, brz, b)
      );
      hand.scale.setScalar(1);
    };

    poseHand(rig.leftHand, -1, idleL);
    poseHand(rig.rightHand, 1, idleR);

    let leftTrailOp = 0;
    let rightTrailOp = 0;
    let flameBoost = 1 + this.blockBlend * 0.45;

    if (active && this.attackAnimAlt) {
      // Dramatic two-handed flame-wave slam: raise & coil back, then blast both gauntlets forward-down!
      let wind = 0;
      let thrust = 0;
      if (u < 0.2) {
        wind = Math.sin((u / 0.2) * Math.PI * 0.5);
      } else if (u < 0.46) {
        const t = (u - 0.2) / 0.26;
        wind = 1 - t;
        thrust = 1 - Math.pow(1 - t, 3);
      } else {
        const t = (u - 0.46) / 0.54;
        thrust = Math.pow(1 - t, 2);
      }
      for (const [hand, sx] of [[rig.leftHand, -1], [rig.rightHand, 1]] as const) {
        hand.position.x += sx * (-0.06 * wind - 0.14 * thrust);
        hand.position.y += 0.16 * wind + 0.1 * thrust;
        hand.position.z += 0.13 * wind - 0.26 * thrust;
        hand.rotation.x += 0.55 * wind - 0.68 * thrust;
        hand.rotation.y += -sx * (0.15 * wind + 0.22 * thrust);
        hand.rotation.z += sx * (0.3 * wind - 0.55 * thrust);
        hand.scale.setScalar(1 + thrust * 0.22);
      }
      const tr = u >= 0.18 && u <= 0.6 ? Math.sin(((u - 0.18) / 0.42) * Math.PI) * 0.92 : 0;
      leftTrailOp = tr;
      rightTrailOp = tr;
      flameBoost = 1.6 + thrust * 1.35 + wind * 0.8;
    } else if (active) {
      // 3-hit alternating combo: left jab -> right cross -> rising uppercut!
      let wind = 0;
      let snap = 0;
      if (u < 0.14) {
        wind = u / 0.14;
      } else if (u < 0.4) {
        const t = (u - 0.14) / 0.26;
        wind = 1 - t;
        snap = 1 - Math.pow(1 - t, 3);
      } else {
        const t = (u - 0.4) / 0.6;
        snap = Math.pow(1 - t, 2.1);
      }

      const sx = this.punchSide;
      const striker = sx === -1 ? rig.leftHand : rig.rightHand;
      const offHand = sx === -1 ? rig.rightHand : rig.leftHand;
      const isUppercut = this.punchCombo === 2;
      const isCross = this.punchCombo === 1;

      if (isUppercut) {
        // Sweep down-outward then explode upward right through the crosshair!
        striker.position.x += sx * 0.08 * wind - sx * 0.28 * snap;
        striker.position.y += -0.18 * wind + 0.3 * snap;
        striker.position.z += 0.12 * wind - 0.25 * snap;
        striker.rotation.x += -0.35 * wind + 0.72 * snap;
        striker.rotation.y += -sx * 0.3 * snap;
        striker.rotation.z += sx * 0.85 * snap;
        striker.scale.setScalar(1 + snap * 0.3);
      } else {
        // Fast jab / heavy corkscrew cross lunging straight to center-screen
        const reachX = isCross ? 0.33 : 0.28;
        const reachZ = isCross ? 0.28 : 0.25;
        striker.position.x += sx * 0.07 * wind - sx * reachX * snap;
        striker.position.y += -0.04 * wind + 0.19 * snap;
        striker.position.z += 0.11 * wind - reachZ * snap;
        striker.rotation.x += 0.2 * wind - 0.34 * snap;
        striker.rotation.y += -sx * (isCross ? 0.52 : 0.36) * snap;
        striker.rotation.z += -sx * (isCross ? 1.15 : 0.85) * snap; // corkscrew fist twist!
        striker.scale.setScalar(1 + snap * (isCross ? 0.28 : 0.22));
      }

      // Off-hand pulls back tightly for crisp shoulder-rotation readability
      offHand.position.x += sx * 0.04 * snap;
      offHand.position.y -= 0.045 * snap;
      offHand.position.z += 0.12 * snap;
      offHand.rotation.x += 0.25 * snap;

      const tr = u >= 0.12 && u <= 0.54 ? Math.sin(((u - 0.12) / 0.42) * Math.PI) * 0.85 : 0;
      if (sx === -1) leftTrailOp = tr;
      else rightTrailOp = tr;
      flameBoost = 1.2 + snap * (isUppercut ? 1.25 : 0.85);
    }

    // Update punch trails
    rig.leftTrail.visible = leftTrailOp > 0.02;
    (rig.leftTrail.material as THREE.MeshBasicMaterial).opacity = leftTrailOp;
    rig.rightTrail.visible = rightTrailOp > 0.02;
    (rig.rightTrail.material as THREE.MeshBasicMaterial).opacity = rightTrailOp;

    // Flicker gauntlet flames
    if (rig.leftFlame) {
      const fl = (0.82 + Math.sin(time * 17) * 0.24) * flameBoost;
      rig.leftFlame.scale.set(0.9 + Math.cos(time * 13) * 0.14, fl, 0.9 + Math.sin(time * 15) * 0.14);
      rig.leftFlame.rotation.y += dt * 7;
    }
    if (rig.rightFlame) {
      const fr = (0.82 + Math.sin(time * 17 + 2.1) * 0.24) * flameBoost;
      rig.rightFlame.scale.set(0.9 + Math.sin(time * 14) * 0.14, fr, 0.9 + Math.cos(time * 16) * 0.14);
      rig.rightFlame.rotation.y -= dt * 7;
    }

    // Glowing fiery ward when blocking
    if (rig.blockWard) {
      rig.blockWard.visible = this.blockBlend > 0.08;
      if (rig.blockWard.visible) {
        const pulse = 0.94 + Math.sin(time * 10) * 0.06;
        rig.blockWard.scale.setScalar(this.blockBlend * pulse);
        rig.blockWard.rotation.z += dt * 0.85;
      }
    }
  }

  public toSaveData(levelIndex: number): SaveData {
    return {
      version: 1,
      timestamp: Date.now(),
      levelIndex,
      maxUnlockedLevel: levelIndex <= 8 ? Math.max(this.maxUnlockedLevel, levelIndex) : this.maxUnlockedLevel,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      mana: Math.round(this.mana),
      maxMana: this.maxMana,
      manaFlasks: this.manaFlasks,
      pages: Array.from(this.pages).sort((a, b) => a - b),
      weapons: JSON.parse(JSON.stringify(this.weapons)),
      activeWeapon: this.activeWeapon,
      parts: Array.from(this.parts),
      potions: JSON.parse(JSON.stringify(this.potions)),
      stats: { ...this.stats },
      discoveredEnemies: Array.from(this.discoveredEnemies),
      hasAmulet: this.hasAmulet,
      stones: this.stones,
      crossbowAmmo: this.crossbowAmmo,
      crossbowReserve: this.crossbowReserve,
      staffAltMode: this.staffAltMode,
      difficulty: this.difficulty,
      completedEndings: Array.from(this.completedEndings),
    };
  }

  public fromSaveData(d: SaveData): void {
    this.difficulty = getDifficultyConfig(d.difficulty).id;
    this.hp = Math.max(25, Math.min(d.maxHp || 100, d.hp || 100));
    this.maxHp = d.maxHp || 100;
    this.mana = Math.min(d.maxMana || 100, d.mana ?? 100);
    this.maxMana = d.maxMana || 100;
    this.manaFlasks = Math.max(0, Math.min(9, d.manaFlasks ?? 0));
    this.pages = new Set(d.pages ?? []);
    this.weapons = { ...createDefaultWeapons(), ...(d.weapons ?? {}) };
    this.activeWeapon = d.activeWeapon && this.weapons[d.activeWeapon]?.unlocked ? d.activeWeapon : 'fists';
    this.parts = new Set(d.parts ?? []);
    this.potions = d.potions?.length === 5 ? d.potions : createDefaultPotions();
    this.stats = { ...createDefaultStats(), ...(d.stats ?? {}) };
    this.discoveredEnemies = new Set(d.discoveredEnemies ?? []);
    this.completedEndings = new Set(d.completedEndings ?? []);
    this.hasAmulet = Boolean(d.hasAmulet);
    this.stones = d.stones ?? 1;
    this.maxUnlockedLevel = d.maxUnlockedLevel || d.levelIndex || 1;
    this.staffAltMode = d.staffAltMode ?? 'tornado';
    if (typeof d.crossbowReserve === 'number') {
      this.crossbowReserve = Math.max(0, Math.min(this.crossbowMaxReserve, d.crossbowReserve));
      this.crossbowAmmo = Math.max(0, Math.min(this.getCrossbowMaxAmmo(), d.crossbowAmmo ?? 0));
    } else if (this.weapons.crossbow.unlocked) {
      this.crossbowAmmo = this.weapons.crossbow.stage >= 2 ? this.getCrossbowMaxAmmo() : 0;
      this.crossbowReserve = 24;
    } else {
      this.crossbowAmmo = 0;
      this.crossbowReserve = 0;
    }
    this.attackAnimTimer = 0;
    this.blockBlend = 0;
    this.clearStatuses();
    this.syncViewmodel(true);
  }
}
