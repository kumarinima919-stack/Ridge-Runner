import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Flame,
  Gem,
  Lightbulb,
  Lock,
  Play,
  Wrench,
} from 'lucide-react';
import {
  ACCESSORY_OPTIONS,
  computeVehicleStats,
  EXHAUST_OPTIONS,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  PAINT_OPTIONS,
  TRACK_ORDER,
  TRACKS,
  UPGRADE_META,
  VEHICLE_ORDER,
  VEHICLES,
  WHEEL_OPTIONS,
} from '../game/data';
import {
  AccessoryId,
  ExhaustStyleId,
  GarageTab,
  SaveData,
  TrackId,
  UpgradeKey,
  VehicleId,
  WheelStyleId,
} from '../game/types';
import { GaragePreview } from './GaragePreview';

interface GarageModalProps {
  save: SaveData;
  initialTab: GarageTab;
  onClose: () => void;
  onStartRace: () => void;
  onSelectVehicle: (id: VehicleId) => void;
  onUnlockVehicle: (id: VehicleId, payWith: 'coins' | 'diamonds') => void;
  onSelectTrack: (id: TrackId) => void;
  onUnlockTrack: (id: TrackId, payWith: 'coins' | 'diamonds') => void;
  onUpgrade: (key: UpgradeKey) => void;
  onEquipOrBuyPaint: (paintId: string) => void;
  onEquipOrBuyWheel: (wheelId: WheelStyleId) => void;
  onEquipOrBuyExhaust: (exhaustId: ExhaustStyleId) => void;
  onEquipOrBuyAccessory: (accId: AccessoryId) => void;
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-20 text-slate-300 font-medium shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{ width: `${Math.max(4, Math.min(100, value))}%`, backgroundColor: color }}
        />
      </div>
      <span className="w-8 text-right font-mono-num text-slate-200">{value}</span>
    </div>
  );
}

