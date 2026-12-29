import * as THREE from 'three';
import type { BossKind, EnemyKind } from '../../game/types';
import { textures } from './textures';

export type CreatureGait =
  | 'raptor'
  | 'biped_heavy'
  | 'biped_agile'
  | 'quadruped'
  | 'slither'
  | 'hover_wraith'
  | 'hover_wing'
  | 'hover_mage';

export interface LegJoint {
  pivot: THREE.Object3D;
  knee?: THREE.Object3D;
  phase: number;
  amp: number;
  kneeDir?: number; // +1 human/front bend, -1 digitigrade/raptor bend
}

export interface ArticulatedRig {
  root: THREE.Group;
  body: THREE.Group;
  gait: CreatureGait;
  torso?: THREE.Object3D;
  torsoBaseY: number;
  pelvis?: THREE.Object3D;
  pelvisBaseY: number;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  leftWingTip?: THREE.Object3D;
  rightWingTip?: THREE.Object3D;
  head?: THREE.Object3D;
  head2?: THREE.Object3D;
  jaw?: THREE.Object3D;
  legs: LegJoint[];
  tail: THREE.Object3D[];
  extraArms?: THREE.Object3D[];
  auraOrbs?: { mesh: THREE.Object3D; radius: number; y: number; speed: number; phase: number }[];
  shieldOrbs?: THREE.Mesh[];
  shieldDome?: THREE.Mesh;
  weakpointMesh?: THREE.Mesh;
  frostShell?: THREE.Mesh;
  shadow?: THREE.Mesh;
  hitMats: THREE.MeshStandardMaterial[];
  hpBarBg?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
}

export interface CreatureAnimParams {
  time: number;
  idlePhase: number;
  stridePhase: number;
  speedRatio: number; // 0 (still) .. 1 (normal run) .. 1.6 (dash/charge)
  turnDelta: number;  // signed angular velocity for banking/head lead
  telegraph: number;  // 0..1 windup anticipation
  attack: number;     // 0..1 strike follow-through (1 = just struck, decays to 0)
  flinch: number;     // 0..1 hit recoil
  isIdle: boolean;
  frozen: boolean;
  brittle: boolean;
  grounded: boolean;
  floorOffset?: number; // floorY - entity.pos.y (<= 0 for hovering)
  deathProgress?: number; // 0 = alive, 0..1 = collapsing
  deathSide?: number;
}

let cachedShadowTex: THREE.CanvasTexture | null = null;
function getShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.58)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.24)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  cachedShadowTex = new THREE.CanvasTexture(c);
  return cachedShadowTex;
}

function mat(color: number, roughness = 0.65, metalness = 0.15, emissive = 0, ei = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: new THREE.Color(emissive),
    emissiveIntensity: ei,
  });
}

function addEyes(parent: THREE.Object3D, y: number, z: number, spread: number, color: number, size = 0.065): void {
  const em = new THREE.MeshBasicMaterial({ color });
  const geo = new THREE.SphereGeometry(size, 7, 6);
  const l = new THREE.Mesh(geo, em);
  l.position.set(-spread, y, z);
  const r = new THREE.Mesh(geo, em);
  r.position.set(spread, y, z);
  parent.add(l, r);
}

function addContactShadow(root: THREE.Group, radius: number): THREE.Mesh {
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2.3, radius * 2.3),
    new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  sh.rotation.x = -Math.PI * 0.5;
  sh.position.y = 0.05;
  root.add(sh);
  return sh;
}

function addFrostShell(body: THREE.Group, radius: number, height: number): THREE.Mesh {
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(Math.max(radius, 0.55), 0),
    new THREE.MeshStandardMaterial({
      color: 0xa8f0ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.65,
      roughness: 0.1,
      metalness: 0.15,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shell.scale.set(1.15, (height * 0.58) / Math.max(radius, 0.55), 1.15);
  shell.position.y = height * 0.5;
  shell.visible = false;
  body.add(shell);
  return shell;
}

function addAuraOrbs(
  root: THREE.Group,
  count: number,
  color: number,
  radius: number,
  y: number,
  size = 0.09
): ArticulatedRig['auraOrbs'] {
  const list: NonNullable<ArticulatedRig['auraOrbs']> = [];
  const om = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 });
  const geo = new THREE.OctahedronGeometry(size, 0);
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, om);
    root.add(mesh);
    list.push({ mesh, radius, y, speed: 1.8 + (i % 2) * 0.7, phase: (i / count) * Math.PI * 2 });
  }
  return list;
}

function makeJointedLeg(
  x: number,
  hipY: number,
  z: number,
  upperR: number,
  lowerR: number,
  totalLen: number,
  material: THREE.Material,
  footMat: THREE.Material,
  phase: number,
  amp: number,
  kneeDir = 1
): LegJoint {
  const pivot = new THREE.Group();
  pivot.position.set(x, hipY, z);
  const uLen = totalLen * 0.52;
  const lLen = totalLen * 0.48;
  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(upperR, upperR * 0.78, uLen, 7), material);
  thigh.position.y = -uLen * 0.5;
  thigh.castShadow = true;
  pivot.add(thigh);

  const knee = new THREE.Group();
  knee.position.y = -uLen;
  const shin = new THREE.Mesh(new THREE.CylinderGeometry(lowerR, lowerR * 0.72, lLen, 7), material);
  shin.position.y = -lLen * 0.5;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(lowerR * 1.9, Math.max(0.1, lowerR * 0.65), lowerR * 2.6), footMat);
  foot.position.set(0, -lLen + lowerR * 0.25, lowerR * 0.45);
  knee.add(shin, foot);
  pivot.add(knee);

  return { pivot, knee, phase, amp, kneeDir };
}

function makeTailChain(
  parent: THREE.Object3D,
  startPos: [number, number, number],
  segments: number,
  baseR: number,
  segLen: number,
  material: THREE.Material,
  tipMat?: THREE.Material
): THREE.Object3D[] {
  const chain: THREE.Object3D[] = [];
  let curParent = parent;
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const r0 = baseR * (1 - t0 * 0.78);
    const r1 = baseR * (1 - t1 * 0.85);
    const g = new THREE.Group();
    if (i === 0) g.position.set(...startPos);
    else g.position.set(0, 0, -segLen * 0.9);
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(r1, r0, segLen, 6),
      i === segments - 1 && tipMat ? tipMat : material
    );
    seg.rotation.x = -Math.PI * 0.5;
    seg.position.z = -segLen * 0.48;
    g.add(seg);
    curParent.add(g);
    chain.push(g);
    curParent = g;
  }
  return chain;
}

function attachMiniHpBar(root: THREE.Group, y: number, width = 1.1): { bg: THREE.Mesh; fill: THREE.Mesh } {
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x160d0d, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
  );
  bg.position.set(0, y, 0);
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.06, 0.075),
    new THREE.MeshBasicMaterial({ color: 0xe53935, side: THREE.DoubleSide })
  );
  fill.position.set(0, 0, 0.01);
  bg.add(fill);
  bg.visible = false;
  root.add(bg);
  return { bg, fill };
}

function makeBaseRig(gait: CreatureGait): ArticulatedRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  return {
    root,
    body,
    gait,
    torsoBaseY: 0,
    pelvisBaseY: 0,
    legs: [],
    tail: [],
    hitMats: [],
  };
}

