package com.example.game

import android.graphics.BitmapFactory
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.TwoWheeler
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.ui.theme.AsphaltBg
import com.example.ui.theme.AsphaltSurface
import com.example.ui.theme.AsphaltSurfaceAlt
import com.example.ui.theme.DangerCrimson
import com.example.ui.theme.HairlineBorder
import com.example.ui.theme.IndiaEmerald
import com.example.ui.theme.MarigoldGold
import com.example.ui.theme.NitroCyan
import com.example.ui.theme.SaffronPrimary
import com.example.ui.theme.TextMuted
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlin.math.abs
import kotlin.math.sin
import kotlin.random.Random

private enum class MenuTab {
  ROUTES,
  GARAGE,
}

@Composable
fun BharatRideGame() {
  val context = LocalContext.current
  val persistence = remember { GamePersistence(context) }
  val soundEngine = remember { SoundEngine() }

  var gameState by remember { mutableStateOf(GameState.TITLE_MENU) }
  var language by remember { mutableStateOf(persistence.getLanguage()) }
  var isMuted by remember {
    mutableStateOf(persistence.isMuted().also { soundEngine.isMuted = it })
  }

  var coins by remember { mutableIntStateOf(persistence.getCoins()) }
  var bestScore by remember { mutableIntStateOf(persistence.getBestScore()) }
  var bestDistanceMeters by remember { mutableIntStateOf(persistence.getBestDistanceMeters()) }
  var unlockedBikes by remember { mutableStateOf(persistence.getUnlockedBikes()) }
  var bikeUpgrades by remember { mutableStateOf(persistence.getAllBikeUpgrades()) }
  var selectedBike by remember { mutableStateOf(persistence.getSelectedBike()) }
  var selectedRoute by remember { mutableStateOf(persistence.getSelectedRoute()) }
  var activeMenuTab by remember { mutableStateOf(MenuTab.ROUTES) }

  // Active Run State
  var score by remember { mutableIntStateOf(0) }
  var distanceMeters by remember { mutableFloatStateOf(0f) }
  var runCoins by remember { mutableIntStateOf(0) }
  var nearMisses by remember { mutableIntStateOf(0) }
  var lives by remember { mutableIntStateOf(3) }
  var maxLives by remember { mutableIntStateOf(3) }
  var nitroCharge by remember { mutableFloatStateOf(100f) }
  var speedKmh by remember { mutableFloatStateOf(72f) }
  var topSpeedKmh by remember { mutableIntStateOf(72) }
  var playerLane by remember { mutableFloatStateOf(-0.32f) }
  var playerLeanDeg by remember { mutableFloatStateOf(0f) }
  var roadScroll by remember { mutableFloatStateOf(0f) }
  var roadCurve by remember { mutableFloatStateOf(0f) }
  var invulnTimer by remember { mutableFloatStateOf(0f) }
  var hornCooldown by remember { mutableFloatStateOf(0f) }
  var hornWaveProgress by remember { mutableFloatStateOf(0f) }
  var animTime by remember { mutableFloatStateOf(0f) }

  // Touch inputs
  var steerLeftHeld by remember { mutableStateOf(false) }
  var steerRightHeld by remember { mutableStateOf(false) }
  var nitroHeld by remember { mutableStateOf(false) }
  var dragSteerImpulse by remember { mutableFloatStateOf(0f) }

  val obstacles = remember { mutableStateListOf<ActiveObstacle>() }
  val pickups = remember { mutableStateListOf<ActivePickup>() }
  val callouts = remember { mutableStateListOf<FloatingCallout>() }
  var nextEntityId by remember { mutableLongStateOf(1L) }
  var spawnObstacleTimer by remember { mutableFloatStateOf(0.8f) }
  var spawnPickupTimer by remember { mutableFloatStateOf(1.1f) }
  var runSummary by remember { mutableStateOf<RunSummary?>(null) }

  // Decode selected route backdrop bitmap cleanly
  val backdropBitmap: ImageBitmap? =
    remember(selectedRoute) {
      try {
        BitmapFactory.decodeResource(context.resources, selectedRoute.drawableRes)?.asImageBitmap()
      } catch (_: Throwable) {
        null
      }
    }

  fun startNewRun() {
    val upgrades = bikeUpgrades[selectedBike.id] ?: BikeUpgradeLevels()
    val startLives = selectedBike.effectiveMaxLives(upgrades)
    obstacles.clear()
    pickups.clear()
    callouts.clear()
    score = 0
    distanceMeters = 0f
    runCoins = 0
    nearMisses = 0
    maxLives = startLives
    lives = startLives
    nitroCharge = 100f
    speedKmh = selectedRoute.startSpeedKmh
    topSpeedKmh = speedKmh.toInt()
    playerLane = -0.32f
    playerLeanDeg = 0f
    roadScroll = 0f
    roadCurve = 0f
    invulnTimer = 0f
    hornCooldown = 0f
    hornWaveProgress = 0f
    spawnObstacleTimer = 0.7f
    spawnPickupTimer = 0.9f
    steerLeftHeld = false
    steerRightHeld = false
    nitroHeld = false
    dragSteerImpulse = 0f
    runSummary = null
    gameState = GameState.PLAYING
  }

  fun triggerHorn() {
    if (gameState != GameState.PLAYING || hornCooldown > 0f) return
    hornCooldown = 1.4f
    hornWaveProgress = 0.02f
    soundEngine.playHorn()

    // Nudge horn-sensitive vehicles (auto rickshaws, scooters, cows) one lane aside!
    val laneChoices = listOf(-0.95f, -0.32f, 0.32f, 0.95f)
    for (obs in obstacles) {
      if (obs.type.canBeHonkedAside && !obs.honked && obs.z in 0.22f..0.88f) {
        if (abs(obs.lanePos - playerLane) < 0.72f) {
          obs.honked = true
          val shiftDir = if (obs.lanePos >= playerLane) 1 else -1
          val currentIdx = laneChoices.indices.minByOrNull { abs(laneChoices[it] - obs.lanePos) } ?: 1
          val nextIdx = (currentIdx + shiftDir).coerceIn(0, laneChoices.lastIndex)
          obs.targetLanePos = laneChoices[nextIdx]
        }
      }
    }
    callouts.add(
      FloatingCallout(
        id = nextEntityId++,
        text = if (language == AppLanguage.HI) "हॉर्न!" else "HONK!",
        colorHex = 0xFFFBBF24,
        xNorm = ((playerLane + 1.35f) / 2.7f).coerceIn(0.15f, 0.85f),
        yNorm = 0.68f,
      )
    )
  }

  fun finishRun() {
    val finalDist = distanceMeters.toInt()
    val totalScore = score
    val isNew = persistence.updateBestScore(totalScore)
    persistence.updateBestDistanceMeters(finalDist)
    coins = persistence.addCoins(runCoins)
    bestScore = persistence.getBestScore()
    bestDistanceMeters = persistence.getBestDistanceMeters()
    runSummary =
      RunSummary(
        score = totalScore,
        distanceMeters = finalDist,
        coinsEarned = runCoins,
        nearMisses = nearMisses,
        topSpeedKmh = topSpeedKmh,
        isNewBest = isNew,
      )
    gameState = GameState.GAME_OVER
  }

  // 60FPS Game Loop during PLAYING
  LaunchedEffect(gameState, selectedBike, selectedRoute) {
    if (gameState != GameState.PLAYING) return@LaunchedEffect
    val upgrades = bikeUpgrades[selectedBike.id] ?: BikeUpgradeLevels()
    val maxBikeSpeed = selectedBike.effectiveMaxSpeedKmh(upgrades)
    val bikeHandling = selectedBike.effectiveHandlingMultiplier(upgrades)
    val durabilityRecoveryBoost = 1f + (upgrades.durabilityLevel - 1) * 0.10f

    var lastFrameNanos = withFrameNanos { it }
    while (gameState == GameState.PLAYING) {
      val nowNanos = withFrameNanos { it }
      val dt = ((nowNanos - lastFrameNanos) / 1_000_000_000f).coerceIn(0.001f, 0.05f)
      lastFrameNanos = nowNanos
      animTime += dt

      // Nitro & Acceleration
      val nitroActive = nitroHeld && nitroCharge > 2f
      if (nitroActive) {
        nitroCharge = (nitroCharge - 26f * dt).coerceAtLeast(0f)
      } else {
        nitroCharge = (nitroCharge + 5.5f * dt).coerceAtMost(100f)
      }

      val targetSpeed =
        if (nitroActive) {
          maxBikeSpeed * selectedBike.nitroPower
        } else {
          // Gradually ramps with distance toward bike's max speed
          val progression = (distanceMeters / 3500f).coerceIn(0f, 1f)
          (selectedRoute.startSpeedKmh + (maxBikeSpeed - selectedRoute.startSpeedKmh) * (0.45f + 0.55f * progression))
        }

      val accelRate = if (nitroActive) 120f else 38f * durabilityRecoveryBoost
      speedKmh =
        if (speedKmh < targetSpeed) {
          (speedKmh + accelRate * dt).coerceAtMost(targetSpeed)
        } else {
          (speedKmh - 55f * dt).coerceAtLeast(targetSpeed)
        }
      if (speedKmh.toInt() > topSpeedKmh) topSpeedKmh = speedKmh.toInt()

      // Distance & Score progression
      val metersPerSec = (speedKmh / 3.6f) * 1.15f
      val dMeters = metersPerSec * dt
      distanceMeters += dMeters
      val scoreMultiplier = if (nitroActive) 1.5f else 1f
      score += (dMeters * 1.2f * scoreMultiplier).toInt()
      roadScroll += (speedKmh / 90f) * dt * 2.2f

      // Gentle winding highway curve
      roadCurve = sin(distanceMeters * 0.0045f) * 0.65f

      // Steering
      val steerDir =
        (if (steerRightHeld) 1f else 0f) - (if (steerLeftHeld) 1f else 0f) + dragSteerImpulse
      dragSteerImpulse *= 0.65f
      val steerStep = steerDir.coerceIn(-1.5f, 1.5f) * 1.85f * bikeHandling * dt
      playerLane = (playerLane + steerStep).coerceIn(-1.18f, 1.18f)
      val targetLean = steerDir.coerceIn(-1f, 1f) * 18f
      playerLeanDeg += (targetLean - playerLeanDeg) * (10f * dt).coerceIn(0f, 1f)

      if (invulnTimer > 0f) invulnTimer = (invulnTimer - dt).coerceAtLeast(0f)
      if (hornCooldown > 0f) hornCooldown = (hornCooldown - dt).coerceAtLeast(0f)
      if (hornWaveProgress > 0f) {
        hornWaveProgress += dt * 2.2f
        if (hornWaveProgress >= 1f) hornWaveProgress = 0f
      }

      // Spawn Traffic & Indian Road Obstacles
      spawnObstacleTimer -= dt
      if (spawnObstacleTimer <= 0f) {
        val difficultyFactor = (1f + distanceMeters / 2600f).coerceAtMost(1.85f)
        spawnObstacleTimer =
          (0.95f / (selectedRoute.baseTrafficRate * difficultyFactor)).coerceIn(0.38f, 1.15f) +
            Random.nextFloat() * 0.35f

        val laneChoices = listOf(-0.95f, -0.32f, 0.32f, 0.95f)
        val lane = laneChoices.random()
        // Avoid spawning directly on top of another horizon obstacle
        val occupiedNearHorizon = obstacles.any { it.z < 0.20f && abs(it.lanePos - lane) < 0.50f }
        if (!occupiedNearHorizon) {
          val roll = Random.nextFloat()
          val type =
            when {
              roll < 0.30f -> ObstacleType.AUTO_RICKSHAW
              roll < 0.52f -> ObstacleType.TATA_TRUCK
              roll < 0.70f -> ObstacleType.SCOOTER
              roll < 0.84f -> ObstacleType.CITY_BUS
              roll < 0.93f -> ObstacleType.BARRICADE
              else -> ObstacleType.ROAD_COW
            }
          obstacles.add(
            ActiveObstacle(
              id = nextEntityId++,
              type = type,
              lanePos = lane,
              targetLanePos = lane,
              z = 0.03f,
              colorVariant = Random.nextInt(4),
            )
          )
        }
      }

      // Spawn Coins, Cutting Chai & Nitro Canisters
      spawnPickupTimer -= dt
      if (spawnPickupTimer <= 0f) {
        spawnPickupTimer = 0.65f + Random.nextFloat() * 0.75f
        val laneChoices = listOf(-0.95f, -0.32f, 0.32f, 0.95f)
        val lane = laneChoices.random()
        val roll = Random.nextFloat()
        val type =
          when {
            roll < 0.74f -> PickupType.COIN
            roll < 0.88f -> PickupType.CHAI
            else -> PickupType.NITRO
          }
        pickups.add(ActivePickup(id = nextEntityId++, type = type, lanePos = lane, z = 0.03f))
      }

      // Update Obstacles & Collisions
      val playerNormalizedSpeed = speedKmh / 110f
      val obstacleIter = obstacles.listIterator()
      while (obstacleIter.hasNext()) {
        val obs = obstacleIter.next()
        val approachSpeed = (playerNormalizedSpeed - obs.type.relativeSpeed).coerceAtLeast(0.22f)
        obs.z += approachSpeed * dt * 0.78f
        // Smooth lane shift when honked aside
        obs.lanePos += (obs.targetLanePos - obs.lanePos) * (5.5f * dt).coerceIn(0f, 1f)

        // Collision window near player plane z in 0.85..0.98
        val hitHalfWidth = obs.type.laneWidthFraction * 0.44f + 0.14f
        val laneDiff = abs(obs.lanePos - playerLane)

        if (obs.z in 0.86f..0.97f && laneDiff < hitHalfWidth) {
          if (invulnTimer <= 0f) {
            lives -= 1
            invulnTimer = 1.6f
            speedKmh = (speedKmh * 0.52f).coerceAtLeast(45f)
            soundEngine.playCrash()
            obstacleIter.remove()
            callouts.add(
              FloatingCallout(
                id = nextEntityId++,
                text = if (language == AppLanguage.HI) "टक्कर! -1 लाइफ" else "CRASH! -1 LIFE",
                colorHex = 0xFFEF4444,
                xNorm = ((playerLane + 1.35f) / 2.7f).coerceIn(0.2f, 0.8f),
                yNorm = 0.64f,
              )
            )
            if (lives <= 0) {
              finishRun()
              return@LaunchedEffect
            }
            continue
          }
        } else if (!obs.nearMissAwarded && obs.z > 0.96f && laneDiff < hitHalfWidth + 0.34f) {
          obs.nearMissAwarded = true
          nearMisses += 1
          score += 50
          runCoins += 5
          soundEngine.playNearMiss()
          callouts.add(
            FloatingCallout(
              id = nextEntityId++,
              text = if (language == AppLanguage.HI) "बाल-बाल बचे! +50" else "NEAR MISS! +50",
              colorHex = 0xFF38BDF8,
              xNorm = ((playerLane + 1.35f) / 2.7f).coerceIn(0.2f, 0.8f),
              yNorm = 0.66f,
            )
          )
        }

        if (obs.z > 1.15f) {
          obstacleIter.remove()
        }
      }

      // Update Pickups
      val pickupIter = pickups.listIterator()
      while (pickupIter.hasNext()) {
        val p = pickupIter.next()
        p.z += playerNormalizedSpeed * dt * 0.78f
        if (!p.collected && p.z in 0.84f..0.99f && abs(p.lanePos - playerLane) < 0.38f) {
          p.collected = true
          when (p.type) {
            PickupType.COIN -> {
              val coinBonus = if (selectedBike == IndianBike.COMMUTER_110) 10 else 5
              runCoins += coinBonus
              score += 20
              soundEngine.playCoin()
              callouts.add(
                FloatingCallout(
                  id = nextEntityId++,
                  text = "+₹$coinBonus",
                  colorHex = 0xFFFBBF24,
                  xNorm = ((playerLane + 1.35f) / 2.7f).coerceIn(0.2f, 0.8f),
                  yNorm = 0.68f,
                )
              )
            }
            PickupType.CHAI -> {
              score += 40
              nitroCharge = (nitroCharge + 28f).coerceAtMost(100f)
              if (lives < maxLives) lives += 1
              soundEngine.playBoost()
              callouts.add(
                FloatingCallout(
                  id = nextEntityId++,
                  text = if (language == AppLanguage.HI) "कटिंग चाय बूस्ट!" else "CHAI BOOST!",
                  colorHex = 0xFF10B981,
                  xNorm = ((playerLane + 1.35f) / 2.7f).coerceIn(0.2f, 0.8f),
                  yNorm = 0.64f,
                )
              )
            }
            PickupType.NITRO -> {
              score += 35
              nitroCharge = (nitroCharge + 45f).coerceAtMost(100f)
              soundEngine.playBoost()
              callouts.add(
                FloatingCallout(
                  id = nextEntityId++,
                  text = if (language == AppLanguage.HI) "नाइट्रो फुल!" else "NITRO +45%",
                  colorHex = 0xFF38BDF8,
                  xNorm = ((playerLane + 1.35f) / 2.7f).coerceIn(0.2f, 0.8f),
                  yNorm = 0.64f,
                )
              )
            }
          }
          pickupIter.remove()
          continue
        }
        if (p.z > 1.12f) pickupIter.remove()
      }

      // Fade floating callouts
      val calloutIter = callouts.listIterator()
      while (calloutIter.hasNext()) {
        val c = calloutIter.next()
        c.yNorm -= 0.14f * dt
        c.alpha -= 0.85f * dt
        if (c.alpha <= 0f) calloutIter.remove()
      }
    }
  }

  Surface(modifier = Modifier.fillMaxSize(), color = AsphaltBg) {
    when (gameState) {
      GameState.TITLE_MENU -> {
        TitleAndGarageScreen(
          language = language,
          isMuted = isMuted,
          coins = coins,
          bestScore = bestScore,
          bestDistanceMeters = bestDistanceMeters,
          selectedRoute = selectedRoute,
          selectedBike = selectedBike,
          unlockedBikes = unlockedBikes,
          bikeUpgrades = bikeUpgrades,
          activeMenuTab = activeMenuTab,
          onSelectMenuTab = { activeMenuTab = it },
          onToggleLanguage = {
            language = if (language == AppLanguage.HI) AppLanguage.EN else AppLanguage.HI
            persistence.setLanguage(language)
          },
          onToggleMute = {
            isMuted = !isMuted
            soundEngine.isMuted = isMuted
            persistence.setMuted(isMuted)
          },
          onSelectRoute = { route ->
            selectedRoute = route
            persistence.setSelectedRoute(route)
          },
          onSelectOrUnlockBike = { bike ->
            if (unlockedBikes.contains(bike.id)) {
              selectedBike = bike
              persistence.setSelectedBike(bike)
            } else if (persistence.spendCoins(bike.priceCoins)) {
              persistence.unlockBike(bike.id)
              unlockedBikes = persistence.getUnlockedBikes()
              coins = persistence.getCoins()
              selectedBike = bike
              persistence.setSelectedBike(bike)
              soundEngine.playBoost()
            }
          },
          onUpgradeBikeStat = { bike, stat ->
            val currentLevels = bikeUpgrades[bike.id] ?: BikeUpgradeLevels()
            val cost = currentLevels.upgradeCost(stat)
            if (cost > 0 && persistence.spendCoins(cost)) {
              persistence.upgradeBikeStat(bike.id, stat)
              bikeUpgrades = persistence.getAllBikeUpgrades()
              coins = persistence.getCoins()
              soundEngine.playCoin()
            }
          },
          onStartRide = { startNewRun() },
        )
      }
      GameState.PLAYING,
      GameState.PAUSED,
      GameState.GAME_OVER -> {
        Box(modifier = Modifier.fillMaxSize()) {
          // 1. Live 2.5D Indian Highway Canvas
          Canvas(
            modifier =
              Modifier.fillMaxSize().pointerInput(gameState) {
                if (gameState == GameState.PLAYING) {
                  detectHorizontalDragGestures { _, dragAmount ->
                    dragSteerImpulse = (dragAmount / 18f).coerceIn(-1.4f, 1.4f)
                  }
                }
              }
          ) {
            RoadCanvasRenderer.renderScene(
              scope = this,
              route = selectedRoute,
              bike = selectedBike,
              backdrop = backdropBitmap,
              roadScroll = roadScroll,
              roadCurve = roadCurve,
              playerLane = playerLane,
              playerLeanDeg = playerLeanDeg,
              speedKmh = speedKmh,
              isNitroActive = nitroHeld && nitroCharge > 2f,
              invulnTimer = invulnTimer,
              hornWaveProgress = hornWaveProgress,
              animTime = animTime,
              obstacles = obstacles,
              pickups = pickups,
            )
          }

          // Floating near-miss / coin callouts positioned proportionally
          BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val boxW = maxWidth
            val boxH = maxHeight
            callouts.forEach { callout ->
              Text(
                text = callout.text,
                color = Color(callout.colorHex).copy(alpha = callout.alpha.coerceIn(0f, 1f)),
                fontWeight = FontWeight.ExtraBold,
                fontSize = 15.sp,
                fontFamily = FontFamily.Monospace,
                modifier =
                  Modifier.offset(
                    x = boxW * callout.xNorm - 42.dp,
                    y = boxH * callout.yNorm,
                  ),
              )
            }
          }

          // 2. Unobtrusive Top HUD
          TopGameplayHud(
            language = language,
            route = selectedRoute,
            score = score,
            distanceMeters = distanceMeters.toInt(),
            runCoins = runCoins,
            speedKmh = speedKmh.toInt(),
            lives = lives,
            maxLives = maxLives,
            nitroCharge = nitroCharge,
            onPause = { if (gameState == GameState.PLAYING) gameState = GameState.PAUSED },
          )

          // 3. Ergonomic Bottom Thumb Controls (Play state only)
          if (gameState == GameState.PLAYING) {
            BottomThumbControls(
              language = language,
              hornCooldown = hornCooldown,
              nitroCharge = nitroCharge,
              onLeftHoldChanged = { steerLeftHeld = it },
              onRightHoldChanged = { steerRightHeld = it },
              onHorn = { triggerHorn() },
              onNitroHoldChanged = { nitroHeld = it },
            )
          }

          // 4. Pause Overlay
          if (gameState == GameState.PAUSED) {
            PauseOverlay(
              language = language,
              onResume = { gameState = GameState.PLAYING },
              onRestart = { startNewRun() },
              onExitToMenu = { gameState = GameState.TITLE_MENU },
            )
          }

          // 5. Game Over Summary Modal
          if (gameState == GameState.GAME_OVER && runSummary != null) {
            GameOverOverlay(
              language = language,
              route = selectedRoute,
              bike = selectedBike,
              summary = runSummary!!,
              onPlayAgain = { startNewRun() },
              onGarageMenu = { gameState = GameState.TITLE_MENU },
            )
          }
        }
      }
    }
  }
}

