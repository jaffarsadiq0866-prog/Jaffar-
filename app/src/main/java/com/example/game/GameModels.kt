package com.example.game

import androidx.annotation.DrawableRes
import com.example.R

enum class GameState {
  TITLE_MENU,
  PLAYING,
  PAUSED,
  GAME_OVER,
}

enum class AppLanguage {
  HI,
  EN,
}

enum class BikeStatType {
  SPEED,
  HANDLING,
  DURABILITY,
}

data class BikeUpgradeLevels(
  val speedLevel: Int = 1,
  val handlingLevel: Int = 1,
  val durabilityLevel: Int = 1,
) {
  fun levelFor(stat: BikeStatType): Int =
    when (stat) {
      BikeStatType.SPEED -> speedLevel
      BikeStatType.HANDLING -> handlingLevel
      BikeStatType.DURABILITY -> durabilityLevel
    }

  fun upgradeCost(stat: BikeStatType): Int {
    val current = levelFor(stat)
    return if (current >= MAX_LEVEL) 0 else current * 60
  }

  companion object {
    const val MAX_LEVEL = 5
  }
}

enum class IndianRoute(
  val id: String,
  val nameHi: String,
  val nameEn: String,
  val regionHi: String,
  val regionEn: String,
  val milestoneLabelHi: String,
  val milestoneLabelEn: String,
  @DrawableRes val drawableRes: Int,
  val skyTopHex: Long,
  val skyHorizonHex: Long,
  val groundColorHex: Long,
  val roadColorHex: Long,
  val kerbLightHex: Long,
  val kerbDarkHex: Long,
  val baseTrafficRate: Float,
  val startSpeedKmh: Float,
) {
  MUMBAI(
    id = "mumbai",
    nameHi = "मुंबई मरीन ड्राइव",
    nameEn = "Mumbai Marine Drive",
    regionHi = "महाराष्ट्र · तटीय हाईवे",
    regionEn = "Maharashtra · Coastal Highway",
    milestoneLabelHi = "नरीमन पॉइंट",
    milestoneLabelEn = "Nariman Point",
    drawableRes = R.drawable.route_mumbai_drive_1796687193670,
    skyTopHex = 0xFF1E1B4B,
    skyHorizonHex = 0xFFEA580C,
    groundColorHex = 0xFF1E293B,
    roadColorHex = 0xFF252B36,
    kerbLightHex = 0xFFFACC15,
    kerbDarkHex = 0xFF111827,
    baseTrafficRate = 1.0f,
    startSpeedKmh = 72f,
  ),
  DELHI(
    id = "delhi",
    nameHi = "दिल्ली कर्तव्य पथ",
    nameEn = "Delhi Kartavya Path",
    regionHi = "नई दिल्ली · इंडिया गेट मार्ग",
    regionEn = "New Delhi · India Gate Avenue",
    milestoneLabelHi = "इंडिया गेट",
    milestoneLabelEn = "India Gate",
    drawableRes = R.drawable.route_delhi_rajpath_1796687193177,
    skyTopHex = 0xFF292524,
    skyHorizonHex = 0xFFF59E0B,
    groundColorHex = 0xFF36332C,
    roadColorHex = 0xFF27272A,
    kerbLightHex = 0xFFF8FAFC,
    kerbDarkHex = 0xFFDC2626,
    baseTrafficRate = 1.15f,
    startSpeedKmh = 76f,
  ),
  JAIPUR(
    id = "jaipur",
    nameHi = "जयपुर पिंक सिटी",
    nameEn = "Jaipur Pink City",
    regionHi = "राजस्थान · हवा महल रोड",
    regionEn = "Rajasthan · Heritage Boulevard",
    milestoneLabelHi = "हवा महल",
    milestoneLabelEn = "Hawa Mahal",
    drawableRes = R.drawable.route_jaipur_pinkcity_1796687194592,
    skyTopHex = 0xFF3B1D2A,
    skyHorizonHex = 0xFFFB923C,
    groundColorHex = 0xFF4A2C2A,
    roadColorHex = 0xFF2C262B,
    kerbLightHex = 0xFFFDE68A,
    kerbDarkHex = 0xFF9F1239,
    baseTrafficRate = 1.10f,
    startSpeedKmh = 78f,
  ),
  LADAKH(
    id = "ladakh",
    nameHi = "लद्दाख खारदुंग ला",
    nameEn = "Ladakh Khardung La",
    regionHi = "हिमालय · ऊँचा पहाड़ी दर्रा",
    regionEn = "Himalayas · High Mountain Pass",
    milestoneLabelHi = "लेह दर्रा",
    milestoneLabelEn = "Leh Pass",
    drawableRes = R.drawable.route_ladakh_pass_1796687194422,
    skyTopHex = 0xFF0C4A6E,
    skyHorizonHex = 0xFF7DD3FC,
    groundColorHex = 0xFF334155,
    roadColorHex = 0xFF1E2530,
    kerbLightHex = 0xFFF8FAFC,
    kerbDarkHex = 0xFF0284C7,
    baseTrafficRate = 0.95f,
    startSpeedKmh = 84f,
  ),
}

