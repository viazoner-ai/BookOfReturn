import * as THREE from 'three';
import type { PotionType, UpgradePartId, WeaponId } from '../game/types';
import { POTION_TEXT } from '../i18n/ru';

export type PickupKind =
  | 'page'
  | 'weapon'
  | 'part'
  | 'potion'
  | 'health'
  | 'health_capsule'
  | 'mana'
  | 'mana_flask'
  | 'bolts'
  | 'amulet'
  | 'stone'
  | 'chest_page'
  | 'fire_urn'
  | 'artifact';

export interface PickupInit {
  id: string;
  kind: PickupKind;
  pos: THREE.Vector3;
  label: string;
  pageNumber?: number;
  weaponId?: WeaponId;
  partId?: UpgradePartId;
  potionType?: PotionType;
  amount?: number;
  respawnSec?: number;
  requireInteract?: boolean;
  isSecret?: boolean;
  isDropped?: boolean;
}

export class Pickup {
  public id: string;
  public kind: PickupKind;
  public pos: THREE.Vector3;
  public baseY: number;
  public label: string;
  public pageNumber?: number;
  public weaponId?: WeaponId;
  public partId?: UpgradePartId;
  public potionType?: PotionType;
  public amount: number;
  public respawnSec: number;
  public respawnTimer = 0;
  public requireInteract: boolean;
  public isSecret: boolean;
  public isDropped: boolean;
  public collected = false;
  public mesh: THREE.Group;
  private floatObj: THREE.Object3D;
  private lid?: THREE.Object3D;
  private phase = Math.random() * Math.PI * 2;
  private dropHop = 0;

  constructor(init: PickupInit) {
    this.id = init.id;
    this.kind = init.kind;
    this.pos = init.pos.clone();
    this.baseY = init.pos.y;
    this.label = init.label;
    this.pageNumber = init.pageNumber;
    this.weaponId = init.weaponId;
    this.partId = init.partId;
    this.potionType = init.potionType;
    this.amount = init.amount ?? 1;
    this.respawnSec = init.respawnSec ?? 0;
    this.requireInteract = init.requireInteract ?? (init.kind === 'chest_page' || init.kind === 'fire_urn');
    this.isSecret = Boolean(init.isSecret);
    this.isDropped = Boolean(init.isDropped);
    this.dropHop = this.isDropped ? 1.0 : 0;

    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.pos);
    this.floatObj = new THREE.Group();
    this.mesh.add(this.floatObj);

