package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val GrStudiosColorScheme = darkColorScheme(
  primary = CyanAccent,
  onPrimary = Color.Black,
  primaryContainer = CardNavyBackground,
  onPrimaryContainer = TextPrimary,
  secondary = PurpleHighlight,
  onSecondary = Color.White,
  tertiary = MagentaHighlight,
  onTertiary = Color.White,
  background = BlackBackground,
  onBackground = TextPrimary,
  surface = DarkNavySurface,
  onSurface = TextPrimary,
  surfaceVariant = CardNavyBackground,
  onSurfaceVariant = TextSecondary,
  outline = BorderDark
)

@Composable
fun MyApplicationTheme(
  darkTheme: Boolean = true,
  dynamicColor: Boolean = false,
  content: @Composable () -> Unit
) {
  MaterialTheme(
    colorScheme = GrStudiosColorScheme,
    typography = Typography,
    content = content
  )
}
