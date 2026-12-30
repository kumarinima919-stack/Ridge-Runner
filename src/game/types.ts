export type GameScreen = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GARAGE' | 'GAME_OVER';

export type GarageTab = 'upgrades' | 'parts' | 'vehicles' | 'tracks';

export type VehicleId =
  | 'trail_jeep'
  | 'farm_tractor'
  | 'dune_buggy'
  | 'mini_baja'
  | 'motocross'
  | 'quad_atv'
  | 'desert_pickup'
  | 'rally_wagon'
  | 'swamp_crawler'
  | 'monster_rig'
  | 'baja_trophy'
  | 'snow_cat'
  | 'rock_bouncer'
  | 'street_muscle'
  | 'rally_coupe'
  | 'safari_6x6'
  | 'super_buggy'
  | 'military_humvee'
  | 'heavy_dozer'
  | 'hyper_rally'
  | 'drag_crawler'
  | 'monster_bus'
  | 'lunar_rover'
  | 'cyber_apex';

export type TrackId =
  | 'greenwood'
  | 'country_lane'
  | 'pine_valley'
  | 'sandy_dunes'
  | 'redrock'
  | 'savanna'
  | 'glacier'
  | 'swamp_ridge'
  | 'volcanic'
  | 'moon';

export type UpgradeKey =
  | 'engine'
  | 'suspension'
  | 'tires'
  | 'drivetrain'
  | 'fuel'
  | 'turbo';

export type WheelStyleId = 'stock' | 'alloy' | 'beadlock' | 'gold_rally' | 'heavy_mud';
export type ExhaustStyleId = 'stock' | 'dual_chrome' | 'side_stack' | 'titanium_turbo';
export type AccessoryId = 'none' | 'roof_rack' | 'light_bar' | 'rear_wing' | 'bullbar';

export type DriveType = 'RWD' | 'FWD' | 'AWD';

export type VehicleBodyStyle =
  | 'jeep'
  | 'tractor'
  | 'buggy'
  | 'hatch'
  | 'bike'
  | 'atv'
  | 'pickup'
  | 'wagon'
  | 'suv'
  | 'monster'
  | 'trophy'
  | 'snowcat'
  | 'bouncer'
  | 'muscle'
  | 'rally'
  | 'safari'
  | 'humvee'
  | 'tank'
  | 'hyper'
  | 'dragster'
  | 'bus'
  | 'rover'
  | 'cyber';

export interface VehicleBaseSpec {
  id: VehicleId;
  bodyStyle: VehicleBodyStyle;
  name: string;
  tagline: string;
  priceCoins: number;
  priceDiamonds: number;
  requireDiamonds?: boolean;
  driveType: DriveType;
  wheelbase: number;
  frontAxleOffset: number;
  rearAxleOffset: number;
  axleRestDrop: number;
  wheelRadiusRear: number;
  wheelRadiusFront: number;
  chassisWidth: number;
  chassisHeight: number;
  mass: number;
  inertia: number;
  baseTorque: number;
  baseMaxOmega: number;
  baseSpringK: number;
  baseDamperC: number;
  baseGrip: number;
  baseAirControl: number;
  baseFuelCap: number;
  baseFuelBurn: number;
  baseTurboPower: number;
  rollCageProtection: number;
  driverSeatX: number;
  driverSeatY: number;
  defaultPaint: string;
  defaultSecondary: string;
  enginePitch: number;
  engineStyle: 'classic' | 'buggy' | 'bike' | 'v8' | 'rally' | 'electric';
  statsDisplay: {
    power: number;
    grip: number;
    suspension: number;
    stunt: number;
  };
}

export interface UpgradeLevels {
  engine: number;
  suspension: number;
  tires: number;
  drivetrain: number;
  fuel: number;
  turbo: number;
}

export interface VehicleCosmetics {
  paint: string;
  wheelStyle: WheelStyleId;
  exhaustStyle: ExhaustStyleId;
  accessory: AccessoryId;
}

