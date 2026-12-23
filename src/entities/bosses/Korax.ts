import * as THREE from 'three';
import type { BossHudInfo, ElementType, EnemyKind } from '../../game/types';
import { BOSS_TEXT, ELEMENT_LABELS } from '../../i18n/ru';
import { createBossRig } from '../../assets/procedural/meshes';
import { Enemy, type CombatContext, type DamageInfo, type DamageResult } from '../Enemy';

export class Korax extends Enemy {
  public phase: 1 | 2 | 3 = 1;
  public waveIndex = 0; // 0, 1, 2
  private phase2Elapsed = 0;
  private static readonly PHASE2_MAX_SECONDS = 180;
  private arenaCenter: THREE.Vector3;
  private tpPoints: THREE.Vector3[];
  private shotTimer = 1.65;
  private meteorTimer = 5.2;
  private tpTimer = 4.2;
  private tpIdx = 0;
  private elemCycle = 0;
  private wardCycle = 0;
  private static readonly WARD_ELEMENTS: { el: ElementType; hex: number }[] = [
    { el: 'fire', hex: 0xff5a1f },
    { el: 'ice', hex: 0x58d5ff },
    { el: 'acid', hex: 0x7dff42 },
    { el: 'lightning', hex: 0xffe44d },
  ];

  constructor(pos: THREE.Vector3, arenaCenter: THREE.Vector3, tpPoints: THREE.Vector3[]) {
    super(
      {
        kind: 'chaos_serpent',
        hp: 900,
        damage: 14,
        speed: 2.8,
        radius: 2.0,
        height: 5.9,
        weakness: 'arcane',
        secondaryWeakness: 'holy',
        immunities: ['fire'],
        resistances: ['dark'],
        aggroRange: 50,
        attackRange: 45,
        attackCooldown: 1.8,
        telegraphSec: 0.4,
        style: 'serpent',
      },
      pos,
      createBossRig('korax')
    );
    this.arenaCenter = arenaCenter.clone();
    this.tpPoints = tpPoints;
    this.isBoss = true;
    this.bossKind = 'korax';
    this.kind = 'korax';
    this.active = false;
  }

  public override getBossHud(): BossHudInfo | null {
    if (this.dead || !this.active) return null;
    return {
      id: this.id,
      kind: 'korax',
      name: BOSS_TEXT.korax.name,
      subtitle: BOSS_TEXT.korax.subtitle,
      hp: this.hp,
      maxHp: this.maxHp,
      phase: this.phase,
      maxPhases: 3,
      hidden: this.hidden,
      immunities: this.immunities,
      resistances: this.resistances,
      stateLabel:
        this.phase === 1
          ? 'Фаза I · Шестиствольный залп'
          : this.phase === 2
          ? `Фаза II · Волна ${this.waveIndex}/2 · возврат через ${Math.ceil(Korax.PHASE2_MAX_SECONDS - this.phase2Elapsed)}с`
          : 'Фаза III · Ярость всех стихий',
    };
  }

  public override takeDamage(info: DamageInfo, ctx: CombatContext): DamageResult {
    if (this.hidden || this.dead) {
      return { dealt: 0, killed: false, weakpoint: false, elementWeak: false, blocked: true };
    }
    const res = super.takeDamage(info, ctx);
    if (!this.dead && this.phase === 1 && this.hp <= this.maxHp * 0.5) {
      this.hp = Math.max(this.hp, Math.floor(this.maxHp * 0.5));
      this.enterPhase2(ctx);
    }
    return res;
  }

  private enterPhase2(ctx: CombatContext): void {
    this.phase = 2;
    this.phase2Elapsed = 0;
    this.waveIndex = 1;
    this.hidden = true;
    this.rig.root.visible = false;
    ctx.fx.burst(this.getCenter(), 0xff2a6d, 32, 9, 0, 1.5);
    ctx.playSfx('boss_roar', 1.1);
    ctx.showBanner('Коракс исчез в разломе! Уничтожьте волну 1/2 его слуг!', 'danger');
    this.spawnWave(ctx, ['ettin', 'centaur_swordsman', 'centaur_archer', 'slaughtaur', 'stalker', 'stalker']);
  }

