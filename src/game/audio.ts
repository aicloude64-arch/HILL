import { AudioSettings, VehicleId } from './types';

const ENGINE_PROFILE: Record<VehicleId, { pitch: number; filter: number; vol: number }> = {
  jeep: { pitch: 1.0, filter: 1.0, vol: 1.0 },
  cycle: { pitch: 1.15, filter: 0.6, vol: 0.32 },
  moto: { pitch: 1.34, filter: 1.18, vol: 0.95 },
  thar: { pitch: 0.94, filter: 0.94, vol: 1.02 },
  buggy: { pitch: 1.22, filter: 1.15, vol: 0.98 },
  bus: { pitch: 0.72, filter: 0.75, vol: 0.95 },
  monster: { pitch: 0.82, filter: 0.88, vol: 1.08 },
  bugatti: { pitch: 1.48, filter: 1.42, vol: 0.98 },
  tank: { pitch: 0.64, filter: 0.68, vol: 1.05 },
  f1: { pitch: 2.05, filter: 1.85, vol: 0.92 },
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private muted = false;
  private settings: AudioSettings = {
    engineVolume: 0.8,
    suspensionVolume: 0.8,
    coinVolume: 0.85,
    musicVolume: 0.55,
  };
  private vehicleId: VehicleId = 'jeep';
  private engineRunning = false;
  private lastCoinTime = 0;
  private lastSqueakTime = 0;
  private coinStreak = 0;

  public setVehicleProfile(vehicleId: VehicleId): void {
    this.vehicleId = vehicleId;
    if (this.engineOsc && this.engineSubOsc) {
      this.engineOsc.type = vehicleId === 'cycle' ? 'triangle' : 'sawtooth';
      this.engineSubOsc.type = vehicleId === 'f1' ? 'sawtooth' : 'triangle';
    }
  }

  // Procedural Synth Music Sequencer
  private musicTimerId: number | null = null;
  private musicStep = 0;
  private musicActive = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.03);
    }
    if (muted) {
      this.stopEngine();
      this.stopMusic();
    }
  }

  public setAudioSettings(settings: AudioSettings): void {
    this.settings = {
      engineVolume: Math.max(0, Math.min(1, settings.engineVolume)),
      suspensionVolume: Math.max(0, Math.min(1, settings.suspensionVolume)),
      coinVolume: Math.max(0, Math.min(1, settings.coinVolume)),
      musicVolume: Math.max(0, Math.min(1, settings.musicVolume)),
    };
    if (this.engineGain && this.ctx && this.engineRunning && this.settings.engineVolume <= 0.01) {
      this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
    }
    if (this.settings.musicVolume <= 0.01 && this.musicActive) {
      this.stopMusic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public startMusic(): void {
    if (this.muted || this.settings.musicVolume <= 0.01 || this.musicActive) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.musicActive = true;
    const stepMs = 215; // ~139 BPM eighth-note drive
    this.musicTimerId = window.setInterval(() => {
      if (!this.musicActive || this.muted || this.settings.musicVolume <= 0.01) return;
      this.scheduleMusicStep(this.musicStep);
      this.musicStep = (this.musicStep + 1) % 16;
    }, stepMs);
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  public playMusicPreview(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.settings.musicVolume <= 0.01) return;
    const vol = Math.max(0.02, 0.12 * this.settings.musicVolume);
    const notes = [146.83, 220, 293.66, 349.23];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'triangle';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  private scheduleMusicStep(step: number): void {
    if (!this.ctx || !this.masterGain || this.muted || this.settings.musicVolume <= 0.01) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.02;
    const vol = this.settings.musicVolume;

    // Driving D-minor pentatonic bassline (D2 / F2 / G2 / A2 / C3)
    const bassPattern = [
      73.42, 0, 73.42, 110.0,
      87.31, 0, 98.0, 0,
      73.42, 0, 73.42, 130.81,
      98.0, 0, 110.0, 87.31,
    ];
    const bassFreq = bassPattern[step];
    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.17);
      const peak = Math.max(0.001, 0.095 * vol);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    // Crisp melody arpeggio pluck on offbeats
    const leadPattern = [
      293.66, 0, 349.23, 0,
      440.0, 0, 392.0, 0,
      293.66, 0, 523.25, 0,
      440.0, 392.0, 349.23, 0,
    ];
    const leadFreq = leadPattern[step];
    if (leadFreq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(leadFreq, now);
      const peak = Math.max(0.001, 0.055 * vol);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    // Subtle kick thump on beats 0, 4, 8, 12
    if (step % 4 === 0) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(118, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      const peak = Math.max(0.001, 0.11 * vol);
      kGain.gain.setValueAtTime(peak, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      kick.connect(kGain);
      kGain.connect(this.masterGain);
      kick.start(now);
      kick.stop(now + 0.13);
    }
  }

  public startEngine(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.engineRunning) return;

    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = this.vehicleId === 'cycle' ? 'triangle' : 'sawtooth';
    osc.frequency.value = 54 * ENGINE_PROFILE[this.vehicleId].pitch;

    subOsc.type = this.vehicleId === 'f1' ? 'sawtooth' : 'triangle';
    subOsc.frequency.value = 27 * ENGINE_PROFILE[this.vehicleId].pitch;

    filter.type = 'lowpass';
    filter.frequency.value = 210 * ENGINE_PROFILE[this.vehicleId].filter;
    filter.Q.value = this.vehicleId === 'f1' ? 3.2 : 2.4;

    gain.gain.value = 0.001;

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start();
    subOsc.start();

    this.engineOsc = osc;
    this.engineSubOsc = subOsc;
    this.engineFilter = filter;
    this.engineGain = gain;
    this.engineRunning = true;
  }

  public updateEngine(rpmRatio: number, throttleHeld: boolean, hasFuel: boolean, nitroActive = false): void {
    if (
      this.muted ||
      !this.engineRunning ||
      !this.ctx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineFilter ||
      !this.engineGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!hasFuel || this.settings.engineVolume <= 0.01) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      return;
    }

    const profile = ENGINE_PROFILE[this.vehicleId];
    const clampedRpm = Math.max(0, Math.min(1.4, rpmRatio));
    const nitroPitch = nitroActive ? 34 : 0;
    const nitroFilter = nitroActive ? 320 : 0;
    const nitroVol = nitroActive ? 0.035 : 0;
    const baseFreq = (46 + clampedRpm * 86 + (throttleHeld ? 14 : 0) + nitroPitch) * profile.pitch;
    const filterFreq = (180 + clampedRpm * 420 + (throttleHeld ? 160 : 0) + nitroFilter) * profile.filter;
    const vol =
      (0.055 + clampedRpm * 0.055 + (throttleHeld ? 0.03 : 0) + nitroVol) *
      this.settings.engineVolume *
      profile.vol;

    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, now, 0.06);
    this.engineGain.gain.setTargetAtTime(Math.max(0.0001, vol), now, 0.05);
  }

  public playEnginePreview(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.settings.engineVolume <= 0.01) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(56, now);
    osc.frequency.exponentialRampToValueAtTime(128, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.42);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(28, now);
    subOsc.frequency.exponentialRampToValueAtTime(64, now + 0.18);
    subOsc.frequency.exponentialRampToValueAtTime(31, now + 0.42);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.42);

    const peak = Math.max(0.001, 0.14 * this.settings.engineVolume);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + 0.45);
    subOsc.stop(now + 0.45);
  }

  public stopEngine(): void {
    if (!this.engineRunning) return;
    try {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
      }
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.engineOsc?.disconnect();
      this.engineSubOsc?.disconnect();
      this.engineFilter?.disconnect();
      this.engineGain?.disconnect();
    } catch {
      // Ignore already stopped oscillators
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.engineRunning = false;
  }

  public playCoin(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.settings.coinVolume <= 0.01) return;

    const now = ctx.currentTime;
    if (now - this.lastCoinTime < 0.45) {
      this.coinStreak = Math.min(8, this.coinStreak + 1);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinTime = now;

    const semitoneBoost = Math.pow(2, this.coinStreak / 14);
    const f1 = 784 * semitoneBoost;
    const f2 = 1174.66 * semitoneBoost;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.setValueAtTime(f2, now + 0.055);

    const peak = Math.max(0.001, 0.2 * this.settings.coinVolume);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playFuel(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const notes = [330, 440, 587.33];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playPowerup(kind: 'magnet' | 'shield'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = kind === 'magnet' ? [440, 554.37, 659.25, 880] : [392, 523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  public playShieldBreak(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.24);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playSpring(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.22);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playStunt(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playLand(intensity: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.settings.suspensionVolume <= 0.01) return;

    const now = ctx.currentTime;
    const clamped = Math.max(0.2, Math.min(1, intensity));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115 * (0.85 + clamped * 0.3), now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);

    const peak = Math.max(0.001, 0.26 * clamped * this.settings.suspensionVolume);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playSuspensionSqueak(intensity = 0.65, forcePreview = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.settings.suspensionVolume <= 0.01) return;

    const now = ctx.currentTime;
    if (!forcePreview && now - this.lastSqueakTime < 0.18) return;
    this.lastSqueakTime = now;

    const clamped = Math.max(0.2, Math.min(1, intensity));
    const pitchBase = 920 + Math.random() * 260;

    const osc = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchBase, now);
    osc.frequency.exponentialRampToValueAtTime(pitchBase * 1.38, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(pitchBase * 0.86, now + 0.13);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(34, now);
    modGain.gain.setValueAtTime(42, now);
    mod.connect(modGain);
    modGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350, now);
    filter.Q.setValueAtTime(3.2, now);

    const peak = Math.max(0.001, 0.16 * clamped * this.settings.suspensionVolume);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    mod.start(now);
    osc.start(now);
    mod.stop(now + 0.15);
    osc.stop(now + 0.15);
  }

  public playLift(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playNitroIgnite(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.settings.engineVolume <= 0.01) return;

    const now = ctx.currentTime;
    const volScale = Math.max(0.15, this.settings.engineVolume);

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.55);

    const oscFilter = ctx.createBiquadFilter();
    oscFilter.type = 'lowpass';
    oscFilter.frequency.setValueAtTime(1400, now);

    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.16 * volScale, now + 0.05);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);

    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.58);

    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.55));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(520, now);
    noiseFilter.frequency.exponentialRampToValueAtTime(1600, now + 0.2);
    noiseFilter.Q.value = 1.4;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22 * volScale, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(now);
  }

  public playCrash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.38);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.42);

    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 650;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.3, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }
}
