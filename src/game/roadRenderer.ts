import type {
  ActiveObstacle,
  ActivePickup,
  FloatingCallout,
  IndianBike,
  IndianRoute,
} from './gameData';

export interface RenderParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  route: IndianRoute;
  bike: IndianBike;
  backdropImg: HTMLImageElement | null;
  roadScroll: number;
  roadCurve: number;
  playerLane: number;
  playerLeanDeg: number;
  speedKmh: number;
  isNitroActive: boolean;
  invulnTimer: number;
  hornWaveProgress: number;
  animTime: number;
  obstacles: ActiveObstacle[];
  pickups: ActivePickup[];
  callouts: FloatingCallout[];
}

function projectZ(z: number): number {
  const clamped = Math.max(0, Math.min(1.25, z));
  return Math.pow(clamped, 1.68);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

export function renderHighwayScene(params: RenderParams): void {
  const {
    ctx,
    width: w,
    height: h,
    route,
    bike,
    backdropImg,
    roadScroll,
    roadCurve,
    playerLane,
    playerLeanDeg,
    speedKmh,
    isNitroActive,
    invulnTimer,
    hornWaveProgress,
    animTime,
    obstacles,
    pickups,
    callouts,
  } = params;

  if (w <= 0 || h <= 0) return;

  const horizonY = h * 0.34;
  const horizonX = w * 0.5 + roadCurve * w * 0.14 - playerLane * w * 0.035;
  const topRoadW = w * 0.11;
  const bottomRoadW = w * 1.18;

  const yAt = (p: number) => horizonY + (h - horizonY) * p;
  const roadWAt = (p: number) => topRoadW + (bottomRoadW - topRoadW) * p;
  const centerXAt = (p: number) => {
    const curveBend = Math.sin(p * Math.PI) * roadCurve * w * 0.08 * (1 - p);
    return horizonX + (w * 0.5 - horizonX) * p + curveBend;
  };

  // 1. Sky + Route Illustration Backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 18);
  skyGrad.addColorStop(0, route.skyTop);
  skyGrad.addColorStop(1, route.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY + 18);

  if (backdropImg && backdropImg.complete && backdropImg.naturalWidth > 0) {
    const parallaxShift = -playerLane * 14 - roadCurve * 26;
    const imgW = w * 1.18;
    const imgH = horizonY + 24;
    const dstX = (w - imgW) * 0.5 + parallaxShift;
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(backdropImg, dstX, 0, imgW, imgH);
    ctx.restore();

    const horizonFade = ctx.createLinearGradient(0, horizonY * 0.58, 0, horizonY + 16);
    horizonFade.addColorStop(0, 'rgba(0,0,0,0)');
    horizonFade.addColorStop(0.65, `${route.skyHorizon}59`);
    horizonFade.addColorStop(1, route.groundColor);
    ctx.fillStyle = horizonFade;
    ctx.fillRect(0, horizonY * 0.58, w, horizonY * 0.42 + 16);
  }

  // 2. Ground Plane
  ctx.fillStyle = route.groundColor;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // 3. Perspective Road Slices
  const slices = 18;
  for (let i = 0; i < slices; i++) {
    const z0 = i / slices;
    const z1 = (i + 1) / slices;
    const p0 = projectZ(z0);
    const p1 = projectZ(z1);

    const y0 = yAt(p0);
    const y1 = yAt(p1) + 1.5;
    const rw0 = roadWAt(p0);
    const rw1 = roadWAt(p1);
    const cx0 = centerXAt(p0);
    const cx1 = centerXAt(p1);

    const shoulder0 = rw0 * 0.08;
    const shoulder1 = rw1 * 0.08;
    const kerbPhase = ((Math.floor(z0 * 8 - roadScroll * 1.6) % 2) + 2) % 2;
    ctx.fillStyle = kerbPhase === 0 ? route.kerbLight : route.kerbDark;

    // Left kerb
    ctx.beginPath();
    ctx.moveTo(cx0 - rw0 * 0.5 - shoulder0, y0);
    ctx.lineTo(cx0 - rw0 * 0.5, y0);
    ctx.lineTo(cx1 - rw1 * 0.5, y1);
    ctx.lineTo(cx1 - rw1 * 0.5 - shoulder1, y1);
    ctx.closePath();
    ctx.fill();

    // Right kerb
    ctx.beginPath();
    ctx.moveTo(cx0 + rw0 * 0.5, y0);
    ctx.lineTo(cx0 + rw0 * 0.5 + shoulder0, y0);
    ctx.lineTo(cx1 + rw1 * 0.5 + shoulder1, y1);
    ctx.lineTo(cx1 + rw1 * 0.5, y1);
    ctx.closePath();
    ctx.fill();

    // Main asphalt
    ctx.fillStyle = route.roadColor;
    ctx.beginPath();
    ctx.moveTo(cx0 - rw0 * 0.5, y0);
    ctx.lineTo(cx0 + rw0 * 0.5, y0);
    ctx.lineTo(cx1 + rw1 * 0.5, y1);
    ctx.lineTo(cx1 - rw1 * 0.5, y1);
    ctx.closePath();
    ctx.fill();

    // Road edge lines
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5 + p1 * 3;
    ctx.beginPath();
    ctx.moveTo(cx0 - rw0 * 0.47, y0);
    ctx.lineTo(cx1 - rw1 * 0.47, y1);
    ctx.moveTo(cx0 + rw0 * 0.47, y0);
    ctx.lineTo(cx1 + rw1 * 0.47, y1);
    ctx.stroke();

    // Center & lane dashes
    const dashPhase = ((Math.floor(z0 * 10 - roadScroll * 2.0) % 2) + 2) % 2;
    if (dashPhase === 0) {
      const strokeW = 1.2 + p1 * 3.5;
      ctx.strokeStyle = 'rgba(251,191,36,0.85)';
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(cx0 - rw0 * 0.012, y0);
      ctx.lineTo(cx1 - rw1 * 0.012, y1);
      ctx.moveTo(cx0 + rw0 * 0.012, y0);
      ctx.lineTo(cx1 + rw1 * 0.012, y1);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = strokeW * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx0 - rw0 * 0.24, y0);
      ctx.lineTo(cx1 - rw1 * 0.24, y1);
      ctx.moveTo(cx0 + rw0 * 0.24, y0);
      ctx.lineTo(cx1 + rw1 * 0.24, y1);
      ctx.stroke();
    }
  }

  // 4. Roadside Regional Props
  const propCount = 6;
  for (let i = 0; i < propCount; i++) {
    const rawZ = ((i / propCount + ((roadScroll * 0.22) % 1)) % 1);
    if (rawZ < 0.06) continue;
    const p = projectZ(rawZ);
    const py = yAt(p);
    const prw = roadWAt(p);
    const pcx = centerXAt(p);
    const scale = 0.18 + 0.95 * p;
    drawRegionalProp(ctx, route, pcx - prw * 0.62, py, scale, true);
    drawRegionalProp(ctx, route, pcx + prw * 0.62, py, scale, false);
  }

  // 5. Pickups
  const sortedPickups = pickups
    .filter((p) => !p.collected && p.z >= 0.02 && p.z <= 1.08)
    .sort((a, b) => a.z - b.z);
  for (const pickup of sortedPickups) {
    const p = projectZ(pickup.z);
    const py = yAt(p);
    const prw = roadWAt(p);
    const pcx = centerXAt(p);
    const px = pcx + (pickup.lanePos / 1.45) * (prw * 0.5);
    const scale = 0.18 + 0.95 * p;
    drawPickup(ctx, pickup, px, py, scale, animTime);
  }

  // 6. Traffic & Obstacles
  const sortedObstacles = obstacles
    .filter((o) => o.z >= 0.02 && o.z <= 1.14)
    .sort((a, b) => a.z - b.z);
  for (const obs of sortedObstacles) {
    const p = projectZ(obs.z);
    const py = yAt(p);
    const prw = roadWAt(p);
    const pcx = centerXAt(p);
    const ox = pcx + (obs.lanePos / 1.45) * (prw * 0.5);
    const scale = 0.16 + 0.96 * p;
    drawObstacle(ctx, obs, ox, py, scale, route, animTime);
  }

  // 7. Player Motorcycle
  const playerP = projectZ(0.92);
  const playerY = h * 0.84;
  const playerRoadW = roadWAt(playerP);
  const playerRoadCenter = centerXAt(playerP);
  const playerX = playerRoadCenter + (playerLane / 1.45) * (playerRoadW * 0.5);

  if (hornWaveProgress > 0.01 && hornWaveProgress < 0.99) {
    const waveAlpha = (1 - hornWaveProgress) * 0.85;
    for (let ring = 0; ring < 3; ring++) {
      const rp = Math.min(1, hornWaveProgress + ring * 0.16);
      const radius = 36 + rp * 200;
      ctx.strokeStyle = `rgba(251,191,36,${waveAlpha * (1 - ring * 0.25)})`;
      ctx.lineWidth = 4.5 * (1 - rp * 0.6);
      ctx.beginPath();
      ctx.ellipse(playerX, playerY - 40, radius, radius * 0.65, 0, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
    }
  }

  const showBike = invulnTimer <= 0 || Math.floor(invulnTimer * 14) % 2 === 0;
  if (showBike) {
    const bikeScale = Math.max(0.85, Math.min(1.3, w / 460));
    drawPlayerBike(ctx, bike, playerX, playerY, playerLeanDeg, isNitroActive, animTime, bikeScale);
  }

  // 8. Speed / Nitro Edge Lines
  if (isNitroActive || speedKmh > 125) {
    const intensity = isNitroActive ? 0.55 : Math.min(0.35, Math.max(0, (speedKmh - 125) / 60));
    ctx.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const phase = (animTime * 4.5 + k * 0.37) % 1;
      const side = k % 2 === 0 ? -1 : 1;
      const sx = w * 0.5 + side * (w * (0.28 + (k % 3) * 0.09));
      const sy = horizonY + phase * (h - horizonY);
      const len = 26 + phase * 64;
      const alpha = intensity * (1 - Math.abs(phase - 0.5));
      ctx.strokeStyle = isNitroActive ? `rgba(56,189,248,${alpha})` : `rgba(255,255,255,${alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + side * 14, sy + len);
      ctx.stroke();
    }
  }

  // 9. Floating Callouts
  ctx.textAlign = 'center';
  ctx.font = '800 15px "JetBrains Mono", monospace';
  for (const callout of callouts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, callout.alpha));
    ctx.fillStyle = '#0B0E14';
    ctx.fillText(callout.text, callout.xNorm * w + 1, callout.yNorm * h + 1);
    ctx.fillStyle = callout.color;
    ctx.fillText(callout.text, callout.xNorm * w, callout.yNorm * h);
    ctx.restore();
  }
}

function drawRegionalProp(
  ctx: CanvasRenderingContext2D,
  route: IndianRoute,
  x: number,
  y: number,
  scale: number,
  isLeft: boolean,
): void {
  if (route.id === 'mumbai') {
    const trunkH = 95 * scale;
    const topX = x + (isLeft ? -6 : 6) * scale;
    const topY = y - trunkH;
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 7 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(topX, topY);
    ctx.stroke();

    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 5 * scale;
    for (let a = 0; a < 5; a++) {
      const ang = ((-160 + a * 40) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.lineTo(topX + Math.cos(ang) * 38 * scale, topY + Math.sin(ang) * 24 * scale);
      ctx.stroke();
    }

    const lampX = x + (isLeft ? 22 : -22) * scale;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(lampX, y);
    ctx.lineTo(lampX, y - 62 * scale);
    ctx.stroke();

    ctx.fillStyle = 'rgba(251,191,36,0.88)';
    ctx.beginPath();
    ctx.arc(lampX, y - 64 * scale, 6 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (route.id === 'delhi') {
    const treeY = y - 68 * scale;
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 7 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, treeY);
    ctx.stroke();

    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(x, treeY - 12 * scale, 28 * scale, 0, Math.PI * 2);
    ctx.fill();

    const postX = x + (isLeft ? 24 : -24) * scale;
    ctx.fillStyle = '#B45309';
    ctx.fillRect(postX - 5 * scale, y - 42 * scale, 10 * scale, 42 * scale);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(postX, y - 46 * scale, 5.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (route.id === 'jaipur') {
    const pw = 34 * scale;
    const ph = 72 * scale;
    ctx.fillStyle = 'rgba(190,24,93,0.9)';
    ctx.fillRect(x - pw * 0.5, y - ph, pw, ph);
    ctx.fillStyle = '#FDA4AF';
    ctx.fillRect(x - pw * 0.6, y - ph - 8 * scale, pw * 1.2, 8 * scale);
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(x, y - ph - 8 * scale, pw * 0.45, Math.PI, 0);
    ctx.fill();
  } else {
    const poleH = 88 * scale;
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3.5 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - poleH);
    ctx.stroke();

    const colors = ['#2563EB', '#F8FAFC', '#DC2626', '#16A34A', '#FACC15'];
    const dir = isLeft ? 1 : -1;
    for (let f = 0; f < 5; f++) {
      ctx.fillStyle = colors[f];
      ctx.fillRect(
        x + dir * (6 + f * 9) * scale - 4 * scale,
        y - poleH + 4 * scale,
        7 * scale,
        10 * scale,
      );
    }
  }
}

function drawPickup(
  ctx: CanvasRenderingContext2D,
  pickup: ActivePickup,
  x: number,
  y: number,
  scale: number,
  animTime: number,
): void {
  const bob = Math.sin(animTime * 5.5 + pickup.id) * 5 * scale;
  const cy = y - 20 * scale + bob;

  if (pickup.type === 'COIN') {
    const pulseW = Math.max(0.35, 0.45 + 0.55 * Math.abs(Math.cos(animTime * 4.5 + pickup.id)));
    const r = 17 * scale;
    ctx.fillStyle = 'rgba(251,191,36,0.25)';
    ctx.beginPath();
    ctx.arc(x, cy, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(x, cy, r * pulseW, r, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.ellipse(x, cy, r * 0.72 * pulseW, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pickup.type === 'CHAI') {
    const w = 22 * scale;
    const h = 28 * scale;
    ctx.fillStyle = 'rgba(16,185,129,0.28)';
    ctx.beginPath();
    ctx.arc(x, cy, 24 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, cy - h * 0.45);
    ctx.lineTo(x + w * 0.5, cy - h * 0.45);
    ctx.lineTo(x + w * 0.36, cy + h * 0.5);
    ctx.lineTo(x - w * 0.36, cy + h * 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.43, cy - h * 0.15);
    ctx.lineTo(x + w * 0.43, cy - h * 0.15);
    ctx.lineTo(x + w * 0.32, cy + h * 0.44);
    ctx.lineTo(x - w * 0.32, cy + h * 0.44);
    ctx.closePath();
    ctx.fill();
  } else {
    const bw = 20 * scale;
    const bh = 32 * scale;
    ctx.fillStyle = 'rgba(56,189,248,0.3)';
    ctx.beginPath();
    ctx.arc(x, cy, 26 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0284C7';
    drawRoundedRect(ctx, x - bw * 0.5, cy - bh * 0.5, bw, bh, 6 * scale);
    ctx.fillStyle = '#F97316';
    drawRoundedRect(ctx, x - bw * 0.35, cy - bh * 0.15, bw * 0.7, bh * 0.32, 3 * scale);
  }
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obs: ActiveObstacle,
  x: number,
  y: number,
  scale: number,
  route: IndianRoute,
  animTime: number,
): void {
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(x, y, 42 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (obs.type === 'AUTO_RICKSHAW') {
    const bw = 62 * scale;
    const bh = 66 * scale;
    ctx.fillStyle = '#111827';
    drawRoundedRect(ctx, x - bw * 0.52, y - 18 * scale, 13 * scale, 20 * scale, 4 * scale);
    drawRoundedRect(
      ctx,
      x + bw * 0.52 - 13 * scale,
      y - 18 * scale,
      13 * scale,
      20 * scale,
      4 * scale,
    );
    ctx.fillStyle = obs.colorVariant % 2 === 0 ? '#18181B' : '#15803D';
    drawRoundedRect(ctx, x - bw * 0.48, y - bh * 0.52, bw * 0.96, bh * 0.42, 8 * scale);
    ctx.fillStyle = '#FACC15';
    drawRoundedRect(ctx, x - bw * 0.44, y - bh, bw * 0.88, bh * 0.56, 14 * scale);
    ctx.fillStyle = '#1E293B';
    drawRoundedRect(ctx, x - bw * 0.28, y - bh * 0.84, bw * 0.56, bh * 0.24, 5 * scale);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(x - bw * 0.34, y - bh * 0.28, 4.5 * scale, 0, Math.PI * 2);
    ctx.arc(x + bw * 0.34, y - bh * 0.28, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.type === 'TATA_TRUCK') {
    const bw = 92 * scale;
    const bh = 104 * scale;
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, x - bw * 0.48, y - 22 * scale, 18 * scale, 24 * scale, 4 * scale);
    drawRoundedRect(
      ctx,
      x + bw * 0.48 - 18 * scale,
      y - 22 * scale,
      18 * scale,
      24 * scale,
      4 * scale,
    );
    ctx.fillStyle = '#9A3412';
    drawRoundedRect(ctx, x - bw * 0.5, y - bh, bw, bh * 0.84, 8 * scale);
    ctx.fillStyle = '#F97316';
    ctx.fillRect(x - bw * 0.46, y - bh * 0.88, bw * 0.92, bh * 0.14);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(x - bw * 0.46, y - bh * 0.68, bw * 0.92, bh * 0.12);
    ctx.fillStyle = '#16A34A';
    ctx.fillRect(x - bw * 0.46, y - bh * 0.5, bw * 0.92, bh * 0.12);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(x - bw * 0.48, y - bh * 0.25, bw * 0.96, 8 * scale);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(x - bw * 0.36, y - bh * 0.31, 5.5 * scale, 0, Math.PI * 2);
    ctx.arc(x + bw * 0.36, y - bh * 0.31, 5.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.type === 'CITY_BUS') {
    const bw = 96 * scale;
    const bh = 112 * scale;
    const busColor =
      route.id === 'mumbai'
        ? '#DC2626'
        : route.id === 'delhi'
          ? '#15803D'
          : route.id === 'jaipur'
            ? '#D97706'
            : '#1D4ED8';
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, x - bw * 0.47, y - 20 * scale, 17 * scale, 22 * scale, 4 * scale);
    drawRoundedRect(
      ctx,
      x + bw * 0.47 - 17 * scale,
      y - 20 * scale,
      17 * scale,
      22 * scale,
      4 * scale,
    );
    ctx.fillStyle = busColor;
    drawRoundedRect(ctx, x - bw * 0.5, y - bh, bw, bh * 0.86, 10 * scale);
    ctx.fillStyle = '#1E293B';
    drawRoundedRect(ctx, x - bw * 0.4, y - bh * 0.88, bw * 0.8, bh * 0.28, 6 * scale);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(x - bw * 0.48, y - bh * 0.48, bw * 0.96, 6 * scale);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(x - bw * 0.36, y - bh * 0.28, 5.5 * scale, 0, Math.PI * 2);
    ctx.arc(x + bw * 0.36, y - bh * 0.28, 5.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.type === 'SCOOTER') {
    const bw = 34 * scale;
    const bh = 58 * scale;
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, x - 5 * scale, y - 18 * scale, 10 * scale, 20 * scale, 4 * scale);
    ctx.fillStyle = obs.colorVariant % 2 === 0 ? '#0284C7' : '#E11D48';
    drawRoundedRect(ctx, x - bw * 0.38, y - bh * 0.48, bw * 0.76, bh * 0.32, 8 * scale);
    ctx.fillStyle = '#334155';
    drawRoundedRect(ctx, x - bw * 0.34, y - bh * 0.78, bw * 0.68, bh * 0.36, 8 * scale);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(x, y - bh * 0.9, 10 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(x, y - bh * 0.26, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.type === 'ROAD_COW') {
    const bw = 54 * scale;
    const bh = 44 * scale;
    ctx.strokeStyle = '#D6D3D1';
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.moveTo(x - bw * 0.28, y - bh * 0.3);
    ctx.lineTo(x - bw * 0.28, y);
    ctx.moveTo(x + bw * 0.28, y - bh * 0.3);
    ctx.lineTo(x + bw * 0.28, y);
    ctx.stroke();

    ctx.fillStyle = '#F5F5F4';
    drawRoundedRect(ctx, x - bw * 0.44, y - bh * 0.76, bw * 0.88, bh * 0.52, 12 * scale);
    ctx.fillStyle = '#E7E5E4';
    ctx.beginPath();
    ctx.arc(x + bw * 0.26, y - bh * 0.82, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78716C';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.arc(x + bw * 0.26, y - bh * 0.94, 11 * scale, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    const bw = 78 * scale;
    const bh = 42 * scale;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.moveTo(x - bw * 0.4, y - bh * 0.7);
    ctx.lineTo(x - bw * 0.42, y);
    ctx.moveTo(x + bw * 0.4, y - bh * 0.7);
    ctx.lineTo(x + bw * 0.42, y);
    ctx.stroke();

    ctx.fillStyle = '#FACC15';
    drawRoundedRect(ctx, x - bw * 0.5, y - bh, bw, bh * 0.48, 4 * scale);
    ctx.fillStyle = '#111827';
    for (let s = -1; s <= 1; s++) {
      ctx.fillRect(x + s * bw * 0.26 - 5 * scale, y - bh, 10 * scale, bh * 0.48);
    }
    if (Math.floor(animTime * 6) % 2 === 0) {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(x, y - bh - 5 * scale, 6 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayerBike(
  ctx: CanvasRenderingContext2D,
  bike: IndianBike,
  x: number,
  y: number,
  leanDeg: number,
  isNitro: boolean,
  animTime: number,
  scale: number,
): void {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2 * scale, 28 * scale, 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((leanDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  if (isNitro) {
    const flameLen = 18 + Math.sin(animTime * 45) * 6;
    ctx.fillStyle = 'rgba(56,189,248,0.88)';
    ctx.beginPath();
    ctx.ellipse(-11, flameLen * 0.45, 5, flameLen * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(249,115,22,0.92)';
    ctx.beginPath();
    ctx.ellipse(11, flameLen * 0.42, 5, flameLen * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twin exhausts
  ctx.fillStyle = '#CBD5E1';
  drawRoundedRect(ctx, -18, -24, 7, 24, 3);
  drawRoundedRect(ctx, 11, -24, 7, 24, 3);

  // Rear tire
  ctx.fillStyle = '#090B0E';
  drawRoundedRect(ctx, -9, -34, 18, 36, 6);
  const treadY = -28 + ((animTime * 22) % 10);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-6, treadY);
  ctx.lineTo(6, treadY);
  ctx.stroke();

  // Bodywork & Accent
  ctx.fillStyle = bike.primaryColor;
  drawRoundedRect(ctx, -16, -62, 32, 34, 10);
  ctx.fillStyle = bike.accentColor;
  drawRoundedRect(ctx, -11, -58, 22, 8, 4);

  // Tail lamp
  ctx.fillStyle = '#EF4444';
  drawRoundedRect(ctx, -8, -38, 16, 6, 3);

  // Handlebars & mirrors
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, -76);
  ctx.lineTo(28, -76);
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-28, -78, 4, 0, Math.PI * 2);
  ctx.arc(28, -78, 4, 0, Math.PI * 2);
  ctx.fill();

  // Rider torso
  ctx.fillStyle = '#1E293B';
  drawRoundedRect(ctx, -18, -92, 36, 36, 12);
  ctx.fillStyle = bike.accentColor;
  ctx.fillRect(-4, -88, 8, 28);

  // Helmet + visor
  ctx.fillStyle = bike.primaryColor;
  ctx.beginPath();
  ctx.arc(0, -102, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, -102, 12, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  ctx.restore();
}
