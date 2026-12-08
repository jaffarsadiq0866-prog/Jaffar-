export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
export type AppLanguage = 'HI' | 'EN';
export type BikeStatType = 'speed' | 'handling' | 'durability';

export interface BikeUpgradeLevels {
  speedLevel: number;
  handlingLevel: number;
  durabilityLevel: number;
}

export const MAX_UPGRADE_LEVEL = 5;

export function getUpgradeCost(currentLevel: number): number {
  return currentLevel >= MAX_UPGRADE_LEVEL ? 0 : currentLevel * 60;
}

export interface IndianRoute {
  id: 'mumbai' | 'delhi' | 'jaipur' | 'ladakh';
  nameHi: string;
  nameEn: string;
  regionHi: string;
  regionEn: string;
  milestoneHi: string;
  milestoneEn: string;
  originQuery: string;
  destinationQuery: string;
  imageUrl: string;
  skyTop: string;
  skyHorizon: string;
  groundColor: string;
  roadColor: string;
  kerbLight: string;
  kerbDark: string;
  baseTrafficRate: number;
  startSpeedKmh: number;
}

export const INDIAN_ROUTES: IndianRoute[] = [
  {
    id: 'mumbai',
    nameHi: 'मुंबई मरीन ड्राइव',
    nameEn: 'Mumbai Marine Drive',
    regionHi: 'महाराष्ट्र · तटीय हाईवे',
    regionEn: 'Maharashtra · Coastal Highway',
    milestoneHi: 'नरीमन पॉइंट',
    milestoneEn: 'Nariman Point',
    originQuery: 'Girgaon Chowpatty, Marine Drive, Mumbai, Maharashtra, India',
    destinationQuery: 'Nariman Point, Mumbai, Maharashtra, India',
    imageUrl: '/src/assets/images/route_mumbai_drive_1796687193670.jpg',
    skyTop: '#1E1B4B',
    skyHorizon: '#EA580C',
    groundColor: '#1E293B',
    roadColor: '#252B36',
    kerbLight: '#FACC15',
    kerbDark: '#111827',
    baseTrafficRate: 1.0,
    startSpeedKmh: 72,
  },
  {
    id: 'delhi',
    nameHi: 'दिल्ली कर्तव्य पथ',
    nameEn: 'Delhi Kartavya Path',
    regionHi: 'नई दिल्ली · इंडिया गेट मार्ग',
    regionEn: 'New Delhi · India Gate Avenue',
    milestoneHi: 'इंडिया गेट',
    milestoneEn: 'India Gate',
    originQuery: 'Vijay Chowk, Kartavya Path, New Delhi, India',
    destinationQuery: 'India Gate, New Delhi, India',
    imageUrl: '/src/assets/images/route_delhi_rajpath_1796687193177.jpg',
    skyTop: '#292524',
    skyHorizon: '#F59E0B',
    groundColor: '#36332C',
    roadColor: '#27272A',
    kerbLight: '#F8FAFC',
    kerbDark: '#DC2626',
    baseTrafficRate: 1.15,
    startSpeedKmh: 76,
  },
  {
    id: 'jaipur',
    nameHi: 'जयपुर पिंक सिटी',
    nameEn: 'Jaipur Pink City',
    regionHi: 'राजस्थान · हवा महल रोड',
    regionEn: 'Rajasthan · Heritage Boulevard',
    milestoneHi: 'हवा महल',
    milestoneEn: 'Hawa Mahal',
    originQuery: 'Hawa Mahal, Jaipur, Rajasthan, India',
    destinationQuery: 'Amber Palace, Jaipur, Rajasthan, India',
    imageUrl: '/src/assets/images/route_jaipur_pinkcity_1796687194592.jpg',
    skyTop: '#3B1D2A',
    skyHorizon: '#FB923C',
    groundColor: '#4A2C2A',
    roadColor: '#2C262B',
    kerbLight: '#FDE68A',
    kerbDark: '#9F1239',
    baseTrafficRate: 1.1,
    startSpeedKmh: 78,
  },
  {
    id: 'ladakh',
    nameHi: 'लद्दाख खारदुंग ला',
    nameEn: 'Ladakh Khardung La',
    regionHi: 'हिमालय · ऊँचा पहाड़ी दर्रा',
    regionEn: 'Himalayas · High Mountain Pass',
    milestoneHi: 'लेह दर्रा',
    milestoneEn: 'Leh Pass',
    originQuery: 'Leh Main Market, Leh, Ladakh, India',
    destinationQuery: 'Khardung La, Ladakh, India',
    imageUrl: '/src/assets/images/route_ladakh_pass_1796687194422.jpg',
    skyTop: '#0C4A6E',
    skyHorizon: '#7DD3FC',
    groundColor: '#334155',
    roadColor: '#1E2530',
    kerbLight: '#F8FAFC',
    kerbDark: '#0284C7',
    baseTrafficRate: 0.95,
    startSpeedKmh: 84,
  },
];

