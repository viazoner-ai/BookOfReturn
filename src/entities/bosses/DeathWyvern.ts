import * as THREE from 'three';
import type { BossHudInfo } from '../../game/types';
import { BOSS_TEXT } from '../../i18n/ru';
import { createBossRig } from '../../assets/procedural/meshes';
import { Enemy, type CombatContext, type DamageInfo, type DamageResult } from '../Enemy';

export class DeathWyvern extends Enemy {
  private arenaCenter: THREE.Vector3;
  private orbitAngle = 0;
  private orbitRadius = 9.5;
  private grounded = false;
  private groundedTimer = 0;
  private wingHits = 0;
  private attackTimer = 2.2;
  private breathToggle = false;
  private hintCooldown = 0;

  constructor(arenaCenter: THREE.Vector3) {
    super(
      {
        kind: 'afrit',
        hp: 360,
        damage: 18,
        speed: 9.2,
        radius: 2.2,
        height: 3.0,
        weakness: 'ice',
        immunities: ['fire'],
        resistances: ['lightning'],
        flying: true,
        aggroRange: 42,
        attackRange: 30,
        attackCooldown: 2.2,
        telegraphSec: 0.4,
        style: 'fireball',
      },
      arenaCenter.clone().add(new THREE.Vector3(9.5, 4.8, 0)),
      createBossRig('wyvern')
    );
    this.arenaCenter = arenaCenter.clone();
    this.isBoss = true;
    this.bossKind = 'wyvern';
    this.kind = 'wyvern';
    this.active = false;
  }

  public override getBossHud(): BossHudInfo | null {
    if (this.dead || !this.active) return null;
    return {
      id: this.id,
      kind: 'wyvern',
      name: BOSS_TEXT.wyvern.name,
      subtitle: BOSS_TEXT.wyvern.subtitle,
      hp: this.hp,
      maxHp: this.maxHp,
      wingHits: this.wingHits,
      maxWingHits: 3,
      immunities: this.immunities,
      resistances: this.resistances,
      stateLabel: this.grounded ? 'Сбита на землю — уязвима!' : `В полёте · крылья ${this.wingHits}/3`,
    };
  }

  public override checkHit(point: THREE.Vector3, pad = 0.35): boolean {
    if (this.dead || !this.active) return false;
    const local = point.clone().sub(this.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw);
    // Body + wide wingspan
    const inBody = Math.abs(local.x) <= 1.6 + pad && local.y >= 0.2 - pad && local.y <= 3.1 + pad && Math.abs(local.z) <= 2.6 + pad;
    const inWings = Math.abs(local.x) <= 4.8 + pad && local.y >= 0.9 - pad && local.y <= 3.0 + pad && Math.abs(local.z) <= 1.6 + pad;
    return inBody || inWings;
  }

  public override takeDamage(info: DamageInfo, ctx: CombatContext): DamageResult {
    if (this.dead) return { dealt: 0, killed: false, weakpoint: false, elementWeak: false, blocked: true };
    if (this.isImmuneTo(info.element)) return this.makeImmuneResult(info, ctx);
    if (this.grounded) {
      return super.takeDamage({ ...info, amount: info.amount * 1.2 }, ctx);
    }

    // While airborne: check glowing chest weakpoint or wings!
    const hp = info.hitPoint ?? this.getCenter();
    const local = hp.clone().sub(this.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.yaw);
    const hitWing = Math.abs(local.x) >= 1.35;
    const hitChest = Math.abs(local.x) < 1.35 && local.z >= -0.25 && local.y <= 2.35;

    if (hitWing) {
      this.wingHits += 1;
      ctx.fx.burst(hp, 0xffd54f, 10, 5, 6);
      const res = super.takeDamage({ ...info, amount: Math.max(4, info.amount * 0.65) }, ctx);
      if (!this.dead && this.wingHits >= 3) {
        this.wingHits = 0;
        this.grounded = true;
        this.groundedTimer = 5.6;
        ctx.playSfx('boss_roar', 0.9);
        ctx.addShake(0.25);
        ctx.showBanner('Виверна сбита на землю! Атакуйте!', 'success');
      }
      return { ...res, weakpoint: true, label: 'КРЫЛО!' };
    }

    if (hitChest) {
      const res = super.takeDamage({ ...info, amount: info.amount * 1.4 }, ctx);
      return { ...res, weakpoint: true, label: 'ГРУДЬ!' };
    }

    // Glancing hit on armored back/tail
    if (this.hintCooldown <= 0) {
      this.hintCooldown = 3.0;
      ctx.showBanner('Крепкая чешуя отразила удар!', 'warn');
    }
    return { dealt: 0, killed: false, weakpoint: false, elementWeak: false, blocked: true, label: 'БРОНЯ' };
  }

