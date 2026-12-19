import * as THREE from 'three';
import type { BossHudInfo } from '../../game/types';
import { BOSS_TEXT } from '../../i18n/ru';
import { createBossRig } from '../../assets/procedural/meshes';
import { Enemy, type CombatContext, type DamageInfo, type DamageResult } from '../Enemy';

export type TriadRole = 'zedek' | 'traductus' | 'menelkir';

export class TriadMage extends Enemy {
  public role: TriadRole;
  private anchors: THREE.Vector3[];
  private actionTimer = 1.6;
  private tpTimer = 5.5;
  private dashTimer = 0;
  private dashDir = new THREE.Vector3();
  private dashHit = false;
  private healFxTimer = 0;
  private linkPct = 50;
  private castToggle = false;

  constructor(role: TriadRole, pos: THREE.Vector3, anchors: THREE.Vector3[]) {
    super(
      {
        kind: 'dark_bishop',
        hp: 320,
        damage: role === 'zedek' ? 28 : role === 'traductus' ? 20 : 22,
        speed: role === 'zedek' ? 5.8 : 4.0,
        radius: 0.95,
        height: 3.1,
        weakness: role === 'zedek' ? 'fire' : role === 'traductus' ? 'fire' : 'lightning',
        secondaryWeakness: role === 'menelkir' ? 'acid' : undefined,
        immunities: role === 'zedek' ? ['acid'] : role === 'traductus' ? ['lightning'] : ['ice'],
        resistances: role === 'zedek' ? ['physical'] : role === 'traductus' ? ['ice'] : ['fire'],
        aggroRange: 38,
        attackRange: role === 'zedek' ? 3.2 : 20,
        attackCooldown: 1.8,
        telegraphSec: 0.35,
        style: 'bishop',
      },
      pos,
      createBossRig(role)
    );
    this.role = role;
    this.anchors = anchors;
    this.isBoss = true;
    this.bossKind = role;
    this.kind = role;
    this.active = false;
  }

  public override getBossHud(): BossHudInfo | null {
    if (this.dead || !this.active) return null;
    const t = BOSS_TEXT[this.role];
    return {
      id: this.id,
      kind: this.role,
      name: t.name,
      subtitle: t.subtitle,
      hp: this.hp,
      maxHp: this.maxHp,
      shieldedPct: this.linkPct,
      immunities: this.immunities,
      resistances: this.resistances,
      stateLabel: this.role === 'traductus' ? 'Лекарь' : undefined,
    };
  }

  private computeLinkPct(alive: number): number {
    return alive >= 3 ? 50 : alive === 2 ? 25 : 0;
  }

  public override takeDamage(info: DamageInfo, ctx: CombatContext): DamageResult {
    this.linkPct = this.computeLinkPct(ctx.countAliveTriad());
    const scaled = info.amount * (1 - this.linkPct / 100);
    return super.takeDamage({ ...info, amount: scaled }, ctx);
  }

