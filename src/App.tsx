import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Car,
  Gem,
  MapPin,
  Play,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { GameHud } from './components/GameHud';
import { GarageModal } from './components/GarageModal';
import { PauseModal, RunSummaryModal } from './components/Overlays';
import {
  ACCESSORY_OPTIONS,
  EXHAUST_OPTIONS,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  PAINT_OPTIONS,
  TRACKS,
  VEHICLES,
  WHEEL_OPTIONS,
} from './game/data';
import { GameEngine } from './game/engine';
import { SoundEngine } from './game/sound';
import { loadSave, persistSave } from './game/storage';
import {
  AccessoryId,
  ExhaustStyleId,
  GameScreen,
  GarageTab,
  HudSnapshot,
  RunSummary,
  SaveData,
  TrackId,
  UpgradeKey,
  VehicleId,
  WheelStyleId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  distance: 0,
  bestDistance: 0,
  speedKmh: 0,
  rpmRatio: 0,
  fuel: 1,
  fuelLow: false,
  turbo: 1,
  turboActive: false,
  coinsRun: 0,
  diamondsRun: 0,
  coinsTotal: 0,
  diamondsTotal: 0,
  flipsRun: 0,
  airTimeBest: 0,
  slopeDeg: 0,
  airborne: false,
  newRecordCrossed: false,
  headlightsOn: false,
  gasDown: false,
  brakeDown: false,
  nitroDown: false,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const saveRef = useRef<SaveData>(loadSave());
  const screenRef = useRef<GameScreen>('TITLE');
  const keysRef = useRef({ gas: false, brake: false, nitro: false });
  const touchRef = useRef({ gas: false, brake: false, nitro: false });

  const [save, setSave] = useState<SaveData>(() => saveRef.current);
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [garageTab, setGarageTab] = useState<GarageTab>('upgrades');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [summary, setSummary] = useState<RunSummary | null>(null);

  const commitSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      persistSave(next);
      return next;
    });
  }, []);

  const syncControls = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setControls(
      keysRef.current.gas || touchRef.current.gas,
      keysRef.current.brake || touchRef.current.brake,
      keysRef.current.nitro || touchRef.current.nitro
    );
  }, []);

  const goScreen = useCallback((next: GameScreen) => {
    screenRef.current = next;
    setScreen(next);
  }, []);

  const startRace = useCallback(() => {
    const s = saveRef.current;
    soundRef.current?.unlock();
    soundRef.current?.playClick();
    keysRef.current = { gas: false, brake: false, nitro: false };
    touchRef.current = { gas: false, brake: false, nitro: false };
    setSummary(null);
    const engine = engineRef.current;
    if (engine) {
      const vs = s.vehicles[s.selectedVehicle];
      engine.configure(
        s.selectedVehicle,
        s.selectedTrack,
        vs.upgrades,
        vs.cosmetics,
        s.bestDistances[s.selectedTrack] || 0
      );
      engine.startRun(s.bestDistances[s.selectedTrack] || 0);
    }
    goScreen('PLAYING');
  }, [goScreen]);

  const openGarage = useCallback(
    (tab: GarageTab) => {
      soundRef.current?.unlock();
      soundRef.current?.playClick();
      setGarageTab(tab);
      engineRef.current?.setMode('title');
      goScreen('GARAGE');
    },
    [goScreen]
  );

  const returnToTitle = useCallback(() => {
    soundRef.current?.playClick();
    const s = saveRef.current;
    const vs = s.vehicles[s.selectedVehicle];
    engineRef.current?.configure(
      s.selectedVehicle,
      s.selectedTrack,
      vs.upgrades,
      vs.cosmetics,
      s.bestDistances[s.selectedTrack] || 0
    );
    engineRef.current?.setMode('title');
    setSummary(null);
    goScreen('TITLE');
  }, [goScreen]);

  // Boot Canvas Engine & Sound Engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const sound = new SoundEngine();
    sound.setMuted(saveRef.current.muted);
    soundRef.current = sound;

    const engine = new GameEngine(canvas, sound, {
      onHudUpdate: (snap) => {
        setHud(snap);
      },
      onPickupReward: (coins, diamonds) => {
        if (coins <= 0 && diamonds <= 0) return;
        commitSave((prev) => ({
          ...prev,
          coins: prev.coins + coins,
          diamonds: prev.diamonds + diamonds,
        }));
      },
      onRunEnd: (runSummary) => {
        setSummary(runSummary);
        commitSave((prev) => ({
          ...prev,
          bestDistances: {
            ...prev.bestDistances,
            [runSummary.trackId]: Math.max(
              prev.bestDistances[runSummary.trackId] || 0,
              runSummary.distance
            ),
          },
          totalRuns: prev.totalRuns + 1,
          totalFlips: prev.totalFlips + runSummary.flips,
          totalDistance: prev.totalDistance + runSummary.distance,
        }));
        goScreen('GAME_OVER');
      },
    });

    const s = saveRef.current;
    const vs = s.vehicles[s.selectedVehicle];
    engine.configure(
      s.selectedVehicle,
      s.selectedTrack,
      vs.upgrades,
      vs.cosmetics,
      s.bestDistances[s.selectedTrack] || 0
    );
    engine.setMode('title');
    engine.startLoop();
    engineRef.current = engine;

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.stopLoop();
      sound.dispose();
    };
  }, [commitSave, goScreen]);

  // Keep engine synced with selected vehicle/track/upgrades/cosmetics whenever in Title/Garage
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (screen === 'TITLE' || screen === 'GARAGE') {
      const vs = save.vehicles[save.selectedVehicle];
      engine.configure(
        save.selectedVehicle,
        save.selectedTrack,
        vs.upgrades,
        vs.cosmetics,
        save.bestDistances[save.selectedTrack] || 0
      );
    }
  }, [save, screen]);

  // Global keyboard bindings for responsive desktop play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'KeyR')) return;
      if (screenRef.current === 'PLAYING') {
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          soundRef.current?.unlock();
          keysRef.current.gas = true;
          syncControls();
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          soundRef.current?.unlock();
          keysRef.current.brake = true;
          syncControls();
        } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          e.preventDefault();
          keysRef.current.nitro = true;
          syncControls();
        } else if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          engineRef.current?.setMode('paused');
          goScreen('PAUSED');
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          startRace();
        } else if (e.code === 'KeyL') {
          engineRef.current?.toggleHeadlights();
        }
      } else if (screenRef.current === 'PAUSED') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          engineRef.current?.setMode('playing');
          goScreen('PLAYING');
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          startRace();
        }
      } else if (screenRef.current === 'GAME_OVER') {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') {
          e.preventDefault();
          startRace();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysRef.current.gas = false;
        syncControls();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysRef.current.brake = false;
        syncControls();
      } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        keysRef.current.nitro = false;
        syncControls();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [goScreen, startRace, syncControls]);

  // Garage / Store Handlers
  const handleToggleMute = () => {
    soundRef.current?.unlock();
    const nextMuted = !saveRef.current.muted;
    soundRef.current?.setMuted(nextMuted);
    commitSave((prev) => ({ ...prev, muted: nextMuted }));
  };

  const handleSelectVehicle = (id: VehicleId) => {
    if (!saveRef.current.vehicles[id]?.unlocked) return;
    soundRef.current?.playClick();
    commitSave((prev) => ({ ...prev, selectedVehicle: id }));
  };

  const handleUnlockVehicle = (id: VehicleId, payWith: 'coins' | 'diamonds') => {
    const spec = VEHICLES[id];
    commitSave((prev) => {
      if (prev.vehicles[id].unlocked) return prev;
      if (payWith === 'coins') {
        if (prev.coins < spec.priceCoins) return prev;
        soundRef.current?.playUpgrade();
        return {
          ...prev,
          coins: prev.coins - spec.priceCoins,
          selectedVehicle: id,
          vehicles: {
            ...prev.vehicles,
            [id]: { ...prev.vehicles[id], unlocked: true },
          },
        };
      } else {
        if (!spec.priceDiamonds || prev.diamonds < spec.priceDiamonds) return prev;
        soundRef.current?.playUpgrade();
        return {
          ...prev,
          diamonds: prev.diamonds - spec.priceDiamonds,
          selectedVehicle: id,
          vehicles: {
            ...prev.vehicles,
            [id]: { ...prev.vehicles[id], unlocked: true },
          },
        };
      }
    });
  };

  const handleSelectTrack = (id: TrackId) => {
    if (!saveRef.current.unlockedTracks[id]) return;
    soundRef.current?.playClick();
    commitSave((prev) => ({ ...prev, selectedTrack: id }));
  };

  const handleUnlockTrack = (id: TrackId, payWith: 'coins' | 'diamonds') => {
    const t = TRACKS[id];
    commitSave((prev) => {
      if (prev.unlockedTracks[id]) return prev;
      if (payWith === 'coins') {
        if (prev.coins < t.priceCoins) return prev;
        soundRef.current?.playUpgrade();
        return {
          ...prev,
          coins: prev.coins - t.priceCoins,
          selectedTrack: id,
          unlockedTracks: { ...prev.unlockedTracks, [id]: true },
        };
      } else {
        if (!t.priceDiamonds || prev.diamonds < t.priceDiamonds) return prev;
        soundRef.current?.playUpgrade();
        return {
          ...prev,
          diamonds: prev.diamonds - t.priceDiamonds,
          selectedTrack: id,
          unlockedTracks: { ...prev.unlockedTracks, [id]: true },
        };
      }
    });
  };

  const handleUpgrade = (key: UpgradeKey) => {
    commitSave((prev) => {
      const vid = prev.selectedVehicle;
      const vs = prev.vehicles[vid];
      const currentLvl = vs.upgrades[key];
      if (currentLvl >= MAX_UPGRADE_LEVEL) return prev;
      const cost = getUpgradeCost(key, currentLvl, vid);
      if (prev.coins < cost) return prev;
      soundRef.current?.playUpgrade();
      return {
        ...prev,
        coins: prev.coins - cost,
        vehicles: {
          ...prev.vehicles,
          [vid]: {
            ...vs,
            upgrades: { ...vs.upgrades, [key]: currentLvl + 1 },
          },
        },
      };
    });
  };

  const handlePaint = (paintId: string) => {
    const opt = PAINT_OPTIONS.find((p) => p.id === paintId);
    if (!opt) return;
    commitSave((prev) => {
      const vid = prev.selectedVehicle;
      const vs = prev.vehicles[vid];
      if (prev.unlockedPaints[paintId]) {
        soundRef.current?.playClick();
        return {
          ...prev,
          vehicles: { ...prev.vehicles, [vid]: { ...vs, cosmetics: { ...vs.cosmetics, paint: paintId } } },
        };
      }
      const useGems = Boolean(opt.priceDiamonds && opt.priceDiamonds > 0);
      if (useGems ? prev.diamonds < (opt.priceDiamonds ?? 0) : prev.coins < opt.priceCoins) return prev;
      soundRef.current?.playUpgrade();
      return {
        ...prev,
        coins: useGems ? prev.coins : prev.coins - opt.priceCoins,
        diamonds: useGems ? prev.diamonds - (opt.priceDiamonds ?? 0) : prev.diamonds,
        unlockedPaints: { ...prev.unlockedPaints, [paintId]: true },
        vehicles: { ...prev.vehicles, [vid]: { ...vs, cosmetics: { ...vs.cosmetics, paint: paintId } } },
      };
    });
  };

  const handleWheel = (wheelId: WheelStyleId) => {
    const opt = WHEEL_OPTIONS.find((w) => w.id === wheelId);
    if (!opt) return;
    commitSave((prev) => {
      const vid = prev.selectedVehicle;
      const vs = prev.vehicles[vid];
      if (prev.unlockedWheels[wheelId]) {
        soundRef.current?.playClick();
        return {
          ...prev,
          vehicles: { ...prev.vehicles, [vid]: { ...vs, cosmetics: { ...vs.cosmetics, wheelStyle: wheelId } } },
        };
      }
      const useGems = Boolean(opt.priceDiamonds && opt.priceDiamonds > 0);
      if (useGems ? prev.diamonds < (opt.priceDiamonds ?? 0) : prev.coins < opt.priceCoins) return prev;
      soundRef.current?.playUpgrade();
      return {
        ...prev,
        coins: useGems ? prev.coins : prev.coins - opt.priceCoins,
        diamonds: useGems ? prev.diamonds - (opt.priceDiamonds ?? 0) : prev.diamonds,
        unlockedWheels: { ...prev.unlockedWheels, [wheelId]: true },
        vehicles: { ...prev.vehicles, [vid]: { ...vs, cosmetics: { ...vs.cosmetics, wheelStyle: wheelId } } },
      };
    });
  };

  const handleExhaust = (exhaustId: ExhaustStyleId) => {
    const opt = EXHAUST_OPTIONS.find((e) => e.id === exhaustId);
    if (!opt) return;
    commitSave((prev) => {
      const vid = prev.selectedVehicle;
      const vs = prev.vehicles[vid];
      if (prev.unlockedExhausts[exhaustId]) {
        soundRef.current?.playClick();
        return {
          ...prev,
          vehicles: { ...prev.vehicles, [vid]: { ...vs, cosmetics: { ...vs.cosmetics, exhaustStyle: exhaustId } } },
        };
      }
      const useGems = Boolean(opt.priceDiamonds && opt.priceDiamonds > 0);
      if (useGems ? prev.diamonds < (opt.priceDiamonds ?? 0) : prev.coins < opt.priceCoins) return prev;
      soundRef.current?.playUpgrade();
      return {
        ...prev,
        coins: useGems ? prev.coins : prev.coins - opt.priceCoins,
        diamonds: useGems ? prev.diamonds - (opt.priceDiamonds ?? 0) : prev.diamonds,
        unlockedExhausts: { ...prev.unlockedExhausts, [exhaustId]: true },
        vehicles: { ...prev.vehicles, [vid]: { ...vs, cosmetics: { ...vs.cosmetics, exhaustStyle: exhaustId } } },
      };
    });
  };

  const handleAccessory = (accId: AccessoryId) => {
    const opt = ACCESSORY_OPTIONS.find((a) => a.id === accId);
    if (!opt) return;
    commitSave((prev) => {
      const vid = prev.selectedVehicle;
      const vs = prev.vehicles[vid];
      if (prev.unlockedAccessories[accId]) {
        soundRef.current?.playClick();
        return {
          ...prev,
          vehicles: { ...prev.vehicles, [vid]: { ...vs, cosmetics: { ...vs.cosmetics, accessory: accId } } },
        };
      }
      const useGems = Boolean(opt.priceDiamonds && opt.priceDiamonds > 0);
      if (useGems ? prev.diamonds < (opt.priceDiamonds ?? 0) : prev.coins < opt.priceCoins) return prev;
      soundRef.current?.playUpgrade();
      return {
        ...prev,
        coins: useGems ? prev.coins : prev.coins - opt.priceCoins,
        diamonds: useGems ? prev.diamonds - (opt.priceDiamonds ?? 0) : prev.diamonds,
        unlockedAccessories: { ...prev.unlockedAccessories, [accId]: true },
        vehicles: { ...prev.vehicles, [vid]: { ...vs, cosmetics: { ...vs.cosmetics, accessory: accId } } },
      };
    });
  };

  const activeVehicle = VEHICLES[save.selectedVehicle];
  const activeTrack = TRACKS[save.selectedTrack];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#161b20]">
      {/* Live Fullscreen Game Canvas (stays mounted for instant 60fps transitions) */}
      <canvas ref={canvasRef} className="block w-full h-full" />

      {/* TITLE SCREEN OVERLAY */}
      {screen === 'TITLE' && (
        <div className="absolute inset-0 flex flex-col justify-between p-5 sm:p-8 bg-gradient-to-b from-black/45 via-transparent to-black/62 pointer-events-none">
          {/* Clean Top Strip: Wallets & Sound */}
          <div className="flex items-center justify-between gap-4 pointer-events-auto">
            <div className="flex items-center gap-3.5 bg-[#10151c]/75 backdrop-blur-sm border border-white/15 rounded-lg px-3.5 py-2 text-sm">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-amber-400 border border-amber-700 inline-block" />
                <span className="font-mono-num font-bold text-amber-300">
                  {save.coins.toLocaleString()}
                </span>
              </div>
              <span className="text-white/25" aria-hidden="true">·</span>
              <div className="flex items-center gap-1.5">
                <Gem className="w-4 h-4 text-sky-400" />
                <span className="font-mono-num font-bold text-sky-300">
                  {save.diamonds.toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              title={save.muted ? 'Unmute audio' : 'Mute audio'}
              className="w-10 h-10 rounded-lg bg-[#10151c]/75 backdrop-blur-sm border border-white/15 text-slate-200 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Center-top bold Title Wordmark */}
          <div className="self-center sm:self-start sm:ml-4 mb-auto mt-6 sm:mt-8">
            <div className="text-xs sm:text-sm font-semibold text-amber-200 drop-shadow">
              {activeVehicle.name} · {activeTrack.name} · Best {save.bestDistances[save.selectedTrack] || 0}m
            </div>
            <h1 className="font-display font-extrabold text-6xl sm:text-8xl tracking-tight text-white leading-[0.9] drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
              Ridge Runner
            </h1>
          </div>

          {/* Clean Bottom Action Bar */}
          <div className="pointer-events-auto flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={startRace}
                className="h-13 px-8 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-2xl tracking-wide flex items-center justify-center gap-2.5 shadow-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-slate-950" />
                <span>Start Run</span>
              </button>

              <button
                type="button"
                onClick={() => openGarage('upgrades')}
                className="h-13 px-5 rounded-xl bg-[#141a22]/85 hover:bg-[#1e2631] backdrop-blur-sm border border-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Wrench className="w-4 h-4 text-amber-400" />
                <span>Garage</span>
              </button>

              <button
                type="button"
                onClick={() => openGarage('vehicles')}
                className="h-13 px-5 rounded-xl bg-[#141a22]/85 hover:bg-[#1e2631] backdrop-blur-sm border border-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Car className="w-4 h-4 text-sky-400" />
                <span>Vehicles</span>
              </button>

              <button
                type="button"
                onClick={() => openGarage('tracks')}
                className="h-13 px-5 rounded-xl bg-[#141a22]/85 hover:bg-[#1e2631] backdrop-blur-sm border border-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span>Tracks</span>
              </button>
            </div>

            <div className="hidden md:block text-xs text-slate-200/85 drop-shadow font-medium">
              D / → Gas (Lift Front in Air) &nbsp;·&nbsp; A / ← Brake / Reset &nbsp;·&nbsp; Space Turbo
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {screen === 'PLAYING' && (
        <GameHud
          hud={hud}
          coinsTotal={save.coins}
          diamondsTotal={save.diamonds}
          muted={save.muted}
          onPause={() => {
            engineRef.current?.setMode('paused');
            goScreen('PAUSED');
          }}
          onRestart={startRace}
          onToggleMute={handleToggleMute}
          onToggleLights={() => engineRef.current?.toggleHeadlights()}
          onSetGas={(down) => {
            soundRef.current?.unlock();
            touchRef.current.gas = down;
            syncControls();
          }}
          onSetBrake={(down) => {
            soundRef.current?.unlock();
            touchRef.current.brake = down;
            syncControls();
          }}
          onSetNitro={(down) => {
            soundRef.current?.unlock();
            touchRef.current.nitro = down;
            syncControls();
          }}
        />
      )}

      {/* GARAGE / VEHICLES / TRACKS WORKSHOP */}
      {screen === 'GARAGE' && (
        <GarageModal
          save={save}
          initialTab={garageTab}
          onClose={returnToTitle}
          onStartRace={startRace}
          onSelectVehicle={handleSelectVehicle}
          onUnlockVehicle={handleUnlockVehicle}
          onSelectTrack={handleSelectTrack}
          onUnlockTrack={handleUnlockTrack}
          onUpgrade={handleUpgrade}
          onEquipOrBuyPaint={handlePaint}
          onEquipOrBuyWheel={handleWheel}
          onEquipOrBuyExhaust={handleExhaust}
          onEquipOrBuyAccessory={handleAccessory}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'PAUSED' && (
        <PauseModal
          trackName={activeTrack.name}
          vehicleName={activeVehicle.name}
          onResume={() => {
            engineRef.current?.setMode('playing');
            goScreen('PLAYING');
          }}
          onRestart={startRace}
          onOpenGarage={() => openGarage('upgrades')}
          onTitle={returnToTitle}
        />
      )}

      {/* END OF RUN SUMMARY */}
      {screen === 'GAME_OVER' && summary && (
        <RunSummaryModal
          summary={summary}
          onRetry={startRace}
          onOpenGarage={() => openGarage('upgrades')}
          onOpenTracks={() => openGarage('tracks')}
        />
      )}
    </div>
  );
}