@Composable
private fun TitleAndGarageScreen(
  language: AppLanguage,
  isMuted: Boolean,
  coins: Int,
  bestScore: Int,
  bestDistanceMeters: Int,
  selectedRoute: IndianRoute,
  selectedBike: IndianBike,
  unlockedBikes: Set<String>,
  bikeUpgrades: Map<String, BikeUpgradeLevels>,
  activeMenuTab: MenuTab,
  onSelectMenuTab: (MenuTab) -> Unit,
  onToggleLanguage: () -> Unit,
  onToggleMute: () -> Unit,
  onSelectRoute: (IndianRoute) -> Unit,
  onSelectOrUnlockBike: (IndianBike) -> Unit,
  onUpgradeBikeStat: (IndianBike, BikeStatType) -> Unit,
  onStartRide: () -> Unit,
) {
  val hi = language == AppLanguage.HI

  Column(modifier = Modifier.fillMaxSize().background(AsphaltBg).safeDrawingPadding()) {
    // Top Header Bar (Clean single-row structure)
    Row(
      modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Text(
        text = if (hi) "भारत राइड" else "Bharat Ride",
        color = TextPrimary,
        fontSize = 22.sp,
        fontWeight = FontWeight.ExtraBold,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )

      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        // Tabular unboxed ₹ coin balance
        Text(
          text = "₹ $coins",
          color = MarigoldGold,
          fontSize = 15.sp,
          fontWeight = FontWeight.Bold,
          fontFamily = FontFamily.Monospace,
        )

        OutlinedButton(
          onClick = onToggleLanguage,
          contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
          border = BorderStroke(1.dp, HairlineBorder),
          shape = RoundedCornerShape(8.dp),
          modifier = Modifier.height(34.dp),
        ) {
          Text(
            text = if (hi) "EN" else "हिं",
            color = TextPrimary,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
          )
        }

        IconButton(onClick = onToggleMute, modifier = Modifier.size(34.dp)) {
          Icon(
            imageVector =
              if (isMuted) Icons.AutoMirrored.Filled.VolumeOff
              else Icons.AutoMirrored.Filled.VolumeUp,
            contentDescription = if (isMuted) "Unmute" else "Mute",
            tint = TextSecondary,
          )
        }
      }
    }

    // Quiet unboxed record summary row
    Row(
      modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Text(
        text =
          if (hi) "सर्वश्रेष्ठ: $bestScore · ${(bestDistanceMeters / 1000f).let { "%.1f".format(it) }} km"
          else "Best: $bestScore · ${(bestDistanceMeters / 1000f).let { "%.1f".format(it) }} km",
        color = TextSecondary,
        fontSize = 12.sp,
        fontFamily = FontFamily.Monospace,
      )
      Text(text = "·", color = TextMuted, fontSize = 12.sp)
      Text(
        text = if (hi) selectedBike.nameHi else selectedBike.nameEn,
        color = SaffronPrimary,
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
    }

    Spacer(modifier = Modifier.height(12.dp))

    // Segmented Mode Switcher: Routes vs Garage & Upgrades
    Row(
      modifier =
        Modifier.fillMaxWidth()
          .padding(horizontal = 16.dp)
          .clip(RoundedCornerShape(10.dp))
          .background(AsphaltSurface)
          .padding(4.dp),
      horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
      MenuTabButton(
        label = if (hi) "भारतीय मार्ग (Routes)" else "Indian Routes",
        selected = activeMenuTab == MenuTab.ROUTES,
        onClick = { onSelectMenuTab(MenuTab.ROUTES) },
        modifier = Modifier.weight(1f),
      )
      MenuTabButton(
        label = if (hi) "बाइक गैराज व अपग्रेड" else "Bike Garage & Upgrades",
        selected = activeMenuTab == MenuTab.GARAGE,
        onClick = { onSelectMenuTab(MenuTab.GARAGE) },
        modifier = Modifier.weight(1f),
      )
    }

    Spacer(modifier = Modifier.height(10.dp))

    // Scrollable Routes or Garage list
    LazyColumn(
      modifier = Modifier.weight(1f).fillMaxWidth(),
      contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (activeMenuTab == MenuTab.ROUTES) {
        items(IndianRoute.entries) { route ->
          val isSelected = route == selectedRoute
          RouteCard(
            route = route,
            hi = hi,
            isSelected = isSelected,
            onClick = { onSelectRoute(route) },
          )
        }
      } else {
        items(IndianBike.entries) { bike ->
          val isUnlocked = unlockedBikes.contains(bike.id)
          val isSelected = bike == selectedBike
          val upgrades = bikeUpgrades[bike.id] ?: BikeUpgradeLevels()
          BikeGarageCard(
            bike = bike,
            upgrades = upgrades,
            coins = coins,
            hi = hi,
            isUnlocked = isUnlocked,
            isSelected = isSelected,
            onSelectOrUnlock = { onSelectOrUnlockBike(bike) },
            onUpgradeStat = { stat -> onUpgradeBikeStat(bike, stat) },
          )
        }
      }
    }

    // Bottom Launch Strip
    HorizontalDivider(color = HairlineBorder, thickness = 1.dp)
    Column(
      modifier = Modifier.fillMaxWidth().background(AsphaltSurface).padding(16.dp),
      verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      Text(
        text =
          if (hi) "नियंत्रण: स्वाइप या ◄ ► से मोड़ें · हॉर्न से ऑटो हटाएँ · नाइट्रो से रफ़्तार बढ़ाएँ"
          else "Controls: Swipe or hold ◄ ► to steer · Horn clears autos · Hold Nitro to boost",
        color = TextSecondary,
        fontSize = 12.sp,
        maxLines = 2,
      )
      Button(
        onClick = onStartRide,
        colors = ButtonDefaults.buttonColors(containerColor = SaffronPrimary, contentColor = AsphaltBg),
        shape = RoundedCornerShape(10.dp),
        modifier = Modifier.fillMaxWidth().height(50.dp),
      ) {
        Icon(imageVector = Icons.Default.PlayArrow, contentDescription = null)
        Spacer(modifier = Modifier.width(8.dp))
        Text(
          text =
            if (hi) "${selectedRoute.nameHi} पर राइड शुरू करें"
            else "Start Ride on ${selectedRoute.nameEn}",
          fontWeight = FontWeight.ExtraBold,
          fontSize = 15.sp,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
      }
    }
  }
}

@Composable
private fun MenuTabButton(
  label: String,
  selected: Boolean,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  Surface(
    onClick = onClick,
    modifier = modifier.height(40.dp),
    shape = RoundedCornerShape(8.dp),
    color = if (selected) AsphaltSurfaceAlt else Color.Transparent,
    border = if (selected) BorderStroke(1.dp, HairlineBorder) else null,
  ) {
    Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 8.dp)) {
      Text(
        text = label,
        color = if (selected) TextPrimary else TextSecondary,
        fontSize = 13.sp,
        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
    }
  }
}