export function createEnemyRig(kind: EnemyKind): ArticulatedRig {
  const track = (rig: ArticulatedRig, m: THREE.MeshStandardMaterial) => {
    rig.hitMats.push(m);
    return m;
  };

  switch (kind) {
    case 'monkey': {
      const rig = makeBaseRig('biped_agile');
      const fur = track(rig, mat(0x734326, 0.92));
      const face = track(rig, mat(0xe2ae72, 0.78));
      const eyes = new THREE.MeshBasicMaterial({ color: 0xffd34d });
      const torso = new THREE.Group();
      torso.position.y = 0.72;
      rig.torso = torso;
      rig.torsoBaseY = 0.72;
      // Long-backed quadruped silhouette: forepaws and hind paws all reach the ground.
      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.38, 9, 7), fur);
      chest.scale.set(0.82, 0.82, 1.48);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), face);
      belly.position.set(0, -0.08, 0.13);
      belly.scale.set(0.78, 0.75, 1.05);
      const head = new THREE.Group();
      head.position.set(0, 0.08, 0.72);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.29, 9, 7), fur);
      skull.scale.set(1.0, 0.95, 0.9);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), face);
      muzzle.position.set(0, -0.1, 0.22);
      muzzle.scale.set(1, 0.72, 0.8);
      const eyeGeo = new THREE.SphereGeometry(0.035, 6, 5);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, eyes);
        eye.position.set(side * 0.105, 0.035, 0.245);
        head.add(eye);
      }
      const earGeo = new THREE.SphereGeometry(0.09, 7, 5);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, face);
        ear.position.set(side * 0.27, 0.02, 0.0);
        head.add(ear);
      }
      head.add(skull, muzzle);
      torso.add(chest, belly, head);
      rig.head = head;
      const limb = (x: number, y: number, z: number, length: number, material: THREE.Material, radius: number): THREE.Group => {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const part = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 6), material);
        part.position.y = -length * 0.48;
        g.add(part);
        torso.add(g);
        return g;
      };
      rig.leftArm = limb(-0.29, -0.08, 0.48, 0.58, fur, 0.09);
      rig.rightArm = limb(0.29, -0.08, 0.48, 0.58, fur, 0.09);
      rig.legs.push({ pivot: limb(-0.24, -0.08, -0.48, 0.58, fur, 0.1), phase: 0, amp: 0.82 });
      rig.legs.push({ pivot: limb(0.24, -0.08, -0.48, 0.58, fur, 0.1), phase: Math.PI, amp: 0.82 });
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 6, 12, Math.PI * 1.65), fur);
      tail.position.set(0, -0.12, -0.78);
      tail.rotation.x = Math.PI * 0.45;
      torso.add(tail);
      rig.tail.push(tail);
      rig.body.add(torso);
      rig.shadow = addContactShadow(rig.root, 0.48);
      const hb = attachMiniHpBar(rig.root, 2.25, 0.72);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }
    case 'stalker': {
      // Agile reptilian raptor-beast with hinged jaw, dorsal spines, 3-seg whipping tail & clawed legs
      const rig = makeBaseRig('raptor');
      const skin = track(rig, mat(0x366e3c, 0.52, 0.12));
      const belly = track(rig, mat(0x6e8f4c, 0.6));
      const crest = track(rig, mat(0x9be04a, 0.4, 0.1, 0x3b7a12, 0.45));
      const clawM = mat(0xded5be, 0.4);

      const torso = new THREE.Group();
      torso.position.set(0, 0.72, 0);
      rig.torso = torso;
      rig.torsoBaseY = 0.72;
      const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.68, 6, 9), skin);
      chest.rotation.x = Math.PI * 0.46;
      chest.castShadow = true;
      const under = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), belly);
      under.scale.set(0.95, 0.7, 1.8);
      under.position.set(0, -0.1, 0.05);
      torso.add(chest, under);
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28 - i * 0.03, 4), crest);
        sp.position.set(0, 0.3 - i * 0.02, 0.32 - i * 0.24);
        sp.rotation.x = -0.35;
        torso.add(sp);
      }

      // Neck + sculpted snout + hinged jaw
      const head = new THREE.Group();
      head.position.set(0, 0.2, 0.52);
      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.52), skin);
      skull.position.set(0, 0.14, 0.2);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 6), skin);
      snout.rotation.x = Math.PI * 0.5;
      snout.position.set(0, 0.12, 0.52);
      addEyes(skull, 0.05, 0.2, 0.14, 0xffee33, 0.058);
      const jaw = new THREE.Group();
      jaw.position.set(0, 0.02, 0.12);
      const jawM = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.44), belly);
      jawM.position.set(0, -0.02, 0.2);
      jaw.add(jawM);
      head.add(skull, snout, jaw);
      torso.add(head);
      rig.head = head;
      rig.jaw = jaw;

      // Foreclaws
      const makeFore = (sx: number) => {
        const g = new THREE.Group();
        g.position.set(sx * 0.26, -0.08, 0.34);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.4, 6), skin);
        arm.position.set(0, -0.16, 0.1);
        arm.rotation.x = -0.5;
        const cl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), clawM);
        cl.position.set(0, -0.32, 0.24);
        cl.rotation.x = 1.1;
        g.add(arm, cl);
        torso.add(g);
        return g;
      };
      rig.leftArm = makeFore(-1);
      rig.rightArm = makeFore(1);

      rig.tail = makeTailChain(torso, [0, 0.02, -0.46], 3, 0.18, 0.48, skin, crest);
      rig.body.add(torso);

      // Powerful digitigrade hind legs
      const lLeg = makeJointedLeg(-0.3, 0.68, -0.12, 0.14, 0.09, 0.68, skin, clawM, 0, 0.85, -1);
      const rLeg = makeJointedLeg(0.3, 0.68, -0.12, 0.14, 0.09, 0.68, skin, clawM, Math.PI, 0.85, -1);
      rig.body.add(lLeg.pivot, rLeg.pivot);
      rig.legs.push(lLeg, rLeg);

      rig.shadow = addContactShadow(rig.root, 0.72);
      rig.frostShell = addFrostShell(rig.body, 0.65, 1.35);
      const hb = attachMiniHpBar(rig.root, 1.6, 0.95);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'ettin': {
      // Heavy two-headed brute with independent heads, rounded muscular torso, swinging mace & stomping legs
      const rig = makeBaseRig('biped_heavy');
      const skin = track(rig, mat(0x8c694e, 0.76));
      const cloth = track(rig, mat(0x4a311f, 0.86));
      const iron = mat(0x52565c, 0.38, 0.72);
      const tuskM = mat(0xe8dec5, 0.45);

      const torso = new THREE.Group();
      torso.position.set(0, 0.95, 0);
      rig.torso = torso;
      rig.torsoBaseY = 0.95;

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), skin);
      belly.scale.set(1.05, 1.0, 0.78);
      belly.position.y = 0.42;
      belly.castShadow = true;
      const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.65, 6, 9), skin);
      shoulders.rotation.z = Math.PI * 0.5;
      shoulders.position.set(0, 0.92, 0.04);
      shoulders.castShadow = true;
      const loin = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.46, 8), cloth);
      loin.position.y = -0.02;
      torso.add(belly, shoulders, loin);

      const makeHead = (sx: number) => {
        const hg = new THREE.Group();
        hg.position.set(sx * 0.36, 1.25, 0.1);
        const cr = new THREE.Mesh(new THREE.SphereGeometry(0.27, 9, 8), skin);
        cr.scale.set(0.95, 1.08, 1.0);
        cr.position.y = 0.18;
        addEyes(cr, 0.04, 0.23, 0.1, 0xff5722, 0.055);
        for (const tx of [-0.1, 0.1]) {
          const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 5), tuskM);
          tusk.position.set(tx, -0.06, 0.24);
          tusk.rotation.x = -0.3;
          cr.add(tusk);
        }
        hg.add(cr);
        torso.add(hg);
        return hg;
      };
      rig.head = makeHead(-1);
      rig.head2 = makeHead(1);

      const la = new THREE.Group();
      la.position.set(-0.88, 0.9, 0.05);
      const laM = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.78, 5, 7), skin);
      laM.position.y = -0.52;
      la.add(laM);
      torso.add(la);
      rig.leftArm = la;

      const ra = new THREE.Group();
      ra.position.set(0.88, 0.9, 0.05);
      const raM = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.76, 5, 7), skin);
      raM.position.y = -0.5;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.35, 6), cloth);
      shaft.rotation.x = Math.PI * 0.42;
      shaft.position.set(0, -0.85, 0.56);
      const mace = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), iron);
      mace.position.set(0, -0.72, 1.18);
      ra.add(raM, shaft, mace);
      torso.add(ra);
      rig.rightArm = ra;
      rig.body.add(torso);

      const lLeg = makeJointedLeg(-0.38, 0.9, 0, 0.24, 0.19, 0.9, skin, cloth, 0, 0.62, 1);
      const rLeg = makeJointedLeg(0.38, 0.9, 0, 0.24, 0.19, 0.9, skin, cloth, Math.PI, 0.62, 1);
      rig.body.add(lLeg.pivot, rLeg.pivot);
      rig.legs.push(lLeg, rLeg);

      rig.shadow = addContactShadow(rig.root, 0.95);
      rig.frostShell = addFrostShell(rig.body, 0.95, 2.65);
      const hb = attachMiniHpBar(rig.root, 2.95, 1.3);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'centaur_archer':
    case 'centaur_swordsman':
    case 'slaughtaur': {
      // 4-legged galloping centaur with swishing tail, muscular equine barrel & articulated torso
      const rig = makeBaseRig('quadruped');
      const isSlaught = kind === 'slaughtaur';
      const isArcher = kind === 'centaur_archer';
      const hide = track(rig, mat(isSlaught ? 0x6b2822 : isArcher ? 0x6e5136 : 0x5c442e, 0.68));
      const armor = track(rig, mat(isSlaught ? 0xa33222 : isArcher ? 0x4f6b44 : 0x7c828c, 0.4, 0.62));
      const hoofM = mat(0x241c17, 0.6);

      const pelvis = new THREE.Group();
      pelvis.position.set(0, 0.92, -0.2);
      rig.pelvis = pelvis;
      rig.pelvisBaseY = 0.92;
      const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.39, 0.92, 6, 9), hide);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.castShadow = true;
      pelvis.add(barrel);
      rig.tail = makeTailChain(pelvis, [0, 0.12, -0.78], 2, 0.12, 0.48, mat(0x2d1f16, 0.85));
      rig.body.add(pelvis);

      // 4 jointed equine legs (canter/gallop phases)
      const fl = makeJointedLeg(-0.3, 0.82, 0.34, 0.13, 0.09, 0.82, hide, hoofM, 0, 0.72, 1);
      const fr = makeJointedLeg(0.3, 0.82, 0.34, 0.13, 0.09, 0.82, hide, hoofM, Math.PI * 0.85, 0.72, 1);
      const bl = makeJointedLeg(-0.3, 0.82, -0.72, 0.15, 0.095, 0.82, hide, hoofM, Math.PI * 1.15, 0.75, -1);
      const br = makeJointedLeg(0.3, 0.82, -0.72, 0.15, 0.095, 0.82, hide, hoofM, Math.PI * 0.25, 0.75, -1);
      rig.body.add(fl.pivot, fr.pivot, bl.pivot, br.pivot);
      rig.legs.push(fl, fr, bl, br);

      const torso = new THREE.Group();
      torso.position.set(0, 1.22, 0.34);
      rig.torso = torso;
      rig.torsoBaseY = 1.22;
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.88, 8), armor);
      chest.position.y = 0.42;
      chest.castShadow = true;
      torso.add(chest);

      const head = new THREE.Group();
      head.position.set(0, 0.9, 0.04);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), hide);
      skull.scale.set(0.95, 1.08, 1.08);
      skull.position.y = 0.18;
      addEyes(skull, 0.04, 0.21, 0.1, isSlaught ? 0xff3d00 : 0xffd54f, 0.052);
      const mane = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 5), mat(isSlaught ? 0x2b0b08 : 0x2e2016));
      mane.position.set(0, 0.26, -0.18);
      mane.rotation.x = -0.55;
      skull.add(mane);
      if (isSlaught) {
        const hornM = mat(0xe0d0b0, 0.45);
        for (const sx of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.46, 5), hornM);
          horn.position.set(sx * 0.2, 0.3, 0.05);
          horn.rotation.z = -sx * 0.55;
          skull.add(horn);
        }
      }
      head.add(skull);
      torso.add(head);
      rig.head = head;

      const la = new THREE.Group();
      la.position.set(-0.48, 0.72, 0);
      const laM = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.46, 5, 6), hide);
      laM.position.y = -0.28;
      la.add(laM);
      if (!isArcher) {
        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 8), armor);
        shield.rotation.x = Math.PI * 0.5;
        shield.position.set(-0.08, -0.35, 0.28);
        la.add(shield);
      }
      torso.add(la);
      rig.leftArm = la;

      const ra = new THREE.Group();
      ra.position.set(0.48, 0.72, 0);
      const raM = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.46, 5, 6), hide);
      raM.position.y = -0.28;
      ra.add(raM);
      if (isArcher) {
        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 6, 12, Math.PI), mat(0xa6743d));
        bow.rotation.y = Math.PI * 0.5;
        bow.position.set(0, -0.36, 0.32);
        ra.add(bow);
      } else {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.14, 1.18),
          mat(isSlaught ? 0xff6d00 : 0xd0d8e0, 0.28, 0.82, isSlaught ? 0xff4500 : 0, isSlaught ? 0.65 : 0)
        );
        blade.position.set(0, -0.42, 0.58);
        ra.add(blade);
      }
      torso.add(ra);
      rig.rightArm = ra;
      rig.body.add(torso);

      if (isSlaught) rig.auraOrbs = addAuraOrbs(rig.root, 2, 0xff6b2b, 1.0, 1.7, 0.07);
      rig.shadow = addContactShadow(rig.root, 0.95);
      rig.frostShell = addFrostShell(rig.body, 0.85, 2.55);
      const hb = attachMiniHpBar(rig.root, 2.85, 1.15);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'ophidian': {
      // Sinuous cobra-serpent with slithering tail, swaying torso, flared hood & snapping jaw
      const rig = makeBaseRig('slither');
      const scale = track(rig, mat(0x4b7d35, 0.42, 0.2));
      const belly = track(rig, mat(0xcfbd6d, 0.52, 0.1, 0x3f6612, 0.25));

      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.2, 8, 14), scale);
      coil.rotation.x = Math.PI * 0.5;
      coil.position.y = 0.22;
      rig.body.add(coil);
      rig.tail = makeTailChain(rig.body, [0, 0.2, -0.35], 3, 0.2, 0.46, scale, belly);

      const torso = new THREE.Group();
      torso.position.set(0, 0.35, 0);
      rig.torso = torso;
      rig.torsoBaseY = 0.35;
      const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.35, 9), scale);
      spine.position.y = 0.68;
      spine.castShadow = true;
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.46, 9, 8), belly);
      hood.scale.set(1.05, 0.85, 0.26);
      hood.position.set(0, 1.25, -0.05);
      torso.add(spine, hood);

      const head = new THREE.Group();
      head.position.set(0, 1.42, 0.08);
      const skull = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 6), scale);
      skull.rotation.x = Math.PI * 0.5;
      skull.position.set(0, 0.08, 0.18);
      addEyes(head, 0.13, 0.22, 0.11, 0xaaff00, 0.058);
      const jaw = new THREE.Group();
      jaw.position.set(0, 0.0, 0.05);
      const jawM = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.36), belly);
      jawM.position.set(0, -0.02, 0.18);
      jaw.add(jawM);
      head.add(skull, jaw);
      torso.add(head);
      rig.head = head;
      rig.jaw = jaw;
      rig.body.add(torso);

      rig.auraOrbs = addAuraOrbs(rig.root, 2, 0x88ff22, 0.68, 1.2, 0.06);
      rig.shadow = addContactShadow(rig.root, 0.72);
      rig.frostShell = addFrostShell(rig.body, 0.65, 2.1);
      const hb = attachMiniHpBar(rig.root, 2.35, 1.0);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'golem': {
      // Living rune-bound stone guardian with floating glowing core & heavy swinging boulder limbs
      const rig = makeBaseRig('biped_heavy');
      const rock = track(rig, mat(0x7c7468, 0.88, 0.12));
      const darkRock = mat(0x524c44, 0.9);
      const core = mat(0xffa726, 0.18, 0.2, 0xff8f00, 1.8);

      const torso = new THREE.Group();
      torso.position.set(0, 0.95, 0);
      rig.torso = torso;
      rig.torsoBaseY = 0.95;
      const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.92, 0), rock);
      chest.scale.set(1.06, 1.08, 0.8);
      chest.position.y = 0.72;
      chest.castShadow = true;
      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), core);
      rune.position.set(0, 0.76, 0.66);
      torso.add(chest, rune);

      const head = new THREE.Group();
      head.position.set(0, 1.55, 0.12);
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), rock);
      cr.position.y = 0.14;
      addEyes(cr, 0.04, 0.3, 0.14, 0xffb300, 0.065);
      head.add(cr);
      torso.add(head);
      rig.head = head;

      const makeArm = (sx: number) => {
        const g = new THREE.Group();
        g.position.set(sx * 1.08, 1.08, 0.08);
        const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), rock);
        const fore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), darkRock);
        fore.scale.set(0.95, 1.85, 0.95);
        fore.position.y = -0.68;
        g.add(pauldron, fore);
        torso.add(g);
        return g;
      };
      rig.leftArm = makeArm(-1);
      rig.rightArm = makeArm(1);
      rig.body.add(torso);

      const lLeg = makeJointedLeg(-0.46, 0.88, 0, 0.28, 0.25, 0.88, rock, darkRock, 0, 0.5, 1);
      const rLeg = makeJointedLeg(0.46, 0.88, 0, 0.28, 0.25, 0.88, rock, darkRock, Math.PI, 0.5, 1);
      rig.body.add(lLeg.pivot, rLeg.pivot);
      rig.legs.push(lLeg, rLeg);

      rig.auraOrbs = addAuraOrbs(rig.root, 3, 0xffb74d, 1.15, 1.6, 0.08);
      rig.shadow = addContactShadow(rig.root, 1.05);
      rig.frostShell = addFrostShell(rig.body, 1.05, 2.85);
      const hb = attachMiniHpBar(rig.root, 3.15, 1.35);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'revenant':
    case 'skeleton_guard': {
      const rig = makeBaseRig('biped_agile');
      const isRev = kind === 'revenant';
      const bone = track(rig, mat(isRev ? 0x6f778a : 0xdcd2be, isRev ? 0.36 : 0.7, isRev ? 0.65 : 0.05));
      const cape = track(rig, mat(isRev ? 0x5c1d2c : 0x3b332e, 0.85));
      const axeM = mat(isRev ? 0xb8dcff : 0x9aa2ab, 0.28, 0.82, isRev ? 0x2288cc : 0, isRev ? 0.45 : 0);

      const torso = new THREE.Group();
      torso.position.set(0, 0.88, 0);
      rig.torso = torso;
      rig.torsoBaseY = 0.88;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.24, 0.92, 7), bone);
      rib.position.y = 0.48;
      rib.castShadow = true;
      const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.18, 0.09), cape);
      cloak.position.set(0, 0.34, -0.25);
      cloak.rotation.x = 0.14;
      torso.add(rib, cloak);

      const head = new THREE.Group();
      head.position.set(0, 1.02, 0.04);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 7), bone);
      skull.position.y = 0.16;
      addEyes(skull, 0.02, 0.2, 0.095, isRev ? 0x66e0ff : 0xff4444, 0.055);
      const jaw = new THREE.Group();
      jaw.position.set(0, 0.02, 0.08);
      const jm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.2), bone);
      jm.position.z = 0.06;
      jaw.add(jm);
      head.add(skull, jaw);
      torso.add(head);
      rig.head = head;
      rig.jaw = jaw;

      const makeArm = (sx: number) => {
        const g = new THREE.Group();
        g.position.set(sx * 0.48, 0.84, 0);
        const a = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.68, 6), bone);
        a.position.y = -0.32;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.82), axeM);
        blade.position.set(0, -0.58, 0.38);
        g.add(a, blade);
        torso.add(g);
        return g;
      };
      rig.leftArm = makeArm(-1);
      rig.rightArm = makeArm(1);
      rig.body.add(torso);

      const lLeg = makeJointedLeg(-0.22, 0.86, 0, 0.11, 0.08, 0.86, bone, bone, 0, 0.72, 1);
      const rLeg = makeJointedLeg(0.22, 0.86, 0, 0.11, 0.08, 0.86, bone, bone, Math.PI, 0.72, 1);
      rig.body.add(lLeg.pivot, rLeg.pivot);
      rig.legs.push(lLeg, rLeg);

      if (isRev) rig.auraOrbs = addAuraOrbs(rig.root, 2, 0x66e0ff, 0.75, 1.4, 0.06);
      rig.shadow = addContactShadow(rig.root, 0.68);
      rig.frostShell = addFrostShell(rig.body, 0.68, 2.3);
      const hb = attachMiniHpBar(rig.root, 2.6, 1.0);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'banshee':
    case 'reiver': {
      const rig = makeBaseRig('hover_wraith');
      const isBanshee = kind === 'banshee';
      const shroud = track(rig, mat(isBanshee ? 0x8cd3de : 0x705a96, 0.36, 0.1, isBanshee ? 0x2a7a8a : 0x452270, 0.85));
      shroud.transparent = true;
      shroud.opacity = 0.88;

      const torso = new THREE.Group();
      torso.position.set(0, 1.15, 0);
      rig.torso = torso;
      rig.torsoBaseY = 1.15;
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.65, 9), shroud);
      robe.position.y = 0.05;
      torso.add(robe);
      rig.tail = makeTailChain(torso, [0, -0.58, -0.05], 2, 0.28, 0.45, shroud);

      const head = new THREE.Group();
      head.position.set(0, 0.85, 0.05);
      const cr = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), shroud);
      cr.position.y = 0.12;
      addEyes(cr, 0.03, 0.24, 0.1, isBanshee ? 0xffffff : 0xff7043, 0.062);
      const jaw = new THREE.Group();
      jaw.position.set(0, -0.02, 0.18);
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: isBanshee ? 0xe0ffff : 0xff5722 }));
      jaw.add(mouth);
      head.add(cr, jaw);
      torso.add(head);
      rig.head = head;
      rig.jaw = jaw;

      const makeArm = (sx: number) => {
        const g = new THREE.Group();
        g.position.set(sx * 0.42, 0.55, 0.08);
        const a = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.82, 6), shroud);
        a.rotation.x = Math.PI * 0.62;
        a.position.set(sx * 0.12, -0.18, 0.34);
        g.add(a);
        torso.add(g);
        return g;
      };
      rig.leftArm = makeArm(-1);
      rig.rightArm = makeArm(1);
      rig.body.add(torso);

      rig.auraOrbs = addAuraOrbs(rig.root, 3, isBanshee ? 0xa5f3fc : 0xc084fc, 0.78, 1.35, 0.07);
      rig.shadow = addContactShadow(rig.root, 0.62);
      rig.frostShell = addFrostShell(rig.body, 0.65, 2.25);
      const hb = attachMiniHpBar(rig.root, 2.6, 1.0);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'afrit': {
      const rig = makeBaseRig('hover_wing');
      const flame = track(rig, mat(0xd93814, 0.35, 0.2, 0xff5500, 1.2));
      const wingM = track(rig, mat(0x5c1308, 0.55, 0.1, 0xb82900, 0.6));
      const hornM = mat(0x2b0e08, 0.5);

      const torso = new THREE.Group();
      torso.position.set(0, 1.25, 0);
      rig.torso = torso;
      rig.torsoBaseY = 1.25;
      const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.58, 6, 8), flame);
      torso.add(chest);
      rig.tail = makeTailChain(torso, [0, -0.35, -0.15], 2, 0.12, 0.42, flame);

      const head = new THREE.Group();
      head.position.set(0, 0.52, 0.1);
      const cr = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 7), flame);
      cr.position.y = 0.12;
      addEyes(cr, 0.03, 0.22, 0.1, 0xfff176, 0.06);
      for (const sx of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 5), hornM);
        h.position.set(sx * 0.18, 0.28, -0.04);
        h.rotation.z = -sx * 0.55;
        cr.add(h);
      }
      head.add(cr);
      torso.add(head);
      rig.head = head;

      // Two-segment articulated bat wings
      const makeWing = (sx: number) => {
        const w = new THREE.Group();
        w.position.set(sx * 0.28, 0.28, -0.08);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.62), wingM);
        inner.position.set(sx * 0.36, 0, -0.05);
        const tip = new THREE.Group();
        tip.position.set(sx * 0.72, 0, 0);
        const outer = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 4), wingM);
        outer.rotation.z = -sx * Math.PI * 0.5;
        outer.scale.set(0.22, 1, 1);
        outer.position.set(sx * 0.4, 0, -0.08);
        tip.add(outer);
        w.add(inner, tip);
        torso.add(w);
        return { w, tip };
      };
      const lw = makeWing(-1);
      const rw = makeWing(1);
      rig.leftWing = lw.w; rig.leftWingTip = lw.tip;
      rig.rightWing = rw.w; rig.rightWingTip = rw.tip;
      rig.body.add(torso);

      rig.auraOrbs = addAuraOrbs(rig.root, 3, 0xffaa33, 0.82, 1.3, 0.07);
      rig.shadow = addContactShadow(rig.root, 0.65);
      rig.frostShell = addFrostShell(rig.body, 0.7, 2.15);
      const hb = attachMiniHpBar(rig.root, 2.45, 1.0);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'dark_bishop': {
      const rig = makeBaseRig('hover_mage');
      const robe = track(rig, mat(0x3a1f52, 0.52, 0.2, 0x2a0d45, 0.65));
      const gold = mat(0xd4a64a, 0.28, 0.82);

      const torso = new THREE.Group();
      torso.position.set(0, 1.1, 0);
      rig.torso = torso;
      rig.torsoBaseY = 1.1;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.62, 1.72, 9), robe);
      torso.add(cone);

      const head = new THREE.Group();
      head.position.set(0, 0.92, 0);
      const cr = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), mat(0x1a1024));
      cr.position.y = 0.1;
      addEyes(cr, 0, 0.22, 0.09, 0x5eff9e, 0.058);
      const miter = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 4), gold);
      miter.position.y = 0.44;
      cr.add(miter);
      head.add(cr);
      torso.add(head);
      rig.head = head;

      const makeArm = (sx: number) => {
        const g = new THREE.Group();
        g.position.set(sx * 0.44, 0.62, 0.06);
        const sl = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.72, 6), robe);
        sl.rotation.x = Math.PI * 0.6;
        sl.position.set(sx * 0.1, -0.15, 0.28);
        g.add(sl);
        torso.add(g);
        return g;
      };
      rig.leftArm = makeArm(-1);
      rig.rightArm = makeArm(1);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mat(0x66ff99, 0.1, 0.2, 0x33ff77, 1.6));
      gem.position.set(0, 0.48, 0.62);
      torso.add(gem);
      rig.body.add(torso);

      rig.auraOrbs = addAuraOrbs(rig.root, 3, 0x66ff99, 0.9, 1.45, 0.075);
      rig.shadow = addContactShadow(rig.root, 0.68);
      rig.frostShell = addFrostShell(rig.body, 0.72, 2.5);
      const hb = attachMiniHpBar(rig.root, 2.85, 1.1);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'wendigo': {
      const rig = makeBaseRig('biped_agile');
      const ice = track(rig, mat(0x6ecae8, 0.2, 0.22, 0x1e6b8a, 0.55));
      const shard = mat(0xc8f4ff, 0.12, 0.2, 0x38bdf8, 0.8);

      const torso = new THREE.Group();
      torso.position.set(0, 0.95, 0);
      rig.torso = torso;
      rig.torsoBaseY = 0.95;
      const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.62, 6, 8), ice);
      chest.position.y = 0.55;
      chest.castShadow = true;
      torso.add(chest);
      for (const sx of [-0.28, 0.28]) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 4), shard);
        sp.position.set(sx, 0.98, -0.18);
        sp.rotation.x = -0.45;
        torso.add(sp);
      }

      const head = new THREE.Group();
      head.position.set(0, 1.12, 0.12);
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), ice);
      cr.position.y = 0.18;
      addEyes(cr, 0.04, 0.25, 0.11, 0xffffff, 0.062);
      for (const sx of [-1, 1]) {
        const ant = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.72, 5), shard);
        ant.position.set(sx * 0.26, 0.44, 0);
        ant.rotation.z = -sx * 0.52;
        cr.add(ant);
      }
      head.add(cr);
      torso.add(head);
      rig.head = head;

      const makeArm = (sx: number) => {
        const g = new THREE.Group();
        g.position.set(sx * 0.58, 0.92, 0.08);
        const arm = new THREE.Mesh(new THREE.ConeGeometry(0.19, 1.05, 5), shard);
        arm.rotation.x = Math.PI;
        arm.position.y = -0.5;
        g.add(arm);
        torso.add(g);
        return g;
      };
      rig.leftArm = makeArm(-1);
      rig.rightArm = makeArm(1);
      rig.body.add(torso);

      const lLeg = makeJointedLeg(-0.3, 0.92, 0, 0.18, 0.13, 0.92, ice, shard, 0, 0.68, -1);
      const rLeg = makeJointedLeg(0.3, 0.92, 0, 0.18, 0.13, 0.92, ice, shard, Math.PI, 0.68, -1);
      rig.body.add(lLeg.pivot, rLeg.pivot);
      rig.legs.push(lLeg, rLeg);

      rig.auraOrbs = addAuraOrbs(rig.root, 3, 0xbaf3ff, 0.88, 1.5, 0.065);
      rig.shadow = addContactShadow(rig.root, 0.8);
      rig.frostShell = addFrostShell(rig.body, 0.78, 2.6);
      const hb = attachMiniHpBar(rig.root, 2.95, 1.1);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }

    case 'chaos_serpent': {
      const rig = makeBaseRig('biped_heavy');
      const skin = track(rig, mat(0x466e32, 0.52, 0.15));
      const ridge = track(rig, mat(0xd96b27, 0.42, 0.2, 0x993300, 0.55));
      const clawM = mat(0xe0d2b4, 0.45);

      const torso = new THREE.Group();
      torso.position.set(0, 0.92, 0);
      rig.torso = torso;
      rig.torsoBaseY = 0.92;
      const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.68, 6, 9), skin);
      chest.rotation.x = 0.35;
      chest.position.set(0, 0.55, 0);
      chest.castShadow = true;
      torso.add(chest);
      for (let i = 0; i < 4; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.48, 4), ridge);
        sp.position.set(0, 1.12 - i * 0.26, -0.18 - i * 0.22);
        sp.rotation.x = -0.6;
        torso.add(sp);
      }

      const head = new THREE.Group();
      head.position.set(0, 1.05, 0.42);
      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.78), skin);
      skull.position.set(0, 0.2, 0.25);
      addEyes(skull, 0.06, 0.34, 0.18, 0xffea00, 0.072);
      const jaw = new THREE.Group();
      jaw.position.set(0, 0.02, 0.1);
      const jm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.66), ridge);
      jm.position.set(0, -0.04, 0.26);
      jaw.add(jm);
      head.add(skull, jaw);
      torso.add(head);
      rig.head = head;
      rig.jaw = jaw;

      const makeArm = (sx: number) => {
        const g = new THREE.Group();
        g.position.set(sx * 0.62, 0.72, 0.28);
        const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.48, 5, 6), skin);
        a.position.set(0, -0.26, 0.15);
        a.rotation.x = -0.45;
        g.add(a);
        torso.add(g);
        return g;
      };
      rig.leftArm = makeArm(-1);
      rig.rightArm = makeArm(1);
      rig.tail = makeTailChain(torso, [0, 0.15, -0.52], 3, 0.28, 0.56, skin, ridge);
      rig.body.add(torso);

      const lLeg = makeJointedLeg(-0.42, 0.88, 0, 0.24, 0.18, 0.88, skin, clawM, 0, 0.62, -1);
      const rLeg = makeJointedLeg(0.42, 0.88, 0, 0.24, 0.18, 0.88, skin, clawM, Math.PI, 0.62, -1);
      rig.body.add(lLeg.pivot, rLeg.pivot);
      rig.legs.push(lLeg, rLeg);

      rig.auraOrbs = addAuraOrbs(rig.root, 2, 0xff8833, 1.0, 1.5, 0.075);
      rig.shadow = addContactShadow(rig.root, 1.0);
      rig.frostShell = addFrostShell(rig.body, 0.95, 2.55);
      const hb = attachMiniHpBar(rig.root, 2.85, 1.3);
      rig.hpBarBg = hb.bg; rig.hpBarFill = hb.fill;
      return rig;
    }
  }
}

