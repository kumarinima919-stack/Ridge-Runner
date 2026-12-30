import { TrackSpec } from './types';

export const PIXELS_PER_METER = 18;
export const BASE_GROUND_Y = 320;

// Deterministic hash for terrain roughness & scenery props
function hash1(n: number, seed: number): number {
  const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export class TerrainGenerator {
  private track: TrackSpec;
  private phases: number[];

  constructor(track: TrackSpec) {
    this.track = track;
    this.phases = [
      hash1(1, track.seed) * Math.PI * 2,
      hash1(2, track.seed) * Math.PI * 2,
      hash1(3, track.seed) * Math.PI * 2,
      hash1(4, track.seed) * Math.PI * 2,
      hash1(5, track.seed) * Math.PI * 2,
    ];
  }

  public setTrack(track: TrackSpec): void {
    this.track = track;
    this.phases = [
      hash1(1, track.seed) * Math.PI * 2,
      hash1(2, track.seed) * Math.PI * 2,
      hash1(3, track.seed) * Math.PI * 2,
      hash1(4, track.seed) * Math.PI * 2,
      hash1(5, track.seed) * Math.PI * 2,
    ];
  }

  public getTrack(): TrackSpec {
    return this.track;
  }

  /**
   * Returns world Y coordinate of terrain surface at world X.
   * Smaller Y is higher elevation (Canvas 2D coordinate system).
   */
  public getHeight(x: number): number {
    // Wall/flat launch zone behind start line
    if (x <= -180) {
      return BASE_GROUND_Y - (-180 - x) * 0.9;
    }
    if (x <= 120) {
      return BASE_GROUND_Y;
    }

    const dx = x - 120;
    const distMeters = dx / PIXELS_PER_METER;
    // Smooth ramp-in over the first 340px so launch feels flat & controlled
    const rampIn = Math.min(1, dx / 340);
    const smoothRamp = rampIn * rampIn * (3 - 2 * rampIn);

    // Three-stage progression:
    // 0-250m: Simple gentle rolling hills with playful little hop bumps
    // 250-750m: Medium waves, taller jumps, steadily steeper climbs
    // 750m+: Hard steep ridges, deep drops, and rugged kicker crests
    const midFactor = Math.min(1, Math.max(0, (distMeters - 160) / 420));
    const lateFactor = Math.min(1, Math.max(0, (distMeters - 620) / 680));
    const smoothMid = midFactor * midFactor * (3 - 2 * midFactor);
    const smoothLate = lateFactor * lateFactor * (3 - 2 * lateFactor);

    const t = this.track;
    // Gentle early slope -> steep challenging mountain climb later on
    const climb =
      -(dx * 0.012 * t.steepness) -
      Math.pow(Math.max(0, distMeters - 180), 1.18) * 0.16 * t.steepness -
      Math.pow(Math.max(0, distMeters - 650), 1.24) * 0.12 * t.steepness;

    // Clear amplitude escalation from simple opening to dramatic endgame peaks
    const ampScale = Math.min(2.75, 0.44 + smoothMid * 0.92 + smoothLate * 1.18);
    const A = t.hillAmpBase * ampScale;

    // Rolling main hills + progressive steep secondary ridges
    const w1 = Math.sin(dx * 0.0029 + this.phases[0]) * A * 1.12;
    const w2 =
      Math.sin(dx * 0.0068 + this.phases[1]) *
      A *
      (0.32 + smoothMid * 0.34 + smoothLate * 0.32) *
      t.steepness;
    // Playful early hop bumps that evolve into rough jagged trails late
    const w3 =
      Math.sin(dx * 0.0145 + this.phases[2]) *
      A *
      (0.14 + smoothMid * 0.18 + smoothLate * 0.22) *
      t.roughness;
    const w4 =
      Math.sin(dx * 0.031 + this.phases[3]) *
      (2.2 + smoothMid * 4.0 + smoothLate * 6.5) *
      t.roughness;

    // Bigger kicker jump lips become taller & launch cleanly at high speed
    const envelope = Math.max(0, Math.sin(dx * 0.0018 + this.phases[4]));
    const kicker =
      Math.sin(dx * 0.0112 + this.phases[0] * 0.7) *
      envelope *
      envelope *
      A *
      (0.38 + smoothMid * 0.4 + smoothLate * 0.34);

    return BASE_GROUND_Y + smoothRamp * (climb + w1 + w2 + w3 + w4 + kicker);
  }

  /**
   * Returns unit normal pointing upward (ny < 0) and slope angle in radians.
   */
  public getSurface(x: number): { y: number; nx: number; ny: number; slopeAngle: number } {
    const eps = 4;
    const y0 = this.getHeight(x - eps);
    const y1 = this.getHeight(x + eps);
    const y = (y0 + y1) * 0.5;
    const tx = eps * 2;
    const ty = y1 - y0;
    const len = Math.hypot(tx, ty) || 1;
    // Outward normal pointing UP (negative Y in canvas)
    const nx = ty / len;
    const ny = -tx / len;
    const slopeAngle = Math.atan2(ty, tx);
    return { y, nx, ny, slopeAngle };
  }

  /**
   * Deterministic decorative prop height/type for a given index along the track.
   */
  public getPropAt(index: number): { x: number; scale: number; variant: number; present: boolean } {
    const spacing = this.track.id === 'moon' ? 520 : 210;
    const r1 = hash1(index * 3 + 11, this.track.seed);
    const r2 = hash1(index * 7 + 29, this.track.seed);
    const r3 = hash1(index * 13 + 5, this.track.seed);
    const x = index * spacing + r1 * spacing * 0.7;
    return {
      x,
      scale: 0.72 + r2 * 0.62,
      variant: Math.floor(r3 * 3),
      present: x > 240 && r3 > (this.track.id === 'moon' ? 0.45 : 0.24),
    };
  }
}