@Composable
private fun RouteCard(
  route: IndianRoute,
  hi: Boolean,
  isSelected: Boolean,
  onClick: () -> Unit,
) {
  Surface(
    onClick = onClick,
    shape = RoundedCornerShape(12.dp),
    color = AsphaltSurface,
    border = BorderStroke(if (isSelected) 1.5.dp else 1.dp, if (isSelected) SaffronPrimary else HairlineBorder),
    modifier = Modifier.fillMaxWidth(),
  ) {
    Column {
      Box(modifier = Modifier.fillMaxWidth().height(132.dp)) {
        Image(
          painter = painterResource(id = route.drawableRes),
          contentDescription = if (hi) route.nameHi else route.nameEn,
          contentScale = ContentScale.Crop,
          modifier = Modifier.fillMaxSize(),
        )
        // Contrast scrim at bottom
        Box(
          modifier =
            Modifier.fillMaxSize()
              .background(
                Brush.verticalGradient(
                  colors = listOf(Color.Transparent, AsphaltSurface.copy(alpha = 0.92f)),
                  startY = 90f,
                )
              )
        )
        Row(
          modifier = Modifier.align(Alignment.BottomStart).fillMaxWidth().padding(12.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.Bottom,
        ) {
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = if (hi) route.nameHi else route.nameEn,
              color = TextPrimary,
              fontSize = 17.sp,
              fontWeight = FontWeight.Bold,
            )
            Text(
              text = if (hi) route.regionHi else route.regionEn,
              color = TextSecondary,
              fontSize = 12.sp,
            )
          }
          if (isSelected) {
            Icon(
              imageVector = Icons.Default.Check,
              contentDescription = "Selected",
              tint = SaffronPrimary,
              modifier = Modifier.size(22.dp),
            )
          }
        }
      }
    }
  }
}