export function createBossRig(kind: BossKind): ArticulatedRig {
  const track = (rig: ArticulatedRig, m: THREE.MeshStandardMaterial) => {
    rig.hitMats.push(m);
    return m;
  };

  switch (kind) {
    case 'maulotaur': {
      const rig = makeBaseRig('biped_heavy');
      const fur = track(rig, mat(0x5c2c1c, 0.72));
      const brass = track(rig, mat(0xc99238, 0.3, 0.8));
      const hornM = mat(0xe8dcc2, 0.45);
      const hoofM = mat(0x221612, 0.4, 0.5, 0xff5500, 0.75);

      const torso = new THREE.Group();
      torso.position.set(0, 1.38, 0);
      rig.torso = torso;
      rig.torsoBaseY = 1.38;
      const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 0.95, 7, 10), fur);
      chest.scale.set(1.12, 1.0, 0.82);
      chest.position.y = 1.02;
      chest.castShadow = true;
      torso.add(chest);
      for (const sx of [-1.22, 1.22]) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.56, 8, 8), brass);
        p.position.set(sx, 1.65, 0);
        torso.add(p);
      }

      const head = new THREE.Group();
      head.position.set(0, 2.05, 0.3);
      const skull = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.86, 1.12), fur);
      skull.position.y = 0.28;
      addEyes(skull, 0.1, 0.56, 0.26, 0xff5500, 0.115);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.3, 7), hornM);
        horn.position.set(sx * 0.78, 0.48, 0.18);
        horn.rotation.z = -sx * 0.85;
        horn.rotation.x = 0.35;
        skull.add(horn);
      }
      const jaw = new THREE.Group();
      jaw.position.set(0, -0.05, 0.18);
      const jm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.62), fur);
      jm.position.z = 0.22;
      jaw.add(jm);
      head.add(skull, jaw);
      torso.add(head);
      rig.head = head;
      rig.jaw = jaw;

      const ra = new THREE.Group();
      ra.position.set(1.42, 1.5, 0.15);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 6, 8), fur);
      arm.position.y = -0.7;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 8), brass);
      shaft.rotation.x = Math.PI * 0.38;
      shaft.position.set(0, -1.15, 0.9);
      const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 1.25), mat(0x3a2a24, 0.4, 0.7, 0xff4400, 0.85));
      hammer.position.set(0, -0.75, 2.05);
      ra.add(arm, shaft, hammer);
      torso.add(ra);
      rig.rightArm = ra;

      const la = new THREE.Group();
      la.position.set(-1.42, 1.5, 0.15);
      const laM = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 1.1, 6, 8), fur);
      laM.position.y = -0.7;
      la.add(laM);
      torso.add(la);
      rig.leftArm = la;

      rig.tail = makeTailChain(torso, [0, 0.1, -0.72], 2, 0.16, 0.68, fur, hoofM);
      rig.body.add(torso);

      const lLeg = makeJointedLeg(-0.62, 1.38, 0, 0.36, 0.28, 1.38, fur, hoofM, 0, 0.72, -1);
      const rLeg = makeJointedLeg(0.62, 1.38, 0, 0.36, 0.28, 1.38, fur, hoofM, Math.PI, 0.72, -1);
      rig.body.add(lLeg.pivot, rLeg.pivot);
      rig.legs.push(lLeg, rLeg);

      rig.shadow = addContactShadow(rig.root, 1.55);
      rig.frostShell = addFrostShell(rig.body, 1.45, 4.1);
      return rig;
    }

    case 'wyvern': {
      const rig = makeBaseRig('hover_wing');
      const scale = track(rig, mat(0x6e3a22, 0.52, 0.25));
      const wingM = track(rig, mat(0xc96a2b, 0.44, 0.15, 0x6b2400, 0.45));

      const torso = new THREE.Group();
      torso.position.set(0, 1.6, 0);
      rig.torso = torso;
      rig.torsoBaseY = 1.6;
      const bodyM = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 2.2, 7, 10), scale);
      bodyM.rotation.x = Math.PI * 0.5;
      torso.add(bodyM);

      const chest = new THREE.Mesh(
        new THREE.SphereGeometry(0.8, 12, 10),
        mat(0xffd54f, 0.15, 0.1, 0xff6f00, 1.85)
      );
      chest.position.set(0, -0.35, 0.75);
      torso.add(chest);
      rig.weakpointMesh = chest;

      const head = new THREE.Group();
      head.position.set(0, 0.35, 1.65);
      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 1.35), scale);
      skull.position.set(0, 0.18, 0.55);
      addEyes(skull, 0.1, 0.62, 0.28, 0xffee58, 0.1);
      const jaw = new THREE.Group();
      jaw.position.set(0, -0.06, 0.25);
      const jm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 1.05), wingM);
      jm.position.z = 0.45;
      jaw.add(jm);
      head.add(skull, jaw);
      torso.add(head);
      rig.head = head;
      rig.jaw = jaw;

      const makeWing = (sx: number) => {
        const w = new THREE.Group();
        w.position.set(sx * 0.9, 0.3, 0.2);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 2.05), wingM);
        inner.position.set(sx * 1.05, 0, 0);
        const tip = new THREE.Group();
        tip.position.set(sx * 2.1, 0, 0);
        const outer = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.65), wingM);
        outer.position.set(sx * 0.95, 0, -0.15);
        tip.add(outer);
        w.add(inner, tip);
        torso.add(w);
        return { w, tip };
      };
      const lw = makeWing(-1);
      const rw = makeWing(1);
      rig.leftWing = lw.w; rig.leftWingTip = lw.tip;
      rig.rightWing = rw.w; rig.rightWingTip = rw.tip;

      rig.tail = makeTailChain(torso, [0, -0.08, -1.55], 4, 0.46, 0.95, scale, wingM);
      rig.body.add(torso);
      rig.shadow = addContactShadow(rig.root, 2.2);
      rig.frostShell = addFrostShell(rig.body, 2.0, 3.0);
      return rig;
    }

    case 'iron_lich': {
      const rig = makeBaseRig('hover_mage');
      const iron = track(rig, mat(0x525a66, 0.28, 0.85));
      const torso = new THREE.Group();
      torso.position.set(0, 2.4, 0);
      rig.torso = torso;
      rig.torsoBaseY = 2.4;
      const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), iron);
      skull.castShadow = true;
      addEyes(skull, 0.18, 1.28, 0.48, 0xff2a55, 0.24);
      torso.add(skull);

      const jaw = new THREE.Group();
      jaw.position.set(0, -0.85, 0.15);
      const jm = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.56, 1.05), iron);
      jm.position.set(0, -0.25, 0.32);
      jaw.add(jm);
      torso.add(jaw);
      rig.jaw = jaw;

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 5), mat(0x9aa4b2, 0.25, 0.9));
        spike.position.set(Math.cos(a) * 1.1, 1.25, Math.sin(a) * 1.1);
        spike.rotation.z = -Math.cos(a) * 0.4;
        spike.rotation.x = Math.sin(a) * 0.4;
        torso.add(spike);
      }
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.09, 8, 24),
        mat(0xb366ff, 0.2, 0.3, 0x9933ff, 1.5)
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = -0.2;
      torso.add(ring);
      rig.body.add(torso);
      rig.auraOrbs = addAuraOrbs(rig.root, 4, 0xc066ff, 2.25, 2.4, 0.16);
      rig.shadow = addContactShadow(rig.root, 1.6);
      rig.frostShell = addFrostShell(rig.body, 1.6, 3.8);
      return rig;
    }

    case 'heresiarch': {
      const rig = makeBaseRig('hover_mage');
      const robe = track(rig, mat(0x4a1966, 0.45, 0.25, 0x220833, 0.5));
      const gold = mat(0xe0b24c, 0.25, 0.85);
      const torso = new THREE.Group();
      torso.position.set(0, 1.7, 0);
      rig.torso = torso;
      rig.torsoBaseY = 1.7;
      const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.35, 3.2, 10), robe);
      torso.add(bodyM);
      const head = new THREE.Group();
      head.position.set(0, 1.8, 0);
      const cr = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), mat(0x1a0d24));
      cr.position.y = 0.15;
      addEyes(cr, 0.04, 0.48, 0.18, 0xd966ff, 0.1);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 5), gold);
      crown.position.y = 0.78;
      cr.add(crown);
      head.add(cr);
      torso.add(head);
      rig.head = head;

      const makeArm = (sx: number) => {
        const g = new THREE.Group();
        g.position.set(sx * 0.95, 1.15, 0.1);
        const sl = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4, 7), robe);
        sl.rotation.x = Math.PI * 0.55;
        sl.position.set(sx * 0.2, -0.25, 0.55);
        g.add(sl);
        torso.add(g);
        return g;
      };
      rig.leftArm = makeArm(-1);
      rig.rightArm = makeArm(1);
      rig.body.add(torso);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.25, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xa855f7, wireframe: true, transparent: true, opacity: 0.42 })
      );
      dome.position.y = 2.1;
      rig.root.add(dome);
      rig.shieldDome = dome;
      const orbs: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.32, 0),
          mat(0xe879f9, 0.1, 0.2, 0xc026d3, 2.0)
        );
        rig.root.add(orb);
        orbs.push(orb);
      }
      rig.shieldOrbs = orbs;
      rig.shadow = addContactShadow(rig.root, 1.45);
      rig.frostShell = addFrostShell(rig.body, 1.4, 4.1);
      return rig;
    }

    case 'zedek':
    case 'traductus':
    case 'menelkir': {
      const rig = makeBaseRig('biped_agile');
      const cfg =
        kind === 'zedek'
          ? { c: 0x9e2a2b, trim: 0xcbd5e1, eye: 0xff6b35 }
          : kind === 'traductus'
          ? { c: 0xd9c89e, trim: 0xf4c430, eye: 0xffe866 }
          : { c: 0x2a4b8d, trim: 0x7dd3fc, eye: 0x38bdf8 };
      const main = track(rig, mat(cfg.c, 0.42, 0.45));
      const trim = mat(cfg.trim, 0.28, 0.8);

      const torso = new THREE.Group();
      torso.position.set(0, 1.05, 0);
      rig.torso = torso;
      rig.torsoBaseY = 1.05;
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.68, 1.45, 8), main);
      chest.position.y = 0.65;
      torso.add(chest);
      const head = new THREE.Group();
      head.position.set(0, 1.42, 0);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), trim);
      helm.position.y = 0.2;
      addEyes(helm, 0.04, 0.28, 0.13, cfg.eye, 0.08);
      head.add(helm);
      torso.add(head);
      rig.head = head;

      const la = new THREE.Group();
      la.position.set(-0.68, 1.15, 0);
      const laM = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.72, 5, 6), main);
      laM.position.y = -0.42;
      la.add(laM);
      torso.add(la);
      rig.leftArm = la;

      const ra = new THREE.Group();
      ra.position.set(0.68, 1.15, 0);
      const raM = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.72, 5, 6), main);
      raM.position.y = -0.42;
      const wep = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.8), trim);
      wep.position.set(0, -0.62, 0.72);
      ra.add(raM, wep);
      torso.add(ra);
      rig.rightArm = ra;
      rig.body.add(torso);

      const lLeg = makeJointedLeg(-0.3, 1.02, 0, 0.2, 0.16, 1.02, main, trim, 0, 0.68, 1);
      const rLeg = makeJointedLeg(0.3, 1.02, 0, 0.2, 0.16, 1.02, main, trim, Math.PI, 0.68, 1);
      rig.body.add(lLeg.pivot, rLeg.pivot);
      rig.legs.push(lLeg, rLeg);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.55, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9, wireframe: true, transparent: true, opacity: 0.3 })
      );
      dome.position.y = 1.65;
      rig.root.add(dome);
      rig.shieldDome = dome;
      rig.auraOrbs = addAuraOrbs(rig.root, 2, cfg.eye, 1.1, 1.8, 0.09);
      rig.shadow = addContactShadow(rig.root, 1.05);
      rig.frostShell = addFrostShell(rig.body, 1.0, 3.1);
      return rig;
    }

    case 'korax': {
      const rig = makeBaseRig('hover_mage');
      const obs = track(rig, mat(0x2e182e, 0.35, 0.55, 0x3a0818, 0.5));
      const crimson = track(rig, mat(0x9e1b32, 0.4, 0.4, 0x660018, 0.6));
      const gold = mat(0xf0b44c, 0.25, 0.85);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.85, 2.2, 10), obs);
      lower.position.y = 1.1;
      rig.body.add(lower);
      rig.tail = makeTailChain(rig.body, [0, 0.7, -1.3], 3, 0.65, 1.1, obs, crimson);

      const torso = new THREE.Group();
      torso.position.set(0, 2.1, 0);
      rig.torso = torso;
      rig.torsoBaseY = 2.1;
      const chest = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 1.35, 7, 10), crimson);
      chest.scale.set(1.12, 1.0, 0.78);
      chest.position.y = 1.35;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), mat(0xffaa33, 0.1, 0.1, 0xff4500, 2.2));
      core.position.set(0, 1.35, 0.88);
      torso.add(chest, core);
      rig.weakpointMesh = core;

      const head = new THREE.Group();
      head.position.set(0, 2.85, 0.25);
      const skull = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.12, 1.32), obs);
      skull.position.y = 0.35;
      addEyes(skull, 0.12, 0.66, 0.34, 0xffea00, 0.15);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.75, 6), gold);
        horn.position.set(sx * 0.92, 0.95, 0);
        horn.rotation.z = -sx * 0.55;
        skull.add(horn);
      }
      const jaw = new THREE.Group();
      jaw.position.set(0, -0.1, 0.2);
      const jm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.92), crimson);
      jm.position.z = 0.32;
      jaw.add(jm);
      head.add(skull, jaw);
      torso.add(head);
      rig.head = head;
      rig.jaw = jaw;

      const extraArms: THREE.Object3D[] = [];
      for (let row = 0; row < 3; row++) {
        for (const sx of [-1, 1]) {
          const arm = new THREE.Group();
          arm.position.set(sx * 1.35, 0.55 + row * 0.85, 0.1);
          const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.3, 5, 7), obs);
          limb.rotation.z = Math.PI * 0.5;
          limb.rotation.y = -sx * 0.35;
          limb.position.set(sx * 0.78, 0.1 * (row - 1), 0.35);
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 8, 8),
            mat(0xff7733, 0.1, 0.1, row === 0 ? 0x55ff55 : row === 1 ? 0x55d8ff : 0xff5500, 2.0)
          );
          orb.position.set(sx * 1.55, 0.15 * (row - 1), 0.68);
          arm.add(limb, orb);
          torso.add(arm);
          extraArms.push(arm);
        }
      }
      rig.extraArms = extraArms;
      rig.body.add(torso);
      rig.auraOrbs = addAuraOrbs(rig.root, 5, 0xff5588, 2.6, 3.2, 0.15);
      rig.shadow = addContactShadow(rig.root, 2.2);
      rig.frostShell = addFrostShell(rig.body, 2.0, 5.9);
      return rig;
    }
  }
  throw new Error(`Unsupported boss rig kind: ${kind}`);
}

