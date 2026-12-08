package com.example.game

import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin

object RoadCanvasRenderer {

  private fun projectZ(z: Float): Float = z.coerceIn(0f, 1.25f).pow(1.68f)

  fun renderScene(
    scope: DrawScope,
    route: IndianRoute,
    bike: IndianBike,
    backdrop: ImageBitmap?,
    roadScroll: Float,
    roadCurve: Float,
    playerLane: Float,
    playerLeanDeg: Float,
    speedKmh: Float,
    isNitroActive: Boolean,
    invulnTimer: Float,
    hornWaveProgress: Float,
    animTime: Float,
    obstacles: List<ActiveObstacle>,
    pickups: List<ActivePickup>,
  ) {
    with(scope) {
      val w = size.width
      val h = size.height
      if (w <= 0f || h <= 0f) return

      val horizonY = h * 0.34f
      val horizonX = w * 0.5f + roadCurve * w * 0.14f - playerLane * w * 0.035f
      val topRoadW = w * 0.11f
      val bottomRoadW = w * 1.24f

      fun yAt(p: Float): Float = horizonY + (h - horizonY) * p
      fun roadWAt(p: Float): Float = topRoadW + (bottomRoadW - topRoadW) * p
      fun centerXAt(p: Float): Float {
        val curveBend = sin(p * PI.toFloat()) * roadCurve * w * 0.08f * (1f - p)
        return horizonX + (w * 0.5f - horizonX) * p + curveBend
      }

      // 1. Sky & Route Illustration Backdrop
      drawRect(
        brush =
          Brush.verticalGradient(
            colors = listOf(Color(route.skyTopHex), Color(route.skyHorizonHex)),
            startY = 0f,
            endY = horizonY + 18f,
          ),
        size = Size(w, horizonY + 18f),
      )

      if (backdrop != null) {
        val parallaxShift = ((-playerLane * 14f) - (roadCurve * 26f)).toInt()
        val imgW = (w * 1.18f).toInt().coerceAtLeast(1)
        val imgH = (horizonY + 24f).toInt().coerceAtLeast(1)
        val dstX = ((w - imgW) * 0.5f).toInt() + parallaxShift
        drawImage(
          image = backdrop,
          srcOffset = IntOffset.Zero,
          srcSize = IntSize(backdrop.width, backdrop.height),
          dstOffset = IntOffset(dstX, 0),
          dstSize = IntSize(imgW, imgH),
          alpha = 0.88f,
        )
        // Atmospheric horizon blend
        drawRect(
          brush =
            Brush.verticalGradient(
              colors =
                listOf(
                  Color.Transparent,
                  Color(route.skyHorizonHex).copy(alpha = 0.35f),
                  Color(route.groundColorHex),
                ),
              startY = horizonY * 0.58f,
              endY = horizonY + 16f,
            ),
          topLeft = Offset(0f, horizonY * 0.58f),
          size = Size(w, horizonY * 0.42f + 16f),
        )
      }

      // 2. Ground plane below horizon
      drawRect(
        color = Color(route.groundColorHex),
        topLeft = Offset(0f, horizonY),
        size = Size(w, h - horizonY),
      )

      // 3. Perspective Road Slices (16 bands for crisp curves + scrolling kerbs + lane dashes)
      val slices = 18
      val roadColor = Color(route.roadColorHex)
      val roadShoulderShadow = Color(0xFF0B0E14)
      val kerbLight = Color(route.kerbLightHex)
      val kerbDark = Color(route.kerbDarkHex)

      for (i in 0 until slices) {
        val z0 = i.toFloat() / slices
        val z1 = (i + 1).toFloat() / slices
        val p0 = projectZ(z0)
        val p1 = projectZ(z1)

        val y0 = yAt(p0)
        val y1 = yAt(p1) + 1.5f
        val rw0 = roadWAt(p0)
        val rw1 = roadWAt(p1)
        val cx0 = centerXAt(p0)
        val cx1 = centerXAt(p1)

        // Roadside shoulder dirt/concrete strip
        val shoulder0 = rw0 * 0.08f
        val shoulder1 = rw1 * 0.08f
        val kerbPhase = (((z0 * 8f) - roadScroll * 1.6f).toInt() % 2 + 2) % 2
        val kerbColor = if (kerbPhase == 0) kerbLight else kerbDark

        val leftKerbPath =
          Path().apply {
            moveTo(cx0 - rw0 * 0.5f - shoulder0, y0)
            lineTo(cx0 - rw0 * 0.5f, y0)
            lineTo(cx1 - rw1 * 0.5f, y1)
            lineTo(cx1 - rw1 * 0.5f - shoulder1, y1)
            close()
          }
        drawPath(leftKerbPath, color = kerbColor)

        val rightKerbPath =
          Path().apply {
            moveTo(cx0 + rw0 * 0.5f, y0)
            lineTo(cx0 + rw0 * 0.5f + shoulder0, y0)
            lineTo(cx1 + rw1 * 0.5f + shoulder1, y1)
            lineTo(cx1 + rw1 * 0.5f, y1)
            close()
          }
        drawPath(rightKerbPath, color = kerbColor)

        // Main asphalt slice
        val roadSlice =
          Path().apply {
            moveTo(cx0 - rw0 * 0.5f, y0)
            lineTo(cx0 + rw0 * 0.5f, y0)
            lineTo(cx1 + rw1 * 0.5f, y1)
            lineTo(cx1 - rw1 * 0.5f, y1)
            close()
          }
        val sliceShade = if (i % 2 == 0) roadColor else roadColor.copy(alpha = 0.94f)
        drawPath(roadSlice, color = sliceShade)

        // Edge lines
        drawLine(
          color = Color.White.copy(alpha = 0.45f),
          start = Offset(cx0 - rw0 * 0.47f, y0),
          end = Offset(cx1 - rw1 * 0.47f, y1),
          strokeWidth = (1.5f + p1 * 3f),
        )
        drawLine(
          color = Color.White.copy(alpha = 0.45f),
          start = Offset(cx0 + rw0 * 0.47f, y0),
          end = Offset(cx1 + rw1 * 0.47f, y1),
          strokeWidth = (1.5f + p1 * 3f),
        )

        // 3 inner lane dividers (4 lanes total)
        val dashPhase = (((z0 * 10f) - roadScroll * 2.0f).toInt() % 2 + 2) % 2
        if (dashPhase == 0) {
          val strokeW = (1.2f + p1 * 3.5f)
          // Center double amber divider (classic Indian highway)
          drawLine(
            color = Color(0xFFFBBF24).copy(alpha = 0.85f),
            start = Offset(cx0 - rw0 * 0.012f, y0),
            end = Offset(cx1 - rw1 * 0.012f, y1),
            strokeWidth = strokeW,
          )
          drawLine(
            color = Color(0xFFFBBF24).copy(alpha = 0.85f),
            start = Offset(cx0 + rw0 * 0.012f, y0),
            end = Offset(cx1 + rw1 * 0.012f, y1),
            strokeWidth = strokeW,
          )
          // Left and right inner lane dashes
          drawLine(
            color = Color.White.copy(alpha = 0.65f),
            start = Offset(cx0 - rw0 * 0.24f, y0),
            end = Offset(cx1 - rw1 * 0.24f, y1),
            strokeWidth = strokeW * 0.8f,
          )
          drawLine(
            color = Color.White.copy(alpha = 0.65f),
            start = Offset(cx0 + rw0 * 0.24f, y0),
            end = Offset(cx1 + rw1 * 0.24f, y1),
            strokeWidth = strokeW * 0.8f,
          )
        }
      }

      // Subtle vignette along bottom road edge
      drawLine(
        color = roadShoulderShadow.copy(alpha = 0.35f),
        start = Offset(0f, horizonY),
        end = Offset(w, horizonY),
        strokeWidth = 3f,
      )

      // 4. Roadside Regional Props scrolling in depth
      val propCount = 6
      for (i in 0 until propCount) {
        val rawZ = ((i.toFloat() / propCount) + (roadScroll * 0.22f) % 1f) % 1f
        if (rawZ < 0.06f) continue
        val p = projectZ(rawZ)
        val py = yAt(p)
        val prw = roadWAt(p)
        val pcx = centerXAt(p)
        val scale = 0.18f + 0.95f * p
        val leftX = pcx - prw * 0.62f
        val rightX = pcx + prw * 0.62f

        drawRegionalProp(route, leftX, py, scale, isLeft = true)
        drawRegionalProp(route, rightX, py, scale, isLeft = false)
      }

      // 5. Sort pickups & obstacles far-to-near so nearer objects cleanly overlap distant ones
      val sortedPickups = pickups.filter { !it.collected && it.z in 0.02f..1.08f }.sortedBy { it.z }
      for (pickup in sortedPickups) {
        val p = projectZ(pickup.z)
        val py = yAt(p)
        val prw = roadWAt(p)
        val pcx = centerXAt(p)
        val px = pcx + (pickup.lanePos / 1.45f) * (prw * 0.5f)
        val scale = 0.18f + 0.95f * p
        drawPickup(pickup, px, py, scale, animTime)
      }

      val sortedObstacles = obstacles.filter { it.z in 0.02f..1.14f }.sortedBy { it.z }
      for (obs in sortedObstacles) {
        val p = projectZ(obs.z)
        val py = yAt(p)
        val prw = roadWAt(p)
        val pcx = centerXAt(p)
        val ox = pcx + (obs.lanePos / 1.45f) * (prw * 0.5f)
        val scale = 0.16f + 0.96f * p
        drawObstacle(obs, ox, py, scale, route, animTime)
      }

      // 6. Player Motorcycle + Rider
      val playerP = projectZ(0.92f)
      val playerY = h * 0.835f
      val playerRoadW = roadWAt(playerP)
      val playerRoadCenter = centerXAt(playerP)
      val playerX = playerRoadCenter + (playerLane / 1.45f) * (playerRoadW * 0.5f)

      // Horn acoustic shockwave arcs ahead of bike
      if (hornWaveProgress in 0.01f..0.99f) {
        val waveAlpha = (1f - hornWaveProgress) * 0.85f
        for (ring in 0..2) {
          val rProgress = (hornWaveProgress + ring * 0.16f).coerceIn(0f, 1f)
          val radius = 36f + rProgress * 220f
          drawArc(
            color = Color(0xFFFBBF24).copy(alpha = waveAlpha * (1f - ring * 0.25f)),
            startAngle = 215f,
            sweepAngle = 110f,
            useCenter = false,
            topLeft = Offset(playerX - radius, playerY - 40f - radius * 0.7f),
            size = Size(radius * 2f, radius * 1.4f),
            style = Stroke(width = 4.5f * (1f - rProgress * 0.6f), cap = StrokeCap.Round),
          )
        }
      }

      // Blink when invulnerable after hit
      val showBike = invulnTimer <= 0f || ((invulnTimer * 14f).toInt() % 2 == 0)
      if (showBike) {
        drawPlayerBike(
          bike = bike,
          x = playerX,
          y = playerY,
          leanDeg = playerLeanDeg,
          isNitro = isNitroActive,
          animTime = animTime,
          scale = (w / 420f).coerceIn(0.88f, 1.35f),
        )
      }

      // 7. Speed / Nitro Edge Lines
      if (isNitroActive || speedKmh > 125f) {
        val intensity = if (isNitroActive) 0.55f else ((speedKmh - 125f) / 60f).coerceIn(0f, 0.35f)
        val lineColor = if (isNitroActive) Color(0xFF38BDF8) else Color.White
        for (k in 0..9) {
          val phase = ((animTime * 4.5f + k * 0.37f) % 1f)
          val side = if (k % 2 == 0) -1f else 1f
          val sx = w * 0.5f + side * (w * (0.28f + (k % 3) * 0.09f))
          val sy = horizonY + phase * (h - horizonY)
          val len = 26f + phase * 64f
          drawLine(
            color = lineColor.copy(alpha = intensity * (1f - abs(phase - 0.5f))),
            start = Offset(sx, sy),
            end = Offset(sx + side * 14f, sy + len),
            strokeWidth = 2.5f,
            cap = StrokeCap.Round,
          )
        }
      }
    }
  }