@Composable
private fun BikeGarageCard(
  bike: IndianBike,
  upgrades: BikeUpgradeLevels,
  coins: Int,
  hi: Boolean,
  isUnlocked: Boolean,
  isSelected: Boolean,
  onSelectOrUnlock: () -> Unit,
  onUpgradeStat: (BikeStatType) -> Unit,
) {
  val speedStat = bike.effectiveSpeedStat(upgrades)
  val handlingStat = bike.effectiveHandlingStat(upgrades)
  val durabilityStat = bike.effectiveDurabilityStat(upgrades)
  val maxLives = bike.effectiveMaxLives(upgrades)

  Surface(
    shape = RoundedCornerShape(12.dp),
    color = AsphaltSurface,
    border = BorderStroke(if (isSelected) 1.5.dp else 1.dp, if (isSelected) SaffronPrimary else HairlineBorder),
    modifier = Modifier.fillMaxWidth(),
  ) {
    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
      // Header Row: Bike Icon + Title + Select/Unlock Action
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
      ) {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(12.dp),
          modifier = Modifier.weight(1f),
        ) {
          Box(
            modifier =
              Modifier.size(44.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(Color(bike.primaryHex).copy(alpha = 0.22f)),
            contentAlignment = Alignment.Center,
          ) {
            Icon(
              imageVector = Icons.Default.TwoWheeler,
              contentDescription = null,
              tint = Color(bike.accentHex),
              modifier = Modifier.size(26.dp),
            )
          }

          Column {
            Text(
              text = if (hi) bike.nameHi else bike.nameEn,
              color = TextPrimary,
              fontSize = 16.sp,
              fontWeight = FontWeight.Bold,
              maxLines = 1,
              overflow = TextOverflow.Ellipsis,
            )
            Text(
              text =
                (if (hi) bike.classHi else bike.classEn) +
                  " · " +
                  (if (hi) "$maxLives लाइफ" else "$maxLives Lives"),
              color = TextSecondary,
              fontSize = 12.sp,
            )
          }
        }

        Spacer(modifier = Modifier.width(8.dp))

        if (isUnlocked) {
          Button(
            onClick = onSelectOrUnlock,
            colors =
              ButtonDefaults.buttonColors(
                containerColor = if (isSelected) IndiaEmerald else AsphaltSurfaceAlt,
                contentColor = if (isSelected) AsphaltBg else TextPrimary,
              ),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.height(36.dp),
          ) {
            Text(
              text =
                if (isSelected) (if (hi) "चयनित" else "Active")
                else (if (hi) "चुनें" else "Select"),
              fontSize = 12.sp,
              fontWeight = FontWeight.Bold,
            )
          }
        } else {
          val canAfford = coins >= bike.priceCoins
          Button(
            onClick = onSelectOrUnlock,
            enabled = canAfford,
            colors =
              ButtonDefaults.buttonColors(
                containerColor = SaffronPrimary,
                contentColor = AsphaltBg,
                disabledContainerColor = AsphaltSurfaceAlt,
                disabledContentColor = TextMuted,
              ),
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.height(36.dp),
          ) {
            Icon(imageVector = Icons.Default.Lock, contentDescription = null, modifier = Modifier.size(14.dp))
            Spacer(modifier = Modifier.width(4.dp))
            Text(
              text = "₹${bike.priceCoins}",
              fontSize = 12.sp,
              fontWeight = FontWeight.Bold,
              fontFamily = FontFamily.Monospace,
            )
          }
        }
      }

      HorizontalDivider(color = HairlineBorder, thickness = 1.dp)

      // 3 Stat Rows: Speed, Handling, Durability with Upgrade Buttons
      BikeStatUpgradeRow(
        label = if (hi) "गति (Speed)" else "Speed",
        statValue = speedStat,
        level = upgrades.speedLevel,
        upgradeCost = upgrades.upgradeCost(BikeStatType.SPEED),
        barColor = SaffronPrimary,
        canUpgrade = isUnlocked && coins >= upgrades.upgradeCost(BikeStatType.SPEED),
        isUnlocked = isUnlocked,
        hi = hi,
        onUpgrade = { onUpgradeStat(BikeStatType.SPEED) },
      )
      BikeStatUpgradeRow(
        label = if (hi) "नियंत्रण (Handling)" else "Handling",
        statValue = handlingStat,
        level = upgrades.handlingLevel,
        upgradeCost = upgrades.upgradeCost(BikeStatType.HANDLING),
        barColor = NitroCyan,
        canUpgrade = isUnlocked && coins >= upgrades.upgradeCost(BikeStatType.HANDLING),
        isUnlocked = isUnlocked,
        hi = hi,
        onUpgrade = { onUpgradeStat(BikeStatType.HANDLING) },
      )
      BikeStatUpgradeRow(
        label = if (hi) "मज़बूती (Durability)" else "Durability",
        statValue = durabilityStat,
        level = upgrades.durabilityLevel,
        upgradeCost = upgrades.upgradeCost(BikeStatType.DURABILITY),
        barColor = IndiaEmerald,
        canUpgrade = isUnlocked && coins >= upgrades.upgradeCost(BikeStatType.DURABILITY),
        isUnlocked = isUnlocked,
        hi = hi,
        onUpgrade = { onUpgradeStat(BikeStatType.DURABILITY) },
      )
    }
  }
}

