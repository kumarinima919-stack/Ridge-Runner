import { Flame, Fuel, Gem, Lightbulb, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  coinsTotal: number;
  diamondsTotal: number;
  muted: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleLights: () => void;
  onSetGas: (down: boolean) => void;
  onSetBrake: (down: boolean) => void;
  onSetNitro: (down: boolean) => void;
}

function AnalogDial({
  label,
  value,
  subValue,
  ratio,
  accent,
}: {
  label: string;
  value: string;
  subValue: string;
  ratio: number;
  accent: string;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  // Needle sweep from -125 deg to +125 deg
  const deg = -125 + clamped * 250;
  return (
    <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#10151c]/82 backdrop-blur-sm border border-white/15 shadow-lg flex flex-col items-center justify-center shrink-0">
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
        {/* Track arc */}
        <path
          d="M 18 76 A 40 40 0 1 1 82 76"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Active arc */}
        <path
          d="M 18 76 A 40 40 0 1 1 82 76"
          fill="none"
          stroke={accent}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="176"
          strokeDashoffset={176 * (1 - clamped)}
        />
        {/* Needle */}
        <g transform={`translate(50,50) rotate(${deg})`}>
          <line x1="0" y1="8" x2="0" y2="-32" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
          <circle cx="0" cy="0" r="4.5" fill={accent} />
        </g>
      </svg>
      <div className="relative z-10 mt-8 sm:mt-10 text-center leading-none">
        <div className="font-display font-bold text-base sm:text-lg text-white tabular-nums">{value}</div>
        <div className="text-[10px] text-slate-300 font-medium tracking-wide">{subValue || label}</div>
      </div>
    </div>
  );
}

