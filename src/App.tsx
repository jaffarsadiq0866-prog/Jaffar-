import {
  Bike as BikeIcon,
  ChevronLeft,
  ChevronRight,
  Heart,
  Lock,
  Megaphone,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
  Check,
} from 'lucide-react';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  INDIAN_BIKES,
  INDIAN_ROUTES,
  MAX_UPGRADE_LEVEL,
  OBSTACLE_SPECS,
  getEffectiveDurabilityStat,
  getEffectiveHandling,
  getEffectiveHandlingStat,
  getEffectiveMaxLives,
  getEffectiveMaxSpeedKmh,
  getEffectiveSpeedStat,
  getUpgradeCost,
  loadProgress,
  saveProgress,
  type ActiveObstacle,
  type ActivePickup,
  type BikeStatType,
  type BikeUpgradeLevels,
  type FloatingCallout,
  type GameState,
  type IndianBike,
  type IndianRoute,
  type ObstacleType,
  type PickupType,
  type RunSummary,
  type SavedProgress,
} from './game/gameData';
import {renderHighwayScene} from './game/roadRenderer';
import {soundEngine} from './game/soundEngine';
import {RouteMapExplorer} from './components/RouteMapExplorer';

type MenuTab = 'ROUTES' | 'MAP' | 'GARAGE';