@Composable
private fun BikeStatUpgradeRow(
  label: String,
  statValue: Int,
  level: Int,
  upgradeCost: Int,
  barColor: Color,
  canUpgrade: Boolean,
  isUnlocked: Boolean,
  hi: Boolean,
  onUpgrade: () -> Unit,
) {
  Row(
    modifier = Modifier.fillMaxWidth(),
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
      Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(text = label, color = TextSecondary, fontSize = 12.sp)
        Text(
          text = "$statValue · Lv $level/${BikeUpgradeLevels.MAX_LEVEL}",
          color = TextPrimary,
          fontSize = 12.sp,
          fontFamily = FontFamily.Monospace,
          fontWeight = FontWeight.SemiBold,
        )
      }
      StatProgressBar(
        progress = (statValue / 100f).coerceIn(0f, 1f),
        barColor = barColor,
        trackColor = AsphaltSurfaceAlt,
        modifier = Modifier.fillMaxWidth().height(6.dp),
      )
    }

    if (isUnlocked) {
      val maxed = level >= BikeUpgradeLevels.MAX_LEVEL
      OutlinedButton(
        onClick = onUpgrade,
        enabled = !maxed && canUpgrade,
        border = BorderStroke(1.dp, if (!maxed && canUpgrade) barColor else HairlineBorder),
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 2.dp),
        shape = RoundedCornerShape(8.dp),
        modifier = Modifier.height(34.dp).width(92.dp),
      ) {
        if (maxed) {
          Text(
            text = if (hi) "पूर्ण" else "MAX",
            color = IndiaEmerald,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
          )
        } else {
          Icon(
            imageVector = Icons.Default.Build,
            contentDescription = null,
            tint = if (canUpgrade) barColor else TextMuted,
            modifier = Modifier.size(12.dp),
          )
          Spacer(modifier = Modifier.width(4.dp))
          Text(
            text = "₹$upgradeCost",
            color = if (canUpgrade) TextPrimary else TextMuted,
            fontSize = 11.sp,
            fontFamily = FontFamily.Monospace,
            fontWeight = FontWeight.Bold,
          )
        }
      }
    }
  }
}

