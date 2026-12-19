import * as THREE from 'three';
import type { PortalState } from '../game/types';
import { textures } from '../assets/procedural/textures';

export class Portal {
  public pos: THREE.Vector3;
  public rotY: number;
  public state: PortalState = 'dormant';
  public theme: 'default' | 'void';
  public mesh: THREE.Group;
  private vortex: THREE.Mesh;
  private vortexMat: THREE.MeshBasicMaterial;
  private runeMats: THREE.MeshStandardMaterial[] = [];
  private pageGemMat: THREE.MeshStandardMaterial;
  private light: THREE.PointLight;
  public rejectCooldown = 0;

  constructor(pos: THREE.Vector3, rotY = 0, leverCount = 2, theme: 'default' | 'void' = 'default', scale = 1) {
    this.pos = pos.clone();
    this.rotY = rotY;
    this.theme = theme;
    this.mesh = new THREE.Group();
    this.mesh.position.copy(pos);
    this.mesh.rotation.y = rotY;
    if (scale !== 1) this.mesh.scale.setScalar(scale);

    const stone = textures.getMaterial(theme === 'void' ? 'obsidian' : 'moss_stone', 1, 2);
    const gold =
      theme === 'void'
        ? new THREE.MeshStandardMaterial({ color: 0x9333ea, emissive: 0x6b21a8, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.7 })
        : textures.getMaterial('gold_trim', 1, 1);

    // Dais
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.36, 12), stone);
    dais.position.y = 0.18;
    dais.receiveShadow = true;
    this.mesh.add(dais);

    // Twin carved pillars & arch
    for (const sx of [-2.1, 2.1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 0.95), stone);
      p.position.set(sx, 2.35, 0);
      p.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.35, 1.18), gold);
      cap.position.set(sx, 4.55, 0);
      this.mesh.add(p, cap);
    }
    const archRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.42, 8, 18, Math.PI), stone);
    archRing.position.set(0, 4.35, 0);
    this.mesh.add(archRing);

    // Lever rune sockets mounted around the arch (Hexen feedback!)
    const count = Math.max(1, leverCount);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const ang = Math.PI * (0.14 + t * 0.72);
      const rm = new THREE.MeshStandardMaterial({
        color: 0x3a322d,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.3,
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), rm);
      gem.position.set(Math.cos(ang) * 2.15, 4.35 + Math.sin(ang) * 2.15, 0.46);
      this.mesh.add(gem);
      this.runeMats.push(rm);
    }

    // Keystone page gem at very top
    this.pageGemMat = new THREE.MeshStandardMaterial({
      color: 0x4a3b22,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), this.pageGemMat);
    keystone.position.set(0, 6.95, 0.25);
    this.mesh.add(keystone);

    // Swirling vortex
    this.vortexMat = new THREE.MeshBasicMaterial({
      map: textures.getPortalTexture('lit'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.vortex = new THREE.Mesh(new THREE.CircleGeometry(1.95, 24), this.vortexMat);
    this.vortex.scale.set(0.95, 1.45, 1);
    this.vortex.position.set(0, 2.95, 0);
    this.mesh.add(this.vortex);

    this.light = new THREE.PointLight(0x5ef2ff, 0, 16, 1.4);
    this.light.position.set(0, 3.0, 0.6);
    this.mesh.add(this.light);
  }

  public sync(leversDone: number, leversTotal: number, hasPage: boolean): PortalState {
    for (let i = 0; i < this.runeMats.length; i++) {
      const lit = i < leversDone;
      this.runeMats[i].color.setHex(lit ? 0x67fff0 : 0x3a322d);
      this.runeMats[i].emissive.setHex(lit ? 0x22d3ee : 0x000000);
      this.runeMats[i].emissiveIntensity = lit ? 1.8 : 0;
    }
    this.pageGemMat.color.setHex(hasPage ? 0xffe066 : 0x4a3b22);
    this.pageGemMat.emissive.setHex(hasPage ? 0xffb703 : 0x000000);
    this.pageGemMat.emissiveIntensity = hasPage ? 2.0 : 0;

    const allLevers = leversDone >= leversTotal;
    const next: PortalState = !allLevers ? 'dormant' : hasPage ? 'active' : 'lit';
    if (next !== this.state) {
      this.state = next;
      if (next === 'dormant') {
        this.vortexMat.opacity = 0;
        this.light.intensity = 0;
      } else if (next === 'lit') {
        this.vortexMat.map = textures.getPortalTexture('lit');
        this.vortexMat.needsUpdate = true;
        this.vortexMat.opacity = 0.88;
        this.light.color.setHex(0xff7b29);
        this.light.intensity = 18;
      } else {
        this.vortexMat.map = textures.getPortalTexture(this.theme === 'void' ? 'void' : 'active');
        this.vortexMat.needsUpdate = true;
        this.vortexMat.opacity = 0.95;
        this.light.color.setHex(this.theme === 'void' ? 0xc026d3 : 0x52fff0);
        this.light.intensity = 24;
      }
    }
    return this.state;
  }

  public update(dt: number, time: number): void {
    if (this.rejectCooldown > 0) this.rejectCooldown -= dt;
    if (this.state !== 'dormant') {
      this.vortex.rotation.z += dt * (this.state === 'active' ? 1.4 : -2.6);
      const pulse = 1 + Math.sin(time * (this.state === 'active' ? 3 : 8)) * 0.04;
      this.vortex.scale.set(0.95 * pulse, 1.45 * pulse, 1);
    }
  }
}
