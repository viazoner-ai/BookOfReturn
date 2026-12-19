import * as THREE from 'three';
import type { BossHudInfo } from '../../game/types';
import { BOSS_TEXT } from '../../i18n/ru';
import { createBossRig } from '../../assets/procedural/meshes';
import { Enemy, type CombatContext, type DamageInfo, type DamageResult } from '../Enemy';

export class Heresiarch extends Enemy {
  private anchors: THREE.Vector3[];
  private shieldPips = 4;
  private readonly maxShield = 4;
  private shieldRegenTimer = 0;
  private meteorTimer = 2.3;
  private boltTimer = 1.6;
  private tpTimer = 5.8;
  private summonTimer = 8.0;
  private anchorIdx = 0;

  constructor(pos: THREE.Vector3, anchors: THREE.Vector3[]) {
    super(
      {
        kind: 'dark_bishop',
        hp: 520,
        damage: 24,
        speed: 3.2,
        radius: 1.35,
        height: 4.1,
        weakness: 'holy',
        secondaryWeakness: 'fire',
        immunities: ['acid', 'dark'],
        resistances: ['lightning'],
        aggroRange: 34,
        attackRange: 28,
        attackCooldown: 2.2,
        telegraphSec: 0.4,
        style: 'bishop',
      },
      pos,
      createBossRig('heresiarch')
    );
    this.anchors = anchors;
    this.isBoss = true;
    this.bossKind = 'heresiarch';
    this.kind = 'heresiarch';
    this.active = false;
  }

  public override getBossHud(): BossHudInfo | null {
    if (this.dead || !this.active) return null;
    return {
      id: this.id,
      kind: 'heresiarch',
      name: BOSS_TEXT.heresiarch.name,
      subtitle: BOSS_TEXT.heresiarch.subtitle,
      hp: this.hp,
      maxHp: this.maxHp,
      shieldPips: this.shieldPips,
      maxShieldPips: this.maxShield,
      immunities: this.immunities,
      resistances: this.resistances,
      stateLabel: this.shieldPips > 0 ? `Тёмный щит (${this.shieldPips}/${this.maxShield})` : 'Щит разбит — уязвим!',
    };
  }

  public override takeDamage(info: DamageInfo, ctx: CombatContext): DamageResult {
    if (this.dead) return { dealt: 0, killed: false, weakpoint: false, elementWeak: false, blocked: true };
    if (this.isImmuneTo(info.element)) return this.makeImmuneResult(info, ctx);
    if (this.shieldPips > 0) {
      if (info.fromPool) {
        return { dealt: 0, killed: false, weakpoint: false, elementWeak: false, blocked: true };
      }
      this.shieldPips -= 1;
      ctx.playSfx('block', 1.0);
      ctx.fx.burst(info.hitPoint ?? this.getCenter(), 0xe879f9, 12, 6, 2);
      if (this.shieldPips === 0) {
        this.shieldRegenTimer = 6.5;
        ctx.showBanner('Тёмный щит Хересиарха разбит! Атакуйте!', 'success');
      }
      return { dealt: 0, killed: false, weakpoint: false, elementWeak: false, blocked: true, label: 'ЩИТ' };
    }
    return super.takeDamage(info, ctx);
  }