@Composable
private fun TopGameplayHud(
  language: AppLanguage,
  route: IndianRoute,
  score: Int,
  distanceMeters: Int,
  runCoins: Int,
  speedKmh: Int,
  lives: Int,
  maxLives: Int,
  nitroCharge: Float,
  onPause: () -> Unit,
) {
  val hi = language == AppLanguage.HI
  Column(
    modifier =
      Modifier.fillMaxWidth()
        .background(
          Brush.verticalGradient(
            colors = listOf(AsphaltBg.copy(alpha = 0.86f), Color.Transparent)
          )
        )
        .safeDrawingPadding()
        .padding(horizontal = 14.dp, vertical = 10.dp),
    verticalArrangement = Arrangement.spacedBy(6.dp),
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Column {
        Text(
          text = if (hi) route.milestoneLabelHi else route.milestoneLabelEn,
          color = TextSecondary,
          fontSize = 11.sp,
          fontWeight = FontWeight.Medium,
        )
        Text(
          text = "$score · ${(distanceMeters / 1000f).let { "%.2f".format(it) }} km",
          color = TextPrimary,
          fontSize = 17.sp,
          fontWeight = FontWeight.ExtraBold,
          fontFamily = FontFamily.Monospace,
        )
      }

      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(horizontalAlignment = Alignment.End) {
          Text(
            text = "$speedKmh km/h",
            color = SaffronPrimary,
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace,
          )
          Text(
            text = "+₹$runCoins",
            color = MarigoldGold,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace,
          )
        }

        Surface(
          onClick = onPause,
          shape = RoundedCornerShape(8.dp),
          color = AsphaltSurface.copy(alpha = 0.85f),
          border = BorderStroke(1.dp, HairlineBorder),
          modifier = Modifier.size(40.dp),
        ) {
          Box(contentAlignment = Alignment.Center) {
            Icon(imageVector = Icons.Default.Pause, contentDescription = "Pause", tint = TextPrimary)
          }
        }
      }
    }

    // Compact Shield Hearts + Nitro Bar
    Row(
      modifier = Modifier.fillMaxWidth(),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
      ) {
        for (i in 0 until maxLives) {
          Icon(
            imageVector = Icons.Default.Favorite,
            contentDescription = null,
            tint = if (i < lives) DangerCrimson else TextMuted.copy(alpha = 0.35f),
            modifier = Modifier.size(16.dp),
          )
        }
        Text(
          text = "$lives/$maxLives",
          color = TextSecondary,
          fontSize = 11.sp,
          fontFamily = FontFamily.Monospace,
        )
      }

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.width(130.dp),
      ) {
        Text(
          text = "N2O",
          color = NitroCyan,
          fontSize = 11.sp,
          fontWeight = FontWeight.Bold,
          fontFamily = FontFamily.Monospace,
        )
        StatProgressBar(
          progress = (nitroCharge / 100f).coerceIn(0f, 1f),
          barColor = NitroCyan,
          trackColor = AsphaltSurfaceAlt.copy(alpha = 0.7f),
          modifier = Modifier.weight(1f).height(6.dp),
        )
      }
    }
  }
}

