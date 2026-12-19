import * as THREE from 'three';
import type { WeaponId } from '../../game/types';

function m(color: number, roughness = 0.45, metalness = 0.25, emissive = 0, ei = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: new THREE.Color(emissive),
    emissiveIntensity: ei,
  });
}

export interface FistsRigRefs {
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  leftFlame?: THREE.Group;
  rightFlame?: THREE.Group;
  leftTrail: THREE.Mesh;
  rightTrail: THREE.Mesh;
  blockWard?: THREE.Group;
  stage: 1 | 2 | 3 | 4;
}

export interface DarkMatterRigRefs {
  core: THREE.Mesh;
  diskA: THREE.Mesh;
  diskB: THREE.Mesh;
  shards: THREE.Group;
  claws: THREE.Group;
}

export function buildWeaponViewmodel(id: WeaponId, stage: 1 | 2 | 3 | 4): THREE.Group {
  const g = new THREE.Group();

  switch (id) {
    case 'fists': {
      // Sculpted articulated fists/gauntlets: bare -> ember-studded leather -> blazing -> inferno
      const skin =
        stage === 1 ? m(0xd6a078, 0.68, 0.04) :
        stage === 2 ? m(0x5e341e, 0.52, 0.25, 0x802800, 0.35) :
        stage === 3 ? m(0x7c2412, 0.36, 0.58, 0xff5500, 0.78) :
                      m(0x36100a, 0.26, 0.72, 0xff3d00, 1.2);
      const wrap =
        stage === 1 ? m(0x7a5c42, 0.85, 0.05) :
        stage === 2 ? m(0x3d2214, 0.62, 0.35) :
        stage === 3 ? m(0x4a1a10, 0.42, 0.68) :
                      m(0x240d09, 0.3, 0.82);
      const knuckle = m(
        stage === 2 ? 0xd4944e : stage === 3 ? 0xffa63a : 0xffe46b,
        0.22,
        0.84,
        stage >= 2 ? 0xff5e00 : 0,
        stage === 2 ? 0.65 : stage === 3 ? 1.25 : 1.9
      );
      const gemMat = m(0xfff099, 0.1, 0.2, 0xff6a00, 2.2);

      const makeHand = (sx: -1 | 1) => {
        const hand = new THREE.Group();
        hand.position.set(sx * 0.29, -0.2, -0.43);

        // Main clenched palm/back of fist
        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.135, 0.17), skin);
        hand.add(palm);

        // 4 distinct curled finger segments across the front
        for (let f = 0; f < 4; f++) {
          const fx = -0.054 + f * 0.036;
          const finger = new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.095, 0.06), skin);
          finger.position.set(fx, -0.012, -0.088);
          finger.rotation.x = 0.22;
          hand.add(finger);
        }

        // Tucked thumb on the inner side
        const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.058, 0.115), skin);
        thumb.position.set(-sx * 0.082, -0.025, -0.035);
        thumb.rotation.y = sx * 0.35;
        thumb.rotation.z = sx * 0.2;
        hand.add(thumb);

        // Wrist cuff / armored bracer + forearm extending cleanly toward bottom screen edge
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.145, 0.11), wrap);
        cuff.position.set(sx * 0.015, -0.02, 0.125);
        const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.128, 0.38), stage === 1 ? skin : wrap);
        forearm.position.set(sx * 0.055, -0.08, 0.32);
        forearm.rotation.set(0.24, -sx * 0.18, 0);
        hand.add(cuff, forearm);

        if (stage >= 2) {
          // Heavy armored knuckle plate + 4 spikes/studs + glowing ember rune on back of gauntlet
          const plate = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.062, 0.085), knuckle);
          plate.position.set(0, 0.048, -0.072);
          hand.add(plate);
          for (let k = 0; k < 4; k++) {
            const stud = new THREE.Mesh(
              new THREE.ConeGeometry(stage === 4 ? 0.022 : 0.016, stage === 4 ? 0.068 : 0.042, 4),
              knuckle
            );
            stud.rotation.x = -Math.PI * 0.42;
            stud.position.set(-0.054 + k * 0.036, 0.055, -0.118);
            hand.add(stud);
          }
          const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), gemMat);
          rune.scale.set(1.1, 0.45, 1.3);
          rune.position.set(0, 0.075, 0.01);
          const bracerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.155, 0.03), knuckle);
          bracerTrim.position.set(sx * 0.015, -0.02, 0.17);
          hand.add(rune, bracerTrim);
        }

        // Layered flickering 3D fire aura on upgraded gauntlets (II+)
        let flameGroup: THREE.Group | undefined;
        if (stage >= 2) {
          flameGroup = new THREE.Group();
          flameGroup.position.set(0, 0.07, -0.05);
          const sc = stage === 2 ? 0.68 : stage === 3 ? 1.05 : 1.42;
          const outer = new THREE.Mesh(
            new THREE.ConeGeometry(0.072 * sc, 0.19 * sc, 6),
            new THREE.MeshBasicMaterial({ color: 0xff5a14, transparent: true, opacity: 0.78, depthWrite: false })
          );
          outer.position.y = 0.06 * sc;
          const inner = new THREE.Mesh(
            new THREE.ConeGeometry(0.042 * sc, 0.14 * sc, 6),
            new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.92, depthWrite: false })
          );
          inner.position.set(0, 0.045 * sc, -0.01);
          const side = new THREE.Mesh(
            new THREE.ConeGeometry(0.04 * sc, 0.13 * sc, 5),
            new THREE.MeshBasicMaterial({ color: 0xff881a, transparent: true, opacity: 0.72, depthWrite: false })
          );
          side.position.set(sx * 0.055, 0.03 * sc, -0.04);
          side.rotation.z = -sx * 0.35;
          flameGroup.add(outer, inner, side);
          hand.add(flameGroup);
        }

        // Punch motion-arc / flame-streak shown briefly during strike snap
        const trail = new THREE.Mesh(
          new THREE.ConeGeometry(stage >= 2 ? 0.13 : 0.095, stage >= 2 ? 0.44 : 0.32, 8, 1, true),
          new THREE.MeshBasicMaterial({
            color: stage >= 3 ? 0xff9d2e : stage === 2 ? 0xff7b24 : 0xfff3d6,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        trail.rotation.x = -Math.PI * 0.5;
        trail.position.set(0, 0.01, -0.18);
        trail.visible = false;
        hand.add(trail);

        g.add(hand);
        return { hand, flameGroup, trail };
      };

      const left = makeHand(-1);
      const right = makeHand(1);

      // Glowing fiery ward barrier shown while holding RMB block on stage II+
      let blockWard: THREE.Group | undefined;
      if (stage >= 2) {
        blockWard = new THREE.Group();
        blockWard.position.set(0, -0.05, -0.5);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.24, 0.016, 6, 6),
          new THREE.MeshBasicMaterial({
            color: stage === 4 ? 0xffd166 : 0xff7b1c,
            transparent: true,
            opacity: 0.65,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(0.23, 6),
          new THREE.MeshBasicMaterial({
            color: 0xff5500,
            transparent: true,
            opacity: 0.16,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        blockWard.add(ring, disc);
        blockWard.visible = false;
        g.add(blockWard);
      }

      const refs: FistsRigRefs = {
        leftHand: left.hand,
        rightHand: right.hand,
        leftFlame: left.flameGroup,
        rightFlame: right.flameGroup,
        leftTrail: left.trail,
        rightTrail: right.trail,
        blockWard,
        stage,
      };
      g.userData.fistsRig = refs;
      break;
    }
    case 'staff': {
      const wood = m(stage === 1 ? 0x6e4a2b : stage === 4 ? 0x244663 : 0x4a3228, 0.52, stage >= 3 ? 0.55 : 0.15);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.95, 8), wood);
      shaft.position.set(0.28, -0.2, -0.52);
      shaft.rotation.set(-0.35, 0, 0.12);
      g.add(shaft);
      if (stage >= 2) {
        const col = stage === 2 ? 0xffe44d : stage === 3 ? 0x5efce8 : 0x8bf2ff;
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(stage === 4 ? 0.095 : 0.072, 0), m(col, 0.1, 0.2, col, 1.9));
        orb.position.set(0.22, 0.21, -0.68);
        g.add(orb);
        if (stage >= 3) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.015, 6, 18), m(0x5efce8, 0.2, 0.7, 0x22d3ee, 0.9));
          ring.position.copy(orb.position);
          ring.rotation.x = 0.6;
          g.add(ring);
        }
        if (stage === 4) {
          const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 18), m(0xe0f7ff, 0.2, 0.6, 0x99f6ff, 1.2));
          ring2.position.copy(orb.position);
          ring2.rotation.y = 0.9;
          g.add(ring2);
        }
      }
      break;
    }
    case 'slingshot': {
      // Ice progression: wood -> frost-rimmed -> glacial crystal
      const wood = m(
        stage === 4 ? 0x3b7fa1 : stage >= 2 ? 0x4f687a : 0x78502e,
        stage >= 2 ? 0.35 : 0.65,
        stage >= 2 ? 0.25 : 0.1,
        stage === 4 ? 0x22b8ff : stage >= 2 ? 0x0e5a7a : 0,
        stage === 4 ? 0.7 : stage >= 2 ? 0.35 : 0
      );
      const base = new THREE.Group();
      base.position.set(0.24, -0.24, -0.48);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.24, 7), wood);
      handle.position.y = -0.08;
      const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.18, 6), wood);
      forkL.position.set(-0.06, 0.09, 0);
      forkL.rotation.z = 0.45;
      const forkR = forkL.clone();
      forkR.position.x = 0.06;
      forkR.rotation.z = -0.45;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.018, 0.02), m(stage >= 2 ? 0xa5f3fc : 0x3a2618));
      band.position.set(0, 0.15, 0.04);
      const ammoCol = stage === 1 ? 0x9e9e9e : stage === 2 ? 0x62e2ff : 0xb8f6ff;
      const pebble = new THREE.Mesh(
        stage >= 2 ? new THREE.IcosahedronGeometry(stage === 4 ? 0.052 : 0.044, 0) : new THREE.SphereGeometry(0.038, 8, 8),
        m(ammoCol, 0.18, 0.2, stage > 1 ? 0x2ec8ff : 0, stage === 4 ? 1.9 : stage > 1 ? 1.4 : 0)
      );
      pebble.position.set(0, 0.15, 0.06);
      base.add(handle, forkL, forkR, band, pebble);
      if (stage >= 2) {
        const shardM = m(0xc4f5ff, 0.12, 0.2, 0x38bdf8, 1.1);
        for (const sx of [-1, 1]) {
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.09, 5), shardM);
          tip.position.set(sx * 0.105, 0.19, 0);
          tip.rotation.z = -sx * 0.4;
          base.add(tip);
        }
      }
      g.add(base);
      break;
    }
    case 'crossbow': {
      // Acid -> Poison -> Plague progression
      const base = new THREE.Group();
      base.position.set(0.22, -0.22, -0.52);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.56), m(stage >= 3 ? 0x2f4228 : 0x5a3a22, 0.52));
      const prod = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.036, 0.05),
        m(stage >= 4 ? 0x76b83b : stage >= 2 ? 0x6f8558 : 0x7b828c, 0.3, 0.78)
      );
      prod.position.set(0, 0.03, -0.22);
      const boltCol = stage === 4 ? 0x4dff26 : stage === 3 ? 0x80ff22 : stage === 2 ? 0xb4ff3b : 0xd0d7de;
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.013, 0.013, 0.44, 6),
        m(boltCol, 0.22, 0.65, stage >= 2 ? boltCol : 0, stage >= 2 ? 0.9 + stage * 0.2 : 0)
      );
      bolt.rotation.x = Math.PI * 0.5;
      bolt.position.set(0, 0.065, -0.1);
      base.add(stock, prod, bolt);
      if (stage >= 2) {
        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.16), m(0x2f3b2c, 0.4, 0.7));
        mag.position.set(0, 0.11, 0.02);
        const vial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8),
          m(0x9dff33, 0.12, 0.1, 0x66ff00, 1.4)
        );
        vial.rotation.x = Math.PI * 0.5;
        vial.position.set(0.065, 0.04, -0.06);
        base.add(mag, vial);
      }
      if (stage >= 3) {
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.078, 0.078, 0.12, 10),
          m(stage === 4 ? 0x44cc22 : 0x5d8f29, 0.25, 0.55, 0x33aa00, 0.9)
        );
        drum.rotation.z = Math.PI * 0.5;
        drum.position.set(0, -0.07, -0.02);
        base.add(drum);
      }
      g.add(base);
      break;
    }
    case 'firebook': {
      const base = new THREE.Group();
      base.position.set(0.22, -0.22, -0.5);
      base.rotation.set(0.45, -0.25, 0);
      const cover = m(0x7a1610, 0.55, 0.2);
      const page = m(0xf2e2be, 0.85);
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.26), cover);
      left.position.x = -0.085;
      left.rotation.z = 0.22;
      const right = left.clone();
      right.position.x = 0.085;
      right.rotation.z = -0.22;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.23), page);
      pL.position.set(-0.08, 0.02, 0);
      pL.rotation.z = 0.22;
      const pR = pL.clone();
      pR.position.x = 0.08;
      pR.rotation.z = -0.22;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 6), new THREE.MeshBasicMaterial({ color: 0xff7b1c }));
      flame.position.set(0, 0.16, 0);
      base.add(left, right, pL, pR, flame);
      g.add(base);
      break;
    }
    case 'acidwand': {
      const base = new THREE.Group();
      base.position.set(0.26, -0.2, -0.5);
      base.rotation.x = -0.45;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.55, 7), m(0x2e4526, 0.4, 0.6));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), m(0x7dff42, 0.1, 0.1, 0x55ff00, 1.8));
      bulb.position.y = 0.3;
      base.add(rod, bulb);
      g.add(base);
      break;
    }
    case 'icesphere': {
      const base = new THREE.Group();
      base.position.set(0.24, -0.18, -0.52);
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 1), m(0x7ce8ff, 0.1, 0.2, 0x22b8ff, 1.4));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 6, 18), m(0xd9f7ff, 0.2, 0.5, 0x66d9ff, 0.8));
      ring.rotation.x = 1.1;
      base.add(orb, ring);
      g.add(base);
      break;
    }
    case 'portalartifact': {
      const base = new THREE.Group();
      base.position.set(0.22, -0.18, -0.54);
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 20), m(0xe8b94f, 0.25, 0.9));
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 8, 16), m(0xc084fc, 0.2, 0.5, 0x9333ea, 1.5));
      r2.rotation.y = Math.PI * 0.4;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), new THREE.MeshBasicMaterial({ color: 0x67fff0 }));
      base.add(r1, r2, core);
      g.add(base);
      break;
    }
    case 'darkmatter': {
      // Obsidian-and-silver clawed reliquary cradling a living miniature black hole
      const base = new THREE.Group();
      base.position.set(0.23, -0.19, -0.52);

      const obs = m(0x1b1224, 0.28, 0.72, 0x2e0848, 0.45);
      const silver = m(0x9f92b8, 0.22, 0.88, 0x581c87, 0.4);

      const claws = new THREE.Group();
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.042, 0.22, 8), obs);
      socket.position.set(0.02, -0.17, 0.08);
      socket.rotation.x = -0.35;
      claws.add(socket);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.21, 5), i % 2 === 0 ? obs : silver);
        prong.position.set(Math.cos(a) * 0.115, -0.055, Math.sin(a) * 0.115);
        prong.rotation.z = Math.cos(a) * 0.38;
        prong.rotation.x = -Math.sin(a) * 0.38;
        claws.add(prong);
      }

      // Pitch-black event horizon core
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.072, 16, 14),
        new THREE.MeshBasicMaterial({ color: 0x04010a })
      );
      core.position.set(0, 0.03, -0.02);

      // Glowing accretion rings
      const diskA = new THREE.Mesh(
        new THREE.TorusGeometry(0.118, 0.016, 8, 24),
        new THREE.MeshBasicMaterial({
          color: 0xc026d3,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      diskA.position.copy(core.position);
      diskA.rotation.x = Math.PI * 0.38;

      const diskB = new THREE.Mesh(
        new THREE.TorusGeometry(0.095, 0.011, 6, 20),
        new THREE.MeshBasicMaterial({
          color: 0xf0abfc,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      diskB.position.copy(core.position);
      diskB.rotation.set(0.4, 0.8, 0);

      // Orbiting dark-matter shards
      const shards = new THREE.Group();
      shards.position.copy(core.position);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const sh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.02, 0),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe879f9 : 0x7e22ce })
        );
        sh.position.set(Math.cos(a) * 0.145, Math.sin(a * 2) * 0.03, Math.sin(a) * 0.145);
        shards.add(sh);
      }

      base.add(claws, core, diskA, diskB, shards);
      g.add(base);
      const dmRefs: DarkMatterRigRefs = { core, diskA, diskB, shards, claws };
      g.userData.darkMatterRig = dmRefs;
      break;
    }
  }

  return g;
}
