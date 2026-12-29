import * as THREE from 'three';
import type {
  BossHudInfo,
  BossKind,
  DifficultyId,
  ElementType,
  EndingChoice,
  EnemyKind,
  FloatingDamage,
  GameMode,
  GameSettings,
  HudBanner,
  HudSnapshot,
  MetaProgress,
  PotionType,
  SavedReturnLevel,
  WeaponId,
} from './types';
import { BONUS_LEVEL_INDEX, JURASSIC_LEVEL_INDEX, YETI_LEVEL_INDEX, ELEMENT_LABELS, getLevelMeta, LEVELS_META, PART_TEXT, PORTAL_UNSTABLE_MSG, POTION_TEXT, WEAPON_TEXT } from '../i18n/ru';
import { GameRenderer } from './Renderer';
import { textures } from '../assets/procedural/textures';
import { PhysicsWorld } from './Physics';
import { InputManager } from './Input';
import { SoundEngine, type SfxKind } from './Audio';
import { Player } from './Player';
import { hasAnySave, loadGame, loadMetaProgress, loadSettings, recordArchmageClear, recordBonusLevelUnlocked, recordJurassicRealmUnlocked, recordGameCompletion, saveGame, saveSettings } from './Save';
import { findSafeSpawnNear, getDifficultyConfig, PORTAL_AMBUSHES } from './difficulty';
import { buildLevel, type BuiltLevel } from '../levels';
import { FxManager, Projectile, type ProjectileInit } from '../entities/Projectile';
import { Pickup, type PickupInit } from '../entities/Pickup';
import { Portal } from '../entities/Portal';
import type { PuzzleNode } from '../entities/Lever';
import type { CombatContext, DamageInfo, Enemy } from '../entities/Enemy';
import { createEnemy, ENEMY_ARCHETYPES } from '../entities/enemies';
import { evaluateWeaponUpgrades, hasWeaponAltAttack, resolveWeaponSpec, WEAPON_ORDER } from '../weapons';
import { CHARGE_HOLD_SEC, getArchmageSuper } from '../weapons/archmageSupers';

interface PortalDrop {
  root: THREE.Group;
  velocity: number;
  age: number;
  impactRadius: number;
  damage: number;
  landed: boolean;
}

interface WorldFloat {
  id: number;
  pos: THREE.Vector3;
  text: string;
  color: string;
  life: number;
}

interface MagicRingEffect {
  mesh: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  life: number;
  duration: number;
  endScale: number;
}

export class Game {
  public renderer: GameRenderer;
  public physics = new PhysicsWorld();
  public input = new InputManager();
  public audio = new SoundEngine();
  public player = new Player();
  public fx: FxManager;
  public settings: GameSettings;

  public mode: GameMode = 'menu';
  public levelIndex = 1;
  private level: BuiltLevel | null = null;
  private projectiles: Projectile[] = [];
  private projGroup = new THREE.Group();
  private seals = new Set<string>();
  private allLeversFired = false;
  private triggeredMidAmbushes = new Set<number>();
  private portalOpenAmbushFired = false;
  private zoneName = '';
  private subObjective = '';
  private banner: HudBanner | null = null;
  private bannerTimer = 0;
  private bannerPriority = 0;
  private bannerSeq = 1;
  private meta: MetaProgress = { archmageUnlocked: false, bonusLevelUnlocked: false, jurassicUnlocked: false, archmageClears: 0, completedEndings: [], completedDifficulties: [] };
  private newlyUnlockedArchmage = false;
  private returnFromBonus: SavedReturnLevel | null = null;
  private hitMarker: HudSnapshot['hitMarker'] = 'none';
  private hitMarkerTimer = 0;
  private interactPrompt: string | null = null;
  private interactAction: (() => void) | null = null;
  private endingChoice: EndingChoice | null = null;
  private floats: WorldFloat[] = [];
  private floatSeq = 1;
  private time = 0;
  private lastTs = 0;
  private rafId = 0;
  private hudTimer = 0;
  private disposed = false;
  private audioActivated = false;
  private onHud: (snap: HudSnapshot) => void;
  private runtimeError: string | undefined;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private savedLevelSnapshot: ReturnType<Player['toSaveData']> | null = null;
  private countedKills = new Set<string>();
  private portalDrops: PortalDrop[] = [];
  private magicRings: MagicRingEffect[] = [];
  private pendingSpellTimers = new Set<number>();
  private chargeElapsed = 0;
  private chargeFired = false;

  constructor(canvas: HTMLCanvasElement, onHud: (snap: HudSnapshot) => void) {
    this.onHud = onHud;
    this.settings = loadSettings();
    this.renderer = new GameRenderer(canvas, this.settings.fov, this.settings.bloom);
    this.audio.setVolume(this.settings.volume, this.settings.muted, this.settings.musicVolume);
    this.fx = new FxManager(this.renderer.scene);
    this.renderer.scene.add(this.projGroup);
    this.renderer.vmScene.add(this.player.vmRoot);

    this.input.attach(canvas, () => {
      this.emitHud();
    });

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleGlobalKey);

    // Load persistent meta progress (e.g. unlocked «Архимаг» difficulty) & existing save
    this.meta = loadMetaProgress();
    const existing = loadGame('auto') ?? loadGame('manual');
    if (existing) {
      this.player.maxUnlockedLevel = existing.maxUnlockedLevel || 1;
      const savedDiff = getDifficultyConfig(existing.difficulty).id;
      if (savedDiff !== 'archmage' || this.meta.archmageUnlocked) {
        this.player.difficulty = savedDiff;
      }
    }
    this.loadLevel(1, false, true);
    this.player.syncViewmodel(true);

    // Initialize Rapier3D WASM asynchronously (zero startup stall)
    this.physics.initRapier().then(() => {
      if (!this.disposed) this.emitHud();
    });

    this.emitHud();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public enableAudio(): void {
    this.audioActivated = true;
    this.audio.unlock();
    this.updateMusicScene();
  }

  private updateMusicScene(): void {
    if (!this.audioActivated) return;
    if (this.mode === 'menu') {
      this.audio.setMusicScene('menu');
    } else if (this.mode === 'playing') {
      const bossActive = this.level?.enemies.some((enemy) => enemy.isBoss && enemy.active && !enemy.dead) ?? false;
      this.audio.setMusicScene(bossActive ? 'boss' : 'combat');
    } else {
      this.audio.setMusicScene('paused');
    }
  }

  private handleResize = (): void => {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  };