@Composable
private fun BottomThumbControls(
  language: AppLanguage,
  hornCooldown: Float,
  nitroCharge: Float,
  onLeftHoldChanged: (Boolean) -> Unit,
  onRightHoldChanged: (Boolean) -> Unit,
  onHorn: () -> Unit,
  onNitroHoldChanged: (Boolean) -> Unit,
) {
  val hi = language == AppLanguage.HI

  Box(modifier = Modifier.fillMaxSize().safeDrawingPadding().padding(horizontal = 16.dp, vertical = 18.dp)) {
    // Left Thumb Cluster: Steer Left & Right
    Row(
      modifier = Modifier.align(Alignment.BottomStart),
      horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      HoldableControlPad(
        onHoldChange = onLeftHoldChanged,
        backgroundColor = AsphaltSurface.copy(alpha = 0.80f),
        borderColor = HairlineBorder,
        modifier = Modifier.size(64.dp),
      ) {
        Icon(
          imageVector = Icons.AutoMirrored.Filled.KeyboardArrowLeft,
          contentDescription = "Steer Left",
          tint = TextPrimary,
          modifier = Modifier.size(34.dp),
        )
      }

      HoldableControlPad(
        onHoldChange = onRightHoldChanged,
        backgroundColor = AsphaltSurface.copy(alpha = 0.80f),
        borderColor = HairlineBorder,
        modifier = Modifier.size(64.dp),
      ) {
        Icon(
          imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
          contentDescription = "Steer Right",
          tint = TextPrimary,
          modifier = Modifier.size(34.dp),
        )
      }
    }

    // Right Thumb Cluster: Horn & Nitro
    Row(
      modifier = Modifier.align(Alignment.BottomEnd),
      horizontalArrangement = Arrangement.spacedBy(12.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      val hornReady = hornCooldown <= 0f
      Surface(
        onClick = onHorn,
        shape = CircleShape,
        color =
          if (hornReady) MarigoldGold.copy(alpha = 0.92f) else AsphaltSurface.copy(alpha = 0.75f),
        border = BorderStroke(1.5.dp, if (hornReady) MarigoldGold else HairlineBorder),
        modifier = Modifier.size(60.dp),
      ) {
        Column(
          modifier = Modifier.fillMaxSize(),
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.Center,
        ) {
          Icon(
            imageVector = Icons.Default.Campaign,
            contentDescription = "Horn",
            tint = if (hornReady) AsphaltBg else TextMuted,
            modifier = Modifier.size(22.dp),
          )
          Text(
            text = if (hi) "हॉर्न" else "HORN",
            color = if (hornReady) AsphaltBg else TextMuted,
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold,
          )
        }
      }

      val nitroAvailable = nitroCharge > 5f
      HoldableControlPad(
        onHoldChange = onNitroHoldChanged,
        backgroundColor =
          if (nitroAvailable) NitroCyan.copy(alpha = 0.90f) else AsphaltSurface.copy(alpha = 0.75f),
        borderColor = if (nitroAvailable) NitroCyan else HairlineBorder,
        isCircle = true,
        modifier = Modifier.size(66.dp),
      ) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.Center,
        ) {
          Icon(
            imageVector = Icons.Default.Bolt,
            contentDescription = "Nitro",
            tint = if (nitroAvailable) AsphaltBg else TextMuted,
            modifier = Modifier.size(24.dp),
          )
          Text(
            text = if (hi) "नाइट्रो" else "NITRO",
            color = if (nitroAvailable) AsphaltBg else TextMuted,
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold,
          )
        }
      }
    }
  }
}