export function GameHud({
  hud,
  coinsTotal,
  diamondsTotal,
  muted,
  onPause,
  onRestart,
  onToggleMute,
  onToggleLights,
  onSetGas,
  onSetBrake,
  onSetNitro,
}: GameHudProps) {
  const fuelPct = Math.round(hud.fuel * 100);
  const fuelColor = hud.fuelLow ? '#ef4444' : hud.fuel < 0.45 ? '#f59e0b' : '#22c55e';

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4 select-none">
      {/* Top Edge HUD */}
      <div className="flex items-start justify-between gap-3">
        {/* Left: Fuel + Currencies */}
        <div className="flex flex-col gap-2 min-w-[168px] sm:min-w-[210px]">
          <div
            className={`flex items-center gap-2.5 bg-[#10151c]/78 backdrop-blur-sm border border-white/15 rounded-lg px-3 py-2 ${
              hud.fuelLow ? 'animate-fuel-warn border-red-500/70' : ''
            }`}
          >
            <Fuel className="w-5 h-5 shrink-0" style={{ color: fuelColor }} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] leading-none mb-1 font-medium">
                <span className="text-slate-200">{hud.fuelLow ? 'Low Fuel' : 'Fuel'}</span>
                <span className="font-mono-num text-white">{fuelPct}%</span>
              </div>
              <div className="h-2.5 w-full bg-white/15 rounded-sm overflow-hidden">
                <div
                  className="h-full transition-[width] duration-100 rounded-sm"
                  style={{ width: `${fuelPct}%`, backgroundColor: fuelColor }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 bg-[#10151c]/72 backdrop-blur-sm border border-white/12 rounded-lg px-3 py-1.5 text-sm">
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3.5 h-3.5 rounded-full bg-amber-400 border border-amber-700" />
              <span className="font-mono-num font-bold text-amber-300">
                {coinsTotal.toLocaleString()}
              </span>
            </div>
            <span className="text-white/25" aria-hidden="true">·</span>
            <div className="flex items-center gap-1.5">
              <Gem className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-mono-num font-bold text-sky-300">
                {diamondsTotal.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Distance & Record */}
        <div className="flex flex-col items-center bg-[#10151c]/75 backdrop-blur-sm border border-white/15 rounded-lg px-4 py-1.5">
          <div className="font-display font-extrabold text-2xl sm:text-4xl leading-none text-white tabular-nums tracking-tight">
            {hud.distance}
            <span className="text-base sm:text-xl text-slate-300 ml-0.5">m</span>
          </div>
          <div className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5 mt-0.5 tabular-nums whitespace-nowrap">
            <span>Best {hud.bestDistance}m</span>
            {hud.flipsRun > 0 && (
              <>
                <span className="text-white/30">·</span>
                <span className="text-amber-300">{hud.flipsRun} flip{hud.flipsRun > 1 ? 's' : ''}</span>
              </>
            )}
          </div>
        </div>

        {/* Right: Quick Action Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLights}
            title="Toggle headlights"
            className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              hud.headlightsOn
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-[#10151c]/75 text-slate-200 border-white/15 hover:bg-white/15'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-10 h-10 rounded-lg bg-[#10151c]/75 border border-white/15 text-slate-200 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onRestart}
            title="Quick restart (R)"
            className="w-10 h-10 rounded-lg bg-[#10151c]/75 border border-white/15 text-slate-200 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onPause}
            title="Pause (Esc)"
            className="w-10 h-10 rounded-lg bg-[#10151c]/75 border border-white/15 text-slate-200 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Edge Controls: Brake Pedal | Dials | Gas + Nitro */}
      <div className="flex items-end justify-between gap-2 pb-1">
        {/* Brake Pedal */}
        <div className="pointer-events-auto flex items-end gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSetBrake(true);
            }}
            onPointerUp={() => onSetBrake(false)}
            onPointerLeave={() => onSetBrake(false)}
            onPointerCancel={() => onSetBrake(false)}
            aria-label="Brake"
            className={`w-20 h-28 sm:w-24 sm:h-32 rounded-xl border-2 flex flex-col items-center justify-between py-3 transition-transform duration-75 cursor-pointer touch-none ${
              hud.brakeDown
                ? 'bg-red-700/90 border-red-300 scale-95 translate-y-1 shadow-inner'
                : 'bg-[#1a2029]/82 border-slate-400/50 hover:border-white/70 shadow-xl'
            }`}
          >
            <span className="font-display font-extrabold text-lg tracking-wide text-white">BRAKE</span>
            <div className="w-12 flex flex-col gap-1.5">
              <div className="h-1.5 rounded-full bg-white/30" />
              <div className="h-1.5 rounded-full bg-white/30" />
              <div className="h-1.5 rounded-full bg-white/30" />
              <div className="h-1.5 rounded-full bg-white/30" />
            </div>
            <span className="text-[11px] font-mono-num text-slate-300">A / ←</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSetNitro(true);
            }}
            onPointerUp={() => onSetNitro(false)}
            onPointerLeave={() => onSetNitro(false)}
            onPointerCancel={() => onSetNitro(false)}
            aria-label="Turbo Boost"
            className={`w-16 h-20 sm:w-20 sm:h-24 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-transform duration-75 cursor-pointer touch-none ${
              hud.turboActive
                ? 'bg-sky-500/90 border-sky-200 scale-95 translate-y-1'
                : hud.turbo > 0.15
                ? 'bg-[#142230]/84 border-sky-400/60 hover:border-sky-300 shadow-lg'
                : 'bg-[#151a22]/70 border-white/15 opacity-60'
            }`}
          >
            <Flame className={`w-5 h-5 ${hud.turboActive ? 'text-white' : 'text-sky-400'}`} />
            <span className="font-display font-bold text-sm text-white tracking-wide">TURBO</span>
            <span className="text-[10px] font-mono-num text-sky-200">{Math.round(hud.turbo * 100)}%</span>
          </button>
        </div>

        {/* Center Motorsport Gauges */}
        <div className="hidden sm:flex items-center gap-3 pb-1">
          <AnalogDial
            label="SPEED"
            value={String(hud.speedKmh)}
            subValue="km/h"
            ratio={Math.min(1, hud.speedKmh / 140)}
            accent="#f59e0b"
          />
          <AnalogDial
            label="RPM"
            value={`${Math.round(hud.rpmRatio * 100)}%`}
            subValue={hud.airborne ? 'AIR' : `${hud.slopeDeg >= 0 ? '+' : ''}${hud.slopeDeg}°`}
            ratio={hud.rpmRatio}
            accent={hud.rpmRatio > 0.85 ? '#ef4444' : '#38bdf8'}
          />
        </div>

        {/* Gas Pedal */}
        <div className="pointer-events-auto">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onSetGas(true);
            }}
            onPointerUp={() => onSetGas(false)}
            onPointerLeave={() => onSetGas(false)}
            onPointerCancel={() => onSetGas(false)}
            aria-label="Gas"
            className={`w-22 h-32 sm:w-28 sm:h-36 rounded-xl border-2 flex flex-col items-center justify-between py-3 transition-transform duration-75 cursor-pointer touch-none ${
              hud.gasDown
                ? 'bg-emerald-600/92 border-emerald-200 scale-95 translate-y-1 shadow-inner'
                : 'bg-[#1a2029]/82 border-slate-400/50 hover:border-white/70 shadow-xl'
            }`}
          >
            <span className="font-display font-extrabold text-xl tracking-wide text-white">GAS</span>
            <div className="w-14 flex flex-col gap-2">
              <div className="h-1.5 rounded-full bg-white/35" />
              <div className="h-1.5 rounded-full bg-white/35" />
              <div className="h-1.5 rounded-full bg-white/35" />
              <div className="h-1.5 rounded-full bg-white/35" />
              <div className="h-1.5 rounded-full bg-white/35" />
            </div>
            <span className="text-[11px] font-mono-num text-slate-300">D / →</span>
          </button>
        </div>
      </div>
    </div>
  );
}