  private handleGlobalKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      if (this.mode === 'playing') this.setMode('paused');
      else if (this.mode === 'paused' || this.mode === 'book' || this.mode === 'altar') this.resume();
    } else if (e.code === 'KeyB' || e.code === 'Tab') {
      if (this.mode === 'playing') {
        e.preventDefault();
        this.setMode('book');
      } else if (this.mode === 'book') {
        e.preventDefault();
        this.resume();
      }
    } else if (e.code === 'KeyM' && this.mode === 'playing') {
      this.updateSettings({ showMinimap: !this.settings.showMinimap });
    } else if (e.code === 'KeyC' && this.mode === 'playing' && !e.repeat) {
      this.useManaFlask();
    }
  };

  public setMode(next: GameMode): void {
    this.mode = next;
    this.updateMusicScene();
    const playing = next === 'playing';
    this.input.setActive(playing);
    if (!playing) this.input.exitLock();
    this.emitHud();
  }

  public setDifficulty(id: DifficultyId): void {
    if (id === 'archmage' && !this.meta.archmageUnlocked) return;
    this.player.difficulty = getDifficultyConfig(id).id;
    this.emitHud();
  }

  private resolveAllowedDifficulty(id?: DifficultyId): DifficultyId {
    const chosen = getDifficultyConfig(id ?? this.player.difficulty).id;
    if (chosen === 'archmage' && !this.meta.archmageUnlocked) return 'normal';
    return chosen;
  }

  public startNewGame(difficulty?: DifficultyId): void {
    this.enableAudio();
    const diff = this.resolveAllowedDifficulty(difficulty);
    const cfg = getDifficultyConfig(diff);
    this.player.resetForNewGame(diff);
    this.returnFromBonus = null;
    this.endingChoice = null;
    this.newlyUnlockedArchmage = false;
    this.loadLevel(1, true);
    this.setMode('playing');
    this.input.requestLock();
    if (diff === 'archmage') {
      this.showBanner('Режим «Архимаг»! Всё оружие на максимуме, монстров вдвое больше!', 'gold', 5.5, 2);
    } else {
      this.showBanner(`Уровень 1: «Пробуждение» (${cfg.name}). Возьмите амулет и рогатку на поляне!`, 'gold', 5);
    }
  }

  public continueGame(slot: 'auto' | 'manual' = 'auto'): void {
    this.enableAudio();
    const data = loadGame(slot) ?? loadGame(slot === 'auto' ? 'manual' : 'auto');
    if (!data) {
      this.startNewGame();
      return;
    }
    this.player.fromSaveData(data);
    this.returnFromBonus = data.returnFromBonus ?? null;
    this.endingChoice = null;
    this.newlyUnlockedArchmage = false;
    this.loadLevel(data.levelIndex, false);
    this.setMode('playing');
    this.input.requestLock();
    const cfg = getDifficultyConfig(this.player.difficulty);
    const meta = getLevelMeta(data.levelIndex);
    const label = meta.isBonus ? 'Бонусный уровень' : `Уровень ${data.levelIndex}`;
    this.showBanner(`Загружено: ${label} — «${meta.name}» (${cfg.name})`, 'info', 3.5);
  }

  public startLevelSelect(levelIdx: number, difficulty?: DifficultyId): void {
    if (levelIdx === BONUS_LEVEL_INDEX && !this.meta.bonusLevelUnlocked) return;
    if (levelIdx === JURASSIC_LEVEL_INDEX && !this.meta.jurassicUnlocked) return;
    if (levelIdx === YETI_LEVEL_INDEX && this.meta.archmageClears < 1) return;
    this.enableAudio();
    const diff = this.resolveAllowedDifficulty(difficulty);
    const cfg = getDifficultyConfig(diff);
    this.returnFromBonus = levelIdx === JURASSIC_LEVEL_INDEX || levelIdx === YETI_LEVEL_INDEX
      ? {
          levelIndex: 8,
          returnPos: [0, 0, -25.5],
          returnYaw: 0,
          seals: [],
          allLeversFired: false,
          triggeredMidAmbushes: [],
          portalOpenAmbushFired: false,
          openDoors: ['altar_door'],
          activatedPuzzles: [],
          solvedSequences: [],
          collectedPickups: [],
          deadEnemyIndices: [1],
          firedTriggers: ['l8_korax_start'],
        }
      : null;
    this.player.equipPresetForLevel(levelIdx, diff);
    this.endingChoice = null;
    this.newlyUnlockedArchmage = false;
    this.loadLevel(levelIdx, true);
    this.setMode('playing');
    this.input.requestLock();
    const meta = getLevelMeta(levelIdx);
    const label = meta.isBonus ? 'Бонус' : `Уровень ${meta.index}`;
    this.showBanner(`${label}: «${meta.name}» · ${cfg.name}`, 'gold', 4.5);
  }

  public restartLevel(): void {
    this.enableAudio();
    if (this.savedLevelSnapshot) {
      const deaths = this.player.stats.deaths;
      this.player.fromSaveData(this.savedLevelSnapshot);
      this.returnFromBonus = this.savedLevelSnapshot.returnFromBonus ?? null;
      this.player.stats.deaths = deaths;
      this.player.hp = this.player.maxHp;
      this.player.mana = this.player.maxMana;
    } else {
      this.player.hp = this.player.maxHp;
      this.player.mana = this.player.maxMana;
      this.player.clearStatuses();
    }
    this.loadLevel(this.levelIndex, false);
    this.setMode('playing');
    this.input.requestLock();
  }

  public resume(): void {
    this.enableAudio();
    this.setMode('playing');
    this.input.requestLock();
  }

  public returnToMenu(): void {
    this.newlyUnlockedArchmage = false;
    this.setMode('menu');
    this.loadLevel(1, false, true);
  }

  private buildSaveData(levelIdx = this.levelIndex): ReturnType<Player['toSaveData']> {
    const d = this.player.toSaveData(levelIdx);
    d.returnFromBonus = this.returnFromBonus ? JSON.parse(JSON.stringify(this.returnFromBonus)) : null;
    return d;
  }

  public manualSave(): boolean {
    const data = this.buildSaveData(this.levelIndex);
    const ok = saveGame(data, 'manual');
    saveGame(data, 'auto');
    if (ok) this.showBanner('Игра сохранена!', 'success', 2.5);
    this.emitHud();
    return ok;
  }

  /** Downloads the fully bundled single-file game with this run embedded as its portable save. */
  public exportOfflineHtml(): boolean {
    try {
      const auto = this.buildSaveData(this.levelIndex);
      saveGame(auto, 'auto');
      const bundle = { auto, manual: auto, meta: this.meta, settings: this.settings };
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(bundle))));
      // Build HTML tag boundaries from fragments so this source can itself be inlined into a script.
      const openScript = '<' + 'script>';
      const closeScript = '<' + '/script>';
      const bootstrap = `${openScript}const bytes=Uint8Array.from(atob('${encoded}'),c=>c.charCodeAt(0));window.__BOOK_RETURN_PORTABLE__=JSON.parse(new TextDecoder().decode(bytes));try{const p=window.__BOOK_RETURN_PORTABLE__;localStorage.setItem('book_of_return_save_v1_auto',JSON.stringify(p.auto));localStorage.setItem('book_of_return_save_v1_manual',JSON.stringify(p.manual));localStorage.setItem('book_of_return_meta_v1',JSON.stringify(p.meta));localStorage.setItem('book_of_return_settings_v1',JSON.stringify(p.settings));}catch(e){}${closeScript}`;
      const page = `<!doctype html>\n${document.documentElement.outerHTML}`;
      const closeBody = '<' + '/body>';
      const bodyEnd = page.toLowerCase().lastIndexOf(closeBody);
      const html = bodyEnd >= 0 ? `${page.slice(0, bodyEnd)}${bootstrap}${page.slice(bodyEnd)}` : `${page}${bootstrap}`;
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `BookOfReturn-Offline-Level-${this.levelIndex}.html`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      return true;
    } catch (error) {
      console.error('Offline HTML export failed', error);
      return false;
    }
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    this.audio.setVolume(this.settings.volume, this.settings.muted, this.settings.musicVolume);
    this.renderer.setBloom(this.settings.bloom);
    this.renderer.setFov(this.settings.fov);
    this.emitHud();
  }

  public completeAltar(): void {
    this.player.pages.add(8);
    const rec = recordGameCompletion(this.player.difficulty);
    this.meta = rec.meta;
    if (this.player.difficulty === 'archmage') {
      this.meta = recordArchmageClear();
      this.showBanner(`Архимаг пройден! Открыт бонусный мир · следующий цикл сложности ×${Math.pow(2, Math.min(8, this.meta.archmageClears))}.`, 'gold', 5.5, 5);
    }
    if (rec.newlyUnlocked) this.newlyUnlockedArchmage = true;
    this.audio.play('victory', 1.1);
    this.endingChoice = null;
    this.setMode('ending');
  }

  public chooseEnding(choice: EndingChoice): void {
    this.endingChoice = choice;
    this.player.completedEndings.add(choice);
    const rec = recordGameCompletion(this.player.difficulty, choice);
    this.meta = rec.meta;
    if (rec.newlyUnlocked) this.newlyUnlockedArchmage = true;
    saveGame(this.player.toSaveData(8), 'auto');
    this.audio.play('page', 1.0);
    this.emitHud();
  }

  public selectWeapon(id: WeaponId): void {
    if (this.player.selectWeapon(id)) this.emitHud();
  }

  public useManaFlask(): void {
    if (this.mode !== 'playing') return;
    const p = this.player;
    if (p.manaFlasks <= 0) {
      this.showBanner('Нет колб маны в запасе', 'info', 1.4);
      return;
    }
    if (p.mana >= p.maxMana - 1) {
      this.showBanner('Мана уже почти полная', 'info', 1.4);
      return;
    }
    p.manaFlasks--;
    const restored = Math.min(p.maxMana - p.mana, Math.round(p.maxMana * 0.5));
    p.mana += restored;
    p.healFlash = Math.max(p.healFlash, 0.18);
    this.audio.play('potion', 0.9);
    this.showBanner(`Колба маны: +${restored} маны`, 'success', 1.7);
    this.emitHud();
  }

  public usePotionSlot(slotIdx: number): void {
    if (this.mode !== 'playing') return;
    if (slotIdx < 0 || slotIdx >= this.player.getPotionSlotLimit()) return;
    const slot = this.player.potions[slotIdx];
    if (!slot.type || slot.count <= 0) return;

    const type = slot.type;
    if (type === 'health') {
      if (this.player.hp >= this.player.maxHp) {
        this.showBanner('Здоровье уже полное', 'info', 1.6);
        return;
      }
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 45);
      this.player.healFlash = 0.55;
      this.audio.play('potion');
    } else if (type === 'antidote') {
      this.player.statuses.poison = 0;
      this.player.statuses.burn = 0;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 15);
      this.player.healFlash = 0.4;
      this.audio.play('potion');
      this.showBanner('Яд и ожог сняты!', 'success', 2);
    } else if (type === 'speed') {
      this.player.statuses.speed = 10;
      this.audio.play('potion');
      this.showBanner('Ускорение (+50% на 10 с)!', 'info', 2);
    } else if (type === 'invisibility') {
      this.player.statuses.invisibility = 8;
      this.audio.play('teleport', 0.7);
      this.showBanner('Невидимость (8 с)!', 'info', 2);
    } else {
      // Thrown potions: firebomb, acid, holywater
      const eye = this.player.getEyePos();
      const dir = this.player.getForward();
      const vel = dir.multiplyScalar(20).add(new THREE.Vector3(0, 3.2, 0));
      if (type === 'firebomb') {
        this.spawnProjectile({
          fromPlayer: true, pos: eye, vel, damage: 30, element: 'fire', color: 0xff6d00,
          gravity: 14, aoeRadius: 3.2, burnSec: 3.5, firePool: true, radius: 0.28,
        });
      } else if (type === 'acid') {
        this.spawnProjectile({
          fromPlayer: true, pos: eye, vel, damage: 10, element: 'acid', color: 0x76ff03,
          gravity: 14, aoeRadius: 2.6, acidPool: true, radius: 0.26,
        });
      } else if (type === 'holywater') {
        this.spawnProjectile({
          fromPlayer: true, pos: eye, vel, damage: 40, element: 'holy', color: 0xfff8c4,
          gravity: 14, aoeRadius: 3.4, radius: 0.26,
        });
      }
      this.audio.play('swing', 0.9);
    }

    slot.count -= 1;
    if (slot.count <= 0) slot.type = null;
    this.emitHud();
  }

  private loadLevel(index: number, autoSave: boolean, isMenuPreview = false): void {
    this.runtimeError = undefined;
    // Cleanup old level
    if (this.level) {
      this.renderer.scene.remove(this.level.group);
      this.level.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
      this.level = null;
    }
    for (const projectile of this.projectiles) projectile.dispose();
    while (this.projGroup.children.length > 0) {
      this.projGroup.remove(this.projGroup.children[0]);
    }
    this.projectiles = [];
    this.floats = [];
    this.fx.clear();
    this.physics.clear();
    this.seals.clear();
    this.countedKills.clear();
    this.allLeversFired = false;
    this.triggeredMidAmbushes.clear();
    this.portalOpenAmbushFired = false;
    this.bannerPriority = 0;
    this.subObjective = '';
    this.levelIndex = index;

    const built = buildLevel(index, this.physics, {
      showBanner: (t, tone) => this.showBanner(t, tone),
      playSfx: (k, g) => this.audio.play(k, g),
      openDoor: (id) => this.setDoor(id, true),
      closeDoor: (id) => this.setDoor(id, false),
      spawnPickup: (init) => this.spawnPickup(init),
      activateBoss: (kind) => this.activateBoss(kind),
      addPuzzleSolved: () => {
        this.player.stats.puzzlesSolved++;
      },
      addPortalSeal: (sealId) => {
        if (this.seals.has(sealId)) return;
        this.seals.add(sealId);
        this.syncPortal(false, true);
      },
      setSubObjective: (text) => {
        this.subObjective = text;
      },
      spawnPack: (kind, positions, tag) => {
        if (!this.level) return;
        const cfg = getDifficultyConfig(this.player.difficulty);
        const mult = Math.max(1, Math.round(cfg.enemyCountMult * this.getArchmageCycleMultiplier()));
        const occupied = this.level.enemies.filter((e) => !e.dead).map((e) => e.pos.clone());
        const arch = ENEMY_ARCHETYPES[kind];
        for (let m = 0; m < mult; m++) {
          for (let i = 0; i < positions.length; i++) {
            const base = positions[i];
            const sp =
              m === 0
                ? base.clone()
                : findSafeSpawnNear(this.physics, base, arch.radius, arch.height, {
                    flying: arch.flying,
                    minRadius: 1.4,
                    maxRadius: 4.0,
                    startAngle: i * 1.3 + m,
                    avoid: occupied,
                    playerPos: this.player.pos,
                    minPlayerDist: 3.5,
                  });
            occupied.push(sp);
            const e = createEnemy(kind, sp, tag);
            e.maxHp = 38;
            e.hp = 38;
            e.applyDifficulty(cfg.enemyHpMult * this.getArchmageCycleMultiplier(), cfg.enemySpeedMult);
            e.state = 'chase';
            this.level.group.add(e.rig.root);
            this.level.enemies.push(e);
            this.fx.burst(sp.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xc026d3, 10, 5, 1.5, 0.95);
          }
        }
      },
    });

    if (built.isBonus) {
      const spawn = built.spawnPos;
      const floorY = this.physics.getFloorHeight(spawn.x, spawn.y + 1.2, spawn.z, 0.45);
      if (floorY > -40) {
        // Snap the arrival point to a real collider, not a stale/assumed y value.
        spawn.y = floorY + 0.08;
      } else {
        // Defensive landing pad: a bonus map must never autosave the player above a missing floor.
        const topY = spawn.y;
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(16, 0.5, 16),
          new THREE.MeshStandardMaterial({ color: 0x526c43, roughness: 0.95 }),
        );
        pad.position.set(spawn.x, topY - 0.25, spawn.z);
        pad.receiveShadow = true;
        built.group.add(pad);
        this.physics.addBox(spawn.x, topY - 0.25, spawn.z, 16, 0.5, 16, 'grass');
        console.error(`Bonus level ${index} has no floor collider at spawn; installed a temporary safe landing pad.`);
      }
    }

    // Bonus portals in the Book chamber unlock as Archmage cycles are completed.
    // The Jurassic route is available on cycle one; the Yeti realm opens on cycle two.
    if (index === 8 && this.player.difficulty === 'archmage') {
      const addBonusPortal = (x: number, targetLevel: number, title: string, color: string, rotation: number) => {
        const portal = new Portal(new THREE.Vector3(x, 0, -34), rotation, 1, 'void', 0.72);
        portal.sync(1, 1, true);
        built.group.add(portal.mesh);
        const info = { portal, targetLevel, returnPos: new THREE.Vector3(0, 0, -34), returnYaw: Math.PI / 2 };
        built.secretPortals.push(info);
        if (!built.secretPortal) built.secretPortal = info;
        const sign = new THREE.Group();
        sign.position.set(x, 3.25, -34);
        sign.rotation.y = rotation;
        const back = new THREE.Mesh(
          new THREE.BoxGeometry(3.8, 0.9, 0.16),
          new THREE.MeshStandardMaterial({ color: 0x101722, roughness: 0.55, metalness: 0.45, emissive: 0x102638, emissiveIntensity: 0.55 })
        );
        const face = new THREE.Mesh(
          new THREE.PlaneGeometry(3.55, 0.68),
          new THREE.MeshBasicMaterial({ map: textures.getSignTexture(title, 'ᛞ', color, '#101722') })
        );
        face.position.z = 0.09;
        sign.add(back, face);
        built.group.add(sign);
      };
      addBonusPortal(8.7, JURASSIC_LEVEL_INDEX, 'ЮРСКИЙ ПЕРИОД', '#a8f080', Math.PI / 2);
      if (this.meta.archmageClears >= 1) {
        addBonusPortal(-8.7, YETI_LEVEL_INDEX, 'ВЕЧНАЯ ЗИМА', '#a5edff', -Math.PI / 2);
      }
    }

    this.level = built;
    this.renderer.setLowGpuMode(built.isBonus);
    this.renderer.scene.add(built.group);
    this.renderer.applyAtmosphere(built.atmosphere);
    this.audio.setBiomeAmbience(index);
    this.updateMusicScene();

    // Anti-softlock: if player reaches L4/L6 without Ice Sphere or Fire Book from previous level, place a backup near spawn
    if (index === 4 && !this.player.weapons.icesphere.unlocked) {
      this.spawnPickup({ id: 'l4_backup_ice', kind: 'weapon', weaponId: 'icesphere', pos: new THREE.Vector3(31, -2.2, 0), label: 'Сфера Льда [7]' });
    }
    if (index === 6 && !this.player.weapons.firebook.unlocked) {
      this.spawnPickup({ id: 'l6_backup_fire', kind: 'weapon', weaponId: 'firebook', pos: new THREE.Vector3(22, 1.5, 5.5), label: 'Книга Огня [5]' });
    }
    if (index === 6 && !this.player.weapons.icesphere.unlocked) {
      this.spawnPickup({ id: 'l6_backup_ice', kind: 'weapon', weaponId: 'icesphere', pos: new THREE.Vector3(22, 1.5, 1), label: 'Сфера Льда [7]' });
    }

    if (!isMenuPreview) {
      this.applyDifficultyToLevel(built);
      // In Archmage mode, supply crossbow bolt quivers on Level 1 as well
      if (index === 1 && getDifficultyConfig(this.player.difficulty).maxWeapons) {
        this.spawnPickup({ id: 'l1_am_bolts_1', kind: 'bolts', amount: 20, pos: new THREE.Vector3(5.2, 0, 9.5), label: 'Колчан стрел (+20)' });
        this.spawnPickup({ id: 'l1_am_bolts_2', kind: 'bolts', amount: 20, pos: new THREE.Vector3(-34, 1.2, 5.0), label: 'Колчан стрел (+20)' });
        this.spawnPickup({ id: 'l1_am_bolts_3', kind: 'bolts', amount: 20, pos: new THREE.Vector3(34, -2.4, -2.5), label: 'Колчан стрел (+20)' });
      }
    }

    this.player.pos.copy(built.spawnPos);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = built.spawnYaw;
    this.player.pitch = 0;
    this.player.clearStatuses();
    if (!built.isBonus) {
      this.player.maxUnlockedLevel = Math.max(this.player.maxUnlockedLevel, index);
    }
    this.zoneName = getLevelMeta(index).name;
    this.syncPortal(true);

    this.savedLevelSnapshot = this.buildSaveData(index);
    if (autoSave) {
      saveGame(this.savedLevelSnapshot, 'auto');
    }
    this.emitHud();
  }

  private setDoor(id: string, open: boolean): void {
    const d = this.level?.doors.get(id);
    if (!d || d.isOpen === open) return;
    d.isOpen = open;
    this.audio.play('door', 0.9);
  }

  private spawnPickup(init: PickupInit): void {
    if (!this.level) return;
    const p = new Pickup(init);
    this.level.group.add(p.mesh);
    this.level.pickups.push(p);
  }

  private activateBoss(kind?: BossKind): void {
    if (!this.level) return;
    for (const e of this.level.enemies) {
      if (e.isBoss && (!kind || e.bossKind === kind)) {
        e.active = true;
      }
    }
    this.updateMusicScene();
  }

  private getArchmageCycleMultiplier(): number {
    return this.player.difficulty === 'archmage' ? 2 ** Math.min(8, this.meta.archmageClears) : 1;
  }

  private applyDifficultyToLevel(built: BuiltLevel): void {
    const cfg = getDifficultyConfig(this.player.difficulty);
    const cycleMult = this.getArchmageCycleMultiplier();
    // Bonus arenas already contain bespoke packs; multiplying them by every Archmage cycle
    // can create hundreds of rigs at the portal transition and stall weaker browsers.
    const enemyCountMult = built.isBonus ? 1 : cfg.enemyCountMult * cycleMult;
    const baseRegulars = built.enemies.filter((e) => !e.isBoss);
    const occupied = built.enemies.map((e) => e.pos.clone());

    // Duplicate regular monsters on Archmage (enemyCountMult = 2) at validated nearby spots
    if (enemyCountMult > 1) {
      const extraCopies = Math.round(enemyCountMult) - 1;
      for (let i = 0; i < baseRegulars.length; i++) {
        const src = baseRegulars[i];
        const kind = src.kind as EnemyKind;
        for (let c = 0; c < extraCopies; c++) {
          const sp = findSafeSpawnNear(this.physics, src.pos, src.radius, src.height, {
            flying: src.flying,
            minRadius: 1.7,
            maxRadius: 5.2,
            startAngle: (i * 1.9 + c * 2.4) % (Math.PI * 2),
            avoid: occupied,
            playerPos: built.spawnPos,
            minPlayerDist: 6.5,
          });
          occupied.push(sp);
          const clone = createEnemy(kind, sp, src.tag);
          clone.maxHp = src.maxHp;
          clone.hp = src.maxHp;
          clone.damage = src.damage;
          if (src.baseScale !== 1) clone.setScale(src.baseScale);
          built.group.add(clone.rig.root);
          built.enemies.push(clone);
        }
      }
    }

    // Scale HP & speed of all enemies and bosses
    for (const e of built.enemies) {
      if (e.isBoss) {
        e.applyDifficulty(cfg.bossHpMult * cycleMult, Math.max(0.95, 1 + (cfg.enemySpeedMult - 1) * 0.6));
      } else {
        e.applyDifficulty(cfg.enemyHpMult * cycleMult, cfg.enemySpeedMult);
      }
    }
  }

  private spawnPortalAmbush(baseKinds: EnemyKind[], anchorOverride?: [number, number, number]): number {
    if (!this.level || !this.level.portal || baseKinds.length === 0) return 0;
    const cfg = getDifficultyConfig(this.player.difficulty);
    const mult = Math.max(1, Math.round(cfg.enemyCountMult * this.getArchmageCycleMultiplier()));
    const kinds: EnemyKind[] = [];
    for (let m = 0; m < mult; m++) kinds.push(...baseKinds);

    const anchor = anchorOverride
      ? new THREE.Vector3(...anchorOverride)
      : this.level.portal.pos.clone();
    const occupied = this.level.enemies.filter((e) => !e.dead).map((e) => e.pos.clone());
    occupied.push(this.level.portal.pos.clone());

    let spawned = 0;
    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i];
      const arch = ENEMY_ARCHETYPES[kind];
      const sp = findSafeSpawnNear(this.physics, anchor, arch.radius, arch.height, {
        flying: arch.flying,
        minRadius: 2.8,
        maxRadius: 7.4,
        startAngle: (i / kinds.length) * Math.PI * 2 + 0.45,
        avoid: occupied,
        minAvoidDist: 1.8,
        playerPos: this.player.pos,
        minPlayerDist: 4.2,
      });
      occupied.push(sp);
      const e = createEnemy(kind, sp, 'portal_ambush');
      e.applyDifficulty(cfg.enemyHpMult * this.getArchmageCycleMultiplier(), cfg.enemySpeedMult);
      this.level.group.add(e.rig.root);
      this.level.enemies.push(e);
      this.fx.burst(sp.clone().add(new THREE.Vector3(0, 1.1, 0)), 0x67fff0, 14, 5.5, 1.5, 1.1);
      spawned++;
    }
    if (spawned > 0) {
      this.audio.play('teleport', 0.85);
      this.audio.play('growl', 0.8);
    }
    return spawned;
  }

  private captureReturnState(returnPos: THREE.Vector3, returnYaw: number): SavedReturnLevel | null {
    const lvl = this.level;
    if (!lvl) return null;
    const openDoors: string[] = [];
    for (const [id, d] of lvl.doors.entries()) {
      if (d.isOpen) openDoors.push(id);
    }
    const solvedSequences: string[] = [];
    for (const [id, seq] of lvl.sequences.entries()) {
      if (seq.solved) solvedSequences.push(id);
    }
    const activatedPuzzles = lvl.puzzles
      .filter((pz) => pz.activated && (!pz.sequenceGroup || solvedSequences.includes(pz.sequenceGroup)))
      .map((pz) => pz.id);
    const collectedPickups = lvl.pickups.filter((pk) => pk.collected && pk.respawnSec === 0).map((pk) => pk.id);
    const deadEnemyIndices: number[] = [];
    lvl.enemies.forEach((e, idx) => {
      if (e.dead) deadEnemyIndices.push(idx);
    });
    const firedTriggers = lvl.triggers.filter((t) => t.fired).map((t) => t.id);
    return {
      levelIndex: this.levelIndex,
      returnPos: [returnPos.x, returnPos.y, returnPos.z],
      returnYaw,
      seals: Array.from(this.seals),
      allLeversFired: this.allLeversFired,
      triggeredMidAmbushes: Array.from(this.triggeredMidAmbushes),
      portalOpenAmbushFired: this.portalOpenAmbushFired,
      openDoors,
      activatedPuzzles,
      solvedSequences,
      collectedPickups,
      deadEnemyIndices,
      firedTriggers,
    };
  }

  private restoreReturnState(snap: SavedReturnLevel): void {
    const lvl = this.level;
    if (!lvl) return;
    this.seals = new Set(snap.seals);
    this.allLeversFired = snap.allLeversFired;
    this.triggeredMidAmbushes = new Set(snap.triggeredMidAmbushes);
    this.portalOpenAmbushFired = snap.portalOpenAmbushFired;

    for (const id of snap.openDoors) {
      const d = lvl.doors.get(id);
      if (!d) continue;
      d.isOpen = true;
      d.progress = 1;
      if (d.isDrawbridge) {
        d.mesh.rotation.x = d.openRotX ?? 0;
        this.physics.setBoxEnabled(d.colliderId, false);
        if (d.bridgeColliderId) this.physics.setBoxEnabled(d.bridgeColliderId, true);
      } else {
        d.mesh.position.copy(d.openPos);
        this.physics.updateBoxCenter(d.colliderId, d.openPos.x, d.openPos.y, d.openPos.z);
        this.physics.setBoxEnabled(d.colliderId, false);
      }
    }

    for (const id of snap.solvedSequences) {
      const seq = lvl.sequences.get(id);
      if (seq) {
        seq.solved = true;
        seq.progress = seq.order.length;
      }
    }

    const actSet = new Set(snap.activatedPuzzles);
    for (const pz of lvl.puzzles) {
      if (!actSet.has(pz.id)) continue;
      pz.activated = true;
      if (pz.puzzleType === 'A' || pz.puzzleType === 'B' || pz.puzzleType === 'C') {
        pz.setLeverState(true);
      } else if (pz.puzzleType === 'F') {
        pz.setCrystalLit(true);
      } else if (pz.puzzleType === 'E' || (pz.puzzleType === 'G' && !pz.isBell)) {
        pz.mesh.visible = false;
        if (pz.colliderId) this.physics.setBoxEnabled(pz.colliderId, false);
      }
    }

    const colSet = new Set(snap.collectedPickups);
    for (const pk of lvl.pickups) {
      if (colSet.has(pk.id)) pk.markCollected();
    }

    for (const idx of snap.deadEnemyIndices) {
      const e = lvl.enemies[idx];
      if (e) {
        e.dead = true;
        e.hp = 0;
        e.state = 'dead';
        e.deathProgress = 1;
        e.rig.root.visible = false;
      }
    }

    const trigSet = new Set(snap.firedTriggers);
    for (const tr of lvl.triggers) {
      if (trigSet.has(tr.id)) tr.fired = true;
    }

    this.player.pos.set(snap.returnPos[0], snap.returnPos[1], snap.returnPos[2]);
    this.player.vel.set(0, 0, 0);
    this.player.yaw = snap.returnYaw;
    this.player.pitch = 0;
    this.syncPortal(true);
  }

  private syncPortal(silent = false, fromLever = false): void {
    if (!this.level || !this.level.portal) return;
    const hasPage = this.level.isBonus ? true : this.player.pages.has(this.levelIndex);
    const prev = this.level.portal.state;
    const next = this.level.portal.sync(this.seals.size, this.level.requiredSeals, hasPage);
    const ambush = PORTAL_AMBUSHES[this.levelIndex];

    // Respawn a few monsters near the portal when pulling certain intermediate levers
    if (!silent && fromLever && ambush && this.seals.size < this.level.requiredSeals) {
      if (ambush.midSealCounts.includes(this.seals.size) && !this.triggeredMidAmbushes.has(this.seals.size)) {
        this.triggeredMidAmbushes.add(this.seals.size);
        const count = this.spawnPortalAmbush(ambush.mid, ambush.midAnchor);
        if (count > 0) {
          this.showBanner('Руна портала зажглась! Возле портала из разлома вышли монстры!', 'warn', 4.4, 2);
        }
      }
    }

    let openedBossArena = false;
    if (!this.allLeversFired && this.seals.size >= this.level.requiredSeals && this.level.requiredSeals > 0) {
      this.allLeversFired = true;
      if (this.level.onAllLevers) {
        this.level.onAllLevers();
        openedBossArena = true;
      }
    }

    if (!silent && next !== prev) {
      this.audio.play('portal_open', 0.95);
      let spawnedOpen = 0;
      if (prev === 'dormant' && !this.portalOpenAmbushFired && ambush) {
        this.portalOpenAmbushFired = true;
        spawnedOpen = this.spawnPortalAmbush(ambush.open, ambush.openAnchor);
      }
      const guardNote = spawnedOpen > 0 ? ' У портала появились стражи!' : '';
      if (next === 'lit') {
        const prefix = openedBossArena ? 'Врата арены открыты, портал загорелся!' : 'Портал загорелся, но нестабилен!';
        this.showBanner(`${prefix}${guardNote} Добудьте страницу Книги.`, openedBossArena ? 'danger' : 'warn', 5.2, 3);
      } else if (next === 'active') {
        if (this.level.isBonus) {
          this.showBanner('Реликвия пробудила стаю! Испытайте Тёмную Материю [9] — портал возврата открыт!', 'gold', 5.8, 3);
        } else {
          this.showBanner(`Портал открыт!${guardNote} Пробейтесь к нему, чтобы перейти дальше.`, 'gold', 5.2, 3);
        }
      }
    }
  }

  private showBanner(text: string, tone: HudBanner['tone'] = 'info', duration = 3.8, priority = 0): void {
    // Prevent generic same-tick lever messages from overwriting higher-priority portal/ambush alerts
    if (this.banner && this.bannerTimer > 0 && priority < this.bannerPriority && this.bannerTimer > 2.2) {
      return;
    }
    this.banner = { id: this.bannerSeq++, text, tone };
    this.bannerTimer = duration;
    this.bannerPriority = priority;
    this.emitHud();
  }

  private addFloat(pos: THREE.Vector3, text: string, color: string): void {
    if (this.floats.length > 18) this.floats.shift();
    this.floats.push({ id: this.floatSeq++, pos: pos.clone(), text, color, life: 0.78 });
  }

  private spawnProjectile(init: ProjectileInit): void {
    const p = new Projectile(init);
    this.projGroup.add(p.mesh);
    this.projectiles.push(p);
  }

  private spawnMagicRing(pos: THREE.Vector3, radius: number, color: number, duration = 2.4): void {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.035, 8, 72),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(pos);
    mesh.scale.setScalar(Math.max(0.1, radius * 0.14));
    this.renderer.scene.add(mesh);
    this.magicRings.push({ mesh, life: duration, duration, endScale: radius });
  }

  private updateMagicRings(dt: number): void {
    for (let i = this.magicRings.length - 1; i >= 0; i--) {
      const ring = this.magicRings[i];
      ring.life -= dt;
      const progress = 1 - Math.max(0, ring.life) / ring.duration;
      const pulse = 1 + Math.sin(progress * Math.PI * 9) * 0.055;
      ring.mesh.scale.setScalar((0.15 + progress * 0.85) * ring.endScale * pulse);
      ring.mesh.material.opacity = Math.max(0, (1 - progress) * 0.9);
      if (ring.life <= 0) {
        this.renderer.scene.remove(ring.mesh);
        ring.mesh.geometry.dispose();
        ring.mesh.material.dispose();
        this.magicRings.splice(i, 1);
      }
    }
  }

  private scheduleSpell(delayMs: number, action: () => void): void {
    const timer = window.setTimeout(() => {
      this.pendingSpellTimers.delete(timer);
      if (!this.disposed) action();
    }, delayMs);
    this.pendingSpellTimers.add(timer);
  }

  private makeCombatContext(): CombatContext {
    return {
      physics: this.physics,
      fx: this.fx,
      playerPos: this.player.pos,
      playerEye: this.player.getEyePos(),
      playerYaw: this.player.yaw,
      playerInvisible: this.player.statuses.invisibility > 0,
      cameraPos: this.renderer.camera.position,
      time: this.time,
      enemyCountMult: getDifficultyConfig(this.player.difficulty).enemyCountMult * this.getArchmageCycleMultiplier(),
      enemies: this.level?.enemies,
      spawnProjectile: (init) => this.spawnProjectile(init),
      damagePlayer: (amt, opts) => this.damagePlayer(amt, opts),
      spawnEnemy: (kind, pos, tag) => {
        const cfg = getDifficultyConfig(this.player.difficulty);
        const e = createEnemy(kind, pos, tag);
        e.applyDifficulty(cfg.enemyHpMult * this.getArchmageCycleMultiplier(), cfg.enemySpeedMult);
        this.level?.group.add(e.rig.root);
        this.level?.enemies.push(e);
        return e;
      },
      countEnemiesByTag: (tag) =>
        this.level ? this.level.enemies.filter((e) => !e.dead && !e.voidCaptured && e.tag === tag).length : 0,
      playSfx: (s: SfxKind, g?: number) => this.audio.play(s, g),
      showBanner: (t, tone) => this.showBanner(t, tone),
      openDoor: (id) => this.setDoor(id, true),
      spawnBossDrop: (kind, pos) => this.handleBossDrop(kind, pos),
      onEnemyDeath: (enemy) => this.handleEnemyDeath(enemy),
      getBossByKind: (kind) => this.level?.enemies.find((e) => e.bossKind === kind),
      countAliveTriad: () =>
        this.level
          ? this.level.enemies.filter(
              (e) => !e.dead && (e.bossKind === 'zedek' || e.bossKind === 'traductus' || e.bossKind === 'menelkir')
            ).length
          : 0,
      addShake: (a) => this.renderer.addShake(a),
    };
  }

  private handleBossDrop(kind: BossKind, pos: THREE.Vector3): void {
    const floorY = this.physics.getFloorHeight(pos.x, pos.y + 2, pos.z, 0.3);
    const y = floorY > -40 ? floorY : pos.y;
    if (kind === 'maulotaur') {
      this.spawnPickup({ id: 'drop_page_2', kind: 'page', pageNumber: 2, pos: new THREE.Vector3(pos.x - 1.2, y, pos.z), label: 'Страница II', isDropped: true });
      this.spawnPickup({ id: 'drop_gloves', kind: 'part', partId: 'leather_gloves', pos: new THREE.Vector3(pos.x + 1.4, y, pos.z), label: 'Окованные перчатки пламени', isDropped: true });
    } else if (kind === 'wyvern') {
      this.spawnPickup({ id: 'drop_page_4', kind: 'page', pageNumber: 4, pos: new THREE.Vector3(pos.x, y, pos.z), label: 'Страница IV', isDropped: true });
    } else if (kind === 'iron_lich') {
      // Page 5 is inside the Treasury chest, NOT dropped by the Lich!
      this.spawnPickup({ id: 'drop_lich_hp', kind: 'health', amount: 50, pos: new THREE.Vector3(pos.x, y, pos.z), label: 'Колба здоровья', isDropped: true });
    } else if (kind === 'heresiarch') {
      this.spawnPickup({ id: 'drop_page_6', kind: 'page', pageNumber: 6, pos: new THREE.Vector3(pos.x, y, pos.z), label: 'Страница VI', isDropped: true });
    } else if (kind === 'zedek' || kind === 'traductus' || kind === 'menelkir') {
      this.spawnPickup({ id: 'drop_page_7', kind: 'page', pageNumber: 7, pos: new THREE.Vector3(pos.x, y, pos.z), label: 'Страница VII', isDropped: true });
    } else if (kind === 'korax') {
      this.spawnPickup({ id: 'drop_flurry', kind: 'part', partId: 'flurry_barrel', pos: new THREE.Vector3(pos.x, y, pos.z), label: 'Ствол «Шквал» (Арбалет)', isDropped: true });
    }
  }

  private handleEnemyDeath(e: Enemy): void {
    if (this.countedKills.has(e.id)) return;
    this.countedKills.add(e.id);
    this.player.stats.totalKills++;
    if (e.lastHitMeta.isMelee) this.player.stats.meleeKills++;
    if (e.lastHitMeta.isStaff) this.player.stats.staffKills++;
    if (e.lastHitMeta.isCrossbow) this.player.stats.crossbowKills++;

    if (e.isBoss) {
      if (e.bossKind === 'korax' && this.player.difficulty === 'archmage') {
        this.meta = recordJurassicRealmUnlocked();
        this.showBanner('Открыт выбор Юрского периода в меню бонусных миров!', 'gold', 4.0);
      }
      this.player.stats.bossesKilled++;
      if (this.levelIndex >= 4 && !e.usedNonFistsAgainst) {
        this.player.stats.fistsOnlyBossKilled = true;
        this.showBanner('Достижение! Босс побеждён только перчатками!', 'gold', 4.5);
      }
      this.checkUpgrades();
      return;
    }

    // Always place loot cleanly on the floor below (even for flying beasts)
    const fy = this.physics.getFloorHeight(e.pos.x, e.pos.y + 1.5, e.pos.z, 0.25);
    const dropY = fy > -40 ? fy : e.pos.y;
    const cfg = getDifficultyConfig(this.player.difficulty);
    const isSummon = e.tag === 'lich_minion' || e.tag === 'heresiarch_bishop';
    const dropChance = isSummon ? cfg.summonDropChance : cfg.dropChance;

    if (Math.random() < dropChance) {
      const roll = Math.random();
      const uid = `drop_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const pos = new THREE.Vector3(e.pos.x, dropY, e.pos.z);
      // Slightly favor mana flasks (especially when low on mana) to pair with slower passive regen
      const lowMana = this.player.mana < this.player.maxMana * 0.45 && this.player.hp > this.player.maxHp * 0.55;
      const capCut = lowMana ? 0.22 : 0.30;
      const hpCut = lowMana ? 0.44 : 0.58;
      if (roll < capCut) {
        this.spawnPickup({ id: uid, kind: 'health_capsule', amount: 25, pos, label: 'Капсула лечения', isDropped: true });
      } else if (roll < hpCut) {
        this.spawnPickup({ id: uid, kind: 'potion', potionType: 'health', amount: 1, pos, label: 'Колба здоровья', isDropped: true });
      } else {
        this.spawnPickup({ id: uid, kind: 'mana_flask', amount: 38, pos, label: 'Колба маны', isDropped: true });
      }
    }

    // Archer-type monsters can also drop a few spare crossbow bolts
    if ((e.kind === 'centaur_archer' || e.kind === 'slaughtaur') && Math.random() < 0.65) {
      this.spawnPickup({
        id: `bolts_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'bolts',
        amount: 6,
        pos: new THREE.Vector3(e.pos.x + 0.55, dropY, e.pos.z + 0.35),
        label: 'Стрелы (+6)',
        isDropped: true,
      });
    }

    this.checkUpgrades();
  }

  private damagePlayer(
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
  ): void {
    if (this.mode !== 'playing') return;
    const cfg = getDifficultyConfig(this.player.difficulty);
    const diffMult = opts?.isEnv ? 1 : (opts?.fromBoss || opts?.attacker?.isBoss) ? cfg.bossDmgMult : cfg.enemyDmgMult;
    let dmg = amount * diffMult * this.getArchmageCycleMultiplier();
    if (dmg > 0) this.player.healthRegenDelay = 5;
    if (this.player.statuses.blocking) {
      dmg *= 1 - this.player.getBlockReduction();
      this.audio.play('block', 0.9);
      // Upgraded fiery gauntlets scorch & ignite melee attackers on block!
      if (opts?.isMelee && opts.attacker && !opts.attacker.dead && this.player.activeWeapon === 'fists' && this.player.weapons.fists.stage >= 2) {
        const st = this.player.weapons.fists.stage;
        const retDmg = st === 4 ? 18 : st === 3 ? 12 : 8;
        this.fx.burst(opts.attacker.getCenter(), 0xff6b1a, 10, 5, 2, 0.9);
        this.applyEnemyDamage(opts.attacker, {
          amount: retDmg,
          element: 'fire',
          burnSec: 3.0 + (st - 2) * 0.8,
          isMelee: true,
          weaponId: 'fists',
          fromAoe: true,
        }, this.makeCombatContext());
      }
    } else {
      this.audio.play('hurt', 0.85);
      this.player.damageFlash = Math.min(0.85, 0.25 + dmg / 45);
      this.renderer.addShake(Math.min(0.28, dmg * 0.009));
    }
    this.player.hp = Math.max(0, this.player.hp - dmg);
    if (opts?.burnSec) this.player.statuses.burn = Math.max(this.player.statuses.burn, opts.burnSec);
    if (opts?.poisonSec) this.player.statuses.poison = Math.max(this.player.statuses.poison, opts.poisonSec);
    if (opts?.slowSec) this.player.statuses.slow = Math.max(this.player.statuses.slow, opts.slowSec);
    if (opts?.stunSec && !this.player.statuses.blocking) {
      this.player.statuses.stun = Math.max(this.player.statuses.stun, opts.stunSec);
    }
    if (opts?.knockDir && opts?.knockForce) {
      this.player.vel.x += opts.knockDir.x * opts.knockForce;
      this.player.vel.z += opts.knockDir.z * opts.knockForce;
    }
    if (this.player.hp <= 0) {
      this.player.stats.deaths++;
      this.setMode('dead');
    }
  }

  private loop = (ts: number): void => {
    if (this.disposed) return;
    try {
    if (this.renderer.contextLost && this.mode === 'playing') {
      this.runtimeError = 'Потерян WebGL-контекст; перезагрузите страницу и сообщите разработчику.';
      this.mode = 'paused';
      this.input.setActive(false);
      console.error('Gameplay paused because WebGL context was lost.');
      try { this.emitHud(); } catch { /* Context loss must not stop RAF. */ }
    }
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.time += dt;

    this.updateAmbient(dt);
    this.updateMagicRings(dt);
    this.updateMusicScene();

    if (this.mode === 'menu' && this.level) {
      const c = this.level.menuOrbitCenter;
      const a = Math.sin(this.time * 0.2) * 0.72;
      this.renderer.camera.position.set(Math.sin(a) * 7.8 + 1.2, 3.8 + Math.sin(this.time * 0.35) * 0.35, 3.5 + Math.cos(a) * 4.5);
      this.renderer.camera.lookAt(-2.6, 2.7, -9.5);
      this.renderer.playerLantern.position.set(0, 3.5, -5);
      this.renderer.followShadow(c, this.level.atmosphere.sunPos);
      this.renderer.render(dt, false);
    } else if (this.mode === 'playing' && this.level) {
      this.player.stats.playTimeSec += dt;
      this.stepPlaying(dt);
      this.renderer.render(dt, true);
      this.drawMinimap();
    } else {
      this.renderer.render(dt, false);
    }

    this.input.endFrame();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.06) {
      this.hudTimer = 0;
      if (this.mode === 'playing') this.emitHud();
    }

    } catch (error) {
      console.error('Game frame failed', error);
      this.runtimeError = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      // Keep the renderer and menus alive if a level frame throws instead of losing the RAF loop.
      this.mode = 'paused';
      this.input.setActive(false);
      try { this.emitHud(); } catch { /* Keep the frame loop recoverable. */ }
    } finally {
      if (!this.disposed) this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private updateAmbient(dt: number): void {
    if (!this.level) return;
    for (let i = 0; i < this.level.flames.length; i++) {
      const f = this.level.flames[i];
      const s = 0.85 + Math.sin(this.time * 9 + i * 1.7) * 0.18;
      f.scale.set(1, s, 1);
      f.rotation.y += dt * 3;
    }
    for (const m of this.level.scrollMats) {
      if (m.map) {
        m.map.offset.y += dt * 0.45;
      }
    }
    if (this.level.ambientPoints) {
      this.level.ambientPoints.rotation.y += dt * 0.025;
      this.level.ambientPoints.position.y = Math.sin(this.time * 0.6) * 0.35;
    }
    this.level.portal?.update(dt, this.time);
    for (const secret of this.level.secretPortals) secret.portal.update(dt, this.time);
    for (const p of this.level.pickups) p.update(dt, this.time);
    for (const pz of this.level.puzzles) pz.update(dt, this.time);
  }

  private stepPlaying(dt: number): void {
    const lvl = this.level!;
    const p = this.player;

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.banner = null;
        this.bannerPriority = 0;
      }
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }

    // Camera look (mouse + keyboard arrow/J-L fallback)
    const sens = 0.0022 * this.settings.sensitivity;
    p.yaw -= this.input.mouseDX * sens;
    p.pitch = Math.max(-1.38, Math.min(1.38, p.pitch - this.input.mouseDY * sens));
    const turnSpd = 2.15 * dt;
    if (this.input.isDown('ArrowLeft') || this.input.isDown('KeyJ')) p.yaw += turnSpd;
    if (this.input.isDown('ArrowRight') || this.input.isDown('KeyL')) p.yaw -= turnSpd;
    if (this.input.isDown('KeyI')) p.pitch = Math.min(1.35, p.pitch + turnSpd * 0.7);
    if (this.input.isDown('KeyK')) p.pitch = Math.max(-1.35, p.pitch - turnSpd * 0.7);

    // Weapon switching (1-8 + wheel)
    for (let i = 0; i < WEAPON_ORDER.length; i++) {
      if (this.input.consume(`Digit${i + 1}`)) p.selectWeapon(WEAPON_ORDER[i]);
    }
    if (this.input.wheelDelta !== 0) p.cycleWeapon(this.input.wheelDelta);

    // Potion belt (Q, Z, X, C, V)
    const pKeys = ['KeyQ', 'KeyZ', 'KeyX', 'KeyN', 'KeyV'];
    pKeys.forEach((code, idx) => {
      if (this.input.consume(code)) this.usePotionSlot(idx);
    });

    // Reload crossbow (R) or toggle Staff IV RMB mode (Tornado / Ether Wave)
    if (this.input.consume('KeyR')) {
      if (p.activeWeapon === 'crossbow' && p.weapons.crossbow.stage >= 2) {
        if (p.crossbowAmmo < p.getCrossbowMaxAmmo() && p.reloadTimer <= 0) {
          if (p.crossbowReserve > 0) {
            p.reloadTimer = 1.25;
            this.audio.play('reload');
          } else {
            this.audio.play('empty_click');
            this.showBanner('В колчане нет запасных стрел!', 'warn', 1.6);
          }
        }
      } else if (p.activeWeapon === 'staff' && p.weapons.staff.stage === 4) {
        p.staffAltMode = p.staffAltMode === 'tornado' ? 'wave' : 'tornado';
        this.audio.play('crystal', 0.55);
        this.showBanner(
          p.staffAltMode === 'tornado' ? 'Посох (ПКМ): Воздушный смерч' : 'Посох (ПКМ): Эфирная волна',
          'info',
          1.8
        );
      }
    }

    // Throw physics stone (G) onto pressure plates
    if (this.input.consume('KeyG')) {
      this.throwStone();
    }

    // Movement
    let fwd = 0;
    let right = 0;
    if (this.input.isDown('KeyW') || this.input.isDown('ArrowUp')) fwd += 1;
    if (this.input.isDown('KeyS') || this.input.isDown('ArrowDown')) fwd -= 1;
    if (this.input.isDown('KeyD')) right += 1;
    if (this.input.isDown('KeyA')) right -= 1;
    const len = Math.hypot(fwd, right);
    if (len > 0) {
      fwd /= len;
      right /= len;
    }

    const sprinting = this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight');
    let maxSpd = sprinting ? 10.6 : 7.4;
    if (p.statuses.speed > 0) maxSpd *= 1.5;
    if (p.statuses.slow > 0) maxSpd *= 0.55;
    if (p.statuses.stun > 0) maxSpd *= 0.12;
    if (p.surface === 'quicksand') maxSpd *= 0.42;
    if (p.statuses.blocking) maxSpd *= 0.65;

    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);
    const wishX = (fx * fwd + rx * right) * maxSpd;
    const wishZ = (fz * fwd + rz * right) * maxSpd;

    const accel = !p.grounded ? 5.0 : p.surface === 'ice' ? 2.5 : 14.5;
    p.vel.x += (wishX - p.vel.x) * Math.min(1, accel * dt);
    p.vel.z += (wishZ - p.vel.z) * Math.min(1, accel * dt);

    if (p.grounded) p.coyoteTimer = 0.12;
    else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    if (this.input.consume('Space') && p.coyoteTimer > 0 && p.statuses.stun <= 0) {
      p.vel.y = p.surface === 'quicksand' ? 7.2 : 8.8;
      p.grounded = false;
      p.coyoteTimer = 0;
      this.audio.play('jump');
    }

    p.vel.y -= 22 * dt;
    const mv = this.physics.moveCylinder(p.pos, p.vel, p.radius, p.height, dt, 0.58, false);
    p.grounded = mv.grounded;

    // Safety net for gaps and unguarded ledges: falling actors are returned before they disappear into the ravine.
    if (p.pos.y < -12) {
      p.pos.copy(lvl.spawnPos);
      p.vel.set(0, 0, 0);
      p.grounded = false;
      this.damagePlayer(18, { fromBoss: false });
      this.showBanner('Вы сорвались с уступа — вас вернуло к началу уровня.', 'warn', 2.8);
    }

    const q = this.physics.querySurface(p.pos.x, p.pos.y, p.pos.z, mv.surface);
    p.surface = q.surface;
    if (q.zoneName) this.zoneName = q.zoneName;
    if (q.sandstorm && p.sandstormCooldown <= 0 && p.statuses.sandstorm <= 0) {
      p.statuses.sandstorm = 10.0;
      p.sandstormCooldown = 24.0;
      this.showBanner('Поднялась песчаная буря! Видимость снижена на 10 с.', 'warn', 3.5);
    }
    this.renderer.updateSandstorm(p.statuses.sandstorm > 0 ? Math.min(1, p.statuses.sandstorm * 0.5) : 0);

    const hSpeed = Math.hypot(p.vel.x, p.vel.z);
    if (p.grounded && hSpeed > 1.8) this.audio.playStep(p.surface, sprinting);

    // Block / Fire (LMB) / Elemental Alt-fire (RMB)
    const activeProg = p.weapons[p.activeWeapon];
    p.statuses.blocking = this.input.altDown && p.canBlock();
    if (p.statuses.blocking && p.activeWeapon === 'fists' && activeProg.stage >= 2) {
      this.renderer.vmFlashLight.color.setHex(0xff6b1a);
      this.renderer.vmFlashLight.intensity = Math.max(this.renderer.vmFlashLight.intensity, 3.2 + Math.sin(this.time * 14) * 0.8);
    }
    if (p.statuses.stun <= 0) {
      const chargeWasFired = this.chargeFired;
      const charging = this.updateArchmageCharge(dt);
      const archmageMouseRelease = p.difficulty === 'archmage' && !chargeWasFired &&
        (this.input.fireJustReleased || this.input.altJustReleased);
      const canAlt = hasWeaponAltAttack(p.activeWeapon, activeProg);
      // Fists II+: RMB press unleashes fire attack & ignites; holding RMB maintains fiery block!
      // Other weapons: RMB fires elemental alt-attack (hold works when pointer-locked; click works when unlocked).
      // Pressing RMB while a Dark Matter black-hole orb is still flying deploys it immediately on the spot!
      const flyingBh =
        this.input.altJustPressed && p.activeWeapon === 'darkmatter'
          ? this.projectiles.find((pr) => pr.fromPlayer && pr.isBlackHoleOrb && pr.life > 0.05)
          : undefined;
      if (flyingBh) {
        flyingBh.life = 0;
      }
      const wantAlt =
        !charging &&
        !flyingBh &&
        canAlt &&
        (this.input.altJustPressed ||
          (this.input.pointerLocked &&
            this.input.altDown &&
            p.activeWeapon !== 'fists' &&
            p.activeWeapon !== 'portalartifact' &&
            p.activeWeapon !== 'darkmatter'));
      if (archmageMouseRelease) {
        // Archmage mouse taps keep the familiar attack; only a full hold consumes
        // the charge and replaces it with the super attack.
        this.tryFire(this.input.altJustReleased || this.input.altJustPressed);
      } else if (wantAlt) {
        this.tryFire(true);
      } else if (!charging && (this.input.fireDown || this.input.isDown('KeyF')) && !p.statuses.blocking) {
        this.tryFire(false);
      }
    }

    p.updateTimers(dt, (dmg) => {
      p.hp = Math.max(0, p.hp - dmg);
      p.damageFlash = Math.max(p.damageFlash, 0.25);
      if (p.hp <= 0) {
        p.stats.deaths++;
        this.setMode('dead');
      }
    });
    p.updateViewmodel(dt, hSpeed, this.time);

    // Sync camera
    const eye = p.getEyePos();
    const bob = p.grounded && hSpeed > 1 ? Math.sin(p.bobPhase) * 0.045 : 0;
    this.renderer.camera.position.set(eye.x, eye.y + bob, eye.z);
    this.renderer.camera.rotation.order = 'YXZ';
    this.renderer.camera.rotation.y = p.yaw;
    this.renderer.camera.rotation.x = Math.max(-1.42, Math.min(1.42, p.pitch + p.camPitchKick));
    this.renderer.camera.rotation.z = p.camRoll;
    this.renderer.playerLantern.position.set(eye.x, eye.y + 0.3, eye.z);
    this.renderer.followShadow(p.pos, lvl.atmosphere.sunPos);

    // Step Rapier physics (dynamic thrown stones)
    this.physics.step(dt);

    // Update doors & drawbridges
    this.updateDoors(dt);

    // Update pressure plates (Type D), ice traps, triggers, pickups, interaction, portal
    this.updatePlatesAndTraps(dt);
    this.updatePickups();
    this.updateInteraction();
    this.updatePortalCheck();
    if (this.level !== lvl) return;

    // Update projectiles, FX, enemies
    const ctx = this.makeCombatContext();
    this.updateProjectiles(dt, ctx);
    this.updateFireWaves(dt, ctx);
    this.updateTornadoes(dt, ctx);
    this.updateBlackHoles(dt, ctx);
    this.updatePortalDrops(dt, ctx);
    this.updatePools(dt, ctx);
    const siphonTarget = p.getEyePos().addScaledVector(p.getForward(), 0.45).add(new THREE.Vector3(0, -0.25, 0));
    this.fx.update(
      dt,
      (m) => {
        this.audio.play('explosion', 0.9);
        this.renderer.addShake(0.22);
        if (p.pos.distanceTo(m.pos) <= m.radius + 0.4) {
          this.damagePlayer(m.damage, { burnSec: 2.0, fromBoss: true });
        }
      },
      siphonTarget
    );

    for (const e of lvl.enemies) {
      if (!e.dead && !e.isBoss && e.pos.distanceTo(p.pos) < 22) {
        p.discoveredEnemies.add(e.kind as EnemyKind);
      }
      if (!e.dead && e.pos.y < -12) {
        e.pos.copy(e.homePos);
        e.vel.set(0, 0, 0);
        e.rig.root.position.copy(e.pos);
        e.state = 'chase';
      }
      e.update(dt, ctx);
    }

    for (let i = this.floats.length - 1; i >= 0; i--) {
      this.floats[i].life -= dt;
      this.floats[i].pos.y += dt * 1.1;
      if (this.floats[i].life <= 0) this.floats.splice(i, 1);
    }
  }

  private throwStone(): void {
    if (!this.level) return;
    if (this.player.stones <= 0) {
      this.showBanner('Нет камней для броска.', 'info', 1.8);
      return;
    }
    this.player.stones -= 1;
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.85 })
    );
    mesh.castShadow = true;
    this.level.group.add(mesh);
    const dir = this.player.getForward();
    const start = this.player.getEyePos().addScaledVector(dir, 0.8);
    this.physics.spawnStone(mesh, start, dir.multiplyScalar(11).add(new THREE.Vector3(0, 2.5, 0)), 0.28);
    this.audio.play('swing', 0.7);
  }

  private spawnPortalDrop(center: THREE.Vector3, ctx: CombatContext, upgradeScale = 1): void {
    const root = new THREE.Group();
    const pick = Math.floor(Math.random() * 4);
    const material = (color: number, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.12 });
    const addBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material(color));
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    };
    if (pick === 0) { // Piano, because interdimensional delivery is never quite right
      addBox(0, 0, 0, 2.2, 0.72, 1.0, 0x17131a);
      addBox(0, 0.4, -0.43, 1.85, 0.08, 0.12, 0xf8fafc);
      for (let i = 0; i < 10; i++) addBox(-0.82 + i * 0.18, 0.47, -0.38, 0.08, 0.12, 0.12, 0x16131a);
      for (const x of [-0.82, 0.82]) addBox(x, -0.56, 0.2, 0.16, 0.45, 0.16, 0x211a24);
      root.userData.dropName = 'рояль';
    } else if (pick === 1) { // Tiny toy car with four wheels
      addBox(0, 0, 0, 2.4, 0.55, 1.2, 0xc62828);
      addBox(0.05, 0.39, 0, 1.15, 0.45, 0.95, 0xef5350);
      for (const x of [-0.78, 0.78]) for (const z of [-0.63, 0.63]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12), material(0x171717));
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(x, -0.27, z);
        root.add(wheel);
      }
      root.userData.dropName = 'автомобиль';
    } else if (pick === 2) { // Anvil
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.45, 8), material(0x59636c, 0.35));
      base.position.y = -0.12;
      root.add(base);
      addBox(0, 0.22, 0, 1.8, 0.34, 0.8, 0x87939c);
      addBox(0.55, 0.42, 0, 0.55, 0.18, 0.8, 0x87939c);
      root.userData.dropName = 'наковальня';
    } else { // Giant rubber duck
      const duckMat = material(0xffd21f);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 12), duckMat);
      body.scale.set(1, 0.78, 1.1);
      body.position.y = -0.08;
      root.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), duckMat);
      head.position.set(0.04, 0.72, -0.13);
      root.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 8), material(0xf97316));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0.04, 0.67, -0.67);
      root.add(beak);
      root.userData.dropName = 'гигантская резиновая утка';
    }
    const floor = this.physics.getFloorHeight(center.x, center.y + 1, center.z, 0.5);
    root.position.set(center.x, Math.max(center.y + 12, floor + 14), center.z);
    root.rotation.y = Math.random() * Math.PI * 2;
    root.scale.setScalar(0.04);
    this.renderer.scene.add(root);
    this.spawnMagicRing(root.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 3.2 * upgradeScale, 0xc084fc, 3.1);
    this.portalDrops.push({ root, velocity: 0, age: 0, impactRadius: 4.2 * upgradeScale, damage: 120 * upgradeScale, landed: false });
    this.fx.spawnVoidFlash(center.clone().add(new THREE.Vector3(0, 12, 0)), 0.3, 2.1, 0.55, 0xc084fc);
    this.showBanner(`Из портала падает ${root.userData.dropName}!`, 'gold', 2.5);
    this.audio.play('portal_shot', 1.0);
    // Keep this callback parameter useful for future impact VFX/hooks.
    void ctx;
  }

  private updatePortalDrops(dt: number, ctx: CombatContext): void {
    for (let i = this.portalDrops.length - 1; i >= 0; i--) {
      const drop = this.portalDrops[i];
      drop.age += dt;
      if (!drop.landed) {
        // The object visibly condenses out of the ceiling portal before falling.
        const materialize = Math.min(1, drop.age / 0.38);
        drop.root.scale.setScalar(0.04 + 0.96 * materialize * materialize * (3 - 2 * materialize));
        drop.velocity += 30 * dt;
        drop.root.position.y -= drop.velocity * dt;
        drop.root.rotation.x += dt * 1.6;
        drop.root.rotation.z += dt * 1.1;
        const floor = this.physics.getFloorHeight(drop.root.position.x, drop.root.position.y, drop.root.position.z, 0.4);
        if (floor > -40 && drop.root.position.y <= floor + 0.75) {
          drop.root.position.y = floor + 0.75;
          drop.landed = true;
          drop.age = 0;
          this.audio.play('explosion', 1.25);
          this.renderer.addShake(0.48);
          this.fx.burst(drop.root.position.clone(), 0xc084fc, 34, 10, 14, 1.4);
          for (const enemy of this.level?.enemies ?? []) {
            if (enemy.dead || enemy.hidden || !enemy.active) continue;
            const dist = Math.hypot(enemy.pos.x - drop.root.position.x, enemy.pos.z - drop.root.position.z);
            if (dist <= drop.impactRadius + enemy.radius) {
              this.applyEnemyDamage(enemy, { amount: enemy.isBoss ? drop.damage : 9999, element: 'physical', fromAoe: true, hitPoint: enemy.getCenter(), knockForce: 12, knockDir: enemy.pos.clone().sub(drop.root.position).setY(0).normalize() }, ctx);
            }
          }
        }
      } else if (drop.age > 3.2) {
        const fade = Math.max(0, 1 - (drop.age - 3.2) / 0.7);
        drop.root.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.material.transparent = true;
            node.material.opacity = fade;
          }
        });
        if (drop.age > 3.9) {
          this.renderer.scene.remove(drop.root);
          drop.root.traverse((node) => {
            if (node instanceof THREE.Mesh) {
              node.geometry.dispose();
              node.material.dispose();
            }
          });
          this.portalDrops.splice(i, 1);
        }
      }
    }
  }

  /** Returns true while a valid Archmage charge is being held, suppressing the ordinary shot. */
  private updateArchmageCharge(dt: number): boolean {
    const p = this.player;
    if (p.difficulty !== 'archmage') {
      this.chargeElapsed = 0;
      this.chargeFired = false;
      return false;
    }
    const button = this.input.fireDown ? 'lmb' : this.input.altDown ? 'rmb' : null;
    const spec = button ? getArchmageSuper(p.activeWeapon, button) : undefined;
    if (!spec) {
      this.chargeElapsed = 0;
      this.chargeFired = false;
      return false;
    }
    this.chargeElapsed += dt;
    if (this.chargeElapsed >= Math.max(CHARGE_HOLD_SEC, spec.holdSec) && !this.chargeFired) {
      this.chargeFired = true;
      if (p.mana < spec.manaCost) {
        this.showBanner(`Недостаточно маны: нужно ${spec.manaCost}`, 'warn', 1.8);
        return true;
      }
      p.mana -= spec.manaCost;
      const forward = p.getForward();
      const center = p.pos.clone().addScaledVector(forward, 8);
      // Artifact-part upgrades raise the weapon stage; scale charged supers with
      // that same progression so collected parts improve both ordinary and held attacks.
      const upgradeScale = 1 + Math.max(0, p.weapons[p.activeWeapon].stage - 1) * 0.18;
      const radius = (spec.kind === 'portal_banish' ? 5.5 : spec.kind === 'super_darkness' ? 8 : 6) * upgradeScale;
      const ctx = this.makeCombatContext();
      if (spec.kind === 'fire_blast' && p.activeWeapon === 'fists') {
        const eye = p.getEyePos();
        const direction = p.getForward().normalize();
        this.spawnProjectile({
          fromPlayer: true,
          pos: eye.clone().addScaledVector(direction, 0.8),
          vel: direction.clone().multiplyScalar(17.5),
          damage: 88 * upgradeScale,
          element: 'fire',
          color: 0xff5a1f,
          radius: 0.82,
          life: 2.8,
          aoeRadius: 4.4,
          burnSec: 4.5,
          firePool: true,
          isFireOrb: true,
          weaponId: 'fists',
        });
        this.fx.spawnVoidFlash(eye.clone().addScaledVector(direction, 1.2), 0.25, 1.55, 0.36, 0xffb347);
        this.audio.play('fireball', 1.35);
        this.renderer.addShake(0.2);
        this.showBanner(`${spec.nameRu} · огненный сгусток · −${spec.manaCost} маны`, 'gold', 2.0);
        return true;
      }
      if (spec.kind === 'chain_lightning' && p.activeWeapon === 'staff') {
        const eye = p.getEyePos();
        const direction = p.getForward().normalize();
        this.spawnProjectile({
          fromPlayer: true,
          pos: eye.clone().addScaledVector(direction, 0.75),
          vel: direction.clone().multiplyScalar(22),
          damage: 72 * upgradeScale,
          element: 'lightning',
          color: 0x77eaff,
          radius: 0.78,
          life: 2.6,
          aoeRadius: 3.4,
          chainOnHit: true,
          stunSec: 0.85,
          isEnergyOrb: true,
          weaponId: 'staff',
          isStaffKill: true,
        });
        this.fx.spawnVoidFlash(eye.clone().addScaledVector(direction, 1.2), 0.22, 1.45, 0.34, 0xc7fbff);
        this.audio.play('lightning', 1.35);
        this.renderer.addShake(0.22);
        this.showBanner(`${spec.nameRu} · сгусток эфира · −${spec.manaCost} маны`, 'gold', 2.0);
        return true;
      }
      const floorY = this.physics.getFloorHeight(center.x, center.y, center.z, 0.5);
      const groundCenter = center.clone();
      if (floorY > -40) groundCenter.y = floorY + 0.08;
      if (spec.kind === 'portal_sky_drop') {
        this.spawnPortalDrop(center, ctx, upgradeScale);
        return true;
      }
      // Every charged spell paints its impact zone before the magic resolves.
      this.spawnMagicRing(groundCenter, radius, spec.color, spec.kind.includes('rain') ? 3.0 : 2.4);
      if (spec.kind === 'fire_rain' || spec.kind === 'ice_rain' || spec.kind === 'acid_arrow_rain') {
        const element = spec.kind === 'fire_rain' ? 'fire' : spec.kind === 'ice_rain' ? 'ice' : 'acid';
        const color = spec.kind === 'fire_rain' ? 0xff4b13 : spec.kind === 'ice_rain' ? 0x7deaff : 0x9cff32;
        for (let i = 0; i < 14; i++) {
          this.scheduleSpell(i * 180, () => {
            for (let j = 0; j < 2; j++) {
              const angle = Math.random() * Math.PI * 2;
              const dist = Math.sqrt(Math.random()) * radius * 0.82;
              const pos = new THREE.Vector3(center.x + Math.cos(angle) * dist, center.y + 17 + Math.random() * 5, center.z + Math.sin(angle) * dist);
              this.spawnProjectile({
                fromPlayer: true, pos, vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, -19 - Math.random() * 6, (Math.random() - 0.5) * 1.4),
                damage: (spec.kind === 'fire_rain' ? 17 : 14) * upgradeScale, element, color, radius: 0.24, aoeRadius: 1.25,
                burnSec: element === 'fire' ? 2.2 : undefined, freezeSec: element === 'ice' ? 1.3 : undefined,
                poisonSec: element === 'acid' ? 2.5 : undefined, weaponId: p.activeWeapon,
              });
            }
          });
        }
      }
      if (spec.kind === 'frost_needles' || spec.kind === 'acid_piercer') {
        const frost = spec.kind === 'frost_needles';
        for (let pulse = 0; pulse < 10; pulse++) {
          this.scheduleSpell(pulse * 190, () => {
            const eye = p.getEyePos();
            const forward = center.clone().sub(eye).normalize();
            for (let shard = 0; shard < 3; shard++) {
              const dir = forward.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.24, (Math.random() - 0.5) * 0.18, (Math.random() - 0.5) * 0.24)).normalize();
              this.spawnProjectile({
                fromPlayer: true, pos: eye.clone(), vel: dir.multiplyScalar(frost ? 31 : 25),
                damage: (frost ? 13 : 18) * upgradeScale, element: frost ? 'ice' : 'acid',
                color: frost ? 0x8cecff : 0x9cff32, radius: frost ? 0.13 : 0.2, life: 1.5,
                piercing: !frost, freezeSec: frost ? 1.0 : undefined, poisonSec: frost ? undefined : 2.5,
                weaponId: p.activeWeapon,
              });
            }
          });
        }
      }
      if (spec.kind === 'chain_lightning') {
        for (let pulse = 0; pulse < 9; pulse++) {
          this.scheduleSpell(pulse * 230, () => {
            const targets = (this.level?.enemies ?? [])
              .filter((enemy) => !enemy.dead && !enemy.hidden && enemy.active && Math.hypot(enemy.pos.x - center.x, enemy.pos.z - center.z) <= radius + enemy.radius)
              .sort((a, b) => a.pos.distanceToSquared(center) - b.pos.distanceToSquared(center))
              .slice(0, 4);
            let previous = p.getEyePos();
            for (const enemy of targets) {
              const target = enemy.getCenter();
              this.fx.spawnBeam(previous, target, 0x78dcff);
              this.fx.burst(target, 0xb8f4ff, 5, 3, 0, 0.3);
              this.applyEnemyDamage(enemy, { amount: 12 * upgradeScale, element: 'lightning', weaponId: p.activeWeapon, fromAoe: true, hitPoint: target, stunSec: 0.22 }, ctx);
              previous = target;
            }
            this.audio.play('lightning', 0.65);
          });
        }
      }
      const hasSustainedVisual = ['fire_rain', 'ice_rain', 'acid_arrow_rain', 'chain_lightning'].includes(spec.kind);
      if (!hasSustainedVisual) {
        for (let pulse = 0; pulse < 8; pulse++) {
          this.scheduleSpell(pulse * 260, () => {
            const pulseRadius = radius * (0.45 + (pulse % 4) * 0.16);
            this.spawnMagicRing(groundCenter, pulseRadius, spec.color, 0.95);
            const lift = spec.kind === 'tornado_storm' ? 2.4 + (pulse % 3) * 1.8 : 0.6;
            this.fx.burst(center.clone().add(new THREE.Vector3(0, lift, 0)), spec.color, spec.kind === 'tornado_storm' ? 10 : 6, 4.5, 5, 0.65);
            if (spec.kind === 'tornado_storm') {
              this.fx.spawnVoidFlash(center.clone().add(new THREE.Vector3(0, 1 + (pulse % 3) * 1.5, 0)), 0.35, 1.8, 0.42, spec.color);
            }
          });
        }
      }
      let hits = 0;
      for (const enemy of this.level?.enemies ?? []) {
        if (enemy.dead || enemy.hidden || !enemy.active) continue;
        const dist = Math.hypot(enemy.pos.x - center.x, enemy.pos.z - center.z);
        if (dist > radius + enemy.radius) continue;
        if (spec.kind === 'portal_banish') {
          const enemyFloor = this.physics.getFloorHeight(enemy.pos.x, enemy.pos.y, enemy.pos.z, enemy.radius);
          this.spawnMagicRing(new THREE.Vector3(enemy.pos.x, (enemyFloor > -40 ? enemyFloor : enemy.pos.y) + 0.12, enemy.pos.z), enemy.radius * 2.4, 0x69fff2, 1.8);
        }
        if (spec.kind === 'portal_banish' || spec.kind === 'super_darkness') {
          if (enemy.isBoss) {
            this.applyEnemyDamage(enemy, { amount: 95 * upgradeScale, element: 'dark', weaponId: p.activeWeapon, fromAoe: true, hitPoint: enemy.getCenter() }, ctx);
          } else {
            this.applyEnemyDamage(enemy, { amount: 9999, element: 'dark', weaponId: p.activeWeapon, fromAoe: true, hitPoint: enemy.getCenter() }, ctx);
          }
        } else {
          const element = spec.kind.includes('fire') ? 'fire'
            : spec.kind.includes('ice') || spec.kind.includes('frost') ? 'ice'
            : spec.kind.includes('acid') ? 'acid'
            : spec.kind.includes('lightning') || spec.kind.includes('tornado') ? 'lightning'
            : 'physical';
          this.applyEnemyDamage(enemy, {
            amount: (spec.kind.includes('piercer') ? 105 : 58) * upgradeScale,
            element,
            weaponId: p.activeWeapon,
            fromAoe: true,
            hitPoint: enemy.getCenter(),
            burnSec: element === 'fire' ? 3 : undefined,
            poisonSec: element === 'acid' ? 4 : undefined,
            freezeSec: element === 'ice' ? 2 : undefined,
            stunSec: element === 'lightning' ? 1.2 : undefined,
          }, ctx);
        }
        hits++;
      }
      this.fx.spawnVoidFlash(center, 0.6, radius, 0.65, spec.color);
      this.audio.play(spec.kind.includes('fire') ? 'fireball' : spec.kind.includes('ice') ? 'ice' : spec.kind.includes('acid') ? 'acid' : spec.kind.includes('darkness') || spec.kind.includes('banish') ? 'portal_shot' : 'lightning', 1.15);
      this.renderer.addShake(0.32);
      this.showBanner(`${spec.nameRu} · −${spec.manaCost} маны${hits ? ` · целей: ${hits}` : ''}`, 'gold', 2.2);
    }
    return true;
  }

  private tryFire(altMode: boolean): void {
    const p = this.player;
    if (p.fireCooldown > 0 || p.reloadTimer > 0 || !this.level) return;
    const prog = p.weapons[p.activeWeapon];
    const spec = resolveWeaponSpec(p.activeWeapon, prog, p.mana, altMode, p.staffAltMode);

    if (p.mana < spec.manaCost) {
      if (this.input.fireJustPressed || this.input.altJustPressed) {
        this.showBanner('Недостаточно маны!', 'warn', 1.5);
        this.audio.play('error', 0.5);
      }
      return;
    }

    if (p.activeWeapon === 'crossbow') {
      const cost = spec.boltCost ?? 1;
      if (p.getTotalBolts() < cost) {
        if (this.input.fireJustPressed || this.input.altJustPressed) {
          this.audio.play('empty_click');
          this.showBanner(
            p.getTotalBolts() === 0
              ? 'Стрелы закончились! Ищите колчаны на локации.'
              : 'Для тройного залпа нужно 3 стрелы!',
            'warn',
            1.9
          );
        }
        return;
      }
      if (prog.stage >= 2 && p.crossbowAmmo === 0 && p.crossbowReserve > 0) {
        p.reloadTimer = spec.reloadSec ?? 1.25;
        this.audio.play('reload');
        return;
      }
      p.consumeBolts(cost);
      if (prog.stage >= 2 && p.crossbowAmmo <= 0 && p.crossbowReserve > 0) {
        p.reloadTimer = spec.reloadSec ?? 1.25;
        this.audio.play('reload');
      }
    }

    p.mana -= spec.manaCost;
    p.fireCooldown = spec.cooldown;
    const comboStep = p.triggerAttackAnim(altMode, spec.cooldown);
    this.audio.play(spec.sfx);
    this.renderer.vmFlashLight.color.setHex(spec.color);
    this.renderer.vmFlashLight.intensity = spec.fireWave ? 16 : spec.mode === 'melee' ? (spec.element === 'fire' ? 7 : 2.5) : 9;

    const element: ElementType = p.statuses.fireImbue > 0 && spec.element === 'physical' ? 'fire' : spec.element;
    const dmg = spec.damageMin + Math.random() * (spec.damageMax - spec.damageMin);
    const eye = p.getEyePos();
    const dir = p.getForward();
    const ctx = this.makeCombatContext();

    if (spec.mode === 'melee' || spec.mode === 'cone') {
      const cosLimit = spec.mode === 'cone' ? 0.58 : 0.66;
      const flatDir = new THREE.Vector3(dir.x, 0, dir.z);
      if (flatDir.lengthSq() < 0.001) flatDir.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      flatDir.normalize();
      const rightVec = new THREE.Vector3(-flatDir.z, 0, flatDir.x);

      if (spec.mode === 'cone') {
        // Bold, unmistakable close-range flame eruption from both gauntlets
        for (let i = 0; i < 5; i++) {
          const spread = (i - 2) * 0.55;
          const dist = 1.6 + (i % 2) * 1.1;
          const fp = p.pos.clone().addScaledVector(flatDir, dist).addScaledVector(rightVec, spread);
          const fy = this.physics.getFloorHeight(fp.x, p.pos.y + 1.0, fp.z, 0.2);
          if (fy > -40) fp.y = fy;
          this.fx.spawnFlamePillar(fp, 1.55 + (spec.stage - 2) * 0.35, 0.52, 0.42);
        }
        this.fx.burst(eye.clone().addScaledVector(dir, 1.8).add(new THREE.Vector3(0, -0.25, 0)), 0xff9d2e, 16, 8.5, -2.0, 1.45);
        this.renderer.addShake(0.16);
      } else if (spec.id === 'fists' && element === 'fire') {
        // Visible fiery punch flare in front of the striking gauntlet
        const fxPos = eye.clone().addScaledVector(dir, 1.45).add(new THREE.Vector3(0, -0.15, 0));
        this.fx.burst(fxPos, comboStep === 2 ? 0xffd166 : 0xff6b1a, comboStep === 2 ? 12 : 7, 5.2, -1.5, comboStep === 2 ? 1.25 : 0.95);
      }

      const preHitIds = new Set<string>();
      let hitAny = false;
      for (const e of this.level.enemies) {
        if (e.dead || e.hidden || !e.active) continue;
        const toE = e.getCenter().sub(eye);
        const dist = toE.length();
        if (dist <= spec.range + e.radius && toE.normalize().dot(dir) >= cosLimit) {
          this.applyEnemyDamage(e, {
            amount: spec.id === 'fists' && comboStep === 2 ? dmg * 1.2 : dmg,
            element,
            hitPoint: eye.clone().addScaledVector(dir, Math.min(dist, spec.range)),
            isMelee: spec.isMeleeKill,
            isStaff: spec.isStaffKill,
            weaponId: spec.id,
            burnSec: spec.burnSec,
            knockDir: dir,
            knockForce: (spec.knockForce ?? 5) * (comboStep === 2 ? 1.35 : 1),
          }, ctx);
          preHitIds.add(e.id);
          hitAny = true;
          if (spec.mode === 'melee') {
            this.renderer.addShake(comboStep === 2 ? 0.11 : 0.06);
            break;
          }
        }
      }
      // Also hit nearby puzzle targets (E/F/G)
      for (const pz of this.level.puzzles) {
        if (pz.activated) continue;
        if (pz.puzzleType !== 'E' && pz.puzzleType !== 'F' && pz.puzzleType !== 'G') continue;
        const center = pz.pos.clone().add(new THREE.Vector3(0, pz.puzzleType === 'E' ? pz.size[1] * 0.5 : 1.5, 0));
        const toP = center.sub(eye);
        const dist = toP.length();
        const extra = pz.puzzleType === 'E' ? Math.max(pz.size[0], pz.size[2]) * 0.45 : 0.9;
        if (dist <= spec.range + extra && toP.normalize().dot(dir) >= 0.45) {
          this.hitPuzzleNode(pz, dmg, element);
          preHitIds.add(pz.id);
          hitAny = true;
        }
      }

      // Launch forward ground-igniting fire wave on upgraded fists (RMB, or 3rd-hit uppercut on stage III–IV!)
      if (spec.fireWave) {
        const startPos = p.pos.clone().addScaledVector(flatDir, 1.15);
        const fy = this.physics.getFloorHeight(startPos.x, p.pos.y + 1.0, startPos.z, 0.2);
        if (fy > -40 && Math.abs(fy - p.pos.y) < 2.2) startPos.y = fy;
        this.fx.spawnFireWave({
          pos: startPos,
          dir: flatDir,
          speed: spec.fireWave.speed,
          maxDist: spec.fireWave.distance,
          width: spec.fireWave.width,
          height: spec.fireWave.height,
          damage: dmg,
          burnSec: spec.burnSec ?? 3.5,
          knockForce: spec.knockForce ?? 5.5,
          poolDps: spec.fireWave.poolDps,
          poolDuration: spec.fireWave.poolDuration,
          weaponId: spec.id,
          isMelee: true,
          preHitIds,
        });
      } else if (spec.id === 'fists' && spec.stage >= 3 && comboStep === 2) {
        const startPos = p.pos.clone().addScaledVector(flatDir, 1.1);
        const fy = this.physics.getFloorHeight(startPos.x, p.pos.y + 1.0, startPos.z, 0.2);
        if (fy > -40 && Math.abs(fy - p.pos.y) < 2.2) startPos.y = fy;
        this.audio.play('fireball', 0.65);
        this.fx.spawnFireWave({
          pos: startPos,
          dir: flatDir,
          speed: 16.5,
          maxDist: spec.stage === 4 ? 9.0 : 6.8,
          width: spec.stage === 4 ? 2.5 : 2.0,
          height: spec.stage === 4 ? 1.65 : 1.35,
          damage: dmg * 0.75,
          burnSec: spec.burnSec ?? 3.0,
          knockForce: 5.0,
          poolDps: spec.stage === 4 ? 7 : 5,
          poolDuration: 2.6,
          weaponId: 'fists',
          isMelee: true,
          preHitIds,
        });
      }

      if (!hitAny && spec.mode === 'melee') {
        const ray = this.physics.raycast(eye, dir, spec.range);
        if (ray) this.fx.burst(ray.point, spec.color, 6, 3.5, 8, 0.7);
      }
    } else if (spec.mode === 'chain') {
      // Storm Staff chain lightning!
      let primary: Enemy | null = null;
      let bestScore = Infinity;
      for (const e of this.level.enemies) {
        if (e.dead || e.hidden || !e.active) continue;
        const toE = e.getCenter().sub(eye);
        const dist = toE.length();
        if (dist > spec.range) continue;
        const dot = toE.clone().normalize().dot(dir);
        if (dot > 0.86) {
          const score = dist * (1.2 - dot);
          if (score < bestScore) {
            bestScore = score;
            primary = e;
          }
        }
      }
      const start = eye.clone().addScaledVector(dir, 0.6).add(new THREE.Vector3(0, -0.15, 0));
      if (primary) {
        const hitSet = new Set<string>([primary.id]);
        let cur: Enemy = primary;
        let from = start;
        for (let hop = 0; hop < 3; hop++) {
          const c = cur.getCenter();
          this.fx.spawnBeam(from, c, 0x70e4ff);
          this.applyEnemyDamage(cur, {
            amount: dmg * (hop === 0 ? 1 : 0.7),
            element: 'lightning',
            hitPoint: c,
            isStaff: true,
            weaponId: 'staff',
            stunSec: spec.stunSec,
          }, ctx);
          from = c;
          let next: Enemy | null = null;
          let nd = 10;
          for (const e of this.level.enemies) {
            if (e.dead || e.hidden || !e.active || hitSet.has(e.id)) continue;
            const d = e.getCenter().distanceTo(c);
            if (d < nd) {
              nd = d;
              next = e;
            }
          }
          if (!next) break;
          hitSet.add(next.id);
          cur = next;
        }
      } else {
        // Also check puzzle crystal/totem/bell along aim
        const end = eye.clone().addScaledVector(dir, spec.range);
        this.fx.spawnBeam(start, end, 0x70e4ff);
        for (const pz of this.level.puzzles) {
          if (pz.activated || (pz.puzzleType !== 'F' && pz.puzzleType !== 'G' && pz.puzzleType !== 'E')) continue;
          const c = pz.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
          const toP = c.sub(eye);
          if (toP.length() <= spec.range && toP.normalize().dot(dir) > 0.92) {
            this.hitPuzzleNode(pz, dmg, 'lightning');
          }
        }
      }
    } else if (spec.mode === 'tornado') {
      const spawnPos = p.pos.clone().add(new THREE.Vector3(dir.x, 0, dir.z).normalize().multiplyScalar(2.0));
      this.fx.spawnTornado(spawnPos, dir, spec.speed ?? 7.2, spec.aoeRadius ?? 4.2, dmg, spec.stunSec ?? 1.0, 4.8);
      this.renderer.addShake(0.12);
    } else if (spec.mode === 'wave') {
      this.spawnProjectile({
        fromPlayer: true,
        pos: eye.clone().addScaledVector(dir, 0.9).add(new THREE.Vector3(0, -0.22, 0)),
        vel: dir.clone().multiplyScalar(spec.speed ?? 24),
        damage: dmg,
        element,
        color: spec.color,
        radius: 1.55,
        life: 1.55,
        piercing: true,
        knockForce: spec.knockForce ?? 11,
        stunSec: spec.stunSec,
        weaponId: spec.id,
        isStaffKill: true,
        isWave: true,
      });
      this.renderer.addShake(0.1);
    } else {
      const count = spec.projectileCount ?? 1;
      const spread = spec.spread ?? 0;
      const right = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
      for (let i = 0; i < count; i++) {
        const idxOff = count === 1 ? 0 : i - (count - 1) * 0.5;
        const off = idxOff * spread;
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), off);
        const sideShift = spec.id === 'crossbow' && count > 1 ? idxOff * 0.14 : 0;
        this.spawnProjectile({
          fromPlayer: true,
          pos: eye.clone().addScaledVector(dir, 0.55).addScaledVector(right, sideShift).add(new THREE.Vector3(0, -0.08, 0)),
          vel: d.multiplyScalar(spec.speed ?? 32),
          damage: dmg,
          element,
          color: element === 'fire' && spec.element === 'physical' ? 0xff6d00 : spec.color,
          radius: spec.isBlackHoleOrb ? 0.38 : spec.isIceOrb ? 0.34 : spec.isDarkOrb ? 0.24 : spec.aoeRadius ? 0.28 : 0.17,
          gravity: spec.gravity,
          life: spec.projLife,
          aoeRadius: spec.aoeRadius,
          burnSec: spec.burnSec,
          poisonSec: spec.poisonSec,
          poisonDps: spec.poisonDps,
          freezeSec: spec.freezeSec,
          slowSec: spec.slowSec,
          brittleSec: spec.brittleSec,
          brittleMult: spec.brittleMult,
          stunSec: spec.stunSec,
          acidPool: spec.acidPool,
          chainOnHit: spec.chainOnHit,
          knockForce: spec.knockForce,
          teleportEnemies: spec.teleportEnemies,
          weaponId: spec.id,
          isStaffKill: spec.isStaffKill,
          isCrossbowKill: spec.isCrossbowKill,
          isBolt: spec.id === 'crossbow',
          isIceOrb: spec.isIceOrb,
          isEnergyOrb: spec.isEnergyOrb,
          isDarkOrb: spec.isDarkOrb,
          isBlackHoleOrb: spec.isBlackHoleOrb,
          lifestealPct: spec.lifestealPct,
          blackHoleRadius: spec.blackHoleRadius,
          blackHoleDuration: spec.blackHoleDuration,
          blackHoleCollapseDmg: spec.blackHoleCollapseDmg,
        });
      }
      if (spec.id === 'crossbow' && altMode) this.renderer.addShake(0.12);
    }
  }

  private applyEnemyDamage(e: Enemy, info: DamageInfo, ctx: CombatContext): void {
    const res = e.takeDamage(info, ctx);
    const hp = info.hitPoint ?? e.getCenter();
    if (res.blocked) {
      this.hitMarker = 'blocked';
      this.hitMarkerTimer = 0.18;
      if (res.label) {
        const txt = res.immune ? `ИММУНИТЕТ (${ELEMENT_LABELS[info.element].name})` : res.label;
        this.addFloat(hp, txt, res.immune ? '#cbd5e1' : '#e879f9');
      }
      return;
    }

    const burstCol = res.brittleHit ? 0xa8f5ff : res.weakpoint ? 0xffe066 : res.elementWeak ? 0x5ef2ff : info.element === 'acid' ? 0x7dff42 : info.element === 'fire' ? 0xff7722 : 0xff5544;
    this.fx.burst(hp, burstCol, res.brittleHit ? 10 : 7, 4.8, 9, 0.75);
    this.hitMarker = res.weakpoint ? 'crit' : res.elementWeak || res.brittleHit ? 'weak' : 'hit';
    this.hitMarkerTimer = 0.16;
    this.audio.play(res.brittleHit ? 'shatter' : res.weakpoint || res.elementWeak ? 'crit' : 'hit', 0.75);
    this.addFloat(
      hp,
      res.label ? `${res.label} -${res.dealt}` : `-${res.dealt}${res.weakpoint ? '!' : ''}`,
      res.resisted ? '#94a3b8' : res.brittleHit ? '#a5f3fc' : res.weakpoint ? '#fde047' : res.elementWeak ? '#67e8f9' : '#ffffff'
    );

    // Dark Matter life-drain: absorb part of dealt damage straight back into player HP!
    if (info.lifestealPct && info.lifestealPct > 0 && res.dealt > 0) {
      const heal = Math.max(2, Math.round(res.dealt * info.lifestealPct));
      this.fx.spawnSiphonOrb(hp, info.fromAoe ? 1 : 2);
      if (!info.fromAoe) {
        const handPos = this.player.getEyePos().addScaledVector(this.player.getForward(), 0.55).add(new THREE.Vector3(0, -0.22, 0));
        this.fx.spawnBeam(hp, handPos, 0xe879f9);
      }
      if (this.player.hp < this.player.maxHp) {
        const gained = Math.min(this.player.maxHp - this.player.hp, heal);
        this.player.hp += gained;
        this.player.healFlash = Math.max(this.player.healFlash, 0.24);
        this.addFloat(hp.clone().add(new THREE.Vector3(0, 0.55, 0)), `+${Math.ceil(gained)} ОЗ`, '#f472b6');
      }
    }

    if (res.weakpoint) this.player.stats.weakpointHits++;
    if (res.killed && e.isBoss && !this.countedKills.has(e.id)) {
      this.countedKills.add(e.id);
      this.player.stats.totalKills++;
      this.player.stats.bossesKilled++;
      if (info.isMelee) this.player.stats.meleeKills++;
      if (info.isStaff) this.player.stats.staffKills++;
      if (info.isCrossbow) this.player.stats.crossbowKills++;
      if (this.levelIndex >= 4 && !e.usedNonFistsAgainst) {
        this.player.stats.fistsOnlyBossKilled = true;
        this.showBanner('Достижение! Босс побеждён только перчатками!', 'gold', 4.5);
      }
    }

    this.checkUpgrades();
  }

  private checkUpgrades(): void {
    const prevXbowStage = this.player.weapons.crossbow.stage;
    const msgs = evaluateWeaponUpgrades(this.player.weapons, this.player.parts, this.player.stats);
    if (msgs.length > 0) {
      if (this.player.weapons.crossbow.stage > prevXbowStage && this.player.weapons.crossbow.stage >= 2) {
        // Newly mounted magazine comes with a small starter clip of 8 bolts and loads from reserve
        this.player.crossbowReserve = Math.min(this.player.crossbowMaxReserve, this.player.crossbowReserve + 8);
        this.player.finishReload();
      }
      this.player.syncViewmodel(true);
      this.audio.play('page', 0.9);
      this.showBanner(msgs[msgs.length - 1], 'gold', 4.5);
    }
  }

  private hitPuzzleNode(pz: PuzzleNode, dmg: number, element: ElementType): void {
    if (pz.activated) return;
    if (pz.puzzleType === 'E') {
      pz.hp -= dmg;
      this.fx.burst(pz.pos.clone().add(new THREE.Vector3(0, pz.size[1] * 0.5, 0)), pz.isCrate ? 0x9c6b3b : 0x9e8364, 10, 5, 12, 1.0);
      this.audio.play('hit', 0.9);
      if (pz.hp <= 0) {
        pz.activated = true;
        pz.mesh.visible = false;
        if (pz.colliderId) this.physics.setBoxEnabled(pz.colliderId, false);
        const burstCol = pz.isCrate ? 0x9c6b3b : pz.isVoidWall ? 0xa855f7 : 0xb8966e;
        this.fx.burst(pz.pos.clone().add(new THREE.Vector3(0, pz.size[1] * 0.5, 0)), burstCol, 24, 7.5, 14, 1.3);
        this.audio.play('crumble', 1.0);
        this.renderer.addShake(0.16);
        // Wake up any hidden Stalker guardian lurking right behind the shattered wall!
        if (!pz.isCrate && this.level) {
          let woke = false;
          for (const e of this.level.enemies) {
            if (!e.dead && e.isHiddenGuard() && e.state === 'idle' && e.pos.distanceTo(pz.pos) <= 10.5) {
              e.state = 'chase';
              woke = true;
            }
          }
          if (woke) this.audio.play('growl', 0.95);
        }
        pz.onActivate?.();
      }
    } else if (pz.puzzleType === 'F') {
      if (element === pz.requiredElement) {
        pz.setCrystalLit(true);
        this.audio.play('crystal', 1.0);
        this.fx.burst(pz.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), 0xffffff, 18, 6, 2, 1.0);
        pz.onActivate?.();
      } else {
        this.audio.play('error', 0.6);
        const need = ELEMENT_LABELS[pz.requiredElement ?? 'fire'].name;
        this.showBanner(`Нужна магия стихии: ${need}!`, 'warn', 2.4);
      }
    } else if (pz.puzzleType === 'G') {
      if (pz.isBell) {
        pz.ringBell();
        this.audio.play('bell', 1.1);
        this.fx.burst(pz.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), 0xffe066, 16, 6, 2);
        pz.onActivate?.();
      } else {
        pz.hp -= dmg;
        this.fx.burst(pz.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), 0xd9d0be, 10, 5, 10);
        this.audio.play('hit', 0.9);
        if (pz.hp <= 0) {
          pz.activated = true;
          pz.mesh.visible = false;
          if (pz.colliderId) this.physics.setBoxEnabled(pz.colliderId, false);
          this.audio.play('totem', 1.0);
          this.fx.burst(pz.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), 0xff6655, 22, 7, 10, 1.2);
          pz.onActivate?.();
        }
      }
    }
  }

  private updateProjectiles(dt: number, ctx: CombatContext): void {
    const lvl = this.level!;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.gravity) pr.vel.y -= pr.gravity * dt;
      const moveDist = pr.vel.length() * dt;
      const subSteps = Math.max(1, Math.min(5, Math.ceil(moveDist / 0.55)));
      const subDt = dt / subSteps;

      let hit = pr.life <= 0;
      let hitEnemy: Enemy | null = null;

      for (let s = 0; s < subSteps && !hit; s++) {
        pr.pos.addScaledVector(pr.vel, subDt);

        if (pr.fromPlayer) {
          for (const e of lvl.enemies) {
            if (pr.piercing && pr.hitIds.has(e.id)) continue;
            if (e.checkHit(pr.pos, pr.radius)) {
              if (pr.piercing) {
                pr.hitIds.add(e.id);
                this.applyEnemyDamage(e, {
                  amount: pr.damage,
                  element: pr.element,
                  hitPoint: e.getCenter(),
                  weaponId: pr.weaponId,
                  isStaff: pr.isStaffKill,
                  stunSec: pr.stunSec,
                  knockDir: pr.vel.clone().setY(0).normalize(),
                  knockForce: pr.knockForce,
                  fromAoe: true,
                }, ctx);
              } else {
                hitEnemy = e;
                hit = true;
                break;
              }
            }
          }
          if (!hit) {
            for (const pz of lvl.puzzles) {
              if (pz.activated || (pz.puzzleType !== 'E' && pz.puzzleType !== 'F' && pz.puzzleType !== 'G')) continue;
              if (pr.piercing && pr.hitIds.has(pz.id)) continue;
              const [w, h, d] = pz.puzzleType === 'E' ? pz.size : [1.8, 3.2, 1.8];
              if (
                Math.abs(pr.pos.x - pz.pos.x) <= w * 0.5 + pr.radius &&
                Math.abs(pr.pos.z - pz.pos.z) <= d * 0.5 + pr.radius &&
                pr.pos.y >= pz.pos.y - 0.2 &&
                pr.pos.y <= pz.pos.y + h + 0.3
              ) {
                this.hitPuzzleNode(pz, pr.damage, pr.element);
                if (pr.piercing) pr.hitIds.add(pz.id);
                else {
                  hit = true;
                  break;
                }
              }
            }
          }
        } else {
          // Enemy projectile vs player (respecting Korax Phase 1 center safe zone!)
          const inSafe =
            pr.ignoreCenterSafe &&
            Math.hypot(this.player.pos.x - pr.ignoreCenterSafe.x, this.player.pos.z - pr.ignoreCenterSafe.z) <= pr.ignoreCenterSafe.r;
          const dx = pr.pos.x - this.player.pos.x;
          const dz = pr.pos.z - this.player.pos.z;
          if (!inSafe && dx * dx + dz * dz <= (this.player.radius + pr.radius) ** 2 && pr.pos.y >= this.player.pos.y && pr.pos.y <= this.player.pos.y + this.player.height) {
            this.damagePlayer(pr.damage, {
              burnSec: pr.burnSec,
              poisonSec: pr.poisonSec,
              slowSec: pr.slowSec,
              stunSec: pr.stunSec,
              fromBoss: pr.fromBoss,
            });
            hit = true;
          }
        }

        if (!hit && this.physics.pointHitsSolid(pr.pos.x, pr.pos.y, pr.pos.z, 0.04)) {
          hit = true;
        }
      }
      pr.mesh.position.copy(pr.pos);
      if (pr.isIceOrb || pr.isDarkOrb || pr.isBlackHoleOrb || pr.isEnergyOrb || pr.isFireOrb) {
        pr.mesh.rotation.x += dt * (pr.isBlackHoleOrb ? 8 : pr.isEnergyOrb ? 11 : 5);
        pr.mesh.rotation.y += dt * (pr.isBlackHoleOrb ? 10 : pr.isEnergyOrb ? 14 : pr.isFireOrb ? 9 : 6);
        if (pr.isEnergyOrb && Math.random() < 0.28) this.fx.burst(pr.pos, 0x9cf4ff, 1, 2.5, 0, 0.22);
        if (pr.isFireOrb && Math.random() < 0.8) this.fx.burst(pr.pos, Math.random() < 0.5 ? 0xff7b18 : 0xffd35b, 1, 2.8, 0, 0.25);
        if ((pr.isDarkOrb || pr.isBlackHoleOrb) && Math.random() < 0.55) {
          this.fx.burst(pr.pos, pr.isBlackHoleOrb ? 0xd946ef : 0x9333ea, 1, 1.8, 0, 0.55);
        }
      } else if (pr.isWave && Math.random() < 0.6) {
        this.fx.burst(pr.pos, pr.color, 1, 2.5, 0, 0.7);
      }

      if (hit) {
        if (pr.fromPlayer && pr.isBlackHoleOrb) {
          // Deploy the Dark Matter gravitator / black hole slightly above the floor & clear of walls
          const back = pr.vel.clone().normalize().multiplyScalar(hitEnemy ? 0 : -0.65);
          const bp = pr.pos.clone().add(back);
          const fy = this.physics.getFloorHeight(bp.x, bp.y + 1.5, bp.z, 0.25);
          if (fy > -40) bp.y = Math.max(fy + 1.55, Math.min(bp.y, fy + 3.2));
          if (this.fx.blackHoles.length >= 2) {
            const evicted = this.fx.blackHoles[0];
            for (const e of lvl.enemies) {
              if (!e.dead && evicted.capturedIds.has(e.id)) {
                e.voidCaptured = false;
                e.rig.root.scale.setScalar(e.baseScale);
              }
            }
          }
          this.fx.spawnBlackHole(bp, pr.blackHoleRadius, pr.damage, pr.blackHoleCollapseDmg, pr.blackHoleDuration, pr.lifestealPct);
          this.renderer.addShake(0.18);
          this.projGroup.remove(pr.mesh);
          pr.dispose();
          this.projectiles.splice(i, 1);
          continue;
        }
        if (pr.fromPlayer) {
          if (hitEnemy) {
            this.applyEnemyDamage(hitEnemy, {
              amount: pr.damage,
              element: pr.element,
              hitPoint: pr.pos,
              weaponId: pr.weaponId,
              isStaff: pr.isStaffKill,
              isCrossbow: pr.isCrossbowKill,
              burnSec: pr.burnSec,
              poisonSec: pr.poisonSec,
              poisonDps: pr.poisonDps,
              freezeSec: pr.freezeSec,
              slowSec: pr.slowSec,
              brittleSec: pr.brittleSec,
              brittleMult: pr.brittleMult,
              stunSec: pr.stunSec,
              lifestealPct: pr.lifestealPct,
              knockDir: pr.knockForce ? pr.vel.clone().setY(0).normalize() : undefined,
              knockForce: pr.knockForce,
            }, ctx);
            if (pr.chainOnHit) {
              let hops = 0;
              const from = hitEnemy.getCenter();
              for (const other of lvl.enemies) {
                if (other === hitEnemy || other.dead || other.hidden || !other.active) continue;
                if (other.getCenter().distanceTo(from) <= 9.5) {
                  this.fx.spawnBeam(from, other.getCenter(), 0x9ef4ff);
                  this.fx.burst(other.getCenter(), 0xffffff, 6, 4.2, 0, 0.32);
                  this.audio.play('lightning', 0.8);
                  this.applyEnemyDamage(other, {
                    amount: pr.damage * 0.6,
                    element: 'lightning',
                    hitPoint: other.getCenter(),
                    weaponId: 'staff',
                    isStaff: true,
                    stunSec: 0.6,
                    fromAoe: true,
                  }, ctx);
                  if (++hops >= 2) break;
                }
              }
            }
          }
          if (pr.aoeRadius > 0) {
            this.fx.burst(pr.pos, pr.color, 18, 7, 8, 1.25);
            if (pr.element === 'fire' || pr.element === 'arcane') this.audio.play('explosion', 0.65);
            else if (pr.isIceOrb) this.audio.play('shatter', 0.65);
            for (const e of lvl.enemies) {
              if (e.dead || e.hidden || !e.active || e === hitEnemy) continue;
              if (e.getCenter().distanceTo(pr.pos) <= pr.aoeRadius + e.radius) {
                this.applyEnemyDamage(e, {
                  amount: pr.damage * 0.85,
                  element: pr.element,
                  hitPoint: e.getCenter(),
                  weaponId: pr.weaponId,
                  isStaff: pr.isStaffKill,
                  burnSec: pr.burnSec,
                  poisonSec: pr.poisonSec,
                  poisonDps: pr.poisonDps,
                  freezeSec: pr.freezeSec,
                  slowSec: pr.slowSec,
                  brittleSec: pr.brittleSec,
                  brittleMult: pr.brittleMult,
                  stunSec: pr.stunSec,
                  fromAoe: true,
                }, ctx);
                if (pr.teleportEnemies && !e.isBoss && !e.dead) {
                  const a = Math.random() * Math.PI * 2;
                  const tx = e.pos.x + Math.cos(a) * 11;
                  const tz = e.pos.z + Math.sin(a) * 11;
                  if (!this.physics.pointHitsSolid(tx, e.pos.y + 1, tz, 0.6)) {
                    e.pos.x = tx;
                    e.pos.z = tz;
                    e.stunTimer = 2.0;
                    this.fx.burst(e.getCenter(), 0xc084fc, 12, 5, 0);
                  }
                }
              }
            }
            for (const pz of lvl.puzzles) {
              if (!pz.activated && (pz.puzzleType === 'E' || pz.puzzleType === 'F' || pz.puzzleType === 'G')) {
                if (pz.pos.distanceTo(pr.pos) <= pr.aoeRadius + 1.2) {
                  this.hitPuzzleNode(pz, pr.damage, pr.element);
                }
              }
            }
          } else {
            this.fx.burst(pr.pos, pr.color, 5, 3, 6, 0.6);
          }
          if (pr.acidPool || pr.firePool) {
            const fy = this.physics.getFloorHeight(pr.pos.x, pr.pos.y + 1.0, pr.pos.z, 0.2);
            if (fy > -40) {
              this.fx.spawnPool(new THREE.Vector3(pr.pos.x, fy, pr.pos.z), 2.3, pr.acidPool ? 'acid' : 'fire', true, 5, 5.0, pr.weaponId);
            }
          }
        } else {
          if (pr.aoeRadius > 0) {
            this.fx.burst(pr.pos, pr.color, 12, 5.5, 8, 1.0);
            if (this.player.pos.distanceTo(pr.pos) <= pr.aoeRadius + 0.4) {
              this.damagePlayer(pr.damage * 0.75, { burnSec: pr.burnSec, slowSec: pr.slowSec, fromBoss: pr.fromBoss });
            }
          }
          if (pr.firePool) {
            const fy = this.physics.getFloorHeight(pr.pos.x, pr.pos.y + 1.0, pr.pos.z, 0.2);
            if (fy > -40) {
              this.fx.spawnPool(new THREE.Vector3(pr.pos.x, fy, pr.pos.z), 1.9, 'fire', false, 6, 3.5);
            }
          }
        }
        this.projGroup.remove(pr.mesh);
        pr.dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateFireWaves(dt: number, ctx: CombatContext): void {
    const lvl = this.level!;
    for (let i = this.fx.fireWaves.length - 1; i >= 0; i--) {
      const w = this.fx.fireWaves[i];
      w.age += dt;
      const totalStep = w.speed * dt;
      const subSteps = Math.max(1, Math.min(4, Math.ceil(totalStep / 0.6)));
      const step = totalStep / subSteps;
      const rightX = -w.dir.z;
      const rightZ = w.dir.x;
      let stopped = false;

      for (let s = 0; s < subSteps && !stopped; s++) {
        w.traveled += step;
        const frac = Math.min(1, w.traveled / Math.max(0.1, w.maxDist));
        const curWidth = w.baseWidth * (0.78 + 0.36 * frac);
        const nx = w.pos.x + w.dir.x * step;
        const nz = w.pos.z + w.dir.z * step;
        const fy = this.physics.getFloorHeight(nx, w.pos.y + 1.35, nz, 0.25);
        const ny = fy > -40 && Math.abs(fy - w.pos.y) <= 1.8 ? fy : w.pos.y;

        // Hit puzzle targets (destructible walls, fire crystals, totems, bells) before wall stop
        for (const pz of lvl.puzzles) {
          if (pz.activated || w.hitIds.has(pz.id)) continue;
          if (pz.puzzleType !== 'E' && pz.puzzleType !== 'F' && pz.puzzleType !== 'G') continue;
          const dx = pz.pos.x - nx;
          const dz = pz.pos.z - nz;
          const along = dx * w.dir.x + dz * w.dir.z;
          const side = dx * rightX + dz * rightZ;
          const extra = pz.puzzleType === 'E' ? Math.max(pz.size[0], pz.size[2]) * 0.45 : 0.9;
          if (Math.abs(along) <= 1.2 + extra && Math.abs(side) <= curWidth * 0.55 + extra && Math.abs(pz.pos.y - ny) < 2.8) {
            w.hitIds.add(pz.id);
            this.hitPuzzleNode(pz, w.damage, 'fire');
          }
        }

        // Stop against solid walls (checked at chest height so wave climbs stairs cleanly)
        if (this.physics.pointHitsSolid(nx, ny + 0.95, nz, 0.16)) {
          this.fx.spawnFlamePillar(w.pos, w.height * 1.15, 0.85, 0.52);
          this.fx.burst(new THREE.Vector3(w.pos.x, w.pos.y + 0.9, w.pos.z), 0xff8822, 16, 7.5, 4, 1.3);
          stopped = true;
          break;
        }

        w.pos.set(nx, ny, nz);

        // Ignite the ground behind the advancing wave + erupting 3D flame pillars!
        if (w.traveled >= w.nextPoolDist) {
          w.nextPoolDist += 1.35;
          this.fx.spawnPool(w.pos, Math.max(1.15, curWidth * 0.48), 'fire', true, w.poolDps, w.poolDuration, w.weaponId);
          for (const sideFrac of [-0.34, 0, 0.34]) {
            const px = w.pos.x + rightX * curWidth * sideFrac;
            const pz = w.pos.z + rightZ * curWidth * sideFrac;
            this.fx.spawnFlamePillar(
              new THREE.Vector3(px, w.pos.y, pz),
              w.height * (sideFrac === 0 ? 1.05 : 0.78),
              0.45 + curWidth * 0.08,
              0.48
            );
          }
          this.fx.burst(new THREE.Vector3(w.pos.x, w.pos.y + 0.65, w.pos.z), 0xffd166, 4, 5.5, -3.5, 0.95);
        }

        // Damage & ignite close and medium-range monsters swept by the wave
        for (const e of lvl.enemies) {
          if (e.dead || e.hidden || !e.active || w.hitIds.has(e.id)) continue;
          const dx = e.pos.x - w.pos.x;
          const dz = e.pos.z - w.pos.z;
          const along = dx * w.dir.x + dz * w.dir.z;
          const side = dx * rightX + dz * rightZ;
          if (
            Math.abs(along) <= 1.35 + e.radius &&
            Math.abs(side) <= curWidth * 0.56 + e.radius &&
            e.pos.y <= w.pos.y + w.height + 1.5 &&
            e.pos.y + e.height >= w.pos.y - 1.0
          ) {
            w.hitIds.add(e.id);
            this.applyEnemyDamage(e, {
              amount: w.damage,
              element: 'fire',
              hitPoint: e.getCenter(),
              weaponId: w.weaponId,
              isMelee: w.isMelee,
              burnSec: w.burnSec,
              knockDir: w.dir,
              knockForce: w.knockForce,
              fromAoe: true,
            }, ctx);
            this.fx.spawnFlamePillar(new THREE.Vector3(e.pos.x, w.pos.y, e.pos.z), w.height * 0.95, 0.6, 0.42);
          }
        }

        if (w.traveled >= w.maxDist) {
          this.fx.spawnFlamePillar(w.pos, w.height * 0.9, 0.72, 0.45);
          this.fx.burst(new THREE.Vector3(w.pos.x, w.pos.y + 0.7, w.pos.z), 0xff6b1a, 12, 6, -1, 1.15);
          stopped = true;
        }
      }

      if (stopped) {
        this.fx.removeFireWaveAt(i);
        continue;
      }

      const frac = Math.min(1, w.traveled / Math.max(0.1, w.maxDist));
      const endFade = frac > 0.8 ? (1 - frac) / 0.2 : 1;
      const widthScale = 0.78 + 0.36 * frac;
      w.mesh.position.copy(w.pos);
      w.mesh.scale.set(widthScale, Math.max(0.25, endFade), 1);
      for (let j = 0; j < w.flames.length; j++) {
        const fl = w.flames[j];
        fl.scale.y = 0.8 + Math.sin(w.age * 24 + j * 1.3) * 0.28;
      }
    }

    // Move the single pooled fire-wave point light to the newest active wave
    if (this.fx.fireWaves.length > 0) {
      const latest = this.fx.fireWaves[this.fx.fireWaves.length - 1];
      this.fx.fireWaveLight.position.set(latest.pos.x, latest.pos.y + 1.45, latest.pos.z);
      this.fx.fireWaveLight.intensity = 28 + Math.sin(this.time * 28) * 5;
    } else if (this.fx.fireWaveLight.intensity > 0) {
      this.fx.fireWaveLight.intensity = Math.max(0, this.fx.fireWaveLight.intensity - dt * 55);
    }
  }

  private updateTornadoes(dt: number, ctx: CombatContext): void {
    const lvl = this.level!;
    for (let i = this.fx.tornadoes.length - 1; i >= 0; i--) {
      const t = this.fx.tornadoes[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.fx.removeTornadoAt(i);
        continue;
      }
      // Gently curve toward nearest living enemy
      let nearest: Enemy | null = null;
      let bestD = 12;
      for (const e of lvl.enemies) {
        if (e.dead || e.hidden || !e.active) continue;
        const d = Math.hypot(e.pos.x - t.pos.x, e.pos.z - t.pos.z);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      if (nearest && bestD > 0.5) {
        const spd = t.vel.length();
        const tx = ((nearest.pos.x - t.pos.x) / bestD) * spd;
        const tz = ((nearest.pos.z - t.pos.z) / bestD) * spd;
        t.vel.x += (tx - t.vel.x) * Math.min(1, dt * 2.2);
        t.vel.z += (tz - t.vel.z) * Math.min(1, dt * 2.2);
      }

      const nx = t.pos.x + t.vel.x * dt;
      const nz = t.pos.z + t.vel.z * dt;
      if (this.physics.pointHitsSolid(nx, t.pos.y + 1.2, nz, 0.45)) {
        // A reverse-only response can trap a tornado oscillating against a wall
        // (and make it look stationary). Try both lateral lanes, then a short
        // forward step; only slow down if every route is blocked.
        const speed = Math.max(4, t.vel.length());
        const forward = t.vel.clone().setY(0).normalize();
        const side = new THREE.Vector3(-forward.z, 0, forward.x);
        const candidates = [
          side.clone().multiplyScalar(speed),
          side.clone().multiplyScalar(-speed),
          forward.clone().multiplyScalar(speed * 0.7),
        ];
        const route = candidates.find((v) => !this.physics.pointHitsSolid(
          t.pos.x + v.x * dt, t.pos.y + 1.2, t.pos.z + v.z * dt, 0.45
        ));
        if (route) {
          t.vel.x += (route.x - t.vel.x) * Math.min(1, dt * 5);
          t.vel.z += (route.z - t.vel.z) * Math.min(1, dt * 5);
          t.pos.x += t.vel.x * dt;
          t.pos.z += t.vel.z * dt;
        } else {
          t.vel.multiplyScalar(0.8);
        }
      } else {
        t.pos.x = nx;
        t.pos.z = nz;
      }
      const fy = this.physics.getFloorHeight(t.pos.x, t.pos.y + 1.5, t.pos.z, 0.3);
      if (fy > -40) t.pos.y += (fy - t.pos.y) * Math.min(1, dt * 8);

      t.spin += dt * 11;
      t.mesh.position.copy(t.pos);
      t.mesh.rotation.y = t.spin;
      const fade = Math.min(1, t.life * 1.6, (t.maxLife - t.life) * 4 + 0.25);
      t.mesh.scale.set(fade, fade, fade);
      if (Math.random() < 0.45) {
        this.fx.burst(new THREE.Vector3(t.pos.x, t.pos.y + 0.8 + Math.random() * 2.4, t.pos.z), 0xcffafe, 1, 4.5, -3, 0.65);
      }

      // Pull & swirl nearby enemies inward
      for (const e of lvl.enemies) {
        if (e.dead || e.hidden || !e.active) continue;
        const dx = t.pos.x - e.pos.x;
        const dz = t.pos.z - e.pos.z;
        const d = Math.hypot(dx, dz);
        if (d <= t.radius + e.radius && Math.abs(e.pos.y - t.pos.y) < 4.5 && !e.isBoss && d > 0.2) {
          e.vel.x += ((dx / d) * 14 - (dz / d) * 8) * dt;
          e.vel.z += ((dz / d) * 14 + (dx / d) * 8) * dt;
          if (!e.flying && e.vel.y < 3.5) e.vel.y += 18 * dt;
        }
      }

      t.tickTimer -= dt;
      if (t.tickTimer <= 0) {
        t.tickTimer = 0.35;
        for (const e of lvl.enemies) {
          if (e.dead || e.hidden || !e.active) continue;
          if (Math.hypot(e.pos.x - t.pos.x, e.pos.z - t.pos.z) <= t.radius + e.radius && Math.abs(e.pos.y - t.pos.y) < 4.5) {
            this.applyEnemyDamage(e, {
              amount: t.dps * 0.35,
              element: 'lightning',
              hitPoint: e.getCenter(),
              weaponId: 'staff',
              isStaff: true,
              stunSec: t.stunSec * 0.6,
              fromAoe: true,
            }, ctx);
          }
        }
      }
    }
  }

  private updateBlackHoles(dt: number, ctx: CombatContext): void {
    const lvl = this.level!;
    const collapseWindow = 0.55;

    for (let i = this.fx.blackHoles.length - 1; i >= 0; i--) {
      const bh = this.fx.blackHoles[i];
      bh.life -= dt;
      const age = bh.maxLife - bh.life;
      const collapsing = bh.life <= collapseWindow;
      const collapseT = collapsing ? Math.min(1, 1 - Math.max(0, bh.life) / collapseWindow) : 0;

      if (collapsing && !bh.collapseSounded) {
        bh.collapseSounded = true;
        this.audio.play('black_hole_collapse', 1.05);
        this.fx.spawnVoidFlash(bh.pos, 3.8, 0.08, collapseWindow * 0.9, 0xe879f9);
      }

      // Animate swirling singularity & inward-spiraling shards
      const spinMult = collapsing ? 2.8 : 1.0;
      bh.diskA.rotation.z += dt * 7.5 * spinMult;
      bh.diskB.rotation.z -= dt * 9.5 * spinMult;
      bh.diskB.rotation.y += dt * 3.2 * spinMult;
      bh.halo.rotation.x += dt * 2.4 * spinMult;
      bh.halo.rotation.y -= dt * 3.1 * spinMult;
      for (const sh of bh.shards) {
        sh.angle += dt * sh.speed * spinMult;
        sh.dist -= dt * (collapsing ? 6.5 : 2.1);
        if (sh.dist < 0.75) sh.dist = collapsing ? 0.75 : 3.6 + Math.random() * 2.6;
        sh.mesh.position.set(Math.cos(sh.angle) * sh.dist, sh.yOff * (sh.dist / 4.2), Math.sin(sh.angle) * sh.dist);
        sh.mesh.rotation.x += dt * 6;
      }

      const openScale = Math.min(1, age / 0.28);
      const pulse = 1 + Math.sin(age * 14) * 0.07;
      const scale = collapsing
        ? Math.max(0.01, (1.18 - collapseT * 1.17))
        : openScale * pulse;
      bh.mesh.scale.setScalar(scale);

      // Pull & capture nearby monsters into the dark sphere
      let capIdx = 0;
      for (const e of lvl.enemies) {
        if (e.dead || e.hidden || !e.active) continue;
        const center = e.getCenter();
        const toBh = new THREE.Vector3().subVectors(bh.pos, center);
        const dist = toBh.length();
        const isCaptured = bh.capturedIds.has(e.id);

        if (e.isBoss) {
          // Gentle gravitational tug on grounded mobile bosses (never swallows/one-shots bosses)
          if (dist <= bh.radius && dist > 2.2 && !e.flying) {
            e.vel.x += (toBh.x / dist) * 5.0 * dt;
            e.vel.z += (toBh.z / dist) * 5.0 * dt;
          }
          continue;
        }

        if (!isCaptured) {
          if (dist > bh.radius + e.radius) continue;
          if (dist > 3.6 && !this.physics.hasLineOfSight(bh.pos, center)) continue;
          e.voidPullTimer = 0.22;
          const pullStr = (9.5 + (1 - Math.min(1, dist / bh.radius)) * 14.5) * (collapsing ? 1.55 : 1.0);
          const nx = toBh.x / Math.max(0.1, dist);
          const nz = toBh.z / Math.max(0.1, dist);
          const ny = toBh.y / Math.max(0.1, dist);
          // Spiral inward + lift off the ground
          const pullVel = new THREE.Vector3(
            nx * pullStr - nz * 4.2,
            ny * pullStr * 0.75 + 1.2,
            nz * pullStr + nx * 4.2
          );
          this.physics.moveCylinder(e.pos, pullVel, e.radius * 0.8, e.height * 0.8, dt, 0.7, true);
          e.rig.root.position.copy(e.pos);
          e.yaw += dt * 7.5;
          e.rig.body.rotation.y = e.yaw;
          e.rig.body.rotation.z = Math.sin(age * 12 + dist) * 0.35;
          const shrink = THREE.MathUtils.clamp(0.45 + (dist / bh.radius) * 0.55, 0.45, 1.0);
          e.rig.root.scale.setScalar(e.baseScale * shrink);

          const captureDist = collapsing ? 4.4 : 2.65;
          if (e.getCenter().distanceTo(bh.pos) <= captureDist) {
            bh.capturedIds.add(e.id);
            e.voidCaptured = true;
            this.fx.burst(e.getCenter(), 0xe879f9, 5, 3.2, 0, 0.7);
          }
        } else {
          // Trapped inside the swirling dark sphere: orbit tightly, tumble, and shrink into the singularity!
          capIdx++;
          e.voidPullTimer = 0.25;
          e.voidCaptured = true;
          const orbitAng = age * (9 + (capIdx % 3) * 2.5) + capIdx * 1.7;
          const orbitR = collapsing ? (1 - collapseT) * 0.75 : 0.65 + (capIdx % 3) * 0.22;
          const target = new THREE.Vector3(
            bh.pos.x + Math.cos(orbitAng) * orbitR,
            bh.pos.y - e.height * 0.22 + Math.sin(orbitAng * 1.6) * orbitR * 0.45,
            bh.pos.z + Math.sin(orbitAng) * orbitR
          );
          e.pos.lerp(target, Math.min(1, dt * 14));
          e.rig.root.position.copy(e.pos);
          e.rig.body.rotation.y += dt * 14;
          e.rig.body.rotation.x += dt * 9;
          const sc = collapsing ? Math.max(0.02, 0.42 * (1 - collapseT)) : 0.42 + Math.sin(age * 16 + capIdx) * 0.05;
          e.rig.root.scale.setScalar(e.baseScale * sc);
        }
      }

      // Periodic dark-matter crush damage on bosses & uncaptured enemies inside the gravity well
      bh.tickTimer -= dt;
      if (bh.tickTimer <= 0 && !collapsing) {
        bh.tickTimer = 0.42;
        for (const e of lvl.enemies) {
          if (e.dead || e.hidden || !e.active || bh.capturedIds.has(e.id)) continue;
          const d = e.getCenter().distanceTo(bh.pos);
          if (d <= bh.radius * 0.85) {
            this.applyEnemyDamage(e, {
              amount: e.isBoss ? bh.dps * 0.85 : bh.dps * 0.4,
              element: 'dark',
              hitPoint: e.getCenter(),
              weaponId: 'darkmatter',
              lifestealPct: bh.lifestealPct,
              fromAoe: true,
              fromPool: true,
            }, ctx);
          }
        }
      }

      // Final implosion: vanish together with every monster pulled into the dark sphere!
      if (bh.life <= 0) {
        let swallowed = 0;
        for (const e of lvl.enemies) {
          if (e.dead || e.hidden || !e.active) continue;
          const d = e.getCenter().distanceTo(bh.pos);
          if (e.isBoss) {
            if (d <= bh.radius * 0.9) {
              this.applyEnemyDamage(e, {
                amount: bh.collapseDmg,
                element: 'dark',
                hitPoint: e.getCenter(),
                weaponId: 'darkmatter',
                lifestealPct: bh.lifestealPct,
                fromAoe: true,
              }, ctx);
            }
          } else if (bh.capturedIds.has(e.id) || (d <= 4.2 && this.physics.hasLineOfSight(bh.pos, e.getCenter()))) {
            e.pos.copy(bh.pos);
            e.banishIntoVoid(ctx);
            swallowed++;
          } else if (e.voidCaptured) {
            e.voidCaptured = false;
            e.rig.root.scale.setScalar(e.baseScale);
          }
        }
        if (swallowed > 0) {
          const heal = swallowed * 6;
          this.fx.spawnSiphonOrb(bh.pos, Math.min(5, swallowed));
          if (this.player.hp < this.player.maxHp) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
            this.player.healFlash = 0.35;
          }
          this.addFloat(
            bh.pos.clone().add(new THREE.Vector3(0, 0.8, 0)),
            swallowed === 1 ? 'ПОГЛОЩЁН!' : `ПОГЛОЩЕНО ×${swallowed}!`,
            '#f0abfc'
          );
        }
        this.fx.spawnVoidFlash(bh.pos, 0.2, 2.8, 0.28, 0xffffff);
        this.fx.burst(bh.pos, 0xd946ef, 22, 8.5, 0, 1.1);
        this.renderer.addShake(0.24);
        this.fx.removeBlackHoleAt(i);
      }
    }

    // Drive single pooled black-hole light (no shader recompilation)
    if (this.fx.blackHoles.length > 0) {
      const latest = this.fx.blackHoles[this.fx.blackHoles.length - 1];
      this.fx.blackHoleLight.position.copy(latest.pos);
      this.fx.blackHoleLight.intensity = 26 + Math.sin(this.time * 22) * 6;
    } else if (this.fx.blackHoleLight.intensity > 0) {
      this.fx.blackHoleLight.intensity = Math.max(0, this.fx.blackHoleLight.intensity - dt * 60);
    }
  }

  private updatePools(dt: number, ctx: CombatContext): void {
    const lvl = this.level!;
    for (const pool of this.fx.pools) {
      pool.tickTimer -= dt;
      if (pool.tickTimer > 0) continue;
      pool.tickTimer = 0.5;
      if (pool.fromPlayer) {
        for (const e of lvl.enemies) {
          if (e.dead || e.hidden || !e.active) continue;
          if (Math.hypot(e.pos.x - pool.pos.x, e.pos.z - pool.pos.z) <= pool.radius + e.radius && Math.abs(e.pos.y - pool.pos.y) < 2.4) {
            e.takeDamage({
              amount: pool.dps * 0.5,
              element: pool.kind === 'acid' ? 'acid' : 'fire',
              burnSec: pool.kind === 'fire' ? 1.8 : 0,
              weaponId: pool.weaponId,
              isMelee: pool.weaponId === 'fists',
              isCrossbow: pool.weaponId === 'crossbow',
              fromAoe: true,
              fromPool: true,
            }, ctx);
          }
        }
      } else {
        if (Math.hypot(this.player.pos.x - pool.pos.x, this.player.pos.z - pool.pos.z) <= pool.radius + 0.3 && Math.abs(this.player.pos.y - pool.pos.y) < 1.5) {
          this.damagePlayer(pool.dps * 0.5, { burnSec: pool.kind === 'fire' ? 1.5 : 0 });
        }
      }
    }
  }

  private updateDoors(dt: number): void {
    if (!this.level) return;
    for (const d of this.level.doors.values()) {
      const target = d.isOpen ? 1 : 0;
      if (Math.abs(d.progress - target) < 0.001) continue;
      d.progress += Math.sign(target - d.progress) * Math.min(Math.abs(target - d.progress), dt * d.speed);
      if (d.isDrawbridge) {
        d.mesh.rotation.x = THREE.MathUtils.lerp(d.closedRotX ?? -1.4, d.openRotX ?? 0, d.progress);
        this.physics.setBoxEnabled(d.colliderId, d.progress < 0.6);
        if (d.bridgeColliderId) this.physics.setBoxEnabled(d.bridgeColliderId, d.progress > 0.7);
      } else {
        d.mesh.position.lerpVectors(d.closedPos, d.openPos, d.progress);
        this.physics.updateBoxCenter(d.colliderId, d.mesh.position.x, d.mesh.position.y, d.mesh.position.z);
        this.physics.setBoxEnabled(d.colliderId, d.progress < 0.78);
      }
    }
  }

  private updatePlatesAndTraps(dt: number): void {
    const lvl = this.level!;
    const p = this.player;

    for (const pz of lvl.puzzles) {
      if (pz.puzzleType !== 'D') continue;
      const playerOn = Math.hypot(p.pos.x - pz.pos.x, p.pos.z - pz.pos.z) < 1.35 && Math.abs(p.pos.y - pz.pos.y) < 1.2;
      const stoneOn = this.physics.stones.some(
        (s) => Math.hypot(s.pos.x - pz.pos.x, s.pos.z - pz.pos.z) < 1.35 && Math.abs(s.pos.y - pz.pos.y) < 1.2
      );
      if (playerOn || stoneOn) {
        pz.latchTimer = pz.latchSeconds;
        if (!pz.activated) {
          pz.activated = true;
          this.audio.play('plate');
          pz.onActivate?.();
        }
      } else if (pz.activated && pz.latchSeconds > 0) {
        pz.latchTimer -= dt;
        if (pz.latchTimer <= 0) {
          pz.activated = false;
          pz.onDeactivate?.();
        }
      }
    }

    for (const tr of lvl.iceTraps) {
      if (tr.cooldown > 0) tr.cooldown -= dt;
      const wave = Math.sin(this.time * 2.1 + tr.phase);
      const up = wave > 0.55;
      const targetY = up ? tr.pos.y : tr.pos.y - 1.4;
      tr.spikes.position.y += (targetY - tr.spikes.position.y) * Math.min(1, dt * 14);
      if (up && tr.cooldown <= 0 && Math.hypot(p.pos.x - tr.pos.x, p.pos.z - tr.pos.z) < tr.radius && Math.abs(p.pos.y - tr.pos.y) < 1.3) {
        tr.cooldown = 1.1;
        this.damagePlayer(12, { slowSec: 2.0 });
      }
    }

    for (const trig of lvl.triggers) {
      if (trig.fired) continue;
      if (
        p.pos.x >= trig.minX && p.pos.x <= trig.maxX &&
        p.pos.y >= trig.minY && p.pos.y <= trig.maxY &&
        p.pos.z >= trig.minZ && p.pos.z <= trig.maxZ
      ) {
        trig.fired = true;
        trig.onEnter();
      }
    }
  }

  private collectPickup(pk: Pickup): void {
    const p = this.player;
    switch (pk.kind) {
      case 'amulet':
        p.hasAmulet = true;
        this.audio.play('page');
        this.showBanner('Амулет Возвращения! WASD — ходьба, ЛКМ — атака, E — рычаги, B — Книга.', 'gold', 5.5);
        break;
      case 'page':
      case 'chest_page': {
        const num = pk.pageNumber ?? this.levelIndex;
        p.pages.add(num);
        if (num === 7) {
          this.showBanner('Страница VII найдена! Открыт 5-й слот пояса зелий [V]!', 'gold', 5);
        } else {
          this.showBanner(`Найдена ${LEVELS_META[num - 1].pageTitle}!`, 'gold', 4.5);
        }
        this.audio.play('page', 1.1);
        this.syncPortal();
        break;
      }
      case 'weapon':
        if (pk.weaponId) {
          const alreadyOwned = p.weapons[pk.weaponId].unlocked;
          p.weapons[pk.weaponId].unlocked = true;
          if (pk.weaponId === 'crossbow') {
            const added = p.addBolts(20);
            if (alreadyOwned) {
              if (added <= 0) return;
              this.audio.play('pickup', 0.9);
              this.showBanner(`+ ${added} стрел для арбалета`, 'info', 2.0);
              break;
            }
          } else if (alreadyOwned) {
            if (pk.weaponId === 'darkmatter' && this.level?.isBonus) {
              p.mana = p.maxMana;
              p.hp = p.maxHp;
              p.healFlash = 0.4;
              this.audio.play('page', 0.95);
              this.showBanner('Реликвия Тьмы полностью восстановила силы и ману!', 'gold', 3.5);
              break;
            }
            // In Archmage mode, already-owned weapon pedestals grant a mana refill instead
            if (p.mana >= p.maxMana) return;
            p.mana = Math.min(p.maxMana, p.mana + 50);
            this.audio.play('pickup', 0.9);
            this.showBanner('Энергия реликвии: +50 маны', 'info', 2.0);
            break;
          }
          if (pk.weaponId === 'darkmatter') {
            p.mana = p.maxMana;
          }
          p.selectWeapon(pk.weaponId);
          this.audio.play(pk.weaponId === 'darkmatter' ? 'victory' : 'page', 0.95);
          this.showBanner(
            pk.weaponId === 'crossbow'
              ? 'Ручной арбалет [4] (+20 стрел)! ПКМ — 3 стрелы сразу. Собирайте колчаны!'
              : pk.weaponId === 'darkmatter'
              ? 'Бонусное оружие: Тёмная Материя [9]! ЛКМ — поглощение жизни, ПКМ — чёрная дыра!'
              : `Новое оружие: ${WEAPON_TEXT[pk.weaponId].name} [${WEAPON_TEXT[pk.weaponId].key}]!`,
            'gold',
            pk.weaponId === 'darkmatter' ? 6.2 : 4.2,
            pk.weaponId === 'darkmatter' ? 4 : 0
          );
        }
        break;
      case 'part':
        if (pk.partId) {
          if (p.parts.has(pk.partId)) {
            if (p.mana >= p.maxMana) return;
            p.mana = Math.min(p.maxMana, p.mana + 35);
            this.audio.play('pickup', 0.85);
            this.showBanner('Энергия артефакта: +35 маны', 'info', 1.8);
            break;
          }
          p.parts.add(pk.partId);
          this.audio.play('pickup', 1.0);
          this.showBanner(`Найдено: ${PART_TEXT[pk.partId]}`, 'gold', 3.5);
          this.checkUpgrades();
        }
        break;
      case 'potion':
        if (pk.potionType) {
          if (!p.addPotion(pk.potionType, pk.amount)) {
            // If belt is full and it's a health flask, drink immediately if wounded
            if (pk.potionType === 'health' && p.hp < p.maxHp) {
              p.hp = Math.min(p.maxHp, p.hp + 40);
              p.healFlash = 0.45;
              this.audio.play('potion');
              this.showBanner('Колба здоровья: +40 ОЗ', 'success', 1.6);
              break;
            }
            return;
          }
          this.audio.play('pickup');
          this.showBanner(`+ ${POTION_TEXT[pk.potionType].name}`, 'info', 1.8);
        }
        break;
      case 'health_capsule':
        if (p.hp >= p.maxHp) return;
        p.hp = Math.min(p.maxHp, p.hp + pk.amount);
        p.healFlash = 0.38;
        this.audio.play('potion', 0.85);
        this.showBanner(`Капсула лечения: +${pk.amount} ОЗ`, 'success', 1.5);
        break;
      case 'health':
        if (p.hp >= p.maxHp) return;
        p.hp = Math.min(p.maxHp, p.hp + pk.amount);
        p.healFlash = 0.4;
        this.audio.play('pickup');
        break;
      case 'mana':
        if (p.mana >= p.maxMana) return;
        p.mana = Math.min(p.maxMana, p.mana + pk.amount);
        this.audio.play('pickup');
        this.showBanner(`Энергия маны: +${pk.amount}`, 'info', 1.5);
        break;
      case 'mana_flask':
        if (p.mana < p.maxMana) {
          const restored = Math.min(p.maxMana - p.mana, pk.amount || 38);
          p.mana += restored;
          p.healFlash = Math.max(p.healFlash, 0.18);
          this.audio.play('potion', 0.9);
          this.showBanner(`Колба маны: +${restored} маны`, 'success', 1.8);
          break;
        }
        if (p.manaFlasks >= 9) return;
        p.manaFlasks++;
        this.audio.play('pickup', 0.95);
        this.showBanner(`Колба маны в запасе: ${p.manaFlasks}/9 · использовать [C]`, 'info', 2.0);
        break;
      case 'bolts': {
        const gained = p.addBolts(pk.amount);
        if (gained <= 0) return;
        this.audio.play('pickup', 0.9);
        this.showBanner(`+ ${gained} стрел для арбалета`, 'info', 1.8);
        break;
      }
      case 'stone':
        p.stones += 1;
        this.audio.play('pickup');
        this.showBanner('Подобран тяжёлый камень [G].', 'info', 2.0);
        break;
      case 'artifact':
        this.seals.add(`artifact_${pk.id}`);
        this.syncPortal(false, true);
        this.audio.play('crystal', 1.15);
        this.showBanner('Ледяной артефакт пробудил портал обратно в зал Книги!', 'gold', 4.0, 4);
        break;
      case 'fire_urn':
        p.statuses.fireImbue = 18;
        p.addPotion('firebomb', 1);
        this.audio.play('fireball', 0.7);
        this.showBanner('Оружие заряжено огнём на 18 с (+1 огненная бомба)!', 'gold', 3.5);
        break;
    }
    if (pk.isSecret) p.stats.secretsFound++;
    pk.markCollected();
    this.emitHud();
  }

  private updatePickups(): void {
    const lvl = this.level!;
    for (const pk of lvl.pickups) {
      if (pk.collected || pk.requireInteract) continue;
      if (Math.hypot(this.player.pos.x - pk.pos.x, this.player.pos.z - pk.pos.z) < 1.55 && Math.abs(this.player.pos.y - pk.pos.y) < 1.9) {
        this.collectPickup(pk);
      }
    }
  }

  private updateInteraction(): void {
    const lvl = this.level!;
    const p = this.player;
    this.interactPrompt = null;
    this.interactAction = null;

    // 1. Final Altar (Level 8)
    if (lvl.altarPos && p.pos.distanceTo(lvl.altarPos) < 4.6) {
      this.interactPrompt = '[E] Собрать Книгу Возвращения на Алтаре';
      this.interactAction = () => this.setMode('altar');
    }

    // 2. Levers (A, B, C)
    if (!this.interactAction) {
      for (const pz of lvl.puzzles) {
        if (pz.puzzleType !== 'A' && pz.puzzleType !== 'B' && pz.puzzleType !== 'C') continue;
        if (pz.activated) continue;
        if (
          Math.hypot(p.pos.x - pz.pos.x, p.pos.z - pz.pos.z) < 2.9 &&
          Math.abs(p.pos.y - pz.pos.y) < 2.4 &&
          this.physics.hasLineOfSight(p.getEyePos(), new THREE.Vector3(pz.pos.x, pz.pos.y + 0.9, pz.pos.z))
        ) {
          this.interactPrompt = `[E] ${pz.label}`;
          this.interactAction = () => this.pullLever(pz);
          break;
        }
      }
    }

    // 3. Interactable pickups (chests, fire urns)
    if (!this.interactAction) {
      for (const pk of lvl.pickups) {
        if (pk.collected || !pk.requireInteract) continue;
        if (Math.hypot(p.pos.x - pk.pos.x, p.pos.z - pk.pos.z) < 3.0 && Math.abs(p.pos.y - pk.pos.y) < 2.2) {
          this.interactPrompt = `[E] ${pk.label}`;
          this.interactAction = () => this.collectPickup(pk);
          break;
        }
      }
    }

    // 4. Prisoner cells (Level 6)
    if (!this.interactAction) {
      for (const pr of lvl.prisoners) {
        if (pr.freed) continue;
        if (p.pos.distanceTo(pr.pos) < 3.2) {
          this.interactPrompt = `[E] Освободить: ${pr.name}`;
          this.interactAction = () => {
            pr.freed = true;
            this.setDoor(pr.doorId, true);
            this.player.stats.prisonersFreed++;
            const rewards: PotionType[] = ['health', 'speed', 'invisibility'];
            const rw = rewards[this.player.stats.prisonersFreed % rewards.length];
            this.player.addPotion(rw, 1);
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
            this.audio.play('pickup', 1.0);
            this.showBanner(`${pr.name} свободен! Награда: ${POTION_TEXT[rw].name} и +20 HP.`, 'success', 3.8);
          };
          break;
        }
      }
    }

    if (this.interactAction && this.input.consume('KeyE')) {
      this.interactAction();
    }
  }

  private pullLever(pz: PuzzleNode): void {
    const lvl = this.level!;
    if (pz.sequenceGroup && pz.sequenceElement) {
      const seq = lvl.sequences.get(pz.sequenceGroup);
      if (!seq || seq.solved) return;
      const expected = seq.order[seq.progress];
      if (pz.sequenceElement === expected) {
        pz.setLeverState(true);
        seq.progress++;
        this.audio.play('lever');
        seq.onStep?.(seq.progress);
        if (seq.progress >= seq.order.length) {
          seq.solved = true;
          seq.onSolved();
        } else {
          this.showBanner(`Верная руна (${seq.progress}/${seq.order.length})!`, 'info', 2.2);
        }
      } else {
        // Wrong order -> reset all levers in this sequence!
        seq.progress = 0;
        for (const other of lvl.puzzles) {
          if (other.sequenceGroup === pz.sequenceGroup) other.setLeverState(false);
        }
        this.audio.play('error', 1.0);
        if (seq.errorDamage) {
          this.damagePlayer(seq.errorDamage, { isEnv: true });
          this.showBanner(`Ошибка! Лёд треснул (−${seq.errorDamage} HP). Последовательность сброшена!`, 'danger', 3.2);
        } else {
          this.showBanner('Неверный порядок — механизм сброшен.', 'warn', 2.6);
        }
      }
      return;
    }

    pz.setLeverState(true);
    this.audio.play('lever');
    pz.onActivate?.();
  }

  private updatePortalCheck(): void {
    const p = this.player;

    // 1. Secondary portals (hidden crypt, Jurassic valley, and second-cycle Yeti realm)
    for (const secret of this.level?.secretPortals ?? []) {
      if (secret.portal.state !== 'active') continue;
      const dist = Math.hypot(p.pos.x - secret.portal.pos.x, p.pos.z - secret.portal.pos.z);
      if (dist > 1.9 || Math.abs(p.pos.y - secret.portal.pos.y) > 2.5) continue;
      this.audio.play('portal_enter', 1.05);
      this.returnFromBonus = this.captureReturnState(secret.returnPos, secret.returnYaw);
      this.meta = recordBonusLevelUnlocked();
      p.stats.secretsFound++;
      p.hp = Math.min(p.maxHp, p.hp + 25);
      p.mana = p.maxMana;
      this.loadLevel(secret.targetLevel, true);
      const bMeta = getLevelMeta(secret.targetLevel);
      this.showBanner(`Открыт бонусный мир: «${bMeta.name}»!`, 'gold', 5.5, 4);
      return;
    }

    // 2. Main portal (or return portal inside the bonus labyrinth)
    const portal = this.level?.portal;
    if (!portal) return;
    const dist = Math.hypot(p.pos.x - portal.pos.x, p.pos.z - portal.pos.z);
    if (dist > 2.0 || Math.abs(p.pos.y - portal.pos.y) > 2.6) return;

    if (portal.state === 'dormant') {
      if (portal.rejectCooldown <= 0) {
        portal.rejectCooldown = 2.5;
        this.showBanner(
          this.level?.isBonus
            ? 'Портал возврата спит. Заберите реликвию с алтаря!'
            : `Портал спит. Активируйте рычаги (${this.seals.size}/${this.level!.requiredSeals}).`,
          'info',
          2.5
        );
      }
    } else if (portal.state === 'lit') {
      if (portal.rejectCooldown <= 0) {
        portal.rejectCooldown = 1.4;
        const away = new THREE.Vector3(p.pos.x - portal.pos.x, 0, p.pos.z - portal.pos.z);
        if (away.lengthSq() < 0.01) away.set(0, 0, 1);
        away.normalize();
        p.vel.x = away.x * 16;
        p.vel.z = away.z * 16;
        p.vel.y = 4.2;
        this.renderer.addShake(0.32);
        this.audio.play('portal_reject', 1.1);
        this.showBanner(PORTAL_UNSTABLE_MSG, 'warn', 4.5);
      }
    } else if (portal.state === 'active') {
      this.audio.play('portal_enter', 1.0);
      if (this.level?.isBonus) {
        p.hp = Math.min(p.maxHp, p.hp + 40);
        p.mana = p.maxMana;
        const ret = this.returnFromBonus;
        this.returnFromBonus = null;
        if (ret) {
          this.loadLevel(ret.levelIndex, false);
          this.restoreReturnState(ret);
          this.savedLevelSnapshot = this.buildSaveData(ret.levelIndex);
          saveGame(this.savedLevelSnapshot, 'auto');
          const meta = getLevelMeta(ret.levelIndex);
          this.showBanner(`Возвращение: Уровень ${meta.index} — «${meta.name}»`, 'gold', 4.5, 3);
        } else {
          // Launched directly from Level Select -> continue onward to Level 4 with the new weapon!
          this.loadLevel(4, true);
          const meta = getLevelMeta(4);
          this.showBanner(`Уровень ${meta.index}: «${meta.name}» — ${meta.subtitle}`, 'gold', 4.8, 3);
        }
      } else if (this.levelIndex < 8) {
        const nextIdx = this.levelIndex + 1;
        p.hp = Math.min(p.maxHp, p.hp + 35);
        p.mana = p.maxMana;
        this.loadLevel(nextIdx, true);
        const meta = getLevelMeta(nextIdx);
        this.showBanner(`Уровень ${meta.index}: «${meta.name}» — ${meta.subtitle}`, 'gold', 4.8);
      }
    }
  }

  private drawMinimap(): void {
    const canvas = this.minimapCanvas;
    const lvl = this.level;
    if (!canvas || !lvl || !this.settings.showMinimap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const wholeJurassicMap = lvl.index === 10;
    const scale = wholeJurassicMap ? 0.82 : lvl.isBonus ? 2.85 : 2.05;
    const px = wholeJurassicMap ? 0 : this.player.pos.x;
    const pz = wholeJurassicMap ? 16 : this.player.pos.z;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.49, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = 'rgba(14, 11, 9, 0.9)';
    ctx.fillRect(0, 0, w, h);

    const colors: Record<string, string> = {
      floor: 'rgba(110, 96, 76, 0.45)',
      wall: 'rgba(205, 178, 132, 0.78)',
      water: 'rgba(72, 148, 52, 0.5)',
      heal: 'rgba(56, 200, 224, 0.55)',
      lava: 'rgba(235, 82, 20, 0.7)',
      ice: 'rgba(110, 194, 224, 0.48)',
      door: 'rgba(240, 190, 80, 0.85)',
      stairs: 'rgba(165, 145, 110, 0.65)',
    };
    for (const r of lvl.minimapRects) {
      ctx.fillStyle = colors[r.kind] ?? colors.floor;
      ctx.fillRect(cx + (r.x - px) * scale, cy + (r.z - pz) * scale, Math.max(1.5, r.w * scale), Math.max(1.5, r.d * scale));
    }

    const dot = (x: number, z: number, color: string, rad: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx + (x - px) * scale, cy + (z - pz) * scale, rad, 0, Math.PI * 2);
      ctx.fill();
    };

    // Only mark already-activated levers (no spoilers for hidden levers, plates, or secrets!)
    for (const pz of lvl.puzzles) {
      if (!pz.activated || pz.isCrate) continue;
      if (pz.puzzleType === 'A' || pz.puzzleType === 'C') {
        dot(pz.pos.x, pz.pos.z, '#4ade80', 2.5);
      }
    }

    // Only mark dropped boss loot/pages (not hidden chests or secret pages)
    for (const pk of lvl.pickups) {
      if (pk.collected || !pk.isDropped) continue;
      if (pk.kind === 'page' || pk.kind === 'part') dot(pk.pos.x, pk.pos.z, '#fff078', 3.8);
    }

    // Portal / Altar
    if (lvl.portal) {
      const col = lvl.portal.state === 'active' ? '#52fff0' : lvl.portal.state === 'lit' ? '#ff8c24' : '#9ca3af';
      dot(lvl.portal.pos.x, lvl.portal.pos.z, col, 4.8);
    }
    if (lvl.altarPos) dot(lvl.altarPos.x, lvl.altarPos.z, '#fde047', 5.2);

    // Enemies (keep unmapped-passage & unalerted secret-room guardians off the minimap so they never spoil secrets!)
    for (const e of lvl.enemies) {
      if (e.dead || e.hidden || !e.active) continue;
      if (e.tag === 'unmapped') continue;
      if (e.tag === 'secret_guard' && e.state === 'idle') continue;
      dot(e.pos.x, e.pos.z, e.isBoss ? '#ff2a55' : '#ef4444', e.isBoss ? 4.6 : 2.3);
    }

    // Player arrow (the Jurassic minimap keeps the complete maze in view rather than recentering).
    ctx.translate(cx + (this.player.pos.x - px) * scale, cy + (this.player.pos.z - pz) * scale);
    ctx.rotate(-this.player.yaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private getObjective(): string {
    if (!this.level) return '';
    if (this.level.isBonus) {
      if (this.seals.size >= this.level.requiredSeals) {
        return 'Реликвия ваша! Вернитесь к фиолетовому порталу у выхода из лабиринта.';
      }
      return this.level.initialObjective;
    }
    if (this.levelIndex === 8) {
      const korax = this.level.enemies.find((e) => e.bossKind === 'korax');
      if (korax && korax.dead) return 'Войдите в Комнату Алтаря и соберите Книгу Возвращения [E]';
      return this.level.initialObjective;
    }
    const hasPage = this.player.pages.has(this.levelIndex);
    const allSeals = this.seals.size >= this.level.requiredSeals;
    if (allSeals && hasPage) return 'Портал открыт! Вернитесь в центр и войдите в портал.';
    if (allSeals && !hasPage) return `Рычаги нажаты! Добудьте Страницу ${this.levelIndex} для стабилизации портала.`;
    return this.level.initialObjective;
  }

  private emitHud(): void {
    const meta = getLevelMeta(this.levelIndex);
    const bosses: BossHudInfo[] = [];
    if (this.level) {
      for (const e of this.level.enemies) {
        const h = e.getBossHud();
        if (h) bosses.push(h);
      }
    }
    const floatingTexts: FloatingDamage[] = [];
    for (const f of this.floats) {
      const v = f.pos.clone().project(this.renderer.camera);
      if (v.z < 1) {
        floatingTexts.push({
          id: f.id,
          x: (v.x + 1) * 0.5,
          y: (1 - v.y) * 0.5,
          text: f.text,
          color: f.color,
        });
      }
    }

    this.onHud({
      mode: this.mode,
      runtimeError: this.runtimeError,
      levelIndex: this.levelIndex,
      isBonusLevel: Boolean(meta.isBonus),
      levelName: meta.name,
      levelSubtitle: meta.subtitle,
      zoneName: this.zoneName,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      mana: Math.floor(this.player.mana),
      maxMana: this.player.maxMana,
      manaFlasks: this.player.manaFlasks,
      leversDone: this.seals.size,
      leversTotal: this.level?.requiredSeals ?? 0,
      hasLevelPage: this.player.pages.has(this.levelIndex),
      pages: Array.from(this.player.pages).sort((a, b) => a - b),
      portalState: this.level?.portal?.state ?? 'dormant',
      objectiveText: this.getObjective(),
      subObjective: this.subObjective || undefined,
      activeWeapon: this.player.activeWeapon,
      weapons: { ...this.player.weapons },
      crossbowAmmo: this.player.crossbowAmmo,
      crossbowMaxAmmo: this.player.getCrossbowMaxAmmo(),
      crossbowReserve: this.player.crossbowReserve,
      crossbowMaxReserve: this.player.crossbowMaxReserve,
      staffAltMode: this.player.staffAltMode,
      reloading: this.player.reloadTimer > 0,
      potions: this.player.potions.map((s) => ({ ...s })),
      potionSlotsUnlocked: this.player.getPotionSlotLimit(),
      stones: this.player.stones,
      statuses: { ...this.player.statuses },
      bosses,
      interactPrompt: this.interactPrompt,
      banner: this.banner,
      hitMarker: this.hitMarker,
      damageFlash: this.player.damageFlash,
      healFlash: this.player.healFlash,
      pointerLocked: this.input.pointerLocked,
      stats: { ...this.player.stats },
      parts: Array.from(this.player.parts),
      discoveredEnemies: Array.from(this.player.discoveredEnemies),
      maxUnlockedLevel: this.player.maxUnlockedLevel,
      difficulty: this.player.difficulty,
      archmageUnlocked: this.meta.archmageUnlocked,
      bonusLevelUnlocked: this.meta.bonusLevelUnlocked,
      jurassicUnlocked: this.meta.jurassicUnlocked,
      yetiUnlocked: this.meta.archmageClears >= 1,
      archmageClears: this.meta.archmageClears,
      newlyUnlockedArchmage: this.newlyUnlockedArchmage,
      completedDifficulties: [...this.meta.completedDifficulties],
      hasSave: hasAnySave(),
      savedDifficulty: this.mode === 'menu' ? (loadGame('auto') ?? loadGame('manual'))?.difficulty ?? 'normal' : undefined,
      rapierActive: this.physics.rapierActive,
      settings: { ...this.settings },
      endingChoice: this.endingChoice,
      altarReady: this.levelIndex === 8,
      surface: this.player.surface,
      floatingTexts,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleGlobalKey);
    this.input.detach();
    for (const timer of this.pendingSpellTimers) window.clearTimeout(timer);
    this.pendingSpellTimers.clear();
    for (const projectile of this.projectiles) projectile.dispose();
    this.projectiles = [];
    for (const ring of this.magicRings) {
      this.renderer.scene.remove(ring.mesh);
      ring.mesh.geometry.dispose();
      ring.mesh.material.dispose();
    }
    this.magicRings = [];
    this.audio.dispose();
    this.fx.clear();
    this.renderer.dispose();
  }
}