export interface IndianBike {
  id: 'cruiser_350' | 'commuter_110' | 'street_200' | 'desi_sport_400';
  nameHi: string;
  nameEn: string;
  classHi: string;
  classEn: string;
  maxSpeedKmh: number;
  handling: number;
  nitroPower: number;
  primaryColor: string;
  accentColor: string;
  priceCoins: number;
  baseSpeedStat: number;
  baseHandlingStat: number;
  baseDurabilityStat: number;
  baseLives: number;
}

export const INDIAN_BIKES: IndianBike[] = [
  {
    id: 'cruiser_350',
    nameHi: 'रॉयल बुलेट 350',
    nameEn: 'Royal Bullet 350',
    classHi: 'क्लासिक थम्पर · भारी लोहा',
    classEn: 'Classic Thumper · Heavy Steel',
    maxSpeedKmh: 148,
    handling: 1.0,
    nitroPower: 1.05,
    primaryColor: '#991B1B',
    accentColor: '#FBBF24',
    priceCoins: 0,
    baseSpeedStat: 66,
    baseHandlingStat: 64,
    baseDurabilityStat: 84,
    baseLives: 4,
  },
  {
    id: 'commuter_110',
    nameHi: 'स्प्लेंडर प्लस 110',
    nameEn: 'Splendor Plus 110',
    classHi: 'सिटी कम्यूटर · चपल माइलेज',
    classEn: 'City Commuter · Agile Master',
    maxSpeedKmh: 138,
    handling: 1.32,
    nitroPower: 1.1,
    primaryColor: '#0F766E',
    accentColor: '#38BDF8',
    priceCoins: 120,
    baseSpeedStat: 58,
    baseHandlingStat: 86,
    baseDurabilityStat: 68,
    baseLives: 3,
  },
  {
    id: 'street_200',
    nameHi: 'पल्सर स्ट्रीट 200',
    nameEn: 'Pulsar Street 200',
    classHi: 'स्पोर्ट नेकेड · संतुलित रफ़्तार',
    classEn: 'Naked Streetfighter · Balanced',
    maxSpeedKmh: 166,
    handling: 1.22,
    nitroPower: 1.24,
    primaryColor: '#1D4ED8',
    accentColor: '#FACC15',
    priceCoins: 240,
    baseSpeedStat: 78,
    baseHandlingStat: 78,
    baseDurabilityStat: 72,
    baseLives: 3,
  },
  {
    id: 'desi_sport_400',
    nameHi: 'अपाचे / डोमिनार 310',
    nameEn: 'Desi SuperSport 310',
    classHi: 'हाईवे सुपरबाइक · अधिकतम वेग',
    classEn: 'Highway Superbike · Top Speed',
    maxSpeedKmh: 186,
    handling: 1.18,
    nitroPower: 1.38,
    primaryColor: '#F97316',
    accentColor: '#F8FAFC',
    priceCoins: 380,
    baseSpeedStat: 88,
    baseHandlingStat: 74,
    baseDurabilityStat: 76,
    baseLives: 3,
  },
];

export function getEffectiveSpeedStat(bike: IndianBike, u: BikeUpgradeLevels): number {
  return Math.min(100, bike.baseSpeedStat + (u.speedLevel - 1) * 4);
}

export function getEffectiveHandlingStat(bike: IndianBike, u: BikeUpgradeLevels): number {
  return Math.min(100, bike.baseHandlingStat + (u.handlingLevel - 1) * 4);
}

