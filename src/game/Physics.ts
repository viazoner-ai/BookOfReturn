import * as THREE from 'three';
import type RAPIER_NS from '@dimforge/rapier3d-compat';
import type { SurfaceType } from './types';

export interface BoxCollider {
  id: string;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  enabled: boolean;
  surface: SurfaceType;
  tag?: string;
  rapierHandle?: number;
}

export interface SurfaceZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  surface: SurfaceType;
  zoneName?: string;
  isSandstorm?: boolean;
}

export interface DynamicStone {
  id: string;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  body?: RAPIER_NS.RigidBody;
  settled: boolean;
}

export interface MoveResult {
  grounded: boolean;
  hitCeiling: boolean;
  surface: SurfaceType;
}

export class PhysicsWorld {
  private rapier: typeof RAPIER_NS | null = null;
  private world: RAPIER_NS.World | null = null;
  public rapierActive = false;
  public boxes: BoxCollider[] = [];
  private boxMap = new Map<string, BoxCollider>();
  public zones: SurfaceZone[] = [];
  public stones: DynamicStone[] = [];
  private nextId = 1;

  public async initRapier(): Promise<boolean> {
    try {
      const mod = await import('@dimforge/rapier3d-compat');
      const R = (typeof mod.init === 'function' ? mod : mod.default) as typeof RAPIER_NS;
      await R.init();
      this.rapier = R;
      this.world = new R.World({ x: 0, y: -22, z: 0 });
      this.rapierActive = true;
      // Sync any boxes already created before WASM finished initializing
      for (const b of this.boxes) {
        this.attachRapierBox(b);
      }
      return true;
    } catch {
      this.rapierActive = false;
      return false;
    }
  }

  public clear(): void {
    this.boxes = [];
    this.boxMap.clear();
    this.zones = [];
    this.stones = [];
    if (this.rapier && this.world) {
      this.world.free();
      this.world = new this.rapier.World({ x: 0, y: -22, z: 0 });
    }
  }

  private attachRapierBox(b: BoxCollider): void {
    if (!this.rapier || !this.world) return;
    const hx = Math.max(0.05, (b.maxX - b.minX) * 0.5);
    const hy = Math.max(0.05, (b.maxY - b.minY) * 0.5);
    const hz = Math.max(0.05, (b.maxZ - b.minZ) * 0.5);
    const desc = this.rapier.ColliderDesc.cuboid(hx, hy, hz)
      .setTranslation(b.minX + hx, b.minY + hy, b.minZ + hz)
      .setFriction(b.surface === 'ice' ? 0.05 : 0.7)
      .setRestitution(0.15);
    const col = this.world.createCollider(desc);
    col.setEnabled(b.enabled);
    b.rapierHandle = col.handle;
  }

  public addBox(
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    surface: SurfaceType = 'stone',
    customId?: string,
    tag?: string
  ): string {
    const id = customId ?? `box_${this.nextId++}`;
    const b: BoxCollider = {
      id,
      minX: cx - w * 0.5,
      minY: cy - h * 0.5,
      minZ: cz - d * 0.5,
      maxX: cx + w * 0.5,
      maxY: cy + h * 0.5,
      maxZ: cz + d * 0.5,
      enabled: true,
      surface,
      tag,
    };
    this.boxes.push(b);
    this.boxMap.set(id, b);
    this.attachRapierBox(b);
    return id;
  }

  public setBoxEnabled(id: string, enabled: boolean): void {
    const b = this.boxMap.get(id);
    if (!b || b.enabled === enabled) return;
    b.enabled = enabled;
    if (this.world && b.rapierHandle !== undefined) {
      const col = this.world.getCollider(b.rapierHandle);
      if (col) col.setEnabled(enabled);
    }
  }

  public updateBoxCenter(id: string, cx: number, cy: number, cz: number): void {
    const b = this.boxMap.get(id);
    if (!b) return;
    const hw = (b.maxX - b.minX) * 0.5;
    const hh = (b.maxY - b.minY) * 0.5;
    const hd = (b.maxZ - b.minZ) * 0.5;
    b.minX = cx - hw;
    b.maxX = cx + hw;
    b.minY = cy - hh;
    b.maxY = cy + hh;
    b.minZ = cz - hd;
    b.maxZ = cz + hd;
    if (this.world && b.rapierHandle !== undefined) {
      const col = this.world.getCollider(b.rapierHandle);
      if (col) col.setTranslation({ x: cx, y: cy, z: cz });
    }
  }

