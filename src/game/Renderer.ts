import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export interface BiomeAtmosphere {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  ambientColor: number;
  ambientIntensity: number;
}

export class GameRenderer {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public vmScene: THREE.Scene;
  public vmCamera: THREE.PerspectiveCamera;
  public vmFlashLight: THREE.PointLight;
  private vmHemi: THREE.HemisphereLight;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private useBloom = true;
  private lowGpuMode = false;
  public contextLost = false;
  private readonly canvas: HTMLCanvasElement;
  private skyMesh: THREE.Mesh | null = null;
  private skyTex: THREE.CanvasTexture | null = null;
  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    console.error('WebGL context lost while rendering the game.', {
      memory: this.renderer.info.memory,
      render: this.renderer.info.render,
    });
  };
  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    console.info('WebGL context restored.');
  };
  public fog: THREE.FogExp2;
  public baseFogDensity = 0.015;
  public baseFogColor = new THREE.Color(0x1b2b20);
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private ambientLight: THREE.AmbientLight;
  public playerLantern: THREE.PointLight;
  public shakeAmount = 0;

  constructor(canvas: HTMLCanvasElement, fov = 75, bloom = true) {
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x1b2b20, 0.014);
    this.scene.fog = this.fog;

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 220);

    // Core lighting rig (reconfigured per biome)
    this.hemiLight = new THREE.HemisphereLight(0xa8d8b9, 0x3b2e22, 1.1);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0x505a52, 0.45);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xffe8c2, 1.8);
    this.sunLight.position.set(28, 48, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle warm adventurer lantern attached near player so dark caves/dungeons stay richly readable
    this.playerLantern = new THREE.PointLight(0xffcf8b, 14, 19, 1.5);
    this.scene.add(this.playerLantern);

    // Dedicated viewmodel scene (prevents weapon clipping through walls)
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(62, aspect, 0.03, 12);
    this.vmHemi = new THREE.HemisphereLight(0xfff1d6, 0x3a2e25, 1.7);
    this.vmScene.add(this.vmHemi);
    const vmDir = new THREE.DirectionalLight(0xffe6be, 1.6);
    vmDir.position.set(1.5, 2.5, 2.0);
    this.vmScene.add(vmDir);
    this.vmFlashLight = new THREE.PointLight(0xffaa44, 0, 5);
    this.vmFlashLight.position.set(0.25, -0.1, -0.8);
    this.vmScene.add(this.vmFlashLight);

    this.useBloom = bloom;
    this.setupComposer();
  }

  private setupComposer(): void {
    try {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.42, 0.88);
      composer.addPass(this.bloomPass);
      composer.addPass(new OutputPass());
      this.composer = composer;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  public setBloom(enabled: boolean): void {
    this.useBloom = enabled;
  }

  /** Lower GPU cost for bonus arenas, where enemy rigs and effects are unusually dense. */
  public setLowGpuMode(enabled: boolean): void {
    if (this.lowGpuMode === enabled) return;
    this.lowGpuMode = enabled;
    this.renderer.setPixelRatio(enabled ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = !enabled;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (this.composer) this.composer.setSize(window.innerWidth, window.innerHeight);
    if (this.bloomPass) this.bloomPass.resolution.set(window.innerWidth, window.innerHeight);
  }

  public setFov(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  public applyAtmosphere(atmo: BiomeAtmosphere): void {
    this.baseFogColor.setHex(atmo.fogColor);
    this.baseFogDensity = atmo.fogDensity;
    this.fog.color.copy(this.baseFogColor);
    this.fog.density = atmo.fogDensity;
    this.scene.background = this.baseFogColor.clone();

    this.hemiLight.color.setHex(atmo.hemiSky);
    this.hemiLight.groundColor.setHex(atmo.hemiGround);
    this.hemiLight.intensity = atmo.hemiIntensity;

    this.ambientLight.color.setHex(atmo.ambientColor);
    this.ambientLight.intensity = atmo.ambientIntensity;

    this.sunLight.color.setHex(atmo.sunColor);
    this.sunLight.intensity = atmo.sunIntensity;
    this.sunLight.position.set(...atmo.sunPos);

    this.vmHemi.color.setHex(atmo.hemiSky).lerp(new THREE.Color(0xfff0d8), 0.55);
    this.vmHemi.groundColor.setHex(atmo.hemiGround);

    // Procedural gradient sky dome
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, atmo.skyTop);
      grad.addColorStop(0.52, atmo.skyMid);
      grad.addColorStop(1, atmo.skyBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 256);
    }
    if (this.skyTex) this.skyTex.dispose();
    this.skyTex = new THREE.CanvasTexture(canvas);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    if (!this.skyMesh) {
      const geo = new THREE.SphereGeometry(175, 20, 14);
      const mat = new THREE.MeshBasicMaterial({ map: this.skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
      this.skyMesh = new THREE.Mesh(geo, mat);
      this.scene.add(this.skyMesh);
    } else {
      (this.skyMesh.material as THREE.MeshBasicMaterial).map = this.skyTex;
      (this.skyMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
    }
  }

  public updateSandstorm(strength: number): void {
    const stormColor = new THREE.Color(0xc89552);
    this.fog.color.copy(this.baseFogColor).lerp(stormColor, strength * 0.85);
    this.fog.density = this.baseFogDensity + strength * 0.068;
  }

  public followShadow(targetPos: THREE.Vector3, sunOffset: [number, number, number]): void {
    this.sunLight.target.position.set(targetPos.x, targetPos.y, targetPos.z);
    this.sunLight.position.set(targetPos.x + sunOffset[0], targetPos.y + sunOffset[1], targetPos.z + sunOffset[2]);
    if (this.skyMesh) {
      this.skyMesh.position.copy(this.camera.position);
    }
  }

  public addShake(amount: number): void {
    this.shakeAmount = Math.min(0.45, Math.max(this.shakeAmount, amount));
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = w / h;
    this.vmCamera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  }

  public render(dt: number, showViewmodel: boolean): void {
    if (this.contextLost) return;
    let sx = 0;
    let sy = 0;
    if (this.shakeAmount > 0.001) {
      sx = (Math.random() - 0.5) * this.shakeAmount;
      sy = (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.x += sx;
      this.camera.position.y += sy;
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.4);
    }
    if (this.vmFlashLight.intensity > 0) {
      this.vmFlashLight.intensity = Math.max(0, this.vmFlashLight.intensity - dt * 28);
    }

    if (this.useBloom && !this.lowGpuMode && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (showViewmodel) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.vmScene, this.vmCamera);
      this.renderer.autoClear = true;
    }

    if (sx !== 0 || sy !== 0) {
      this.camera.position.x -= sx;
      this.camera.position.y -= sy;
    }
  }

  public dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.composer?.dispose();
    this.skyTex?.dispose();
    this.renderer.dispose();
  }
}