  public override update(dt: number, ctx: CombatContext): void {
    if (this.dead) {
      this.updateDeathAnim(dt, ctx.time);
      return;
    }
    if (!this.active) return;
    if (this.hintCooldown > 0) this.hintCooldown -= dt;
    if (!this.updateCommonTimers(dt, ctx)) return;

    this.state = 'chase';
    const slowM = this.getSpeedMult();
    this.animPhase += dt * (this.grounded ? 0.9 : 1.15) * slowM;
    this.isGrounded = this.grounded;

    if (this.grounded) {
      this.groundedTimer -= dt;
      this.pos.y += (this.arenaCenter.y - this.pos.y) * Math.min(1, dt * 6);
      const toP = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
      this.turnToward(Math.atan2(toP.x, toP.z), 3.5 * slowM, dt);
      if (this.groundedTimer <= 0) {
        this.grounded = false;
        ctx.playSfx('boss_roar', 0.7);
      }
    } else {
      const enraged = this.hp < this.maxHp * 0.45;
      this.orbitAngle += dt * (enraged ? 0.86 : 0.72) * slowM;
      const tx = this.arenaCenter.x + Math.cos(this.orbitAngle) * this.orbitRadius;
      const tz = this.arenaCenter.z + Math.sin(this.orbitAngle) * this.orbitRadius;
      const ty = this.arenaCenter.y + 4.4 + Math.sin(this.orbitAngle * 2.2) * 0.85;
      this.pos.x += (tx - this.pos.x) * Math.min(1, dt * 4);
      this.pos.z += (tz - this.pos.z) * Math.min(1, dt * 4);
      this.pos.y += (ty - this.pos.y) * Math.min(1, dt * 4);
      const toP = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
      this.turnToward(Math.atan2(toP.x, toP.z), 4.5 * slowM, dt);

      this.attackTimer -= dt * slowM;
      if (this.attackTimer <= 0) {
        this.attackTimer = enraged ? 1.55 : 1.95;
        this.attackAnim = 1.0;
        this.breathToggle = !this.breathToggle;
        const origin = this.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
        const aim = new THREE.Vector3().subVectors(ctx.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), origin).normalize();
        if (this.breathToggle && toP.length() < 16.5) {
          // Fire breath cone (18 dmg + burn)
          ctx.playSfx('fireball', 0.95);
          for (const a of [-0.28, -0.14, 0, 0.14, 0.28]) {
            const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
            ctx.spawnProjectile({
              fromPlayer: false,
              fromBoss: true,
              pos: origin,
              vel: d.multiplyScalar(17),
              damage: 18,
              element: 'fire',
              color: 0xff7722,
              radius: 0.32,
              burnSec: 3.0,
              life: 1.5,
            });
          }
        } else {
          // Triple fireball bombardment (15 dmg, AoE 2.4m, ignites sand)
          ctx.playSfx('fireball', 0.85);
          for (const off of [-0.2, 0, 0.2]) {
            const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), off);
            ctx.spawnProjectile({
              fromPlayer: false,
              fromBoss: true,
              pos: origin,
              vel: d.multiplyScalar(17.5),
              damage: 15,
              element: 'fire',
              color: 0xff4500,
              radius: 0.38,
              aoeRadius: 2.4,
              burnSec: 2.0,
              firePool: off === 0,
            });
          }
        }
      }
    }

    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.order = 'YXZ';
    this.rig.body.rotation.y = this.yaw;
    const tele = !this.grounded && this.attackTimer < 0.45 ? 1 - this.attackTimer / 0.45 : 0;
    this.applyRigAnim(ctx, this.grounded ? 0 : 0.85, tele, 0, this.arenaCenter.y - this.pos.y);
  }

  protected override die(ctx: CombatContext): void {
    super.die(ctx);
    const dropPos = new THREE.Vector3(this.pos.x, this.arenaCenter.y, this.pos.z);
    ctx.spawnBossDrop('wyvern', dropPos);
    ctx.showBanner('Виверна Смерти повержена! Заберите Страницу IV.', 'gold');
  }
}