export function getEffectiveDurabilityStat(bike: IndianBike, u: BikeUpgradeLevels): number {
  return Math.min(100, bike.baseDurabilityStat + (u.durabilityLevel - 1) * 4);
}

export function getEffectiveMaxSpeedKmh(bike: IndianBike, u: BikeUpgradeLevels): number {
  return bike.maxSpeedKmh + (u.speedLevel - 1) * 7;
}

export function getEffectiveHandling(bike: IndianBike, u: BikeUpgradeLevels): number {
  return bike.handling * (1 + (u.handlingLevel - 1) * 0.08);
}

export function getEffectiveMaxLives(bike: IndianBike, u: BikeUpgradeLevels): number {
  return bike.baseLives + (u.durabilityLevel >= 3 ? 1 : 0) + (u.durabilityLevel >= 5 ? 1 : 0);
}

export type ObstacleType =
  | 'AUTO_RICKSHAW'
  | 'TATA_TRUCK'
  | 'CITY_BUS'
  | 'SCOOTER'
  | 'ROAD_COW'
  | 'BARRICADE';

export const OBSTACLE_SPECS: Record<
  ObstacleType,
  {laneWidthFraction: number; relativeSpeed: number; canBeHonkedAside: boolean}
> = {
  AUTO_RICKSHAW: {laneWidthFraction: 0.56, relativeSpeed: 0.42, canBeHonkedAside: true},
  TATA_TRUCK: {laneWidthFraction: 0.76, relativeSpeed: 0.34, canBeHonkedAside: false},
  CITY_BUS: {laneWidthFraction: 0.8, relativeSpeed: 0.36, canBeHonkedAside: false},
  SCOOTER: {laneWidthFraction: 0.36, relativeSpeed: 0.5, canBeHonkedAside: true},
  ROAD_COW: {laneWidthFraction: 0.46, relativeSpeed: 0.06, canBeHonkedAside: true},
  BARRICADE: {laneWidthFraction: 0.68, relativeSpeed: 0, canBeHonkedAside: false},
};

export interface ActiveObstacle {
  id: number;
  type: ObstacleType;
  lanePos: number;
  targetLanePos: number;
  z: number;
  honked: boolean;
  nearMissAwarded: boolean;
  colorVariant: number;
}

export type PickupType = 'COIN' | 'CHAI' | 'NITRO';

export interface ActivePickup {
  id: number;
  type: PickupType;
  lanePos: number;
  z: number;
  collected: boolean;
}

export interface FloatingCallout {
  id: number;
  text: string;
  color: string;
  xNorm: number;
  yNorm: number;
  alpha: number;
}

export interface RunSummary {
  score: number;
  distanceMeters: number;
  coinsEarned: number;
  nearMisses: number;
  topSpeedKmh: number;
  isNewBest: boolean;
}

export interface SavedProgress {
  coins: number;
  bestScore: number;
  bestDistanceMeters: number;
  unlockedBikes: string[];
  upgrades: Record<string, BikeUpgradeLevels>;
  selectedBikeId: IndianBike['id'];
  selectedRouteId: IndianRoute['id'];
  language: AppLanguage;
  muted: boolean;
}

const STORAGE_KEY = 'bharat_ride_save_v1';

export function loadProgress(): SavedProgress {
  const defaults: SavedProgress = {
    coins: 120,
    bestScore: 0,
    bestDistanceMeters: 0,
    unlockedBikes: ['cruiser_350'],
    upgrades: {
      cruiser_350: {speedLevel: 1, handlingLevel: 1, durabilityLevel: 1},
      commuter_110: {speedLevel: 1, handlingLevel: 1, durabilityLevel: 1},
      street_200: {speedLevel: 1, handlingLevel: 1, durabilityLevel: 1},
      desi_sport_400: {speedLevel: 1, handlingLevel: 1, durabilityLevel: 1},
    },
    selectedBikeId: 'cruiser_350',
    selectedRouteId: 'mumbai',
    language: 'HI',
    muted: false,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      ...defaults,
      ...parsed,
      unlockedBikes: Array.from(new Set(['cruiser_350', ...(parsed.unlockedBikes ?? [])])),
      upgrades: {
        ...defaults.upgrades,
        ...(parsed.upgrades ?? {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}
