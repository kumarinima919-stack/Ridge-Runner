import { TRACK_ORDER, VEHICLE_ORDER, VEHICLES } from './data';
import { SaveData, TrackId, VehicleId, VehicleSave } from './types';

const STORAGE_KEY = 'ridge_runner_save_v1';

function defaultVehicleSave(id: VehicleId): VehicleSave {
  const spec = VEHICLES[id];
  return {
    unlocked: id === 'trail_jeep',
    upgrades: {
      engine: 1,
      suspension: 1,
      tires: 1,
      drivetrain: 1,
      fuel: 1,
      turbo: 1,
    },
    cosmetics: {
      paint: spec.defaultPaint,
      wheelStyle: 'stock',
      exhaustStyle: 'stock',
      accessory: 'none',
    },
  };
}

export function createDefaultSave(): SaveData {
  const vehicles = {} as Record<VehicleId, VehicleSave>;
  for (const id of VEHICLE_ORDER) {
    vehicles[id] = defaultVehicleSave(id);
  }
  const unlockedTracks = {} as Record<TrackId, boolean>;
  const bestDistances = {} as Record<TrackId, number>;
  for (const tid of TRACK_ORDER) {
    unlockedTracks[tid] = tid === 'greenwood';
    bestDistances[tid] = 0;
  }

  return {
    version: 2,
    coins: 500,
    diamonds: 10,
    selectedVehicle: 'trail_jeep',
    selectedTrack: 'greenwood',
    vehicles,
    unlockedTracks,
    bestDistances,
    unlockedPaints: {
      olive: true,
      rally_red: true,
    },
    unlockedWheels: {
      stock: true,
      alloy: false,
      beadlock: false,
      gold_rally: false,
      heavy_mud: false,
    },
    unlockedExhausts: {
      stock: true,
      dual_chrome: false,
      side_stack: false,
      titanium_turbo: false,
    },
    unlockedAccessories: {
      none: true,
      roof_rack: false,
      light_bar: false,
      rear_wing: false,
      bullbar: false,
    },
    totalRuns: 0,
    totalFlips: 0,
    totalDistance: 0,
    muted: false,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const defaults = createDefaultSave();

    const mergedVehicles = { ...defaults.vehicles };
    if (parsed.vehicles) {
      for (const id of VEHICLE_ORDER) {
        if (parsed.vehicles[id]) {
          mergedVehicles[id] = {
            unlocked: Boolean(parsed.vehicles[id].unlocked),
            upgrades: {
              ...defaults.vehicles[id].upgrades,
              ...parsed.vehicles[id].upgrades,
            },
            cosmetics: {
              ...defaults.vehicles[id].cosmetics,
              ...parsed.vehicles[id].cosmetics,
            },
          };
        }
      }
    }
    mergedVehicles.trail_jeep.unlocked = true;

    const mergedTracks = { ...defaults.unlockedTracks };
    if (parsed.unlockedTracks) {
      for (const tid of TRACK_ORDER) {
        if (parsed.unlockedTracks[tid]) mergedTracks[tid] = true;
      }
    }
    mergedTracks.greenwood = true;

    const mergedBests = { ...defaults.bestDistances };
    if (parsed.bestDistances) {
      for (const tid of TRACK_ORDER) {
        if (typeof parsed.bestDistances[tid] === 'number') {
          mergedBests[tid] = parsed.bestDistances[tid];
        }
      }
    }

    return {
      ...defaults,
      ...parsed,
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : defaults.coins,
      diamonds:
        typeof parsed.diamonds === 'number' && Number.isFinite(parsed.diamonds)
          ? Math.max(0, Math.floor(parsed.diamonds))
          : defaults.diamonds,
      vehicles: mergedVehicles,
      unlockedTracks: mergedTracks,
      bestDistances: mergedBests,
      unlockedPaints: { ...defaults.unlockedPaints, ...(parsed.unlockedPaints ?? {}), olive: true, rally_red: true },
      unlockedWheels: { ...defaults.unlockedWheels, ...(parsed.unlockedWheels ?? {}), stock: true },
      unlockedExhausts: { ...defaults.unlockedExhausts, ...(parsed.unlockedExhausts ?? {}), stock: true },
      unlockedAccessories: { ...defaults.unlockedAccessories, ...(parsed.unlockedAccessories ?? {}), none: true },
      selectedVehicle:
        parsed.selectedVehicle && mergedVehicles[parsed.selectedVehicle]?.unlocked
          ? parsed.selectedVehicle
          : 'trail_jeep',
      selectedTrack:
        parsed.selectedTrack && mergedTracks[parsed.selectedTrack] ? parsed.selectedTrack : 'greenwood',
    };
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota issues
  }
}