export interface VehicleSave {
  unlocked: boolean;
  upgrades: UpgradeLevels;
  cosmetics: VehicleCosmetics;
}

export interface PaintOption {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  priceCoins: number;
  priceDiamonds?: number;
}

export interface WheelOption {
  id: WheelStyleId;
  name: string;
  priceCoins: number;
  priceDiamonds?: number;
  gripBonus: number;
  desc: string;
}

export interface ExhaustOption {
  id: ExhaustStyleId;
  name: string;
  priceCoins: number;
  priceDiamonds?: number;
  turboBonus: number;
  flameColor: string;
  desc: string;
}

export interface AccessoryOption {
  id: AccessoryId;
  name: string;
  priceCoins: number;
  priceDiamonds?: number;
  desc: string;
}

export interface TrackSpec {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: 'Starter' | 'Easy' | 'Easy+' | 'Medium' | 'Medium+' | 'Hard' | 'Hard+' | 'Very Hard' | 'Extreme' | 'Low-G';
  priceCoins: number;
  priceDiamonds?: number;
  gravity: number;
  friction: number;
  fuelInterval: number;
  coinValueMult: number;
  diamondChance: number;
  hillAmpBase: number;
  hillAmpGrowth: number;
  steepness: number;
  roughness: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunColor: string;
  sunGlow: string;
  sunPos: { x: number; y: number };
  farHillColor: string;
  midHillColor: string;
  nearHillColor: string;
  groundTop: string;
  groundStripe: string;
  groundBody: string;
  groundDeep: string;
  dustColor: string;
  ambientParticles: 'none' | 'dust' | 'snow' | 'embers' | 'stars';
  propType: 'pine' | 'fence' | 'cactus' | 'palm' | 'acacia' | 'spruce' | 'rock' | 'lava_rock' | 'flag';
  seed: number;
}

export interface SaveData {
  version: number;
  coins: number;
  diamonds: number;
  selectedVehicle: VehicleId;
  selectedTrack: TrackId;
  vehicles: Record<VehicleId, VehicleSave>;
  unlockedTracks: Record<TrackId, boolean>;
  bestDistances: Record<TrackId, number>;
  unlockedPaints: Record<string, boolean>;
  unlockedWheels: Record<WheelStyleId, boolean>;
  unlockedExhausts: Record<ExhaustStyleId, boolean>;
  unlockedAccessories: Record<AccessoryId, boolean>;
  totalRuns: number;
  totalFlips: number;
  totalDistance: number;
  muted: boolean;
}

export interface HudSnapshot {
  distance: number;
  bestDistance: number;
  speedKmh: number;
  rpmRatio: number;
  fuel: number;
  fuelLow: boolean;
  turbo: number;
  turboActive: boolean;
  coinsRun: number;
  diamondsRun: number;
  coinsTotal: number;
  diamondsTotal: number;
  flipsRun: number;
  airTimeBest: number;
  slopeDeg: number;
  airborne: boolean;
  newRecordCrossed: boolean;
  headlightsOn: boolean;
  gasDown: boolean;
  brakeDown: boolean;
  nitroDown: boolean;
}

export interface RunSummary {
  reason: 'OUT_OF_FUEL' | 'DRIVER_DOWN';
  trackId: TrackId;
  vehicleId: VehicleId;
  distance: number;
  previousBest: number;
  isNewBest: boolean;
  coinsCollected: number;
  coinBonus: number;
  totalCoinsEarned: number;
  diamondsCollected: number;
  diamondBonus: number;
  totalDiamondsEarned: number;
  flips: number;
  wheelies: number;
  maxAirTime: number;
  topSpeedKmh: number;
}

export interface ComputedStats {
  torque: number;
  maxOmega: number;
  springK: number;
  damperC: number;
  grip: number;
  airControl: number;
  fuelCap: number;
  fuelBurn: number;
  turboPower: number;
  turboRecharge: number;
  magnetRadius: number;
  powerRating: number;
  suspensionRating: number;
  gripRating: number;
  drivetrainRating: number;
}