  public addZone(zone: Omit<SurfaceZone, 'id'> & { id?: string }): void {
    this.zones.push({ ...zone, id: zone.id ?? `zone_${this.nextId++}` });
  }

  public spawnStone(mesh: THREE.Mesh, pos: THREE.Vector3, vel: THREE.Vector3, radius = 0.28): DynamicStone {
    const stone: DynamicStone = {
      id: `stone_${this.nextId++}`,
      mesh,
      pos: pos.clone(),
      vel: vel.clone(),
      radius,
      settled: false,
    };
    if (this.rapier && this.world) {
      const rbDesc = this.rapier.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setLinvel(vel.x, vel.y, vel.z)
        .setLinearDamping(0.9)
        .setAngularDamping(1.8);
      const body = this.world.createRigidBody(rbDesc);
      const colDesc = this.rapier.ColliderDesc.ball(radius).setRestitution(0.25).setFriction(0.85).setMass(4);
      this.world.createCollider(colDesc, body);
      stone.body = body;
    }
    mesh.position.copy(pos);
    this.stones.push(stone);
    return stone;
  }

  public step(dt: number): void {
    if (this.world) {
      this.world.timestep = Math.min(dt, 0.05);
      this.world.step();
    }
    for (const s of this.stones) {
      if (s.body && this.world) {
        const t = s.body.translation();
        const r = s.body.rotation();
        s.pos.set(t.x, t.y, t.z);
        s.mesh.position.copy(s.pos);
        s.mesh.quaternion.set(r.x, r.y, r.z, r.w);
        const lv = s.body.linvel();
        s.settled = lv.x * lv.x + lv.y * lv.y + lv.z * lv.z < 0.04;
      } else {
        s.vel.y -= 22 * dt;
        s.pos.addScaledVector(s.vel, dt);
        const floorY = this.getFloorHeight(s.pos.x, s.pos.y + 0.4, s.pos.z, s.radius);
        if (s.pos.y - s.radius <= floorY) {
          s.pos.y = floorY + s.radius;
          if (Math.abs(s.vel.y) > 2) s.vel.y *= -0.25;
          else s.vel.y = 0;
          s.vel.x *= Math.max(0, 1 - 6 * dt);
          s.vel.z *= Math.max(0, 1 - 6 * dt);
        }
        s.mesh.position.copy(s.pos);
        s.settled = s.vel.lengthSq() < 0.05;
      }
    }
  }

