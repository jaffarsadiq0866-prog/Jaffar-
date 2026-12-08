package com.example.game

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlin.math.PI
import kotlin.math.sin
import kotlin.random.Random
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class SoundEngine {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  @Volatile var isMuted: Boolean = false

  private val sampleRate = 22050

  fun playHorn() {
    if (isMuted) return
    scope.launch {
      // Classic Indian dual-tone double honk: "pee-peep!"
      val totalSamples = (sampleRate * 0.34f).toInt()
      val pcm = ShortArray(totalSamples)
      for (i in 0 until totalSamples) {
        val t = i.toFloat() / sampleRate
        val inFirstBlast = t in 0.0f..0.11f
        val inSecondBlast = t in 0.16f..0.33f
        if (inFirstBlast || inSecondBlast) {
          val localT = if (inFirstBlast) t else t - 0.16f
          val dur = if (inFirstBlast) 0.11f else 0.17f
          val env =
            when {
              localT < 0.015f -> localT / 0.015f
              localT > dur - 0.025f -> ((dur - localT) / 0.025f).coerceAtLeast(0f)
              else -> 1f
            }
          val toneA = sin(2.0 * PI * 420.0 * t)
          val toneB = sin(2.0 * PI * 525.0 * t)
          val harmonic = 0.25 * sin(2.0 * PI * 840.0 * t)
          val value = ((toneA + toneB + harmonic) / 2.25) * env * 0.42
          pcm[i] = (value * Short.MAX_VALUE).toInt().toShort()
        }
      }
      playPcm(pcm)
    }
  }

  fun playCoin() {
    if (isMuted) return
    scope.launch {
      val totalSamples = (sampleRate * 0.14f).toInt()
      val pcm = ShortArray(totalSamples)
      for (i in 0 until totalSamples) {
        val t = i.toFloat() / sampleRate
        val freq = if (t < 0.055f) 987.77 else 1318.51
        val env = (1f - t / 0.14f).coerceIn(0f, 1f)
        val value = sin(2.0 * PI * freq * t) * env * 0.32
        pcm[i] = (value * Short.MAX_VALUE).toInt().toShort()
      }
      playPcm(pcm)
    }
  }

  fun playBoost() {
    if (isMuted) return
    scope.launch {
      val totalSamples = (sampleRate * 0.28f).toInt()
      val pcm = ShortArray(totalSamples)
      for (i in 0 until totalSamples) {
        val t = i.toFloat() / sampleRate
        val freq = 320.0 + (t / 0.28f) * 620.0
        val env = (1f - t / 0.28f).coerceIn(0f, 1f)
        val value = (sin(2.0 * PI * freq * t) + 0.3 * sin(2.0 * PI * freq * 1.5 * t)) * env * 0.28
        pcm[i] = (value * Short.MAX_VALUE).toInt().toShort()
      }
      playPcm(pcm)
    }
  }

  fun playNearMiss() {
    if (isMuted) return
    scope.launch {
      val totalSamples = (sampleRate * 0.16f).toInt()
      val pcm = ShortArray(totalSamples)
      for (i in 0 until totalSamples) {
        val t = i.toFloat() / sampleRate
        val freq = 660.0 + sin(t * 40.0) * 140.0
        val env = (1f - t / 0.16f).coerceIn(0f, 1f)
        val value = sin(2.0 * PI * freq * t) * env * 0.24
        pcm[i] = (value * Short.MAX_VALUE).toInt().toShort()
      }
      playPcm(pcm)
    }
  }

  fun playCrash() {
    if (isMuted) return
    scope.launch {
      val totalSamples = (sampleRate * 0.32f).toInt()
      val pcm = ShortArray(totalSamples)
      for (i in 0 until totalSamples) {
        val t = i.toFloat() / sampleRate
        val env = (1f - t / 0.32f).coerceIn(0f, 1f)
        val thud = sin(2.0 * PI * (110.0 - t * 220.0).coerceAtLeast(35.0) * t)
        val noise = (Random.nextFloat() * 2f - 1f) * 0.65f
        val value = (thud * 0.6 + noise * 0.4) * env * 0.55
        pcm[i] = (value.coerceIn(-1.0, 1.0) * Short.MAX_VALUE).toInt().toShort()
      }
      playPcm(pcm)
    }
  }

  private fun playPcm(pcm: ShortArray) {
    try {
      val track =
        AudioTrack.Builder()
          .setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_GAME)
              .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
              .build()
          )
          .setAudioFormat(
            AudioFormat.Builder()
              .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
              .setSampleRate(sampleRate)
              .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
              .build()
          )
          .setBufferSizeInBytes(pcm.size * 2)
          .setTransferMode(AudioTrack.MODE_STATIC)
          .build()

      track.write(pcm, 0, pcm.size)
      track.play()
      Thread.sleep((pcm.size * 1000L / sampleRate) + 40L)
      track.stop()
      track.release()
    } catch (_: Throwable) {
      // Safe fallback when audio hardware is unavailable
    }
  }
}