@Composable
private fun HoldableControlPad(
  onHoldChange: (Boolean) -> Unit,
  backgroundColor: Color,
  borderColor: Color,
  modifier: Modifier = Modifier,
  isCircle: Boolean = false,
  content: @Composable () -> Unit,
) {
  Surface(
    shape = if (isCircle) CircleShape else RoundedCornerShape(14.dp),
    color = backgroundColor,
    border = BorderStroke(1.5.dp, borderColor),
    modifier =
      modifier.pointerInput(Unit) {
        awaitEachGesture {
          awaitFirstDown(requireUnconsumed = false)
          onHoldChange(true)
          waitForUpOrCancellation()
          onHoldChange(false)
        }
      },
  ) {
    Box(contentAlignment = Alignment.Center) { content() }
  }
}

@Composable
private fun PauseOverlay(
  language: AppLanguage,
  onResume: () -> Unit,
  onRestart: () -> Unit,
  onExitToMenu: () -> Unit,
) {
  val hi = language == AppLanguage.HI
  Box(
    modifier = Modifier.fillMaxSize().background(AsphaltBg.copy(alpha = 0.78f)),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      shape = RoundedCornerShape(16.dp),
      color = AsphaltSurface,
      border = BorderStroke(1.dp, HairlineBorder),
      modifier = Modifier.fillMaxWidth().padding(horizontal = 28.dp),
    ) {
      Column(
        modifier = Modifier.padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Text(
          text = if (hi) "खेल रुका हुआ है" else "Ride Paused",
          color = TextPrimary,
          fontSize = 22.sp,
          fontWeight = FontWeight.ExtraBold,
        )
        Button(
          onClick = onResume,
          colors = ButtonDefaults.buttonColors(containerColor = SaffronPrimary, contentColor = AsphaltBg),
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.fillMaxWidth().height(46.dp),
        ) {
          Text(text = if (hi) "राइड जारी रखें" else "Resume Ride", fontWeight = FontWeight.Bold)
        }
        OutlinedButton(
          onClick = onRestart,
          border = BorderStroke(1.dp, HairlineBorder),
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.fillMaxWidth().height(46.dp),
        ) {
          Text(text = if (hi) "फिर से शुरू करें" else "Restart Run", color = TextPrimary)
        }
        OutlinedButton(
          onClick = onExitToMenu,
          border = BorderStroke(1.dp, HairlineBorder),
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.fillMaxWidth().height(46.dp),
        ) {
          Text(text = if (hi) "गैराज व मुख्य मेनू" else "Garage & Routes", color = TextSecondary)
        }
      }
    }
  }
}

@Composable
private fun GameOverOverlay(
  language: AppLanguage,
  route: IndianRoute,
  bike: IndianBike,
  summary: RunSummary,
  onPlayAgain: () -> Unit,
  onGarageMenu: () -> Unit,
) {
  val hi = language == AppLanguage.HI
  Box(
    modifier = Modifier.fillMaxSize().background(AsphaltBg.copy(alpha = 0.84f)),
    contentAlignment = Alignment.Center,
  ) {
    Surface(
      shape = RoundedCornerShape(16.dp),
      color = AsphaltSurface,
      border = BorderStroke(1.dp, HairlineBorder),
      modifier = Modifier.fillMaxWidth().padding(horizontal = 24.dp),
    ) {
      Column(
        modifier = Modifier.padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
      ) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
          Text(
            text = if (hi) "राइड समाप्त" else "Ride Complete",
            color = TextPrimary,
            fontSize = 24.sp,
            fontWeight = FontWeight.ExtraBold,
          )
          Text(
            text =
              (if (hi) route.nameHi else route.nameEn) +
                " · " +
                (if (hi) bike.nameHi else bike.nameEn),
            color = TextSecondary,
            fontSize = 13.sp,
          )
          if (summary.isNewBest) {
            Text(
              text = if (hi) "नया उच्च स्कोर!" else "New High Score!",
              color = IndiaEmerald,
              fontSize = 13.sp,
              fontWeight = FontWeight.Bold,
            )
          }
        }

        HorizontalDivider(color = HairlineBorder, thickness = 1.dp)

        SummaryMetricRow(
          label = if (hi) "कुल स्कोर" else "Final Score",
          value = "${summary.score}",
          valueColor = TextPrimary,
        )
        SummaryMetricRow(
          label = if (hi) "तय दूरी" else "Distance",
          value = "${(summary.distanceMeters / 1000f).let { "%.2f".format(it) }} km",
          valueColor = TextPrimary,
        )
        SummaryMetricRow(
          label = if (hi) "कमाए गए रुपये" else "Coins Earned",
          value = "+₹${summary.coinsEarned}",
          valueColor = MarigoldGold,
        )
        SummaryMetricRow(
          label = if (hi) "बाल-बाल बचे" else "Near Misses",
          value = "${summary.nearMisses}",
          valueColor = NitroCyan,
        )
        SummaryMetricRow(
          label = if (hi) "शीर्ष रफ़्तार" else "Top Speed",
          value = "${summary.topSpeedKmh} km/h",
          valueColor = SaffronPrimary,
        )

        Spacer(modifier = Modifier.height(4.dp))

        Button(
          onClick = onPlayAgain,
          colors = ButtonDefaults.buttonColors(containerColor = SaffronPrimary, contentColor = AsphaltBg),
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.fillMaxWidth().height(48.dp),
        ) {
          Icon(imageVector = Icons.Default.Refresh, contentDescription = null)
          Spacer(modifier = Modifier.width(8.dp))
          Text(
            text = if (hi) "फिर से खेलें" else "Play Again",
            fontWeight = FontWeight.ExtraBold,
            fontSize = 15.sp,
          )
        }

        OutlinedButton(
          onClick = onGarageMenu,
          border = BorderStroke(1.dp, HairlineBorder),
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.fillMaxWidth().height(46.dp),
        ) {
          Text(
            text = if (hi) "बाइक अपग्रेड व मार्ग बदलें" else "Upgrade Bike & Routes",
            color = TextPrimary,
            fontWeight = FontWeight.SemiBold,
          )
        }
      }
    }
  }
}

@Composable
private fun SummaryMetricRow(label: String, value: String, valueColor: Color) {
  Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
    Text(text = label, color = TextSecondary, fontSize = 14.sp)
    Text(
      text = value,
      color = valueColor,
      fontSize = 15.sp,
      fontWeight = FontWeight.Bold,
      fontFamily = FontFamily.Monospace,
    )
  }
}

@Composable
private fun StatProgressBar(
  progress: Float,
  barColor: Color,
  trackColor: Color,
  modifier: Modifier = Modifier,
) {
  Box(
    modifier = modifier.clip(RoundedCornerShape(3.dp)).background(trackColor),
  ) {
    Box(
      modifier =
        Modifier.fillMaxHeight()
          .fillMaxWidth(progress.coerceIn(0f, 1f))
          .clip(RoundedCornerShape(3.dp))
          .background(barColor),
    )
  }
}
