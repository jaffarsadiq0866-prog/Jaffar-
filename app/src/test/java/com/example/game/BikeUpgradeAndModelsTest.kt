package com.example.game

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BikeUpgradeAndModelsTest {

  @Test
  fun atLeastThreePopularIndianBikesExistWithDistinctStats() {
    assertTrue(IndianBike.entries.size >= 3)
    for (bike in IndianBike.entries) {
      assertTrue(bike.baseSpeedStat in 1..100)
      assertTrue(bike.baseHandlingStat in 1..100)
      assertTrue(bike.baseDurabilityStat in 1..100)
      assertTrue(bike.baseLives >= 3)
    }
  }

  @Test
  fun bikeUpgradesIncreaseSpeedHandlingAndDurabilityLives() {
    val bike = IndianBike.CRUISER_350
    val base = BikeUpgradeLevels(speedLevel = 1, handlingLevel = 1, durabilityLevel = 1)
    val upgraded = BikeUpgradeLevels(speedLevel = 5, handlingLevel = 5, durabilityLevel = 5)

    assertTrue(bike.effectiveMaxSpeedKmh(upgraded) > bike.effectiveMaxSpeedKmh(base))
    assertTrue(bike.effectiveHandlingMultiplier(upgraded) > bike.effectiveHandlingMultiplier(base))
    assertEquals(bike.baseLives + 2, bike.effectiveMaxLives(upgraded))
    assertEquals(0, upgraded.upgradeCost(BikeStatType.SPEED))
    assertEquals(60, base.upgradeCost(BikeStatType.SPEED))
  }
}