  private fun DrawScope.drawRegionalProp(
    route: IndianRoute,
    x: Float,
    y: Float,
    scale: Float,
    isLeft: Boolean,
  ) {
    when (route) {
      IndianRoute.MUMBAI -> {
        // Palm tree + warm marine drive streetlamp
        val trunkH = 95f * scale
        drawLine(
          color = Color(0xFF451A03),
          start = Offset(x, y),
          end = Offset(x + (if (isLeft) -6f else 6f) * scale, y - trunkH),
          strokeWidth = 7f * scale,
          cap = StrokeCap.Round,
        )
        val topX = x + (if (isLeft) -6f else 6f) * scale
        val topY = y - trunkH
        for (a in 0..4) {
          val ang = (-160 + a * 40) * (PI / 180.0)
          val lx = topX + (cos(ang) * 38f * scale).toFloat()
          val ly = topY + (sin(ang) * 24f * scale).toFloat()
          drawLine(
            color = Color(0xFF15803D),
            start = Offset(topX, topY),
            end = Offset(lx, ly),
            strokeWidth = 5f * scale,
            cap = StrokeCap.Round,
          )
        }
        // Golden glowing streetlamp pole nearer the kerb
        val lampX = x + (if (isLeft) 22f else -22f) * scale
        drawLine(
          color = Color(0xFF475569),
          start = Offset(lampX, y),
          end = Offset(lampX, y - 62f * scale),
          strokeWidth = 3f * scale,
        )
        drawCircle(
          color = Color(0xFFFBBF24).copy(alpha = 0.85f),
          radius = 6f * scale,
          center = Offset(lampX, y - 64f * scale),
        )
      }
      IndianRoute.DELHI -> {
        // Ceremonial sandstone pillar & lush avenue tree
        val treeY = y - 68f * scale
        drawLine(
          color = Color(0xFF422006),
          start = Offset(x, y),
          end = Offset(x, treeY),
          strokeWidth = 7f * scale,
        )
        drawCircle(
          color = Color(0xFF166534),
          radius = 28f * scale,
          center = Offset(x, treeY - 12f * scale),
        )
        val postX = x + (if (isLeft) 24f else -24f) * scale
        drawRect(
          color = Color(0xFFB45309),
          topLeft = Offset(postX - 5f * scale, y - 42f * scale),
          size = Size(10f * scale, 42f * scale),
        )
        drawCircle(
          color = Color(0xFFFDE047),
          radius = 5.5f * scale,
          center = Offset(postX, y - 46f * scale),
        )
      }
      IndianRoute.JAIPUR -> {
        // Pink City sandstone chhatri / pillar with dome
        val pw = 34f * scale
        val ph = 72f * scale
        drawRect(
          color = Color(0xFFBE185D).copy(alpha = 0.88f),
          topLeft = Offset(x - pw * 0.5f, y - ph),
          size = Size(pw, ph),
        )
        drawRect(
          color = Color(0xFFFDA4AF),
          topLeft = Offset(x - pw * 0.6f, y - ph - 8f * scale),
          size = Size(pw * 1.2f, 8f * scale),
        )
        drawArc(
          color = Color(0xFFF43F5E),
          startAngle = 180f,
          sweepAngle = 180f,
          useCenter = true,
          topLeft = Offset(x - pw * 0.45f, y - ph - 28f * scale),
          size = Size(pw * 0.9f, 40f * scale),
        )
      }
      IndianRoute.LADAKH -> {
        // Prayer flag pole + Himalayan rock cairn
        val poleH = 88f * scale
        drawLine(
          color = Color(0xFF94A3B8),
          start = Offset(x, y),
          end = Offset(x, y - poleH),
          strokeWidth = 3.5f * scale,
        )
        val flagColors =
          listOf(
            Color(0xFF2563EB),
            Color(0xFFF8FAFC),
            Color(0xFFDC2626),
            Color(0xFF16A34A),
            Color(0xFFFACC15),
          )
        val dir = if (isLeft) 1f else -1f
        for (f in 0..4) {
          drawRect(
            color = flagColors[f],
            topLeft = Offset(x + dir * (6f + f * 9f) * scale - 4f * scale, y - poleH + 4f * scale),
            size = Size(7f * scale, 10f * scale),
          )
        }
      }
    }
  }

