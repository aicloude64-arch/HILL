import { SoundEngine } from './audio';
import { DEFAULT_CUSTOMIZATIONS, STAGES, VEHICLES } from './catalog';
import {
  GHOST_SAMPLE_INTERVAL,
  loadGhost,
  saveGhostIfBest,
  sampleGhostAtTime,
} from './ghost';
import { triggerHaptic } from './haptics';
import { ParticleSystem } from './particles';
import { PickupItem, TerrainObstacle, TerrainProp, TerrainSystem } from './terrain';
import {
  CrashReason,
  GameState,
  GhostRecording,
  GhostSample,
  HudSnapshot,
  RunSummary,
  StageId,
  StageSpec,
  UpgradeLevels,
  VehicleCustomization,
  VehicleId,
  VehicleSpec,
} from './types';

interface WheelSim {
  contact: boolean;
  compression: number;
  spinAngle: number;
  worldX: number;
  worldY: number;
  skidIntensity: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHex(hexA);
  const [r2, g2, b2] = parseHex(hexB);
  return `rgb(${lerpChannel(r1, r2, clamped)}, ${lerpChannel(g1, g2, clamped)}, ${lerpChannel(b1, b2, clamped)})`;
}

export class HillClimbEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private terrain: TerrainSystem;
  private particles: ParticleSystem;

  private state: GameState = 'TITLE_MENU';
  private stageId: StageId = 'countryside';
  private vehicleId: VehicleId = 'jeep';
  private stage: StageSpec = STAGES.countryside;
  private vehicle: VehicleSpec = VEHICLES.jeep;
  private upgrades: UpgradeLevels = { engine: 1, suspension: 1, tires: 1, fuel: 1 };
  private customization: VehicleCustomization = { ...DEFAULT_CUSTOMIZATIONS.jeep };
  private bestDistance = 0;
  private totalBankCoins = 0;
  private hapticsEnabled = true;
  private ghostEnabled = true;

  // Physics state (world meters, +Y up)
  private x = 4;
  private y = 1.2;
  private vx = 0;
  private vy = 0;
  private angle = 0;
  private angVel = 0;
  private wheels: [WheelSim, WheelSim] = [
    { contact: false, compression: 0, spinAngle: 0, worldX: 0, worldY: 0, skidIntensity: 0 },
    { contact: false, compression: 0, spinAngle: 0, worldX: 0, worldY: 0, skidIntensity: 0 },
  ];

  // Run counters
  private runTime = 0;
  private fuel = 100;
  private maxFuel = 100;
  private maxDistance = 0;
  private pickupCoins = 0;
  private stuntCoins = 0;
  private milestoneCoins = 0;
  private flipsCount = 0;
  private backflipsCount = 0;
  private maxAirSeconds = 0;
  private totalAirSeconds = 0;
  private totalAirDistance = 0;
  private wheeliesCount = 0;
  private fuelCansCount = 0;
  private nextMilestone = 200;

  // Stunt & Combo Multiplier tracking
  private airTime = 0;
  private airAngleAccum = 0;
  private wheelieTime = 0;
  private wheelieTickTimer = 0;
  private comboStep = 0; // 0 => x1, 1 => x2, 2 => x3
  private comboTimer = 0;
  private readonly comboDuration = 4.2;
  private maxComboReached = 1;

  // Power-ups & Obstacles
  private magnetTimer = 0;
  private readonly magnetMaxDuration = 9.0;
  private hasShield = false;
  private shieldGraceTimer = 0;
  private inMud = false;

  // Ghost recording & playback
  private activeGhost: GhostRecording | null = null;
  private ghostSamples: GhostSample[] = [];
  private ghostSampleTimer = 0;
  private ghostDeltaMeters: number | null = null;

  // Crash / end state timers
  private crashed = false;
  private crashReason: CrashReason = 'NECK_FLIP';
  private endDelayTimer = 0;
  private outOfFuelStoppedTimer = 0;
  private hitstopTimer = 0;

  // Camera
  private camX = 4;
  private camY = 2;
  private camZoom = 1;
  private shakeMag = 0;

  // Inputs
  private gasHeld = false;
  private brakeHeld = false;
  private liftHeld = false;
  private liftQueued = false;
  private liftCooldown = 0;
  private readonly liftMaxCooldown = 2.0;
  private nitroHeld = false;
  private nitroQueued = false;
  private nitroActiveTimer = 0;
  private nitroCooldownTimer = 0;
  private nitroPendingCooldown = false;
  private readonly nitroDuration = 2.4;
  private readonly nitroMaxCooldown = 5.5;
  private nitroFlameTimer = 0;

  // Loop
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private physicsAccumulator = 0;
  private hudEmitTimer = 0;
  private exhaustTimer = 0;
  private clockTime = 0;

  // Starfield & dynamic weather particle pool
  private stars: Array<{ x: number; y: number; r: number; twinkle: number }> = [];
  private weatherParticles: Array<{
    nx: number;
    ny: number;
    depth: number;
    size: number;
    speed: number;
    phase: number;
    alpha: number;
  }> = [];
  private lastCamXWeather = 4;

  constructor(canvas: HTMLCanvasElement, sound: SoundEngine, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.sound = sound;
    this.callbacks = callbacks;

    this.terrain = new TerrainSystem(this.stageId);
    this.particles = new ParticleSystem();

    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: (((Math.sin(i * 91.7) * 43758.5) % 1) + 1) % 1,
        y: ((((Math.cos(i * 47.3) * 29183.1) % 1) + 1) % 1) * 0.68,
        r: 0.7 + (i % 3) * 0.55,
        twinkle: i * 0.7,
      });
    }

    for (let i = 0; i < 110; i++) {
      const h1 = (((Math.sin(i * 127.1 + 31.7) * 43758.5) % 1) + 1) % 1;
      const h2 = (((Math.cos(i * 269.5 + 183.3) * 29183.1) % 1) + 1) % 1;
      const h3 = (((Math.sin(i * 419.2 + 71.1) * 19283.7) % 1) + 1) % 1;
      this.weatherParticles.push({
        nx: h1,
        ny: h2,
        depth: 0.35 + h3 * 0.65,
        size: 0.4 + ((i * 17) % 10) * 0.08,
        speed: 0.78 + h3 * 0.52,
        phase: h1 * Math.PI * 2 + i * 0.37,
        alpha: 0.35 + h3 * 0.5,
      });
    }

    this.resetWorld();
  }

  public configure(params: {
    stageId: StageId;
    vehicleId: VehicleId;
    upgrades: UpgradeLevels;
    customization?: VehicleCustomization;
    bestDistance: number;
    totalCoins: number;
    hapticsEnabled?: boolean;
    ghostEnabled?: boolean;
  }): void {
    const stageChanged = this.stageId !== params.stageId;
    this.stageId = params.stageId;
    this.vehicleId = params.vehicleId;
    this.upgrades = { ...params.upgrades };
    this.customization = params.customization
      ? { ...params.customization }
      : { ...DEFAULT_CUSTOMIZATIONS[this.vehicleId] };
    this.bestDistance = params.bestDistance;
    this.totalBankCoins = params.totalCoins;
    if (params.hapticsEnabled !== undefined) this.hapticsEnabled = params.hapticsEnabled;
    if (params.ghostEnabled !== undefined) this.ghostEnabled = params.ghostEnabled;

    this.stage = STAGES[this.stageId];
    this.vehicle = VEHICLES[this.vehicleId];
    this.sound.setVehicleProfile(this.vehicleId);

    if (stageChanged || this.state === 'TITLE_MENU') {
      this.terrain.reset(this.stageId);
      this.activeGhost = loadGhost(this.stageId);
      if (this.state === 'TITLE_MENU') {
        this.resetWorld();
      }
    }
  }

  public reloadGhost(): void {
    this.activeGhost = loadGhost(this.stageId);
  }

  public setInputs(gas: boolean, brake: boolean): void {
    this.gasHeld = gas;
    this.brakeHeld = brake;
  }

  public setLiftHeld(held: boolean): void {
    if (held && !this.liftHeld) {
      this.liftQueued = true;
    }
    this.liftHeld = held;
  }

  public triggerLift(): void {
    this.liftQueued = true;
  }

  public setNitroHeld(held: boolean): void {
    if (held && !this.nitroHeld) {
      this.nitroQueued = true;
    }
    this.nitroHeld = held;
  }

  public triggerNitro(): void {
    this.nitroQueued = true;
  }

  public startRun(): void {
    this.state = 'PLAYING';
    this.activeGhost = loadGhost(this.stageId);
    this.resetWorld();
    this.sound.unlock();
    this.sound.startEngine();
    this.sound.startMusic();
    this.emitHud();
  }

  public setState(nextState: GameState): void {
    this.state = nextState;
    if (nextState === 'PLAYING') {
      this.sound.unlock();
      this.sound.startEngine();
      this.sound.startMusic();
    } else {
      this.sound.stopEngine();
      this.sound.stopMusic();
    }
    if (nextState === 'TITLE_MENU') {
      this.gasHeld = false;
      this.brakeHeld = false;
      this.liftHeld = false;
      this.liftQueued = false;
      this.nitroHeld = false;
      this.nitroQueued = false;
      this.resetWorld();
    }
  }

  public getState(): GameState {
    return this.state;
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.render();

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.sound.stopEngine();
    this.sound.stopMusic();
  }

  public resize(width: number, height: number, dpr: number): void {
    const targetW = Math.max(1, Math.floor(width * dpr));
    const targetH = Math.max(1, Math.floor(height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private resetWorld(): void {
    this.terrain.reset(this.stageId);
    this.particles.clear();

    this.x = 4;
    const h0 = this.terrain.getHeight(this.x);
    this.y = h0 + this.vehicle.wheelRadius + this.vehicle.suspensionRest * 0.78;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.angVel = 0;

    this.maxFuel = this.vehicle.fuelCapacity * (1 + (this.upgrades.fuel - 1) * 0.14);
    this.fuel = this.maxFuel;

    this.runTime = 0;
    this.maxDistance = 0;
    this.pickupCoins = 0;
    this.stuntCoins = 0;
    this.milestoneCoins = 0;
    this.flipsCount = 0;
    this.backflipsCount = 0;
    this.maxAirSeconds = 0;
    this.totalAirSeconds = 0;
    this.totalAirDistance = 0;
    this.wheeliesCount = 0;
    this.fuelCansCount = 0;
    this.nextMilestone = 200;

    this.airTime = 0;
    this.airAngleAccum = 0;
    this.wheelieTime = 0;
    this.wheelieTickTimer = 0;
    this.comboStep = 0;
    this.comboTimer = 0;
    this.maxComboReached = 1;

    this.magnetTimer = 0;
    this.hasShield = false;
    this.shieldGraceTimer = 0;
    this.inMud = false;

    this.ghostSamples = [{ x: this.x, y: this.y, a: this.angle }];
    this.ghostSampleTimer = 0;
    this.ghostDeltaMeters = null;

    this.crashed = false;
    this.endDelayTimer = 0;
    this.outOfFuelStoppedTimer = 0;
    this.hitstopTimer = 0;
    this.liftCooldown = 0;
    this.liftQueued = false;
    this.nitroActiveTimer = 0;
    this.nitroCooldownTimer = 0;
    this.nitroQueued = false;
    this.nitroPendingCooldown = false;
    this.nitroFlameTimer = 0;

    this.camX = this.x + 5;
    this.camY = this.y + 1.2;
    this.lastCamXWeather = this.camX;
    this.camZoom = 1;
    this.shakeMag = 0;
    this.physicsAccumulator = 0;
    this.hudEmitTimer = 0;

    this.syncWheelPositions();
  }

  private getLightingState(): {
    nightFactor: number;
    sunsetFactor: number;
    headlightPower: number;
    label: string;
  } {
    if (this.stage.id === 'moon') {
      return { nightFactor: 1, sunsetFactor: 0, headlightPower: 0.9, label: 'Lunar Night' };
    }
    if (this.state === 'TITLE_MENU') {
      return { nightFactor: 0, sunsetFactor: 0, headlightPower: 0, label: 'Day' };
    }
    const cycleDist = Math.max(0, this.x - 4) % 440;
    const p = cycleDist / 440;
    // Day: 0..0.40 -> Sunset: 0.40..0.56 -> Night: 0.56..0.84 -> Dawn: 0.84..1.0
    let night = 0;
    let sunset = 0;
    let label = 'Day';

    if (p < 0.4) {
      night = 0;
      sunset = 0;
      label = 'Day';
    } else if (p < 0.56) {
      const t = (p - 0.4) / 0.16;
      sunset = Math.sin(t * Math.PI);
      night = t;
      label = 'Sunset';
    } else if (p < 0.84) {
      night = 1;
      sunset = 0;
      label = 'Night';
    } else {
      const t = (p - 0.84) / 0.16;
      sunset = Math.sin(t * Math.PI) * 0.7;
      night = 1 - t;
      label = 'Dawn';
    }

    const headlightPower = Math.max(0, Math.min(1, night * 1.15 + sunset * 0.35));
    return { nightFactor: night, sunsetFactor: sunset, headlightPower, label };
  }

  private bumpCombo(): number {
    this.comboStep = Math.min(2, this.comboStep + 1);
    this.comboTimer = this.comboDuration;
    const mult = this.comboStep + 1;
    if (mult > this.maxComboReached) {
      this.maxComboReached = mult;
    }
    return mult;
  }

  private getActiveComboMultiplier(): number {
    return this.comboTimer > 0 ? this.comboStep + 1 : 1;
  }

  private update(dt: number): void {
    this.clockTime += dt;

    if (this.state === 'PAUSED' || this.state === 'GAME_OVER') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.shakeMag = Math.max(0, this.shakeMag - dt * 1.4);
      return;
    }

    this.terrain.tickObstacles(dt);

    const fixedStep = 1 / 120;
    this.physicsAccumulator += dt;
    let steps = 0;
    while (this.physicsAccumulator >= fixedStep && steps < 8) {
      this.stepPhysics(fixedStep);
      this.physicsAccumulator -= fixedStep;
      steps++;
    }

    this.particles.update(dt, this.stage.gravity);
    this.shakeMag = Math.max(0, this.shakeMag - dt * 2.2);

    const nitroCamExtra = this.nitroActiveTimer > 0 ? 2.2 : 0;
    const lookAhead =
      this.state === 'TITLE_MENU'
        ? 3.5
        : Math.max(2.5, Math.min(11.5, this.vx * 0.36 + 3.2 + nitroCamExtra));
    const targetCamX = this.x + lookAhead;
    const terrainUnder = this.terrain.getHeight(this.x);
    const heightAboveGround = Math.max(0, this.y - terrainUnder);
    const targetCamY = this.y * 0.68 + terrainUnder * 0.32 + 1.15;

    const camLerp = 1 - Math.exp(-7.5 * dt);
    this.camX += (targetCamX - this.camX) * camLerp;
    this.camY += (targetCamY - this.camY) * camLerp;

    const speedRatio = Math.min(1, Math.hypot(this.vx, this.vy) / 28);
    const airZoomOut = Math.min(0.18, heightAboveGround * 0.025);
    const targetZoom = Math.max(0.76, 1 - speedRatio * 0.11 - airZoomOut);
    this.camZoom += (targetZoom - this.camZoom) * (1 - Math.exp(-3.5 * dt));

    this.updateWeather(dt);

    if (this.state === 'PLAYING') {
      this.runTime += dt;
      this.ghostSampleTimer += dt;
      if (this.ghostSampleTimer >= GHOST_SAMPLE_INTERVAL && this.ghostSamples.length < 900) {
        this.ghostSampleTimer -= GHOST_SAMPLE_INTERVAL;
        this.ghostSamples.push({
          x: Number(this.x.toFixed(2)),
          y: Number(this.y.toFixed(2)),
          a: Number(this.angle.toFixed(3)),
        });
      }

      if (this.ghostEnabled && this.activeGhost) {
        const gSample = sampleGhostAtTime(this.activeGhost, this.runTime);
        this.ghostDeltaMeters = gSample ? Math.round(this.x - gSample.x) : null;
      } else {
        this.ghostDeltaMeters = null;
      }

      const nitroBurning = this.nitroActiveTimer > 0 && this.fuel > 0 && !this.crashed;
      const rpm = Math.min(
        1.35,
        Math.abs(this.vx) / this.vehicle.maxSpeed + (this.gasHeld || nitroBurning ? 0.24 : 0)
      );
      this.sound.updateEngine(
        rpm,
        this.gasHeld || this.brakeHeld || nitroBurning,
        this.fuel > 0 && !this.crashed,
        nitroBurning
      );

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.05) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
    }
  }

  private stepPhysics(dt: number): void {
    const isDemo = this.state === 'TITLE_MENU';

    let gas = this.gasHeld;
    let brake = this.brakeHeld;
    if (isDemo) {
      const targetSpeed = 10.5;
      const bothAir = !this.wheels[0].contact && !this.wheels[1].contact;
      if (bothAir) {
        gas = this.angle < -0.1;
        brake = this.angle > 0.12;
      } else {
        gas = this.vx < targetSpeed;
        brake = this.vx > targetSpeed + 4;
      }
      if (this.crashed || this.x > 400) {
        this.resetWorld();
        return;
      }
    }

    if (this.crashed) {
      this.vy -= this.stage.gravity * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.angle += this.angVel * dt;
      this.vx *= Math.pow(0.25, dt);
      this.angVel *= Math.pow(0.18, dt);

      const floorY = this.terrain.getHeight(this.x) + 0.4;
      if (this.y < floorY) {
        this.y = floorY;
        this.vy = Math.abs(this.vy) * 0.25;
      }

      this.syncWheelPositions();
      this.endDelayTimer += dt;
      if (this.endDelayTimer >= 0.62 && this.state === 'PLAYING') {
        this.finishRun(this.crashReason);
      }
      return;
    }

    if (!isDemo) {
      const efficiency = 1 - (this.upgrades.fuel - 1) * 0.065;
      const throttleDrain = gas || brake ? 1.38 : 0.72;
      this.fuel = Math.max(0, this.fuel - this.vehicle.fuelDrainRate * throttleDrain * efficiency * dt);

      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer === 0) {
          this.comboStep = 0;
        }
      }
      if (this.magnetTimer > 0) {
        this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      }
      if (this.shieldGraceTimer > 0) {
        this.shieldGraceTimer = Math.max(0, this.shieldGraceTimer - dt);
      }
    }

    const hasFuel = isDemo || this.fuel > 0;

    // Hydraulic Lift jump impulse
    if (!isDemo) {
      this.liftCooldown = Math.max(0, this.liftCooldown - dt);
      if (this.liftQueued) {
        this.liftQueued = false;
        if (this.liftCooldown <= 0 && hasFuel) {
          this.liftCooldown = this.liftMaxCooldown;
          this.fuel = Math.max(0, this.fuel - 2.0);
          const grounded = this.wheels[0].contact || this.wheels[1].contact;
          const gScale = Math.sqrt(this.stage.gravity / 12.6);
          const liftImpulse = (grounded ? 9.6 : 7.2) * gScale;
          this.vy = Math.max(this.vy + liftImpulse * 0.7, liftImpulse);
          this.vx += 1.8;
          this.angVel *= 0.65;
          this.shakeMag = Math.max(this.shakeMag, 0.2);
          this.sound.playLift();
          triggerHaptic(this.hapticsEnabled, 'land');
          this.particles.emitBurst(this.x - 0.8, this.y - 0.4, 8, '#38BDF8', 2.0, 5.5, 0.06, 0.13, 0.4);
          this.particles.emitBurst(this.x + 0.8, this.y - 0.4, 8, '#FACC15', 2.0, 5.5, 0.06, 0.13, 0.4);
          this.particles.addCallout('LIFT!', this.x, this.y + 1.9, '#38BDF8');
          this.emitHud();
        }
      }
    }

    // Nitro Boost
    let nitroActive = false;
    if (!isDemo) {
      if (this.nitroQueued) {
        this.nitroQueued = false;
        if (this.nitroActiveTimer <= 0 && this.nitroCooldownTimer <= 0 && hasFuel) {
          this.nitroActiveTimer = this.nitroDuration;
          this.nitroPendingCooldown = true;
          this.fuel = Math.max(0, this.fuel - 2.0);
          this.shakeMag = Math.max(this.shakeMag, 0.24);
          this.sound.playNitroIgnite();
          triggerHaptic(this.hapticsEnabled, 'nitro');
          const cA = Math.cos(this.angle);
          const sA = Math.sin(this.angle);
          this.particles.emitBurst(
            this.x - 1.3 * cA,
            this.y - 1.3 * sA,
            14,
            '#F97316',
            2.8,
            7.2,
            0.07,
            0.14,
            0.35
          );
          this.particles.emitBurst(
            this.x - 1.3 * cA,
            this.y - 1.3 * sA,
            8,
            '#38BDF8',
            2.2,
            5.5,
            0.05,
            0.1,
            0.25
          );
          this.particles.addCallout('NITRO!', this.x, this.y + 2.1, '#F97316');
          this.emitHud();
        }
      }

      if (this.nitroActiveTimer > 0) {
        if (hasFuel) {
          nitroActive = true;
          this.nitroActiveTimer = Math.max(0, this.nitroActiveTimer - dt);
        } else {
          this.nitroActiveTimer = 0;
        }
        if (this.nitroActiveTimer === 0 && this.nitroPendingCooldown) {
          this.nitroCooldownTimer = this.nitroMaxCooldown;
          this.nitroPendingCooldown = false;
        }
      } else if (this.nitroCooldownTimer > 0) {
        this.nitroCooldownTimer = Math.max(0, this.nitroCooldownTimer - dt);
      }
    }

    const engineMult = 1 + (this.upgrades.engine - 1) * 0.13;
    const suspMult = 1 + (this.upgrades.suspension - 1) * 0.11;
    const tireMult = 1 + (this.upgrades.tires - 1) * 0.12;

    const kSpring = this.vehicle.springK * suspMult;
    const cDamper = this.vehicle.damperC * (1 + (this.upgrades.suspension - 1) * 0.09);
    const maxSpd =
      this.vehicle.maxSpeed * (1 + (this.upgrades.engine - 1) * 0.08) * (nitroActive ? 1.48 : 1);
    const driveTorque = this.vehicle.baseTorque * engineMult * (nitroActive ? 1.85 : 1);
    const gripEff =
      this.vehicle.gripMultiplier * this.stage.gripFactor * tireMult * (nitroActive ? 1.28 : 1);

    let fxTotal = 0;
    let fyTotal = -this.stage.gravity;
    let torqueTotal = 0;

    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);
    const downX = sinA;
    const downY = -cosA;

    const offsets = [this.vehicle.rearOffset, this.vehicle.frontOffset];
    const prevContacts = [this.wheels[0].contact, this.wheels[1].contact];

    let anyMudContact = false;
    let touchedBridge: TerrainObstacle | null = null;
    let touchedRamp: TerrainObstacle | null = null;

    for (let i = 0; i < 2; i++) {
      const off = offsets[i];
      const w = this.wheels[i];
      const mx = this.x + off * cosA;
      const my = this.y + off * sinA;

      const wxDroop = mx + downX * this.vehicle.suspensionRest;
      const wyDroop = my + downY * this.vehicle.suspensionRest;

      const surf = this.terrain.getSlopeAndNormal(wxDroop);
      const minWheelY = surf.height + this.vehicle.wheelRadius / Math.max(0.45, surf.ny);

      if (wyDroop < minWheelY) {
        w.contact = true;
        const obs = this.terrain.getObstacleAt(wxDroop);
        if (obs?.kind === 'mud') anyMudContact = true;
        else if (obs?.kind === 'bridge') touchedBridge = obs;
        else if (obs?.kind === 'ramp') touchedRamp = obs;

        const pen = minWheelY - wyDroop;
        const comp = Math.min(
          this.vehicle.suspensionRest,
          pen * Math.max(0.42, Math.abs(cosA))
        );
        w.compression = comp;

        const rvx = -this.angVel * (off * sinA);
        const rvy = this.angVel * (off * cosA);
        const vmx = this.vx + rvx;
        const vmy = this.vy + rvy;

        const vNorm = vmx * surf.nx + vmy * surf.ny;
        let fSpring = Math.max(0, comp * kSpring - vNorm * cDamper);

        if (comp > this.vehicle.suspensionTravel) {
          const over = comp - this.vehicle.suspensionTravel;
          fSpring += over * kSpring * 3.8;
        }

        if (!prevContacts[i] && vNorm < -3.2 && !isDemo) {
          const impact = Math.min(1, Math.abs(vNorm) / 14);
          this.sound.playLand(impact);
          if (impact > 0.45) {
            triggerHaptic(this.hapticsEnabled, 'land');
          }
          if (impact > 0.25) {
            this.sound.playSuspensionSqueak(impact);
          }
          if (impact > 0.38) {
            this.shakeMag = Math.max(this.shakeMag, impact * 0.35);
          }
          this.particles.emitBurst(
            wxDroop,
            surf.height + 0.08,
            Math.round(4 + impact * 7),
            obs?.kind === 'mud'
              ? '#4E342E'
              : this.stage.id === 'arctic'
              ? '#E2E8F0'
              : this.stage.soilTop,
            1.2,
            4.5,
            0.06,
            0.14,
            0.7
          );
        } else if (!isDemo && comp > this.vehicle.suspensionTravel * 0.78 && vNorm < -2.4) {
          this.sound.playSuspensionSqueak(Math.min(1, comp / this.vehicle.suspensionRest));
        }

        const fNx = fSpring * surf.nx;
        const fNy = fSpring * surf.ny;
        fxTotal += fNx;
        fyTotal += fNy;

        const rx = off * cosA;
        const ry = off * sinA;
        torqueTotal += rx * fNy - ry * fNx;

        const vTan = this.vx * surf.tx + this.vy * surf.ty;
        const isDriven = i === 0 || this.vehicle.awd;
        const mudPenalty =
          obs?.kind === 'mud'
            ? Math.max(0.32, Math.min(0.95, this.vehicle.mudResistance + (this.upgrades.tires - 1) * 0.08))
            : 1;
        const maxTraction = Math.max(4.5, fSpring * 0.95) * gripEff * mudPenalty;

        let fTan = 0;
        w.skidIntensity = 0;

        if ((gas || nitroActive) && !brake && hasFuel && isDriven) {
          const effectiveMax = maxSpd * (obs?.kind === 'mud' ? 0.55 + mudPenalty * 0.4 : 1);
          const speedFactor = Math.max(0, 1 - Math.max(0, vTan) / effectiveMax);
          const wantedDrive =
            driveTorque * (0.35 + 0.65 * speedFactor) * (this.vehicle.awd ? 0.62 : 1.0);
          fTan = Math.min(maxTraction, wantedDrive);
          w.skidIntensity = Math.min(1, wantedDrive / Math.max(1, maxTraction));

          if (i === 0 && !this.vehicle.awd && !nitroActive) {
            torqueTotal += 3.1;
          }
        } else if (brake) {
          if (vTan > 0.55) {
            fTan = -Math.min(maxTraction * 1.15, 26);
            w.skidIntensity = 0.85;
          } else if (hasFuel && isDriven && vTan > -8.5) {
            fTan = -Math.min(maxTraction * 0.85, driveTorque * 0.55);
          }
        }

        // Rolling / mud viscous resistance
        const dragCoeff = obs?.kind === 'mud' ? 0.16 + (1 - mudPenalty) * 1.65 : 0.16;
        fTan -= vTan * dragCoeff;

        fxTotal += fTan * surf.tx;
        fyTotal += fTan * surf.ty;

        const wheelSpeed =
          (gas || nitroActive) && !brake && hasFuel && isDriven
            ? Math.max(vTan, vTan + 3.5 * w.skidIntensity)
            : vTan;
        w.spinAngle -= (wheelSpeed / this.vehicle.wheelRadius) * dt;

        if (
          !isDemo &&
          Math.abs(vTan) > 2.0 &&
          (obs?.kind === 'mud' || w.skidIntensity > 0.3 || Math.abs(vTan) > 10) &&
          Math.random() < (obs?.kind === 'mud' ? 0.45 : 0.28)
        ) {
          this.particles.spawn(
            wxDroop - surf.tx * 0.25,
            surf.height + 0.08,
            -surf.tx * (2 + Math.random() * 3.5) + (Math.random() - 0.5),
            1.4 + Math.random() * 2.4,
            0.055 + Math.random() * 0.06,
            0.28 + Math.random() * 0.2,
            obs?.kind === 'mud'
              ? '#4E342E'
              : this.stage.id === 'arctic'
              ? '#F8FAFC'
              : this.stage.soilTop,
            0.85
          );
        }

        w.worldX = wxDroop;
        w.worldY = Math.max(minWheelY, wyDroop);
      } else {
        w.contact = false;
        w.compression = Math.max(0, w.compression - 4 * dt);
        w.skidIntensity = 0;
        w.worldX = wxDroop;
        w.worldY = wyDroop;
        if (gas && hasFuel && (i === 0 || this.vehicle.awd)) {
          w.spinAngle -= 16 * dt;
        }
      }
    }

    this.inMud = anyMudContact;

    // Obstacle triggers: Log bridge sag & Spring Ramp launch!
    if (touchedBridge) {
      touchedBridge.flexAmount = Math.min(0.32, Math.max(touchedBridge.flexAmount, 0.22));
    }
    if (touchedRamp && touchedRamp.boostCooldown <= 0 && !isDemo) {
      const rampEndMargin = touchedRamp.xEnd - 1.5;
      if (this.x >= rampEndMargin || this.vx > 5.5) {
        touchedRamp.boostCooldown = 0.85;
        const gScale = Math.sqrt(this.stage.gravity / 12.6);
        this.vy = Math.max(this.vy + 7.2 * gScale, 10.8 * gScale);
        this.vx += 3.2;
        this.shakeMag = Math.max(this.shakeMag, 0.28);
        this.sound.playSpring();
        triggerHaptic(this.hapticsEnabled, 'spring');
        this.particles.emitBurst(this.x, this.y - 0.5, 14, '#FB923C', 2.4, 6.2, 0.07, 0.14, 0.4);
        this.particles.addCallout('SPRING BOOST!', this.x, this.y + 2.0, '#FB923C');
      }
    }

    const bothAir = !this.wheels[0].contact && !this.wheels[1].contact;

    // Direct Nitro jet thruster
    if (nitroActive && !brake) {
      const gScale = 0.72 + 0.28 * (this.stage.gravity / 12.6);
      const boostAccel = 17.5 * gScale;
      const surf = this.terrain.getSlopeAndNormal(this.x);
      if (!bothAir) {
        fxTotal += surf.tx * boostAccel;
        fyTotal += surf.ty * boostAccel;
        if (surf.slope > 0.22 && sinA > 0.28 && !gas) {
          torqueTotal -= 1.6;
        }
      } else {
        fxTotal += (cosA * 0.82 + 0.18) * boostAccel * 0.82;
        fyTotal += sinA * boostAccel * 0.48;
      }
      this.shakeMag = Math.max(this.shakeMag, 0.055);

      this.nitroFlameTimer += dt;
      if (this.nitroFlameTimer >= 0.025) {
        this.nitroFlameTimer = 0;
        const tailX = this.x - 1.38 * cosA - 0.15 * sinA;
        const tailY = this.y - 1.38 * sinA + 0.15 * cosA;
        const hot = Math.random() < 0.35;
        this.particles.spawn(
          tailX,
          tailY,
          -cosA * (6 + Math.random() * 4) + (Math.random() - 0.5) * 1.2,
          -sinA * (6 + Math.random() * 4) + (Math.random() - 0.5) * 1.2,
          hot ? 0.13 : 0.1,
          0.22 + Math.random() * 0.14,
          hot ? '#38BDF8' : Math.random() < 0.5 ? '#F97316' : '#FACC15',
          -0.08
        );
      }
    }

    if (bothAir) {
      if (gas) {
        torqueTotal += this.vehicle.airPitchTorque;
      } else if (brake) {
        torqueTotal -= this.vehicle.airPitchTorque;
      }
      this.angVel *= Math.pow(0.55, dt);
    } else {
      this.angVel *= Math.pow(0.32, dt);
    }

    fxTotal -= this.vx * Math.abs(this.vx) * 0.0085;
    fyTotal -= this.vy * Math.abs(this.vy) * 0.006;

    this.vx += fxTotal * dt;
    this.vy += fyTotal * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.angVel += (torqueTotal / this.vehicle.inertia) * dt;
    this.angVel = Math.max(-11, Math.min(11, this.angVel));
    this.angle += this.angVel * dt;

    if (this.x < -3) {
      this.x = -3;
      if (this.vx < 0) this.vx = 0;
    }

    this.exhaustTimer += dt;
    if (!isDemo && hasFuel && !nitroActive && this.exhaustTimer >= (gas ? 0.06 : 0.16)) {
      this.exhaustTimer = 0;
      const exX = this.x - 1.25 * cosA - 0.18 * sinA;
      const exY = this.y - 1.25 * sinA + 0.18 * cosA;
      this.particles.spawn(
        exX,
        exY,
        -cosA * 2.2 + (Math.random() - 0.5) * 0.5,
        -sinA * 1.2 + 0.8 + Math.random() * 0.5,
        gas ? 0.09 : 0.06,
        0.35,
        this.fuel < this.maxFuel * 0.25 ? 'rgba(71, 85, 105, 0.7)' : 'rgba(226, 232, 240, 0.55)',
        -0.12
      );
    }

    const dist = Math.max(0, Math.floor(this.x - 4));
    if (dist > this.maxDistance) {
      this.maxDistance = dist;
    }

    if (!isDemo) {
      if (this.maxDistance >= this.nextMilestone) {
        const bonus = Math.round(20 + (this.nextMilestone / 200) * 10);
        this.milestoneCoins += bonus;
        this.particles.addCallout(
          `${this.nextMilestone}m REACHED!`,
          this.x,
          this.y + 2.4,
          '#38BDF8',
          `+${bonus} COINS`
        );
        this.sound.playStunt();
        this.nextMilestone += 200;
      }

      const moonStuntFactor = this.stage.id === 'moon' ? 0.6 : 1;

      // Stunt tracking with Combo Multiplier
      if (bothAir) {
        this.airTime += dt;
        this.airAngleAccum += this.angVel * dt;
        if (this.airTime >= 0.18) {
          this.totalAirSeconds += dt;
          if (this.vx > 0) {
            this.totalAirDistance += this.vx * dt;
          }
        }
      } else {
        if (this.airTime > 0.35 && Math.cos(this.angle) > 0.12) {
          const completedFlips = Math.floor((Math.abs(this.airAngleAccum) + 0.9) / (Math.PI * 2));
          if (completedFlips > 0) {
            const isBackflip = this.airAngleAccum > 0;
            const mult = this.bumpCombo();
            const flipBonus = Math.max(
              15,
              Math.round(completedFlips * 25 * mult * moonStuntFactor)
            );
            this.stuntCoins += flipBonus;
            this.flipsCount += completedFlips;
            if (isBackflip) {
              this.backflipsCount += completedFlips;
            }
            this.sound.playStunt();
            triggerHaptic(this.hapticsEnabled, 'flip');
            const baseLabel =
              completedFlips > 1
                ? `${completedFlips}X ${isBackflip ? 'BACKFLIP' : 'FRONTFLIP'}!`
                : isBackflip
                ? 'BACKFLIP!'
                : 'FRONTFLIP!';
            const label = mult > 1 ? `${baseLabel} x${mult}` : baseLabel;
            this.particles.addCallout(label, this.x, this.y + 2.6, '#FACC15', `+${flipBonus} COINS`);
            this.particles.emitBurst(this.x, this.y, 12, '#FACC15', 2, 6, 0.06, 0.12, 0.4);
          } else if (this.airTime >= 1.2) {
            const mult = this.bumpCombo();
            const airBonus = Math.max(
              8,
              Math.round(this.airTime * 10 * mult * moonStuntFactor)
            );
            this.stuntCoins += airBonus;
            this.sound.playStunt();
            const label =
              mult > 1
                ? `BIG AIR ${this.airTime.toFixed(1)}s · x${mult}`
                : `BIG AIR ${this.airTime.toFixed(1)}s`;
            this.particles.addCallout(label, this.x, this.y + 2.3, '#4ADE80', `+${airBonus} COINS`);
          }
          if (this.airTime > this.maxAirSeconds) {
            this.maxAirSeconds = this.airTime;
          }
        }
        this.airTime = 0;
        this.airAngleAccum = 0;
      }

      if (this.wheels[0].contact && !this.wheels[1].contact && this.vx > 2.4 && Math.sin(this.angle) > 0.18) {
        this.wheelieTime += dt;
        this.wheelieTickTimer += dt;
        if (this.wheelieTime >= 0.75 && this.wheelieTickTimer >= 0.75) {
          this.wheelieTickTimer = 0;
          const mult = this.getActiveComboMultiplier();
          this.comboTimer = Math.max(this.comboTimer, 2.8);
          const pts = Math.max(3, Math.round(5 * mult * moonStuntFactor));
          this.stuntCoins += pts;
          this.wheeliesCount += 1;
          this.particles.addCallout(
            mult > 1 ? `WHEELIE! x${mult}` : 'WHEELIE!',
            this.x - 0.5,
            this.y + 2.1,
            '#FB923C',
            `+${pts}`
          );
        }
      } else {
        this.wheelieTime = 0;
        this.wheelieTickTimer = 0;
      }

      // Coin Magnet attraction + Pickups
      this.checkPickups(dt);

      // Driver head / roof crash detection (or Shield Save!)
      this.checkCrash(cosA, sinA);

      if (this.fuel <= 0 && !this.crashed) {
        if (Math.hypot(this.vx, this.vy) < 0.75) {
          this.outOfFuelStoppedTimer += dt;
          if (this.outOfFuelStoppedTimer >= 1.25) {
            this.finishRun('OUT_OF_FUEL');
          }
        } else {
          this.outOfFuelStoppedTimer = 0;
        }
      }
    } else {
      this.checkCrash(cosA, sinA);
    }

    this.syncWheelPositions();
  }

  private syncWheelPositions(): void {
    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);
    const downX = sinA;
    const downY = -cosA;
    const offsets = [this.vehicle.rearOffset, this.vehicle.frontOffset];
    for (let i = 0; i < 2; i++) {
      const mx = this.x + offsets[i] * cosA;
      const my = this.y + offsets[i] * sinA;
      const stroke = this.vehicle.suspensionRest - this.wheels[i].compression;
      this.wheels[i].worldX = mx + downX * stroke;
      this.wheels[i].worldY = my + downY * stroke;
    }
  }

  private checkPickups(dt: number): void {
    const searchSpan = this.magnetTimer > 0 ? 12 : 3.2;
    const nearby = this.terrain.getPickupsInRange(this.x - searchSpan, this.x + searchSpan);
    for (const item of nearby) {
      if (item.collected) continue;
      const dx = this.x - item.x;
      const dy = this.y - item.y;
      const distSq = dx * dx + dy * dy;

      // Coin Magnet gently pulls coins smoothly toward chassis
      if (this.magnetTimer > 0 && item.kind === 'coin' && distSq > 1.4 && distSq <= 144) {
        const dist = Math.sqrt(distSq);
        const pull = (16 + Math.abs(this.vx)) * dt;
        item.x += (dx / dist) * pull;
        item.y += (dy / dist) * pull;
      }

      const pdx = item.x - this.x;
      const pdy = item.y - this.y;
      const hitRadius =
        item.kind === 'fuel'
          ? 1.9
          : item.kind === 'nitro' || item.kind === 'magnet' || item.kind === 'shield'
          ? 1.85
          : 1.7;

      if (pdx * pdx + pdy * pdy <= hitRadius * hitRadius) {
        item.collected = true;
        if (item.kind === 'coin') {
          this.pickupCoins += item.value;
          this.sound.playCoin();
          this.particles.emitBurst(item.x, item.y, 7, '#FACC15', 1.5, 4.5, 0.05, 0.1, 0.5);
          this.particles.addCallout(`+${item.value}`, item.x, item.y + 0.5, '#FDE047');
        } else if (item.kind === 'nitro') {
          this.pickupCoins += item.value;
          this.sound.playNitroIgnite();
          triggerHaptic(this.hapticsEnabled, 'nitro');
          this.particles.emitBurst(item.x, item.y, 12, '#F97316', 2.0, 5.8, 0.06, 0.12, 0.45);
          this.particles.emitBurst(item.x, item.y, 8, '#38BDF8', 1.6, 4.8, 0.05, 0.1, 0.35);
          if (this.nitroActiveTimer > 0) {
            this.nitroActiveTimer = Math.min(3.4, this.nitroActiveTimer + 1.4);
            this.particles.addCallout('NITRO +1.4s!', item.x, item.y + 0.85, '#F97316', `+${item.value} COINS`);
          } else if (this.nitroCooldownTimer > 0) {
            this.nitroCooldownTimer = 0;
            this.particles.addCallout('NITRO READY!', item.x, item.y + 0.85, '#FACC15', `+${item.value} COINS`);
          } else {
            this.nitroActiveTimer = 2.0;
            this.nitroPendingCooldown = false;
            this.particles.addCallout('NITRO SURGE!', item.x, item.y + 0.85, '#F97316', `+${item.value} COINS`);
          }
        } else if (item.kind === 'magnet') {
          this.pickupCoins += item.value;
          this.magnetTimer = this.magnetMaxDuration;
          this.sound.playPowerup('magnet');
          triggerHaptic(this.hapticsEnabled, 'powerup');
          this.particles.emitBurst(item.x, item.y, 12, '#38BDF8', 2.0, 5.5, 0.06, 0.12, 0.45);
          this.particles.addCallout('COIN MAGNET!', item.x, item.y + 0.9, '#38BDF8', `+${item.value} COINS`);
        } else if (item.kind === 'shield') {
          this.pickupCoins += item.value;
          this.hasShield = true;
          this.sound.playPowerup('shield');
          triggerHaptic(this.hapticsEnabled, 'powerup');
          this.particles.emitBurst(item.x, item.y, 12, '#34D399', 2.0, 5.5, 0.06, 0.12, 0.45);
          this.particles.addCallout('ROLL-CAGE SHIELD!', item.x, item.y + 0.9, '#34D399', `+${item.value} COINS`);
        } else {
          this.fuel = this.maxFuel;
          this.fuelCansCount += 1;
          this.outOfFuelStoppedTimer = 0;
          this.sound.playFuel();
          triggerHaptic(this.hapticsEnabled, 'powerup');
          this.particles.emitBurst(item.x, item.y, 12, '#EF4444', 1.8, 5.2, 0.06, 0.13, 0.45);
          this.particles.addCallout('FUEL FULL!', item.x, item.y + 0.8, '#F87171');
        }
        this.emitHud();
      }
    }
  }

  private checkCrash(cosA: number, sinA: number): void {
    if (this.shieldGraceTimer > 0) return;

    const headX = this.x + this.vehicle.headOffsetX * cosA - this.vehicle.headOffsetY * sinA;
    const headY = this.y + this.vehicle.headOffsetX * sinA + this.vehicle.headOffsetY * cosA;
    const groundAtHead = this.terrain.getHeight(headX);

    let impactPt: { x: number; y: number } | null = null;
    if (cosA < 0.22 && headY - 0.24 <= groundAtHead) {
      impactPt = { x: headX, y: groundAtHead };
    } else if (cosA < -0.15) {
      const roofX = this.x + 0.55 * cosA - this.vehicle.roofHeight * sinA;
      const roofY = this.y + 0.55 * sinA + this.vehicle.roofHeight * cosA;
      if (roofY - 0.15 <= this.terrain.getHeight(roofX)) {
        impactPt = { x: roofX, y: roofY };
      }
    }

    if (!impactPt) return;

    // Absorb crash if Roll-Cage Shield is active!
    if (this.state === 'PLAYING' && this.hasShield) {
      this.hasShield = false;
      this.shieldGraceTimer = 1.45;
      this.y = this.terrain.getHeight(this.x) + this.vehicle.wheelRadius + this.vehicle.suspensionRest + 0.55;
      this.vy = 8.4;
      this.angle *= 0.22;
      this.angVel = 0;
      this.shakeMag = Math.max(this.shakeMag, 0.42);
      this.sound.playShieldBreak();
      triggerHaptic(this.hapticsEnabled, 'shield');
      this.particles.emitBurst(impactPt.x, impactPt.y + 0.3, 18, '#34D399', 2.4, 7.5, 0.06, 0.14, 0.55);
      this.particles.addCallout('SHIELD SAVE!', this.x, this.y + 2.2, '#34D399');
      this.emitHud();
      return;
    }

    this.triggerCrash('NECK_FLIP', impactPt.x, impactPt.y);
  }

  private triggerCrash(reason: CrashReason, impactX: number, impactY: number): void {
    if (this.crashed) return;
    this.crashed = true;
    this.crashReason = reason;
    this.endDelayTimer = 0;

    if (this.state === 'PLAYING') {
      this.hitstopTimer = 0.065;
      this.shakeMag = 0.72;
      this.sound.stopEngine();
      this.sound.stopMusic();
      this.sound.playCrash();
      triggerHaptic(this.hapticsEnabled, 'crash');
      this.particles.emitBurst(impactX, impactY + 0.1, 18, '#F97316', 2, 8, 0.05, 0.12, 0.7);
      this.particles.emitBurst(impactX, impactY + 0.1, 14, this.stage.soilTop, 1.5, 6.5, 0.07, 0.15, 0.8);
      this.particles.addCallout('DRIVER DOWN!', impactX, impactY + 1.4, '#F87171');
      this.emitHud();
    }
  }

  private finishRun(reason: CrashReason): void {
    this.state = 'GAME_OVER';
    this.sound.stopEngine();
    this.sound.stopMusic();
    const totalEarned = this.pickupCoins + this.stuntCoins + this.milestoneCoins;
    const isNewRecord = this.maxDistance > this.bestDistance;
    if (isNewRecord) {
      this.bestDistance = this.maxDistance;
    }
    this.totalBankCoins += totalEarned;

    // Save local ghost recording if it beat the previous ghost distance
    if (this.ghostSamples.length >= 2) {
      const saved = saveGhostIfBest({
        stageId: this.stageId,
        vehicleId: this.vehicleId,
        distance: this.maxDistance,
        recordedAt: Date.now(),
        sampleInterval: GHOST_SAMPLE_INTERVAL,
        samples: this.ghostSamples,
      });
      if (saved) {
        this.activeGhost = loadGhost(this.stageId);
      }
    }

    this.emitHud();

    this.callbacks.onGameOver({
      stageId: this.stageId,
      vehicleId: this.vehicleId,
      distance: this.maxDistance,
      bestDistance: this.bestDistance,
      isNewRecord,
      pickupCoins: this.pickupCoins,
      stuntCoins: this.stuntCoins,
      milestoneCoins: this.milestoneCoins,
      totalEarned,
      flips: this.flipsCount,
      backflips: this.backflipsCount,
      maxAirSeconds: Number(this.maxAirSeconds.toFixed(1)),
      airtimeSeconds: Number(this.totalAirSeconds.toFixed(1)),
      airtimeDistance: Math.round(this.totalAirDistance),
      wheelies: this.wheeliesCount,
      fuelCans: this.fuelCansCount,
      maxCombo: this.maxComboReached,
      reason,
    });
  }

  private emitHud(): void {
    const runCoins = this.pickupCoins + this.stuntCoins + this.milestoneCoins;
    const speedKmh = Math.round(Math.hypot(this.vx, this.vy) * 3.6);
    const fuelRatio = this.maxFuel > 0 ? Math.max(0, Math.min(1, this.fuel / this.maxFuel)) : 0;
    const nitroActive = this.nitroActiveTimer > 0 && this.fuel > 0 && !this.crashed;
    const rpmRatio = Math.min(
      1.35,
      Math.abs(this.vx) / this.vehicle.maxSpeed + (this.gasHeld || nitroActive ? 0.25 : 0)
    );
    const nitroBoostRatio = nitroActive
      ? Math.max(0, Math.min(1, this.nitroActiveTimer / this.nitroDuration))
      : 0;
    const nitroCharge = nitroActive
      ? nitroBoostRatio
      : Math.max(0, Math.min(1, 1 - this.nitroCooldownTimer / this.nitroMaxCooldown));

    const lighting = this.getLightingState();

    this.callbacks.onHudUpdate({
      distance: this.maxDistance,
      bestDistance: this.bestDistance,
      speedKmh,
      fuelRatio,
      runCoins,
      totalCoins: this.totalBankCoins + runCoins,
      stuntBonus: this.stuntCoins,
      flipsCount: this.flipsCount,
      rpmRatio,
      airtimeActive: this.airTime > 0.35,
      wheelieActive: this.wheelieTime > 0.55,
      lowFuel: fuelRatio < 0.25,
      gasHeld: this.gasHeld,
      brakeHeld: this.brakeHeld,
      liftCharge: Math.max(0, Math.min(1, 1 - this.liftCooldown / this.liftMaxCooldown)),
      liftReady: this.liftCooldown <= 0 && this.fuel > 0,
      liftHeld: this.liftHeld,
      nitroActive,
      nitroReady: !nitroActive && this.nitroCooldownTimer <= 0 && this.fuel > 0,
      nitroCharge,
      nitroBoostRatio,
      nitroCooldownSeconds: nitroActive
        ? Number(this.nitroActiveTimer.toFixed(1))
        : Number(this.nitroCooldownTimer.toFixed(1)),
      comboMultiplier: this.getActiveComboMultiplier(),
      comboTimerRatio:
        this.comboTimer > 0 ? Math.max(0, Math.min(1, this.comboTimer / this.comboDuration)) : 0,
      magnetSeconds: Number(this.magnetTimer.toFixed(1)),
      hasShield: this.hasShield,
      inMud: this.inMud,
      headlightsOn: lighting.headlightPower > 0.22,
      timeOfDayLabel: lighting.label,
      ghostDeltaMeters: this.ghostDeltaMeters,
    });
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;

    const basePPM = Math.max(19, Math.min(34, (width / 1150) * 28));
    const scale = basePPM * this.camZoom;

    const shakeX = this.shakeMag > 0.01 ? (Math.random() - 0.5) * this.shakeMag * 22 : 0;
    const shakeY = this.shakeMag > 0.01 ? (Math.random() - 0.5) * this.shakeMag * 22 : 0;

    const camScreenX = width * (this.state === 'TITLE_MENU' ? 0.44 : 0.34) + shakeX;
    const camScreenY = height * (this.state === 'TITLE_MENU' ? 0.66 : 0.58) + shakeY;

    const worldToScreenX = (wx: number) => camScreenX + (wx - this.camX) * scale;
    const worldToScreenY = (wy: number) => camScreenY - (wy - this.camY) * scale;

    const lighting = this.getLightingState();

    // 1. Dynamic Day-Night Blended Sky Gradient
    let topCol = this.stage.skyTop;
    let midCol = this.stage.skyMid;
    let botCol = this.stage.skyBottom;

    if (!this.stage.hasStars && (lighting.nightFactor > 0.01 || lighting.sunsetFactor > 0.01)) {
      const duskTop = '#2E1065';
      const duskMid = '#C2410C';
      const duskBot = '#FDBA74';
      const nightTop = '#030712';
      const nightMid = '#0F172A';
      const nightBot = '#1E293B';

      topCol = lerpHex(topCol, nightTop, lighting.nightFactor * 0.92);
      midCol = lerpHex(midCol, duskMid, lighting.sunsetFactor * 0.65);
      midCol = lerpHex(midCol, nightMid, lighting.nightFactor * 0.88);
      botCol = lerpHex(botCol, duskBot, lighting.sunsetFactor * 0.6);
      botCol = lerpHex(botCol, nightBot, lighting.nightFactor * 0.86);
      if (lighting.sunsetFactor > 0.05) {
        topCol = lerpHex(topCol, duskTop, lighting.sunsetFactor * 0.45);
      }
    }

    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, topCol);
    skyGrad.addColorStop(0.58, midCol);
    skyGrad.addColorStop(1, botCol);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Stars & Sun/Moon + Volumetric Clouds
    const starAlphaScale = this.stage.hasStars ? 1 : Math.max(0, (lighting.nightFactor - 0.3) / 0.7);
    if (starAlphaScale > 0.02) {
      for (let i = 0; i < this.stars.length; i++) {
        const st = this.stars[i];
        const sx = st.x * width;
        const sy = st.y * height;
        const alpha = (0.45 + 0.5 * Math.sin(this.clockTime * 1.8 + st.twinkle)) * starAlphaScale;
        ctx.fillStyle = `rgba(241, 245, 249, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
        if (i % 7 === 0 && alpha > 0.55) {
          ctx.strokeStyle = `rgba(186, 230, 253, ${(alpha * 0.55).toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx - st.r * 2.6, sy);
          ctx.lineTo(sx + st.r * 2.6, sy);
          ctx.moveTo(sx, sy - st.r * 2.6);
          ctx.lineTo(sx, sy + st.r * 2.6);
          ctx.stroke();
        }
      }
    }

    if (this.stage.hasStars) {
      const earthX = width * 0.82;
      const earthY = height * 0.2;
      const earthR = Math.min(width, height) * 0.058;
      const halo = ctx.createRadialGradient(earthX, earthY, earthR * 0.8, earthX, earthY, earthR * 2.2);
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(earthX, earthY, earthR * 2.2, 0, Math.PI * 2);
      ctx.fill();

      const earthGrad = ctx.createRadialGradient(
        earthX - earthR * 0.3,
        earthY - earthR * 0.3,
        earthR * 0.15,
        earthX,
        earthY,
        earthR
      );
      earthGrad.addColorStop(0, '#60A5FA');
      earthGrad.addColorStop(0.65, '#2563EB');
      earthGrad.addColorStop(1, '#0F172A');
      ctx.fillStyle = earthGrad;
      ctx.beginPath();
      ctx.arc(earthX, earthY, earthR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(34, 197, 94, 0.82)';
      ctx.beginPath();
      ctx.ellipse(earthX - earthR * 0.22, earthY - earthR * 0.14, earthR * 0.38, earthR * 0.24, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(earthX + earthR * 0.25, earthY + earthR * 0.22, earthR * 0.24, earthR * 0.16, 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const sunX = width * 0.78;
      const sunY = height * (0.22 + lighting.nightFactor * 0.04);
      const sunR = Math.min(width, height) * 0.062;

      if (lighting.nightFactor < 0.75) {
        ctx.save();
        const dayVis = Math.max(0, 1 - lighting.nightFactor * 1.35);
        ctx.globalAlpha = dayVis;

        // Soft diagonal sun shafts
        for (let ray = 0; ray < 3; ray++) {
          const rayGrad = ctx.createLinearGradient(sunX, sunY, sunX - width * (0.35 + ray * 0.14), height * 0.85);
          rayGrad.addColorStop(0, 'rgba(254, 240, 138, 0.11)');
          rayGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(sunX - sunR * 0.3, sunY);
          ctx.lineTo(sunX - width * (0.42 + ray * 0.16), height * 0.85);
          ctx.lineTo(sunX - width * (0.25 + ray * 0.16), height * 0.85);
          ctx.closePath();
          ctx.fill();
        }

        const sunBloom = ctx.createRadialGradient(sunX, sunY, sunR * 0.45, sunX, sunY, sunR * 2.8);
        sunBloom.addColorStop(0, this.stage.sunColor);
        sunBloom.addColorStop(0.38, this.stage.sunGlow);
        sunBloom.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sunBloom;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunR * 2.8, 0, Math.PI * 2);
        ctx.fill();

        const coreGrad = ctx.createRadialGradient(sunX - sunR * 0.2, sunY - sunR * 0.2, sunR * 0.1, sunX, sunY, sunR);
        coreGrad.addColorStop(0, '#FFFFFF');
        coreGrad.addColorStop(1, this.stage.sunColor);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (lighting.nightFactor > 0.35) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (lighting.nightFactor - 0.35) / 0.5);
        const moonX = width * 0.78;
        const moonY = height * 0.2;
        const moonHalo = ctx.createRadialGradient(moonX, moonY, sunR * 0.5, moonX, moonY, sunR * 2.1);
        moonHalo.addColorStop(0, 'rgba(226, 232, 240, 0.28)');
        moonHalo.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.fillStyle = moonHalo;
        ctx.beginPath();
        ctx.arc(moonX, moonY, sunR * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(moonX, moonY, sunR * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.3)';
        ctx.beginPath();
        ctx.arc(moonX - sunR * 0.24, moonY - sunR * 0.1, sunR * 0.16, 0, Math.PI * 2);
        ctx.arc(moonX + sunR * 0.18, moonY + sunR * 0.22, sunR * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      this.drawClouds(ctx, width, height, Math.max(0.18, 1 - lighting.nightFactor * 0.7));
    }

    // 3. Parallax Mountain Ridges with Atmospheric Depth Gradients
    const farCol = lerpHex(this.stage.ridgeFar, '#0F172A', lighting.nightFactor * 0.55);
    const midRidgeCol = lerpHex(this.stage.ridgeMid, '#0B1324', lighting.nightFactor * 0.58);
    const nearCol = lerpHex(this.stage.ridgeNear, '#070C18', lighting.nightFactor * 0.62);
    const mistCol = lerpHex(botCol, '#0F172A', lighting.nightFactor * 0.72);
    this.drawParallaxRidge(ctx, width, height, farCol, mistCol, 0.06, 0.56, 54, 0.0038);
    this.drawParallaxRidge(ctx, width, height, midRidgeCol, farCol, 0.14, 0.65, 42, 0.0055);
    this.drawParallaxRidge(ctx, width, height, nearCol, midRidgeCol, 0.28, 0.74, 34, 0.0082);

    const minWorldX = this.camX - camScreenX / scale - 4;
    const maxWorldX = this.camX + (width - camScreenX) / scale + 4;

    // 4. Scenery Props
    const props = this.terrain.getPropsInRange(minWorldX, maxWorldX);
    for (const prop of props) {
      this.drawProp(ctx, prop, worldToScreenX, worldToScreenY, scale);
    }

    // 5. Distance Markers
    this.drawDistanceMarkers(ctx, minWorldX, maxWorldX, worldToScreenX, worldToScreenY, scale);

    // 6. Terrain Polygon & Strata
    this.drawTerrain(ctx, minWorldX, maxWorldX, height, worldToScreenX, worldToScreenY, scale);

    // 6b. Interactive Terrain Obstacles (Mud Pools, Spring Ramps, Log Bridges)
    const obstacles = this.terrain.getObstaclesInRange(minWorldX, maxWorldX);
    for (const obs of obstacles) {
      this.drawObstacle(ctx, obs, worldToScreenX, worldToScreenY, scale);
    }

    // 7. Pickups (Coins, Fuel, Nitro, Magnet, Shield)
    const pickups = this.terrain.getPickupsInRange(minWorldX, maxWorldX);
    for (const item of pickups) {
      this.drawPickup(ctx, item, worldToScreenX, worldToScreenY, scale);
    }

    // 7b. Translucent Ghost Replay Vehicle
    if (this.state !== 'TITLE_MENU' && this.ghostEnabled && this.activeGhost) {
      const ghostPose = sampleGhostAtTime(this.activeGhost, this.runTime);
      if (ghostPose && ghostPose.x >= minWorldX - 4 && ghostPose.x <= maxWorldX + 4) {
        this.drawGhostVehicle(
          ctx,
          ghostPose,
          this.activeGhost.vehicleId,
          worldToScreenX,
          worldToScreenY,
          scale
        );
      }
    }

    // 8. Night Ambient Dimming Veil before Headlight Cone & Vehicle
    if (!this.stage.hasStars && lighting.nightFactor > 0.05) {
      ctx.save();
      ctx.fillStyle = `rgba(2, 6, 23, ${(lighting.nightFactor * 0.36).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 8b. Working Headlight Beam Cone when dark
    if (lighting.headlightPower > 0.12 && !this.crashed) {
      this.drawHeadlightBeam(ctx, worldToScreenX, worldToScreenY, scale, lighting.headlightPower);
    }

    // 8c. Active Power-up Auras + Player Vehicle
    this.drawVehicle(ctx, worldToScreenX, worldToScreenY, scale);

    // 9. Particles & Floating Stunt Callouts
    this.particles.draw(ctx, worldToScreenX, worldToScreenY, scale);

    // 10. Dynamic Weather Particles (Snowfall, Desert Dust, Breeze, Cosmic, Monsoon Rain, Embers)
    this.drawWeather(ctx, width, height, lighting.nightFactor);
  }

  private drawHeadlightBeam(
    ctx: CanvasRenderingContext2D,
    wx2sx: (x: number) => number,
    wy2sy: (y: number) => number,
    scale: number,
    power: number
  ): void {
    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);
    const frontX = this.x + this.vehicle.chassisHalfWidth * 0.88 * cosA - 0.25 * sinA;
    const frontY = this.y + this.vehicle.chassisHalfWidth * 0.88 * sinA + 0.25 * cosA;
    const sx = wx2sx(frontX);
    const sy = wy2sy(frontY);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-this.angle);
    const beamLen = scale * 13.5;
    const spreadY = scale * 3.8;

    const grad = ctx.createRadialGradient(0, 0, scale * 0.2, beamLen * 0.55, 0, beamLen);
    grad.addColorStop(0, `rgba(254, 240, 138, ${(0.55 * power).toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(253, 224, 71, ${(0.24 * power).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(254, 249, 195, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -scale * 0.16);
    ctx.lineTo(beamLen, -spreadY * 0.72);
    ctx.lineTo(beamLen, spreadY);
    ctx.lineTo(0, scale * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawGhostVehicle(
    ctx: CanvasRenderingContext2D,
    pose: GhostSample,
    ghostVehicleId: VehicleId,
    wx2sx: (x: number) => number,
    wy2sy: (y: number) => number,
    scale: number
  ): void {
    const spec = VEHICLES[ghostVehicleId] ?? this.vehicle;
    const sx = wx2sx(pose.x);
    const sy = wy2sy(pose.y);

    ctx.save();
    ctx.globalAlpha = 0.42;

    // Ghost body silhouette (adapts shape for cycle / bus / open-wheel vs standard cars)
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-pose.a);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 0.06;

    if (ghostVehicleId === 'cycle') {
      ctx.beginPath();
      ctx.moveTo(spec.rearOffset, 0.05);
      ctx.lineTo(-0.12, -0.58);
      ctx.lineTo(0.54, -0.62);
      ctx.lineTo(spec.frontOffset, 0.05);
      ctx.stroke();
    } else if (ghostVehicleId === 'bus') {
      ctx.beginPath();
      ctx.roundRect(-spec.chassisHalfWidth * 0.96, -1.42, spec.chassisHalfWidth * 1.92, 1.5, 0.2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-spec.chassisHalfWidth * 0.85, -0.56, spec.chassisHalfWidth * 1.7, 0.66, 0.16);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.roundRect(-0.65, -spec.roofHeight + 0.06, 1.15, spec.roofHeight - 0.56, 0.12);
      ctx.fill();
      ctx.stroke();
    }

    // Ghost wheels
    ctx.fillStyle = '#7DD3FC';
    ctx.beginPath();
    ctx.arc(spec.rearOffset, spec.suspensionRest * 0.65, spec.wheelRadius, 0, Math.PI * 2);
    ctx.arc(spec.frontOffset, spec.suspensionRest * 0.65, spec.wheelRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp GHOST tag floating above silhouette
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#BAE6FD';
    ctx.font = `700 ${Math.max(10, Math.round(scale * 0.36))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('GHOST', sx, sy - scale * 1.55);
    ctx.restore();
  }

  private drawObstacle(
    ctx: CanvasRenderingContext2D,
    obs: TerrainObstacle,
    wx2sx: (x: number) => number,
    wy2sy: (y: number) => number,
    scale: number
  ): void {
    ctx.save();

    if (obs.kind === 'mud') {
      // Glossy mud mire pool along contour
      const step = 0.45;
      const pts: Array<{ sx: number; sy: number }> = [];
      for (let wx = obs.xStart; wx <= obs.xEnd + 0.01; wx += step) {
        const wy = this.terrain.getHeight(Math.min(obs.xEnd, wx));
        pts.push({ sx: wx2sx(Math.min(obs.xEnd, wx)), sy: wy2sy(wy) });
      }
      if (pts.length >= 2) {
        ctx.strokeStyle = '#3E2723';
        ctx.lineWidth = Math.max(9, scale * 0.46);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].sx, pts[0].sy + scale * 0.08);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].sx, pts[i].sy + scale * 0.08);
        }
        ctx.stroke();

        ctx.strokeStyle = '#6D4C41';
        ctx.lineWidth = Math.max(3, scale * 0.14);
        ctx.beginPath();
        ctx.moveTo(pts[0].sx + scale * 0.2, pts[0].sy + scale * 0.02);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].sx, pts[i].sy + scale * 0.02);
        }
        ctx.stroke();
      }
    } else if (obs.kind === 'bridge') {
      // Timber log bridge planks & support posts
      const sx1 = wx2sx(obs.xStart);
      const sy1 = wy2sy(obs.yStart);
      const sx2 = wx2sx(obs.xEnd);
      const sy2 = wy2sy(obs.yEnd);

      // Wooden end posts
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = Math.max(3, scale * 0.16);
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx1, sy1 - scale * 0.9);
      ctx.moveTo(sx2, sy2);
      ctx.lineTo(sx2, sy2 - scale * 0.9);
      ctx.stroke();

      // Rope handrail
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = Math.max(1.8, scale * 0.06);
      ctx.beginPath();
      ctx.moveTo(sx1, sy1 - scale * 0.78);
      ctx.quadraticCurveTo(
        (sx1 + sx2) * 0.5,
        (sy1 + sy2) * 0.5 - scale * 0.45 + obs.flexAmount * scale,
        sx2,
        sy2 - scale * 0.78
      );
      ctx.stroke();

      // Flexing plank deck
      const planks = 9;
      for (let i = 0; i <= planks; i++) {
        const t = i / planks;
        const wx = obs.xStart + (obs.xEnd - obs.xStart) * t;
        const wy = this.terrain.getHeight(wx);
        const px = wx2sx(wx);
        const py = wy2sy(wy);
        ctx.fillStyle = i % 2 === 0 ? '#92400E' : '#B45309';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(px - scale * 0.38, py - scale * 0.12, scale * 0.76, scale * 0.28, 3);
        ctx.fill();
        ctx.stroke();
      }
    } else if (obs.kind === 'ramp') {
      // Spring launch ramp deck + bright orange chevrons
      const pts: Array<{ sx: number; sy: number }> = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const wx = obs.xStart + (obs.xEnd - obs.xStart) * t;
        const wy = this.terrain.getHeight(wx);
        pts.push({ sx: wx2sx(wx), sy: wy2sy(wy) });
      }
      const last = pts[pts.length - 1];
      const baseEndSy = wy2sy(this.terrain.getRawHeight(obs.xEnd));

      ctx.fillStyle = '#EA580C';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pts[0].sx, pts[0].sy);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].sx, pts[i].sy);
      }
      ctx.lineTo(last.sx, Math.max(last.sy + scale * 0.3, baseEndSy));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Yellow top boost strip
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(3, scale * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].sx, pts[0].sy - scale * 0.04);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].sx, pts[i].sy - scale * 0.04);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  private updateWeather(dt: number): void {
    const camDx = this.camX - this.lastCamXWeather;
    this.lastCamXWeather = this.camX;
    const weather = this.stage.weather;

    const snowGust = Math.sin(this.clockTime * 0.48) * 0.065 - 0.055;
    const dustGust = Math.max(0, Math.sin(this.clockTime * 0.72)) * 0.34;

    for (const p of this.weatherParticles) {
      let vx = 0;
      let vy = 0;

      if (weather === 'snow') {
        const flutter = Math.sin(this.clockTime * 2.2 + p.phase) * 0.045;
        vx = (snowGust + flutter) * p.speed - camDx * 0.011 * p.depth;
        vy = (0.14 + p.depth * 0.17) * p.speed;
      } else if (weather === 'rain') {
        vx = -0.18 * p.speed - camDx * 0.014 * p.depth;
        vy = (0.65 + p.depth * 0.48) * p.speed;
      } else if (weather === 'embers') {
        const drift = Math.sin(this.clockTime * 2.8 + p.phase) * 0.05;
        vx = drift * p.speed - camDx * 0.012 * p.depth;
        vy = -(0.12 + p.depth * 0.16) * p.speed; // Rise upward!
      } else if (weather === 'dust') {
        const swirl = Math.sin(this.clockTime * 3.4 + p.phase) * 0.055;
        vx = -(0.28 + p.depth * 0.45 + dustGust) * p.speed - camDx * 0.015 * p.depth;
        vy = (0.025 * p.depth + swirl) * p.speed;
      } else if (weather === 'breeze') {
        vx = -(0.032 + p.depth * 0.04) * p.speed - camDx * 0.008 * p.depth;
        vy = (0.014 + Math.sin(this.clockTime * 1.5 + p.phase) * 0.022) * p.speed;
      } else {
        vx = -0.015 * p.depth * p.speed - camDx * 0.006 * p.depth;
        vy = Math.cos(this.clockTime * 0.9 + p.phase) * 0.012;
      }

      p.nx = (((p.nx + vx * dt) % 1) + 1) % 1;
      p.ny = (((p.ny + vy * dt) % 1) + 1) % 1;
    }
  }

  private drawWeather(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    nightFactor: number
  ): void {
    const weather = this.stage.weather;
    ctx.save();

    if (weather === 'snow') {
      const frostMist = ctx.createLinearGradient(0, height * 0.55, 0, height);
      frostMist.addColorStop(0, 'rgba(224, 242, 254, 0)');
      frostMist.addColorStop(1, 'rgba(224, 242, 254, 0.11)');
      ctx.fillStyle = frostMist;
      ctx.fillRect(0, height * 0.55, width, height * 0.45);

      for (let i = 0; i < this.weatherParticles.length; i++) {
        const p = this.weatherParticles[i];
        const sx = p.nx * width;
        const sy = p.ny * height;
        const radius = (1.2 + p.size * 2.3) * (0.65 + p.depth * 0.55);

        ctx.globalAlpha = Math.min(0.92, p.alpha * (0.65 + p.depth * 0.4));
        ctx.fillStyle = i % 4 === 0 ? '#BAE6FD' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather === 'rain') {
      // Monsoon rain streaks + glowing jungle fireflies at dusk/night
      for (let i = 0; i < this.weatherParticles.length; i++) {
        const p = this.weatherParticles[i];
        const sx = p.nx * width;
        const sy = p.ny * height;
        if (nightFactor > 0.35 && i % 5 === 0) {
          ctx.globalAlpha = 0.5 + 0.4 * Math.sin(this.clockTime * 4 + p.phase);
          ctx.fillStyle = '#BEF264';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = Math.min(0.55, p.alpha * 0.65);
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 5, sy + 16 * (0.6 + p.depth * 0.6));
          ctx.stroke();
        }
      }
    } else if (weather === 'embers') {
      const heatGlow = ctx.createLinearGradient(0, height * 0.65, 0, height);
      heatGlow.addColorStop(0, 'rgba(249, 115, 22, 0)');
      heatGlow.addColorStop(1, 'rgba(249, 115, 22, 0.18)');
      ctx.fillStyle = heatGlow;
      ctx.fillRect(0, height * 0.65, width, height * 0.35);

      for (let i = 0; i < 85; i++) {
        const p = this.weatherParticles[i];
        const sx = p.nx * width;
        const sy = p.ny * height;
        const pulse = 0.55 + 0.45 * Math.sin(this.clockTime * 6 + p.phase);
        ctx.globalAlpha = Math.min(0.92, p.alpha * pulse);
        ctx.fillStyle = i % 3 === 0 ? '#FDE047' : '#FB923C';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.3 + p.size * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather === 'dust') {
      const sandHaze = ctx.createLinearGradient(0, height * 0.45, 0, height);
      sandHaze.addColorStop(0, 'rgba(251, 146, 60, 0)');
      sandHaze.addColorStop(1, 'rgba(245, 158, 11, 0.14)');
      ctx.fillStyle = sandHaze;
      ctx.fillRect(0, height * 0.45, width, height * 0.55);

      const gustStrength = 1 + Math.max(0, Math.sin(this.clockTime * 0.72)) * 0.85;
      for (let i = 0; i < this.weatherParticles.length; i++) {
        const p = this.weatherParticles[i];
        const sx = p.nx * width;
        const sy = p.ny * height;

        if (i % 3 === 0) {
          const streakLen = (14 + p.depth * 26) * gustStrength;
          ctx.globalAlpha = Math.min(0.45, p.alpha * 0.52);
          ctx.strokeStyle = i % 6 === 0 ? '#FDE68A' : '#FDBA74';
          ctx.lineWidth = 1 + p.depth * 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + streakLen, sy - streakLen * 0.11);
          ctx.stroke();
        } else {
          const radius = 1 + p.size * 1.7 * p.depth;
          ctx.globalAlpha = Math.min(0.75, p.alpha * 0.72);
          ctx.fillStyle = i % 2 === 0 ? '#FDE68A' : '#FDBA74';
          ctx.beginPath();
          ctx.arc(sx, sy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (weather === 'breeze') {
      for (let i = 0; i < 42; i++) {
        const p = this.weatherParticles[i];
        const sx = p.nx * width;
        const sy = p.ny * height;
        ctx.globalAlpha = p.alpha * 0.42;
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.arc(sx, sy, 1 + p.size * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let i = 0; i < 48; i++) {
        const p = this.weatherParticles[i];
        const sx = p.nx * width;
        const sy = p.ny * height;
        ctx.globalAlpha = p.alpha * 0.4;
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(sx, sy, 0.9 + p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawClouds(ctx: CanvasRenderingContext2D, width: number, height: number, alpha = 1): void {
    ctx.save();
    const drift = this.camX * 3.5 + this.clockTime * 8;
    for (let i = 0; i < 6; i++) {
      const span = width + 320;
      const cx = (((i * 290 - drift) % span) + span) % span - 160;
      const cy = height * (0.12 + (i % 3) * 0.08);
      const r = 24 + (i % 3) * 10;
      const cloudGrad = ctx.createLinearGradient(0, cy - r * 1.1, 0, cy + r * 0.8);
      cloudGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.56 * alpha).toFixed(2)})`);
      cloudGrad.addColorStop(1, `rgba(226, 232, 240, ${(0.22 * alpha).toFixed(2)})`);
      ctx.fillStyle = cloudGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.9, cy - r * 0.25, r * 0.85, 0, Math.PI * 2);
      ctx.arc(cx + r * 1.85, cy + r * 0.05, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParallaxRidge(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    color: string,
    bottomFadeColor: string,
    parallax: number,
    baseYRatio: number,
    amp: number,
    freq: number
  ): void {
    const ridgeGrad = ctx.createLinearGradient(0, height * baseYRatio - amp * 1.6, 0, height * 0.94);
    ridgeGrad.addColorStop(0, color);
    ridgeGrad.addColorStop(1, bottomFadeColor);
    ctx.fillStyle = ridgeGrad;
    ctx.beginPath();
    ctx.moveTo(0, height);
    const offset = this.camX * parallax * 26;
    const step = 26;
    const ridgePts: Array<{ x: number; y: number }> = [];
    for (let sx = 0; sx <= width + step; sx += step) {
      const wx = sx + offset;
      const h =
        Math.sin(wx * freq) * amp +
        Math.sin(wx * freq * 2.3 + 1.4) * (amp * 0.42) +
        Math.cos(wx * freq * 0.5) * (amp * 0.5);
      const ry = height * baseYRatio - h;
      ridgePts.push({ x: sx, y: ry });
      ctx.lineTo(sx, ry);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit ridge crest highlight
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < ridgePts.length; i++) {
      if (i === 0) ctx.moveTo(ridgePts[i].x, ridgePts[i].y);
      else ctx.lineTo(ridgePts[i].x, ridgePts[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawProp(
    ctx: CanvasRenderingContext2D,
    prop: TerrainProp,
    wx2sx: (x: number) => number,
    wy2sy: (y: number) => number,
    scale: number
  ): void {
    const sx = wx2sx(prop.x);
    const sy = wy2sy(prop.y);
    const s = scale * prop.scale;

    ctx.save();
    ctx.translate(sx, sy);

    if (prop.kind === 'tree') {
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(-s * 0.14, -s * 0.7, s * 0.28, s * 0.8);
      ctx.fillStyle = this.stage.accentPropColor;
      ctx.beginPath();
      ctx.moveTo(0, -s * 2.5);
      ctx.lineTo(-s * 0.85, -s * 0.65);
      ctx.lineTo(s * 0.85, -s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = this.stage.id === 'arctic' ? '#0F766E' : '#3B7A3E';
      ctx.beginPath();
      ctx.moveTo(0, -s * 3.1);
      ctx.lineTo(-s * 0.65, -s * 1.45);
      ctx.lineTo(s * 0.65, -s * 1.45);
      ctx.closePath();
      ctx.fill();

      if (this.stage.id === 'arctic') {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(0, -s * 3.12);
        ctx.lineTo(-s * 0.34, -s * 2.25);
        ctx.lineTo(s * 0.34, -s * 2.25);
        ctx.closePath();
        ctx.fill();
      }
    } else if (prop.kind === 'palm') {
      // Jungle tropical palm tree
      ctx.strokeStyle = '#6D4C41';
      ctx.lineWidth = Math.max(3, s * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 0.28, -s * 1.4, s * 0.1, -s * 2.7);
      ctx.stroke();

      ctx.fillStyle = '#16A34A';
      for (let f = -2; f <= 2; f++) {
        ctx.save();
        ctx.translate(s * 0.1, -s * 2.7);
        ctx.rotate(f * 0.52);
        ctx.beginPath();
        ctx.ellipse(s * 0.55, 0, s * 0.65, s * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (prop.kind === 'vent') {
      // Volcanic basalt fumarole with glowing magma pool
      ctx.fillStyle = '#1C1917';
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, s * 0.1);
      ctx.lineTo(-s * 0.35, -s * 0.68);
      ctx.lineTo(s * 0.35, -s * 0.68);
      ctx.lineTo(s * 0.72, s * 0.1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.68, s * 0.3, s * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'cactus') {
      ctx.fillStyle = this.stage.accentPropColor;
      ctx.beginPath();
      ctx.roundRect(-s * 0.16, -s * 1.9, s * 0.32, s * 2.0, s * 0.16);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-s * 0.58, -s * 1.35, s * 0.45, s * 0.22, s * 0.1);
      ctx.roundRect(-s * 0.58, -s * 1.75, s * 0.22, s * 0.55, s * 0.1);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(s * 0.12, -s * 1.15, s * 0.45, s * 0.22, s * 0.1);
      ctx.roundRect(s * 0.35, -s * 1.55, s * 0.22, s * 0.55, s * 0.1);
      ctx.fill();
    } else if (prop.kind === 'bush') {
      ctx.fillStyle = this.stage.surfaceColor;
      ctx.beginPath();
      ctx.arc(-s * 0.35, -s * 0.2, s * 0.38, 0, Math.PI * 2);
      ctx.arc(s * 0.3, -s * 0.18, s * 0.34, 0, Math.PI * 2);
      ctx.arc(0, -s * 0.38, s * 0.44, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'crater') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.08, s * 0.9, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle =
        this.stage.id === 'canyon'
          ? '#9C4B32'
          : this.stage.id === 'arctic'
          ? '#7DD3FC'
          : this.stage.id === 'volcano'
          ? '#44403C'
          : '#64748B';
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, s * 0.1);
      ctx.lineTo(-s * 0.35, -s * 0.45);
      ctx.lineTo(s * 0.15, -s * 0.52);
      ctx.lineTo(s * 0.55, s * 0.1);
      ctx.closePath();
      ctx.fill();

      if (this.stage.id === 'arctic') {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(-s * 0.35, -s * 0.45);
        ctx.lineTo(s * 0.15, -s * 0.52);
        ctx.lineTo(s * 0.24, -s * 0.26);
        ctx.lineTo(-s * 0.28, -s * 0.24);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawDistanceMarkers(
    ctx: CanvasRenderingContext2D,
    minWorldX: number,
    maxWorldX: number,
    wx2sx: (x: number) => number,
    wy2sy: (y: number) => number,
    scale: number
  ): void {
    const firstMark = Math.max(100, Math.floor((minWorldX - 4) / 100) * 100);
    for (let m = firstMark; m <= maxWorldX + 10; m += 100) {
      const wx = m + 4;
      const wy = this.terrain.getHeight(wx);
      const sx = wx2sx(wx);
      const sy = wy2sy(wy);

      ctx.save();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 4);
      ctx.lineTo(sx, sy - scale * 2.1);
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(sx, sy - scale * 2.1);
      ctx.lineTo(sx + scale * 1.55, sy - scale * 1.75);
      ctx.lineTo(sx, sy - scale * 1.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.font = `800 ${Math.max(10, Math.round(scale * 0.36))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${m}m`, sx + 5, sy - scale * 1.74);
      ctx.restore();
    }

    if (this.bestDistance >= 15) {
      const bx = this.bestDistance + 4;
      if (bx >= minWorldX - 4 && bx <= maxWorldX + 4) {
        const by = this.terrain.getHeight(bx);
        const sx = wx2sx(bx);
        const sy = wy2sy(by);
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 4);
        ctx.lineTo(sx, sy - scale * 2.5);
        ctx.stroke();

        ctx.fillStyle = '#0EA5E9';
        ctx.beginPath();
        ctx.roundRect(sx, sy - scale * 2.5, scale * 1.85, scale * 0.65, 4);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.max(10, Math.round(scale * 0.32))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`BEST ${this.bestDistance}m`, sx + scale * 0.92, sy - scale * 2.17);
        ctx.restore();
      }
    }
  }

  private drawTerrain(
    ctx: CanvasRenderingContext2D,
    minWorldX: number,
    maxWorldX: number,
    canvasHeight: number,
    wx2sx: (x: number) => number,
    wy2sy: (y: number) => number,
    scale: number
  ): void {
    const step = 0.45;
    const startX = Math.floor(minWorldX / step) * step;
    const points: Array<{ sx: number; sy: number; wx: number }> = [];

    for (let wx = startX; wx <= maxWorldX + step; wx += step) {
      const wy = this.terrain.getHeight(wx);
      points.push({ sx: wx2sx(wx), sy: wy2sy(wy), wx });
    }
    if (points.length < 2) return;

    const soilGrad = ctx.createLinearGradient(0, points[0].sy - 40, 0, canvasHeight);
    soilGrad.addColorStop(0, this.stage.soilTop);
    soilGrad.addColorStop(0.42, this.stage.soilDeep);
    soilGrad.addColorStop(1, '#090D16');

    ctx.fillStyle = soilGrad;
    ctx.beginPath();
    ctx.moveTo(points[0].sx, points[0].sy);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].sx, points[i].sy);
    }
    ctx.lineTo(points[points.length - 1].sx, canvasHeight + 40);
    ctx.lineTo(points[0].sx, canvasHeight + 40);
    ctx.closePath();
    ctx.fill();

    // Rich bedrock strata bands
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    const bandOffset = scale * 0.9;
    ctx.moveTo(points[0].sx, points[0].sy + bandOffset);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(
        points[i].sx,
        points[i].sy + bandOffset + Math.sin(points[i].wx * 0.42) * scale * 0.16
      );
    }
    ctx.lineTo(points[points.length - 1].sx, canvasHeight + 40);
    ctx.lineTo(points[0].sx, canvasHeight + 40);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    const deepOffset = scale * 2.15;
    ctx.moveTo(points[0].sx, points[0].sy + deepOffset);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(
        points[i].sx,
        points[i].sy + deepOffset + Math.cos(points[i].wx * 0.3) * scale * 0.22
      );
    }
    ctx.lineTo(points[points.length - 1].sx, canvasHeight + 40);
    ctx.lineTo(points[0].sx, canvasHeight + 40);
    ctx.closePath();
    ctx.fill();

    // Embedded geological pebbles & mineral highlights
    ctx.save();
    const rockStart = Math.floor(minWorldX / 2.2) * 2.2;
    for (let rx = rockStart; rx <= maxWorldX; rx += 2.2) {
      const hash = Math.abs(Math.sin(rx * 12.9898) * 43758.5453) % 1;
      const ry = this.terrain.getHeight(rx) - 0.85 - hash * 1.9;
      const sx = wx2sx(rx + (hash - 0.5) * 0.8);
      const sy = wy2sy(ry);
      const rPx = Math.max(2.5, scale * (0.12 + (hash % 0.14)));
      ctx.fillStyle =
        this.stage.id === 'volcano' && hash > 0.72
          ? 'rgba(249, 115, 22, 0.36)'
          : 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, rPx * 1.35, rPx * 0.85, hash * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Deep bevel shadow directly below the top surface layer
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = Math.max(9, scale * 0.46);
    ctx.beginPath();
    ctx.moveTo(points[0].sx, points[0].sy + scale * 0.24);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].sx, points[i].sy + scale * 0.24);
    }
    ctx.stroke();

    // Primary surface rim (turf / sandstone / snow / basalt / regolith)
    ctx.strokeStyle = this.stage.surfaceColor;
    ctx.lineWidth = Math.max(8, scale * 0.42);
    ctx.beginPath();
    ctx.moveTo(points[0].sx, points[0].sy + scale * 0.12);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].sx, points[i].sy + scale * 0.12);
    }
    ctx.stroke();

    // Crisp illuminated edge top-sheen
    ctx.strokeStyle = this.stage.surfaceHighlight;
    ctx.lineWidth = Math.max(2.5, scale * 0.12);
    ctx.beginPath();
    ctx.moveTo(points[0].sx, points[0].sy - scale * 0.02);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].sx, points[i].sy - scale * 0.02);
    }
    ctx.stroke();

    // Fine surface tufts along grassy/jungle/arctic slopes
    if (this.stage.id === 'countryside' || this.stage.id === 'jungle' || this.stage.id === 'arctic') {
      ctx.strokeStyle = this.stage.surfaceHighlight;
      ctx.lineWidth = Math.max(1.5, scale * 0.06);
      const tuftStart = Math.floor(minWorldX / 1.4) * 1.4;
      ctx.beginPath();
      for (let tx = tuftStart; tx <= maxWorldX; tx += 1.4) {
        const ty = this.terrain.getHeight(tx);
        const sx = wx2sx(tx);
        const sy = wy2sy(ty);
        const tilt = Math.sin(tx * 3.7) * scale * 0.1;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + tilt, sy - scale * 0.22);
      }
      ctx.stroke();
    }
  }

  private drawPickup(
    ctx: CanvasRenderingContext2D,
    item: PickupItem,
    wx2sx: (x: number) => number,
    wy2sy: (y: number) => number,
    scale: number
  ): void {
    const bob = Math.sin(this.clockTime * 3.8 + item.bobPhase) * 0.12;
    const sx = wx2sx(item.x);
    const sy = wy2sy(item.y + bob);

    ctx.save();
    ctx.translate(sx, sy);

    if (item.kind === 'coin') {
      const r = scale * 0.43;
      const coinRimGrad = ctx.createLinearGradient(-r, -r, r, r);
      coinRimGrad.addColorStop(0, '#FDE047');
      coinRimGrad.addColorStop(0.55, '#F59E0B');
      coinRimGrad.addColorStop(1, '#B45309');

      ctx.fillStyle = coinRimGrad;
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(1.8, scale * 0.06);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const coinFaceGrad = ctx.createRadialGradient(-r * 0.26, -r * 0.26, r * 0.1, 0, 0, r * 0.78);
      coinFaceGrad.addColorStop(0, '#FEF9C3');
      coinFaceGrad.addColorStop(0.65, '#FACC15');
      coinFaceGrad.addColorStop(1, '#EAB308');
      ctx.fillStyle = coinFaceGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#92400E';
      ctx.font = `800 ${Math.max(9, Math.round(r * 0.88))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(item.value), 0, 0.5);
    } else if (item.kind === 'nitro') {
      const w = scale * 0.64;
      const h = scale * 1.02;

      const pulse = 0.24 + 0.14 * Math.sin(this.clockTime * 6.5);
      ctx.fillStyle = `rgba(249, 115, 22, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, scale * 0.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0284C7';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(2, scale * 0.065);
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h * 0.4, w, h * 0.85, scale * 0.16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.roundRect(-w * 0.22, -h * 0.58, w * 0.44, h * 0.2, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(w * 0.06, -h * 0.24);
      ctx.lineTo(-w * 0.22, h * 0.04);
      ctx.lineTo(-w * 0.02, h * 0.04);
      ctx.lineTo(-w * 0.1, h * 0.3);
      ctx.lineTo(w * 0.22, -h * 0.02);
      ctx.lineTo(w * 0.02, -h * 0.02);
      ctx.closePath();
      ctx.fill();
    } else if (item.kind === 'magnet') {
      const pulse = 0.24 + 0.14 * Math.sin(this.clockTime * 5.8);
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, scale * 0.82, 0, Math.PI * 2);
      ctx.fill();

      // Horseshoe Magnet U-arc
      const r = scale * 0.38;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = Math.max(4, scale * 0.2);
      ctx.beginPath();
      ctx.arc(0, scale * 0.05, r, Math.PI, 0, false);
      ctx.stroke();

      // Silver pole tips
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-r - scale * 0.1, scale * 0.05, scale * 0.2, scale * 0.24);
      ctx.fillRect(r - scale * 0.1, scale * 0.05, scale * 0.2, scale * 0.24);
    } else if (item.kind === 'shield') {
      const pulse = 0.24 + 0.14 * Math.sin(this.clockTime * 5.8);
      ctx.fillStyle = `rgba(52, 211, 153, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, scale * 0.84, 0, Math.PI * 2);
      ctx.fill();

      const w = scale * 0.44;
      const h = scale * 0.52;
      ctx.fillStyle = '#10B981';
      ctx.strokeStyle = '#ECFDF5';
      ctx.lineWidth = Math.max(2, scale * 0.065);
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(w, -h * 0.5);
      ctx.lineTo(w * 0.78, h * 0.45);
      ctx.lineTo(0, h);
      ctx.lineTo(-w * 0.78, h * 0.45);
      ctx.lineTo(-w, -h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const w = scale * 0.82;
      const h = scale * 0.96;

      const pulse = 0.25 + 0.12 * Math.sin(this.clockTime * 5);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, scale * 0.78, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = Math.max(2, scale * 0.065);
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, scale * 0.12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(-w * 0.28, -h * 0.36, w * 0.34, h * 0.14, 2);
      ctx.fill();

      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(w * 0.14, -h * 0.62, w * 0.22, h * 0.16, 2);
      ctx.fill();

      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = Math.max(1.5, scale * 0.055);
      ctx.beginPath();
      ctx.moveTo(-w * 0.24, -h * 0.04);
      ctx.lineTo(w * 0.24, h * 0.3);
      ctx.moveTo(w * 0.24, -h * 0.04);
      ctx.lineTo(-w * 0.24, h * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawVehicle(
    ctx: CanvasRenderingContext2D,
    wx2sx: (x: number) => number,
    wy2sy: (y: number) => number,
    scale: number
  ): void {
    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);
    const offsets = [this.vehicle.rearOffset, this.vehicle.frontOffset];

    // Power-up Auras (Magnet ring & Shield bubble)
    const cx = wx2sx(this.x);
    const cy = wy2sy(this.y);
    if (this.magnetTimer > 0 && !this.crashed) {
      ctx.save();
      const pulse = 1 + Math.sin(this.clockTime * 8) * 0.07;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 2.1 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (this.hasShield && !this.crashed) {
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy - scale * 0.25, scale * 1.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 1. Suspension struts (slimmer fork tubes for Cycle, twin coil-overs for cars/trucks)
    if (this.vehicleId !== 'cycle') {
      for (let i = 0; i < 2; i++) {
        const mx = this.x + offsets[i] * cosA;
        const my = this.y + offsets[i] * sinA;
        const msx = wx2sx(mx);
        const msy = wy2sy(my);
        const wsx = wx2sx(this.wheels[i].worldX);
        const wsy = wy2sy(this.wheels[i].worldY);

        ctx.save();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = Math.max(3, scale * 0.14);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(msx, msy);
        ctx.lineTo(wsx, wsy);
        ctx.stroke();

        const dx = wsx - msx;
        const dy = wsy - msy;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const coils = 5;
        ctx.strokeStyle = this.customization.accentColor;
        ctx.lineWidth = Math.max(1.8, scale * 0.075);
        ctx.beginPath();
        for (let c = 0; c <= coils; c++) {
          const t = 0.18 + (c / coils) * 0.64;
          const side = c % 2 === 0 ? -1 : 1;
          const amp = c === 0 || c === coils ? 0 : scale * 0.12;
          const px = msx + dx * t + nx * side * amp;
          const py = msy + dy * t + ny * side * amp;
          if (c === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // Sleek front bicycle fork & rear stays connecting frame to axles
      const seatAnchorX = this.x - 0.18 * cosA - 0.34 * sinA;
      const seatAnchorY = this.y - 0.18 * sinA + 0.34 * cosA;
      const stemAnchorX = this.x + 0.56 * cosA - 0.42 * sinA;
      const stemAnchorY = this.y + 0.56 * sinA + 0.42 * cosA;
      const rearWsx = wx2sx(this.wheels[0].worldX);
      const rearWsy = wy2sy(this.wheels[0].worldY);
      const frontWsx = wx2sx(this.wheels[1].worldX);
      const frontWsy = wy2sy(this.wheels[1].worldY);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = this.customization.primaryColor;
      ctx.lineWidth = Math.max(2.2, scale * 0.085);
      ctx.beginPath();
      ctx.moveTo(wx2sx(seatAnchorX), wy2sy(seatAnchorY));
      ctx.lineTo(rearWsx, rearWsy);
      ctx.stroke();

      ctx.strokeStyle = this.customization.accentColor;
      ctx.lineWidth = Math.max(2.4, scale * 0.095);
      ctx.beginPath();
      ctx.moveTo(wx2sx(stemAnchorX), wy2sy(stemAnchorY));
      ctx.lineTo(frontWsx, frontWsy);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Chassis & Driver
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.angle);
    ctx.scale(scale, scale);

    if (this.nitroActiveTimer > 0 && this.fuel > 0 && !this.crashed) {
      this.drawNitroFlame(ctx);
    }

    if (this.vehicleId === 'jeep') {
      this.drawJeepBody(ctx);
    } else if (this.vehicleId === 'cycle') {
      this.drawCycleBody(ctx);
    } else if (this.vehicleId === 'moto') {
      this.drawMotoBody(ctx);
    } else if (this.vehicleId === 'thar') {
      this.drawTharBody(ctx);
    } else if (this.vehicleId === 'buggy') {
      this.drawBuggyBody(ctx);
    } else if (this.vehicleId === 'bus') {
      this.drawBusBody(ctx);
    } else if (this.vehicleId === 'monster') {
      this.drawMonsterBody(ctx);
    } else if (this.vehicleId === 'bugatti') {
      this.drawBugattiBody(ctx);
    } else if (this.vehicleId === 'tank') {
      this.drawTankBody(ctx);
    } else {
      this.drawF1Body(ctx);
    }

    ctx.restore();

    // 3. Wheels or Caterpillar Track Belt (Tank)
    if (this.vehicleId === 'tank') {
      this.drawTankTracks(
        ctx,
        wx2sx(this.wheels[0].worldX),
        wy2sy(this.wheels[0].worldY),
        wx2sx(this.wheels[1].worldX),
        wy2sy(this.wheels[1].worldY),
        this.vehicle.wheelRadius * scale,
        this.wheels[0].spinAngle
      );
    } else {
      for (let i = 0; i < 2; i++) {
        this.drawWheel(
          ctx,
          wx2sx(this.wheels[i].worldX),
          wy2sy(this.wheels[i].worldY),
          this.vehicle.wheelRadius * scale,
          this.wheels[i].spinAngle
        );
      }
    }
  }

  private drawNitroFlame(ctx: CanvasRenderingContext2D): void {
    const flicker = Math.sin(this.clockTime * 55) * 0.24 + Math.cos(this.clockTime * 37) * 0.14;
    const len = 1.15 + flicker;
    const baseY = -0.18;
    const baseX = -1.36;

    ctx.fillStyle = 'rgba(249, 115, 22, 0.88)';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY - 0.22);
    ctx.lineTo(baseX - len, baseY);
    ctx.lineTo(baseX, baseY + 0.22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(250, 204, 21, 0.95)';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY - 0.14);
    ctx.lineTo(baseX - len * 0.72, baseY);
    ctx.lineTo(baseX, baseY + 0.14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY - 0.08);
    ctx.lineTo(baseX - len * 0.38, baseY);
    ctx.lineTo(baseX, baseY + 0.08);
    ctx.closePath();
    ctx.fill();
  }

  private drawDriver(ctx: CanvasRenderingContext2D, hx: number, hy: number, helmetColor: string): void {
    const y = -hy;
    const lean = Math.max(-0.18, Math.min(0.18, -this.vx * 0.008));

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(hx - 0.16, y + 0.16, 0.34, 0.42, 0.08);
    ctx.fill();

    const wave = Math.sin(this.clockTime * 14 + this.x * 2) * 0.06;
    ctx.strokeStyle = this.customization.accentColor;
    ctx.lineWidth = 0.09;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 0.06, y + 0.18);
    ctx.quadraticCurveTo(hx - 0.32, y + 0.16 + wave, hx - 0.52, y + 0.24 - wave);
    ctx.stroke();

    ctx.save();
    ctx.translate(hx + lean, y);
    ctx.fillStyle = helmetColor;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.055;
    ctx.beginPath();
    ctx.arc(0, 0, 0.23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.roundRect(0.02, -0.1, 0.21, 0.13, 0.04);
    ctx.fill();
    ctx.restore();
  }

  private drawDecalInsideCurrentPath(
    ctx: CanvasRenderingContext2D,
    xMin: number,
    xMax: number,
    yMin: number,
    yMax: number
  ): void {
    const { decal, decalColor, accentColor } = this.customization;
    if (decal === 'none') return;
    const w = xMax - xMin;
    const h = yMax - yMin;
    const midY = yMin + h * 0.5;

    ctx.save();
    ctx.clip();

    if (decal === 'stripe') {
      ctx.fillStyle = decalColor;
      ctx.fillRect(xMin - 0.1, midY - h * 0.16, w + 0.2, h * 0.24);
      ctx.fillStyle = accentColor;
      ctx.fillRect(xMin - 0.1, midY + h * 0.13, w + 0.2, h * 0.1);
    } else if (decal === 'flames') {
      ctx.fillStyle = decalColor;
      ctx.beginPath();
      ctx.moveTo(xMax, yMin + h * 0.16);
      ctx.quadraticCurveTo(xMin + w * 0.58, yMin + h * 0.04, xMin + w * 0.18, yMin + h * 0.32);
      ctx.quadraticCurveTo(xMin + w * 0.48, yMin + h * 0.44, xMin + w * 0.1, yMin + h * 0.6);
      ctx.quadraticCurveTo(xMin + w * 0.48, yMin + h * 0.68, xMin + w * 0.24, yMin + h * 0.88);
      ctx.quadraticCurveTo(xMin + w * 0.62, yMin + h * 0.88, xMax, yMin + h * 0.74);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(xMax, yMin + h * 0.32);
      ctx.quadraticCurveTo(xMin + w * 0.66, yMin + h * 0.26, xMin + w * 0.42, yMin + h * 0.48);
      ctx.quadraticCurveTo(xMin + w * 0.62, yMin + h * 0.66, xMax, yMin + h * 0.58);
      ctx.closePath();
      ctx.fill();
    } else if (decal === 'lightning') {
      ctx.fillStyle = decalColor;
      ctx.beginPath();
      ctx.moveTo(xMin + w * 0.12, yMin + h * 0.74);
      ctx.lineTo(xMin + w * 0.47, yMin + h * 0.16);
      ctx.lineTo(xMin + w * 0.52, yMin + h * 0.45);
      ctx.lineTo(xMin + w * 0.9, yMin + h * 0.18);
      ctx.lineTo(xMin + w * 0.55, yMin + h * 0.82);
      ctx.lineTo(xMin + w * 0.5, yMin + h * 0.54);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(xMin + w * 0.24, yMin + h * 0.72);
      ctx.lineTo(xMin + w * 0.49, yMin + h * 0.3);
      ctx.lineTo(xMin + w * 0.53, yMin + h * 0.5);
      ctx.lineTo(xMin + w * 0.78, yMin + h * 0.32);
      ctx.lineTo(xMin + w * 0.54, yMin + h * 0.72);
      ctx.lineTo(xMin + w * 0.5, yMin + h * 0.54);
      ctx.closePath();
      ctx.fill();
    } else if (decal === 'checkered') {
      const cols = 8;
      const cellW = w / cols;
      const cellH = h * 0.22;
      const startY = midY - cellH;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < 2; r++) {
          ctx.fillStyle = (c + r) % 2 === 0 ? decalColor : accentColor;
          ctx.globalAlpha = (c + r) % 2 === 0 ? 0.95 : 0.45;
          ctx.fillRect(xMin + c * cellW, startY + r * cellH, cellW + 0.01, cellH);
        }
      }
      ctx.globalAlpha = 1;
    } else if (decal === 'camo') {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = decalColor;
      ctx.beginPath();
      ctx.moveTo(xMin + w * 0.06, yMin + h * 0.16);
      ctx.lineTo(xMin + w * 0.35, yMin + h * 0.06);
      ctx.lineTo(xMin + w * 0.43, yMin + h * 0.45);
      ctx.lineTo(xMin + w * 0.15, yMin + h * 0.58);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(xMin + w * 0.48, yMin + h * 0.26);
      ctx.lineTo(xMin + w * 0.75, yMin + h * 0.12);
      ctx.lineTo(xMin + w * 0.83, yMin + h * 0.56);
      ctx.lineTo(xMin + w * 0.56, yMin + h * 0.7);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = decalColor;
      ctx.beginPath();
      ctx.moveTo(xMin + w * 0.26, yMin + h * 0.56);
      ctx.lineTo(xMin + w * 0.54, yMin + h * 0.48);
      ctx.lineTo(xMin + w * 0.58, yMin + h * 0.94);
      ctx.lineTo(xMin + w * 0.24, yMin + h * 0.92);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(xMin + w * 0.72, yMin + h * 0.54);
      ctx.lineTo(xMin + w * 0.98, yMin + h * 0.38);
      ctx.lineTo(xMin + w * 0.96, yMin + h * 0.88);
      ctx.lineTo(xMin + w * 0.68, yMin + h * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private createMetallicFill(
    ctx: CanvasRenderingContext2D,
    topY: number,
    botY: number,
    color = this.customization.primaryColor
  ): CanvasGradient {
    const grad = ctx.createLinearGradient(0, topY, 0, botY);
    grad.addColorStop(0, lerpHex(color, '#FFFFFF', 0.28));
    grad.addColorStop(0.42, color);
    grad.addColorStop(1, lerpHex(color, '#020617', 0.34));
    return grad;
  }

  private drawJeepBody(ctx: CanvasRenderingContext2D): void {
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#F8FAFC');

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 0.085;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-1.05, -0.32);
    ctx.lineTo(-0.88, -1.16);
    ctx.lineTo(0.28, -1.16);
    ctx.lineTo(0.55, -0.45);
    ctx.stroke();

    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(0.32, -0.45);
    ctx.lineTo(0.42, -0.95);
    ctx.stroke();

    const traceJeepBody = () => {
      ctx.beginPath();
      ctx.moveTo(-1.44, -0.1);
      ctx.lineTo(-1.38, -0.52);
      ctx.lineTo(0.32, -0.52);
      ctx.lineTo(0.45, -0.56);
      ctx.lineTo(1.38, -0.46);
      ctx.lineTo(1.48, -0.1);
      ctx.lineTo(1.36, 0.12);
      ctx.lineTo(-1.38, 0.12);
      ctx.closePath();
    };

    traceJeepBody();
    ctx.fillStyle = this.createMetallicFill(ctx, -0.56, 0.12);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -1.44, 1.48, -0.56, 0.12);

    traceJeepBody();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 0.065;
    ctx.stroke();

    // Taillight & glowing headlight
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.roundRect(-1.44, -0.42, 0.1, 0.18, 0.03);
    ctx.fill();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(1.42, -0.28, 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-1.62, -0.62, 0.24, 0.62, 0.07);
    ctx.fill();
  }

  private drawCycleBody(ctx: CanvasRenderingContext2D): void {
    // Rider helmet & forward-leaning cyclist posture
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#38BDF8');

    // Cyclist arm reaching to handlebar
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.095;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.08, -0.82);
    ctx.lineTo(0.56, -0.62);
    ctx.stroke();

    // Diamond bicycle frame painted in custom primary + decal accent
    const traceFramePanel = () => {
      ctx.beginPath();
      ctx.moveTo(-0.18, -0.34);
      ctx.lineTo(0.54, -0.42);
      ctx.lineTo(0.46, -0.24);
      ctx.lineTo(-0.04, 0.05);
      ctx.closePath();
    };
    traceFramePanel();
    ctx.fillStyle = this.createMetallicFill(ctx, -0.42, 0.05);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -0.18, 0.54, -0.42, 0.05);

    ctx.strokeStyle = this.customization.primaryColor;
    ctx.lineWidth = 0.085;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.88, 0.02);
    ctx.lineTo(-0.18, -0.38);
    ctx.lineTo(0.54, -0.44);
    ctx.lineTo(-0.05, 0.06);
    ctx.closePath();
    ctx.moveTo(-0.18, -0.38);
    ctx.lineTo(-0.26, -0.54);
    ctx.stroke();

    // Seat & stem + handlebar
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-0.44, -0.62, 0.34, 0.1, 0.04);
    ctx.fill();

    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.065;
    ctx.beginPath();
    ctx.moveTo(0.54, -0.44);
    ctx.lineTo(0.56, -0.66);
    ctx.lineTo(0.7, -0.64);
    ctx.stroke();

    // Spinning crankset gear
    ctx.save();
    ctx.translate(-0.04, 0.06);
    ctx.rotate(this.wheels[0].spinAngle);
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.arc(0, 0, 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = this.customization.accentColor;
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    ctx.moveTo(-0.2, 0);
    ctx.lineTo(0.2, 0);
    ctx.stroke();
    ctx.restore();
  }

  private drawMotoBody(ctx: CanvasRenderingContext2D): void {
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#FACC15');

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 0.09;
    ctx.beginPath();
    ctx.moveTo(-0.92, 0.02);
    ctx.lineTo(-0.18, -0.42);
    ctx.lineTo(0.48, -0.52);
    ctx.lineTo(0.88, -0.05);
    ctx.stroke();

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 0.11;
    ctx.beginPath();
    ctx.moveTo(-0.1, -0.18);
    ctx.lineTo(-1.08, -0.34);
    ctx.stroke();

    const traceMotoBody = () => {
      ctx.beginPath();
      ctx.moveTo(-0.92, -0.44);
      ctx.lineTo(-0.22, -0.56);
      ctx.lineTo(0.28, -0.78);
      ctx.lineTo(0.75, -0.62);
      ctx.lineTo(0.45, -0.22);
      ctx.lineTo(-0.55, -0.24);
      ctx.closePath();
    };

    traceMotoBody();
    ctx.fillStyle = this.createMetallicFill(ctx, -0.78, -0.22);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -0.92, 0.75, -0.78, -0.22);

    traceMotoBody();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.06;
    ctx.stroke();

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(0.48, -0.56);
    ctx.lineTo(0.38, -0.92);
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0.78, -0.56, 0.075, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawTharBody(ctx: CanvasRenderingContext2D): void {
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#F8FAFC');

    // Hardtop rear SUV canopy
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.065;
    ctx.beginPath();
    ctx.moveTo(-1.32, -0.52);
    ctx.lineTo(-1.26, -1.24);
    ctx.lineTo(0.34, -1.24);
    ctx.lineTo(0.56, -0.54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tinted SUV side windows with glass sheen
    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-1.14, -1.12, 0.62, 0.48, 0.05);
    ctx.roundRect(-0.42, -1.12, 0.78, 0.48, 0.05);
    ctx.fill();

    // Main boxy Thar body + upright hood
    const traceTharBody = () => {
      ctx.beginPath();
      ctx.moveTo(-1.42, -0.08);
      ctx.lineTo(-1.42, -0.56);
      ctx.lineTo(0.56, -0.56);
      ctx.lineTo(1.48, -0.5);
      ctx.lineTo(1.52, -0.06);
      ctx.lineTo(1.42, 0.14);
      ctx.lineTo(-1.38, 0.14);
      ctx.closePath();
    };

    traceTharBody();
    ctx.fillStyle = this.createMetallicFill(ctx, -0.56, 0.14);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -1.42, 1.52, -0.56, 0.14);

    // Flared black off-road wheel arches
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-1.54, -0.2, 0.76, 0.26, 0.08);
    ctx.roundRect(0.86, -0.2, 0.72, 0.26, 0.08);
    ctx.fill();

    traceTharBody();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.068;
    ctx.stroke();

    // Iconic slatted front grille + steel bullbar + rear spare wheel
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(1.38, -0.46, 0.14, 0.32);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-1.66, -0.82, 0.24, 0.72, 0.08);
    ctx.fill();

    // Round LED halo headlight & red taillight
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(1.46, -0.34, 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-1.44, -0.44, 0.08, 0.18);
  }

  private drawBuggyBody(ctx: CanvasRenderingContext2D): void {
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#38BDF8');

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.085;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-1.35, -0.18);
    ctx.lineTo(-0.92, -1.12);
    ctx.lineTo(0.18, -1.2);
    ctx.lineTo(1.22, -0.38);
    ctx.stroke();

    ctx.fillStyle = this.customization.accentColor;
    ctx.beginPath();
    ctx.moveTo(-1.55, -0.88);
    ctx.lineTo(-1.05, -0.82);
    ctx.lineTo(-1.12, -0.68);
    ctx.lineTo(-1.58, -0.74);
    ctx.closePath();
    ctx.fill();

    const traceBuggyBody = () => {
      ctx.beginPath();
      ctx.moveTo(-1.48, -0.05);
      ctx.lineTo(-1.32, -0.52);
      ctx.lineTo(0.25, -0.48);
      ctx.lineTo(1.56, -0.22);
      ctx.lineTo(1.48, 0.08);
      ctx.lineTo(-1.42, 0.12);
      ctx.closePath();
    };

    traceBuggyBody();
    ctx.fillStyle = this.createMetallicFill(ctx, -0.52, 0.12);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -1.48, 1.56, -0.52, 0.12);

    traceBuggyBody();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.065;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(1.48, -0.15, 0.085, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBusBody(ctx: CanvasRenderingContext2D): void {
    // Roof AC pods & destination board
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.roundRect(-1.15, -1.62, 0.72, 0.16, 0.05);
    ctx.roundRect(0.25, -1.62, 0.65, 0.16, 0.05);
    ctx.fill();
    ctx.stroke();

    // Long coach body shell
    const traceBusBody = () => {
      ctx.beginPath();
      ctx.moveTo(-2.12, 0.08);
      ctx.lineTo(-2.12, -1.34);
      ctx.quadraticCurveTo(-2.12, -1.5, -1.94, -1.5);
      ctx.lineTo(1.88, -1.5);
      ctx.quadraticCurveTo(2.12, -1.48, 2.14, -1.16);
      ctx.lineTo(2.16, -0.06);
      ctx.lineTo(2.06, 0.12);
      ctx.lineTo(-2.06, 0.12);
      ctx.closePath();
    };

    traceBusBody();
    ctx.fillStyle = this.createMetallicFill(ctx, -1.5, 0.12);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -2.12, 2.16, -1.5, 0.12);

    // Lower dark chassis skirt
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-2.04, -0.16, 4.1, 0.24);

    // Panoramic tinted passenger & driver windows
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-1.92, -1.28, 0.66, 0.56, 0.06);
    ctx.roundRect(-1.16, -1.28, 0.66, 0.56, 0.06);
    ctx.roundRect(-0.4, -1.28, 0.66, 0.56, 0.06);
    ctx.roundRect(0.36, -1.28, 0.66, 0.56, 0.06);
    ctx.roundRect(1.16, -1.28, 0.88, 0.64, 0.08);
    ctx.fill();

    // Subtle glass sheen across windows
    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.beginPath();
    ctx.roundRect(-1.88, -1.24, 0.58, 0.18, 0.04);
    ctx.roundRect(-1.12, -1.24, 0.58, 0.18, 0.04);
    ctx.roundRect(-0.36, -1.24, 0.58, 0.18, 0.04);
    ctx.roundRect(0.4, -1.24, 0.58, 0.18, 0.04);
    ctx.roundRect(1.2, -1.24, 0.78, 0.22, 0.04);
    ctx.fill();

    // Bus driver inside front cab
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#FACC15');

    // Outer bus outline
    traceBusBody();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.072;
    ctx.stroke();

    // Headlight & red taillights
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.roundRect(2.04, -0.44, 0.12, 0.22, 0.04);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.roundRect(-2.14, -0.48, 0.1, 0.24, 0.03);
    ctx.fill();
  }

  private drawMonsterBody(ctx: CanvasRenderingContext2D): void {
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#FACC15');

    // Pickup bed rollbar & roof lightbar
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.095;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-1.12, -0.52);
    ctx.lineTo(-0.68, -1.12);
    ctx.lineTo(-0.22, -1.12);
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-0.32, -1.2, 0.075, 0, Math.PI * 2);
    ctx.arc(-0.1, -1.2, 0.075, 0, Math.PI * 2);
    ctx.fill();

    const traceMonsterBody = () => {
      ctx.beginPath();
      ctx.moveTo(-1.55, -0.08);
      ctx.lineTo(-1.5, -0.56);
      ctx.lineTo(-0.55, -0.56);
      ctx.lineTo(-0.34, -1.06);
      ctx.lineTo(0.55, -1.06);
      ctx.lineTo(0.78, -0.56);
      ctx.lineTo(1.54, -0.46);
      ctx.lineTo(1.62, -0.08);
      ctx.lineTo(1.48, 0.12);
      ctx.lineTo(-1.46, 0.12);
      ctx.closePath();
    };

    traceMonsterBody();
    ctx.fillStyle = this.createMetallicFill(ctx, -1.06, 0.12);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -1.55, 1.62, -1.06, 0.12);

    // Cab window
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-0.24, -0.96);
    ctx.lineTo(0.46, -0.96);
    ctx.lineTo(0.64, -0.58);
    ctx.lineTo(-0.34, -0.58);
    ctx.closePath();
    ctx.fill();

    traceMonsterBody();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.07;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(1.56, -0.26, 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBugattiBody(ctx: CanvasRenderingContext2D): void {
    // Active raised rear wing spoiler
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(-1.66, -0.58);
    ctx.lineTo(-1.12, -0.62);
    ctx.lineTo(-1.18, -0.5);
    ctx.lineTo(-1.72, -0.48);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(-1.38, -0.52);
    ctx.lineTo(-1.34, -0.34);
    ctx.stroke();

    // Sculpted low hypercar body silhouette
    const traceBugattiBody = () => {
      ctx.beginPath();
      ctx.moveTo(-1.68, -0.02);
      ctx.lineTo(-1.62, -0.38);
      ctx.lineTo(-0.92, -0.48);
      ctx.quadraticCurveTo(-0.45, -0.92, 0.08, -0.9);
      ctx.lineTo(0.64, -0.52);
      ctx.quadraticCurveTo(1.36, -0.44, 1.72, -0.14);
      ctx.lineTo(1.66, 0.08);
      ctx.lineTo(-1.62, 0.08);
      ctx.closePath();
    };

    traceBugattiBody();
    ctx.fillStyle = this.createMetallicFill(ctx, -0.92, 0.08);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -1.68, 1.72, -0.92, 0.08);

    // Carbon lower aero splitter & rear diffuser
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-1.62, -0.04, 3.28, 0.12);

    // Signature Bugatti C-curve intake & two-tone rear contrast
    ctx.strokeStyle = this.customization.accentColor;
    ctx.lineWidth = 0.08;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-0.18, -0.42, 0.34, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    // Teardrop glossy tinted cockpit canopy
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(-0.56, -0.52);
    ctx.quadraticCurveTo(-0.22, -0.84, 0.08, -0.82);
    ctx.lineTo(0.54, -0.52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.38)';
    ctx.beginPath();
    ctx.moveTo(-0.34, -0.58);
    ctx.quadraticCurveTo(-0.12, -0.78, 0.06, -0.76);
    ctx.lineTo(0.32, -0.58);
    ctx.closePath();
    ctx.fill();

    // Outer stroke
    traceBugattiBody();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.065;
    ctx.stroke();

    // Sharp quad LED headlights & crimson LED taillight strip
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.roundRect(1.42, -0.25, 0.24, 0.08, 0.03);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-1.66, -0.28, 0.14, 0.08);
  }

  private drawTankBody(ctx: CanvasRenderingContext2D): void {
    // Commander peeking out of hatch
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#E2E8F0');

    // Cannon barrel
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.roundRect(0.45, -1.04, 1.25, 0.18, 0.05);
    ctx.fill();
    ctx.stroke();

    // Turret
    ctx.fillStyle = this.createMetallicFill(ctx, -1.16, -0.72);
    ctx.beginPath();
    ctx.roundRect(-0.72, -1.16, 1.26, 0.44, 0.14);
    ctx.fill();
    ctx.stroke();

    // Armored Hull
    const traceHull = () => {
      ctx.beginPath();
      ctx.moveTo(-1.62, -0.18);
      ctx.lineTo(-1.42, -0.68);
      ctx.lineTo(1.36, -0.68);
      ctx.lineTo(1.66, -0.22);
      ctx.lineTo(1.42, 0.08);
      ctx.lineTo(-1.46, 0.08);
      ctx.closePath();
    };

    traceHull();
    ctx.fillStyle = this.createMetallicFill(ctx, -0.68, 0.08);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -1.62, 1.66, -0.68, 0.08);

    traceHull();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.07;
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(1.52, -0.35, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawF1Body(ctx: CanvasRenderingContext2D): void {
    // Open-wheel F1 Driver Helmet inside cockpit
    this.drawDriver(ctx, this.vehicle.headOffsetX, this.vehicle.headOffsetY, '#FACC15');

    // Tall rear DRS wing & endplate
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(-1.82, -0.84, 0.42, 0.42, 0.04);
    ctx.fill();
    ctx.fillStyle = this.customization.accentColor;
    ctx.fillRect(-1.8, -0.82, 0.36, 0.12);

    // Sculpted F1 chassis, sidepod, shark-fin airbox & low needle nose cone
    const traceF1Body = () => {
      ctx.beginPath();
      ctx.moveTo(-1.48, -0.02);
      ctx.lineTo(-1.38, -0.44);
      ctx.lineTo(-0.82, -0.68);
      ctx.lineTo(-0.34, -0.88);
      ctx.lineTo(-0.08, -0.88);
      ctx.lineTo(0.14, -0.48);
      ctx.lineTo(1.26, -0.28);
      ctx.lineTo(1.86, -0.1);
      ctx.lineTo(1.82, 0.06);
      ctx.lineTo(-1.44, 0.08);
      ctx.closePath();
    };

    traceF1Body();
    ctx.fillStyle = this.createMetallicFill(ctx, -0.88, 0.08);
    ctx.fill();
    this.drawDecalInsideCurrentPath(ctx, -1.48, 1.86, -0.88, 0.08);

    // Sidepod air intake & floor bargeboard
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-1.44, -0.02, 2.75, 0.1);
    ctx.beginPath();
    ctx.roundRect(0.28, -0.42, 0.24, 0.26, 0.06);
    ctx.fill();

    // Titanium Halo cockpit bar
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.075;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.36, -0.72);
    ctx.quadraticCurveTo(0.02, -0.82, 0.32, -0.46);
    ctx.stroke();

    // Multi-plane front aero wing & endplate
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(1.5, -0.18, 0.44, 0.24, 0.04);
    ctx.fill();
    ctx.fillStyle = this.customization.accentColor;
    ctx.fillRect(1.56, -0.15, 0.34, 0.08);

    traceF1Body();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.06;
    ctx.stroke();

    // Flashing rear F1 rain light LED
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-1.52, -0.24, 0.08, 0.12);
  }

  private drawTankTracks(
    ctx: CanvasRenderingContext2D,
    rx: number,
    ry: number,
    fx: number,
    fy: number,
    radiusPx: number,
    spinAngle: number
  ): void {
    const cx = (rx + fx) * 0.5;
    const cy = (ry + fy) * 0.5;
    const dx = fx - rx;
    const dy = fy - ry;
    const span = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Outer rubber track belt pill
    const beltW = span + radiusPx * 2.1;
    const beltH = radiusPx * 2.05;
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = Math.max(2.5, radiusPx * 0.22);
    ctx.beginPath();
    ctx.roundRect(-beltW / 2, -beltH / 2, beltW, beltH, beltH / 2);
    ctx.fill();
    ctx.stroke();

    // 4 inner road wheels spinning
    const count = 4;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const wx = -span * 0.5 + span * t;
      ctx.save();
      ctx.translate(wx, 0);
      ctx.rotate(spinAngle);
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = this.customization.accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawWheel(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    radiusPx: number,
    spinAngle: number
  ): void {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(spinAngle);

    if (this.vehicleId === 'cycle') {
      // Mountain bicycle knobby slim tire + 10 thin silver wire spokes
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = Math.max(2, radiusPx * 0.14);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.96, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = Math.max(1.2, radiusPx * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = Math.max(1, radiusPx * 0.045);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * radiusPx * 0.78, Math.sin(a) * radiusPx * 0.78);
        ctx.stroke();
      }

      ctx.fillStyle = this.customization.primaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (this.vehicleId === 'f1') {
      // Wide P-Zero style F1 slick tire with accent sidewall ring
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = Math.max(1.5, radiusPx * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = this.customization.accentColor;
      ctx.lineWidth = Math.max(1.8, radiusPx * 0.1);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.76, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = Math.max(1.2, radiusPx * 0.09);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * radiusPx * 0.52, Math.sin(a) * radiusPx * 0.52);
        ctx.stroke();
      }

      ctx.fillStyle = this.customization.primaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Standard / Off-road / Hypercar alloy wheel with brake caliper hint
    const lugs = this.vehicleId === 'bugatti' ? 0 : 10;
    if (lugs > 0) {
      ctx.fillStyle = '#0F172A';
      for (let i = 0; i < lugs; i++) {
        const a = (i / lugs) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillRect(-radiusPx * 0.16, -radiusPx * 1.07, radiusPx * 0.32, radiusPx * 0.16);
        ctx.restore();
      }
    }

    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = Math.max(1.5, radiusPx * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, radiusPx * 0.96, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const rimGrad = ctx.createRadialGradient(-radiusPx * 0.15, -radiusPx * 0.15, 1, 0, 0, radiusPx * 0.6);
    rimGrad.addColorStop(0, '#F8FAFC');
    rimGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radiusPx * (this.vehicleId === 'bugatti' ? 0.64 : 0.56), 0, Math.PI * 2);
    ctx.fill();

    const spokes = this.vehicleId === 'bugatti' ? 8 : this.vehicleId === 'bus' ? 6 : 5;
    ctx.strokeStyle = this.vehicleId === 'bugatti' ? '#1E293B' : '#475569';
    ctx.lineWidth = Math.max(1.4, radiusPx * (this.vehicleId === 'bugatti' ? 0.085 : 0.12));
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * radiusPx * 0.54, Math.sin(a) * radiusPx * 0.54);
      ctx.stroke();
    }

    ctx.fillStyle = this.customization.primaryColor;
    ctx.beginPath();
    ctx.arc(0, 0, radiusPx * 0.19, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
