package com.srassociates.survey.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val SrNavy = Color(0xFF0C121D)
val SrSlate = Color(0xFF151E2E)
val SrTeal = Color(0xFF0E7490)
val SrAmber = Color(0xFFD97706)
val SrLightBg = Color(0xFFF8FAFC)
val SrLightSurface = Color(0xFFFFFFFF)
val SrLightText = Color(0xFF0F172A)

@Composable
fun SrAssociatesTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    accentColor: Color = SrTeal,
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) {
        darkColorScheme(
            primary = accentColor,
            secondary = SrAmber,
            background = SrNavy,
            surface = SrSlate,
            onPrimary = Color.White,
            onBackground = Color(0xFFF1F5F9),
            onSurface = Color(0xFFF1F5F9)
        )
    } else {
        lightColorScheme(
            primary = accentColor,
            secondary = SrAmber,
            background = SrLightBg,
            surface = SrLightSurface,
            onPrimary = Color.White,
            onBackground = SrLightText,
            onSurface = SrLightText
        )
    }

    MaterialTheme(
        colorScheme = colorScheme,
        content = content
    )
}