  private fun DrawScope.drawPickup(
    pickup: ActivePickup,
    x: Float,
    y: Float,
    scale: Float,
    animTime: Float,
  ) {
    val bob = sin(animTime * 5.5f + pickup.id) * 5f * scale
    val cy = y - 20f * scale + bob
    when (pickup.type) {
      PickupType.COIN -> {
        val pulseW = (0.45f + 0.55f * abs(cos(animTime * 4.5f + pickup.id))).coerceIn(0.35f, 1f)
        val r = 17f * scale
        // Glow
        drawCircle(
          color = Color(0xFFFBBF24).copy(alpha = 0.25f),
          radius = r * 1.45f,
          center = Offset(x, cy),
        )
        // Outer coin
        drawOval(
          color = Color(0xFFF59E0B),
          topLeft = Offset(x - r * pulseW, cy - r),
          size = Size(r * 2f * pulseW, r * 2f),
        )
        drawOval(
          color = Color(0xFFFDE047),
          topLeft = Offset(x - r * 0.72f * pulseW, cy - r * 0.72f),
          size = Size(r * 1.44f * pulseW, r * 1.44f),
        )
      }
      PickupType.CHAI -> {
        // Steaming Cutting Chai glass in emerald aura
        val w = 22f * scale
        val h = 28f * scale
        drawCircle(
          color = Color(0xFF10B981).copy(alpha = 0.28f),
          radius = 24f * scale,
          center = Offset(x, cy),
        )
        val glass =
          Path().apply {
            moveTo(x - w * 0.5f, cy - h * 0.45f)
            lineTo(x + w * 0.5f, cy - h * 0.45f)
            lineTo(x + w * 0.36f, cy + h * 0.5f)
            lineTo(x - w * 0.36f, cy + h * 0.5f)
            close()
          }
        drawPath(glass, color = Color(0xFFE2E8F0))
        // Masala chai liquid inside
        val tea =
          Path().apply {
            moveTo(x - w * 0.43f, cy - h * 0.15f)
            lineTo(x + w * 0.43f, cy - h * 0.15f)
            lineTo(x + w * 0.32f, cy + h * 0.44f)
            lineTo(x - w * 0.32f, cy + h * 0.44f)
            close()
          }
        drawPath(tea, color = Color(0xFFD97706))
      }
      PickupType.NITRO -> {
        // Electric blue-orange Nitro canister
        val bw = 20f * scale
        val bh = 32f * scale
        drawCircle(
          color = Color(0xFF38BDF8).copy(alpha = 0.30f),
          radius = 26f * scale,
          center = Offset(x, cy),
        )
        drawRoundRect(
          color = Color(0xFF0284C7),
          topLeft = Offset(x - bw * 0.5f, cy - bh * 0.5f),
          size = Size(bw, bh),
          cornerRadius = CornerRadius(6f * scale, 6f * scale),
        )
        drawRoundRect(
          color = Color(0xFFF97316),
          topLeft = Offset(x - bw * 0.35f, cy - bh * 0.15f),
          size = Size(bw * 0.7f, bh * 0.32f),
          cornerRadius = CornerRadius(3f * scale, 3f * scale),
        )
      }
    }
  }