export function GarageModal({
  save,
  initialTab,
  onClose,
  onStartRace,
  onSelectVehicle,
  onUnlockVehicle,
  onSelectTrack,
  onUnlockTrack,
  onUpgrade,
  onEquipOrBuyPaint,
  onEquipOrBuyWheel,
  onEquipOrBuyExhaust,
  onEquipOrBuyAccessory,
}: GarageModalProps) {
  const [tab, setTab] = useState<GarageTab>(initialTab);
  const [bounceCount, setBounceCount] = useState(0);
  const [lightsOn, setLightsOn] = useState(true);
  const [revTest, setRevTest] = useState(false);

  const activeVehicle = VEHICLES[save.selectedVehicle];
  const activeSave = save.vehicles[save.selectedVehicle];
  const activeTrack = TRACKS[save.selectedTrack];
  const stats = computeVehicleStats(activeVehicle, activeSave.upgrades, activeSave.cosmetics);

  const triggerBounce = () => setBounceCount((c) => c + 1);

  return (
    <div className="fixed inset-0 z-40 bg-[#12171d] flex flex-col">
      {/* Clean top bar */}
      <header className="h-15 shrink-0 px-4 sm:px-6 border-b border-white/10 flex items-center justify-between gap-4 bg-[#161c24]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-lg border border-white/12 text-slate-200 hover:bg-white/10 flex items-center gap-1.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <span className="font-display font-extrabold text-2xl tracking-tight text-white whitespace-nowrap">
            Workshop Garage
          </span>
        </div>

        {/* Wallets */}
        <div className="flex items-center gap-4 text-sm shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full bg-amber-400 border border-amber-700 inline-block" />
            <span className="font-mono-num font-bold text-amber-300">
              {save.coins.toLocaleString()}
            </span>
          </div>
          <span className="text-white/20" aria-hidden="true">·</span>
          <div className="flex items-center gap-1.5">
            <Gem className="w-4 h-4 text-sky-400" />
            <span className="font-mono-num font-bold text-sky-300">
              {save.diamonds.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={onStartRace}
            className="hidden sm:flex h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base tracking-wide items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Drive {activeTrack.name}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left: Live Vehicle Preview Bay */}
        <section className="lg:w-[46%] xl:w-[48%] shrink-0 h-60 sm:h-72 lg:h-full relative border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col bg-[#1b2128]">
          <div className="relative flex-1 min-h-0">
            <GaragePreview
              vehicle={activeVehicle}
              cosmetics={activeSave.cosmetics}
              bounceTrigger={bounceCount}
              headlightsOn={lightsOn}
              revTest={revTest}
            />

            {/* Top-left clean unboxed vehicle title */}
            <div className="pointer-events-none absolute top-4 left-5">
              <div className="text-xs font-medium text-amber-400">
                {activeVehicle.driveType} · {activeTrack.name}
              </div>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white leading-none tracking-tight mt-0.5">
                {activeVehicle.name}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xs hidden sm:block">
                {activeVehicle.tagline}
              </p>
            </div>

            {/* Bottom interactive workshop controls */}
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Click vehicle to test suspension
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setLightsOn((v) => !v)}
                  className={`h-8 px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    lightsOn
                      ? 'bg-amber-400/20 border-amber-400/60 text-amber-200'
                      : 'bg-[#12171d]/80 border-white/15 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Lights</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => setRevTest(true)}
                  onPointerUp={() => setRevTest(false)}
                  onPointerLeave={() => setRevTest(false)}
                  onPointerCancel={() => setRevTest(false)}
                  className={`h-8 px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    revTest
                      ? 'bg-sky-500 border-sky-300 text-white'
                      : 'bg-[#12171d]/80 border-white/15 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Rev Turbo</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Computed Stats Bar */}
          <div className="hidden lg:grid grid-cols-2 gap-x-6 gap-y-2.5 px-6 py-4 bg-[#14191f] border-t border-white/10">
            <StatBar label="Power" value={stats.powerRating} color="#f59e0b" />
            <StatBar label="Suspension" value={stats.suspensionRating} color="#38bdf8" />
            <StatBar label="Grip" value={stats.gripRating} color="#22c55e" />
            <StatBar label="Air / Boost" value={stats.drivetrainRating} color="#fb7185" />
          </div>
        </section>

        {/* Right: Tabbed Workshop Controls */}
        <section className="flex-1 min-h-0 flex flex-col bg-[#161c24]">
          {/* Segmented Tab Strip */}
          <nav className="shrink-0 px-4 sm:px-6 pt-3 pb-3 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'upgrades', label: 'Upgrades' },
                { id: 'parts', label: 'Parts & Paint' },
                { id: 'vehicles', label: `Vehicles (${VEHICLE_ORDER.length})` },
                { id: 'tracks', label: `Tracks (${TRACK_ORDER.length})` },
              ] as { id: GarageTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  tab === t.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          {/* Scrollable Tab Content */}
          <div className="flex-1 min-h-0 overflow-y-auto garage-scroll p-4 sm:p-6">
            {/* UPGRADES TAB */}
            {tab === 'upgrades' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {UPGRADE_META.map((u) => {
                  const lvl = activeSave.upgrades[u.key];
                  const isMax = lvl >= MAX_UPGRADE_LEVEL;
                  const cost = getUpgradeCost(u.key, lvl, activeVehicle.id);
                  const canAfford = !isMax && save.coins >= cost;

                  return (
                    <div
                      key={u.key}
                      className="rounded-xl bg-[#1d242e] border border-white/10 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-xl text-white tracking-tight">
                            {u.label}
                          </span>
                          <span className="font-mono-num text-xs font-semibold text-amber-300">
                            Lv {lvl} / {MAX_UPGRADE_LEVEL}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{u.shortDesc}</p>

                        {/* 10-step segmented level gauge */}
                        <div className="grid grid-cols-10 gap-1 mt-3">
                          {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, i) => (
                            <div
                              key={i}
                              className={`h-2 rounded-xs ${
                                i < lvl ? 'bg-amber-400' : 'bg-white/10'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          onUpgrade(u.key);
                          triggerBounce();
                        }}
                        className={`h-9 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                          isMax
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                            : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-white/8 text-slate-500 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Maxed Out</span>
                          </>
                        ) : (
                          <>
                            <Wrench className="w-3.5 h-3.5" />
                            <span className="font-mono-num">{cost.toLocaleString()} coins</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* PARTS & PAINT TAB */}
            {tab === 'parts' && (
              <div className="flex flex-col gap-7">
                {/* Paint Colors */}
                <div>
                  <h3 className="font-display font-bold text-xl text-white mb-3">Paint Livery</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {PAINT_OPTIONS.map((p) => {
                      const unlocked = Boolean(save.unlockedPaints[p.id]);
                      const equipped = activeSave.cosmetics.paint === p.id;
                      const useGems = Boolean(p.priceDiamonds && p.priceDiamonds > 0);
                      const affordable = unlocked || (useGems ? save.diamonds >= (p.priceDiamonds ?? 0) : save.coins >= p.priceCoins);

                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={!affordable}
                          onClick={() => {
                            onEquipOrBuyPaint(p.id);
                            triggerBounce();
                          }}
                          className={`rounded-xl border p-3 text-left transition-colors ${
                            equipped
                              ? 'border-amber-400 bg-amber-400/10'
                              : affordable
                              ? 'border-white/12 bg-[#1d242e] hover:border-white/30 cursor-pointer'
                              : 'border-white/8 bg-[#181e26] opacity-55 cursor-not-allowed'
                          }`}
                        >
                          <div className="h-8 rounded-md flex overflow-hidden border border-black/30 mb-2">
                            <div className="flex-1" style={{ backgroundColor: p.primary }} />
                            <div className="w-4" style={{ backgroundColor: p.secondary }} />
                            <div className="w-2.5" style={{ backgroundColor: p.accent }} />
                          </div>
                          <div className="text-xs font-semibold text-white truncate">{p.name}</div>
                          <div className="text-[11px] font-mono-num mt-0.5 text-slate-300">
                            {equipped
                              ? 'Equipped'
                              : unlocked
                              ? 'Owned'
                              : useGems
                              ? `${p.priceDiamonds} gems`
                              : `${p.priceCoins.toLocaleString()} coins`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Wheels & Tires */}
                <div>
                  <h3 className="font-display font-bold text-xl text-white mb-3">Wheels & Rims</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {WHEEL_OPTIONS.map((w) => {
                      const unlocked = Boolean(save.unlockedWheels[w.id]);
                      const equipped = activeSave.cosmetics.wheelStyle === w.id;
                      const useGems = Boolean(w.priceDiamonds && w.priceDiamonds > 0);
                      const affordable = unlocked || (useGems ? save.diamonds >= (w.priceDiamonds ?? 0) : save.coins >= w.priceCoins);

                      return (
                        <button
                          key={w.id}
                          type="button"
                          disabled={!affordable}
                          onClick={() => {
                            onEquipOrBuyWheel(w.id);
                            triggerBounce();
                          }}
                          className={`rounded-xl border p-3.5 text-left flex items-center justify-between gap-3 transition-colors ${
                            equipped
                              ? 'border-amber-400 bg-amber-400/10'
                              : affordable
                              ? 'border-white/12 bg-[#1d242e] hover:border-white/30 cursor-pointer'
                              : 'border-white/8 bg-[#181e26] opacity-55 cursor-not-allowed'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white">{w.name}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{w.desc}</div>
                          </div>
                          <span className="font-mono-num text-xs font-semibold shrink-0 text-amber-300">
                            {equipped
                              ? 'Equipped'
                              : unlocked
                              ? 'Select'
                              : useGems
                              ? `${w.priceDiamonds} gems`
                              : w.priceCoins.toLocaleString()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Exhaust Pipes */}
                <div>
                  <h3 className="font-display font-bold text-xl text-white mb-3">Exhaust Systems</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {EXHAUST_OPTIONS.map((ex) => {
                      const unlocked = Boolean(save.unlockedExhausts[ex.id]);
                      const equipped = activeSave.cosmetics.exhaustStyle === ex.id;
                      const useGems = Boolean(ex.priceDiamonds && ex.priceDiamonds > 0);
                      const affordable = unlocked || (useGems ? save.diamonds >= (ex.priceDiamonds ?? 0) : save.coins >= ex.priceCoins);

                      return (
                        <button
                          key={ex.id}
                          type="button"
                          disabled={!affordable}
                          onClick={() => {
                            onEquipOrBuyExhaust(ex.id);
                            triggerBounce();
                          }}
                          className={`rounded-xl border p-3.5 text-left flex items-center justify-between gap-3 transition-colors ${
                            equipped
                              ? 'border-amber-400 bg-amber-400/10'
                              : affordable
                              ? 'border-white/12 bg-[#1d242e] hover:border-white/30 cursor-pointer'
                              : 'border-white/8 bg-[#181e26] opacity-55 cursor-not-allowed'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white flex items-center gap-2">
                              <span>{ex.name}</span>
                              <span
                                className="w-2.5 h-2.5 rounded-full inline-block"
                                style={{ backgroundColor: ex.flameColor }}
                              />
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">{ex.desc}</div>
                          </div>
                          <span className="font-mono-num text-xs font-semibold shrink-0 text-amber-300">
                            {equipped
                              ? 'Equipped'
                              : unlocked
                              ? 'Select'
                              : useGems
                              ? `${ex.priceDiamonds} gems`
                              : ex.priceCoins.toLocaleString()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accessories */}
                <div>
                  <h3 className="font-display font-bold text-xl text-white mb-3">Body Accessories</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ACCESSORY_OPTIONS.map((ac) => {
                      const unlocked = Boolean(save.unlockedAccessories[ac.id]);
                      const equipped = activeSave.cosmetics.accessory === ac.id;
                      const useGems = Boolean(ac.priceDiamonds && ac.priceDiamonds > 0);
                      const affordable = unlocked || (useGems ? save.diamonds >= (ac.priceDiamonds ?? 0) : save.coins >= ac.priceCoins);

                      return (
                        <button
                          key={ac.id}
                          type="button"
                          disabled={!affordable}
                          onClick={() => {
                            onEquipOrBuyAccessory(ac.id);
                            triggerBounce();
                          }}
                          className={`rounded-xl border p-3.5 text-left flex items-center justify-between gap-3 transition-colors ${
                            equipped
                              ? 'border-amber-400 bg-amber-400/10'
                              : affordable
                              ? 'border-white/12 bg-[#1d242e] hover:border-white/30 cursor-pointer'
                              : 'border-white/8 bg-[#181e26] opacity-55 cursor-not-allowed'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white">{ac.name}</div>
                            <div className="text-xs text-slate-400 mt-0.5">{ac.desc}</div>
                          </div>
                          <span className="font-mono-num text-xs font-semibold shrink-0 text-amber-300">
                            {equipped
                              ? 'Equipped'
                              : unlocked
                              ? 'Select'
                              : useGems
                              ? `${ac.priceDiamonds} gems`
                              : ac.priceCoins.toLocaleString()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* VEHICLES TAB */}
            {tab === 'vehicles' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {VEHICLE_ORDER.map((vid) => {
                  const spec = VEHICLES[vid];
                  const vsave = save.vehicles[vid];
                  const isSelected = save.selectedVehicle === vid;
                  const canCoins = save.coins >= spec.priceCoins;
                  const canGems = spec.priceDiamonds > 0 && save.diamonds >= spec.priceDiamonds;

                  return (
                    <div
                      key={vid}
                      className={`rounded-xl border p-3.5 flex flex-col gap-2.5 ${
                        isSelected
                          ? 'border-amber-400 bg-amber-400/8'
                          : 'border-white/10 bg-[#1d242e]'
                      }`}
                    >
                      <div className="h-24 w-full rounded-lg bg-[#14191f] relative overflow-hidden">
                        <GaragePreview
                          vehicle={spec}
                          cosmetics={vsave.cosmetics}
                          bounceTrigger={0}
                          headlightsOn={false}
                          revTest={false}
                          compact
                          staticOnly
                        />
                        {!vsave.unlocked && (
                          <div className="absolute top-2 right-2 text-slate-400">
                            <Lock className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display font-bold text-xl text-white">{spec.name}</span>
                          <span className="text-xs text-slate-400">{spec.driveType}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{spec.tagline}</p>
                      </div>

                      {vsave.unlocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectVehicle(vid);
                            triggerBounce();
                          }}
                          className={`h-9 rounded-lg font-semibold text-sm transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                              : 'bg-white/10 hover:bg-white/20 text-white'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Select Vehicle'}
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!canCoins}
                            onClick={() => onUnlockVehicle(vid, 'coins')}
                            className={`flex-1 h-9 rounded-lg font-mono-num text-xs font-bold transition-colors ${
                              canCoins
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                : 'bg-white/8 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {spec.priceCoins.toLocaleString()} coins
                          </button>
                          {spec.priceDiamonds > 0 && (
                            <button
                              type="button"
                              disabled={!canGems}
                              onClick={() => onUnlockVehicle(vid, 'diamonds')}
                              className={`h-9 px-3 rounded-lg font-mono-num text-xs font-bold flex items-center gap-1 transition-colors ${
                                canGems
                                  ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                                  : 'bg-white/8 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <Gem className="w-3.5 h-3.5" />
                              {spec.priceDiamonds}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* TRACKS TAB */}
            {tab === 'tracks' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {TRACK_ORDER.map((tid) => {
                  const t = TRACKS[tid];
                  const unlocked = Boolean(save.unlockedTracks[tid]);
                  const selected = save.selectedTrack === tid;
                  const best = save.bestDistances[tid] || 0;
                  const canCoins = save.coins >= t.priceCoins;
                  const canGems = Boolean(t.priceDiamonds && save.diamonds >= t.priceDiamonds);

                  return (
                    <div
                      key={tid}
                      className={`rounded-xl border overflow-hidden flex flex-col ${
                        selected
                          ? 'border-amber-400 bg-amber-400/8'
                          : 'border-white/10 bg-[#1d242e]'
                      }`}
                    >
                      {/* Painted scenic track preview banner */}
                      <div
                        className="h-24 relative overflow-hidden"
                        style={{
                          background: `linear-gradient(180deg, ${t.skyTop} 0%, ${t.skyMid} 55%, ${t.skyBottom} 100%)`,
                        }}
                      >
                        <div
                          className="absolute rounded-full w-10 h-10"
                          style={{
                            left: `${t.sunPos.x * 100}%`,
                            top: `${t.sunPos.y * 100}%`,
                            backgroundColor: t.sunColor,
                            boxShadow: `0 0 28px ${t.sunGlow}`,
                            transform: 'translate(-50%, -50%)',
                          }}
                        />
                        <svg viewBox="0 0 320 96" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
                          <path d="M0 96 L0 58 Q70 30 140 52 T280 42 L320 50 L320 96 Z" fill={t.farHillColor} />
                          <path d="M0 96 L0 70 Q90 48 165 68 T320 58 L320 96 Z" fill={t.midHillColor} />
                          <path d="M0 96 L0 78 Q80 62 175 76 T320 68 L320 96 Z" fill={t.groundBody} />
                          <path d="M0 78 Q80 62 175 76 T320 68" fill="none" stroke={t.groundTop} strokeWidth="6" />
                        </svg>
                        {!unlocked && (
                          <div className="absolute top-2.5 right-2.5 text-white drop-shadow">
                            <Lock className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 flex flex-col gap-2.5 flex-1">
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-display font-bold text-xl text-white">{t.name}</span>
                            <span className="text-xs text-slate-300 font-medium">{t.difficulty}</span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{t.subtitle}</p>
                          <div className="text-[11px] text-slate-300 mt-1.5 font-mono-num">
                            Best {best}m · Coins x{t.coinValueMult.toFixed(1)}
                          </div>
                        </div>

                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => onSelectTrack(tid)}
                            className={`mt-auto h-9 rounded-lg font-semibold text-sm transition-colors cursor-pointer ${
                              selected
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                                : 'bg-white/10 hover:bg-white/20 text-white'
                            }`}
                          >
                            {selected ? 'Selected Track' : 'Select Track'}
                          </button>
                        ) : (
                          <div className="mt-auto flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!canCoins}
                              onClick={() => onUnlockTrack(tid, 'coins')}
                              className={`flex-1 h-9 rounded-lg font-mono-num text-xs font-bold transition-colors ${
                                canCoins
                                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                                  : 'bg-white/8 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {t.priceCoins.toLocaleString()} coins
                            </button>
                            {t.priceDiamonds && t.priceDiamonds > 0 && (
                              <button
                                type="button"
                                disabled={!canGems}
                                onClick={() => onUnlockTrack(tid, 'diamonds')}
                                className={`h-9 px-3 rounded-lg font-mono-num text-xs font-bold flex items-center gap-1 transition-colors ${
                                  canGems
                                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                                    : 'bg-white/8 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Gem className="w-3.5 h-3.5" />
                                {t.priceDiamonds}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mobile sticky bottom play CTA */}
          <div className="sm:hidden shrink-0 p-3 border-t border-white/10 bg-[#14191f]">
            <button
              type="button"
              onClick={onStartRace}
              className="w-full h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-lg tracking-wide flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>Drive {activeTrack.name}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
