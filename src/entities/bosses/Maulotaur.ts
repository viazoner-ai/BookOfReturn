import * as THREE from 'three';
import type { BossHudInfo } from '../../game/types';
import { BOSS_TEXT } from '../../i18n/ru';
import { createBossRig } from '../../assets/procedural/meshes';
import { Enemy, type CombatContext } from '../Enemy';

export class Maulotaur extends Enemy {
  private mode: 'stalk' | 'windup_charge' | 'charging' | 'slam' = 'stalk';
  private modeTimer = 2.0;
  private chargeDir = new THREE.Vector3(0, 0, 1);
  private trailTimer = 0;
  private chargeHitDone = false;

  constructor(pos: THREE.Vector3) {
    super(
      {
        kind: 'ettin',
        hp: 280,
        damage: 24,
        speed: 4.9,
        radius: 1.35,
        height: 4.1,
        weakness: 'ice',
        immunities: ['fire'],
        resistances: ['acid'],
        aggroRange: 38,
        attackRange: 3.6,
        attackCooldown: 1.4,
        telegraphSec: 0.5,
        style: 'melee_aoe',
      },
      pos,
      createBossRig('maulotaur')
    );
    this.isBoss = true;
    this.bossKind = 'maulotaur';
    this.kind = 'maulotaur';
    this.active = false; // Activated after both L2 levers!
  }

  public override getBossHud(): BossHudInfo | null {
    if (this.dead || !this.active) return null;
    return {
      id: this.id,
      kind: 'maulotaur',
      name: BOSS_TEXT.maulotaur.name,
      subtitle: BOSS_TEXT.maulotaur.subtitle,
      hp: this.hp,
      maxHp: this.maxHp,
      immunities: this.immunities,
      resistances: this.resistances,
      stateLabel:
        this.mode === 'windup_charge'
          ? 'Готовит рывок!'
          : this.mode === 'charging'
          ? 'Огненный рывок'
          : this.hp < this.maxHp * 0.45
          ? 'Ярость!'
          : undefined,
    };
  }

