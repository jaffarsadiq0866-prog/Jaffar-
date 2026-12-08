package com.example.game

import android.content.Context
import android.content.SharedPreferences

class GamePersistence(context: Context) {
  private val prefs: SharedPreferences =
    context.getSharedPreferences("bharat_ride_prefs", Context.MODE_PRIVATE)

  fun getCoins(): Int = prefs.getInt(KEY_COINS, 120)

  fun addCoins(delta: Int): Int {
    val updated = (getCoins() + delta).coerceAtLeast(0)
    prefs.edit().putInt(KEY_COINS, updated).apply()
    return updated
  }

  fun spendCoins(amount: Int): Boolean {
    val current = getCoins()
    if (current < amount) return false
    prefs.edit().putInt(KEY_COINS, current - amount).apply()
    return true
  }

  fun getBestScore(): Int = prefs.getInt(KEY_BEST_SCORE, 0)

  fun updateBestScore(score: Int): Boolean {
    val current = getBestScore()
    if (score > current) {
      prefs.edit().putInt(KEY_BEST_SCORE, score).apply()
      return true
    }
    return false
  }

  fun getBestDistanceMeters(): Int = prefs.getInt(KEY_BEST_DISTANCE, 0)

  fun updateBestDistanceMeters(meters: Int) {
    if (meters > getBestDistanceMeters()) {
      prefs.edit().putInt(KEY_BEST_DISTANCE, meters).apply()
    }
  }

  fun getUnlockedBikes(): Set<String> {
    val stored = prefs.getStringSet(KEY_UNLOCKED_BIKES, null)
    return if (stored == null) setOf(IndianBike.CRUISER_350.id) else stored + IndianBike.CRUISER_350.id
  }

  fun unlockBike(bikeId: String) {
    val next = getUnlockedBikes().toMutableSet().apply { add(bikeId) }
    prefs.edit().putStringSet(KEY_UNLOCKED_BIKES, next).apply()
  }

  fun getBikeUpgrades(bikeId: String): BikeUpgradeLevels {
    val speed = prefs.getInt("upg_${bikeId}_speed", 1).coerceIn(1, BikeUpgradeLevels.MAX_LEVEL)
    val handling = prefs.getInt("upg_${bikeId}_handling", 1).coerceIn(1, BikeUpgradeLevels.MAX_LEVEL)
    val durability = prefs.getInt("upg_${bikeId}_durability", 1).coerceIn(1, BikeUpgradeLevels.MAX_LEVEL)
    return BikeUpgradeLevels(speedLevel = speed, handlingLevel = handling, durabilityLevel = durability)
  }

  fun getAllBikeUpgrades(): Map<String, BikeUpgradeLevels> =
    IndianBike.entries.associate { it.id to getBikeUpgrades(it.id) }

  fun upgradeBikeStat(bikeId: String, stat: BikeStatType): BikeUpgradeLevels {
    val current = getBikeUpgrades(bikeId)
    val next =
      when (stat) {
        BikeStatType.SPEED ->
          current.copy(speedLevel = (current.speedLevel + 1).coerceAtMost(BikeUpgradeLevels.MAX_LEVEL))
        BikeStatType.HANDLING ->
          current.copy(handlingLevel = (current.handlingLevel + 1).coerceAtMost(BikeUpgradeLevels.MAX_LEVEL))
        BikeStatType.DURABILITY ->
          current.copy(
            durabilityLevel = (current.durabilityLevel + 1).coerceAtMost(BikeUpgradeLevels.MAX_LEVEL)
          )
      }
    prefs
      .edit()
      .putInt("upg_${bikeId}_speed", next.speedLevel)
      .putInt("upg_${bikeId}_handling", next.handlingLevel)
      .putInt("upg_${bikeId}_durability", next.durabilityLevel)
      .apply()
    return next
  }

  fun getSelectedBike(): IndianBike {
    val id = prefs.getString(KEY_SELECTED_BIKE, IndianBike.CRUISER_350.id)
    return IndianBike.entries.firstOrNull { it.id == id } ?: IndianBike.CRUISER_350
  }

  fun setSelectedBike(bike: IndianBike) {
    prefs.edit().putString(KEY_SELECTED_BIKE, bike.id).apply()
  }

  fun getSelectedRoute(): IndianRoute {
    val id = prefs.getString(KEY_SELECTED_ROUTE, IndianRoute.MUMBAI.id)
    return IndianRoute.entries.firstOrNull { it.id == id } ?: IndianRoute.MUMBAI
  }

  fun setSelectedRoute(route: IndianRoute) {
    prefs.edit().putString(KEY_SELECTED_ROUTE, route.id).apply()
  }

  fun getLanguage(): AppLanguage {
    val raw = prefs.getString(KEY_LANG, AppLanguage.HI.name)
    return if (raw == AppLanguage.EN.name) AppLanguage.EN else AppLanguage.HI
  }

  fun setLanguage(language: AppLanguage) {
    prefs.edit().putString(KEY_LANG, language.name).apply()
  }

  fun isMuted(): Boolean = prefs.getBoolean(KEY_MUTED, false)

  fun setMuted(muted: Boolean) {
    prefs.edit().putBoolean(KEY_MUTED, muted).apply()
  }

  companion object {
    private const val KEY_COINS = "coins"
    private const val KEY_BEST_SCORE = "best_score"
    private const val KEY_BEST_DISTANCE = "best_distance"
    private const val KEY_UNLOCKED_BIKES = "unlocked_bikes"
    private const val KEY_SELECTED_BIKE = "selected_bike"
    private const val KEY_SELECTED_ROUTE = "selected_route"
    private const val KEY_LANG = "language"
    private const val KEY_MUTED = "muted"
  }
}