  private fun DrawScope.drawObstacle(
    obs: ActiveObstacle,
    x: Float,
    y: Float,
    scale: Float,
    route: IndianRoute,
    animTime: Float,
  ) {
    // Contact shadow on asphalt
    drawOval(
      color = Color.Black.copy(alpha = 0.42f),
      topLeft = Offset(x - 42f * scale, y - 6f * scale),
      size = Size(84f * scale, 14f * scale),
    )

    when (obs.type) {
      ObstacleType.AUTO_RICKSHAW -> {
        val bw = 62f * scale
        val bh = 66f * scale
        // Rear tires
        drawRoundRect(
          color = Color(0xFF111827),
          topLeft = Offset(x - bw * 0.52f, y - 18f * scale),
          size = Size(13f * scale, 20f * scale),
          cornerRadius = CornerRadius(4f * scale),
        )
        drawRoundRect(
          color = Color(0xFF111827),
          topLeft = Offset(x + bw * 0.52f - 13f * scale, y - 18f * scale),
          size = Size(13f * scale, 20f * scale),
          cornerRadius = CornerRadius(4f * scale),
        )
        // Lower black/green auto body
        val bodyColor = if (obs.colorVariant % 2 == 0) Color(0xFF18181B) else Color(0xFF15803D)
        drawRoundRect(
          color = bodyColor,
          topLeft = Offset(x - bw * 0.48f, y - bh * 0.52f),
          size = Size(bw * 0.96f, bh * 0.42f),
          cornerRadius = CornerRadius(8f * scale),
        )
        // Iconic Yellow Canopy Hood
        drawRoundRect(
          color = Color(0xFFFACC15),
          topLeft = Offset(x - bw * 0.44f, y - bh),
          size = Size(bw * 0.88f, bh * 0.56f),
          cornerRadius = CornerRadius(14f * scale),
        )
        // Rear transparent window cutout
        drawRoundRect(
          color = Color(0xFF1E293B),
          topLeft = Offset(x - bw * 0.28f, y - bh * 0.84f),
          size = Size(bw * 0.56f, bh * 0.24f),
          cornerRadius = CornerRadius(5f * scale),
        )
        // Tail lights
        drawCircle(
          color = Color(0xFFEF4444),
          radius = 4.5f * scale,
          center = Offset(x - bw * 0.34f, y - bh * 0.28f),
        )
        drawCircle(
          color = Color(0xFFEF4444),
          radius = 4.5f * scale,
          center = Offset(x + bw * 0.34f, y - bh * 0.28f),
        )
      }
      ObstacleType.TATA_TRUCK -> {
        val bw = 92f * scale
        val bh = 104f * scale
        // Dual rear wheels + mudflaps
        drawRoundRect(
          color = Color(0xFF0F172A),
          topLeft = Offset(x - bw * 0.48f, y - 22f * scale),
          size = Size(18f * scale, 24f * scale),
          cornerRadius = CornerRadius(4f * scale),
        )
        drawRoundRect(
          color = Color(0xFF0F172A),
          topLeft = Offset(x + bw * 0.48f - 18f * scale, y - 22f * scale),
          size = Size(18f * scale, 24f * scale),
          cornerRadius = CornerRadius(4f * scale),
        )
        // Decorated colorful cargo box
        drawRoundRect(
          color = Color(0xFF9A3412),
          topLeft = Offset(x - bw * 0.5f, y - bh),
          size = Size(bw, bh * 0.84f),
          cornerRadius = CornerRadius(8f * scale),
        )
        // Iconic Indian Truck Art stripes (Saffron, White, Green + Marigold)
        drawRect(
          color = Color(0xFFF97316),
          topLeft = Offset(x - bw * 0.46f, y - bh * 0.88f),
          size = Size(bw * 0.92f, bh * 0.14f),
        )
        drawRect(
          color = Color(0xFFFACC15),
          topLeft = Offset(x - bw * 0.46f, y - bh * 0.68f),
          size = Size(bw * 0.92f, bh * 0.12f),
        )
        drawRect(
          color = Color(0xFF16A34A),
          topLeft = Offset(x - bw * 0.46f, y - bh * 0.50f),
          size = Size(bw * 0.92f, bh * 0.12f),
        )
        // Rear bumper + tail lamps
        drawRect(
          color = Color(0xFFF8FAFC),
          topLeft = Offset(x - bw * 0.48f, y - bh * 0.25f),
          size = Size(bw * 0.96f, 8f * scale),
        )
        drawCircle(
          color = Color(0xFFEF4444),
          radius = 5.5f * scale,
          center = Offset(x - bw * 0.36f, y - bh * 0.31f),
        )
        drawCircle(
          color = Color(0xFFEF4444),
          radius = 5.5f * scale,
          center = Offset(x + bw * 0.36f, y - bh * 0.31f),
        )
      }
      ObstacleType.CITY_BUS -> {
        val bw = 96f * scale
        val bh = 112f * scale
        val busColor =
          when (route) {
            IndianRoute.MUMBAI -> Color(0xFFDC2626) // BEST Red
            IndianRoute.DELHI -> Color(0xFF15803D) // DTC Green
            IndianRoute.JAIPUR -> Color(0xFFD97706)
            IndianRoute.LADAKH -> Color(0xFF1D4ED8)
          }
        drawRoundRect(
          color = Color(0xFF0F172A),
          topLeft = Offset(x - bw * 0.47f, y - 20f * scale),
          size = Size(17f * scale, 22f * scale),
          cornerRadius = CornerRadius(4f * scale),
        )
        drawRoundRect(
          color = Color(0xFF0F172A),
          topLeft = Offset(x + bw * 0.47f - 17f * scale, y - 20f * scale),
          size = Size(17f * scale, 22f * scale),
          cornerRadius = CornerRadius(4f * scale),
        )
        drawRoundRect(
          color = busColor,
          topLeft = Offset(x - bw * 0.5f, y - bh),
          size = Size(bw, bh * 0.86f),
          cornerRadius = CornerRadius(10f * scale),
        )
        // Rear windshield
        drawRoundRect(
          color = Color(0xFF1E293B),
          topLeft = Offset(x - bw * 0.40f, y - bh * 0.88f),
          size = Size(bw * 0.80f, bh * 0.28f),
          cornerRadius = CornerRadius(6f * scale),
        )
        // White stripe & tail lights
        drawRect(
          color = Color.White.copy(alpha = 0.85f),
          topLeft = Offset(x - bw * 0.48f, y - bh * 0.48f),
          size = Size(bw * 0.96f, 6f * scale),
        )
        drawCircle(
          color = Color(0xFFEF4444),
          radius = 5.5f * scale,
          center = Offset(x - bw * 0.36f, y - bh * 0.28f),
        )
        drawCircle(
          color = Color(0xFFEF4444),
          radius = 5.5f * scale,
          center = Offset(x + bw * 0.36f, y - bh * 0.28f),
        )
      }
      ObstacleType.SCOOTER -> {
        val bw = 34f * scale
        val bh = 58f * scale
        // Rear tire
        drawRoundRect(
          color = Color(0xFF0F172A),
          topLeft = Offset(x - 5f * scale, y - 18f * scale),
          size = Size(10f * scale, 20f * scale),
          cornerRadius = CornerRadius(4f * scale),
        )
        // Scooter body
        val bodyCol = if (obs.colorVariant % 2 == 0) Color(0xFF0284C7) else Color(0xFFE11D48)
        drawRoundRect(
          color = bodyCol,
          topLeft = Offset(x - bw * 0.38f, y - bh * 0.48f),
          size = Size(bw * 0.76f, bh * 0.32f),
          cornerRadius = CornerRadius(8f * scale),
        )
        // Rider torso & helmet
        drawRoundRect(
          color = Color(0xFF334155),
          topLeft = Offset(x - bw * 0.34f, y - bh * 0.78f),
          size = Size(bw * 0.68f, bh * 0.36f),
          cornerRadius = CornerRadius(8f * scale),
        )
        drawCircle(
          color = Color(0xFFF8FAFC),
          radius = 10f * scale,
          center = Offset(x, y - bh * 0.90f),
        )
        drawCircle(
          color = Color(0xFFEF4444),
          radius = 3.5f * scale,
          center = Offset(x, y - bh * 0.26f),
        )
      }
      ObstacleType.ROAD_COW -> {
        val bw = 54f * scale
        val bh = 44f * scale
        // Legs
        drawLine(
          color = Color(0xFFD6D3D1),
          start = Offset(x - bw * 0.28f, y - bh * 0.3f),
          end = Offset(x - bw * 0.28f, y),
          strokeWidth = 5f * scale,
        )
        drawLine(
          color = Color(0xFFD6D3D1),
          start = Offset(x + bw * 0.28f, y - bh * 0.3f),
          end = Offset(x + bw * 0.28f, y),
          strokeWidth = 5f * scale,
        )
        // Body
        drawRoundRect(
          color = Color(0xFFF5F5F4),
          topLeft = Offset(x - bw * 0.44f, y - bh * 0.76f),
          size = Size(bw * 0.88f, bh * 0.52f),
          cornerRadius = CornerRadius(12f * scale),
        )
        // Head + horns
        drawCircle(
          color = Color(0xFFE7E5E4),
          radius = 11f * scale,
          center = Offset(x + bw * 0.26f, y - bh * 0.82f),
        )
        drawArc(
          color = Color(0xFF78716C),
          startAngle = 200f,
          sweepAngle = 140f,
          useCenter = false,
          topLeft = Offset(x + bw * 0.12f, y - bh * 1.06f),
          size = Size(22f * scale, 16f * scale),
          style = Stroke(width = 3f * scale, cap = StrokeCap.Round),
        )
      }
      ObstacleType.BARRICADE -> {
        val bw = 78f * scale
        val bh = 42f * scale
        // Stand legs
        drawLine(
          color = Color(0xFF475569),
          start = Offset(x - bw * 0.40f, y - bh * 0.7f),
          end = Offset(x - bw * 0.42f, y),
          strokeWidth = 5f * scale,
        )
        drawLine(
          color = Color(0xFF475569),
          start = Offset(x + bw * 0.40f, y - bh * 0.7f),
          end = Offset(x + bw * 0.42f, y),
          strokeWidth = 5f * scale,
        )
        // Yellow barricade board
        drawRoundRect(
          color = Color(0xFFFACC15),
          topLeft = Offset(x - bw * 0.5f, y - bh),
          size = Size(bw, bh * 0.48f),
          cornerRadius = CornerRadius(4f * scale),
        )
        // Black hazard stripes
        for (s in -1..1) {
          drawRect(
            color = Color(0xFF111827),
            topLeft = Offset(x + s * bw * 0.26f - 5f * scale, y - bh),
            size = Size(10f * scale, bh * 0.48f),
          )
        }
        // Blinking amber beacon
        val blink = ((animTime * 6f).toInt() % 2 == 0)
        if (blink) {
          drawCircle(
            color = Color(0xFFF97316),
            radius = 6f * scale,
            center = Offset(x, y - bh - 5f * scale),
          )
        }
      }
    }
  }

