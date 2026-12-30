import { getExhaustById, getPaintById } from './data';
import { VehicleBaseSpec, VehicleCosmetics, WheelStyleId } from './types';

export interface VehicleDrawState {
  chassisX: number;
  chassisY: number;
  chassisAngle: number;
  rearWheelX: number;
  rearWheelY: number;
  frontWheelX: number;
  frontWheelY: number;
  rearWheelAngle: number;
  frontWheelAngle: number;
  headBobX: number;
  headBobY: number;
  headAngle: number;
  speedRatio: number;
  turboActive: boolean;
  headlightsOn: boolean;
  throttle: number;
  time: number;
}

function drawCoilSpring(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  coils: number,
  width: number,
  color: string
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 + dx * 0.45, y1 + dy * 0.45);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1 + dx * 0.14, y1 + dy * 0.14);
  for (let i = 1; i < coils; i++) {
    const t = 0.14 + (0.72 * i) / coils;
    const side = i % 2 === 0 ? -1 : 1;
    ctx.lineTo(x1 + dx * t + nx * width * side, y1 + dy * t + ny * width * side);
  }
  ctx.lineTo(x1 + dx * 0.86, y1 + dy * 0.86);
  ctx.stroke();
}

export function drawWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  style: WheelStyleId,
  accentColor: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const lugCount = style === 'heavy_mud' ? 12 : style === 'beadlock' ? 14 : 16;
  const lugHeight = style === 'heavy_mud' ? radius * 0.16 : radius * 0.1;
  ctx.fillStyle = '#17191c';
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillRect(-radius * 0.14, -radius - lugHeight * 0.45, radius * 0.28, lugHeight + 3);
    ctx.restore();
  }

  const tireGrad = ctx.createRadialGradient(-radius * 0.2, -radius * 0.2, radius * 0.35, 0, 0, radius);
  tireGrad.addColorStop(0, '#3a3f47');
  tireGrad.addColorStop(0.75, '#1f2329');
  tireGrad.addColorStop(1, '#121417');
  ctx.fillStyle = tireGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = Math.max(1.5, radius * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  const rimR = radius * 0.56;
  ctx.fillStyle =
    style === 'gold_rally'
      ? '#a16207'
      : style === 'beadlock'
      ? '#1e293b'
      : style === 'heavy_mud'
      ? '#27272a'
      : style === 'alloy'
      ? '#cbd5e1'
      : '#94a3b8';
  ctx.beginPath();
  ctx.arc(0, 0, rimR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = style === 'gold_rally' ? '#451a03' : '#181c22';
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.8, 0, Math.PI * 2);
  ctx.fill();

  const spokeColor =
    style === 'gold_rally'
      ? '#eab308'
      : style === 'beadlock'
      ? '#94a3b8'
      : style === 'heavy_mud'
      ? accentColor
      : style === 'alloy'
      ? '#e2e8f0'
      : '#cbd5e1';
  ctx.strokeStyle = spokeColor;
  const spokeCount = style === 'stock' ? 4 : style === 'alloy' ? 5 : style === 'gold_rally' ? 6 : 5;
  ctx.lineWidth = Math.max(2.5, rimR * 0.24);
  ctx.lineCap = 'round';
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * rimR * 0.78, Math.sin(a) * rimR * 0.78);
    ctx.stroke();
  }

  if (style === 'beadlock' || style === 'heavy_mud') {
    ctx.fillStyle = style === 'beadlock' ? accentColor : '#e2e8f0';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rimR * 0.9, Math.sin(a) * rimR * 0.9, Math.max(1.2, radius * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, 0, rimR * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDriver(
  ctx: CanvasRenderingContext2D,
  seatX: number,
  seatY: number,
  bobX: number,
  bobY: number,
  headAngle: number,
  speedRatio: number,
  helmetColor: string,
  time: number,
  isBike: boolean
): void {
  ctx.save();
  ctx.translate(seatX, seatY);

  const flutter = Math.sin(time * (10 + speedRatio * 14)) * (3 + speedRatio * 5);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = isBike ? 4.5 : 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bobX * 0.5 - 2, -11 + bobY * 0.5);
  ctx.quadraticCurveTo(-14, -12 + flutter * 0.5, -26 - speedRatio * 12, -8 + flutter);
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(-8, 6);
  ctx.lineTo(-6 + bobX * 0.4, -12 + bobY * 0.4);
  ctx.lineTo(8 + bobX * 0.4, -12 + bobY * 0.4);
  ctx.lineTo(6, 6);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(4 + bobX * 0.3, -8 + bobY * 0.3);
  ctx.lineTo(isBike ? 22 : 17, isBike ? -10 : -4);
  ctx.stroke();

  ctx.save();
  ctx.translate(bobX, -21 + bobY);
  ctx.rotate(headAngle);

  ctx.fillStyle = helmetColor;
  ctx.beginPath();
  ctx.arc(0, 0, isBike ? 11.5 : 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-1, -2, isBike ? 8 : 7, -Math.PI * 0.9, -Math.PI * 0.2);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#f8fafc';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(1, -5, 10, 7, 2.5);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.roundRect(2.5, -4, 7.5, 5, 1.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(4, -3, 3, 1.5);

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(6, -6);
  ctx.lineTo(14, -4);
  ctx.lineTo(10, -2.5);
  ctx.lineTo(5, -4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function drawHeadlightBeam(ctx: CanvasRenderingContext2D, x: number, y: number, length = 190): void {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + length, y + 18);
  grad.addColorStop(0, 'rgba(255, 248, 200, 0.36)');
  grad.addColorStop(0.6, 'rgba(255, 245, 180, 0.10)');
  grad.addColorStop(1, 'rgba(255, 245, 180, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y - 4);
  ctx.lineTo(x + length, y - 28);
  ctx.lineTo(x + length, y + 52);
  ctx.lineTo(x, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawExhaustAndFlame(
  ctx: CanvasRenderingContext2D,
  styleId: VehicleCosmetics['exhaustStyle'],
  x: number,
  y: number,
  turboActive: boolean,
  throttle: number,
  time: number
): void {
  const exhaust = getExhaustById(styleId);
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = styleId === 'titanium_turbo' ? '#64748b' : styleId === 'dual_chrome' ? '#cbd5e1' : '#475569';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;

  if (styleId === 'side_stack') {
    ctx.beginPath();
    ctx.roundRect(-8, -28, 7, 32, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(-8, -28, 7, 5);
  } else if (styleId === 'dual_chrome') {
    ctx.beginPath();
    ctx.roundRect(-16, -5, 18, 5.5, 2);
    ctx.roundRect(-14, 1.5, 16, 5.5, 2);
    ctx.fill();
    ctx.stroke();
  } else if (styleId === 'titanium_turbo') {
    ctx.beginPath();
    ctx.roundRect(-18, -5, 20, 9, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-18, -4.5, 6, 8);
  } else {
    ctx.beginPath();
    ctx.roundRect(-12, -3, 14, 6, 2);
    ctx.fill();
    ctx.stroke();
  }

  if (turboActive || (throttle > 0.85 && Math.sin(time * 42) > 0.86)) {
    const flicker = 0.85 + Math.sin(time * 65) * 0.25;
    const fx = styleId === 'side_stack' ? -4.5 : -17;
    const fy = styleId === 'side_stack' ? -30 : 0;
    const dirAngle = styleId === 'side_stack' ? -Math.PI * 0.65 : Math.PI;
    const flameLen = (turboActive ? 38 : 16) * flicker;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(dirAngle);
    const fGrad = ctx.createLinearGradient(0, 0, flameLen, 0);
    fGrad.addColorStop(0, '#ffffff');
    fGrad.addColorStop(0.35, exhaust.flameColor);
    fGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(flameLen * 0.6, -2, flameLen, 0);
    ctx.quadraticCurveTo(flameLen * 0.6, 2, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  spec: VehicleBaseSpec,
  cosmetics: VehicleCosmetics,
  state: VehicleDrawState
): void {
  const paint = getPaintById(cosmetics.paint);
  const cos = Math.cos(state.chassisAngle);
  const sin = Math.sin(state.chassisAngle);

  const toWorld = (lx: number, ly: number) => ({
    x: state.chassisX + lx * cos - ly * sin,
    y: state.chassisY + lx * sin + ly * cos,
  });

  // 1. Suspension spring struts
  const rearTop = toWorld(spec.rearAxleOffset, 2);
  const frontTop = toWorld(spec.frontAxleOffset, 2);
  const springColor =
    spec.bodyStyle === 'monster' || spec.bodyStyle === 'trophy'
      ? '#eab308'
      : spec.bodyStyle === 'rally' || spec.bodyStyle === 'hyper' || spec.bodyStyle === 'cyber'
      ? '#38bdf8'
      : paint.accent;

  drawCoilSpring(ctx, rearTop.x, rearTop.y, state.rearWheelX, state.rearWheelY, 6, 6.5, springColor);
  drawCoilSpring(ctx, frontTop.x, frontTop.y, state.frontWheelX, state.frontWheelY, 6, 6.5, springColor);

  if (spec.bodyStyle === 'monster' || spec.bodyStyle === 'trophy' || spec.bodyStyle === 'safari' || spec.bodyStyle === 'bus') {
    const rearTop2 = toWorld(spec.rearAxleOffset + 10, 4);
    const frontTop2 = toWorld(spec.frontAxleOffset - 10, 4);
    drawCoilSpring(ctx, rearTop2.x, rearTop2.y, state.rearWheelX + 4, state.rearWheelY, 6, 5, '#ef4444');
    drawCoilSpring(ctx, frontTop2.x, frontTop2.y, state.frontWheelX - 4, state.frontWheelY, 6, 5, '#ef4444');
  }

  // 2. Chassis + Driver + Exhaust + Accessories
  ctx.save();
  ctx.translate(state.chassisX, state.chassisY);
  ctx.rotate(state.chassisAngle);

  const exhaustPos =
    spec.bodyStyle === 'bike' || spec.bodyStyle === 'atv'
      ? { x: -34, y: -4 }
      : { x: -spec.chassisWidth * 0.46, y: 8 };
  drawExhaustAndFlame(
    ctx,
    cosmetics.exhaustStyle,
    exhaustPos.x,
    exhaustPos.y,
    state.turboActive,
    state.throttle,
    state.time
  );

  if (state.headlightsOn) {
    drawHeadlightBeam(
      ctx,
      spec.chassisWidth * 0.48,
      -4,
      spec.bodyStyle === 'rover' || spec.bodyStyle === 'cyber' ? 240 : 195
    );
  }

  const isOpenRider =
    spec.bodyStyle === 'bike' ||
    spec.bodyStyle === 'atv' ||
    spec.bodyStyle === 'tractor' ||
    spec.bodyStyle === 'buggy' ||
    spec.bodyStyle === 'bouncer' ||
    spec.bodyStyle === 'jeep' ||
    spec.bodyStyle === 'dragster';

  if (isOpenRider) {
    drawDriver(
      ctx,
      spec.driverSeatX,
      spec.driverSeatY,
      state.headBobX,
      state.headBobY,
      state.headAngle,
      state.speedRatio,
      paint.accent,
      state.time,
      spec.bodyStyle === 'bike' || spec.bodyStyle === 'atv'
    );
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;

  switch (spec.bodyStyle) {
    case 'jeep': {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-40, -6);
      ctx.lineTo(-34, -40);
      ctx.lineTo(14, -40);
      ctx.stroke();

      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(14, -14);
      ctx.lineTo(22, -40);
      ctx.lineTo(26, -40);
      ctx.lineTo(19, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#17191c';
      ctx.beginPath();
      ctx.roundRect(-69, -24, 12, 30, 4);
      ctx.fill();

      ctx.fillStyle = paint.primary;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-60, 12);
      ctx.lineTo(-60, -14);
      ctx.lineTo(-28, -14);
      ctx.lineTo(-24, -4);
      ctx.lineTo(14, -4);
      ctx.lineTo(18, -14);
      ctx.lineTo(54, -12);
      ctx.lineTo(62, -6);
      ctx.lineTo(62, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = paint.secondary;
      ctx.fillRect(-58, 5, 118, 6);
      ctx.fillStyle = paint.accent;
      ctx.fillRect(22, -8, 36, 4);
      ctx.fillStyle = state.headlightsOn ? '#fef08a' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(60, -5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'tractor': {
      // Tall tractor smokestack
      ctx.fillStyle = '#334155';
      ctx.fillRect(30, -48, 7, 36);
      ctx.fillRect(28, -50, 11, 4);
      // Long front hood & radiator grille
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.roundRect(-8, -18, 66, 26, 5);
      ctx.fill();
      ctx.stroke();
      // Rear fender arch over giant lug wheel
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.arc(-44, 6, 36, Math.PI * 1.05, Math.PI * 1.9);
      ctx.lineTo(-20, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Heavy frame & seat pan
      ctx.fillStyle = paint.secondary;
      ctx.fillRect(-42, 4, 96, 10);
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-4, -10, 56, 4);
      // Steering column
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-6, -12);
      ctx.lineTo(-14, -28);
      ctx.stroke();
      break;
    }

    case 'buggy': {
      ctx.fillStyle = '#475569';
      ctx.fillRect(-56, -12, 24, 16);
      ctx.strokeRect(-56, -12, 24, 16);
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-58, 8);
      ctx.lineTo(-50, -4);
      ctx.lineTo(18, -4);
      ctx.lineTo(spec.chassisWidth * 0.45, -1);
      ctx.lineTo(spec.chassisWidth * 0.48, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-16, 2, spec.chassisWidth * 0.5, 4);
      ctx.strokeStyle = paint.secondary;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-48, 2);
      ctx.lineTo(-34, -34);
      ctx.lineTo(6, -34);
      ctx.lineTo(38, -6);
      ctx.moveTo(-34, -34);
      ctx.lineTo(-10, -2);
      ctx.moveTo(6, -34);
      ctx.lineTo(-18, -4);
      ctx.stroke();
      ctx.strokeStyle = paint.primary;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'hatch':
    case 'wagon': {
      const isWagon = spec.bodyStyle === 'wagon';
      const w2 = spec.chassisWidth * 0.5;
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-w2, 12);
      ctx.lineTo(-w2, -14);
      ctx.lineTo(isWagon ? -w2 + 10 : -w2 + 14, -34);
      ctx.lineTo(18, -34);
      ctx.lineTo(34, -12);
      ctx.lineTo(w2, -7);
      ctx.lineTo(w2, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glass
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.beginPath();
      ctx.moveTo(isWagon ? -w2 + 14 : -w2 + 18, -14);
      ctx.lineTo(isWagon ? -w2 + 18 : -w2 + 22, -29);
      ctx.lineTo(14, -29);
      ctx.lineTo(27, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Mudflaps & stripe
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-w2 + 4, -2, spec.chassisWidth - 8, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-w2 + 2, 10, 6, 11);
      ctx.fillStyle = state.headlightsOn ? '#fef08a' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(w2 - 3, -2, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bike': {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-18, -4, 30, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-41, 14);
      ctx.lineTo(-14, 6);
      ctx.lineTo(18, -14);
      ctx.lineTo(43, 12);
      ctx.stroke();
      ctx.fillStyle = paint.primary;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-48, -12);
      ctx.lineTo(-12, -14);
      ctx.lineTo(8, -18);
      ctx.lineTo(24, -14);
      ctx.lineTo(46, -12);
      ctx.lineTo(22, -6);
      ctx.lineTo(-18, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.roundRect(-24, -17, 26, 7, 3);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(16, -14);
      ctx.lineTo(24, -28);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(22, -22, 10, 10);
      break;
    }

    case 'atv': {
      ctx.fillStyle = paint.secondary;
      ctx.fillRect(-30, -4, 60, 16);
      ctx.strokeRect(-30, -4, 60, 16);
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-48, -8);
      ctx.lineTo(-22, -14);
      ctx.lineTo(18, -16);
      ctx.lineTo(48, -9);
      ctx.lineTo(42, 0);
      ctx.lineTo(-42, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Handlebars & front rack
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(18, -15);
      ctx.lineTo(12, -28);
      ctx.stroke();
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-20, -18, 22, 6);
      ctx.fillStyle = state.headlightsOn ? '#fef08a' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(44, -6, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pickup':
    case 'monster':
    case 'trophy': {
      const w2 = spec.chassisWidth * 0.5;
      const cabTop = spec.bodyStyle === 'trophy' ? -36 : -42;
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-w2, 12);
      ctx.lineTo(-w2, -15);
      ctx.lineTo(-18, -15);
      ctx.lineTo(-12, cabTop);
      ctx.lineTo(24, cabTop);
      ctx.lineTo(36, -15);
      ctx.lineTo(w2 - 4, -13);
      ctx.lineTo(w2, -4);
      ctx.lineTo(w2 - 2, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Window
      ctx.fillStyle = 'rgba(148, 210, 245, 0.72)';
      ctx.beginPath();
      ctx.moveTo(-10, -17);
      ctx.lineTo(-7, cabTop + 5);
      ctx.lineTo(20, cabTop + 5);
      ctx.lineTo(29, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Stripe
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-w2 + 2, -4, spec.chassisWidth - 4, 6);
      ctx.fillStyle = paint.secondary;
      ctx.fillRect(-w2 + 4, 5, spec.chassisWidth - 8, 7);
      // Roll bar / spare in bed
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-18, -15);
      ctx.lineTo(-28, cabTop + 2);
      ctx.lineTo(-w2 + 16, -15);
      ctx.stroke();
      if (spec.bodyStyle === 'trophy') {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.arc(-44, -16, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = state.headlightsOn ? '#fef08a' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(w2 - 3, -6, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'suv':
    case 'humvee':
    case 'snowcat':
    case 'safari': {
      const w2 = spec.chassisWidth * 0.5;
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      if (spec.bodyStyle === 'humvee') {
        ctx.moveTo(-w2, 12);
        ctx.lineTo(-w2, -16);
        ctx.lineTo(-22, -38);
        ctx.lineTo(24, -38);
        ctx.lineTo(38, -16);
        ctx.lineTo(w2, -14);
        ctx.lineTo(w2, 12);
      } else {
        ctx.moveTo(-w2, 12);
        ctx.lineTo(-w2, -38);
        ctx.lineTo(26, -38);
        ctx.lineTo(38, -16);
        ctx.lineTo(w2, -12);
        ctx.lineTo(w2, 12);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Panoramic windows
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(-w2 + 12, -33, w2 - 16, 15);
      ctx.fillRect(0, -33, 24, 15);
      // Heavy lower armor band
      ctx.fillStyle = paint.secondary;
      ctx.fillRect(-w2 + 2, 2, spec.chassisWidth - 4, 10);
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-w2 + 4, -6, spec.chassisWidth - 8, 4);
      // Rear spare / ladder
      if (spec.bodyStyle === 'suv' || spec.bodyStyle === 'safari') {
        ctx.fillStyle = '#18181b';
        ctx.beginPath();
        ctx.roundRect(-w2 - 8, -28, 10, 28, 3);
        ctx.fill();
      }
      if (spec.bodyStyle === 'snowcat') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-48, -42, 28, 5);
      }
      ctx.fillStyle = state.headlightsOn ? '#fef08a' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(w2 - 3, -5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bouncer': {
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-60, 8);
      ctx.lineTo(-50, -8);
      ctx.lineTo(14, -8);
      ctx.lineTo(62, -2);
      ctx.lineTo(60, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Aggressive welded exoskeleton cage
      ctx.strokeStyle = paint.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-54, 4);
      ctx.lineTo(-40, -34);
      ctx.lineTo(8, -36);
      ctx.lineTo(44, -6);
      ctx.moveTo(-40, -34);
      ctx.lineTo(-10, -6);
      ctx.moveTo(8, -36);
      ctx.lineTo(-12, -6);
      ctx.stroke();
      break;
    }

    case 'muscle': {
      const w2 = spec.chassisWidth * 0.5;
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-w2, 11);
      ctx.lineTo(-w2, -8);
      ctx.lineTo(-32, -28);
      ctx.lineTo(8, -28);
      ctx.lineTo(28, -10);
      ctx.lineTo(w2, -6);
      ctx.lineTo(w2, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Blower hood scoop!
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(34, -22, 18, 12);
      ctx.strokeRect(34, -22, 18, 12);
      // Side glass
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.beginPath();
      ctx.moveTo(-36, -11);
      ctx.lineTo(-26, -24);
      ctx.lineTo(6, -24);
      ctx.lineTo(22, -11);
      ctx.closePath();
      ctx.fill();
      // Twin racing stripe accent
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-w2 + 2, -2, spec.chassisWidth - 4, 5);
      break;
    }

    case 'rally':
    case 'hyper': {
      const w2 = spec.chassisWidth * 0.5;
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-w2, 12);
      ctx.lineTo(-w2, -8);
      ctx.lineTo(-44, -14);
      ctx.lineTo(-20, spec.bodyStyle === 'hyper' ? -29 : -34);
      ctx.lineTo(18, spec.bodyStyle === 'hyper' ? -29 : -34);
      ctx.lineTo(42, -10);
      ctx.lineTo(w2, -4);
      ctx.lineTo(w2, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.beginPath();
      ctx.moveTo(-38, -12);
      ctx.lineTo(-18, spec.bodyStyle === 'hyper' ? -25 : -29);
      ctx.lineTo(15, spec.bodyStyle === 'hyper' ? -25 : -29);
      ctx.lineTo(35, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = paint.secondary;
      ctx.beginPath();
      ctx.moveTo(-18, 12);
      ctx.lineTo(12, -10);
      ctx.lineTo(32, -10);
      ctx.lineTo(4, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-20, -2, 42, 4);
      if (spec.bodyStyle === 'hyper') {
        ctx.fillStyle = paint.accent;
        ctx.fillRect(-w2 - 4, -22, 22, 5);
      }
      ctx.fillStyle = state.headlightsOn ? '#fef08a' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(w2 - 4, -1, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'tank': {
      const w2 = spec.chassisWidth * 0.5;
      // Sloped armored hull
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-w2, 14);
      ctx.lineTo(-w2 + 8, -14);
      ctx.lineTo(-28, -22);
      ctx.lineTo(28, -22);
      ctx.lineTo(w2, -6);
      ctx.lineTo(w2 - 6, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Upper armored cupola
      ctx.fillStyle = paint.secondary;
      ctx.beginPath();
      ctx.roundRect(-24, -36, 48, 16, 4);
      ctx.fill();
      ctx.stroke();
      // Thick skirt plate & stripe
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-w2 + 10, 4, spec.chassisWidth - 20, 4);
      // Viewport slit
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(6, -30, 14, 5);
      break;
    }

    case 'dragster': {
      // Ultra-long tapered nose drag frame
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-66, 10);
      ctx.lineTo(-66, -12);
      ctx.lineTo(-34, -14);
      ctx.lineTo(20, -6);
      ctx.lineTo(78, 2);
      ctx.lineTo(76, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Huge rear drag wing
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-74, -36, 18, 5);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-62, -12);
      ctx.lineTo(-65, -34);
      ctx.stroke();
      // Supercharger stack
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(6, -24, 16, 18);
      break;
    }

    case 'bus': {
      const w2 = spec.chassisWidth * 0.5;
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.roundRect(-w2, -42, spec.chassisWidth, 54, 10);
      ctx.fill();
      ctx.stroke();
      // Row of overland windows
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.roundRect(-w2 + 14 + i * 36, -34, 28, 18, 3);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-w2 + 2, -8, spec.chassisWidth - 4, 6);
      ctx.fillStyle = paint.secondary;
      ctx.fillRect(-w2 + 2, 2, spec.chassisWidth - 4, 10);
      ctx.fillStyle = state.headlightsOn ? '#fef08a' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(w2 - 4, -2, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'rover': {
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-72, 10);
      ctx.lineTo(-68, -18);
      ctx.lineTo(-34, -22);
      ctx.lineTo(-20, -40);
      ctx.lineTo(28, -40);
      ctx.lineTo(54, -18);
      ctx.lineTo(74, -8);
      ctx.lineTo(74, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(-62, -12, 36, 18);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.lineTo(-10, -35);
      ctx.lineTo(24, -35);
      ctx.lineTo(44, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-48, -20);
      ctx.lineTo(-54, -44);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-56, -46, 8, -0.4, 2.1);
      ctx.stroke();
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(71, -3, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cyber': {
      const w2 = spec.chassisWidth * 0.5;
      // Sharp stainless angular wedge body
      ctx.fillStyle = paint.primary;
      ctx.beginPath();
      ctx.moveTo(-w2, 10);
      ctx.lineTo(-w2 + 2, -16);
      ctx.lineTo(-8, -40);
      ctx.lineTo(w2, -6);
      ctx.lineTo(w2 - 4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sleek dark glass wedge
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-34, -16);
      ctx.lineTo(-8, -36);
      ctx.lineTo(42, -12);
      ctx.closePath();
      ctx.fill();
      // Signature front LED light bar strip
      ctx.fillStyle = state.headlightsOn ? '#7dd3fc' : '#e0f2fe';
      ctx.fillRect(w2 - 16, -6, 15, 4);
      ctx.fillStyle = paint.accent;
      ctx.fillRect(-w2 + 6, 3, spec.chassisWidth - 12, 3);
      break;
    }
  }

  // 3. Visual Custom Accessories
  if (cosmetics.accessory === 'roof_rack') {
    const ry = spec.bodyStyle === 'bike' || spec.bodyStyle === 'atv' ? -22 : -44;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-28, ry + 5);
    ctx.lineTo(18, ry + 5);
    ctx.lineTo(18, ry - 2);
    ctx.lineTo(-28, ry - 2);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-20, ry - 8, 13, 12);
    ctx.fillStyle = '#d4a373';
    ctx.fillRect(-3, ry - 6, 16, 10);
  } else if (cosmetics.accessory === 'light_bar') {
    const lx = spec.bodyStyle === 'bike' ? 18 : 16;
    const ly = spec.bodyStyle === 'bike' ? -28 : -44;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lx - 10, ly - 5, 22, 7);
    ctx.fillStyle = state.headlightsOn ? '#fef08a' : '#e0f2fe';
    ctx.fillRect(lx - 7, ly - 3.5, 16, 4);
    if (state.headlightsOn) {
      drawHeadlightBeam(ctx, lx + 12, ly - 1, 210);
    }
  } else if (cosmetics.accessory === 'rear_wing') {
    const wx = -spec.chassisWidth * 0.44;
    const wy = spec.bodyStyle === 'bike' ? -24 : -34;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wx + 6, wy + 22);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.fillStyle = paint.accent;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 18, wy - 4);
    ctx.lineTo(wx + 12, wy + 3);
    ctx.lineTo(wx + 10, wy + 9);
    ctx.lineTo(wx - 20, wy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cosmetics.accessory === 'bullbar') {
    const bx = spec.chassisWidth * 0.49;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx - 2, 12);
    ctx.lineTo(bx + 12, 8);
    ctx.lineTo(bx + 10, -14);
    ctx.lineTo(bx - 2, -14);
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  ctx.restore();

  // 4. Wheels
  drawWheel(ctx, state.rearWheelX, state.rearWheelY, spec.wheelRadiusRear, state.rearWheelAngle, cosmetics.wheelStyle, paint.accent);
  drawWheel(ctx, state.frontWheelX, state.frontWheelY, spec.wheelRadiusFront, state.frontWheelAngle, cosmetics.wheelStyle, paint.accent);
}
