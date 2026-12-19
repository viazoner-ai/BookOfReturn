import type { SurfaceType } from './types';

export type SfxKind =
  | 'swing'
  | 'punch'
  | 'slingshot'
  | 'crossbow'
  | 'reload'
  | 'fireball'
  | 'ice'
  | 'lightning'
  | 'acid'
  | 'portal_shot'
  | 'hit'
  | 'crit'
  | 'block'
  | 'hurt'
  | 'pickup'
  | 'page'
  | 'lever'
  | 'door'
  | 'plate'
  | 'crumble'
  | 'crystal'
  | 'totem'
  | 'error'
  | 'portal_open'
  | 'portal_reject'
  | 'portal_enter'
  | 'boss_roar'
  | 'teleport'
  | 'explosion'
  | 'potion'
  | 'jump'
  | 'scream'
  | 'victory'
  | 'bell'
  | 'wind'
  | 'shatter'
  | 'empty_click'
  | 'growl'
  | 'fire_wave'
  | 'siphon'
  | 'black_hole'
  | 'black_hole_collapse';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOscA: OscillatorNode | null = null;
  private ambientOscB: OscillatorNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private volume = 0.65;
  private muted = false;
  private lastStep = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(this.ctx.destination);
        this.createNoiseBuffer();
        this.setupAmbient();
      } catch {
        this.ctx = nullBed();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolume(vol: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
  }

  private setupAmbient(): void {
    if (!this.ctx || !this.master) return;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.035;
    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = 180;

    this.ambientOscA = this.ctx.createOscillator();
    this.ambientOscB = this.ctx.createOscillator();
    this.ambientOscA.type = 'sawtooth';
    this.ambientOscB.type = 'triangle';
    this.ambientOscA.frequency.value = 55;
    this.ambientOscB.frequency.value = 82.4;

    this.ambientOscA.connect(this.ambientFilter);
    this.ambientOscB.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.master);
    this.ambientOscA.start();
    this.ambientOscB.start();
  }

  public setBiomeAmbience(levelIndex: number): void {
    if (!this.ctx || !this.ambientOscA || !this.ambientOscB || !this.ambientFilter) return;
    const notes: [number, number, number][] = [
      [55, 82.4, 170],   // 1 forest
      [46.2, 65.4, 140], // 2 swamp
      [49, 73.4, 150],   // 3 bone forest
      [61.7, 92.5, 220], // 4 desert
      [43.6, 65.4, 160], // 5 fortress
      [38.9, 58.3, 120], // 6 dungeon
      [65.4, 98, 260],   // 7 ice
      [36.7, 51.9, 200], // 8 rift
      [32.7, 49.0, 145], // 9 bonus void labyrinth
    ];
    const [a, b, f] = notes[(levelIndex - 1) % notes.length];
    const t = this.ctx.currentTime;
    this.ambientOscA.frequency.setTargetAtTime(a, t, 0.8);
    this.ambientOscB.frequency.setTargetAtTime(b, t, 0.8);
    this.ambientFilter.frequency.setTargetAtTime(f, t, 0.8);
  }

  public playStep(surface: SurfaceType, sprinting: boolean): void {
    const now = performance.now();
    if (now - this.lastStep < (sprinting ? 260 : 390)) return;
    this.lastStep = now;
    if (!this.ctx || !this.master || this.muted) return;
    const freqMap: Record<SurfaceType, number> = {
      stone: 260,
      grass: 520,
      wood: 190,
      sand: 780,
      ice: 1450,
      poison: 380,
      heal: 620,
      quicksand: 220,
      lava: 150,
    };
    this.noise(0.06, freqMap[surface] * (0.9 + Math.random() * 0.2), 'bandpass', 0.055, 2.2);
  }

  public play(kind: SfxKind, gainScale = 1): void {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const g = Math.min(1.5, Math.max(0.05, gainScale));
    switch (kind) {
      case 'swing':
        this.noise(0.12, 600, 'bandpass', 0.14 * g, 1.4, 220);
        break;
      case 'punch':
        this.tone(140, 48, 0.11, 'triangle', 0.22 * g);
        this.noise(0.07, 450, 'lowpass', 0.14 * g);
        break;
      case 'slingshot':
        this.tone(320, 720, 0.07, 'sine', 0.12 * g);
        this.noise(0.06, 1200, 'bandpass', 0.08 * g);
        break;
      case 'crossbow':
        this.tone(240, 95, 0.09, 'sawtooth', 0.15 * g);
        this.noise(0.05, 1800, 'highpass', 0.1 * g);
        break;
      case 'reload':
        this.tone(380, 520, 0.06, 'square', 0.07 * g);
        setTimeout(() => this.tone(560, 740, 0.06, 'square', 0.07 * g), 120);
        break;
      case 'fireball':
        this.noise(0.28, 520, 'lowpass', 0.24 * g, 1, 140);
        this.tone(190, 70, 0.24, 'sawtooth', 0.13 * g);
        break;
      case 'ice':
        this.tone(1280, 620, 0.2, 'triangle', 0.14 * g);
        this.tone(1760, 980, 0.16, 'sine', 0.1 * g);
        this.noise(0.14, 2800, 'highpass', 0.09 * g);
        break;
      case 'lightning':
        this.noise(0.18, 2200, 'bandpass', 0.2 * g, 0.8, 500);
        this.tone(920, 180, 0.15, 'sawtooth', 0.14 * g);
        break;
      case 'acid':
        this.noise(0.26, 1900, 'bandpass', 0.16 * g, 3.0, 900);
        this.tone(280, 410, 0.14, 'sine', 0.08 * g);
        break;
      case 'portal_shot':
        this.tone(160, 640, 0.3, 'sawtooth', 0.16 * g);
        this.tone(480, 110, 0.35, 'sine', 0.18 * g);
        this.noise(0.25, 900, 'bandpass', 0.14 * g);
        break;
      case 'hit':
        this.tone(210, 85, 0.08, 'triangle', 0.16 * g);
        break;
      case 'crit':
        this.tone(660, 1180, 0.11, 'triangle', 0.18 * g);
        this.tone(260, 90, 0.1, 'sawtooth', 0.12 * g);
        break;
      case 'block':
        this.tone(540, 280, 0.14, 'square', 0.14 * g);
        this.noise(0.08, 1600, 'bandpass', 0.12 * g);
        break;
      case 'hurt':
        this.tone(165, 62, 0.18, 'sawtooth', 0.22 * g);
        this.noise(0.1, 360, 'lowpass', 0.14 * g);
        break;
      case 'pickup':
        this.tone(523, 659, 0.09, 'triangle', 0.14 * g);
        setTimeout(() => this.tone(659, 784, 0.12, 'triangle', 0.14 * g), 70);
        break;
      case 'page':
        [392, 494, 587, 784].forEach((f, i) => {
          setTimeout(() => this.tone(f, f * 1.02, 0.34, 'triangle', 0.15 * g), i * 85);
        });
        break;
      case 'lever':
        this.tone(180, 95, 0.1, 'square', 0.16 * g);
        setTimeout(() => this.tone(290, 420, 0.14, 'triangle', 0.14 * g), 90);
        break;
      case 'door':
        this.noise(0.55, 190, 'lowpass', 0.22 * g, 1, 90);
        this.tone(72, 48, 0.5, 'sawtooth', 0.12 * g);
        break;
      case 'plate':
        this.tone(120, 75, 0.15, 'triangle', 0.18 * g);
        break;
      case 'crumble':
        this.noise(0.45, 420, 'lowpass', 0.28 * g, 0.9, 100);
        this.tone(95, 38, 0.32, 'sawtooth', 0.18 * g);
        break;
      case 'crystal':
        this.tone(880, 1320, 0.38, 'sine', 0.18 * g);
        this.tone(1320, 1760, 0.28, 'triangle', 0.1 * g);
        break;
      case 'totem':
        this.tone(220, 68, 0.24, 'sawtooth', 0.2 * g);
        this.noise(0.22, 650, 'bandpass', 0.18 * g);
        break;
      case 'bell':
        this.tone(293.6, 290, 0.9, 'sine', 0.24 * g);
        this.tone(587.3, 580, 0.65, 'triangle', 0.14 * g);
        this.tone(880, 870, 0.4, 'sine', 0.09 * g);
        break;
      case 'error':
        this.tone(190, 130, 0.22, 'sawtooth', 0.16 * g);
        setTimeout(() => this.tone(140, 95, 0.22, 'sawtooth', 0.16 * g), 120);
        break;
      case 'portal_open':
        [220, 330, 440, 554].forEach((f, i) => {
          setTimeout(() => this.tone(f, f * 1.15, 0.55, 'sine', 0.13 * g), i * 90);
        });
        break;
      case 'portal_reject':
        this.tone(160, 52, 0.4, 'sawtooth', 0.26 * g);
        this.noise(0.32, 420, 'bandpass', 0.2 * g);
        break;
      case 'portal_enter':
        this.tone(220, 880, 0.55, 'sine', 0.2 * g);
        this.tone(330, 1320, 0.55, 'triangle', 0.12 * g);
        break;
      case 'boss_roar':
        this.tone(110, 42, 0.75, 'sawtooth', 0.26 * g);
        this.noise(0.65, 320, 'lowpass', 0.22 * g, 1.2, 110);
        break;
      case 'teleport':
        this.tone(680, 160, 0.2, 'sine', 0.15 * g);
        this.noise(0.14, 1500, 'bandpass', 0.1 * g);
        break;
      case 'explosion':
        this.noise(0.42, 340, 'lowpass', 0.3 * g, 0.8, 70);
        this.tone(120, 32, 0.36, 'sawtooth', 0.22 * g);
        break;
      case 'potion':
        this.tone(420, 760, 0.18, 'sine', 0.14 * g);
        break;
      case 'jump':
        this.tone(150, 290, 0.1, 'sine', 0.08 * g);
        break;
      case 'scream':
        this.tone(940, 1420, 0.38, 'sawtooth', 0.15 * g);
        this.noise(0.35, 1900, 'bandpass', 0.12 * g, 4);
        break;
      case 'victory':
        [261.6, 329.6, 392, 523.2, 659.2].forEach((f, i) => {
          setTimeout(() => this.tone(f, f, 0.65, 'triangle', 0.16 * g), i * 130);
        });
        break;
      case 'wind':
        this.noise(0.55, 420, 'bandpass', 0.24 * g, 2.2, 1350);
        this.tone(190, 480, 0.42, 'sine', 0.11 * g);
        break;
      case 'shatter':
        this.noise(0.18, 3200, 'highpass', 0.16 * g);
        this.tone(1950, 820, 0.14, 'triangle', 0.14 * g);
        this.tone(2400, 1250, 0.1, 'sine', 0.1 * g);
        break;
      case 'empty_click':
        this.tone(420, 210, 0.045, 'square', 0.09 * g);
        break;
      case 'growl':
        this.tone(135 + Math.random() * 45, 72, 0.26, 'sawtooth', 0.09 * g);
        this.noise(0.2, 340, 'bandpass', 0.07 * g, 1.8, 180);
        break;
      case 'fire_wave':
        this.noise(0.55, 780, 'lowpass', 0.32 * g, 0.9, 130);
        this.noise(0.38, 1400, 'bandpass', 0.14 * g, 1.6, 360);
        this.tone(155, 44, 0.42, 'sawtooth', 0.2 * g);
        this.tone(240, 95, 0.28, 'triangle', 0.14 * g);
        break;
      case 'siphon':
        this.tone(240, 520, 0.19, 'sine', 0.14 * g);
        this.tone(130, 72, 0.22, 'sawtooth', 0.11 * g);
        this.noise(0.16, 950, 'bandpass', 0.1 * g, 2.8, 380);
        break;
      case 'black_hole':
        this.tone(140, 38, 0.95, 'sawtooth', 0.2 * g);
        this.tone(72, 118, 0.9, 'sine', 0.24 * g);
        this.noise(0.85, 220, 'bandpass', 0.22 * g, 1.6, 980);
        break;
      case 'black_hole_collapse':
        this.tone(95, 620, 0.22, 'sine', 0.22 * g);
        this.tone(210, 28, 0.55, 'sawtooth', 0.28 * g);
        this.noise(0.45, 1600, 'lowpass', 0.28 * g, 1.1, 80);
        break;
    }
  }

  private tone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private noise(
    duration: number,
    freq: number,
    filterType: BiquadFilterType,
    volume: number,
    q = 1.0,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t);
    if (endFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + duration + 0.02);
  }
}

function nullBed(): null {
  return null;
}
