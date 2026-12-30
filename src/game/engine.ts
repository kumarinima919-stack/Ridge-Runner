import { computeVehicleStats, getExhaustById, TRACKS, VEHICLES } from './data';
import { drawVehicle } from './drawVehicle';
import { SoundEngine } from './sound';
import { PIXELS_PER_METER, TerrainGenerator } from './terrain';
import {
  ComputedStats,
  HudSnapshot,
  RunSummary,
  TrackId,
  TrackSpec,
  VehicleBaseSpec,
  VehicleCosmetics,
  VehicleId,
  UpgradeLevels,
} from './types';

interface Pickup {
  id: number;
  kind: 'coin' | 'diamond' | 'fuel';
  x: number;
  y: number;
  baseY: number;
  value: number;
  collected: boolean;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  kind: 'dust' | 'smoke' | 'spark' | 'confetti';
}

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
}

interface AmbientFlake {
  x: number;
  y: number;
  size: number;
  speed: number;
  drift: number;
  alpha: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunEnd: (summary: RunSummary) => void;
  onPickupReward: (coins: number, diamonds: number) => void;
}

const FIXED_DT = 1 / 120;
const START_X = 60;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;
  private terrain: TerrainGenerator;

  private vehicleSpec: VehicleBaseSpec = VEHICLES.trail_jeep;
  private trackSpec: TrackSpec = TRACKS.greenwood;
  private upgrades: UpgradeLevels = { engine: 1, suspension: 1, tires: 1, drivetrain: 1, fuel: 1, turbo: 1 };
  private cosmetics: VehicleCosmetics = {
    paint: 'olive',
    wheelStyle: 'stock',
    exhaustStyle: 'stock',
    accessory: 'none',
  };
  private stats: ComputedStats = computeVehicleStats(this.vehicleSpec, this.upgrades, this.cosmetics);

  private mode: 'title' | 'playing' | 'paused' | 'ended' = 'title';
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private simTime = 0;
  private hudThrottle = 0;
  private width = 1280;
  private height = 720;

  // Input state
  private gasDown = false;
  private brakeDown = false;
  private nitroDown = false;
  private headlightsOn = false;

  // Rigid-body chassis state
  private cx = START_X;
  private cy = 220;
  private cvx = 0;
  private cvy = 0;
  private angle = 0;
  private angVel = 0;

  // Wheel suspension displacement & rotation
  private rearDrop = 24;
  private frontDrop = 24;
  private rearOmega = 0;
  private frontOmega = 0;
  private rearAngle = 0;
  private frontAngle = 0;
  private rearGrounded = false;
  private frontGrounded = false;

  // Driver head spring state
  private headBobX = 0;
  private headBobY = 0;
  private headBobVX = 0;
  private headBobVY = 0;
  private headAngle = 0;
  private prevCVY = 0;

  // Run telemetry
  private fuel = 100;
  private turbo = 1.0;
  private coinsRun = 0;
  private coinBonusRun = 0;
  private diamondsRun = 0;
  private diamondBonusRun = 0;
  private maxDistance = 0;
  private bestDistance = 0;
  private newRecordCrossed = false;
  private topSpeedKmh = 0;
  private nextMilestone = 250;

  // Stunt tracking
  private airTime = 0;
  private airTimeBest = 0;
  private airRotationAccum = 0;
  private flipsRun = 0;
  private wheelieTime = 0;
  private wheeliesRun = 0;
  private endReason: 'OUT_OF_FUEL' | 'DRIVER_DOWN' | null = null;
  private endDelay = 0;
  private outOfFuelTimer = 0;
  private flipGraceTimer = 0;
  private lastHeadImpact = 0;
  private shakeTime = 0;
  private shakeMag = 0;
  private rpmRatio = 0;

  // Camera
  private camX = START_X + 120;
  private camY = 230;
  private camZoom = 1.0;

  // World entities
  private pickups: Pickup[] = [];
  private nextPickupId = 1;
  private spawnedUntilX = 0;
  private nextFuelX = 0;
  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];
  private ambient: AmbientFlake[] = [];
  private dustAccum = 0;

  constructor(canvas: HTMLCanvasElement, sound: SoundEngine, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.sound = sound;
    this.callbacks = callbacks;
    this.terrain = new TerrainGenerator(this.trackSpec);
    this.initAmbient();
    this.resetWorld(true);
    this.resize();
  }

  public configure(
    vehicleId: VehicleId,
    trackId: TrackId,
    upgrades: UpgradeLevels,
    cosmetics: VehicleCosmetics,
    bestDistance: number
  ): void {
    this.vehicleSpec = VEHICLES[vehicleId];
    this.trackSpec = TRACKS[trackId];
    this.upgrades = { ...upgrades };
    this.cosmetics = { ...cosmetics };
    this.bestDistance = bestDistance;
    this.stats = computeVehicleStats(this.vehicleSpec, this.upgrades, this.cosmetics);
    this.terrain.setTrack(this.trackSpec);
    this.initAmbient();
    if (this.mode === 'title') {
      this.resetWorld(true);
    }
  }

  public setMode(mode: 'title' | 'playing' | 'paused' | 'ended'): void {
    this.mode = mode;
    if (mode !== 'playing') {
      this.sound.updateEngine(false, this.vehicleSpec, 0, 0, false);
    }
  }

  public startRun(bestDistance: number): void {
    this.bestDistance = bestDistance;
    this.mode = 'playing';
    this.resetWorld(false);
    this.sound.unlock();
    this.pushHud();
  }

  public setControls(gas: boolean, brake: boolean, nitro: boolean): void {
    this.gasDown = gas;
    this.brakeDown = brake;
    this.nitroDown = nitro;
  }

  public toggleHeadlights(): boolean {
    this.headlightsOn = !this.headlightsOn;
    this.sound.playClick();
    return this.headlightsOn;
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.sound.updateEngine(false, this.vehicleSpec, 0, 0, false);
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = parent.clientWidth || window.innerWidth;
    const h = parent.clientHeight || window.innerHeight;
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private initAmbient(): void {
    this.ambient = [];
    const count =
      this.trackSpec.ambientParticles === 'stars'
        ? 95
        : this.trackSpec.ambientParticles === 'none'
        ? 14
        : 46;
    for (let i = 0; i < count; i++) {
      this.ambient.push({
        x: Math.random() * 1800,
        y: Math.random() * 900,
        size: this.trackSpec.ambientParticles === 'stars' ? 1 + Math.random() * 2.2 : 1.5 + Math.random() * 3.5,
        speed: 18 + Math.random() * 48,
        drift: -24 + Math.random() * 48,
        alpha: 0.35 + Math.random() * 0.65,
      });
    }
  }

  private resetWorld(isTitlePreview: boolean): void {
    this.stats = computeVehicleStats(this.vehicleSpec, this.upgrades, this.cosmetics);
    const groundY = this.terrain.getHeight(START_X);
    this.cx = START_X;
    this.rearDrop = this.vehicleSpec.axleRestDrop;
    this.frontDrop = this.vehicleSpec.axleRestDrop;
    this.cy = groundY - this.vehicleSpec.axleRestDrop - this.vehicleSpec.wheelRadiusRear;
    this.cvx = 0;
    this.cvy = 0;
    this.prevCVY = 0;
    this.angle = 0;
    this.angVel = 0;
    this.rearOmega = 0;
    this.frontOmega = 0;
    this.rearAngle = 0;
    this.frontAngle = 0;
    this.rearGrounded = true;
    this.frontGrounded = true;

    this.headBobX = 0;
    this.headBobY = 0;
    this.headBobVX = 0;
    this.headBobVY = 0;
    this.headAngle = 0;

    this.fuel = this.stats.fuelCap;
    this.turbo = 1.0;
    this.coinsRun = 0;
    this.coinBonusRun = 0;
    this.diamondsRun = 0;
    this.diamondBonusRun = 0;
    this.maxDistance = 0;
    this.newRecordCrossed = false;
    this.topSpeedKmh = 0;
    this.nextMilestone = 250;

    this.airTime = 0;
    this.airTimeBest = 0;
    this.airRotationAccum = 0;
    this.flipsRun = 0;
    this.wheelieTime = 0;
    this.wheeliesRun = 0;
    this.endReason = null;
    this.endDelay = 0;
    this.outOfFuelTimer = 0;
    this.flipGraceTimer = 0;
    this.lastHeadImpact = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.rpmRatio = 0;

    this.gasDown = false;
    this.brakeDown = false;
    this.nitroDown = false;

    this.pickups = [];
    this.particles = [];
    this.popups = [];
    this.spawnedUntilX = 240;
    this.nextFuelX = START_X + this.trackSpec.fuelInterval * PIXELS_PER_METER * 0.92;
    this.ensurePickupsAhead(START_X + 2800);

    this.camX = isTitlePreview ? START_X + 60 : START_X + 160;
    this.camY = this.cy - 40;
    this.camZoom = isTitlePreview ? 1.08 : 0.95;
  }

  private ensurePickupsAhead(targetX: number): void {
    const t = this.trackSpec;
    const step = 280;

    while (this.spawnedUntilX < targetX) {
      const clusterX = this.spawnedUntilX + 160;
      const distM = clusterX / PIXELS_PER_METER;

      // Guaranteed fuel jerrycan placement
      if (clusterX >= this.nextFuelX) {
        const fy = this.terrain.getHeight(clusterX) - 34;
        this.pickups.push({
          id: this.nextPickupId++,
          kind: 'fuel',
          x: clusterX,
          y: fy,
          baseY: fy,
          value: 1,
          collected: false,
          phase: Math.random() * Math.PI * 2,
        });
        // Scale interval subtly with distance so later stretches remain challenging
        const extra = Math.min(28, distM * 0.015);
        this.nextFuelX = clusterX + (t.fuelInterval + extra) * PIXELS_PER_METER;
        this.spawnedUntilX += step;
        continue;
      }

      // Coin arc across hill crests
      const coinCount = 4 + Math.floor(Math.random() * 3);
      const spacing = 46;
      const elevOffset = Math.random() > 0.65 ? 58 : 30;
      const valBase =
        distM > 1200 ? 500 : distM > 600 ? 100 : distM > 220 ? 25 : 5;
      const value = Math.round(valBase * t.coinValueMult);

      for (let i = 0; i < coinCount; i++) {
        const px = clusterX + i * spacing;
        const arcBoost = Math.sin((i / Math.max(1, coinCount - 1)) * Math.PI) * (elevOffset > 40 ? 48 : 8);
        const py = this.terrain.getHeight(px) - elevOffset - arcBoost;
        this.pickups.push({
          id: this.nextPickupId++,
          kind: 'coin',
          x: px,
          y: py,
          baseY: py,
          value,
          collected: false,
          phase: px * 0.012,
        });
      }

      // Occasional diamond gem floating high at the crest or after coin arc
      if (Math.random() < t.diamondChance) {
        const gx = clusterX + ((coinCount - 1) * spacing) / 2;
        const gy = this.terrain.getHeight(gx) - (elevOffset > 40 ? 128 : 88);
        this.pickups.push({
          id: this.nextPickupId++,
          kind: 'diamond',
          x: gx,
          y: gy,
          baseY: gy,
          value: distM > 900 ? 3 : distM > 400 ? 2 : 1,
          collected: false,
          phase: Math.random() * Math.PI * 2,
        });
      }

      this.spawnedUntilX += step + coinCount * spacing * 0.72;
    }

    // Cull far-behind pickups
    const cullX = this.cx - 1200;
    if (this.pickups.length > 180) {
      this.pickups = this.pickups.filter((p) => !p.collected && p.x > cullX);
    }
  }

  private update(dt: number): void {
    this.simTime += dt;

    // Ambient particle drift (snow, embers, dust motes)
    this.updateAmbient(dt);

    if (this.mode === 'paused') {
      return;
    }

    if (this.mode === 'title') {
      // Gentle alive idle bounce on starting hill
      const gy = this.terrain.getHeight(START_X);
      const bob = Math.sin(this.simTime * 2.8) * 1.8;
      this.cx = START_X;
      this.rearDrop = this.vehicleSpec.axleRestDrop + bob;
      this.frontDrop = this.vehicleSpec.axleRestDrop - bob * 0.6;
      this.cy = gy - this.vehicleSpec.axleRestDrop - this.vehicleSpec.wheelRadiusRear + bob * 0.7;
      this.angle = Math.sin(this.simTime * 1.9) * 0.015;
      this.headBobY = bob * 0.7;
      this.headBobX = 0;
      this.headAngle = Math.sin(this.simTime * 2.1) * 0.04;
      this.camX = START_X + 70 + Math.sin(this.simTime * 0.3) * 18;
      this.camY = this.cy - 34;
      this.camZoom = Math.min(1.18, Math.max(0.86, this.width / 1180));
      this.updateParticles(dt);
      return;
    }

    // Active play & brief end-delay physics coast
    this.accumulator += dt;
    while (this.accumulator >= FIXED_DT) {
      this.stepPhysics(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.updateParticles(dt);
    this.updatePopups(dt);

    // Smooth camera tracking with velocity lookahead & altitude framing
    const speed = Math.hypot(this.cvx, this.cvy);
    const lookX = Math.max(80, Math.min(270, this.cvx * 0.36 + 145));
    const lookY = Math.max(-70, Math.min(60, this.cvy * 0.14 - 36));
    const baseZoom = Math.min(1.06, Math.max(0.7, this.width / 1380));
    const airZoomOut = this.rearGrounded || this.frontGrounded ? 0 : Math.min(0.16, this.airTime * 0.07);
    const speedZoomOut = Math.min(0.14, speed / 4200);
    const targetZoom = baseZoom * (1 - speedZoomOut - airZoomOut);

    const smooth = 1 - Math.exp(-5.8 * dt);
    this.camX += (this.cx + lookX - this.camX) * smooth;
    this.camY += (this.cy + lookY - this.camY) * smooth;
    this.camZoom += (targetZoom - this.camZoom) * (1 - Math.exp(-3.2 * dt));

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // Ensure terrain pickups ahead
    this.ensurePickupsAhead(this.cx + 2600);

    // Update sound engine dynamically
    const throttle = this.gasDown ? 1 : this.brakeDown ? -0.6 : 0;
    const turboActive = this.mode === 'playing' && !this.endReason && this.nitroDown && this.turbo > 0.04 && this.fuel > 0;
    this.sound.updateEngine(
      this.mode === 'playing' && !this.endReason && this.fuel > 0,
      this.vehicleSpec,
      this.rpmRatio,
      throttle,
      turboActive
    );

    if (this.fuel > 0 && this.fuel / this.stats.fuelCap < 0.22 && this.mode === 'playing' && !this.endReason) {
      this.sound.playFuelWarn();
    }

    // Handle post-crash / post-fuel delay before summary modal
    if (this.endReason && this.mode === 'playing') {
      this.endDelay -= dt;
      if (this.endDelay <= 0) {
        this.mode = 'ended';
        this.sound.updateEngine(false, this.vehicleSpec, 0, 0, false);
        this.callbacks.onRunEnd({
          reason: this.endReason,
          trackId: this.trackSpec.id,
          vehicleId: this.vehicleSpec.id,
          distance: Math.floor(this.maxDistance),
          previousBest: this.bestDistance,
          isNewBest: this.newRecordCrossed,
          coinsCollected: this.coinsRun,
          coinBonus: this.coinBonusRun,
          totalCoinsEarned: this.coinsRun + this.coinBonusRun,
          diamondsCollected: this.diamondsRun,
          diamondBonus: this.diamondBonusRun,
          totalDiamondsEarned: this.diamondsRun + this.diamondBonusRun,
          flips: this.flipsRun,
          wheelies: this.wheeliesRun,
          maxAirTime: Number(this.airTimeBest.toFixed(1)),
          topSpeedKmh: Math.round(this.topSpeedKmh),
        });
      }
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.05) {
      this.hudThrottle = 0;
      this.pushHud();
    }
  }

  private stepPhysics(dt: number): void {
    const v = this.vehicleSpec;
    const s = this.stats;
    const t = this.trackSpec;
    const canControl = !this.endReason && this.fuel > 0;

    const gas = canControl && this.gasDown;
    const brake = canControl && this.brakeDown;
    const turboActive = canControl && this.nitroDown && this.turbo > 0.02;

    // 1. Gravity (lighter in mid-air for long hangtime; slightly firmer when holding brake to drop cleanly to ground)
    const wasGrounded = this.rearGrounded || this.frontGrounded;
    const gravScale = !wasGrounded ? (brake ? 0.92 : 0.58) : 1.0;
    let fx = 0;
    let fy = v.mass * t.gravity * gravScale;
    let torque = 0;

    const dragCoeff = 0.00055 * v.mass;
    fx -= this.cvx * Math.abs(this.cvx) * dragCoeff * 0.45 + this.cvx * 0.08 * v.mass;
    fy -= this.cvy * Math.abs(this.cvy) * dragCoeff * 0.25;

    // Turbo thrust along chassis forward vector
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    if (turboActive) {
      this.turbo = Math.max(0, this.turbo - dt * 0.34);
      const boostForce = s.turboPower * 1.15;
      fx += cos * boostForce;
      fy += sin * boostForce;
      // Gentle nose-down stabilizer so nitro doesn't blindly backflip the car
      torque += 120;
      if (Math.random() < 0.65) {
        const exhaustOpt = getExhaustById(this.cosmetics.exhaustStyle);
        this.particles.push({
          x: this.cx - cos * (v.chassisWidth * 0.52) - sin * 6,
          y: this.cy - sin * (v.chassisWidth * 0.52) + cos * 6,
          vx: this.cvx - cos * (240 + Math.random() * 140) + (Math.random() - 0.5) * 40,
          vy: this.cvy - sin * (240 + Math.random() * 140) + (Math.random() - 0.5) * 40,
          life: 0,
          maxLife: 0.22 + Math.random() * 0.14,
          size: 4 + Math.random() * 5,
          color: exhaustOpt.flameColor,
          gravity: -40,
          kind: 'spark',
        });
      }
    } else if (canControl) {
      this.turbo = Math.min(1, this.turbo + dt * s.turboRecharge);
    }

    // 2. Fuel consumption
    if (!this.endReason) {
      if (this.fuel > 0) {
        const burnMult = turboActive ? 1.55 : gas ? 1.25 : brake ? 0.85 : 0.42;
        this.fuel = Math.max(0, this.fuel - s.fuelBurn * burnMult * dt);
        this.outOfFuelTimer = 0;
      } else {
        this.outOfFuelTimer += dt;
        if (Math.abs(this.cvx) < 28 || this.outOfFuelTimer > 4.2) {
          this.triggerEnd('OUT_OF_FUEL');
        }
      }
    }

    // 3. Wheel suspension & terrain contact solver
    const prevRearGrounded = this.rearGrounded;
    const prevFrontGrounded = this.frontGrounded;
    this.rearGrounded = false;
    this.frontGrounded = false;

    const minDrop = v.axleRestDrop * 0.36;
    const maxDrop = v.axleRestDrop + 18;
    const upX = sin; // chassis local +Y points down, so local -Y points up = (sin, -cos)
    const upY = -cos;
    const downX = -sin;
    const downY = cos;

    const solveWheel = (
      offsetX: number,
      radius: number,
      currentDrop: number,
      omega: number,
      driven: boolean
    ): { drop: number; omega: number; grounded: boolean } => {
      // Top anchor in chassis frame
      const anchorX = this.cx + offsetX * cos;
      const anchorY = this.cy + offsetX * sin;

      // Wheel center at max rest droop
      const restWx = anchorX + downX * v.axleRestDrop;
      const restWy = anchorY + downY * v.axleRestDrop;
      const surf = this.terrain.getSurface(restWx);

      // Signed penetration depth along surface normal
      // (wheel bottom point along -normal is restWy - surf.ny * radius)
      const distToSurface = (restWx - restWx) * surf.nx + (restWy - surf.y) * surf.ny;
      const penetration = radius - distToSurface;

      let nextDrop = v.axleRestDrop;
      let nextOmega = omega;
      let grounded = false;

      if (penetration > 0) {
        grounded = true;
        // Clamp visual drop so tire hugs terrain smoothly
        const comp = Math.min(v.axleRestDrop - minDrop, penetration * 0.9);
        nextDrop = Math.max(minDrop, Math.min(maxDrop, v.axleRestDrop - comp));

        // Contact point relative to center of mass
        const wx = anchorX + downX * nextDrop;
        const wy = anchorY + downY * nextDrop;
        const rx = wx - this.cx;
        const ry = wy - this.cy;

        // Point velocity at wheel contact patch
        const pvx = this.cvx - this.angVel * ry;
        const pvy = this.cvy + this.angVel * rx;
        const vn = pvx * surf.nx + pvy * surf.ny; // normal velocity (+ = moving away)

        // Tight firm springs at stock level; upgrading suspension softens springs & adds plush damping
        const effectivePen = Math.max(0, penetration);
        const kBoost = effectivePen > 12 ? 2.1 : 1.0; // crisp firm bump stop
        let normalForce = effectivePen * (s.springK * 0.24) * kBoost - vn * (s.damperC * 0.24);
        normalForce = Math.max(0, Math.min(v.mass * 4600, normalForce));

        // Safety depenetration on huge cliff landings so tires never clip through hills
        if (penetration > radius * 0.72) {
          const push = penetration - radius * 0.72;
          this.cx += surf.nx * push * 0.45;
          this.cy += surf.ny * push * 0.45;
        }

        const nfx = surf.nx * normalForce;
        const nfy = surf.ny * normalForce;
        fx += nfx;
        fy += nfy;
        // Firm bump torque from tight suspension with slightly calmer pitch stability
        torque += (rx * nfy - ry * nfx) * 0.155;

        // Surface tangent pointing forward (downhill/uphill direction)
        const tx = -surf.ny;
        const ty = surf.nx;
        const vt = pvx * tx + pvy * ty;

        // Engine / Brake tangential drive force
        let targetOmega = vt / radius;
        let driveForce = 0;

        if (driven && gas) {
          const omegaLimit = s.maxOmega * (turboActive ? 1.32 : 1.0);
          const torqueCurve = Math.max(0.28, 1 - Math.abs(nextOmega) / (omegaLimit * 1.25));
          driveForce = (s.torque * torqueCurve) / (v.driveType === 'AWD' ? 1.42 : 1.0);
          if (vt > omegaLimit * radius) driveForce *= 0.2;
          targetOmega = Math.min(omegaLimit, targetOmega + 12 * dt);
        } else if (brake) {
          if (vt > 10) {
            // Firm progressive braking force (won't be starved by low landing load)
            driveForce = -Math.max(s.torque * 1.45, Math.abs(vt) * 5.2 * v.mass);
            nextOmega *= Math.exp(-10 * dt);
            targetOmega = 0;
          } else {
            // Hold vehicle firmly near standstill instead of gliding/shooting backward instantly
            driveForce = -vt * 9.5 * v.mass;
            nextOmega *= Math.exp(-12 * dt);
            targetOmega = 0;
          }
        } else {
          // Rolling resistance
          driveForce = -vt * 0.48 * v.mass;
        }

        // Coulomb traction limit scales with normal load & tire/track grip (higher guaranteed bite while braking)
        const maxTraction = brake
          ? Math.max(1350 * v.mass * Math.max(0.7, t.friction), normalForce * s.grip * t.friction * 1.45)
          : Math.max(360, normalForce * s.grip * t.friction * 1.12);
        const clampedDrive = Math.max(-maxTraction, Math.min(maxTraction, driveForce));

        const tfx = tx * clampedDrive;
        const tfy = ty * clampedDrive;
        fx += tfx;
        fy += tfy;
        // Gentle squat torque so gas shifts weight subtly without automatically lifting the front tire off the ground
        torque += (rx * tfy - ry * tfx) * 0.0012;

        // Wheel spin visual (adds wheelspin when exceeding traction!)
        const slip = Math.abs(driveForce) > maxTraction ? Math.sign(driveForce) * 14 : 0;
        nextOmega += (vt / radius + slip - nextOmega) * Math.min(1, 22 * dt);

        // Emit dust rooster tail when spinning hard on dirt/sand/snow
        this.dustAccum += (Math.abs(slip) * 0.35 + (gas ? Math.abs(vt) * 0.01 : 0)) * dt;
        if (this.dustAccum > 0.08 && Math.abs(vt) > 35) {
          this.dustAccum = 0;
          this.particles.push({
            x: wx - tx * radius * 0.45,
            y: wy + radius * 0.75,
            vx: -tx * (40 + Math.random() * 90) + this.cvx * 0.25,
            vy: -40 - Math.random() * 75,
            life: 0,
            maxLife: 0.32 + Math.random() * 0.28,
            size: 4 + Math.random() * 6,
            color: t.dustColor,
            gravity: t.gravity * 0.22,
            kind: 'dust',
          });
        }
      } else {
        // Unload spring smoothly in mid-air
        nextDrop = currentDrop + (maxDrop * 0.88 - currentDrop) * Math.min(1, 12 * dt);
        if (driven && gas) {
          nextOmega = Math.min(s.maxOmega * 1.2, nextOmega + 38 * dt);
        } else if (brake) {
          nextOmega = Math.max(-s.maxOmega * 0.6, nextOmega - 28 * dt);
        } else {
          nextOmega *= 0.992;
        }
      }

      return { drop: nextDrop, omega: nextOmega, grounded };
    };

    const rearRes = solveWheel(
      v.rearAxleOffset,
      v.wheelRadiusRear,
      this.rearDrop,
      this.rearOmega,
      v.driveType === 'AWD' || v.driveType === 'RWD'
    );
    const frontRes = solveWheel(
      v.frontAxleOffset,
      v.wheelRadiusFront,
      this.frontDrop,
      this.frontOmega,
      v.driveType === 'AWD' || v.driveType === 'FWD'
    );

    this.rearDrop = rearRes.drop;
    this.rearOmega = rearRes.omega;
    this.rearGrounded = rearRes.grounded;
    this.frontDrop = frontRes.drop;
    this.frontOmega = frontRes.omega;
    this.frontGrounded = frontRes.grounded;

    // 4. Air Pitch Control (only in the air!):
    // Holding accelerator lifts the front up while airborne; brake resets the car level at a smooth readable pace.
    const anyGrounded = this.rearGrounded || this.frontGrounded;
    if (!anyGrounded) {
      // Only boost real high-speed launches off big bumps (never tiny slow ripples)
      if ((prevRearGrounded || prevFrontGrounded) && this.cvx > 265 && this.cvy < -95) {
        this.cvy = Math.max(-540, this.cvy * 1.24);
      }
      if (gas) {
        // Strong nose-up lift while holding gas in the air
        torque -= 10500 * s.airControl * (v.inertia / 1850);
      } else if (brake) {
        // Smooth, controlled brake reset back level with the road + gentle horizontal air bleed
        const airSurf = this.terrain.getSurface(this.cx);
        const airDiff = ((this.angle - airSurf.slopeAngle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        if (airDiff < 0.25 && airDiff > -2.35) {
          this.angle -= airDiff * (1 - Math.exp(-5.2 * dt));
          this.angVel *= Math.exp(-6.5 * dt);
        } else {
          torque += 12000 * s.airControl * (v.inertia / 1850);
        }
        this.cvx *= Math.exp(-0.95 * dt);
      }
      // Track air time and full flips
      this.airTime += dt;
      this.airRotationAccum += this.angVel * dt;
      if (Math.abs(this.airRotationAccum) >= Math.PI * 1.72) {
        const isBackflip = this.airRotationAccum < 0;
        this.airRotationAccum = 0;
        this.flipsRun++;
        const flipCoins = Math.round(250 * this.trackSpec.coinValueMult);
        this.coinBonusRun += flipCoins;
        this.turbo = Math.min(1, this.turbo + 0.35);
        this.sound.playStunt();
        this.addPopup(
          this.cx,
          this.cy - 85,
          isBackflip ? 'Backflip!' : 'Frontflip!',
          `+${flipCoins} coins`,
          '#fbbf24'
        );
        this.spawnBurst(this.cx, this.cy - 30, '#fbbf24', 12, 'confetti');
        this.callbacks.onPickupReward(flipCoins, 0);
      }
    } else {
      // Just landed!
      if (!prevRearGrounded && !prevFrontGrounded && this.airTime > 0.28) {
        const impactIntensity = Math.min(1, Math.abs(this.prevCVY) / 520);
        this.sound.playLanding(impactIntensity);
        if (impactIntensity > 0.48) {
          this.shake(impactIntensity * 5.5, 0.14);
        }
        if (this.airTime >= 1.15) {
          this.airTimeBest = Math.max(this.airTimeBest, this.airTime);
          const bonus = Math.round(Math.min(500, this.airTime * 105) * this.trackSpec.coinValueMult);
          this.coinBonusRun += bonus;
          this.sound.playStunt();
          this.addPopup(
            this.cx,
            this.cy - 78,
            `Big Air ${this.airTime.toFixed(1)}s`,
            `+${bonus} coins`,
            '#7dd3fc'
          );
          this.callbacks.onPickupReward(bonus, 0);
        }
      }
      this.airTime = 0;
      this.airRotationAccum = 0;

      // Grounded nose balance assist (allows fun wheelies without instant accidental flips)
      if (this.rearGrounded && !this.frontGrounded) {
        this.wheelieTime += dt;
        if (this.wheelieTime > 1.8) {
          this.wheelieTime = 0;
          this.wheeliesRun++;
          const bonus = Math.round(120 * this.trackSpec.coinValueMult);
          this.coinBonusRun += bonus;
          this.sound.playStunt();
          this.addPopup(this.cx, this.cy - 76, 'Wheelie!', `+${bonus} coins`, '#86efac');
          this.callbacks.onPickupReward(bonus, 0);
        }
      } else {
        this.wheelieTime = 0;
      }

      // Grounded behavior: gas drives naturally; if the front lifts slightly,
      // press brake to rapidly snap/reset it back to the actual road position.
      const roadSurf = this.terrain.getSurface(this.cx);
      const normDiff = ((this.angle - roadSurf.slopeAngle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

      if (brake) {
        // Smooth, controlled reset right back flat to the actual road angle
        this.angle -= normDiff * (1 - Math.exp(-6.5 * dt));
        this.angVel *= Math.exp(-7.5 * dt);
        // Strong progressive ground brake decay so the vehicle truly slows and stops properly
        if (this.cvx > 0) {
          this.cvx *= Math.exp(-5.0 * dt);
          if (this.cvx < 10) this.cvx = 0;
        } else if (Math.abs(this.cvx) < 18) {
          this.cvx *= Math.exp(-10.0 * dt);
        }
      }
    }

    // Slightly firmer grounded damping for cleaner stability, lively in mid-air
    const angDamp = anyGrounded ? 4.4 : 0.68;
    torque -= this.angVel * angDamp * (v.inertia * 0.62);

    // 5. Integrate rigid body motion
    this.prevCVY = this.cvy;
    const ax = fx / v.mass;
    const ay = fy / v.mass;
    this.cvx += ax * dt;
    this.cvy += ay * dt;
    this.cx += this.cvx * dt;
    this.cy += this.cvy * dt;

    this.angVel += (torque / v.inertia) * dt;
    this.angVel = Math.max(-7.5, Math.min(7.5, this.angVel));
    this.angle += this.angVel * dt;

    // Wheel visual rotation
    this.rearAngle += this.rearOmega * dt;
    this.frontAngle += this.frontOmega * dt;

    // Prevent driving backwards behind launch barrier
    if (this.cx < -130) {
      this.cx = -130;
      this.cvx = Math.max(0, this.cvx);
    }

    // Chassis belly collision so underside doesn't pass underground on brutal drops
    const bellySurf = this.terrain.getSurface(this.cx);
    if (this.cy + 14 > bellySurf.y) {
      const pen = this.cy + 14 - bellySurf.y;
      this.cx += bellySurf.nx * pen;
      this.cy += bellySurf.ny * pen;
      const vn = this.cvx * bellySurf.nx + this.cvy * bellySurf.ny;
      if (vn < 0) {
        this.cvx -= bellySurf.nx * vn * 1.15;
        this.cvy -= bellySurf.ny * vn * 1.15;
      }
    }

    // 6. Driver head-neck spring physics & rollover check
    const headBaseX = this.cx + v.driverSeatX * cos - (v.driverSeatY - 22) * sin;
    const headBaseY = this.cy + v.driverSeatX * sin + (v.driverSeatY - 22) * cos;
    const targetBobX = Math.max(-7, Math.min(7, -ax * 0.004));
    const targetBobY = Math.max(-8, Math.min(8, -(this.cvy - this.prevCVY) * 0.28));
    this.headBobVX += ((targetBobX - this.headBobX) * 140 - this.headBobVX * 14) * dt;
    this.headBobVY += ((targetBobY - this.headBobY) * 160 - this.headBobVY * 14) * dt;
    this.headBobX += this.headBobVX * dt;
    this.headBobY += this.headBobVY * dt;
    this.headAngle = Math.max(-0.45, Math.min(0.45, this.headBobX * 0.05));

    // Check head / roof terrain collision when upside down
    const normAngle = ((this.angle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    const isUpsideDown = Math.abs(normAngle) > 1.85;
    const headSurf = this.terrain.getSurface(headBaseX);
    const bullbarBonus = this.cosmetics.accessory === 'bullbar' ? 0.22 : 0;
    const protection = v.rollCageProtection + bullbarBonus;

    if (headBaseY + 9 > headSurf.y) {
      // Bounce roof off ground
      const pen = headBaseY + 9 - headSurf.y;
      this.cy += headSurf.ny * pen * 0.85;
      this.cvy = Math.min(this.cvy, -Math.abs(this.cvy) * 0.2);
      if (isUpsideDown && !this.endReason) {
        this.flipGraceTimer += dt;
        const speedImpact = Math.hypot(this.cvx, this.cvy);
        if (
          this.flipGraceTimer > 0.26 * protection ||
          (speedImpact > 240 * protection && this.simTime - this.lastHeadImpact > 0.3)
        ) {
          this.lastHeadImpact = this.simTime;
          this.sound.playCrash();
          this.shake(10, 0.28);
          this.spawnBurst(headBaseX, headBaseY, '#ef4444', 10, 'spark');
          this.triggerEnd('DRIVER_DOWN');
        }
      }
    } else {
      this.flipGraceTimer = Math.max(0, this.flipGraceTimer - dt * 2);
    }

    // Gentle engine RPM estimation for HUD & Web Audio
    const wheelSpeed = Math.max(Math.abs(this.rearOmega), Math.abs(this.frontOmega));
    const targetRpm = Math.min(
      1.15,
      (gas ? 0.28 : 0.1) + (wheelSpeed / Math.max(1, s.maxOmega)) * 0.85 + (turboActive ? 0.18 : 0)
    );
    this.rpmRatio += (targetRpm - this.rpmRatio) * Math.min(1, 10 * dt);

    // 7. Distance & milestones
    const distMeters = Math.max(0, (this.cx - START_X) / PIXELS_PER_METER);
    if (distMeters > this.maxDistance) {
      this.maxDistance = distMeters;
      if (!this.newRecordCrossed && this.bestDistance > 20 && this.maxDistance > this.bestDistance) {
        this.newRecordCrossed = true;
        this.sound.playStunt();
        this.addPopup(this.cx, this.cy - 102, 'New Record!', `${Math.floor(this.maxDistance)}m`, '#4ade80');
        this.spawnBurst(this.cx, this.cy - 40, '#4ade80', 18, 'confetti');
      }
      if (this.maxDistance >= this.nextMilestone) {
        const mCoins = Math.round(this.nextMilestone * 1.4);
        const mDiamonds = this.nextMilestone >= 1000 ? 5 : this.nextMilestone >= 500 ? 3 : 2;
        this.coinBonusRun += mCoins;
        this.diamondBonusRun += mDiamonds;
        this.sound.playDiamond();
        this.addPopup(
          this.cx,
          this.cy - 110,
          `${this.nextMilestone}m Milestone!`,
          `+${mCoins} · +${mDiamonds} gem${mDiamonds > 1 ? 's' : ''}`,
          '#38bdf8'
        );
        this.spawnBurst(this.cx, this.cy - 50, '#38bdf8', 16, 'confetti');
        this.callbacks.onPickupReward(mCoins, mDiamonds);
        this.nextMilestone += 250;
      }
    }

    const speedKmh = (Math.hypot(this.cvx, this.cvy) / PIXELS_PER_METER) * 3.6;
    if (speedKmh > this.topSpeedKmh) this.topSpeedKmh = speedKmh;

    // 8. Pickups & Magnet attraction
    const magR = s.magnetRadius;
    for (const p of this.pickups) {
      if (p.collected) continue;
      const dx = this.cx - p.x;
      const dy = this.cy - p.y;
      const dist = Math.hypot(dx, dy);

      if (p.kind !== 'fuel' && dist < magR + 40 && dist > 1) {
        const pull = Math.min(1, 1 - dist / (magR + 50));
        p.x += (dx / dist) * pull * 420 * dt;
        p.y += (dy / dist) * pull * 420 * dt;
      }

      if (dist < (p.kind === 'fuel' ? 58 : 48)) {
        p.collected = true;
        if (p.kind === 'coin') {
          this.coinsRun += p.value;
          this.sound.playCoin(p.value);
          this.spawnBurst(p.x, p.y, '#fbbf24', 6, 'spark');
          this.addPopup(p.x, p.y - 16, `+${p.value}`, undefined, '#fde047');
          this.callbacks.onPickupReward(p.value, 0);
        } else if (p.kind === 'diamond') {
          this.diamondsRun += p.value;
          this.turbo = Math.min(1, this.turbo + 0.4);
          this.sound.playDiamond();
          this.spawnBurst(p.x, p.y, '#38bdf8', 12, 'spark');
          this.addPopup(p.x, p.y - 18, `+${p.value} Diamond`, undefined, '#7dd3fc');
          this.callbacks.onPickupReward(0, p.value);
        } else {
          this.fuel = this.stats.fuelCap;
          this.sound.playFuel();
          this.spawnBurst(p.x, p.y, '#ef4444', 10, 'spark');
          this.addPopup(p.x, p.y - 20, 'Fuel Full!', undefined, '#fca5a5');
        }
      }
    }

    // Regular exhaust smoke puff
    if (gas && Math.random() < 0.22 && !turboActive) {
      this.particles.push({
        x: this.cx - cos * (v.chassisWidth * 0.5) - sin * 6,
        y: this.cy - sin * (v.chassisWidth * 0.5) + cos * 6,
        vx: this.cvx * 0.2 - cos * 65 + (Math.random() - 0.5) * 18,
        vy: -25 - Math.random() * 25,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        size: 5 + Math.random() * 4,
        color: 'rgba(203, 213, 225, 0.45)',
        gravity: -28,
        kind: 'smoke',
      });
    }

    // Prevent using unused local variable warning
    void upX;
    void upY;
  }

  private triggerEnd(reason: 'OUT_OF_FUEL' | 'DRIVER_DOWN'): void {
    if (this.endReason) return;
    this.endReason = reason;
    this.endDelay = reason === 'DRIVER_DOWN' ? 1.1 : 0.75;
  }

  private shake(mag: number, duration: number): void {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private addPopup(x: number, y: number, text: string, subtext: string | undefined, color: string): void {
    this.popups.push({
      x,
      y,
      vy: -56,
      text,
      subtext,
      color,
      life: 0,
      maxLife: 1.05,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, kind: Particle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.45,
        size: kind === 'confetti' ? 5 + Math.random() * 4 : 3 + Math.random() * 4,
        color: kind === 'confetti' ? ['#fbbf24', '#38bdf8', '#4ade80', '#f43f5e'][i % 4] : color,
        gravity: 340,
        kind,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke' || p.kind === 'dust') {
        p.size += dt * 14;
      }
    }
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      pop.y += pop.vy * dt;
      pop.vy *= 0.96;
      if (pop.life >= pop.maxLife) {
        this.popups.splice(i, 1);
      }
    }
  }

  private updateAmbient(dt: number): void {
    const type = this.trackSpec.ambientParticles;
    if (type === 'none' || type === 'stars') return;
    for (const f of this.ambient) {
      if (type === 'embers') {
        f.y -= f.speed * dt;
        f.x += Math.sin(this.simTime * 2 + f.drift) * 20 * dt;
        if (f.y < -20) {
          f.y = this.height + 20;
          f.x = Math.random() * this.width;
        }
      } else {
        f.y += f.speed * dt;
        f.x += f.drift * dt;
        if (f.y > this.height + 20) {
          f.y = -20;
          f.x = Math.random() * this.width;
        }
      }
    }
  }

  private pushHud(): void {
    const surf = this.terrain.getSurface(this.cx);
    this.callbacks.onHudUpdate({
      distance: Math.floor(this.maxDistance),
      bestDistance: Math.max(this.bestDistance, Math.floor(this.maxDistance)),
      speedKmh: Math.round((Math.hypot(this.cvx, this.cvy) / PIXELS_PER_METER) * 3.6),
      rpmRatio: Math.max(0, Math.min(1, this.rpmRatio)),
      fuel: Math.max(0, Math.min(1, this.fuel / Math.max(1, this.stats.fuelCap))),
      fuelLow: this.fuel / Math.max(1, this.stats.fuelCap) < 0.24,
      turbo: this.turbo,
      turboActive: this.nitroDown && this.turbo > 0.04 && this.fuel > 0 && !this.endReason,
      coinsRun: this.coinsRun + this.coinBonusRun,
      diamondsRun: this.diamondsRun + this.diamondBonusRun,
      coinsTotal: 0,
      diamondsTotal: 0,
      flipsRun: this.flipsRun,
      airTimeBest: this.airTimeBest,
      slopeDeg: Math.round((-surf.slopeAngle * 180) / Math.PI),
      airborne: !this.rearGrounded && !this.frontGrounded,
      newRecordCrossed: this.newRecordCrossed,
      headlightsOn: this.headlightsOn,
      gasDown: this.gasDown,
      brakeDown: this.brakeDown,
      nitroDown: this.nitroDown,
    });
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const t = this.trackSpec;

    // 1. Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, t.skyTop);
    sky.addColorStop(0.55, t.skyMid);
    sky.addColorStop(1, t.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Celestial body (Sun or Moon Earth)
    const sx = w * t.sunPos.x;
    const sy = h * t.sunPos.y;
    const glow = ctx.createRadialGradient(sx, sy, 12, sx, sy, 150);
    glow.addColorStop(0, t.sunGlow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 150, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = t.sunColor;
    ctx.beginPath();
    ctx.arc(sx, sy, t.id === 'moon' ? 24 : 38, 0, Math.PI * 2);
    ctx.fill();

    // Extra iconic Earth floating in Lunar sky
    if (t.id === 'moon') {
      this.drawStars(ctx, w, h);
      const ex = w * 0.24;
      const ey = h * 0.24;
      ctx.save();
      const eGrad = ctx.createRadialGradient(ex - 16, ey - 14, 10, ex, ey, 58);
      eGrad.addColorStop(0, '#60a5fa');
      eGrad.addColorStop(0.65, '#1d4ed8');
      eGrad.addColorStop(1, '#0c1f4a');
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(ex, ey, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(74, 222, 128, 0.55)';
      ctx.beginPath();
      ctx.arc(ex - 14, ey - 8, 18, 0, Math.PI * 2);
      ctx.arc(ex + 16, ey + 10, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      this.drawClouds(ctx, w, h);
    }

    // 3. Parallax mountain ridges
    this.drawParallaxLayer(ctx, w, h, 0.08, 0.52, 92, 0.0022, t.farHillColor, 1.3);
    this.drawParallaxLayer(ctx, w, h, 0.16, 0.62, 74, 0.0031, t.midHillColor, 3.7);
    this.drawParallaxLayer(ctx, w, h, 0.28, 0.72, 54, 0.0044, t.nearHillColor, 7.1);

    // 4. Camera transform for world rendering
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
      shakeY = (Math.random() - 0.5) * this.shakeMag * 2;
    }

    ctx.save();
    ctx.translate(w * 0.5 + shakeX, h * 0.56 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    const viewHalfW = (w * 0.55) / this.camZoom + 220;
    const minX = this.camX - viewHalfW;
    const maxX = this.camX + viewHalfW;

    // 5. Scenery props behind vehicle
    this.drawProps(ctx, minX, maxX);

    // 6. Start banner & personal best record flag
    this.drawStartBanner(ctx);
    if (this.bestDistance > 15) {
      this.drawRecordFlag(ctx, START_X + this.bestDistance * PIXELS_PER_METER, this.bestDistance);
    }

    // 7. Terrain polygon + crust stripe
    this.drawTerrain(ctx, minX, maxX);

    // 8. Pickups (Coins, Diamonds, Fuel Cans)
    this.drawPickups(ctx, minX, maxX);

    // 9. Vehicle shadow on ground beneath chassis
    const shadowSurf = this.terrain.getSurface(this.cx);
    const heightAbove = Math.max(0, shadowSurf.y - (this.cy + 40));
    const shadowAlpha = Math.max(0.05, 0.32 - heightAbove * 0.0012);
    const shadowScale = Math.max(0.45, 1 - heightAbove * 0.002);
    ctx.save();
    ctx.translate(this.cx, shadowSurf.y + 3);
    ctx.rotate(shadowSurf.slopeAngle);
    ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, this.vehicleSpec.chassisWidth * 0.58 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 10. Particles behind/under wheels
    this.drawParticles(ctx);

    // 11. Hero Vehicle!
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const rearWX = this.cx + this.vehicleSpec.rearAxleOffset * cos - this.rearDrop * sin;
    const rearWY = this.cy + this.vehicleSpec.rearAxleOffset * sin + this.rearDrop * cos;
    const frontWX = this.cx + this.vehicleSpec.frontAxleOffset * cos - this.frontDrop * sin;
    const frontWY = this.cy + this.vehicleSpec.frontAxleOffset * sin + this.frontDrop * cos;

    drawVehicle(ctx, this.vehicleSpec, this.cosmetics, {
      chassisX: this.cx,
      chassisY: this.cy,
      chassisAngle: this.angle,
      rearWheelX: rearWX,
      rearWheelY: rearWY,
      frontWheelX: frontWX,
      frontWheelY: frontWY,
      rearWheelAngle: this.rearAngle,
      frontWheelAngle: this.frontAngle,
      headBobX: this.headBobX,
      headBobY: this.headBobY,
      headAngle: this.headAngle,
      speedRatio: Math.min(1, Math.hypot(this.cvx, this.cvy) / 480),
      turboActive: this.mode === 'playing' && !this.endReason && this.nitroDown && this.turbo > 0.04 && this.fuel > 0,
      headlightsOn: this.headlightsOn || t.id === 'volcanic' || t.id === 'moon',
      throttle: this.gasDown ? 1 : 0,
      time: this.simTime,
    });

    // 12. Floating stunt & pickup popups
    this.drawPopups(ctx);

    ctx.restore();

    // 13. Foreground ambient weather (snow / embers / canyon dust)
    this.drawAmbient(ctx);
  }

  private drawStars(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    for (const s of this.ambient) {
      const x = (s.x * (w / 1800) - this.camX * 0.015) % w;
      const sx = x < 0 ? x + w : x;
      const sy = (s.y / 900) * (h * 0.72);
      const twinkle = 0.55 + Math.sin(this.simTime * 2.5 + s.drift) * 0.35;
      ctx.fillStyle = `rgba(248, 250, 252, ${s.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawClouds(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const cloudColor =
      this.trackSpec.id === 'volcanic'
        ? 'rgba(72, 34, 28, 0.42)'
        : this.trackSpec.id === 'redrock'
        ? 'rgba(255, 232, 198, 0.36)'
        : 'rgba(255, 255, 255, 0.62)';
    ctx.fillStyle = cloudColor;
    for (let i = 0; i < 6; i++) {
      const base = i * 320 + this.simTime * (8 + (i % 3) * 4) - this.camX * 0.05;
      const x = ((base % (w + 360)) + (w + 360)) % (w + 360) - 180;
      const y = h * (0.12 + (i % 3) * 0.09);
      const sc = 0.8 + (i % 3) * 0.25;
      ctx.beginPath();
      ctx.arc(x, y, 28 * sc, 0, Math.PI * 2);
      ctx.arc(x + 26 * sc, y - 10 * sc, 34 * sc, 0, Math.PI * 2);
      ctx.arc(x + 58 * sc, y, 26 * sc, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawParallaxLayer(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    factor: number,
    baseYRatio: number,
    amp: number,
    freq: number,
    color: string,
    phase: number
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    const step = 28;
    for (let x = 0; x <= w + step; x += step) {
      const wx = x + this.camX * factor;
      const ridge =
        Math.sin(wx * freq + phase) * amp +
        Math.sin(wx * freq * 2.1 + phase * 1.7) * (amp * 0.35);
      const y = h * baseYRatio + ridge - (this.camY - 260) * factor * 0.25;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  private drawTerrain(ctx: CanvasRenderingContext2D, minX: number, maxX: number): void {
    const t = this.trackSpec;
    const step = 18;
    const startX = Math.floor(minX / step) * step;
    const endX = Math.ceil(maxX / step) * step;
    const bottomY = this.camY + 950 / this.camZoom;

    // 1. Main deep subsoil fill
    const bodyGrad = ctx.createLinearGradient(0, this.camY - 200, 0, bottomY);
    bodyGrad.addColorStop(0, t.groundBody);
    bodyGrad.addColorStop(1, t.groundDeep);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(startX, bottomY);
    for (let x = startX; x <= endX; x += step) {
      ctx.lineTo(x, this.terrain.getHeight(x));
    }
    ctx.lineTo(endX, bottomY);
    ctx.closePath();
    ctx.fill();

    // 2. Stratified contour band (crisp visual contrast & speed reference)
    ctx.strokeStyle = t.groundStripe;
    ctx.lineWidth = 22;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let x = startX; x <= endX; x += step) {
      const y = this.terrain.getHeight(x) + 12;
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 3. Top surface rim (grass / sand / snow / basalt / regolith)
    ctx.strokeStyle = t.groundTop;
    ctx.lineWidth = 14;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += step) {
      const y = this.terrain.getHeight(x) + 3;
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 4. Sharp top contact highlight edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += step) {
      const y = this.terrain.getHeight(x);
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private drawProps(ctx: CanvasRenderingContext2D, minX: number, maxX: number): void {
    const spacing = this.trackSpec.id === 'moon' ? 520 : 210;
    const startIdx = Math.max(0, Math.floor(minX / spacing) - 1);
    const endIdx = Math.ceil(maxX / spacing) + 1;
    const type = this.trackSpec.propType;

    for (let i = startIdx; i <= endIdx; i++) {
      const prop = this.terrain.getPropAt(i);
      if (!prop.present) continue;
      const y = this.terrain.getHeight(prop.x);
      ctx.save();
      ctx.translate(prop.x, y);
      ctx.scale(prop.scale, prop.scale);

      if (type === 'pine' || type === 'spruce') {
        ctx.fillStyle = '#4a321f';
        ctx.fillRect(-5, -24, 10, 28);
        const foliage = type === 'spruce' ? '#2c546e' : '#2d5a36';
        ctx.fillStyle = foliage;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(0, -82 + k * 18);
          ctx.lineTo(-24 + k * 3, -38 + k * 15);
          ctx.lineTo(24 - k * 3, -38 + k * 15);
          ctx.closePath();
          ctx.fill();
        }
        if (type === 'spruce') {
          ctx.fillStyle = '#eef6fc';
          ctx.beginPath();
          ctx.moveTo(0, -82);
          ctx.lineTo(-10, -64);
          ctx.lineTo(10, -64);
          ctx.closePath();
          ctx.fill();
        }
      } else if (type === 'cactus') {
        ctx.fillStyle = '#3f6e3a';
        ctx.beginPath();
        ctx.roundRect(-7, -56, 14, 58, 7);
        ctx.roundRect(-22, -40, 16, 9, 4);
        ctx.roundRect(-22, -52, 9, 18, 4);
        ctx.roundRect(6, -34, 16, 9, 4);
        ctx.roundRect(13, -48, 9, 18, 4);
        ctx.fill();
      } else if (type === 'lava_rock') {
        ctx.fillStyle = '#1f1a1a';
        ctx.beginPath();
        ctx.moveTo(-22, 4);
        ctx.lineTo(-14, -36);
        ctx.lineTo(4, -46);
        ctx.lineTo(18, -22);
        ctx.lineTo(24, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, -6);
        ctx.lineTo(-2, -26);
        ctx.lineTo(8, -18);
        ctx.stroke();
      } else if (type === 'fence') {
        // Warm farmland wooden fence post & rails
        ctx.fillStyle = '#6b4728';
        ctx.fillRect(-16, -28, 6, 30);
        ctx.fillRect(10, -28, 6, 30);
        ctx.fillStyle = '#8c5e35';
        ctx.fillRect(-20, -22, 40, 4);
        ctx.fillRect(-20, -12, 40, 4);
      } else if (type === 'palm') {
        // Oasis desert palm
        ctx.strokeStyle = '#78502e';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.quadraticCurveTo(10, -34, 4, -68);
        ctx.stroke();
        ctx.fillStyle = '#3f7d3a';
        for (let f = -2; f <= 2; f++) {
          ctx.save();
          ctx.translate(4, -68);
          ctx.rotate(f * 0.62 - 0.1);
          ctx.beginPath();
          ctx.ellipse(16, 0, 18, 5, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (type === 'acacia') {
        // Flat-topped savanna acacia tree
        ctx.strokeStyle = '#5c4028';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.lineTo(-4, -36);
        ctx.lineTo(-16, -54);
        ctx.moveTo(-4, -36);
        ctx.lineTo(14, -52);
        ctx.stroke();
        ctx.fillStyle = '#556b2f';
        ctx.beginPath();
        ctx.ellipse(-2, -56, 36, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'rock') {
        // Mossy highland boulder
        ctx.fillStyle = '#434a45';
        ctx.beginPath();
        ctx.moveTo(-22, 4);
        ctx.lineTo(-16, -24);
        ctx.lineTo(4, -32);
        ctx.lineTo(22, -16);
        ctx.lineTo(24, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#4e6e48';
        ctx.beginPath();
        ctx.ellipse(0, -24, 14, 5, -0.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'flag') {
        // Moon expedition pole
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(0, -56);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(2, -54, 24, 14);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(2, -48, 24, 4);
      }

      ctx.restore();
    }
  }

  private drawStartBanner(ctx: CanvasRenderingContext2D): void {
    const gy = this.terrain.getHeight(START_X);
    ctx.save();
    ctx.translate(START_X - 42, gy);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-3, -108, 6, 110);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-3, -108, 44, 24);
    ctx.fillStyle = '#0f172a';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillRect(-3 + c * 11, -108 + r * 12, 11, 12);
        }
      }
    }
    ctx.restore();
  }

  private drawRecordFlag(ctx: CanvasRenderingContext2D, x: number, meters: number): void {
    const gy = this.terrain.getHeight(x);
    ctx.save();
    ctx.translate(x, gy);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-2, -96, 4, 98);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.moveTo(2, -96);
    ctx.lineTo(66, -84);
    ctx.lineTo(2, -70);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 12px "Barlow Condensed", sans-serif';
    ctx.fillText(`BEST ${Math.floor(meters)}m`, 8, -79);
    ctx.restore();
  }

  private drawPickups(ctx: CanvasRenderingContext2D, minX: number, maxX: number): void {
    for (const p of this.pickups) {
      if (p.collected || p.x < minX - 40 || p.x > maxX + 40) continue;
      const bob = Math.sin(this.simTime * 3.8 + p.phase) * 5;
      const py = p.y + bob;

      ctx.save();
      ctx.translate(p.x, py);

      if (p.kind === 'coin') {
        const tierColor =
          p.value >= 500 ? '#f43f5e' : p.value >= 100 ? '#facc15' : p.value >= 25 ? '#e2e8f0' : '#d97706';
        const innerColor =
          p.value >= 500 ? '#be123c' : p.value >= 100 ? '#ca8a04' : p.value >= 25 ? '#94a3b8' : '#92400e';
        const scaleX = 0.72 + Math.abs(Math.cos(this.simTime * 3 + p.phase)) * 0.28;
        ctx.scale(scaleX, 1);

        // Glow ring
        ctx.fillStyle = p.value >= 500 ? 'rgba(244,63,94,0.22)' : 'rgba(250,204,21,0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = tierColor;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = innerColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = '800 10px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.value), 0, 0.5);
      } else if (p.kind === 'diamond') {
        const pulse = 1 + Math.sin(this.simTime * 5 + p.phase) * 0.1;
        ctx.scale(pulse, pulse);
        // Cyan diamond aura
        const dGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
        dGlow.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
        dGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = dGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        // Faceted gem polygon
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(15, -4);
        ctx.lineTo(0, 18);
        ctx.lineTo(-15, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Specular facet
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(7, -4);
        ctx.lineTo(0, 2);
        ctx.lineTo(-7, -4);
        ctx.closePath();
        ctx.fill();
      } else {
        // Classic bright crimson fuel jerrycan
        const glowR = ctx.createRadialGradient(0, 0, 8, 0, 0, 32);
        glowR.addColorStop(0, 'rgba(239, 68, 68, 0.4)');
        glowR.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = glowR;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-16, -18, 32, 36, 5);
        ctx.fill();
        ctx.stroke();

        // Top cap & handle
        ctx.fillStyle = '#18181b';
        ctx.fillRect(-10, -24, 12, 6);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(6, -24, 7, 6);

        // White embossed X/drop emblem
        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-8, -6);
        ctx.lineTo(8, 10);
        ctx.moveTo(8, -6);
        ctx.lineTo(-8, 10);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 8);
        ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawPopups(ctx: CanvasRenderingContext2D): void {
    for (const pop of this.popups) {
      const alpha = Math.min(1, (1 - pop.life / pop.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 22px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 5;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);

      if (pop.subtext) {
        ctx.font = '700 14px "DM Sans", sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeText(pop.subtext, pop.x, pop.y + 18);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(pop.subtext, pop.x, pop.y + 18);
      }
      ctx.restore();
    }
  }

  private drawAmbient(ctx: CanvasRenderingContext2D): void {
    const type = this.trackSpec.ambientParticles;
    if (type === 'none' || type === 'stars') return;
    for (const f of this.ambient) {
      ctx.fillStyle =
        type === 'snow'
          ? `rgba(248, 250, 252, ${f.alpha * 0.8})`
          : type === 'embers'
          ? `rgba(251, 146, 60, ${f.alpha * 0.78})`
          : `rgba(217, 145, 85, ${f.alpha * 0.35})`;
      ctx.beginPath();
      ctx.arc(f.x % this.width, f.y % this.height, f.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
