import * as THREE from 'three';
import type { BossHudInfo } from '../../game/types';
import { BOSS_TEXT } from '../../i18n/ru';
import { createBossRig } from '../../assets/procedural/meshes';
import { Enemy, type CombatContext } from '../Enemy';

export class IronLich extends Enemy {
  private anchors: THREE.Vector3[];
  private summonTimer = 5.0;
  private tpTimer = 6.5;
  private shotTimer = 1.6;
  private volleyCount = 0;
  private anchorIdx = 0;

  constructor(pos: THREE.Vector3, anchors: THREE.Vector3[]) {
    super(
      {
        kind: 'dark_bishop',
        hp: 440,
        damage: 17,
        speed: 3.5,
        radius: 1.55,
        height: 3.8,
        weakness: 'holy',
        secondaryWeakness: 'lightning',
        immunities: ['ice'],
        resistances: ['acid', 'dark'],
        undead: true,
        flying: true,
        hoverHeight: 0.8,
        aggroRange: 30,
        attackRange: 26,
        attackCooldown: 1.8,
        telegraphSec: 0.4,
        style: 'bishop',
      },
      pos,
      createBossRig('iron_lich')
    );
    this.anchors = anchors;
    this.isBoss = true;
    this.bossKind = 'iron_lich';
    this.kind = 'iron_lich';
    this.active = false;
  }

  public override getBossHud(): BossHudInfo | null {
    if (this.dead || !this.active) return null;
    return {
      id: this.id,
      kind: 'iron_lich',
      name: BOSS_TEXT.iron_lich.name,
      subtitle: BOSS_TEXT.iron_lich.subtitle,
      hp: this.hp,
      maxHp: this.maxHp,
      immunities: this.immunities,
      resistances: this.resistances,
      stateLabel: 'Печать сокровищницы активна',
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
    const slowM = this.getSpeedMult();
    this.animPhase += dt * 1.4 * slowM;
    const toP = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
    this.turnToward(Math.atan2(toP.x, toP.z), 5.0 * slowM, dt);

    const enraged = this.hp < this.maxHp * 0.45;
    this.shotTimer -= dt * slowM;
    if (this.shotTimer <= 0) {
      this.shotTimer = enraged ? 1.3 : 1.65;
      this.attackAnim = 1.0;
      this.volleyCount++;
      const origin = this.getCenter();
      const aim = new THREE.Vector3().subVectors(ctx.playerEye, origin).normalize();
      if (this.volleyCount % 3 === 0) {
        // Chilling frost orb burst
        ctx.playSfx('ice', 0.85);
        for (const a of [-0.16, 0, 0.16]) {
          const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
          ctx.spawnProjectile({
            fromPlayer: false,
            fromBoss: true,
            pos: origin,
            vel: d.multiplyScalar(16.5),
            damage: 15,
            element: 'ice',
            color: 0x67e8f9,
            radius: 0.32,
            slowSec: 3.0,
            isIceOrb: true,
          });
        }
      } else {
        ctx.playSfx('portal_shot', 0.78);
        const angles = enraged ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.28, -0.14, 0, 0.14, 0.28];
        for (const a of angles) {
          const d = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
          ctx.spawnProjectile({
            fromPlayer: false,
            fromBoss: true,
            pos: origin,
            vel: d.multiplyScalar(18.5),
            damage: 17,
            element: 'dark',
            color: 0xc066ff,
            isBolt: true,
          });
        }
      }
    }

    this.summonTimer -= dt;
    if (this.summonTimer <= 0) {
      this.summonTimer = 8.5;
      const mult = ctx.enemyCountMult ?? 1;
      const cap = 4 * mult;
      if (ctx.countEnemiesByTag('lich_minion') < cap) {
        ctx.playSfx('teleport', 0.9);
        const offsets = mult >= 2 ? [-3.4, -1.6, 1.6, 3.4] : [-2.8, 2.8];
        for (const sx of offsets) {
          const sp = new THREE.Vector3(this.pos.x + sx, this.anchors[0].y, this.pos.z + 1.5);
          ctx.spawnEnemy('skeleton_guard', sp, 'lich_minion');
          ctx.fx.burst(sp.clone().add(new THREE.Vector3(0, 1, 0)), 0xb46bff, 12, 4, 2);
        }
      }
    }

    this.tpTimer -= dt;
    if (this.tpTimer <= 0 && this.anchors.length > 1) {
      this.tpTimer = enraged ? 4.2 : 5.2;
      ctx.fx.burst(this.getCenter(), 0xa855f7, 16, 6, 0);
      this.anchorIdx = (this.anchorIdx + 1 + Math.floor(Math.random() * (this.anchors.length - 1))) % this.anchors.length;
      this.pos.copy(this.anchors[this.anchorIdx]);
      ctx.fx.burst(this.getCenter(), 0xa855f7, 16, 6, 0);
      ctx.playSfx('teleport', 0.8);
    }

    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.order = 'YXZ';
    this.rig.body.rotation.y = this.yaw;
    this.applyRigAnim(ctx, 0.2, this.shotTimer < 0.35 ? 1 - this.shotTimer / 0.35 : 0, 0, -0.3);
  }

  protected override die(ctx: CombatContext): void {
    super.die(ctx);
    ctx.openDoor('treasury_door');
    ctx.spawnBossDrop('iron_lich', this.pos.clone());
    ctx.showBanner('Железный лич уничтожен! Печать сокровищницы пала — заберите Страницу V из сундука.', 'gold');
  }
}
