import { useEffect, useRef } from 'react';
import { drawVehicle } from '../game/drawVehicle';
import { VehicleBaseSpec, VehicleCosmetics } from '../game/types';

interface GaragePreviewProps {
  vehicle: VehicleBaseSpec;
  cosmetics: VehicleCosmetics;
  bounceTrigger: number;
  headlightsOn: boolean;
  revTest: boolean;
  onBounce?: () => void;
  compact?: boolean;
  staticOnly?: boolean;
}

export function GaragePreview({
  vehicle,
  cosmetics,
  bounceTrigger,
  headlightsOn,
  revTest,
  onBounce,
  compact = false,
  staticOnly = false,
}: GaragePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const physRef = useRef({ yOffset: 0, vy: 0, tilt: 0, vtilt: 0, wheelAngle: 0, lastTrigger: bounceTrigger });

  useEffect(() => {
    if (bounceTrigger !== physRef.current.lastTrigger) {
      physRef.current.lastTrigger = bounceTrigger;
      physRef.current.vy = -170;
      physRef.current.vtilt = 0.85;
    }
  }, [bounceTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawFrame = (elapsed: number, dt: number) => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth || 320;
      const h = parent.clientHeight || 220;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const p = physRef.current;
      if (!staticOnly) {
        p.vy += (-p.yOffset * 135 - p.vy * 8.5) * dt;
        p.yOffset += p.vy * dt;
        p.vtilt += (-p.tilt * 110 - p.vtilt * 7.5) * dt;
        p.tilt += p.vtilt * dt;
        if (revTest) {
          p.wheelAngle += 14 * dt;
          p.yOffset += Math.sin(elapsed * 42) * 0.28;
        }
      }

      if (!compact) {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#232a32');
        bg.addColorStop(0.62, '#1c2229');
        bg.addColorStop(1, '#14191f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 28) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h * 0.68);
          ctx.stroke();
        }

        const lampX = w * 0.5;
        const cone = ctx.createRadialGradient(lampX, 0, 12, lampX, h * 0.42, Math.max(w, h) * 0.55);
        cone.addColorStop(0, 'rgba(254, 243, 199, 0.22)');
        cone.addColorStop(0.5, 'rgba(254, 243, 199, 0.05)');
        cone.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cone;
        ctx.fillRect(0, 0, w, h);

        const floorY = h * 0.72;
        const flGrad = ctx.createLinearGradient(0, floorY, 0, h);
        flGrad.addColorStop(0, '#2b333d');
        flGrad.addColorStop(1, '#181e24');
        ctx.fillStyle = flGrad;
        ctx.fillRect(0, floorY, w, h - floorY);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, floorY);
        ctx.lineTo(w, floorY);
        ctx.stroke();

        ctx.fillStyle = '#eab308';
        ctx.fillRect(w * 0.14, floorY + 2, w * 0.72, 4);
      } else {
        ctx.clearRect(0, 0, w, h);
      }

      const scale = compact
        ? Math.min(w / 215, h / 120)
        : Math.min(w / 250, h / 165, 2.05);
      const floorY = compact ? h * 0.8 : h * 0.72;
      const maxR = Math.max(vehicle.wheelRadiusRear, vehicle.wheelRadiusFront);

      const shadowW = vehicle.wheelbase * 0.85 * scale;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, floorY + (compact ? 0 : 12), shadowW, 10 * Math.max(0.6, scale * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();

      const cx = w * 0.5;
      const wheelY = floorY + (compact ? 0 : 8) - maxR * scale;
      const chassisY = wheelY - vehicle.axleRestDrop * scale + p.yOffset * scale * 0.4;

      ctx.save();
      ctx.translate(cx, chassisY);
      ctx.scale(scale, scale);

      const rearWY = vehicle.axleRestDrop - p.yOffset * 0.4 + (maxR - vehicle.wheelRadiusRear);
      const frontWY = vehicle.axleRestDrop - p.yOffset * 0.4 + (maxR - vehicle.wheelRadiusFront);

      drawVehicle(ctx, vehicle, cosmetics, {
        chassisX: 0,
        chassisY: 0,
        chassisAngle: staticOnly ? 0 : p.tilt + Math.sin(elapsed * 2.1) * 0.008,
        rearWheelX: vehicle.rearAxleOffset,
        rearWheelY: rearWY,
        frontWheelX: vehicle.frontAxleOffset,
        frontWheelY: frontWY,
        rearWheelAngle: p.wheelAngle,
        frontWheelAngle: p.wheelAngle,
        headBobX: 0,
        headBobY: staticOnly ? 0 : p.yOffset * 0.14 + Math.sin(elapsed * 2.5) * 0.8,
        headAngle: staticOnly ? 0 : p.tilt * 0.8,
        speedRatio: revTest ? 0.65 : 0.06,
        turboActive: revTest,
        headlightsOn,
        throttle: revTest ? 1 : 0,
        time: elapsed,
      });

      ctx.restore();
    };

    if (staticOnly) {
      drawFrame(0, 0);
      return;
    }

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;
      drawFrame(elapsed, dt);
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [vehicle, cosmetics, headlightsOn, revTest, compact, staticOnly]);

  const handleClick = () => {
    physRef.current.vy = -195;
    physRef.current.vtilt = 1.05;
    onBounce?.();
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={compact || staticOnly ? undefined : handleClick}
      className={`w-full h-full block ${compact || staticOnly ? '' : 'cursor-pointer'}`}
      aria-label={`${vehicle.name} preview`}
    />
  );
}