  private fun DrawScope.drawPlayerBike(
    bike: IndianBike,
    x: Float,
    y: Float,
    leanDeg: Float,
    isNitro: Boolean,
    animTime: Float,
    scale: Float,
  ) {
    // Ground shadow
    drawOval(
      color = Color.Black.copy(alpha = 0.5f),
      topLeft = Offset(x - 28f * scale, y - 6f * scale),
      size = Size(56f * scale, 16f * scale),
    )

    withTransform({
      rotate(degrees = leanDeg, pivot = Offset(x, y))
      scale(scaleX = scale, scaleY = scale, pivot = Offset(x, y))
    }) {
      val primary = Color(bike.primaryHex)
      val accent = Color(bike.accentHex)

      // Nitro exhaust flames
      if (isNitro) {
        val flameLen = 28f + sin(animTime * 45f) * 8f
        drawOval(
          color = Color(0xFF38BDF8).copy(alpha = 0.85f),
          topLeft = Offset(x - 16f, y - 4f),
          size = Size(10f, flameLen),
        )
        drawOval(
          color = Color(0xFFF97316).copy(alpha = 0.9f),
          topLeft = Offset(x + 6f, y - 4f),
          size = Size(10f, flameLen * 0.92f),
        )
      }

      // Twin chrome / sport exhaust pipes
      drawRoundRect(
        color = Color(0xFFCBD5E1),
        topLeft = Offset(x - 18f, y - 24f),
        size = Size(7f, 24f),
        cornerRadius = CornerRadius(3f),
      )
      drawRoundRect(
        color = Color(0xFFCBD5E1),
        topLeft = Offset(x + 11f, y - 24f),
        size = Size(7f, 24f),
        cornerRadius = CornerRadius(3f),
      )

      // Fat Rear Tire
      drawRoundRect(
        color = Color(0xFF090B0E),
        topLeft = Offset(x - 9f, y - 34f),
        size = Size(18f, 36f),
        cornerRadius = CornerRadius(6f),
      )
      // Tire tread highlight
      val treadOffset = ((animTime * 22f) % 10f)
      drawLine(
        color = Color(0xFF334155),
        start = Offset(x - 6f, y - 28f + treadOffset),
        end = Offset(x + 6f, y - 28f + treadOffset),
        strokeWidth = 2.5f,
      )

      // Rear fender & bike bodywork
      drawRoundRect(
        color = primary,
        topLeft = Offset(x - 16f, y - 62f),
        size = Size(32f, 34f),
        cornerRadius = CornerRadius(10f),
      )
      drawRoundRect(
        color = accent,
        topLeft = Offset(x - 11f, y - 58f),
        size = Size(22f, 8f),
        cornerRadius = CornerRadius(4f),
      )

      // Glowing Red Tail Lamp
      drawRoundRect(
        color = Color(0xFFEF4444),
        topLeft = Offset(x - 8f, y - 38f),
        size = Size(16f, 6f),
        cornerRadius = CornerRadius(3f),
      )

      // Handlebars & mirrors
      drawLine(
        color = Color(0xFF94A3B8),
        start = Offset(x - 28f, y - 76f),
        end = Offset(x + 28f, y - 76f),
        strokeWidth = 4.5f,
        cap = StrokeCap.Round,
      )
      drawCircle(color = Color(0xFF0F172A), radius = 4f, center = Offset(x - 28f, y - 78f))
      drawCircle(color = Color(0xFF0F172A), radius = 4f, center = Offset(x + 28f, y - 78f))

      // Rider Jacket & Shoulders
      drawRoundRect(
        color = Color(0xFF1E293B),
        topLeft = Offset(x - 18f, y - 92f),
        size = Size(36f, 36f),
        cornerRadius = CornerRadius(12f),
      )
      // Jacket stripe
      drawRect(
        color = accent,
        topLeft = Offset(x - 4f, y - 88f),
        size = Size(8f, 28f),
      )

      // Rider Helmet + Visor
      drawCircle(
        color = primary,
        radius = 15f,
        center = Offset(x, y - 102f),
      )
      drawArc(
        color = Color(0xFFF8FAFC),
        startAngle = 205f,
        sweepAngle = 130f,
        useCenter = false,
        topLeft = Offset(x - 12f, y - 114f),
        size = Size(24f, 24f),
        style = Stroke(width = 3.5f, cap = StrokeCap.Round),
      )
    }
  }
}
