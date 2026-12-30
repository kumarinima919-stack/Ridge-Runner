import { Gem, Home, Play, RotateCcw, Trophy, Wrench } from 'lucide-react';
import { TRACKS, VEHICLES } from '../game/data';
import { RunSummary } from '../game/types';

interface PauseModalProps {
  trackName: string;
  vehicleName: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onTitle: () => void;
}

export function PauseModal({
  trackName,
  vehicleName,
  onResume,
  onRestart,
  onOpenGarage,
  onTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#181f27] border border-white/15 p-6 shadow-2xl">
        <div className="text-xs font-medium text-amber-400">
          {vehicleName} · {trackName}
        </div>
        <h2 className="font-display font-extrabold text-4xl text-white mt-0.5 leading-none">
          Paused
        </h2>

        <div className="flex flex-col gap-2.5 mt-6">
          <button
            type="button"
            onClick={onResume}
            className="h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Resume</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="h-10 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Run</span>
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="h-10 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>Garage</span>
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="h-10 rounded-lg border border-white/12 hover:bg-white/10 text-slate-300 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface RunSummaryModalProps {
  summary: RunSummary;
  onRetry: () => void;
  onOpenGarage: () => void;
  onOpenTracks: () => void;
}

export function RunSummaryModal({
  summary,
  onRetry,
  onOpenGarage,
  onOpenTracks,
}: RunSummaryModalProps) {
  const track = TRACKS[summary.trackId];
  const vehicle = VEHICLES[summary.vehicleId];
  const reasonText = summary.reason === 'OUT_OF_FUEL' ? 'Out of Fuel' : 'Driver Down';

  return (
    <div className="fixed inset-0 z-50 bg-black/68 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#181f27] border border-white/15 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-400">
              {vehicle.name} · {track.name}
            </div>
            <h2
              className={`font-display font-extrabold text-4xl leading-none mt-0.5 ${
                summary.reason === 'OUT_OF_FUEL' ? 'text-amber-400' : 'text-red-400'
              }`}
            >
              {reasonText}
            </h2>
          </div>
          {summary.isNewBest && (
            <div className="flex items-center gap-1.5 text-emerald-300 text-xs font-semibold pt-1">
              <Trophy className="w-4 h-4" />
              <span>New Best</span>
            </div>
          )}
        </div>

        {/* Hero distance readout */}
        <div className="mt-5 py-4 border-y border-white/10 flex items-baseline justify-between">
          <div>
            <div className="text-xs text-slate-400 font-medium">Distance</div>
            <div className="font-display font-extrabold text-5xl text-white leading-none tabular-nums">
              {summary.distance}
              <span className="text-2xl text-slate-400 ml-1">m</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-400 font-medium">Best Record</div>
            <div className="font-mono-num text-xl font-bold text-slate-200">
              {Math.max(summary.distance, summary.previousBest)}m
            </div>
          </div>
        </div>

        {/* Rewards & Stunt breakdown */}
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-[#12171d] border border-white/8 p-3">
            <div className="text-xs text-slate-400">Coins Earned</div>
            <div className="font-mono-num font-bold text-xl text-amber-300 mt-0.5">
              +{summary.totalCoinsEarned.toLocaleString()}
            </div>
            {summary.coinBonus > 0 && (
              <div className="text-[11px] text-slate-400 mt-0.5">
                Includes {summary.coinBonus.toLocaleString()} stunt bonus
              </div>
            )}
          </div>
          <div className="rounded-lg bg-[#12171d] border border-white/8 p-3">
            <div className="text-xs text-slate-400">Diamonds Earned</div>
            <div className="font-mono-num font-bold text-xl text-sky-300 mt-0.5 flex items-center gap-1.5">
              <Gem className="w-4 h-4 text-sky-400" />
              <span>+{summary.totalDiamondsEarned}</span>
            </div>
            {summary.diamondBonus > 0 && (
              <div className="text-[11px] text-slate-400 mt-0.5">
                Includes {summary.diamondBonus} milestone bonus
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-300 px-1 tabular-nums">
          <span>Flips: {summary.flips}</span>
          <span className="text-white/25">·</span>
          <span>Max Air: {summary.maxAirTime}s</span>
          <span className="text-white/25">·</span>
          <span>Top Speed: {summary.topSpeedKmh} km/h</span>
        </div>

        {/* Primary Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="h-11 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-xl tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenGarage}
              className="h-10 rounded-lg bg-white/10 hover:bg-white/18 text-white font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>Garage</span>
            </button>
            <button
              type="button"
              onClick={onOpenTracks}
              className="h-10 rounded-lg border border-white/15 hover:bg-white/10 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
            >
              Change Track
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
