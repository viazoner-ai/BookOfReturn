import * as THREE from 'three';
import type { ElementType, PuzzleType } from '../game/types';
import { textures } from '../assets/procedural/textures';
import type { PhysicsWorld } from '../game/Physics';

export interface LeverInit {
  id: string;
  puzzleType: PuzzleType; // A, B, C, D, E, F, G
  pos: THREE.Vector3;
  rotY?: number;
  label: string;
  countsForPortal?: boolean;
  sequenceGroup?: string;
  sequenceElement?: ElementType;
  requiredElement?: ElementType; // for Type F crystal
  hp?: number; // for Type E wall / Type G totem
  size?: [number, number, number]; // for Type E destructible wall/crate
  isCrate?: boolean;
  isVoidWall?: boolean;
  isBell?: boolean;
  latchSeconds?: number; // for Type D pressure plate (0 = permanent once pressed)
  onActivate?: () => void;
  onDeactivate?: () => void;
  onHitWrong?: () => void;
}

const ELEM_HEX: Record<ElementType, number> = {
  fire: 0xff5a1f,
  ice: 0x4fd8ff,
  lightning: 0xffe44d,
  acid: 0x7dff42,
  dark: 0xb46bff,
  holy: 0xfff3b0,
  arcane: 0x67fff0,
  physical: 0xd4a64a,
};

export class PuzzleNode {
  public id: string;
  public puzzleType: PuzzleType;
  public pos: THREE.Vector3;
  public label: string;
  public countsForPortal: boolean;
  public sequenceGroup?: string;
  public sequenceElement?: ElementType;
  public requiredElement?: ElementType;
  public hp: number;
  public maxHp: number;
  public size: [number, number, number];
  public isCrate: boolean;
  public isVoidWall: boolean;
  public isBell: boolean;
  public latchSeconds: number;
  public latchTimer = 0;
  public activated = false;
  public locked = false;
  public colliderId?: string;
  public mesh: THREE.Group;
  private handle?: THREE.Object3D;
  private indicator?: THREE.MeshStandardMaterial;
  private plateMesh?: THREE.Mesh;
  private crystalMesh?: THREE.Mesh;
  private bellSwing = 0;
  public onActivate?: () => void;
  public onDeactivate?: () => void;
  public onHitWrong?: () => void;

  constructor(init: LeverInit, physics: PhysicsWorld) {
    this.id = init.id;
    this.puzzleType = init.puzzleType;
    this.pos = init.pos.clone();
    this.label = init.label;
    this.countsForPortal = Boolean(init.countsForPortal);
    this.sequenceGroup = init.sequenceGroup;
    this.sequenceElement = init.sequenceElement;
    this.requiredElement = init.requiredElement;
    this.hp = init.hp ?? (init.puzzleType === 'E' ? 18 : init.puzzleType === 'G' ? 15 : 1);
    this.maxHp = this.hp;
    this.size = init.size ?? [3.6, 3.6, 0.8];
    this.isCrate = Boolean(init.isCrate);
    this.isVoidWall = Boolean(init.isVoidWall);
    this.isBell = Boolean(init.isBell);
    this.latchSeconds = init.latchSeconds ?? 0;
    this.onActivate = init.onActivate;
    this.onDeactivate = init.onDeactivate;
    this.onHitWrong = init.onHitWrong;

    this.mesh = new THREE.Group();
    this.mesh.position.copy(this.pos);
    if (init.rotY) this.mesh.rotation.y = init.rotY;

    this.build(physics);
  }