    this.buildVisual();
  }

  private buildFlask(liquidColor: number, isMana = false): THREE.Group {
    const g = new THREE.Group();
    const liquid = new THREE.Mesh(
      isMana ? new THREE.OctahedronGeometry(0.24, 1) : new THREE.SphereGeometry(0.23, 12, 10),
      new THREE.MeshStandardMaterial({
        color: liquidColor,
        emissive: liquidColor,
        emissiveIntensity: 1.25,
        roughness: 0.15,
        metalness: 0.1,
      })
    );
    liquid.position.y = 0.58;
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.28,
        roughness: 0.08,
        metalness: 0.2,
      })
    );
    glass.position.y = 0.58;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4a64a, roughness: 0.3, metalness: 0.85 })
    );
    collar.position.y = 0.84;
    const cork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.07, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0x9c7248, roughness: 0.85 })
    );
    cork.position.y = 0.94;
    g.add(liquid, glass, collar, cork);
    return g;
  }

  private buildVisual(): void {
    const glowMat = (color: number, ei = 1.4) =>
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: ei, roughness: 0.25, metalness: 0.2 });

    switch (this.kind) {
      case 'page': {
        const sheet = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.82, 0.06),
          new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffb833, emissiveIntensity: 0.95, roughness: 0.4 })
        );
        sheet.position.y = 1.05;
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.58, 0.04, 6, 20),
          new THREE.MeshBasicMaterial({ color: 0xffe07d })
        );
        halo.position.y = 1.05;
        this.floatObj.add(sheet, halo);
        if (!this.isSecret) {
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.35, 3.6, 8, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xffd566, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })
          );
          beam.position.y = 1.8;
          this.mesh.add(beam);
        }
        break;
      }
      case 'chest_page': {
        const wood = new THREE.MeshStandardMaterial({ color: 0x5e3b1e, roughness: 0.65 });
        const gold = new THREE.MeshStandardMaterial({ color: 0xe0b24c, roughness: 0.3, metalness: 0.85, emissive: 0x704800, emissiveIntensity: 0.4 });
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.92), wood);
        box.position.y = 0.36;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.14, 0.98), gold);
        trim.position.y = 0.68;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.32, 0.94), wood);
        lid.position.set(0, 0.88, 0);
        const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.12), gold);
        lock.position.set(0, 0.66, 0.48);
        this.lid = lid;
        this.mesh.add(box, trim, lid, lock);
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), glowMat(0xffd54f, 1.5));
        beacon.position.y = 1.48;
        this.floatObj.add(beacon);
        break;
      }
      case 'weapon': {
        if (this.weaponId === 'darkmatter') {
          const ped = new THREE.Mesh(
            new THREE.CylinderGeometry(0.72, 0.95, 0.68, 8),
            new THREE.MeshStandardMaterial({ color: 0x1d112b, emissive: 0x3b0764, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.65 })
          );
          ped.position.y = 0.34;
          this.mesh.add(ped);
          const core = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), new THREE.MeshBasicMaterial({ color: 0x04010a }));
          core.position.y = 1.45;
          const r1 = new THREE.Mesh(
            new THREE.TorusGeometry(0.62, 0.06, 8, 24),
            new THREE.MeshBasicMaterial({ color: 0xd946ef, transparent: true, opacity: 0.9 })
          );
          r1.position.y = 1.45;
          r1.rotation.x = Math.PI * 0.36;
          const r2 = new THREE.Mesh(
            new THREE.TorusGeometry(0.48, 0.04, 6, 20),
            new THREE.MeshBasicMaterial({ color: 0xf5d0fe })
          );
          r2.position.y = 1.45;
          r2.rotation.set(0.4, 0.9, 0);
          this.floatObj.add(core, r1, r2);
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.55, 5.2, 10, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xc026d3, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
          );
          beam.position.y = 2.6;
          this.floatObj.add(beam);
          break;
        }
        const ped = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.68, 0.45, 8),
          new THREE.MeshStandardMaterial({ color: 0x5b554e, roughness: 0.7 })
        );
        ped.position.y = 0.22;
        this.mesh.add(ped);
        const icon = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), glowMat(0x5ef2ff, 1.5));
        icon.scale.set(0.8, 1.4, 0.8);
        icon.position.y = 1.15;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.035, 6, 18), new THREE.MeshBasicMaterial({ color: 0xf0c878 }));
        ring.position.y = 1.15;
        this.floatObj.add(icon, ring);
        break;
      }
      case 'part': {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), glowMat(0xe879f9, 1.6));
        gem.position.y = 0.95;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 16), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
        ring.position.y = 0.95;
        ring.rotation.x = 0.9;
        this.floatObj.add(gem, ring);
        break;
      }
      case 'potion': {
        const col = this.potionType ? new THREE.Color(POTION_TEXT[this.potionType].color).getHex() : 0xe53935;
        this.floatObj.add(this.buildFlask(col, false));
        break;
      }
      case 'health_capsule': {
        // Sleek glowing ruby-and-brass healing capsule (instant HP)
        const capGroup = new THREE.Group();
        capGroup.position.y = 0.58;
        capGroup.rotation.z = 0.45;
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.28, 6, 10), glowMat(0xff3b5c, 1.35));
        const brass = new THREE.MeshStandardMaterial({ color: 0xe6be63, roughness: 0.25, metalness: 0.85 });
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.09, 10), brass);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.31), new THREE.MeshBasicMaterial({ color: 0xfff5f5 }));
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.18, 0.31), new THREE.MeshBasicMaterial({ color: 0xfff5f5 }));
        capGroup.add(body, band, crossH, crossV);
        this.floatObj.add(capGroup);
        break;
      }
      case 'health': {
        this.floatObj.add(this.buildFlask(0xff3333, false));
        break;
      }
      case 'mana':
      case 'mana_flask': {
        this.floatObj.add(this.buildFlask(0x29b6f6, true));
        break;
      }
      case 'bolts': {
        // Leather quiver with 4 gleaming crossbow bolts
        const q = new THREE.Group();
        q.position.y = 0.55;
        q.rotation.z = -0.32;
        const leather = new THREE.MeshStandardMaterial({ color: 0x6b3f20, roughness: 0.65 });
        const brass = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.3, metalness: 0.8, emissive: 0x5c3b08, emissiveIntensity: 0.45 });
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.58, 8), leather);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.08, 8), brass);
        rim.position.y = 0.25;
        q.add(tube, rim);
        const shaftM = new THREE.MeshStandardMaterial({ color: 0xb88b58, roughness: 0.5 });
        const tipM = glowMat(0xe2f1ff, 0.85);
        const fletchM = new THREE.MeshBasicMaterial({ color: 0xf0c878 });
        const offs: [number, number][] = [[-0.06, -0.04], [0.06, -0.03], [0, 0.06], [0.02, -0.01]];
        offs.forEach(([ox, oz], idx) => {
          const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 5), shaftM);
          sh.position.set(ox, 0.3 + (idx % 2) * 0.04, oz);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 5), tipM);
          tip.position.set(ox, 0.56 + (idx % 2) * 0.04, oz);
          const fl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.018), fletchM);
          fl.position.set(ox, 0.42, oz);
          q.add(sh, tip, fl);
        });
        this.floatObj.add(q);
        break;
      }
      case 'artifact': {
        const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), glowMat(0x8be9ff, 2.1));
        crystal.position.y = 0.95;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.055, 8, 28), new THREE.MeshBasicMaterial({ color: 0xc7f6ff, transparent: true, opacity: 0.85 }));
        ring.position.y = 0.95;
        ring.rotation.x = Math.PI / 2.3;
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 24), new THREE.MeshBasicMaterial({ color: 0x52cfff, transparent: true, opacity: 0.8 }));
        halo.position.y = 0.95;
        halo.rotation.set(0.7, 0.2, 0.8);
        this.floatObj.add(crystal, ring, halo, new THREE.PointLight(0x69dcff, 5, 9, 2));
        break;
      }
      case 'amulet': {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 18), glowMat(0xf5c542, 1.3));
        ring.position.y = 1.0;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat(0x4ef2b8, 1.8));
        gem.position.y = 1.0;
        this.floatObj.add(ring, gem);
        break;
      }
      case 'stone': {
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.32, 0),
          new THREE.MeshStandardMaterial({ color: 0x9b958a, roughness: 0.85, emissive: 0x3b3528, emissiveIntensity: 0.35 })
        );
        rock.position.y = 0.35;
        this.floatObj.add(rock);
        break;
      }
      case 'fire_urn': {
        const urn = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.32, 1.0, 8),
          new THREE.MeshStandardMaterial({ color: 0x7c4520, roughness: 0.55, metalness: 0.3 })
        );
        urn.position.y = 0.5;
        this.mesh.add(urn);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.75, 6), new THREE.MeshBasicMaterial({ color: 0xff6d00 }));
        flame.position.y = 1.35;
        this.floatObj.add(flame);
        break;
      }
    }
  }

  public markCollected(): void {
    if (this.kind === 'chest_page') {
      this.collected = true;
      if (this.lid) {
        this.lid.rotation.x = -1.1;
        this.lid.position.set(0, 1.05, -0.35);
      }
      this.floatObj.visible = false;
      return;
    }
    if (this.respawnSec > 0) {
      this.collected = true;
      this.respawnTimer = this.respawnSec;
      this.floatObj.visible = false;
      return;
    }
    this.collected = true;
    this.mesh.visible = false;
  }

  public update(dt: number, time: number): void {
    if (this.collected) {
      if (this.respawnSec > 0) {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) {
          this.collected = false;
          this.floatObj.visible = true;
        }
      }
      return;
    }
    if (this.dropHop > 0) {
      this.dropHop = Math.max(0, this.dropHop - dt * 2.4);
    }
    const hopY = Math.sin(this.dropHop * Math.PI) * 0.85;
    if (this.kind !== 'stone') {
      this.floatObj.rotation.y += dt * 1.6;
      this.floatObj.position.y = hopY + Math.sin(time * 2.6 + this.phase) * 0.1;
    } else {
      this.floatObj.position.y = hopY;
    }
  }
}