/**
 * Drives organic, speed-coupled, non-skating procedural animation for all magical beasts & bosses.
 */
export function animateCreatureRig(rig: ArticulatedRig, p: CreatureAnimParams): void {
  // Contact shadow anchored to floor below
  if (rig.shadow) {
    const off = Math.min(0, p.floorOffset ?? 0);
    rig.shadow.position.y = off + 0.05;
    const hFade = Math.max(0.25, 1 + off * 0.12);
    rig.shadow.scale.setScalar(hFade * (1 - (p.deathProgress ?? 0) * 0.8));
    (rig.shadow.material as THREE.MeshBasicMaterial).opacity = 0.68 * hFade * (1 - (p.deathProgress ?? 0));
  }

  // Frost / brittle crystalline visual shell
  if (rig.frostShell) {
    const show = (p.frozen || p.brittle) && !(p.deathProgress && p.deathProgress > 0);
    rig.frostShell.visible = show;
    if (show) {
      const fm = rig.frostShell.material as THREE.MeshStandardMaterial;
      fm.wireframe = !p.frozen && p.brittle;
      fm.opacity = p.frozen ? 0.46 : 0.28 + Math.sin(p.time * 7) * 0.08;
      fm.emissiveIntensity = p.frozen ? 0.85 : 1.1;
    }
  }

  // Death collapse animation
  if (p.deathProgress && p.deathProgress > 0) {
    const d = Math.min(1, p.deathProgress);
    const ease = 1 - Math.pow(1 - d, 2.5);
    const side = p.deathSide ?? 1;
    rig.body.rotation.x = -ease * 1.25;
    rig.body.rotation.z = side * ease * 0.55;
    rig.body.position.y = -ease * 0.28;
    const sc = Math.max(0.01, 1 - Math.max(0, d - 0.55) * 1.9);
    rig.body.scale.set(sc, sc, sc);
    if (rig.auraOrbs) rig.auraOrbs.forEach((o) => (o.mesh.visible = false));
    return;
  }

  // Orbiting magical motes keep shimmering
  if (rig.auraOrbs) {
    for (const o of rig.auraOrbs) {
      o.mesh.visible = true;
      const a = p.time * o.speed + o.phase;
      o.mesh.position.set(
        Math.cos(a) * o.radius,
        o.y + Math.sin(a * 1.7) * 0.28,
        Math.sin(a) * o.radius
      );
      o.mesh.rotation.y = a * 2;
    }
  }

  // Literally freeze pose mid-stride when frozen!
  if (p.frozen) return;

  const spd = Math.min(1.6, Math.max(0, p.speedRatio));
  const move = Math.min(1, spd);
  const st = p.stridePhase;
  const id = p.idlePhase;
  const breath = Math.sin(id * 2.1);
  const bank = THREE.MathUtils.clamp(-p.turnDelta * 0.22, -0.24, 0.24);
  const tele = p.telegraph;
  const atk = p.attack;
  const fl = p.flinch;

  // 1. Articulated legs (speed-coupled, with natural knee lift on swing phase)
  for (let i = 0; i < rig.legs.length; i++) {
    const leg = rig.legs[i];
    const ph = st + leg.phase;
    const swing = Math.sin(ph) * leg.amp * move;
    const lift = Math.max(0, Math.cos(ph)) * move;
    // Slight idle weight-shift
    const idleShift = (1 - move) * Math.sin(id * 1.1 + leg.phase) * 0.04;
    leg.pivot.rotation.x = swing + idleShift - tele * 0.14;
    if (leg.knee) {
      const kDir = leg.kneeDir ?? 1;
      leg.knee.rotation.x = kDir * (lift * 0.85 + (1 - move) * 0.08 + tele * 0.25);
    }
  }

  // 2. Body bob, roll, and lean by gait
  let bobY = 0;
  let bodyPitch = 0;
  let bodyRoll = bank * move;
  let torsoTwist = 0;
  let torsoPitch = 0;

  switch (rig.gait) {
    case 'raptor':
      bobY = Math.abs(Math.sin(st)) * 0.14 * move - tele * 0.12 + atk * 0.08;
      torsoPitch = 0.24 * move + Math.sin(st * 2) * 0.06 * move - tele * 0.32 + atk * 0.48;
      bodyRoll += Math.sin(st) * 0.09 * move;
      torsoTwist = Math.sin(st) * 0.14 * move;
      break;
    case 'biped_heavy':
      // Sharp weighty drop on each footfall
      bobY = Math.pow(Math.abs(Math.sin(st)), 0.7) * 0.16 * move - tele * 0.1;
      bodyRoll += Math.sin(st) * 0.1 * move + Math.sin(id * 1.1) * 0.025 * (1 - move);
      torsoPitch = 0.14 * move - tele * 0.34 + atk * 0.44;
      torsoTwist = -Math.sin(st) * 0.15 * move + (tele ? -0.25 * tele : 0) + atk * 0.35;
      break;
    case 'biped_agile':
      bobY = Math.abs(Math.sin(st)) * 0.11 * move - tele * 0.08;
      bodyRoll += Math.sin(st) * 0.06 * move;
      torsoPitch = 0.2 * move - tele * 0.28 + atk * 0.42;
      torsoTwist = -Math.sin(st) * 0.16 * move + atk * 0.3;
      break;
    case 'quadruped':
      bobY = Math.abs(Math.sin(st)) * 0.16 * move;
      if (rig.pelvis) {
        rig.pelvis.position.y = rig.pelvisBaseY + Math.sin(st * 2) * 0.06 * move;
        rig.pelvis.rotation.x = Math.cos(st) * 0.11 * move - tele * 0.22 + atk * 0.14;
        rig.pelvis.rotation.z = Math.sin(st) * 0.06 * move;
      }
      torsoPitch = 0.16 * move - tele * 0.28 + atk * 0.36;
      torsoTwist = Math.sin(st) * 0.08 * move;
      break;
    case 'slither':
      bobY = Math.sin(id * 2.4) * 0.04;
      bodyRoll = Math.sin(st * 0.9 + id * 2.2) * (0.1 + 0.12 * move) + bank;
      torsoTwist = Math.sin(st * 0.9 + id * 2.2) * (0.28 + 0.2 * move);
      torsoPitch = 0.18 * move - tele * 0.42 + atk * 0.58;
      break;
    case 'hover_wraith':
      bobY = Math.sin(id * 2.3) * 0.22;
      bodyRoll = Math.sin(id * 1.4) * 0.14 + bank * 1.4;
      bodyPitch = 0.24 * move + Math.cos(id * 1.8) * 0.06 - tele * 0.38 + atk * 0.35;
      torsoTwist = Math.sin(id * 1.15) * 0.18;
      break;
    case 'hover_wing': {
      // Asymmetric wingbeat: brisk downstroke gives upward lift!
      const wf = id * (p.grounded ? 1.8 : 5.6 + move * 2.2);
      const raw = Math.sin(wf) + 0.25 * Math.sin(wf * 2);
      const flap = p.grounded ? -0.22 + breath * 0.06 : raw * 0.62;
      const tipLag = p.grounded ? -0.35 : Math.sin(wf - 0.75) * 0.48;
      if (rig.leftWing) rig.leftWing.rotation.z = flap;
      if (rig.rightWing) rig.rightWing.rotation.z = -flap;
      if (rig.leftWingTip) rig.leftWingTip.rotation.z = tipLag;
      if (rig.rightWingTip) rig.rightWingTip.rotation.z = -tipLag;
      bobY = p.grounded ? 0 : -Math.sin(wf - 0.4) * 0.26;
      bodyPitch = p.grounded ? 0 : 0.2 * move - tele * 0.25 + atk * 0.3;
      bodyRoll = bank * 1.6 + Math.sin(id * 1.5) * 0.06;
      break;
    }
    case 'hover_mage':
      bobY = Math.sin(id * 2.0) * 0.2;
      bodyRoll = Math.sin(id * 1.3) * 0.08 + bank;
      torsoPitch = 0.1 * move - tele * 0.2 + atk * 0.25;
      torsoTwist = Math.sin(id * 0.9) * 0.1;
      break;
  }

  // Hit-flinch recoil
  torsoPitch -= fl * 0.38;
  bodyRoll += Math.sin(p.time * 42) * fl * 0.12;

  rig.body.position.y = bobY;
  rig.body.rotation.x = bodyPitch;
  rig.body.rotation.z = bodyRoll;
  rig.body.scale.set(1 + fl * 0.05, 1 - fl * 0.05, 1 + fl * 0.05);

  const cobraRise = rig.gait === 'slither' ? THREE.MathUtils.clamp(Math.max(tele, atk), 0, 1) : 1;
  const slitherBodyHeight = 0.16 + cobraRise * 0.84;
  if (rig.torso) {
    rig.torso.position.y = rig.torsoBaseY + breath * 0.03;
    rig.torso.rotation.x = torsoPitch;
    rig.torso.rotation.y = torsoTwist;
    const bs = 1 + breath * 0.038;
    rig.torso.scale.set(bs, rig.gait === 'slither' ? slitherBodyHeight : 1 + breath * 0.02, bs);
  }
  // Ophidian's long body lies flat while it moves; the head telescopes up only to spit like a cobra.
  if (rig.gait === 'slither' && rig.head) {
    rig.head.scale.set(1, 1 / slitherBodyHeight, 1);
  }

  // 3. Arms (counter-swing with legs, windup, strike, and organic idle sway)
  const armSwing = Math.sin(st) * 0.58 * move;
  if (rig.leftArm) {
    rig.leftArm.rotation.x =
      rig.gait === 'hover_wraith' || rig.gait === 'hover_mage'
        ? -0.25 + Math.sin(id * 2.2) * 0.18 - tele * 0.8 + atk * 0.65
        : -armSwing + breath * 0.06 - tele * 0.65 + atk * 0.75;
    rig.leftArm.rotation.z = -0.08 - breath * 0.04 - tele * 0.25;
  }
  if (rig.rightArm) {
    rig.rightArm.rotation.x =
      rig.gait === 'hover_wraith' || rig.gait === 'hover_mage'
        ? -0.25 + Math.cos(id * 2.2) * 0.18 - tele * 0.9 + atk * 0.75
        : armSwing - breath * 0.06 - tele * 1.45 + atk * 1.15;
    rig.rightArm.rotation.z = 0.08 + breath * 0.04 + tele * 0.22;
  }

  if (rig.extraArms) {
    for (let i = 0; i < rig.extraArms.length; i++) {
      const a = rig.extraArms[i];
      a.rotation.z = Math.sin(id * 2.8 + i * 1.1) * 0.22;
      a.rotation.x = Math.cos(id * 2.1 + i * 0.8) * 0.14 - tele * 0.5 + atk * 0.55;
    }
  }

  // 4. Head (curious scanning when idle, focused tilt when hunting, recoil on flinch)
  if (rig.head) {
    const lookYaw = p.isIdle
      ? Math.sin(id * 0.85) * 0.48 + Math.sin(id * 1.9) * 0.12
      : THREE.MathUtils.clamp(p.turnDelta * 0.28, -0.35, 0.35);
    const lookTilt = Math.sin(id * 1.35) * (p.isIdle ? 0.14 : 0.06);
    rig.head.rotation.y = lookYaw;
    rig.head.rotation.z = lookTilt;
    rig.head.rotation.x = -torsoPitch * 0.45 + breath * 0.05 - tele * 0.28 + atk * 0.25 - fl * 0.3;
  }
  if (rig.head2) {
    // Ettin's second head glances independently!
    rig.head2.rotation.y = Math.sin(id * 1.15 + 2.1) * (p.isIdle ? 0.55 : 0.22);
    rig.head2.rotation.z = Math.cos(id * 1.6 + 1.0) * 0.14;
    rig.head2.rotation.x = Math.sin(id * 2.4 + 0.8) * 0.08 - tele * 0.22 + atk * 0.28;
  }

  // 5. Hinged jaw (breathing pant + wide snap on telegraph/attack/flinch)
  if (rig.jaw) {
    const pant = Math.max(0, breath) * 0.08;
    rig.jaw.rotation.x = pant + tele * 0.55 + atk * 0.42 + fl * 0.35;
  }

  // 6. Sinuous chained tail
  if (rig.tail.length > 0) {
    const tFreq = rig.gait === 'slither' ? st * 1.1 + id * 2.6 : id * 2.6 + st * 0.75;
    const tAmp = rig.gait === 'slither' ? 0.32 + move * 0.22 : 0.18 + move * 0.2;
    for (let i = 0; i < rig.tail.length; i++) {
      const seg = rig.tail[i];
      seg.rotation.y = Math.sin(tFreq - i * 0.75) * tAmp;
      seg.rotation.x = Math.cos(tFreq * 0.7 - i * 0.5) * 0.08 + (rig.gait === 'quadruped' ? -0.35 : 0.04);
    }
  }
}