  private build(physics: PhysicsWorld): void {
    if (this.puzzleType === 'A' || this.puzzleType === 'B' || this.puzzleType === 'C') {
      // Hexen-style rusty iron chain/lever on bronze-trimmed stone housing
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.92, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x4a3d33, roughness: 0.65, metalness: 0.45 })
      );
      base.position.y = 0.46;
      const col = this.sequenceElement ? ELEM_HEX[this.sequenceElement] : 0xff4433;
      this.indicator = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: this.sequenceElement ? 0.9 : 0.75,
        roughness: 0.25,
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), this.indicator);
      gem.position.set(0, 1.05, 0.12);

      const pivot = new THREE.Group();
      pivot.position.set(0, 0.48, 0.18);
      pivot.rotation.x = -0.65;
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.78, 6),
        new THREE.MeshStandardMaterial({ color: 0x8c5a36, roughness: 0.5, metalness: 0.7 })
      );
      rod.position.y = 0.36;
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.85 })
      );
      knob.position.y = 0.76;
      pivot.add(rod, knob);
      this.handle = pivot;
      this.mesh.add(base, gem, pivot);

      if (this.sequenceElement) {
        const plaque = new THREE.Mesh(
          new THREE.PlaneGeometry(0.95, 0.95),
          new THREE.MeshBasicMaterial({ map: textures.getRuneTexture(this.sequenceElement), side: THREE.DoubleSide })
        );
        plaque.position.set(0, 1.75, 0.1);
        this.mesh.add(plaque);
      }
      return;
    }

    if (this.puzzleType === 'D') {
      // Pressure plate
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.12, 2.1),
        new THREE.MeshStandardMaterial({ color: 0x3b352e, roughness: 0.8 })
      );
      rim.position.y = 0.06;
      this.indicator = new THREE.MeshStandardMaterial({
        color: 0xb88b4a,
        emissive: 0x7a4a10,
        emissiveIntensity: 0.5,
        roughness: 0.5,
      });
      this.plateMesh = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.18, 1.65), this.indicator);
      this.plateMesh.position.y = 0.14;
      this.mesh.add(rim, this.plateMesh);
      return;
    }

    if (this.puzzleType === 'E') {
      // Destructible cracked wall or crate
      const [w, h, d] = this.size;
      const mat = this.isCrate
        ? textures.getMaterial('crate', 1, 1)
        : textures.getMaterial(this.isVoidWall ? 'void_cracked' : 'cracked_wall', Math.max(1, Math.max(w, d) / 2.5), Math.max(1, h / 2.5));
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      box.position.y = h * 0.5;
      box.castShadow = true;
      box.receiveShadow = true;
      this.mesh.add(box);
      this.colliderId = physics.addBox(this.pos.x, this.pos.y + h * 0.5, this.pos.z, w, h, d, 'stone', `destr_${this.id}`, 'destructible');
      return;
    }

    if (this.puzzleType === 'F') {
      // Elemental crystal receiver
      const elem = this.requiredElement ?? 'fire';
      const col = ELEM_HEX[elem];
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.72, 0.95, 6),
        new THREE.MeshStandardMaterial({ color: 0x453e38, roughness: 0.75 })
      );
      ped.position.y = 0.48;
      this.indicator = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.55,
        roughness: 0.15,
        metalness: 0.25,
      });
      this.crystalMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), this.indicator);
      this.crystalMesh.scale.set(0.85, 1.55, 0.85);
      this.crystalMesh.position.y = 1.85;
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({ map: textures.getRuneTexture(elem), side: THREE.DoubleSide })
      );
      sign.position.set(0, 0.52, 0.68);
      this.mesh.add(ped, this.crystalMesh, sign);
      this.colliderId = physics.addBox(this.pos.x, this.pos.y + 1.2, this.pos.z, 1.1, 2.4, 1.1, 'stone', `crys_${this.id}`);
      return;
    }

    if (this.puzzleType === 'G') {
      if (this.isBell) {
        const frameM = new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 0.65, metalness: 0.4 });
        for (const sx of [-1.0, 1.0]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.2, 0.26), frameM);
          post.position.set(sx, 1.6, 0);
          this.mesh.add(post);
        }
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 0.3), frameM);
        top.position.y = 3.2;
        const pivot = new THREE.Group();
        pivot.position.y = 3.0;
        this.indicator = new THREE.MeshStandardMaterial({
          color: 0xe2b14c,
          emissive: 0x7a4e08,
          emissiveIntensity: 0.6,
          roughness: 0.25,
          metalness: 0.85,
        });
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.72, 1.1, 12), this.indicator);
        bell.position.y = -0.75;
        pivot.add(bell);
        this.handle = pivot;
        this.mesh.add(top, pivot);
      } else {
        // Bone-forest totem (Type G)
        const wood = new THREE.MeshStandardMaterial({ color: 0x4a3930, roughness: 0.82 });
        const bone = new THREE.MeshStandardMaterial({ color: 0xd9d0be, roughness: 0.65 });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 2.8, 7), wood);
        pole.position.y = 1.4;
        const skull = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.7, 0.7), bone);
        skull.position.y = 2.65;
        this.indicator = new THREE.MeshStandardMaterial({
          color: 0xff5252,
          emissive: 0xff2222,
          emissiveIntensity: 1.5,
        });
        const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), this.indicator);
        eyeL.position.set(-0.18, 2.7, 0.36);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.18;
        const cross = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 0.22), bone);
        cross.position.y = 1.95;
        this.mesh.add(pole, skull, eyeL, eyeR, cross);
        this.colliderId = physics.addBox(this.pos.x, this.pos.y + 1.5, this.pos.z, 1.0, 3.0, 1.0, 'wood', `totem_${this.id}`);
      }
    }
  }

  public setLeverState(on: boolean): void {
    this.activated = on;
    if (this.indicator) {
      if (on) {
        this.indicator.color.setHex(0x4ade80);
        this.indicator.emissive.setHex(0x22c55e);
        this.indicator.emissiveIntensity = 1.6;
      } else {
        const col = this.sequenceElement ? ELEM_HEX[this.sequenceElement] : 0xff4433;
        this.indicator.color.setHex(col);
        this.indicator.emissive.setHex(col);
        this.indicator.emissiveIntensity = 0.85;
      }
    }
  }

  public setCrystalLit(on: boolean): void {
    this.activated = on;
    if (this.indicator && this.requiredElement) {
      const col = ELEM_HEX[this.requiredElement];
      this.indicator.emissive.setHex(on ? 0xffffff : col);
      this.indicator.emissiveIntensity = on ? 2.4 : 0.55;
    }
  }

  public ringBell(): void {
    this.bellSwing = 1.0;
    this.activated = true;
    if (this.indicator) {
      this.indicator.emissive.setHex(0x67fff0);
      this.indicator.emissiveIntensity = 1.6;
    }
  }

  public update(dt: number, time: number): void {
    if (this.handle && (this.puzzleType === 'A' || this.puzzleType === 'B' || this.puzzleType === 'C')) {
      const target = this.activated ? 0.65 : -0.65;
      this.handle.rotation.x += (target - this.handle.rotation.x) * Math.min(1, dt * 10);
    }
    if (this.plateMesh) {
      const targetY = this.activated ? 0.05 : 0.15;
      this.plateMesh.position.y += (targetY - this.plateMesh.position.y) * Math.min(1, dt * 12);
      if (this.indicator) {
        this.indicator.emissive.setHex(this.activated ? 0x22c55e : 0x7a4a10);
        this.indicator.emissiveIntensity = this.activated ? 1.3 : 0.45;
      }
    }
    if (this.crystalMesh) {
      this.crystalMesh.rotation.y += dt * (this.activated ? 3.4 : 0.9);
      this.crystalMesh.position.y = 1.85 + Math.sin(time * 2.5) * 0.1;
    }
    if (this.isBell && this.handle && this.bellSwing > 0.01) {
      this.bellSwing = Math.max(0, this.bellSwing - dt * 0.6);
      this.handle.rotation.x = Math.sin(time * 12) * 0.45 * this.bellSwing;
    }
  }
}

export interface MovingDoor {
  id: string;
  mesh: THREE.Object3D;
  colliderId: string;
  closedPos: THREE.Vector3;
  openPos: THREE.Vector3;
  isOpen: boolean;
  isDrawbridge?: boolean;
  bridgeColliderId?: string;
  closedRotX?: number;
  openRotX?: number;
  progress: number; // 0 closed -> 1 open
  speed: number;
}

export interface IceSpikeTrap {
  pos: THREE.Vector3;
  radius: number;
  spikes: THREE.Group;
  phase: number;
  cooldown: number;
}

export interface PrisonerCell {
  id: string;
  pos: THREE.Vector3;
  doorId: string;
  npc: THREE.Group;
  freed: boolean;
  name: string;
}