  public override update(dt: number, ctx: CombatContext): void {
    if (this.dead) {
      this.updateDeathAnim(dt, ctx.time);
      return;
    }
    if (!this.active) return;
    if (!this.updateCommonTimers(dt, ctx)) return;

    this.state = 'chase';
    this.animPhase += dt * 1.6 * this.getSpeedMult();
    if (this.shieldPips === 0) {
      this.shieldRegenTimer -= dt;
      if (this.shieldRegenTimer <= 0) {
        this.shieldPips = this.maxShield;
        ctx.playSfx('crystal', 0.7);
      }
    }

    if (this.rig.shieldDome) {
      this.rig.shieldDome.visible = this.shieldPips > 0;
      this.rig.shieldDome.rotation.y += dt * 0.9;
    }
    if (this.rig.shieldOrbs) {
      const totalOrbs = this.rig.shieldOrbs.length || 4;
      this.rig.shieldOrbs.forEach((orb, i) => {
        orb.visible = i < this.shieldPips;
        const a = this.animPhase + (i * Math.PI * 2) / totalOrbs;
        orb.position.set(Math.cos(a) * 2.1, 2.2 + Math.sin(a * 2) * 0.3, Math.sin(a) * 2.1);
      });
    }

    const toP = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
    this.turnToward(Math.atan2(toP.x, toP.z), 4.8, dt);

    const slowM = this.getSpeedMult();
    this.boltTimer -= dt * slowM;
    if (this.boltTimer <= 0) {
      this.boltTimer = 2.1;
      const origin = this.getCenter();
      const aim = new THREE.Vector3().subVectors(ctx.playerEye, origin).normalize();
      ctx.playSfx('portal_shot', 0.7);
      for (const a of [-0.22, 0, 0.22]) {
        ctx.spawnProjectile({
          fromPlayer: false,
          fromBoss: true,
          pos: origin,
          vel: aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a).multiplyScalar(17.5),
          damage: 16,
          element: 'dark',
          color: 0xe879f9,
          radius: 0.3,
        });
      }
    }

    this.meteorTimer -= dt * slowM;
    if (this.meteorTimer <= 0) {
      this.meteorTimer = this.hp < this.maxHp * 0.5 ? 2.2 : 2.75;
      this.attackAnim = 1.0;
      ctx.playSfx('fireball', 0.9);
      const base = ctx.playerPos.clone();
      ctx.fx.spawnMeteor(base, 3.2, 24, 1.2);
      const a = Math.random() * Math.PI * 2;
      ctx.fx.spawnMeteor(base.clone().add(new THREE.Vector3(Math.cos(a) * 4.4, 0, Math.sin(a) * 4.4)), 3.0, 22, 1.4);
      ctx.fx.spawnMeteor(base.clone().add(new THREE.Vector3(Math.cos(a + 2.4) * 4.8, 0, Math.sin(a + 2.4) * 4.8)), 3.0, 22, 1.55);
    }

    this.summonTimer -= dt;
    if (this.summonTimer <= 0) {
      this.summonTimer = 12.5;
      const cap = 2 * (ctx.enemyCountMult ?? 1);
      const cur = ctx.countEnemiesByTag('heresiarch_bishop');
      if (cur < cap) {
        const needed = Math.min(2 * (ctx.enemyCountMult ?? 1), cap - cur);
        for (let i = 0; i < needed; i++) {
          const ang = (i / Math.max(1, needed)) * Math.PI * 2;
          const sp = new THREE.Vector3(this.pos.x + Math.cos(ang) * 3.6, this.pos.y, this.pos.z + Math.sin(ang) * 2.4 + 1.2);
          ctx.spawnEnemy('dark_bishop', sp, 'heresiarch_bishop');
          ctx.fx.burst(sp.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xc026d3, 12, 5, 0);
        }
      }
    }

    this.tpTimer -= dt;
    if (this.tpTimer <= 0 && this.anchors.length > 1) {
      this.tpTimer = 5.6;
      ctx.fx.burst(this.getCenter(), 0xc026d3, 16, 6, 0);
      this.anchorIdx = (this.anchorIdx + 1 + Math.floor(Math.random() * (this.anchors.length - 1))) % this.anchors.length;
      this.pos.copy(this.anchors[this.anchorIdx]);
      ctx.fx.burst(this.getCenter(), 0xc026d3, 16, 6, 0);
      ctx.playSfx('teleport', 0.85);
    }

    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.order = 'YXZ';
    this.rig.body.rotation.y = this.yaw;
    this.applyRigAnim(ctx, 0.25, this.meteorTimer < 0.45 ? 1 - this.meteorTimer / 0.45 : 0);
  }

  protected override die(ctx: CombatContext): void {
    super.die(ctx);
    ctx.spawnBossDrop('heresiarch', this.pos.clone());
    ctx.showBanner('Хересиарх повержен! Заберите Страницу VI.', 'gold');
  }
}