export function createTreeMesh(variant: 'oak' | 'giant_oak' | 'dead' | 'palm' | 'swamp'): THREE.Group {
  const g = new THREE.Group();
  const barkMat = textures.getMaterial('bark', 1, 2);

  if (variant === 'palm') {
    // Slightly bowed trunk and a broad crown of tapered, arching fronds, with visible coconuts.
    const trunkMat = textures.getMaterial('bark', 1, 2);
    for (let i = 0; i < 5; i++) {
      const h = 1.28;
      const segment = new THREE.Mesh(new THREE.CylinderGeometry(0.2 - i * 0.012, 0.29 - i * 0.012, h, 8), trunkMat);
      segment.position.set(0.045 * i, 0.64 + i * h, 0);
      segment.rotation.z = -0.035;
      segment.castShadow = true;
      g.add(segment);
    }
    const leafMats = [mat(0x287b38, 0.72), mat(0x3c9a42, 0.68), mat(0x75ae42, 0.74)];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const length = 3.1 + (i % 3) * 0.28;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.24, length, 5), leafMats[i % leafMats.length]);
      frond.position.set(0.25 + Math.sin(a) * 1.25, 6.25 - (i % 3) * 0.12, Math.cos(a) * 1.25);
      frond.rotation.set(0.8 * Math.cos(a), a, -0.8 * Math.sin(a));
      frond.scale.set(1, 1, 0.24);
      frond.castShadow = true;
      g.add(frond);
    }
    const coconut = mat(0x57351f, 0.9);
    for (const [x, z] of [[-0.22, 0], [0.22, 0.02], [0, 0.22]] as const) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), coconut);
      fruit.position.set(0.22 + x, 5.8, z);
      fruit.castShadow = true;
      g.add(fruit);
    }
    return g;
  }

  if (variant === 'dead') {
    const deadMat = mat(0x342c33, 0.9);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.55, 7.5, 6), deadMat);
    trunk.position.y = 3.75;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 2.8, 5), deadMat);
      br.position.set(Math.cos(a) * 0.9, 5.2 + (i % 2) * 1.1, Math.sin(a) * 0.9);
      br.rotation.z = -Math.cos(a) * 0.75;
      br.rotation.x = Math.sin(a) * 0.75;
      g.add(br);
    }
    return g;
  }

  const s = variant === 'giant_oak' ? 2.15 : 1.0;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * s, 0.62 * s, 4.6 * s, 8), barkMat);
  trunk.position.y = 2.3 * s;
  trunk.castShadow = true;
  g.add(trunk);

  const leafColor = variant === 'swamp' ? 0x3b5229 : variant === 'giant_oak' ? 0x2f6930 : 0x3a7536;
  const leafMat = mat(leafColor, 0.8);
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * s, 1), leafMat);
  c1.position.y = 5.2 * s;
  c1.scale.set(1.15, 0.82, 1.15);
  c1.castShadow = true;
  g.add(c1);
  if (variant === 'giant_oak') {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 0), leafMat);
      puff.position.set(Math.cos(a) * 2.5, 9.2, Math.sin(a) * 2.5);
      g.add(puff);
    }
  }
  return g;
}

export function createBrazierMesh(color = 0xff8c24): { group: THREE.Group; flame: THREE.Mesh } {
  const group = new THREE.Group();
  const iron = mat(0x2f2d2c, 0.5, 0.75);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 1.05, 6), iron);
  stand.position.y = 0.52;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.22, 0.34, 8), iron);
  bowl.position.y = 1.15;
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.68, 6),
    new THREE.MeshBasicMaterial({ color })
  );
  flame.position.y = 1.55;
  group.add(stand, bowl, flame);
  return { group, flame };
}