  private setElementalWard(idx: number, ctx?: CombatContext): void {
    const w = Korax.WARD_ELEMENTS[idx % Korax.WARD_ELEMENTS.length];
    this.immunities = [w.el];
    if (w.el === 'fire') this.burnTimer = 0;
    if (w.el === 'ice') { this.freezeTimer = 0; this.slowTimer = 0; this.brittleTimer = 0; }
    if (w.el === 'acid') this.poisonTimer = 0;
    if (w.el === 'lightning') this.stunTimer = 0;
    if (this.rig.weakpointMesh) {
      const m = this.rig.weakpointMesh.material as THREE.MeshStandardMaterial;
      m.color.setHex(w.hex);
      m.emissive.setHex(w.hex);
    }
    if (ctx) {
      ctx.showBanner(`Коракс сменил барьер — иммунитет: ${ELEMENT_LABELS[w.el].name}!`, 'warn');
    }
  }

  private spawnWave(ctx: CombatContext, baseList: EnemyKind[]): void {
    const mult = Math.max(1, Math.round(ctx.enemyCountMult ?? 1));
    const list: EnemyKind[] = [];
    for (let m = 0; m < mult; m++) list.push(...baseList);
    list.forEach((kind, i) => {
      const a = (i / list.length) * Math.PI * 2 + 0.3;
      const r = i % 2 === 0 ? 12.2 : 7.8;
      const sp = new THREE.Vector3(
        this.arenaCenter.x + Math.cos(a) * r,
        this.arenaCenter.y,
        this.arenaCenter.z + Math.sin(a) * r
      );
      ctx.spawnEnemy(kind, sp, 'korax_wave');
      ctx.fx.burst(sp.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xc026d3, 12, 5, 1);
    });
  }

  private returnToPhase3(ctx: CombatContext, forcedByTimeout = false): void {
    this.phase = 3;
    this.hidden = false;
    this.rig.root.visible = true;
    this.pos.copy(this.tpPoints[0]);
    this.rig.root.position.copy(this.pos);
    this.wardCycle = 1; // starts Phase 3 immune to Ice, then cycles
    this.setElementalWard(this.wardCycle);
    ctx.fx.burst(this.getCenter(), 0xff5500, 32, 9, 0, 1.5);
    ctx.playSfx('boss_roar', 1.2);
    ctx.showBanner(
      forcedByTimeout
        ? 'Коракс вернулся! Время призыва истекло — оставшиеся слуги больше не сдерживают его!'
        : 'Фаза III! Коракс вернулся и меняет стихийный барьер!',
      'danger'
    );
  }

