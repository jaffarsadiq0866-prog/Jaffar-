package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val BharatDarkColorScheme =
  darkColorScheme(
    primary = SaffronPrimary,
    onPrimary = AsphaltBg,
    secondary = IndiaEmerald,
    onSecondary = AsphaltBg,
    tertiary = MarigoldGold,
    background = AsphaltBg,
    onBackground = TextPrimary,
    surface = AsphaltSurface,
    onSurface = TextPrimary,
    surfaceVariant = AsphaltSurfaceAlt,
    onSurfaceVariant = TextSecondary,
    outline = HairlineBorder,
    error = DangerCrimson,
  )

@Composable
fun MyApplicationTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = BharatDarkColorScheme,
    typography = Typography,
    content = content,
  )
}