export default function App() {
  const [progress, setProgress] = useState<SavedProgress>(() => {
    const loaded = loadProgress();
    soundEngine.isMuted = loaded.muted;
    return loaded;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [menuTab, setMenuTab] = useState<MenuTab>('ROUTES');
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  // HUD state synced smoothly during active play
  const [hudState, setHudState] = useState({
    score: 0,
    distanceMeters: 0,
    runCoins: 0,
    speedKmh: 72,
    lives: 4,
    maxLives: 4,
    nitroCharge: 100,
    hornCooldown: 0,
  });

  const selectedRoute =
    INDIAN_ROUTES.find((r) => r.id === progress.selectedRouteId) ?? INDIAN_ROUTES[0];
  const selectedBike =
    INDIAN_BIKES.find((b) => b.id === progress.selectedBikeId) ?? INDIAN_BIKES[0];
  const hi = progress.language === 'HI';

  // Persist progress whenever it changes
  useEffect(() => {
    saveProgress(progress);
    soundEngine.isMuted = progress.muted;
  }, [progress]);

  // Preload route backdrop images
  const backdropCacheRef = useRef<Record<string, HTMLImageElement>>({});
  useEffect(() => {
    for (const route of INDIAN_ROUTES) {
      if (!backdropCacheRef.current[route.id]) {
        const img = new Image();
        img.src = route.imageUrl;
        backdropCacheRef.current[route.id] = img;
      }
    }
  }, []);

  // Mutable 60fps simulation state
  const simRef = useRef({
    score: 0,
    distanceMeters: 0,
    runCoins: 0,
    nearMisses: 0,
    lives: 4,
    maxLives: 4,
    nitroCharge: 100,
    speedKmh: 72,
    topSpeedKmh: 72,
    playerLane: -0.32,
    playerLeanDeg: 0,
    roadScroll: 0,
    roadCurve: 0,
    invulnTimer: 0,
    hornCooldown: 0,
    hornWaveProgress: 0,
    animTime: 0,
    spawnObstacleTimer: 0.7,
    spawnPickupTimer: 0.9,
    nextId: 1,
    steerLeftHeld: false,
    steerRightHeld: false,
    nitroHeld: false,
    dragSteerImpulse: 0,
    obstacles: [] as ActiveObstacle[],
    pickups: [] as ActivePickup[],
    callouts: [] as FloatingCallout[],
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragLastXRef = useRef<number | null>(null);

  const startNewRun = useCallback(() => {
    const upgrades = progress.upgrades[selectedBike.id] ?? {
      speedLevel: 1,
      handlingLevel: 1,
      durabilityLevel: 1,
    };
    const maxLives = getEffectiveMaxLives(selectedBike, upgrades);
    const s = simRef.current;
    s.score = 0;
    s.distanceMeters = 0;
    s.runCoins = 0;
    s.nearMisses = 0;
    s.maxLives = maxLives;
    s.lives = maxLives;
    s.nitroCharge = 100;
    s.speedKmh = selectedRoute.startSpeedKmh;
    s.topSpeedKmh = Math.round(selectedRoute.startSpeedKmh);
    s.playerLane = -0.32;
    s.playerLeanDeg = 0;
    s.roadScroll = 0;
    s.roadCurve = 0;
    s.invulnTimer = 0;
    s.hornCooldown = 0;
    s.hornWaveProgress = 0;
    s.spawnObstacleTimer = 0.7;
    s.spawnPickupTimer = 0.9;
    s.steerLeftHeld = false;
    s.steerRightHeld = false;
    s.nitroHeld = false;
    s.dragSteerImpulse = 0;
    s.obstacles = [];
    s.pickups = [];
    s.callouts = [];

    setHudState({
      score: 0,
      distanceMeters: 0,
      runCoins: 0,
      speedKmh: Math.round(selectedRoute.startSpeedKmh),
      lives: maxLives,
      maxLives,
      nitroCharge: 100,
      hornCooldown: 0,
    });
    setRunSummary(null);
    setGameState('PLAYING');
  }, [progress.upgrades, selectedBike, selectedRoute]);

  const triggerHorn = useCallback(() => {
    const s = simRef.current;
    if (gameState !== 'PLAYING' || s.hornCooldown > 0) return;
    s.hornCooldown = 1.4;
    s.hornWaveProgress = 0.02;
    soundEngine.playHorn();

    const laneChoices = [-0.95, -0.32, 0.32, 0.95];
    for (const obs of s.obstacles) {
      const spec = OBSTACLE_SPECS[obs.type];
      if (spec.canBeHonkedAside && !obs.honked && obs.z >= 0.22 && obs.z <= 0.88) {
        if (Math.abs(obs.lanePos - s.playerLane) < 0.72) {
          obs.honked = true;
          const shiftDir = obs.lanePos >= s.playerLane ? 1 : -1;
          let closestIdx = 1;
          let minDiff = Infinity;
          laneChoices.forEach((l, idx) => {
            const d = Math.abs(l - obs.lanePos);
            if (d < minDiff) {
              minDiff = d;
              closestIdx = idx;
            }
          });
          const nextIdx = Math.max(0, Math.min(laneChoices.length - 1, closestIdx + shiftDir));
          obs.targetLanePos = laneChoices[nextIdx];
        }
      }
    }
    s.callouts.push({
      id: s.nextId++,
      text: hi ? 'हॉर्न!' : 'HONK!',
      color: '#FBBF24',
      xNorm: Math.max(0.15, Math.min(0.85, (s.playerLane + 1.35) / 2.7)),
      yNorm: 0.68,
      alpha: 1,
    });
  }, [gameState, hi]);

  const finishRun = useCallback(() => {
    const s = simRef.current;
    const finalDist = Math.round(s.distanceMeters);
    const totalScore = s.score;
    setProgress((prev) => {
      const isNewBest = totalScore > prev.bestScore;
      const nextBestScore = Math.max(prev.bestScore, totalScore);
      const nextBestDist = Math.max(prev.bestDistanceMeters, finalDist);
      setRunSummary({
        score: totalScore,
        distanceMeters: finalDist,
        coinsEarned: s.runCoins,
        nearMisses: s.nearMisses,
        topSpeedKmh: s.topSpeedKmh,
        isNewBest,
      });
      return {
        ...prev,
        coins: prev.coins + s.runCoins,
        bestScore: nextBestScore,
        bestDistanceMeters: nextBestDist,
      };
    });
    setGameState('GAME_OVER');
  }, []);

  // Keyboard Listeners during Playing / Paused
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        s.steerLeftHeld = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        s.steerRightHeld = true;
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        if (gameState === 'PLAYING') {
          e.preventDefault();
          s.nitroHeld = true;
        }
      } else if (e.key === 'h' || e.key === 'H') {
        triggerHorn();
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        s.steerLeftHeld = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        s.steerRightHeld = false;
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        s.nitroHeld = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gameState, triggerHorn]);

  // 60FPS Game Loop & Canvas Rendering
  useEffect(() => {
    if (gameState !== 'PLAYING' && gameState !== 'PAUSED' && gameState !== 'GAME_OVER') {
      return;
    }

    const upgrades = progress.upgrades[selectedBike.id] ?? {
      speedLevel: 1,
      handlingLevel: 1,
      durabilityLevel: 1,
    };
    const maxBikeSpeed = getEffectiveMaxSpeedKmh(selectedBike, upgrades);
    const bikeHandling = getEffectiveHandling(selectedBike, upgrades);
    const durabilityRecoveryBoost = 1 + (upgrades.durabilityLevel - 1) * 0.1;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const tick = (now: number) => {
      const dt = Math.max(0.001, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;
      const s = simRef.current;

      if (gameState === 'PLAYING') {
        s.animTime += dt;

        const nitroActive = s.nitroHeld && s.nitroCharge > 2;
        if (nitroActive) {
          s.nitroCharge = Math.max(0, s.nitroCharge - 26 * dt);
        } else {
          s.nitroCharge = Math.min(100, s.nitroCharge + 5.5 * dt);
        }

        const progression = Math.max(0, Math.min(1, s.distanceMeters / 3500));
        const targetSpeed = nitroActive
          ? maxBikeSpeed * selectedBike.nitroPower
          : selectedRoute.startSpeedKmh +
            (maxBikeSpeed - selectedRoute.startSpeedKmh) * (0.45 + 0.55 * progression);

        const accelRate = nitroActive ? 120 : 38 * durabilityRecoveryBoost;
        if (s.speedKmh < targetSpeed) {
          s.speedKmh = Math.min(targetSpeed, s.speedKmh + accelRate * dt);
        } else {
          s.speedKmh = Math.max(targetSpeed, s.speedKmh - 55 * dt);
        }
        if (Math.round(s.speedKmh) > s.topSpeedKmh) {
          s.topSpeedKmh = Math.round(s.speedKmh);
        }

        const metersPerSec = (s.speedKmh / 3.6) * 1.15;
        const dMeters = metersPerSec * dt;
        s.distanceMeters += dMeters;
        s.score += Math.round(dMeters * 1.2 * (nitroActive ? 1.5 : 1));
        s.roadScroll += (s.speedKmh / 90) * dt * 2.2;
        s.roadCurve = Math.sin(s.distanceMeters * 0.0045) * 0.65;

        const steerDir =
          (s.steerRightHeld ? 1 : 0) - (s.steerLeftHeld ? 1 : 0) + s.dragSteerImpulse;
        s.dragSteerImpulse *= 0.65;
        const clampedSteer = Math.max(-1.5, Math.min(1.5, steerDir));
        s.playerLane = Math.max(
          -1.18,
          Math.min(1.18, s.playerLane + clampedSteer * 1.85 * bikeHandling * dt),
        );
        const targetLean = Math.max(-1, Math.min(1, steerDir)) * 18;
        s.playerLeanDeg += (targetLean - s.playerLeanDeg) * Math.min(1, 10 * dt);

        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.hornCooldown > 0) s.hornCooldown = Math.max(0, s.hornCooldown - dt);
        if (s.hornWaveProgress > 0) {
          s.hornWaveProgress += dt * 2.2;
          if (s.hornWaveProgress >= 1) s.hornWaveProgress = 0;
        }

        // Spawn obstacles
        s.spawnObstacleTimer -= dt;
        if (s.spawnObstacleTimer <= 0) {
          const diff = Math.min(1.85, 1 + s.distanceMeters / 2600);
          s.spawnObstacleTimer =
            Math.max(0.38, Math.min(1.15, 0.95 / (selectedRoute.baseTrafficRate * diff))) +
            Math.random() * 0.35;
          const laneChoices = [-0.95, -0.32, 0.32, 0.95];
          const lane = laneChoices[Math.floor(Math.random() * laneChoices.length)];
          const occupied = s.obstacles.some((o) => o.z < 0.2 && Math.abs(o.lanePos - lane) < 0.5);
          if (!occupied) {
            const r = Math.random();
            const type: ObstacleType =
              r < 0.3
                ? 'AUTO_RICKSHAW'
                : r < 0.52
                  ? 'TATA_TRUCK'
                  : r < 0.7
                    ? 'SCOOTER'
                    : r < 0.84
                      ? 'CITY_BUS'
                      : r < 0.93
                        ? 'BARRICADE'
                        : 'ROAD_COW';
            s.obstacles.push({
              id: s.nextId++,
              type,
              lanePos: lane,
              targetLanePos: lane,
              z: 0.03,
              honked: false,
              nearMissAwarded: false,
              colorVariant: Math.floor(Math.random() * 4),
            });
          }
        }

        // Spawn pickups
        s.spawnPickupTimer -= dt;
        if (s.spawnPickupTimer <= 0) {
          s.spawnPickupTimer = 0.65 + Math.random() * 0.75;
          const laneChoices = [-0.95, -0.32, 0.32, 0.95];
          const lane = laneChoices[Math.floor(Math.random() * laneChoices.length)];
          const r = Math.random();
          const type: PickupType = r < 0.74 ? 'COIN' : r < 0.88 ? 'CHAI' : 'NITRO';
          s.pickups.push({
            id: s.nextId++,
            type,
            lanePos: lane,
            z: 0.03,
            collected: false,
          });
        }

        // Update obstacles
        const playerNormSpeed = s.speedKmh / 110;
        const remainingObstacles: ActiveObstacle[] = [];
        let crashedOut = false;

        for (const obs of s.obstacles) {
          const spec = OBSTACLE_SPECS[obs.type];
          const approachSpeed = Math.max(0.22, playerNormSpeed - spec.relativeSpeed);
          obs.z += approachSpeed * dt * 0.78;
          obs.lanePos += (obs.targetLanePos - obs.lanePos) * Math.min(1, 5.5 * dt);

          const hitHalfWidth = spec.laneWidthFraction * 0.44 + 0.14;
          const laneDiff = Math.abs(obs.lanePos - s.playerLane);

          if (obs.z >= 0.86 && obs.z <= 0.97 && laneDiff < hitHalfWidth) {
            if (s.invulnTimer <= 0) {
              s.lives -= 1;
              s.invulnTimer = 1.6;
              s.speedKmh = Math.max(45, s.speedKmh * 0.52);
              soundEngine.playCrash();
              s.callouts.push({
                id: s.nextId++,
                text: hi ? 'टक्कर! -1 लाइफ' : 'CRASH! -1 LIFE',
                color: '#EF4444',
                xNorm: Math.max(0.2, Math.min(0.8, (s.playerLane + 1.35) / 2.7)),
                yNorm: 0.64,
                alpha: 1,
              });
              if (s.lives <= 0) {
                crashedOut = true;
              }
              continue;
            }
          } else if (!obs.nearMissAwarded && obs.z > 0.96 && laneDiff < hitHalfWidth + 0.34) {
            obs.nearMissAwarded = true;
            s.nearMisses += 1;
            s.score += 50;
            s.runCoins += 5;
            soundEngine.playNearMiss();
            s.callouts.push({
              id: s.nextId++,
              text: hi ? 'बाल-बाल बचे! +50' : 'NEAR MISS! +50',
              color: '#38BDF8',
              xNorm: Math.max(0.2, Math.min(0.8, (s.playerLane + 1.35) / 2.7)),
              yNorm: 0.66,
              alpha: 1,
            });
          }

          if (obs.z <= 1.15) {
            remainingObstacles.push(obs);
          }
        }
        s.obstacles = remainingObstacles;

        if (crashedOut) {
          finishRun();
          return;
        }

        // Update pickups
        const remainingPickups: ActivePickup[] = [];
        for (const p of s.pickups) {
          p.z += playerNormSpeed * dt * 0.78;
          if (!p.collected && p.z >= 0.84 && p.z <= 0.99 && Math.abs(p.lanePos - s.playerLane) < 0.38) {
            p.collected = true;
            if (p.type === 'COIN') {
              const bonus = selectedBike.id === 'commuter_110' ? 10 : 5;
              s.runCoins += bonus;
              s.score += 20;
              soundEngine.playCoin();
              s.callouts.push({
                id: s.nextId++,
                text: `+₹${bonus}`,
                color: '#FBBF24',
                xNorm: Math.max(0.2, Math.min(0.8, (s.playerLane + 1.35) / 2.7)),
                yNorm: 0.68,
                alpha: 1,
              });
            } else if (p.type === 'CHAI') {
              s.score += 40;
              s.nitroCharge = Math.min(100, s.nitroCharge + 28);
              if (s.lives < s.maxLives) s.lives += 1;
              soundEngine.playBoost();
              s.callouts.push({
                id: s.nextId++,
                text: hi ? 'कटिंग चाय बूस्ट!' : 'CHAI BOOST!',
                color: '#10B981',
                xNorm: Math.max(0.2, Math.min(0.8, (s.playerLane + 1.35) / 2.7)),
                yNorm: 0.64,
                alpha: 1,
              });
            } else {
              s.score += 35;
              s.nitroCharge = Math.min(100, s.nitroCharge + 45);
              soundEngine.playBoost();
              s.callouts.push({
                id: s.nextId++,
                text: hi ? 'नाइट्रो फुल!' : 'NITRO +45%',
                color: '#38BDF8',
                xNorm: Math.max(0.2, Math.min(0.8, (s.playerLane + 1.35) / 2.7)),
                yNorm: 0.64,
                alpha: 1,
              });
            }
            continue;
          }
          if (p.z <= 1.12) {
            remainingPickups.push(p);
          }
        }
        s.pickups = remainingPickups;

        // Fade callouts
        s.callouts = s.callouts
          .map((c) => ({...c, yNorm: c.yNorm - 0.14 * dt, alpha: c.alpha - 0.85 * dt}))
          .filter((c) => c.alpha > 0);

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.06) {
          hudSyncAccum = 0;
          setHudState({
            score: s.score,
            distanceMeters: Math.round(s.distanceMeters),
            runCoins: s.runCoins,
            speedKmh: Math.round(s.speedKmh),
            lives: s.lives,
            maxLives: s.maxLives,
            nitroCharge: s.nitroCharge,
            hornCooldown: s.hornCooldown,
          });
        }
      }

      // Draw Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.max(1, Math.floor(rect.width * dpr));
        const targetH = Math.max(1, Math.floor(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderHighwayScene({
            ctx,
            width: rect.width,
            height: rect.height,
            route: selectedRoute,
            bike: selectedBike,
            backdropImg: backdropCacheRef.current[selectedRoute.id] ?? null,
            roadScroll: s.roadScroll,
            roadCurve: s.roadCurve,
            playerLane: s.playerLane,
            playerLeanDeg: s.playerLeanDeg,
            speedKmh: s.speedKmh,
            isNitroActive: s.nitroHeld && s.nitroCharge > 2,
            invulnTimer: s.invulnTimer,
            hornWaveProgress: s.hornWaveProgress,
            animTime: s.animTime,
            obstacles: s.obstacles,
            pickups: s.pickups,
            callouts: s.callouts,
          });
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finishRun, gameState, hi, progress.upgrades, selectedBike, selectedRoute]);

  const handleSelectOrUnlockBike = (bike: IndianBike) => {
    if (progress.unlockedBikes.includes(bike.id)) {
      setProgress((prev) => ({...prev, selectedBikeId: bike.id}));
    } else if (progress.coins >= bike.priceCoins) {
      soundEngine.playBoost();
      setProgress((prev) => ({
        ...prev,
        coins: prev.coins - bike.priceCoins,
        unlockedBikes: [...prev.unlockedBikes, bike.id],
        selectedBikeId: bike.id,
      }));
    }
  };

  const handleUpgradeBikeStat = (bike: IndianBike, stat: BikeStatType) => {
    const current: BikeUpgradeLevels = progress.upgrades[bike.id] ?? {
      speedLevel: 1,
      handlingLevel: 1,
      durabilityLevel: 1,
    };
    const currLevel =
      stat === 'speed'
        ? current.speedLevel
        : stat === 'handling'
          ? current.handlingLevel
          : current.durabilityLevel;
    const cost = getUpgradeCost(currLevel);
    if (cost <= 0 || progress.coins < cost) return;

    soundEngine.playCoin();
    const updated: BikeUpgradeLevels = {
      ...current,
      speedLevel:
        stat === 'speed' ? Math.min(MAX_UPGRADE_LEVEL, current.speedLevel + 1) : current.speedLevel,
      handlingLevel:
        stat === 'handling'
          ? Math.min(MAX_UPGRADE_LEVEL, current.handlingLevel + 1)
          : current.handlingLevel,
      durabilityLevel:
        stat === 'durability'
          ? Math.min(MAX_UPGRADE_LEVEL, current.durabilityLevel + 1)
          : current.durabilityLevel,
    };

    setProgress((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      upgrades: {
        ...prev.upgrades,
        [bike.id]: updated,
      },
    }));
  };

  const quotaBanner = quotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800">
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="min-h-screen bg-[#0E1117] text-[#F8FAFC] flex flex-col">
        {quotaBanner}
        {/* Clean 3-Zone Top Bar */}
        <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8 border-b border-[#2D3648]">
          <span className="text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0">
            {hi ? 'भारत राइड' : 'Bharat Ride'}
          </span>

          <div className="hidden md:flex items-center gap-6 text-sm text-[#94A3B8]">
            <button
              onClick={() => setMenuTab('ROUTES')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                menuTab === 'ROUTES' ? 'text-[#F8FAFC] font-semibold' : 'hover:text-[#F8FAFC]'
              }`}>
              {hi ? 'भारतीय मार्ग' : 'Indian Routes'}
            </button>
            <button
              onClick={() => setMenuTab('MAP')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                menuTab === 'MAP' ? 'text-[#F8FAFC] font-semibold' : 'hover:text-[#F8FAFC]'
              }`}>
              {hi ? 'रूट मैप' : 'Route Map'}
            </button>
            <button
              onClick={() => setMenuTab('GARAGE')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                menuTab === 'GARAGE' ? 'text-[#F8FAFC] font-semibold' : 'hover:text-[#F8FAFC]'
              }`}>
              {hi ? 'बाइक गैराज व अपग्रेड' : 'Garage & Upgrades'}
            </button>
            <span className="text-[#64748B]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-tabular text-[#FBBF24] font-bold whitespace-nowrap shrink-0">
              ₹ {progress.coins}
            </span>
            <span className="text-[#64748B]" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-tabular whitespace-nowrap shrink-0">
              {hi ? 'सर्वश्रेष्ठ' : 'Best'}: {progress.bestScore}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() =>
                setProgress((prev) => ({...prev, language: prev.language === 'HI' ? 'EN' : 'HI'}))
              }
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#2D3648] bg-[#171C26] hover:bg-[#212836] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
              {hi ? 'EN' : 'हिं'}
            </button>
            <button
              onClick={() => setProgress((prev) => ({...prev, muted: !prev.muted}))}
              aria-label={progress.muted ? 'Unmute' : 'Mute'}
              className="p-2 rounded-lg border border-[#2D3648] bg-[#171C26] hover:bg-[#212836] text-[#94A3B8] hover:text-[#F8FAFC] transition-colors cursor-pointer">
              {progress.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={startNewRun}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-[#0E1117] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5 fill-current" />
              {hi ? 'राइड शुरू करें' : 'Start Ride'}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 flex flex-col gap-6">
          {/* Mobile summary + Segmented Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-balance">
                {hi ? 'भारत की सड़कों पर रफ़्तार का सफ़र' : 'High-Speed Motorcycle Racing Across India'}
              </h1>
              <p className="text-sm text-[#94A3B8] mt-1 flex flex-wrap items-center gap-2">
                <span>{hi ? selectedRoute.nameHi : selectedRoute.nameEn}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#F97316] font-semibold">
                  {hi ? selectedBike.nameHi : selectedBike.nameEn}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#FBBF24] font-semibold">
                  ₹ {progress.coins}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {hi ? 'सर्वश्रेष्ठ' : 'Best'} {progress.bestScore} (
                  {(progress.bestDistanceMeters / 1000).toFixed(1)} km)
                </span>
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#171C26] border border-[#2D3648] rounded-lg self-start flex-wrap">
              <button
                onClick={() => setMenuTab('ROUTES')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  menuTab === 'ROUTES'
                    ? 'bg-[#212836] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}>
                {hi ? 'भारतीय मार्ग (4)' : 'Indian Routes (4)'}
              </button>
              <button
                onClick={() => setMenuTab('MAP')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  menuTab === 'MAP'
                    ? 'bg-[#212836] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}>
                {hi ? 'लाइव रूट मैप' : 'Live Route Map'}
              </button>
              <button
                onClick={() => setMenuTab('GARAGE')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  menuTab === 'GARAGE'
                    ? 'bg-[#212836] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}>
                {hi ? 'बाइक गैराज व अपग्रेड (4)' : 'Bike Garage & Upgrades (4)'}
              </button>
            </div>
          </div>

          {menuTab === 'MAP' ? (
            <RouteMapExplorer
              selectedRoute={selectedRoute}
              onSelectRoute={(routeId) =>
                setProgress((prev) => ({...prev, selectedRouteId: routeId}))
              }
              onStartRide={startNewRun}
              hi={hi}
            />
          ) : menuTab === 'ROUTES' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {INDIAN_ROUTES.map((route) => {
                const isSelected = route.id === selectedRoute.id;
                return (
                  <button
                    key={route.id}
                    onClick={() => setProgress((prev) => ({...prev, selectedRouteId: route.id}))}
                    className={`group text-left rounded-xl overflow-hidden bg-[#171C26] border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#F97316] ring-1 ring-[#F97316]/40'
                        : 'border-[#2D3648] hover:border-[#475569]'
                    }`}>
                    <div className="relative aspect-video w-full overflow-hidden bg-[#212836]">
                      <img
                        src={route.imageUrl}
                        alt={hi ? route.nameHi : route.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#171C26] via-[#171C26]/25 to-transparent" />
                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-4">
                        <div>
                          <div className="text-lg font-bold text-[#F8FAFC]">
                            {hi ? route.nameHi : route.nameEn}
                          </div>
                          <div className="text-xs text-[#CBD5E1]">
                            {hi ? route.regionHi : route.regionEn}
                          </div>
                        </div>
                        {isSelected && (
                          <span className="text-xs font-bold text-[#F97316] flex items-center gap-1 shrink-0">
                            <Check className="w-4 h-4" />
                            {hi ? 'चयनित' : 'Selected'}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {INDIAN_BIKES.map((bike) => {
                const isUnlocked = progress.unlockedBikes.includes(bike.id);
                const isSelected = bike.id === selectedBike.id;
                const upg = progress.upgrades[bike.id] ?? {
                  speedLevel: 1,
                  handlingLevel: 1,
                  durabilityLevel: 1,
                };
                const speedStat = getEffectiveSpeedStat(bike, upg);
                const handlingStat = getEffectiveHandlingStat(bike, upg);
                const durabilityStat = getEffectiveDurabilityStat(bike, upg);
                const maxLives = getEffectiveMaxLives(bike, upg);

                return (
                  <div
                    key={bike.id}
                    className={`rounded-xl p-5 bg-[#171C26] border flex flex-col gap-4 ${
                      isSelected ? 'border-[#F97316]' : 'border-[#2D3648]'
                    }`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
                          style={{backgroundColor: `${bike.primaryColor}33`}}>
                          <BikeIcon className="w-6 h-6" style={{color: bike.accentColor}} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-base font-bold text-[#F8FAFC] truncate">
                            {hi ? bike.nameHi : bike.nameEn}
                          </div>
                          <div className="text-xs text-[#94A3B8] truncate">
                            {hi ? bike.classHi : bike.classEn} ·{' '}
                            {hi ? `${maxLives} लाइफ` : `${maxLives} Lives`}
                          </div>
                        </div>
                      </div>

                      {isUnlocked ? (
                        <button
                          onClick={() => handleSelectOrUnlockBike(bike)}
                          className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isSelected
                              ? 'bg-[#10B981] text-[#0E1117]'
                              : 'bg-[#212836] hover:bg-[#2D3648] text-[#F8FAFC]'
                          }`}>
                          {isSelected ? (hi ? 'चयनित' : 'Active') : hi ? 'चुनें' : 'Select'}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleSelectOrUnlockBike(bike)}
                          disabled={progress.coins < bike.priceCoins}
                          className="px-3.5 py-2 text-xs font-bold rounded-lg bg-[#F97316] hover:bg-[#EA580C] disabled:bg-[#212836] disabled:text-[#64748B] text-[#0E1117] transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 font-mono-tabular">
                          <Lock className="w-3.5 h-3.5" />₹{bike.priceCoins}
                        </button>
                      )}
                    </div>

                    <div className="border-t border-[#2D3648] pt-3 flex flex-col gap-3">
                      <StatUpgradeRow
                        label={hi ? 'गति (Speed)' : 'Speed'}
                        value={speedStat}
                        level={upg.speedLevel}
                        cost={getUpgradeCost(upg.speedLevel)}
                        barColor="#F97316"
                        isUnlocked={isUnlocked}
                        coins={progress.coins}
                        hi={hi}
                        onUpgrade={() => handleUpgradeBikeStat(bike, 'speed')}
                      />
                      <StatUpgradeRow
                        label={hi ? 'नियंत्रण (Handling)' : 'Handling'}
                        value={handlingStat}
                        level={upg.handlingLevel}
                        cost={getUpgradeCost(upg.handlingLevel)}
                        barColor="#38BDF8"
                        isUnlocked={isUnlocked}
                        coins={progress.coins}
                        hi={hi}
                        onUpgrade={() => handleUpgradeBikeStat(bike, 'handling')}
                      />
                      <StatUpgradeRow
                        label={hi ? 'मज़बूती (Durability)' : 'Durability'}
                        value={durabilityStat}
                        level={upg.durabilityLevel}
                        cost={getUpgradeCost(upg.durabilityLevel)}
                        barColor="#10B981"
                        isUnlocked={isUnlocked}
                        coins={progress.coins}
                        hi={hi}
                        onUpgrade={() => handleUpgradeBikeStat(bike, 'durability')}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* Bottom Launch Bar */}
        <footer className="border-t border-[#2D3648] bg-[#171C26]">
          <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-[#94A3B8]">
              {hi
                ? 'नियंत्रण: कीबोर्ड ← → (या स्वाइप) से मोड़ें · H से हॉर्न · Space से नाइट्रो · P से रोकें'
                : 'Controls: Arrow Keys / A-D or Drag to steer · H for Horn · Space for Nitro · P to Pause'}
            </p>
            <button
              onClick={startNewRun}
              className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-[#0E1117] font-extrabold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer">
              <Play className="w-4 h-4 fill-current" />
              {hi
                ? `${selectedRoute.nameHi} पर राइड शुरू करें`
                : `Start Ride on ${selectedRoute.nameEn}`}
            </button>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0E1117] select-none">
      {quotaBanner && (
        <div className="absolute top-0 left-0 right-0 z-50">{quotaBanner}</div>
      )}
      {/* Live 2.5D Highway Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          dragLastXRef.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (dragLastXRef.current !== null && gameState === 'PLAYING') {
            const dx = e.clientX - dragLastXRef.current;
            dragLastXRef.current = e.clientX;
            simRef.current.dragSteerImpulse = Math.max(-1.4, Math.min(1.4, dx / 14));
          }
        }}
        onPointerUp={() => {
          dragLastXRef.current = null;
        }}
        onPointerCancel={() => {
          dragLastXRef.current = null;
        }}
        className="w-full h-full block touch-none"
      />

      {/* Unobtrusive Top HUD */}
      <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-[#0E1117]/90 via-[#0E1117]/55 to-transparent px-4 sm:px-6 py-3 pointer-events-none">
        <div className="max-w-5xl mx-auto flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[#94A3B8]">
                {hi ? selectedRoute.milestoneHi : selectedRoute.milestoneEn}
              </div>
              <div className="text-lg sm:text-xl font-extrabold font-mono-tabular text-[#F8FAFC]">
                {hudState.score} · {(hudState.distanceMeters / 1000).toFixed(2)} km
              </div>
            </div>

            <div className="flex items-center gap-4 pointer-events-auto">
              <div className="text-right">
                <div className="text-sm sm:text-base font-bold font-mono-tabular text-[#F97316]">
                  {hudState.speedKmh} km/h
                </div>
                <div className="text-xs font-bold font-mono-tabular text-[#FBBF24]">
                  +₹{hudState.runCoins}
                </div>
              </div>
              <button
                onClick={() => {
                  if (gameState === 'PLAYING') setGameState('PAUSED');
                }}
                aria-label="Pause"
                className="w-10 h-10 rounded-lg bg-[#171C26]/90 border border-[#2D3648] flex items-center justify-center text-[#F8FAFC] hover:bg-[#212836] transition-colors cursor-pointer">
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5">
              {Array.from({length: hudState.maxLives}).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-4 h-4 ${
                    idx < hudState.lives
                      ? 'text-[#EF4444] fill-[#EF4444]'
                      : 'text-[#64748B]/40'
                  }`}
                />
              ))}
              <span className="text-xs font-mono-tabular text-[#94A3B8] ml-1">
                {hudState.lives}/{hudState.maxLives}
              </span>
            </div>

            <div className="flex items-center gap-2 w-36">
              <span className="text-[11px] font-bold font-mono-tabular text-[#38BDF8]">N2O</span>
              <div className="flex-1 h-1.5 rounded-full bg-[#212836] overflow-hidden">
                <div
                  className="h-full bg-[#38BDF8] transition-[width] duration-75"
                  style={{width: `${Math.max(0, Math.min(100, hudState.nitroCharge))}%`}}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Ergonomic Thumb Controls */}
      {gameState === 'PLAYING' && (
        <div className="absolute bottom-4 left-4 right-4 max-w-5xl mx-auto flex items-end justify-between pointer-events-none">
          <div className="flex items-center gap-3 pointer-events-auto">
            <button
              onPointerDown={() => {
                simRef.current.steerLeftHeld = true;
              }}
              onPointerUp={() => {
                simRef.current.steerLeftHeld = false;
              }}
              onPointerLeave={() => {
                simRef.current.steerLeftHeld = false;
              }}
              onPointerCancel={() => {
                simRef.current.steerLeftHeld = false;
              }}
              aria-label="Steer Left"
              className="w-16 h-16 rounded-2xl bg-[#171C26]/85 border border-[#2D3648] active:border-[#F97316] flex items-center justify-center text-[#F8FAFC] cursor-pointer">
              <ChevronLeft className="w-8 h-8" />
            </button>
            <button
              onPointerDown={() => {
                simRef.current.steerRightHeld = true;
              }}
              onPointerUp={() => {
                simRef.current.steerRightHeld = false;
              }}
              onPointerLeave={() => {
                simRef.current.steerRightHeld = false;
              }}
              onPointerCancel={() => {
                simRef.current.steerRightHeld = false;
              }}
              aria-label="Steer Right"
              className="w-16 h-16 rounded-2xl bg-[#171C26]/85 border border-[#2D3648] active:border-[#F97316] flex items-center justify-center text-[#F8FAFC] cursor-pointer">
              <ChevronRight className="w-8 h-8" />
            </button>
          </div>

          <div className="flex items-center gap-3 pointer-events-auto">
            <button
              onClick={triggerHorn}
              className={`w-15 h-15 rounded-full border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                hudState.hornCooldown <= 0
                  ? 'bg-[#FBBF24]/95 border-[#FBBF24] text-[#0E1117]'
                  : 'bg-[#171C26]/80 border-[#2D3648] text-[#64748B]'
              }`}>
              <Megaphone className="w-5 h-5" />
              <span className="text-[10px] font-extrabold mt-0.5">{hi ? 'हॉर्न' : 'HORN'}</span>
            </button>
            <button
              onPointerDown={() => {
                simRef.current.nitroHeld = true;
              }}
              onPointerUp={() => {
                simRef.current.nitroHeld = false;
              }}
              onPointerLeave={() => {
                simRef.current.nitroHeld = false;
              }}
              onPointerCancel={() => {
                simRef.current.nitroHeld = false;
              }}
              className={`w-16 h-16 rounded-full border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                hudState.nitroCharge > 5
                  ? 'bg-[#38BDF8]/90 border-[#38BDF8] text-[#0E1117]'
                  : 'bg-[#171C26]/80 border-[#2D3648] text-[#64748B]'
              }`}>
              <Zap className="w-5 h-5" />
              <span className="text-[10px] font-extrabold mt-0.5">{hi ? 'नाइट्रो' : 'NITRO'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {gameState === 'PAUSED' && (
        <div className="absolute inset-0 bg-[#0E1117]/80 flex items-center justify-center p-6">
          <div className="w-full max-w-sm rounded-2xl bg-[#171C26] border border-[#2D3648] p-6 flex flex-col gap-3">
            <h2 className="text-xl font-extrabold text-center mb-1">
              {hi ? 'खेल रुका हुआ है' : 'Ride Paused'}
            </h2>
            <button
              onClick={() => setGameState('PLAYING')}
              className="w-full py-3 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-[#0E1117] font-bold text-sm cursor-pointer">
              {hi ? 'राइड जारी रखें' : 'Resume Ride'}
            </button>
            <button
              onClick={startNewRun}
              className="w-full py-3 rounded-lg border border-[#2D3648] hover:bg-[#212836] text-[#F8FAFC] font-semibold text-sm cursor-pointer">
              {hi ? 'फिर से शुरू करें' : 'Restart Run'}
            </button>
            <button
              onClick={() => setGameState('TITLE_MENU')}
              className="w-full py-3 rounded-lg border border-[#2D3648] hover:bg-[#212836] text-[#94A3B8] font-semibold text-sm cursor-pointer">
              {hi ? 'गैराज व मुख्य मेनू' : 'Garage & Routes'}
            </button>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {gameState === 'GAME_OVER' && runSummary && (
        <div className="absolute inset-0 bg-[#0E1117]/85 flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#171C26] border border-[#2D3648] p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-2xl font-extrabold">{hi ? 'राइड समाप्त' : 'Ride Complete'}</h2>
              <p className="text-xs text-[#94A3B8] mt-1">
                {hi ? selectedRoute.nameHi : selectedRoute.nameEn} ·{' '}
                {hi ? selectedBike.nameHi : selectedBike.nameEn}
              </p>
              {runSummary.isNewBest && (
                <p className="text-xs font-bold text-[#10B981] mt-1">
                  {hi ? 'नया उच्च स्कोर!' : 'New High Score!'}
                </p>
              )}
            </div>

            <div className="border-t border-[#2D3648] pt-3 flex flex-col gap-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">{hi ? 'कुल स्कोर' : 'Final Score'}</span>
                <span className="font-bold font-mono-tabular">{runSummary.score}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">{hi ? 'तय दूरी' : 'Distance'}</span>
                <span className="font-bold font-mono-tabular">
                  {(runSummary.distanceMeters / 1000).toFixed(2)} km
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">{hi ? 'कमाए गए रुपये' : 'Coins Earned'}</span>
                <span className="font-bold font-mono-tabular text-[#FBBF24]">
                  +₹{runSummary.coinsEarned}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">{hi ? 'बाल-बाल बचे' : 'Near Misses'}</span>
                <span className="font-bold font-mono-tabular text-[#38BDF8]">
                  {runSummary.nearMisses}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#94A3B8]">{hi ? 'शीर्ष रफ़्तार' : 'Top Speed'}</span>
                <span className="font-bold font-mono-tabular text-[#F97316]">
                  {runSummary.topSpeedKmh} km/h
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                onClick={startNewRun}
                className="w-full py-3 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-[#0E1117] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer">
                <RotateCcw className="w-4 h-4" />
                {hi ? 'फिर से खेलें' : 'Play Again'}
              </button>
              <button
                onClick={() => setGameState('TITLE_MENU')}
                className="w-full py-3 rounded-lg border border-[#2D3648] hover:bg-[#212836] text-[#F8FAFC] font-semibold text-sm cursor-pointer">
                {hi ? 'बाइक अपग्रेड व मार्ग बदलें' : 'Upgrade Bike & Routes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface StatUpgradeRowProps {
  label: string;
  value: number;
  level: number;
  cost: number;
  barColor: string;
  isUnlocked: boolean;
  coins: number;
  hi: boolean;
  onUpgrade: () => void;
}

function StatUpgradeRow({
  label,
  value,
  level,
  cost,
  barColor,
  isUnlocked,
  coins,
  hi,
  onUpgrade,
}: StatUpgradeRowProps) {
  const maxed = level >= MAX_UPGRADE_LEVEL;
  const canUpgrade = isUnlocked && !maxed && coins >= cost;

  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 flex flex-col gap-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#94A3B8]">{label}</span>
          <span className="font-mono-tabular font-semibold text-[#F8FAFC]">
            {value} · Lv {level}/{MAX_UPGRADE_LEVEL}
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[#212836] overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-200"
            style={{width: `${Math.min(100, value)}%`, backgroundColor: barColor}}
          />
        </div>
      </div>

      {isUnlocked && (
        <button
          onClick={onUpgrade}
          disabled={!canUpgrade}
          className="w-24 h-8 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default disabled:opacity-50"
          style={{
            borderColor: maxed ? '#2D3648' : canUpgrade ? barColor : '#2D3648',
            color: maxed ? '#10B981' : '#F8FAFC',
          }}>
          {maxed ? (
            <span>{hi ? 'पूर्ण' : 'MAX'}</span>
          ) : (
            <>
              <Wrench className="w-3 h-3" style={{color: canUpgrade ? barColor : '#64748B'}} />
              <span className="font-mono-tabular">₹{cost}</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