  public override update(dt: number, ctx: CombatContext): void {
    if (this.dead) {
      this.updateDeathAnim(dt, ctx.time);
      return;
    }
    if (!this.active) return;

    if (this.phase === 2) {
      this.phase2Elapsed += dt;
      if (this.phase2Elapsed >= Korax.PHASE2_MAX_SECONDS) {
        // Safety fallback: a lost, unreachable, or otherwise stuck summon can never soft-lock the finale.
        this.returnToPhase3(ctx, true);
        return;
      }
      const alive = ctx.countEnemiesByTag('korax_wave');
      if (alive === 0) {
        if (this.waveIndex === 1) {
          this.waveIndex = 2;
          ctx.playSfx('boss_roar', 1.0);
          ctx.showBanner('Волна 2/2! Уничтожьте всех, чтобы вернуть Коракса!', 'danger');
          this.spawnWave(ctx, ['ophidian', 'chaos_serpent', 'revenant', 'banshee', 'dark_bishop', 'wendigo']);
        } else {
          this.returnToPhase3(ctx);
        }
      }
      return;
    }

    if (!this.updateCommonTimers(dt, ctx)) return;

    this.state = 'chase';
    const slowM = this.getSpeedMult();
    this.animPhase += dt * 1.5 * slowM;

    const toP = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
    this.turnToward(Math.atan2(toP.x, toP.z), 4.5 * slowM, dt);

    if (this.phase === 1) {
      this.shotTimer -= dt * slowM;
      if (this.shotTimer <= 0) {
        this.shotTimer = 1.75;
        this.attackAnim = 1.0;
        ctx.playSfx('fireball', 0.95);
        const origin = this.pos.clone().add(new THREE.Vector3(0, 3.0, 0));
        const toCenter = new THREE.Vector3().subVectors(
          new THREE.Vector3(this.arenaCenter.x, ctx.playerEye.y - 0.3, this.arenaCenter.z),
          origin
        ).normalize();
        // «Шестистволка»: 6-projectile split fan leaving the marked center rune circle safe!
        const angles = [-0.56, -0.38, -0.22, 0.22, 0.38, 0.56];
        for (const a of angles) {
          const d = toCenter.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
          ctx.spawnProjectile({
            fromPlayer: false,
            fromBoss: true,
            pos: origin,
            vel: d.multiplyScalar(18.0),
            damage: 14,
            element: 'fire',
            color: 0xff5a1f,
            radius: 0.36,
            burnSec: 2.0,
            ignoreCenterSafe: { x: this.arenaCenter.x, z: this.arenaCenter.z, r: 3.1 },
          });
        }
      }
      // Periodic telegraphed meteor keeps the player moving during Phase 1
      this.meteorTimer -= dt * slowM;
      if (this.meteorTimer <= 0) {
        this.meteorTimer = 5.4;
        ctx.fx.spawnMeteor(ctx.playerPos.clone(), 2.8, 22, 1.35);
      }
    } else if (this.phase === 3) {
      this.tpTimer -= dt;
      if (this.tpTimer <= 0 && this.tpPoints.length > 0) {
        this.tpTimer = 4.2;
        ctx.fx.burst(this.getCenter(), 0xff2a6d, 20, 7, 0);
        this.tpIdx = (this.tpIdx + 1) % this.tpPoints.length;
        this.pos.copy(this.tpPoints[this.tpIdx]);
        this.wardCycle++;
        this.setElementalWard(this.wardCycle, ctx);
        ctx.fx.burst(this.getCenter(), 0xff2a6d, 20, 7, 0);
        ctx.playSfx('teleport', 0.9);
      }

      this.meteorTimer -= dt * slowM;
      if (this.meteorTimer <= 0) {
        this.meteorTimer = 4.0;
        ctx.fx.spawnMeteor(ctx.playerPos.clone(), 3.0, 24, 1.25);
      }

      this.shotTimer -= dt * slowM;
      if (this.shotTimer <= 0) {
        this.shotTimer = 1.25;
        this.attackAnim = 1.0;
        const elems: { el: ElementType; col: number; burn?: number; slow?: number; poison?: number }[] = [
          { el: 'fire', col: 0xff5a1f, burn: 3.0 },
          { el: 'ice', col: 0x58d5ff, slow: 3.0 },
          { el: 'acid', col: 0x7dff42, poison: 3.0 },
          { el: 'dark', col: 0xc066ff },
        ];
        const cfg = elems[this.elemCycle++ % elems.length];
        const origin = this.pos.clone().add(new THREE.Vector3(0, 3.1, 0));
        const aim = new THREE.Vector3().subVectors(ctx.playerEye, origin).normalize();
        ctx.playSfx(cfg.el === 'ice' ? 'ice' : cfg.el === 'acid' ? 'acid' : cfg.el === 'dark' ? 'portal_shot' : 'fireball', 0.85);
        for (const a of [-0.36, -0.18, 0, 0.18, 0.36]) {
          const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
          ctx.spawnProjectile({
            fromPlayer: false,
            fromBoss: true,
            pos: origin,
            vel: d.multiplyScalar(19.0),
            damage: 16,
            element: cfg.el,
            color: cfg.col,
            radius: 0.34,
            burnSec: cfg.burn,
            slowSec: cfg.slow,
            poisonSec: cfg.poison,
          });
        }
      }
    }

    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.order = 'YXZ';
    this.rig.body.rotation.y = this.yaw;
    this.applyRigAnim(ctx, 0.25, this.shotTimer < 0.35 ? 1 - this.shotTimer / 0.35 : 0);
  }

  protected override die(ctx: CombatContext): void {
    // 6 spirits erupt out of Korax's body in a final volley!
    const origin = this.pos.clone().add(new THREE.Vector3(0, 2.2, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(a), -0.05, Math.sin(a)).normalize();
      ctx.spawnProjectile({
        fromPlayer: false,
        fromBoss: true,
        pos: origin,
        vel: dir.multiplyScalar(12.5),
        damage: 15,
        element: 'dark',
        color: 0xff66cc,
        radius: 0.36,
        isSpirit: true,
        life: 3.2,
      });
    }
    super.die(ctx);
    ctx.openDoor('altar_door');
    ctx.spawnBossDrop('korax', new THREE.Vector3(this.arenaCenter.x, this.arenaCenter.y, this.arenaCenter.z - 6));
    ctx.showBanner('Коракс повержен! Берегитесь 6 духов! Проход к Алтарю Книги открыт!', 'gold');
  }
}