  public override update(dt: number, ctx: CombatContext): void {
    if (this.dead) {
      this.updateDeathAnim(dt, ctx.time);
      return;
    }
    if (!this.active) return;
    this.linkPct = this.computeLinkPct(ctx.countAliveTriad());
    if (this.rig.shieldDome) {
      this.rig.shieldDome.visible = this.linkPct > 0;
      (this.rig.shieldDome.material as THREE.MeshBasicMaterial).opacity = this.linkPct >= 50 ? 0.34 : 0.18;
      this.rig.shieldDome.rotation.y += dt * 1.1;
    }
    if (!this.updateCommonTimers(dt, ctx)) return;

    this.state = 'chase';
    const slowM = this.getSpeedMult();
    this.animPhase += dt * 1.4 * slowM;
    const toP = new THREE.Vector3().subVectors(ctx.playerPos, this.pos);
    const hDist = Math.hypot(toP.x, toP.z);
    this.turnToward(Math.atan2(toP.x, toP.z), 6.2 * slowM, dt);
    const dirX = hDist > 0.1 ? toP.x / hDist : 0;
    const dirZ = hDist > 0.1 ? toP.z / hDist : 1;

    if (this.role === 'zedek') {
      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        this.vel.x = this.dashDir.x * 15;
        this.vel.z = this.dashDir.z * 15;
        if (!this.dashHit && hDist < 2.6) {
          this.dashHit = true;
          this.attackAnim = 1.0;
          ctx.damagePlayer(28, { knockDir: this.dashDir, knockForce: 10, attacker: this, isMelee: true, fromBoss: true });
        }
      } else {
        this.vel.x = dirX * this.speed;
        this.vel.z = dirZ * this.speed;
        this.actionTimer -= dt * slowM;
        if (this.actionTimer <= 0) {
          if (hDist < 12) {
            this.dashTimer = 0.68;
            this.dashDir.set(dirX, 0, dirZ);
            this.dashHit = false;
            this.actionTimer = 2.4;
            ctx.playSfx('swing', 1.0);
          } else {
            // Throw twin axes
            this.actionTimer = 1.95;
            this.attackAnim = 1.0;
            const origin = this.getCenter();
            const aim = new THREE.Vector3().subVectors(ctx.playerEye, origin).normalize();
            for (const a of [-0.12, 0.12]) {
              ctx.spawnProjectile({
                fromPlayer: false,
                fromBoss: true,
                pos: origin,
                vel: aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a).multiplyScalar(20.5),
                damage: 17,
                element: 'physical',
                color: 0xf87171,
                radius: 0.32,
              });
            }
            ctx.playSfx('swing', 0.85);
          }
        }
      }
    } else if (this.role === 'traductus') {
      // Self-heal 12 HP/sec and gently mend allies while Zedek lives
      const zedek = ctx.getBossByKind('zedek');
      if (zedek && !zedek.dead) {
        if (this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 12 * dt);
        if (zedek.hp < zedek.maxHp) zedek.hp = Math.min(zedek.maxHp, zedek.hp + 3 * dt);
        const men = ctx.getBossByKind('menelkir');
        if (men && !men.dead && men.hp < men.maxHp) men.hp = Math.min(men.maxHp, men.hp + 3 * dt);
        this.healFxTimer -= dt;
        if (this.healFxTimer <= 0 && this.hp < this.maxHp) {
          this.healFxTimer = 0.45;
          ctx.fx.burst(this.getCenter(), 0xfde047, 3, 2, -2, 0.7);
        }
      }
      this.vel.x = (hDist < 9 ? -dirX : -dirZ) * this.speed * 0.75;
      this.vel.z = (hDist < 9 ? -dirZ : dirX) * this.speed * 0.75;
      this.actionTimer -= dt * slowM;
      if (this.actionTimer <= 0) {
        this.actionTimer = 2.15;
        this.attackAnim = 1.0;
        const origin = this.getCenter();
        const aim = new THREE.Vector3().subVectors(ctx.playerEye, origin).normalize();
        ctx.playSfx('lightning', 0.8);
        for (const a of [-0.11, 0.11]) {
          ctx.spawnProjectile({
            fromPlayer: false,
            fromBoss: true,
            pos: origin,
            vel: aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a).multiplyScalar(21),
            damage: 20,
            element: 'lightning',
            color: 0xffe44d,
            radius: 0.28,
          });
        }
      }
    } else {
      // Menelkir: alternating fire/frost 3-orb fan + teleport
      this.vel.x = -dirZ * this.speed * 0.65;
      this.vel.z = dirX * this.speed * 0.65;
      this.actionTimer -= dt * slowM;
      if (this.actionTimer <= 0) {
        this.actionTimer = 1.95;
        this.attackAnim = 1.0;
        this.castToggle = !this.castToggle;
        const origin = this.getCenter();
        const aim = new THREE.Vector3().subVectors(ctx.playerEye, origin).normalize();
        ctx.playSfx(this.castToggle ? 'ice' : 'fireball', 0.8);
        for (const a of [-0.2, 0, 0.2]) {
          ctx.spawnProjectile({
            fromPlayer: false,
            fromBoss: true,
            pos: origin,
            vel: aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a).multiplyScalar(18),
            damage: this.castToggle ? 16 : 20,
            element: this.castToggle ? 'ice' : 'fire',
            color: this.castToggle ? 0x58d8ff : 0xff5a1f,
            radius: 0.34,
            aoeRadius: this.castToggle ? 1.4 : 2.0,
            slowSec: this.castToggle ? 2.5 : 0,
            burnSec: this.castToggle ? 0 : 2.0,
          });
        }
      }
      this.tpTimer -= dt;
      if (this.tpTimer <= 0 && this.anchors.length > 0) {
        this.tpTimer = 4.5;
        ctx.fx.burst(this.getCenter(), 0x38bdf8, 12, 5, 0);
        this.pos.copy(this.anchors[Math.floor(Math.random() * this.anchors.length)]);
        ctx.playSfx('teleport', 0.75);
      }
    }

    this.vel.x *= slowM;
    this.vel.z *= slowM;
    this.vel.y -= 22 * dt;
    const mv = ctx.physics.moveCylinder(this.pos, this.vel, this.radius, this.height, dt, 0.55, false);
    this.isGrounded = mv.grounded;
    const hSpd = Math.hypot(this.vel.x, this.vel.z);
    this.stridePhase += hSpd * 1.9 * dt;
    this.rig.root.position.copy(this.pos);
    this.rig.body.rotation.order = 'YXZ';
    this.rig.body.rotation.y = this.yaw;
    this.applyRigAnim(ctx, hSpd / this.speed, this.actionTimer < 0.35 ? 1 - this.actionTimer / 0.35 : 0);
  }

  protected override die(ctx: CombatContext): void {
    super.die(ctx);
    ctx.openDoor(`triad_door_${this.role}`);
    const left = ctx.countAliveTriad();
    if (left === 2) {
      ctx.showBanner(`${BOSS_TEXT[this.role].name} пал! Щит Триады ослаблен (−25%), его рычаг открыт!`, 'success');
    } else if (left === 1) {
      ctx.showBanner(`${BOSS_TEXT[this.role].name} пал! Щит Триады разрушен, его рычаг открыт!`, 'success');
    } else {
      ctx.spawnBossDrop(this.role, this.pos.clone());
      ctx.showBanner('Триада магов повержена! Заберите Страницу VII и нажмите их рычаги!', 'gold');
    }
  }
}