  public override update(dt: number, ctx: CombatContext): void {
    if (this.dead) {
      this.updateDeathAnim(dt, ctx.time);
      return;
    }
    if (!this.active) return;
    if (!this.updateCommonTimers(dt, ctx)) return;

    this.state = 'chase';
    const enraged = this.hp < this.maxHp * 0.45;
    const slowM = this.getSpeedMult() * (enraged ? 1.22 : 1.0);
    const toP = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
    const hDist = Math.hypot(toP.x, toP.z);
    this.animPhase += dt * (this.mode === 'charging' ? 3.2 : 1.5) * slowM;
    let tele = 0;

    if (this.mode === 'stalk') {
      this.turnToward(Math.atan2(toP.x, toP.z), 4.8 * slowM, dt);
      const dx = hDist > 0.1 ? toP.x / hDist : 0;
      const dz = hDist > 0.1 ? toP.z / hDist : 1;
      this.vel.x = dx * this.speed * slowM;
      this.vel.z = dz * this.speed * slowM;
      this.modeTimer -= dt * slowM;
      if (hDist <= 3.8 && this.cdTimer <= 0) {
        this.mode = 'slam';
        this.modeTimer = 0.55;
        this.vel.x = 0;
        this.vel.z = 0;
      } else if (this.modeTimer <= 0 && hDist > 5.0 && hDist < 28) {
        this.mode = 'windup_charge';
        this.modeTimer = 0.85;
        this.chargeDir.set(dx, 0, dz).normalize();
        this.vel.x = 0;
        this.vel.z = 0;
        ctx.playSfx('boss_roar', 0.85);
      }
    } else if (this.mode === 'windup_charge') {
      this.turnToward(Math.atan2(toP.x, toP.z), 6.2 * slowM, dt);
      this.chargeDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      this.modeTimer -= dt * slowM;
      tele = 1 - Math.max(0, this.modeTimer / 0.85);
      if (Math.random() < 0.4) {
        ctx.fx.burst(new THREE.Vector3(this.pos.x, this.pos.y + 0.3, this.pos.z), 0xff5500, 2, 3, -2, 0.9);
      }
      if (this.modeTimer <= 0) {
        this.mode = 'charging';
        this.modeTimer = 1.15;
        this.chargeHitDone = false;
        this.trailTimer = 0;
      }
    } else if (this.mode === 'charging') {
      this.modeTimer -= dt;
      this.vel.x = this.chargeDir.x * 16.5 * slowM;
      this.vel.z = this.chargeDir.z * 16.5 * slowM;
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.trailTimer = 0.14;
        ctx.fx.spawnPool(this.pos, 1.45, 'fire', false, 5, 3.2);
      }
      if (!this.chargeHitDone && hDist < 2.65 && Math.abs(toP.y) < 3.2) {
        this.chargeHitDone = true;
        this.attackAnim = 1.0;
        ctx.damagePlayer(24, { burnSec: 3.5, knockDir: this.chargeDir, knockForce: 11, attacker: this, isMelee: true, fromBoss: true });
        ctx.addShake(0.3);
      }
      if (this.modeTimer <= 0) {
        this.mode = 'stalk';
        this.modeTimer = enraged ? 1.7 : 2.2;
        this.cdTimer = 0.9;
        // Toss 3 low-flying ember bolts after finishing a charge
        const origin = new THREE.Vector3(this.pos.x, this.pos.y + 1.2, this.pos.z);
        const aim = new THREE.Vector3().subVectors(ctx.playerEye, origin).setY(0).normalize();
        for (const a of enraged ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.26, 0, 0.26]) {
          ctx.spawnProjectile({
            fromPlayer: false,
            fromBoss: true,
            pos: origin,
            vel: aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a).multiplyScalar(14.5),
            damage: 11,
            element: 'fire',
            color: 0xff6b1a,
            radius: 0.3,
            burnSec: 2.0,
          });
        }
      }
    } else if (this.mode === 'slam') {
      this.modeTimer -= dt * slowM;
      tele = 1 - Math.max(0, this.modeTimer / 0.55);
      if (this.modeTimer <= 0) {
        this.attackAnim = 1.0;
        ctx.playSfx('explosion', 0.8);
        ctx.addShake(0.24);
        ctx.fx.burst(new THREE.Vector3(this.pos.x, this.pos.y + 0.3, this.pos.z), 0xff8833, 20, 7.5, 8, 1.3);
        ctx.fx.spawnPool(this.pos, 2.2, 'fire', false, 6, 3.5);
        if (hDist <= 4.9 && Math.abs(toP.y) < 3.0) {
          ctx.damagePlayer(19, { burnSec: 2.0, knockDir: toP.clone().normalize(), knockForce: 10, attacker: this, isMelee: true, fromBoss: true });
        }
        this.mode = 'stalk';
        this.modeTimer = enraged ? 1.5 : 1.9;
        this.cdTimer = 1.15;
      }
    }

    this.vel.y -= 22 * dt;
    const mv = ctx.physics.moveCylinder(this.pos, this.vel, this.radius, this.height, dt, 0.55, false);
    this.isGrounded = mv.grounded;
    const hSpd = Math.hypot(this.vel.x, this.vel.z);
    this.stridePhase += hSpd * 1.15 * dt;
    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.order = 'YXZ';
    this.rig.body.rotation.y = this.yaw;
    this.applyRigAnim(ctx, hSpd / this.speed, tele);
  }

  protected override die(ctx: CombatContext): void {
    super.die(ctx);
    ctx.spawnBossDrop('maulotaur', this.pos.clone());
    ctx.showBanner('Маулотавр повержен! Заберите Страницу II и Окованные перчатки пламени.', 'gold');
  }
}