  public getFloorHeight(x: number, refY: number, z: number, radius = 0.2): number {
    let best = -50;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.enabled) continue;
      if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
        if (b.maxY <= refY + 0.6 && b.maxY > best) {
          best = b.maxY;
        }
      }
    }
    return best;
  }

  public querySurface(x: number, y: number, z: number, fallback: SurfaceType = 'stone'): {
    surface: SurfaceType;
    zoneName?: string;
    sandstorm: boolean;
  } {
    let surface = fallback;
    let zoneName: string | undefined;
    let sandstorm = false;
    for (let i = 0; i < this.zones.length; i++) {
      const zn = this.zones[i];
      if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ && y >= zn.minY && y <= zn.maxY) {
        if (zn.zoneName) zoneName = zn.zoneName;
        if (zn.isSandstorm) sandstorm = true;
        if (zn.surface !== 'stone' || !zn.zoneName) {
          surface = zn.surface;
        }
      }
    }
    return { surface, zoneName, sandstorm };
  }

  /**
   * Smooth cylinder-vs-AABB character solver with automatic stair step-up.
   * `pos` is the entity's feet position (bottom center).
   */
  public moveCylinder(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    radius: number,
    height: number,
    dt: number,
    stepHeight = 0.58,
    flying = false
  ): MoveResult {
    const startY = pos.y;
    // Horizontal movement in substeps to prevent tunneling on high-speed dashes
    const dx = vel.x * dt;
    const dz = vel.z * dt;
    const hDist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.min(4, Math.ceil(hDist / (radius * 0.65))));
    const sdx = dx / steps;
    const sdz = dz / steps;

    for (let s = 0; s < steps; s++) {
      pos.x += sdx;
      pos.z += sdz;
      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i];
        if (!b.enabled) continue;
        // Skip boxes strictly below feet or above head
        if (b.maxY <= pos.y + 0.03 || b.minY >= pos.y + height - 0.04) continue;

        const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const ox = pos.x - closestX;
        const oz = pos.z - closestZ;
        const distSq = ox * ox + oz * oz;
        if (distSq >= radius * radius) continue;

        // Try smooth stair step-up if box top is within stepHeight and headroom is free
        const rise = b.maxY - pos.y;
        if (rise > 0 && rise <= stepHeight && vel.y <= 1.5 && this.hasHeadroom(pos.x, b.maxY, pos.z, radius * 0.92, height)) {
          pos.y = b.maxY;
          continue;
        }

        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (ox / dist) * push;
          pos.z += (oz / dist) * push;
        } else {
          // Center inside AABB: push along shallowest axis
          const left = Math.abs(pos.x - b.minX);
          const right = Math.abs(b.maxX - pos.x);
          const front = Math.abs(pos.z - b.minZ);
          const back = Math.abs(b.maxZ - pos.z);
          const m = Math.min(left, right, front, back);
          if (m === left) pos.x = b.minX - radius;
          else if (m === right) pos.x = b.maxX + radius;
          else if (m === front) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }

    // Vertical movement
    let grounded = false;
    let hitCeiling = false;
    let surface: SurfaceType = 'stone';
    const prevY = pos.y;
    pos.y += vel.y * dt;

    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.enabled) continue;
      const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const ox = pos.x - closestX;
      const oz = pos.z - closestZ;
      if (ox * ox + oz * oz >= (radius - 0.02) * (radius - 0.02)) continue;

      if (vel.y <= 0 && prevY >= b.maxY - 0.35 && pos.y <= b.maxY + 0.02) {
        pos.y = b.maxY;
        vel.y = 0;
        grounded = true;
        surface = b.surface;
      } else if (vel.y > 0 && prevY + height <= b.minY + 0.25 && pos.y + height >= b.minY) {
        pos.y = b.minY - height;
        vel.y = 0;
        hitCeiling = true;
      }
    }

    // Gentle step-down snap when descending stairs
    if (!flying && !grounded && vel.y <= 0 && vel.y > -4.5 && pos.y <= startY + 0.05) {
      let bestY = -999;
      let bestSurf: SurfaceType = 'stone';
      for (let i = 0; i < this.boxes.length; i++) {
        const b = this.boxes[i];
        if (!b.enabled) continue;
        const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const ox = pos.x - closestX;
        const oz = pos.z - closestZ;
        if (ox * ox + oz * oz >= (radius - 0.04) * (radius - 0.04)) continue;
        if (b.maxY <= pos.y + 0.05 && pos.y - b.maxY <= 0.42 && b.maxY > bestY) {
          bestY = b.maxY;
          bestSurf = b.surface;
        }
      }
      if (bestY > -900) {
        pos.y = bestY;
        vel.y = 0;
        grounded = true;
        surface = bestSurf;
      }
    }

    return { grounded, hitCeiling, surface };
  }

  private hasHeadroom(x: number, y: number, z: number, radius: number, height: number): boolean {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.enabled) continue;
      // Ignore adjacent step-up treads slightly above y so steep stairs climb smoothly
      if (b.maxY <= y + 0.42 || b.minY >= y + height - 0.04) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const ox = x - cx;
      const oz = z - cz;
      if (ox * ox + oz * oz < radius * radius) return false;
    }
    return true;
  }

  public pointHitsSolid(x: number, y: number, z: number, pad = 0.05): BoxCollider | null {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.enabled) continue;
      if (
        x >= b.minX - pad &&
        x <= b.maxX + pad &&
        y >= b.minY - pad &&
        y <= b.maxY + pad &&
        z >= b.minZ - pad &&
        z <= b.maxZ + pad
      ) {
        return b;
      }
    }
    return null;
  }

  public raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): { dist: number; box: BoxCollider; point: THREE.Vector3 } | null {
    let bestDist = maxDist;
    let bestBox: BoxCollider | null = null;
    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;

    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.enabled) continue;
      const t1 = (b.minX - origin.x) * invX;
      const t2 = (b.maxX - origin.x) * invX;
      const t3 = (b.minY - origin.y) * invY;
      const t4 = (b.maxY - origin.y) * invY;
      const t5 = (b.minZ - origin.z) * invZ;
      const t6 = (b.maxZ - origin.z) * invZ;
      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
      if (tmax >= 0 && tmin <= tmax && tmin >= 0 && tmin < bestDist) {
        bestDist = tmin;
        bestBox = b;
      }
    }
    if (!bestBox) return null;
    return {
      dist: bestDist,
      box: bestBox,
      point: origin.clone().addScaledVector(dir, bestDist),
    };
  }

  public hasLineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const dir = new THREE.Vector3().subVectors(b, a);
    const dist = dir.length();
    if (dist < 0.2) return true;
    dir.divideScalar(dist);
    return this.raycast(a, dir, dist - 0.15) === null;
  }
}