enum class IndianBike(
  val id: String,
  val nameHi: String,
  val nameEn: String,
  val classHi: String,
  val classEn: String,
  val maxSpeedKmh: Float,
  val handling: Float,
  val nitroPower: Float,
  val primaryHex: Long,
  val accentHex: Long,
  val priceCoins: Int,
  val baseSpeedStat: Int, // 0..100
  val baseHandlingStat: Int, // 0..100
  val baseDurabilityStat: Int, // 0..100
  val baseLives: Int,
) {
  CRUISER_350(
    id = "cruiser_350",
    nameHi = "रॉयल बुलेट 350",
    nameEn = "Royal Bullet 350",
    classHi = "क्लासिक थम्पर · भारी लोहा",
    classEn = "Classic Thumper · Heavy Steel",
    maxSpeedKmh = 148f,
    handling = 1.0f,
    nitroPower = 1.05f,
    primaryHex = 0xFF991B1B,
    accentHex = 0xFFFBBF24,
    priceCoins = 0,
    baseSpeedStat = 66,
    baseHandlingStat = 64,
    baseDurabilityStat = 84,
    baseLives = 4,
  ),
  COMMUTER_110(
    id = "commuter_110",
    nameHi = "स्प्लेंडर प्लस 110",
    nameEn = "Splendor Plus 110",
    classHi = "सिटी कम्यूटर · चपल माइलेज",
    classEn = "City Commuter · Agile Master",
    maxSpeedKmh = 138f,
    handling = 1.32f,
    nitroPower = 1.10f,
    primaryHex = 0xFF0F766E,
    accentHex = 0xFF38BDF8,
    priceCoins = 120,
    baseSpeedStat = 58,
    baseHandlingStat = 86,
    baseDurabilityStat = 68,
    baseLives = 3,
  ),
  STREET_200(
    id = "street_200",
    nameHi = "पल्सर स्ट्रीट 200",
    nameEn = "Pulsar Street 200",
    classHi = "स्पोर्ट नेकेड · संतुलित रफ़्तार",
    classEn = "Naked Streetfighter · Balanced",
    maxSpeedKmh = 166f,
    handling = 1.22f,
    nitroPower = 1.24f,
    primaryHex = 0xFF1D4ED8,
    accentHex = 0xFFFACC15,
    priceCoins = 240,
    baseSpeedStat = 78,
    baseHandlingStat = 78,
    baseDurabilityStat = 72,
    baseLives = 3,
  ),
  DESI_SPORT_400(
    id = "desi_sport_400",
    nameHi = "अपाचे / डोमिनार 310",
    nameEn = "Desi SuperSport 310",
    classHi = "हाईवे सुपरबाइक · अधिकतम वेग",
    classEn = "Highway Superbike · Top Speed",
    maxSpeedKmh = 186f,
    handling = 1.18f,
    nitroPower = 1.38f,
    primaryHex = 0xFFF97316,
    accentHex = 0xFFF8FAFC,
    priceCoins = 380,
    baseSpeedStat = 88,
    baseHandlingStat = 74,
    baseDurabilityStat = 76,
    baseLives = 3,
  );

  fun effectiveSpeedStat(upgrades: BikeUpgradeLevels): Int =
    (baseSpeedStat + (upgrades.speedLevel - 1) * 4).coerceAtMost(100)

  fun effectiveHandlingStat(upgrades: BikeUpgradeLevels): Int =
    (baseHandlingStat + (upgrades.handlingLevel - 1) * 4).coerceAtMost(100)

  fun effectiveDurabilityStat(upgrades: BikeUpgradeLevels): Int =
    (baseDurabilityStat + (upgrades.durabilityLevel - 1) * 4).coerceAtMost(100)

  fun effectiveMaxSpeedKmh(upgrades: BikeUpgradeLevels): Float =
    maxSpeedKmh + (upgrades.speedLevel - 1) * 7f

  fun effectiveHandlingMultiplier(upgrades: BikeUpgradeLevels): Float =
    handling * (1f + (upgrades.handlingLevel - 1) * 0.08f)

  fun effectiveMaxLives(upgrades: BikeUpgradeLevels): Int =
    baseLives + (if (upgrades.durabilityLevel >= 3) 1 else 0) + (if (upgrades.durabilityLevel >= 5) 1 else 0)
}

enum class ObstacleType(
  val laneWidthFraction: Float,
  val relativeSpeed: Float,
  val canBeHonkedAside: Boolean,
  val baseColorHex: Long,
) {
  AUTO_RICKSHAW(0.56f, 0.42f, true, 0xFFFACC15),
  TATA_TRUCK(0.76f, 0.34f, false, 0xFFEA580C),
  CITY_BUS(0.80f, 0.36f, false, 0xFFDC2626),
  SCOOTER(0.36f, 0.50f, true, 0xFF38BDF8),
  ROAD_COW(0.46f, 0.06f, true, 0xFFF5F5F4),
  BARRICADE(0.68f, 0.0f, false, 0xFFF59E0B),
}

enum class PickupType {
  COIN,
  CHAI,
  NITRO,
}

data class ActiveObstacle(
  val id: Long,
  val type: ObstacleType,
  var lanePos: Float,
  var targetLanePos: Float,
  var z: Float,
  var honked: Boolean = false,
  var nearMissAwarded: Boolean = false,
  val colorVariant: Int = 0,
)

data class ActivePickup(
  val id: Long,
  val type: PickupType,
  val lanePos: Float,
  var z: Float,
  var collected: Boolean = false,
)

data class FloatingCallout(
  val id: Long,
  val text: String,
  val colorHex: Long,
  var xNorm: Float,
  var yNorm: Float,
  var alpha: Float = 1f,
)

data class RunSummary(
  val score: Int,
  val distanceMeters: Int,
  val coinsEarned: Int,
  val nearMisses: Int,
  val topSpeedKmh: Int,
  val isNewBest: Boolean,
)
